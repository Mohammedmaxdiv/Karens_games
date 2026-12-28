import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { KarinCharacterConfig } from '../data/characterSystem';
import {
  buildStylizedAnimeCharacterWithVrm,
  type LoadedCharacterAsset,
} from './characterBuilder';
import {
  computeCharacterCacheKey,
  saveBakedCharacterSummary,
  type CachedBakedCharacterSummary,
  type CachedMergedMeshBuffer,
} from './characterAssetCache';

/**
 * Safe per-bone character mesh optimizer for PLAY mode & SAVE baking ONLY.
 *
 * Guarantees:
 * - NEVER runs during live customization (CharacterStudioEditor stays live & unmerged).
 * - NEVER merges across different bones (strictly groups by exact parent bone Object3D).
 * - NEVER touches SkinnedMesh (VRM body), VerletClothMesh (clothWorldGroup), eyelids,
 *   weapon mounts, handbag pivots, necklace pendant pivots, or userData.noMerge nodes.
 * - NEVER reduces visible garment triangles (originalTriangles === mergedTriangles).
 * - Disables castShadow strictly on tiny micro-parts (radius < 0.09) while keeping
 *   silhouette shadows on body, garments, hair, and shoes.
 * - Persists ONLY compact merged metadata/buffers to IndexedDB via idb-keyval (NO raw GLB).
 */

export interface CharacterOptimizerStats {
  originalDrawCalls: number;
  mergedDrawCalls: number;
  originalTriangles: number;
  mergedTriangles: number;
  hiddenMicroShadows: number;
  mergedBoneGroups: number;
  skippedDynamicNodes: number;
  elapsedMs: number;
  cacheKey?: string;
}

const MICRO_SHADOW_RADIUS_THRESHOLD = 0.09;

const PROTECTED_NAME_RE =
  /karinweaponmount|heldhandbagpivot|necklacependantpivot|eyelid|eye_lid|sword|weapon/i;

function getTriangleCount(geom: THREE.BufferGeometry): number {
  if (geom.index) return Math.floor(geom.index.count / 3);
  const pos = geom.attributes.position;
  return pos ? Math.floor(pos.count / 3) : 0;
}

function getAttributeSignature(geom: THREE.BufferGeometry): string {
  const keys = Object.keys(geom.attributes).sort();
  return keys
    .map((k) => {
      const attr = geom.attributes[k];
      return `${k}:${attr.itemSize}`;
    })
    .join(',');
}

function buildMaterialSignature(mat: THREE.Material): string {
  if (mat instanceof THREE.MeshStandardMaterial) {
    const phys = mat as THREE.MeshPhysicalMaterial;
    const isPhys = phys.isMeshPhysicalMaterial === true;
    const base = [
      mat.type,
      mat.color?.getHexString() ?? '',
      mat.emissive?.getHexString() ?? '',
      mat.emissiveIntensity.toFixed(3),
      mat.roughness.toFixed(3),
      mat.metalness.toFixed(3),
      mat.opacity.toFixed(3),
      mat.transparent ? '1' : '0',
      mat.alphaTest.toFixed(3),
      mat.depthWrite ? '1' : '0',
      mat.depthTest ? '1' : '0',
      mat.side,
      mat.flatShading ? '1' : '0',
      mat.vertexColors ? '1' : '0',
      mat.fog ? '1' : '0',
      mat.map?.uuid ?? '',
      mat.normalMap?.uuid ?? '',
      mat.normalScale ? `${mat.normalScale.x.toFixed(2)}:${mat.normalScale.y.toFixed(2)}` : '',
      mat.roughnessMap?.uuid ?? '',
      mat.metalnessMap?.uuid ?? '',
      mat.emissiveMap?.uuid ?? '',
      mat.alphaMap?.uuid ?? '',
      mat.bumpMap?.uuid ?? '',
      mat.aoMap?.uuid ?? '',
      mat.envMap?.uuid ?? '',
      mat.envMapIntensity.toFixed(2),
    ];
    if (isPhys) {
      base.push(
        (phys.clearcoat ?? 0).toFixed(2),
        (phys.clearcoatRoughness ?? 0).toFixed(2),
        (phys.sheen ?? 0).toFixed(2),
        phys.sheenColor?.getHexString() ?? '',
        (phys.transmission ?? 0).toFixed(2),
        (phys.ior ?? 1.5).toFixed(2),
      );
    }
    return base.join('|');
  }
  if (mat instanceof THREE.MeshBasicMaterial || mat instanceof THREE.MeshLambertMaterial) {
    const lm = mat as THREE.MeshLambertMaterial;
    return [
      mat.type,
      mat.color?.getHexString() ?? '',
      mat.opacity.toFixed(3),
      mat.transparent ? '1' : '0',
      mat.alphaTest.toFixed(3),
      mat.depthWrite ? '1' : '0',
      mat.side,
      mat.vertexColors ? '1' : '0',
      mat.map?.uuid ?? '',
      lm.emissive?.getHexString() ?? '',
    ].join('|');
  }
  // Any custom/shader material merges only with the exact same material instance
  return `uuid:${mat.uuid}`;
}

