import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import type { GarmentCoverage } from './animeMeshSculptor';
import { configureCompressedGltfLoader, waitForMeshoptReady } from './assetLoaders';
import { loadDecodedVrmCache, saveDecodedVrmCache } from './characterAssetCache';

export type KarinVrmVariant = 'fem' | 'masc';

export interface LoadedKarinVrmAvatar {
  vrm: VRM;
  variant: KarinVrmVariant;
  baseScale: number;
  vrmRestHipsY: number;
  headAnchor?: THREE.Object3D;
  skHead?: THREE.Object3D;
}

export interface KarinVrmPoseInput {
  hipY: number;
  hipRestY: number;
  spineX: number;
  torsoX: number;
  torsoY: number;
  headX: number;
  headY: number;
  leftArmX: number;
  leftArmZ: number;
  leftForeX: number;
  rightArmX: number;
  rightArmZ: number;
  rightForeX: number;
  leftLegX: number;
  leftShinX: number;
  leftFootX: number;
  rightLegX: number;
  rightShinX: number;
  rightFootX: number;
  leftFingerCurl: number;
  rightFingerCurl: number;
  blinkAmt: number;
  mouthStyle?: string;
  hipsRotX?: number;
  hipsRotY?: number;
  hipsRotZ?: number;
  leftLegZ?: number;
  rightLegZ?: number;
  leftArmY?: number;
  rightArmY?: number;
  torsoZ?: number;
}

const VRM_PATHS: Record<KarinVrmVariant, string> = {
  fem: '/models/karin_fem.vrm',
  masc: '/models/karin_masc.vrm',
};

const cachedVrmBuffers: Partial<Record<KarinVrmVariant, Promise<ArrayBuffer>>> = {};

const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _qDropLeft = new THREE.Quaternion().setFromAxisAngle(_axisZ, Math.PI / 2);
const _qDropRight = new THREE.Quaternion().setFromAxisAngle(_axisZ, -Math.PI / 2);
const _qSwingX = new THREE.Quaternion();
const _qSwingZ = new THREE.Quaternion();
const _headWPos = new THREE.Vector3();
const _headWQuat = new THREE.Quaternion();
const _headParentInvQuat = new THREE.Quaternion();

const VRM_CACHE_NAME = 'karins-vrm-cache-v1';