function collectBoneAndProtectedSets(asset: LoadedCharacterAsset): {
  boneNodes: Set<THREE.Object3D>;
  protectedNodes: Set<THREE.Object3D>;
} {
  const boneNodes = new Set<THREE.Object3D>();
  const protectedNodes = new Set<THREE.Object3D>();
  const rig = asset.rig;

  const maybeAddBone = (obj: THREE.Object3D | undefined) => {
    if (obj) boneNodes.add(obj);
  };
  const maybeAddProtected = (obj: THREE.Object3D | undefined) => {
    if (obj) protectedNodes.add(obj);
  };

  maybeAddBone(asset.root);
  maybeAddBone(rig.hips);
  maybeAddBone(rig.spine);
  maybeAddBone(rig.torso);
  maybeAddBone(rig.head);
  maybeAddBone(rig.leftShoulder);
  maybeAddBone(rig.leftArm);
  maybeAddBone(rig.leftForearm);
  maybeAddBone(rig.leftHand);
  maybeAddBone(rig.rightShoulder);
  maybeAddBone(rig.rightArm);
  maybeAddBone(rig.rightForearm);
  maybeAddBone(rig.rightHand);
  maybeAddBone(rig.leftLeg);
  maybeAddBone(rig.leftShin);
  maybeAddBone(rig.leftFoot);
  maybeAddBone(rig.leftToe);
  maybeAddBone(rig.rightLeg);
  maybeAddBone(rig.rightShin);
  maybeAddBone(rig.rightFoot);
  maybeAddBone(rig.rightToe);

  if (rig.leftFingers) {
    for (const chain of rig.leftFingers) {
      for (const bone of chain) maybeAddBone(bone);
    }
  }
  if (rig.rightFingers) {
    for (const chain of rig.rightFingers) {
      for (const bone of chain) maybeAddBone(bone);
    }
  }
  if (rig.skeleton) {
    for (const b of rig.skeleton.bones) boneNodes.add(b);
  }
  if (asset.vrmAvatar?.headAnchor) {
    boneNodes.add(asset.vrmAvatar.headAnchor);
  }

  // Strictly protect animated / dynamic non-bone pivots
  maybeAddProtected(rig.leftEyelid);
  maybeAddProtected(rig.rightEyelid);
  maybeAddProtected(rig.heldHandbag);
  maybeAddProtected(rig.capeOrScarf);
  maybeAddProtected(rig.hairBack);
  maybeAddProtected(rig.auraRing);
  maybeAddProtected(rig.skirtFront);
  maybeAddProtected(rig.skirtBack);
  maybeAddProtected(rig.skirtLeft);
  maybeAddProtected(rig.skirtRight);
  if (rig.necklacePendants) {
    for (const p of rig.necklacePendants) protectedNodes.add(p);
  }

  // Also treat headHolder groups as bone buckets (their children scale with head)
  asset.root.traverse((obj) => {
    if (obj.name === 'KarinVrmHeadHolder' || obj.name === 'KarinSculptedHeadHolder') {
      boneNodes.add(obj);
    }
    if (
      obj.userData.karinWeaponMount === true ||
      obj.userData.noMerge === true ||
      obj.userData.isDynamicPivot === true ||
      PROTECTED_NAME_RE.test(obj.name)
    ) {
      protectedNodes.add(obj);
    }
    if (obj instanceof THREE.Bone) {
      boneNodes.add(obj);
    }
  });

  return { boneNodes, protectedNodes };
}

interface MergeCandidate {
  mesh: THREE.Mesh;
  relMatrix: THREE.Matrix4;
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  attrSig: string;
  indexed: boolean;
}

interface BoneBucket {
  bone: THREE.Object3D;
  groups: Map<string, MergeCandidate[]>;
}

const _tmpScale = new THREE.Vector3();

function countVisibleMeshesAndTris(root: THREE.Object3D): { meshes: number; tris: number } {
  let meshes = 0;
  let tris = 0;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    meshes++;
    tris += getTriangleCount(obj.geometry);
  });
  return { meshes, tris };
}

/**
 * Optimizes a live character rig for Play mode using safe per-bone geometry batching.
 * Zero triangles are removed from visible garments; body SkinnedMesh and Verlet cloth
 * stay completely untouched.
 */
export function optimizeCharacterForPlay(
  asset: LoadedCharacterAsset,
  config?: KarinCharacterConfig,
  options?: { collectBuffers?: boolean },
): { stats: CharacterOptimizerStats; buffers: CachedMergedMeshBuffer[] } {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  asset.root.updateMatrixWorld(true);

  const before = countVisibleMeshesAndTris(asset.root);
  const { boneNodes, protectedNodes } = collectBoneAndProtectedSets(asset);
  const buckets = new Map<string, BoneBucket>();
  const buffers: CachedMergedMeshBuffer[] = [];

  let hiddenMicroShadows = 0;
  let skippedDynamicNodes = 0;

  // Count how many meshes reference each geometry UUID so we never dispose a shared geometry
  const geoRefCount = new Map<string, number>();
  asset.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      const id = obj.geometry.uuid;
      geoRefCount.set(id, (geoRefCount.get(id) ?? 0) + 1);
    }
  });

  const visit = (
    node: THREE.Object3D,
    currentBone: THREE.Object3D,
    accumMatrix: THREE.Matrix4,
  ) => {
    if (!node.visible) return;
    if (node !== asset.root && protectedNodes.has(node)) {
      skippedDynamicNodes++;
      return;
    }

    // Never touch cloth simulation meshes or skinned meshes
    if (node instanceof THREE.SkinnedMesh || node.name.includes('VerletCloth')) {
      skippedDynamicNodes++;
      return;
    }
    if (
      (node as THREE.InstancedMesh).isInstancedMesh ||
      (node instanceof THREE.Mesh && node.morphTargetInfluences?.length)
    ) {
      skippedDynamicNodes++;
      return;
    }

    let nextBone = currentBone;
    let nextMatrix = accumMatrix;

    if (node !== asset.root) {
      if (boneNodes.has(node)) {
        // Switching to a child bone starts a fresh bone-local batch bucket
        nextBone = node;
        nextMatrix = new THREE.Matrix4(); // identity relative to this bone
      } else {
        node.updateMatrix();
        nextMatrix = accumMatrix.clone().multiply(node.matrix);
      }
    }

    if (node instanceof THREE.Mesh) {
      // Disable castShadow strictly on tiny micro-parts (zipper pulls, links, gems, buttons)
      const geom = node.geometry;
      if (node.castShadow && geom?.attributes?.position) {
        if (!geom.boundingSphere) geom.computeBoundingSphere();
        node.getWorldScale(_tmpScale);
        const maxScale = Math.max(Math.abs(_tmpScale.x), Math.abs(_tmpScale.y), Math.abs(_tmpScale.z), 0.001);
        const worldRadius = (geom.boundingSphere?.radius ?? 0) * maxScale;
        if (worldRadius > 0 && worldRadius < MICRO_SHADOW_RADIUS_THRESHOLD) {
          node.castShadow = false;
          hiddenMicroShadows++;
        }
      }

      // Multi-material meshes or already-merged batches stay as-is
      if (Array.isArray(node.material) || node.userData.isMergedBoneBatch) {
        return;
      }

      // Skip negative-determinant transforms so triangle winding / normals never invert
      if (nextMatrix.determinant() <= 0) {
        skippedDynamicNodes++;
        return;
      }

      // Only merge static leaf meshes under the same bone
      if (node.children.length === 0 && geom?.attributes?.position && node.material) {
        let bucket = buckets.get(nextBone.uuid);
        if (!bucket) {
          bucket = { bone: nextBone, groups: new Map() };
          buckets.set(nextBone.uuid, bucket);
        }

        const matSig = buildMaterialSignature(node.material);
        const attrSig = getAttributeSignature(geom);
        const indexed = geom.index !== null;
        const groupKey = [
          matSig,
          attrSig,
          indexed ? 'idx' : 'raw',
          node.castShadow ? 'cs1' : 'cs0',
          node.receiveShadow ? 'rs1' : 'rs0',
          node.renderOrder,
        ].join('::');

        let list = bucket.groups.get(groupKey);
        if (!list) {
          list = [];
          bucket.groups.set(groupKey, list);
        }
        list.push({
          mesh: node,
          relMatrix: nextMatrix.clone(),
          material: node.material,
          castShadow: node.castShadow,
          receiveShadow: node.receiveShadow,
          renderOrder: node.renderOrder,
          attrSig,
          indexed,
        });
      }
      return;
    }

    // Snapshot children array because merging mutates parent.children later
    const children = node.children.slice();
    for (const child of children) {
      visit(child, nextBone, nextMatrix);
    }
  };

  visit(asset.root, asset.root, new THREE.Matrix4());

  let mergedBoneGroups = 0;
  const candidateEmptyParents = new Set<THREE.Object3D>();
  const geosToPossiblyDispose = new Set<THREE.BufferGeometry>();

  for (const bucket of buckets.values()) {
    for (const [groupKey, list] of bucket.groups) {
      if (list.length < 2) continue;

      const clonedGeoms: THREE.BufferGeometry[] = [];
      let canMerge = true;

      for (const item of list) {
        const g = item.mesh.geometry.clone();
        // Normalize transform strictly into the owning bone's local coordinate frame
        g.applyMatrix4(item.relMatrix);
        // Strip transient bounding volumes before merging
        g.boundingBox = null;
        g.boundingSphere = null;
        clonedGeoms.push(g);
      }

      if (!canMerge || clonedGeoms.length < 2) {
        clonedGeoms.forEach((g) => g.dispose());
        continue;
      }

      let merged: THREE.BufferGeometry | null = null;
      try {
        merged = mergeGeometries(clonedGeoms, false);
      } catch {
        merged = null;
      }

      // Cloned intermediate geometries are no longer needed once merged
      clonedGeoms.forEach((g) => g.dispose());

      if (!merged) continue;

      merged.computeBoundingBox();
      merged.computeBoundingSphere();

      const rep = list[0];
      const mergedMesh = new THREE.Mesh(merged, rep.material);
      mergedMesh.name = `MergedBoneBatch_${bucket.bone.name || 'bone'}_${mergedBoneGroups}`;
      mergedMesh.castShadow = rep.castShadow;
      mergedMesh.receiveShadow = rep.receiveShadow;
      mergedMesh.renderOrder = rep.renderOrder;
      mergedMesh.userData.isMergedBoneBatch = true;
      bucket.bone.add(mergedMesh);

      if (options?.collectBuffers) {
        const pos = merged.attributes.position as THREE.BufferAttribute | undefined;
        const norm = merged.attributes.normal as THREE.BufferAttribute | undefined;
        const uv = merged.attributes.uv as THREE.BufferAttribute | undefined;
        const idx = merged.index;
        if (pos) {
          buffers.push({
            id: mergedMesh.name,
            bonePath: bucket.bone.name || bucket.bone.uuid,
            materialSignature: groupKey.slice(0, 120),
            positions: pos.array.slice(0) as Float32Array,
            normals: norm ? (norm.array.slice(0) as Float32Array) : null,
            uvs: uv ? (uv.array.slice(0) as Float32Array) : null,
            indices: idx ? (idx.array.slice(0) as Uint32Array | Uint16Array) : null,
            vertexCount: pos.count,
          });
        }
      }

      for (const item of list) {
        const parent = item.mesh.parent;
        if (parent) {
          parent.remove(item.mesh);
          if (parent !== bucket.bone && parent !== asset.root) {
            candidateEmptyParents.add(parent);
          }
        }
        const origGeo = item.mesh.geometry;
        if (origGeo) {
          const left = (geoRefCount.get(origGeo.uuid) ?? 1) - 1;
          geoRefCount.set(origGeo.uuid, left);
          if (left <= 0) geosToPossiblyDispose.add(origGeo);
        }
      }

      mergedBoneGroups++;
    }
  }

  for (const geo of geosToPossiblyDispose) {
    geo.dispose();
  }

  // Prune empty non-bone, non-protected helper groups left behind after batching
  for (const group of candidateEmptyParents) {
    let cur: THREE.Object3D | null = group;
    while (
      cur &&
      cur !== asset.root &&
      cur.children.length === 0 &&
      !boneNodes.has(cur) &&
      !protectedNodes.has(cur)
    ) {
      const parent: THREE.Object3D | null = cur.parent;
      parent?.remove(cur);
      cur = parent;
    }
  }

  const after = countVisibleMeshesAndTris(asset.root);
  const elapsedMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start;
  const cacheKey = config
    ? computeCharacterCacheKey(config.id, computeWardrobeFingerprint(config))
    : undefined;

  return {
    stats: {
      originalDrawCalls: before.meshes,
      mergedDrawCalls: after.meshes,
      originalTriangles: before.tris,
      mergedTriangles: after.tris,
      hiddenMicroShadows,
      mergedBoneGroups,
      skippedDynamicNodes,
      elapsedMs: Number(elapsedMs.toFixed(2)),
      cacheKey,
    },
    buffers,
  };
}