async function fetchAndCacheVrm(
  variant: KarinVrmVariant,
  url: string,
): Promise<ArrayBuffer> {
  // 1. Zero-permission IndexedDB cache via idb-keyval (fastest persistent path on mobile/Android WebView)
  const idbHit = await loadDecodedVrmCache(variant);
  if (idbHit && idbHit.byteLength > 1024) {
    return idbHit;
  }

  // 2. Fallback check in Cache API (existing users who already cached via SW/Cache API)
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(VRM_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        const buf = await cached.arrayBuffer();
        void saveDecodedVrmCache(variant, buf);
        return buf;
      }
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Failed to fetch ${url} (${res.status})`);
      }
      const clone = res.clone();
      const buf = await res.arrayBuffer();
      void saveDecodedVrmCache(variant, buf);
      void cache.put(url, clone).catch(() => {});
      return buf;
    } catch {
      // Fallback to direct fetch when Cache API is blocked/full
    }
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  void saveDecodedVrmCache(variant, buf);
  return buf;
}

function fetchVrmBuffer(variant: KarinVrmVariant): Promise<ArrayBuffer> {
  if (!cachedVrmBuffers[variant]) {
    cachedVrmBuffers[variant] = fetchAndCacheVrm(variant, VRM_PATHS[variant]).catch(
      (err) => {
        delete cachedVrmBuffers[variant];
        throw err;
      },
    );
  }
  return cachedVrmBuffers[variant]!;
}

export function preloadKarinVrmAvatars(preferred?: KarinVrmVariant): void {
  if (preferred) {
    void fetchVrmBuffer(preferred).catch(() => {});
    return;
  }
  void fetchVrmBuffer('fem').catch(() => {});
  void fetchVrmBuffer('masc').catch(() => {});
}

function computeRelativeTint(
  targetHex: string,
  refHex: string,
  strength: number,
): THREE.Color {
  const target = new THREE.Color(targetHex);
  const ref = new THREE.Color(refHex);
  const r = THREE.MathUtils.lerp(
    1,
    THREE.MathUtils.clamp(target.r / Math.max(ref.r, 0.04), 0.35, 1.35),
    strength,
  );
  const g = THREE.MathUtils.lerp(
    1,
    THREE.MathUtils.clamp(target.g / Math.max(ref.g, 0.04), 0.35, 1.35),
    strength,
  );
  const b = THREE.MathUtils.lerp(
    1,
    THREE.MathUtils.clamp(target.b / Math.max(ref.b, 0.04), 0.35, 1.35),
    strength,
  );
  return new THREE.Color(r, g, b);
}

function tintVrmMaterials(vrm: VRM, config: ResolvedCharacterConfig): void {
  const skinMul = computeRelativeTint(config.skinColor, '#f4dfd3', 0.8);
  const skinShadeBoost = new THREE.Color('#ffd6c2');
  const irisTint = new THREE.Color(config.eyeColor);
  const browMul = computeRelativeTint(config.hairColor, '#2e2420', 0.55);

  vrm.scene.traverse((obj) => {
    const objName = obj.name.toLowerCase();
    if (objName.includes('hairback')) {
      obj.visible = false;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const matName = (mat.name || '').toLowerCase();
      if (matName.includes('hairback')) {
        obj.visible = false;
        return;
      }

      const m = mat as THREE.MeshStandardMaterial & {
        shadeColorFactor?: THREE.Color;
      };

      if (matName.includes('skin') && m.color) {
        m.color.multiply(skinMul);
        if (m.shadeColorFactor) {
          m.shadeColorFactor.lerp(skinShadeBoost, 0.35);
          m.shadeColorFactor.multiply(skinMul);
        }
      } else if (matName.includes('eyeiris') && m.color) {
        m.color.lerp(irisTint, 0.78);
        if (m.shadeColorFactor) {
          m.shadeColorFactor.lerp(irisTint, 0.55);
        }
      } else if (matName.includes('facebrow') && m.color) {
        m.color.multiply(browMul);
      }
    }
  });
}

function hideCoveredVrmBodyTriangles(vrm: VRM, coverage: GarmentCoverage): void {
  const hiddenBones: string[] = [];
  if (coverage.hideLowerTorso) hiddenBones.push('spine');
  if (coverage.hideUpperTorso) {
    hiddenBones.push('chest', 'upperChest', 'leftShoulder', 'rightShoulder');
  }
  if (coverage.hidePelvis) hiddenBones.push('hips');
  if (coverage.hideUpperArms) hiddenBones.push('leftUpperArm', 'rightUpperArm');
  if (coverage.hideLowerArms) hiddenBones.push('leftLowerArm', 'rightLowerArm');
  if (coverage.hideThighs) hiddenBones.push('leftUpperLeg', 'rightUpperLeg');
  if (coverage.hideCalves) hiddenBones.push('leftLowerLeg', 'rightLowerLeg');
  if (coverage.hideFeet) {
    hiddenBones.push('leftFoot', 'rightFoot', 'leftToes', 'rightToes');
  }
  if (hiddenBones.length === 0) return;

  const hiddenNodes = new Set<THREE.Object3D>();
  for (const boneName of hiddenBones) {
    const node = vrm.humanoid.getRawBoneNode(
      boneName as Parameters<VRM['humanoid']['getRawBoneNode']>[0],
    );
    if (node) hiddenNodes.add(node);
  }
  if (hiddenNodes.size === 0) return;

  vrm.scene.traverse((obj) => {
    if (!(obj instanceof THREE.SkinnedMesh)) return;
    const objName = obj.name.toLowerCase();
    const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isBodyMesh =
      objName.includes('body') ||
      matList.some((m) => (m?.name || '').toLowerCase().includes('body_00_skin'));
    if (!isBodyMesh) return;

    const geom = obj.geometry;
    const skinIdx = geom.getAttribute('skinIndex');
    const skinWt = geom.getAttribute('skinWeight');
    if (!skinIdx || !skinWt || !obj.skeleton) return;

    const hiddenBoneIndices = new Set<number>();
    const keptBoneIndices = new Set<number>();
    const thighBoneIndices = new Set<number>();
    const calfBoneIndices = new Set<number>();
    const thighNodes = new Set<THREE.Object3D>();
    const calfNodes = new Set<THREE.Object3D>();
    for (const bn of ['leftUpperLeg', 'rightUpperLeg'] as const) {
      const n = vrm.humanoid.getRawBoneNode(bn);
      if (n) thighNodes.add(n);
    }
    for (const bn of ['leftLowerLeg', 'rightLowerLeg'] as const) {
      const n = vrm.humanoid.getRawBoneNode(bn);
      if (n) calfNodes.add(n);
    }

    obj.skeleton.bones.forEach((b, idx) => {
      const bName = b.name.toLowerCase();
      if (thighNodes.has(b)) thighBoneIndices.add(idx);
      if (calfNodes.has(b)) calfBoneIndices.add(idx);
      if (
        hiddenNodes.has(b) ||
        (coverage.hideUpperTorso && bName.includes('bust'))
      ) {
        hiddenBoneIndices.add(idx);
      } else {
        keptBoneIndices.add(idx);
      }
    });
    if (hiddenBoneIndices.size === 0) return;

    const indexAttr = geom.getIndex();
    const posAttr = geom.getAttribute('position');
    const posCount = posAttr?.count ?? 0;
    const triSourceCount = indexAttr ? indexAttr.count : posCount;
    if (triSourceCount < 3) return;

    const useYCutoff =
      coverage.thighHideMinY !== undefined ||
      coverage.calfHideMinY !== undefined;
    const fullPantsCovered = !!(coverage.hideThighs && coverage.hideCalves && !useYCutoff);
    const exposedMidriff = !coverage.hideLowerTorso;
    const keepThreshold = exposedMidriff ? 0.1 : fullPantsCovered ? 0.48 : 0.22;
    const hideThreshold = exposedMidriff ? 0.86 : fullPantsCovered ? 0.48 : 0.68;

    const vertHidden = new Float32Array(posCount);
    const vertKept = new Float32Array(posCount);
    const vertThigh = new Float32Array(posCount);
    const vertCalf = new Float32Array(posCount);
    const vertWorldY = useYCutoff ? new Float32Array(posCount) : null;
    const _v = new THREE.Vector3();

    for (let v = 0; v < posCount; v++) {
      let h = 0;
      let k = 0;
      let th = 0;
      let cf = 0;
      for (let j = 0; j < 4; j++) {
        const w =
          j === 0
            ? skinWt.getX(v)
            : j === 1
              ? skinWt.getY(v)
              : j === 2
                ? skinWt.getZ(v)
                : skinWt.getW(v);
        if (w <= 0.001) continue;
        const b =
          j === 0
            ? skinIdx.getX(v)
            : j === 1
              ? skinIdx.getY(v)
              : j === 2
                ? skinIdx.getZ(v)
                : skinIdx.getW(v);
        if (thighBoneIndices.has(b)) th += w;
        if (calfBoneIndices.has(b)) cf += w;
        if (hiddenBoneIndices.has(b)) h += w;
        else if (keptBoneIndices.has(b)) k += w;
      }
      vertHidden[v] = h;
      vertKept[v] = k;
      vertThigh[v] = th;
      vertCalf[v] = cf;
      if (vertWorldY && posAttr) {
        _v.fromBufferAttribute(posAttr, v).applyMatrix4(obj.matrixWorld);
        vertWorldY[v] = _v.y;
      }
    }

    const keptIndices: number[] = [];
    for (let i = 0; i + 2 < triSourceCount; i += 3) {
      const a = indexAttr ? indexAttr.getX(i) : i;
      const b = indexAttr ? indexAttr.getX(i + 1) : i + 1;
      const c = indexAttr ? indexAttr.getX(i + 2) : i + 2;

      if (vertWorldY) {
        const avgY = (vertWorldY[a] + vertWorldY[b] + vertWorldY[c]) / 3;
        const avgThigh = (vertThigh[a] + vertThigh[b] + vertThigh[c]) / 3;
        const avgCalf = (vertCalf[a] + vertCalf[b] + vertCalf[c]) / 3;
        // Preserve exposed skin triangles cleanly below garment hem cutoffs
        if (
          coverage.thighHideMinY !== undefined &&
          avgThigh > 0.35 &&
          avgY < coverage.thighHideMinY
        ) {
          keptIndices.push(a, b, c);
          continue;
        }
        if (
          coverage.calfHideMinY !== undefined &&
          avgCalf > 0.35 &&
          avgY < coverage.calfHideMinY
        ) {
          keptIndices.push(a, b, c);
          continue;
        }
      }

      const keepMax = Math.max(vertKept[a], vertKept[b], vertKept[c]);
      const hiddenMin = Math.min(vertHidden[a], vertHidden[b], vertHidden[c]);
      if (keepMax > keepThreshold || hiddenMin < hideThreshold) {
        keptIndices.push(a, b, c);
      }
    }

    geom.setIndex(keptIndices);
    geom.clearGroups();
    if (keptIndices.length > 0) {
      geom.addGroup(0, keptIndices.length, 0);
    }
  });
}

export async function buildVrmBaseAvatar(
  config: ResolvedCharacterConfig,
  coverage: GarmentCoverage,
  parentRoot: THREE.Group,
  renderer?: THREE.WebGLRenderer,
): Promise<LoadedKarinVrmAvatar | null> {
  const variant: KarinVrmVariant =
    config.genderStyle === 'masculine' ? 'masc' : 'fem';

  try {
    await waitForMeshoptReady();
    const buffer = await fetchVrmBuffer(variant);
    const loader = new GLTFLoader();
    configureCompressedGltfLoader(loader, renderer);
    loader.register((parser) => new VRMLoaderPlugin(parser));
    const gltf = await loader.parseAsync(buffer.slice(0), '/models/');
    const vrm = gltf.userData.vrm as VRM | undefined;
    if (!vrm) return null;

    VRMUtils.rotateVRM0(vrm);
    vrm.scene.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(vrm.scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const rawH = size.y > 0.25 ? size.y : 1.65;
    const baseScale = 1.72 / rawH;

    vrm.scene.scale.setScalar(baseScale);
    vrm.scene.position.set(0, -box.min.y * baseScale, 0);
    vrm.scene.updateMatrixWorld(true);

    tintVrmMaterials(vrm, config);
    hideCoveredVrmBodyTriangles(vrm, coverage);

    parentRoot.add(vrm.scene);
    const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
    const vrmRestHipsY = hipsNode ? hipsNode.position.y : 0.94;

    return {
      vrm,
      variant,
      baseScale,
      vrmRestHipsY,
    };
  } catch {
    return null;
  }
}

export function syncKarinVrmPose(
  avatar: LoadedKarinVrmAvatar | undefined,
  pose: KarinVrmPoseInput,
  dt: number,
): void {
  if (!avatar) return;
  const { vrm, baseScale, vrmRestHipsY } = avatar;
  const hum = vrm.humanoid;
  if (!hum) return;

  const hips = hum.getNormalizedBoneNode('hips');
  if (hips) {
    hips.position.y = vrmRestHipsY + (pose.hipY - pose.hipRestY) / baseScale;
    hips.rotation.set(
      -(pose.hipsRotX ?? 0),
      pose.hipsRotY ?? 0,
      pose.hipsRotZ ?? 0,
    );
  }

  const spine = hum.getNormalizedBoneNode('spine');
  if (spine) spine.rotation.set(-pose.spineX, 0, 0);

  const chest = hum.getNormalizedBoneNode('chest');
  if (chest) chest.rotation.set(-pose.torsoX, pose.torsoY, pose.torsoZ ?? 0);

  const head = hum.getNormalizedBoneNode('head');
  if (head) head.rotation.set(-pose.headX, pose.headY, 0);

  const applyArm = (
    node: THREE.Object3D | null,
    armX: number,
    armZ: number,
    armY: number,
    dropQuat: THREE.Quaternion,
  ) => {
    if (!node) return;
    _qSwingX.setFromAxisAngle(_axisX, -armX);
    _qSwingZ.setFromAxisAngle(_axisZ, -armZ);
    node.quaternion.copy(_qSwingX).multiply(_qSwingZ).multiply(dropQuat);
    if (armY !== 0) {
      node.rotateY(armY);
    }
  };

  applyArm(
    hum.getNormalizedBoneNode('leftUpperArm'),
    pose.leftArmX,
    pose.leftArmZ,
    pose.leftArmY ?? 0,
    _qDropLeft,
  );
  applyArm(
    hum.getNormalizedBoneNode('rightUpperArm'),
    pose.rightArmX,
    pose.rightArmZ,
    pose.rightArmY ?? 0,
    _qDropRight,
  );

  const leftFore = hum.getNormalizedBoneNode('leftLowerArm');
  if (leftFore) leftFore.rotation.set(0, pose.leftForeX, 0);

  const rightFore = hum.getNormalizedBoneNode('rightLowerArm');
  if (rightFore) rightFore.rotation.set(0, -pose.rightForeX, 0);

  const leftLeg = hum.getNormalizedBoneNode('leftUpperLeg');
  if (leftLeg) leftLeg.rotation.set(-pose.leftLegX, 0, pose.leftLegZ ?? 0);
  const leftShin = hum.getNormalizedBoneNode('leftLowerLeg');
  if (leftShin) leftShin.rotation.set(-pose.leftShinX, 0, 0);
  const leftFoot = hum.getNormalizedBoneNode('leftFoot');
  if (leftFoot) leftFoot.rotation.set(-pose.leftFootX, 0, 0);

  const rightLeg = hum.getNormalizedBoneNode('rightUpperLeg');
  if (rightLeg) rightLeg.rotation.set(-pose.rightLegX, 0, pose.rightLegZ ?? 0);
  const rightShin = hum.getNormalizedBoneNode('rightLowerLeg');
  if (rightShin) rightShin.rotation.set(-pose.rightShinX, 0, 0);
  const rightFoot = hum.getNormalizedBoneNode('rightFoot');
  if (rightFoot) rightFoot.rotation.set(-pose.rightFootX, 0, 0);

  const curlHand = (side: 'left' | 'right', curl: number) => {
    const sign = side === 'left' ? 1 : -1;
    const thumbProx = hum.getNormalizedBoneNode(`${side}ThumbProximal`);
    const thumbDist = hum.getNormalizedBoneNode(`${side}ThumbDistal`);
    if (thumbProx) thumbProx.rotation.set(0, sign * curl * -0.22, sign * curl * 0.32);
    if (thumbDist) thumbDist.rotation.set(0, sign * curl * -0.18, sign * curl * 0.28);

    const fingerNames = ['Index', 'Middle', 'Ring', 'Little'] as const;
    fingerNames.forEach((fname, idx) => {
      const bias = 1 + idx * 0.08;
      const pNode = hum.getNormalizedBoneNode(
        `${side}${fname}Proximal` as Parameters<typeof hum.getNormalizedBoneNode>[0],
      );
      const iNode = hum.getNormalizedBoneNode(
        `${side}${fname}Intermediate` as Parameters<typeof hum.getNormalizedBoneNode>[0],
      );
      const dNode = hum.getNormalizedBoneNode(
        `${side}${fname}Distal` as Parameters<typeof hum.getNormalizedBoneNode>[0],
      );
      if (pNode) pNode.rotation.set(0, 0, sign * curl * 0.72 * bias);
      if (iNode) iNode.rotation.set(0, 0, sign * curl * 0.82 * bias);
      if (dNode) dNode.rotation.set(0, 0, sign * curl * 0.45 * bias);
    });
  };
  curlHand('left', pose.leftFingerCurl);
  curlHand('right', pose.rightFingerCurl);

  const expr = vrm.expressionManager;
  if (expr) {
    expr.setValue('blink', THREE.MathUtils.clamp(pose.blinkAmt, 0, 1));
    expr.setValue(
      'happy',
      pose.mouthStyle === 'smile' ? 0.38 : pose.mouthStyle === 'confident' ? 0.2 : 0,
    );
    expr.setValue('relaxed', pose.mouthStyle === 'calm' ? 0.36 : 0);
    expr.setValue('angry', pose.mouthStyle === 'serious' ? 0.14 : 0);
  }

  vrm.update(dt);

  if (avatar.headAnchor && avatar.skHead && avatar.skHead.parent) {
    avatar.vrm.scene.updateMatrixWorld(true);
    avatar.skHead.parent.updateMatrixWorld(true);
    avatar.headAnchor.getWorldPosition(_headWPos);
    avatar.headAnchor.getWorldQuaternion(_headWQuat);
    avatar.skHead.parent.worldToLocal(_headWPos);
    avatar.skHead.parent.getWorldQuaternion(_headParentInvQuat).invert();
    avatar.skHead.position.copy(_headWPos);
    avatar.skHead.quaternion.copy(_headParentInvQuat).multiply(_headWQuat);
  }
}