export function computeWardrobeFingerprint(config: KarinCharacterConfig): string {
  const payload = JSON.stringify({
    g: config.genderStyle,
    h: config.heightScale,
    hs: config.headScale,
    s: config.skinColor,
    hc: config.hairColor,
    ec: config.eyeColor,
    w: config.wardrobe ?? null,
    cm: config.customModelId ?? null,
  });
  let hash = 5381;
  for (let i = 0; i < payload.length; i++) {
    hash = ((hash << 5) + hash + payload.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(36);
}

/**
 * Off-screen bake run ONLY when the user presses Save in CharacterStudioEditor.
 * Builds a temporary rig, merges static per-bone batches safely, caches the compact
 * summary & merged buffers in IndexedDB via idb-keyval (ZERO raw GLB saved, ZERO permissions),
 * then immediately disposes the temporary rig without touching the live editor preview.
 */
export async function bakeAndCacheOptimizedCharacter(
  config: KarinCharacterConfig,
  renderer?: THREE.WebGLRenderer,
): Promise<CachedBakedCharacterSummary | null> {
  let tempAsset: LoadedCharacterAsset | null = null;
  try {
    tempAsset = await buildStylizedAnimeCharacterWithVrm(config, config.wardrobe, renderer);
    const { stats, buffers } = optimizeCharacterForPlay(tempAsset, config, {
      collectBuffers: true,
    });
    const key =
      stats.cacheKey ??
      computeCharacterCacheKey(config.id, computeWardrobeFingerprint(config));
    const summary: CachedBakedCharacterSummary = {
      key,
      characterId: config.id,
      savedAt: Date.now(),
      originalDrawCalls: stats.originalDrawCalls,
      mergedDrawCalls: stats.mergedDrawCalls,
      originalTriangles: stats.originalTriangles,
      mergedTriangles: stats.mergedTriangles,
      hiddenMicroShadows: stats.hiddenMicroShadows,
      mergedBoneGroups: stats.mergedBoneGroups,
      mergedMeshes: buffers,
    };
    await saveBakedCharacterSummary(summary);
    return summary;
  } catch {
    return null;
  } finally {
    if (tempAsset) {
      tempAsset.clothSim?.dispose();
      tempAsset.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
        }
      });
    }
  }
}
