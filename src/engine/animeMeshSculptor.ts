import * as THREE from 'three';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import type { CharacterMaterialSet } from './proceduralTextures';
import { bindMeshToSkeleton, type HumanoidSkeletonRig } from './skeletonBuilder';

export type BoneWeightPair = [number, number];

export interface LoftRing {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  /** Shapes front (+Z) chest / bust fullness or flattens back */
  frontBulge?: number;
  /** Creates vertical cloth pleats around perimeter */
  pleatAmp?: number;
  pleatCount?: number;
  /** Optional open front coat slit gap around angle 0 (+Z) */
  frontGapHalfAngle?: number;
  weights: BoneWeightPair[];
}

export interface LoftOptions {
  radialSegments?: number;
  capBottom?: boolean;
  capTop?: boolean;
  /** Adds a subtle inward thickness return lip at start/end for cloth hems & collars */
  hemThickness?: number;
  hemDepth?: number;
}

/**
 * Generates a smooth, watertight or hem-thickened BufferGeometry with skinIndex / skinWeight
 * for continuous SkinnedMesh deformation without gaps or cylindrical flatness.
 */
export function createLoftedSkinnedGeometry(
  inputRings: LoftRing[],
  options: LoftOptions = {},
): THREE.BufferGeometry {
  const radialSegs = options.radialSegments ?? 20;
  const rings = [...inputRings];

  // Add real 3D cloth wall thickness fold at hems/cuffs if requested
  if (options.hemThickness && options.hemThickness > 0 && rings.length >= 2) {
    const first = rings[0];
    const second = rings[1];
    const depth = options.hemDepth ?? 0.016;
    const dirY = Math.sign(second.y - first.y) || 1;
    rings.unshift({
      ...first,
      y: first.y + dirY * depth,
      rx: Math.max(0.008, first.rx - options.hemThickness),
      rz: Math.max(0.008, first.rz - options.hemThickness),
      pleatAmp: (first.pleatAmp ?? 0) * 0.6,
    });
    const last = rings[rings.length - 1];
    const prev = rings[rings.length - 2];
    const endDirY = Math.sign(prev.y - last.y) || -1;
    rings.push({
      ...last,
      y: last.y + endDirY * depth,
      rx: Math.max(0.008, last.rx - options.hemThickness),
      rz: Math.max(0.008, last.rz - options.hemThickness),
      pleatAmp: (last.pleatAmp ?? 0) * 0.6,
    });
  }

  const ringCount = rings.length;
  const vertsPerRing = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const packWeights = (pairs: BoneWeightPair[]) => {
    const idx = [0, 0, 0, 0];
    const wt = [0, 0, 0, 0];
    let total = 0;
    for (let i = 0; i < Math.min(4, pairs.length); i++) {
      idx[i] = pairs[i][0];
      wt[i] = Math.max(0, pairs[i][1]);
      total += wt[i];
    }
    if (total > 0.0001) {
      for (let i = 0; i < 4; i++) wt[i] /= total;
    } else {
      wt[0] = 1;
    }
    return { idx, wt };
  };

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, ringCount - 1);
    const { idx, wt } = packWeights(ring.weights);
    const pCount = ring.pleatCount ?? 10;
    const pAmp = ring.pleatAmp ?? 0;
    const frontBulge = ring.frontBulge ?? 0;
    const gapAngle = ring.frontGapHalfAngle ?? 0;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      // Start at angle = 0 (+Z front) or gapAngle -> (2PI - gapAngle) for open front coats!
      const theta =
        gapAngle > 0.01
          ? gapAngle + u * (Math.PI * 2 - gapAngle * 2)
          : u * Math.PI * 2;

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let radX = ring.rx;
      let radZ = ring.rz;

      if (pAmp !== 0) {
        const pleat = Math.sin(theta * pCount) * pAmp;
        radX += pleat;
        radZ += pleat;
      }

      let px = ring.x + sinT * radX;
      let pz = ring.z + cosT * radZ;

      // Subtle anatomical chest / spine contour when cosT > 0 (front) vs < 0 (back)
      if (frontBulge !== 0) {
        if (cosT > 0) {
          pz += Math.pow(cosT, 1.8) * frontBulge;
        } else {
          pz -= Math.pow(-cosT, 2.2) * (frontBulge * 0.25);
        }
      }

      positions.push(px, ring.y, pz);
      uvs.push(u, v);
      skinIndices.push(idx[0], idx[1], idx[2], idx[3]);
      skinWeights.push(wt[0], wt[1], wt[2], wt[3]);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * vertsPerRing + s;
      const b = a + vertsPerRing;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  if (options.capBottom && ringCount >= 1) {
    const ring = rings[0];
    const centerIdx = positions.length / 3;
    const { idx, wt } = packWeights(ring.weights);
    positions.push(ring.x, ring.y, ring.z);
    uvs.push(0.5, 0);
    skinIndices.push(idx[0], idx[1], idx[2], idx[3]);
    skinWeights.push(wt[0], wt[1], wt[2], wt[3]);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(centerIdx, s, s + 1);
    }
  }

  if (options.capTop && ringCount >= 1) {
    const ring = rings[ringCount - 1];
    const base = (ringCount - 1) * vertsPerRing;
    const centerIdx = positions.length / 3;
    const { idx, wt } = packWeights(ring.weights);
    positions.push(ring.x, ring.y, ring.z);
    uvs.push(0.5, 1);
    skinIndices.push(idx[0], idx[1], idx[2], idx[3]);
    skinWeights.push(wt[0], wt[1], wt[2], wt[3]);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(centerIdx, base + s + 1, base + s);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv2', new THREE.Float32BufferAttribute(uvs.slice(), 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildArticulatedHandGeometry(
  side: 1 | -1,
  rig: HumanoidSkeletonRig,
): THREE.BufferGeometry {
  const prefix = side === 1 ? 'Left' : 'Right';
  const handBone = rig.boneIndex[`${prefix}Hand`];
  const wristX = side * (rig.shoulderX + rig.upperArmX);
  const wristY = 0.89 + 0.11 + 0.18 + 0.165 - 0.015 - 0.245 - 0.225;

  const parts: THREE.BufferGeometry[] = [];

  // 1. Ergonomic bevelled palm (not a sphere!)
  const palmRings: LoftRing[] = [
    { x: wristX, y: wristY + 0.008, z: 0, rx: 0.016, rz: 0.025, weights: [[handBone, 1]] },
    { x: wristX, y: wristY - 0.018, z: 0.003, rx: 0.018, rz: 0.036, weights: [[handBone, 1]] },
    { x: wristX, y: wristY - 0.052, z: 0.002, rx: 0.015, rz: 0.039, weights: [[handBone, 1]] },
    { x: wristX, y: wristY - 0.072, z: 0, rx: 0.012, rz: 0.034, weights: [[handBone, 1]] },
  ];
  parts.push(
    createLoftedSkinnedGeometry(palmRings, {
      radialSegments: 12,
      capBottom: true,
      capTop: true,
    }),
  );

  // 2. Five independent articulated 2-joint fingers bound cleanly to finger bones
  const fingerDefs: Array<{
    key: string;
    ox: number;
    oy: number;
    oz: number;
    len1: number;
    len2: number;
    r: number;
    tiltZ: number;
    tiltX: number;
  }> = [
    { key: 'Thumb', ox: -side * 0.01, oy: -0.024, oz: 0.03, len1: 0.024, len2: 0.022, r: 0.0085, tiltZ: -side * 0.35, tiltX: 0.32 },
    { key: 'Index', ox: -side * 0.003, oy: -0.072, oz: 0.025, len1: 0.028, len2: 0.023, r: 0.0072, tiltZ: 0, tiltX: 0.05 },
    { key: 'Middle', ox: 0, oy: -0.076, oz: 0.008, len1: 0.031, len2: 0.025, r: 0.0074, tiltZ: 0, tiltX: 0 },
    { key: 'Ring', ox: 0, oy: -0.073, oz: -0.009, len1: 0.028, len2: 0.023, r: 0.007, tiltZ: 0, tiltX: -0.03 },
    { key: 'Pinky', ox: side * 0.003, oy: -0.067, oz: -0.024, len1: 0.022, len2: 0.018, r: 0.006, tiltZ: 0, tiltX: -0.08 },
  ];

  for (const f of fingerDefs) {
    const b1 = rig.boneIndex[`${prefix}Hand${f.key}1`];
    const b2 = rig.boneIndex[`${prefix}Hand${f.key}2`];
    const baseX = wristX + f.ox;
    const baseY = wristY + f.oy;
    const baseZ = f.oz;

    const midX = baseX + Math.sin(f.tiltZ) * f.len1;
    const midY = baseY - f.len1;
    const midZ = baseZ + Math.sin(f.tiltX) * f.len1;

    const tipX = midX + Math.sin(f.tiltZ) * f.len2;
    const tipY = midY - f.len2;
    const tipZ = midZ + Math.sin(f.tiltX) * f.len2;

    const fGeo = createLoftedSkinnedGeometry(
      [
        { x: baseX, y: baseY + 0.005, z: baseZ, rx: f.r * 1.05, rz: f.r * 1.05, weights: [[handBone, 0.45], [b1, 0.55]] },
        { x: (baseX + midX) * 0.5, y: (baseY + midY) * 0.5, z: (baseZ + midZ) * 0.5, rx: f.r, rz: f.r, weights: [[b1, 1]] },
        { x: midX, y: midY, z: midZ, rx: f.r * 0.92, rz: f.r * 0.92, weights: [[b1, 0.45], [b2, 0.55]] },
        { x: (midX + tipX) * 0.5, y: (midY + tipY) * 0.5, z: (midZ + tipZ) * 0.5, rx: f.r * 0.8, rz: f.r * 0.8, weights: [[b2, 1]] },
        { x: tipX, y: tipY, z: tipZ, rx: f.r * 0.45, rz: f.r * 0.45, weights: [[b2, 1]] },
      ],
      { radialSegments: 8, capBottom: true, capTop: true },
    );
    parts.push(fGeo);
  }

  return mergeSkinnedBufferGeometries(parts);
}

export function mergeSkinnedBufferGeometries(
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geometries) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const uv2 = new Float32Array(totalVerts * 2);
  const skinIdx = new Uint16Array(totalVerts * 4);
  const skinWt = new Float32Array(totalVerts * 4);
  const index = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geometries) {
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array as Float32Array, vOffset * 3);
    if (g.attributes.normal) {
      norm.set(g.attributes.normal.array as Float32Array, vOffset * 3);
    }
    if (g.attributes.uv) {
      uv.set(g.attributes.uv.array as Float32Array, vOffset * 2);
    }
    if (g.attributes.uv2) {
      uv2.set(g.attributes.uv2.array as Float32Array, vOffset * 2);
    } else if (g.attributes.uv) {
      uv2.set(g.attributes.uv.array as Float32Array, vOffset * 2);
    }
    if (g.attributes.skinIndex) {
      skinIdx.set(g.attributes.skinIndex.array as Uint16Array, vOffset * 4);
    }
    if (g.attributes.skinWeight) {
      skinWt.set(g.attributes.skinWeight.array as Float32Array, vOffset * 4);
    }

    if (g.index) {
      const idxArr = g.index.array;
      for (let i = 0; i < idxArr.length; i++) {
        index[iOffset + i] = idxArr[i] + vOffset;
      }
      iOffset += idxArr.length;
    } else {
      for (let i = 0; i < count; i++) {
        index[iOffset + i] = vOffset + i;
      }
      iOffset += count;
    }

    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('uv2', new THREE.BufferAttribute(uv2, 2));
  merged.setAttribute('skinIndex', new THREE.BufferAttribute(skinIdx, 4));
  merged.setAttribute('skinWeight', new THREE.BufferAttribute(skinWt, 4));
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  return merged;
}

export function buildSculptedAnimeBody(
  root: THREE.Group,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): void {
  const bIdx = rig.boneIndex;
  const sw = config.shoulderWidth;
  const ww = config.waistWidth;
  const hw = config.hipWidth;
  const slope = config.shoulderSlope;
  const limbScale =
    config.bodyBuild === 'armored' ? 1.08 : config.bodyBuild === 'agile' ? 0.94 : 1.0;

  // 1. Continuous Torso + Pelvis + Neck Anatomical Loft
  const torsoGeo = createLoftedSkinnedGeometry(
    [
      { x: 0, y: 0.785, z: 0, rx: 0.065 * hw, rz: 0.065, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.85, z: 0, rx: 0.148 * hw, rz: 0.102, frontBulge: 0.008, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.925, z: 0, rx: 0.142 * hw, rz: 0.098, frontBulge: 0.005, weights: [[bIdx.Hips, 0.75], [bIdx.Spine, 0.25]] },
      { x: 0, y: 1.01, z: 0, rx: 0.118 * ww, rz: 0.085, weights: [[bIdx.Hips, 0.25], [bIdx.Spine, 0.75]] },
      { x: 0, y: 1.11, z: 0, rx: 0.132 * sw, rz: 0.096, frontBulge: 0.014, weights: [[bIdx.Spine, 0.45], [bIdx.Chest, 0.55]] },
      { x: 0, y: 1.24, z: 0, rx: 0.156 * sw, rz: 0.106, frontBulge: 0.022, weights: [[bIdx.Chest, 1]] },
      { x: 0, y: 1.35 + slope, z: 0, rx: 0.148 * sw, rz: 0.092, frontBulge: 0.008, weights: [[bIdx.Chest, 0.85], [bIdx.Neck, 0.15]] },
      { x: 0, y: 1.395 + slope * 0.4, z: 0, rx: 0.064, rz: 0.06, weights: [[bIdx.Chest, 0.2], [bIdx.Neck, 0.8]] },
      { x: 0, y: 1.485, z: 0, rx: 0.049, rz: 0.052, weights: [[bIdx.Neck, 0.65], [bIdx.Head, 0.35]] },
      { x: 0, y: 1.545, z: 0, rx: 0.044, rz: 0.048, weights: [[bIdx.Head, 1]] },
    ],
    { radialSegments: 24, capBottom: true, capTop: true },
  );
  root.add(bindMeshToSkeleton(torsoGeo, materials.skin, rig));

  // 2. Smooth Continuous Arms (Shoulder -> Bicep -> Elbow -> Forearm -> Wrist) + 5-Finger Hands
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const shX = side * rig.shoulderX;
    const armX = side * (rig.shoulderX + rig.upperArmX);
    const armTopY = 0.89 + 0.11 + 0.18 + 0.165 + slope;
    const uaY = armTopY - 0.015;
    const elY = uaY - 0.245;
    const wrY = elY - 0.225;

    const bSh = bIdx[`${pfx}Shoulder`];
    const bUa = bIdx[`${pfx}UpperArm`];
    const bLa = bIdx[`${pfx}LowerArm`];
    const bHa = bIdx[`${pfx}Hand`];

    const armGeo = createLoftedSkinnedGeometry(
      [
        { x: wrX(armX), y: wrY, z: 0, rx: 0.025 * limbScale, rz: 0.028 * limbScale, weights: [[bLa, 0.35], [bHa, 0.65]] },
        { x: armX, y: wrY + 0.095, z: 0, rx: 0.034 * limbScale, rz: 0.036 * limbScale, weights: [[bLa, 1]] },
        { x: armX, y: elY + 0.015, z: 0, rx: 0.038 * limbScale, rz: 0.038 * limbScale, weights: [[bUa, 0.48], [bLa, 0.52]] },
        { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: 0.044 * limbScale, rz: 0.045 * limbScale, weights: [[bUa, 1]] },
        { x: armX, y: uaY, z: 0, rx: 0.05 * limbScale, rz: 0.049 * limbScale, weights: [[bSh, 0.35], [bUa, 0.65]] },
        { x: (shX + armX) * 0.5, y: armTopY - 0.004, z: 0, rx: 0.046 * limbScale, rz: 0.052 * limbScale, weights: [[bIdx.Chest, 0.3], [bSh, 0.7]] },
        { x: shX * 0.9, y: armTopY - 0.018, z: 0, rx: 0.032, rz: 0.045, weights: [[bIdx.Chest, 0.85], [bSh, 0.15]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: true },
    );
    root.add(bindMeshToSkeleton(armGeo, materials.skin, rig));

    const handGeo = buildArticulatedHandGeometry(side, rig);
    root.add(bindMeshToSkeleton(handGeo, materials.skin, rig));
  });

  // 3. Smooth Continuous Legs (Hip -> Thigh -> Knee -> Calf -> Ankle)
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * rig.hipJointX;
    const hipY = 0.85;
    const kneeY = hipY - 0.415;
    const ankleY = kneeY - 0.385;

    const bUl = bIdx[`${pfx}UpperLeg`];
    const bLl = bIdx[`${pfx}LowerLeg`];
    const bFt = bIdx[`${pfx}Foot`];

    const legGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: ankleY - 0.015, z: 0, rx: 0.034 * limbScale, rz: 0.037 * limbScale, weights: [[bLl, 0.4], [bFt, 0.6]] },
        { x: lx, y: ankleY + 0.08, z: 0, rx: 0.037 * limbScale, rz: 0.04 * limbScale, weights: [[bLl, 1]] },
        { x: lx, y: kneeY - 0.14, z: -0.006, rx: 0.052 * limbScale, rz: 0.055 * limbScale, weights: [[bLl, 1]] },
        { x: lx, y: kneeY, z: 0.004, rx: 0.049 * limbScale, rz: 0.051 * limbScale, weights: [[bUl, 0.48], [bLl, 0.52]] },
        { x: lx, y: (hipY + kneeY) * 0.5, z: 0.004, rx: 0.064 * limbScale, rz: 0.068 * limbScale, weights: [[bUl, 1]] },
        { x: lx, y: hipY - 0.04, z: 0, rx: 0.073 * hw, rz: 0.075, weights: [[bUl, 0.8], [bIdx.Hips, 0.2]] },
        { x: lx * 0.82, y: hipY + 0.045, z: 0, rx: 0.062 * hw, rz: 0.068, weights: [[bIdx.Hips, 1]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: true },
    );
    root.add(bindMeshToSkeleton(legGeo, materials.skin, rig));
  });
}

function wrX(x: number): number {
  return x;
}

/**
 * Sculpts an anime head with tapered jawline, cheeks, ears, and fitted front face patch
 * attached cleanly to the Head bone and scaled by config.headScale.
 */
export function buildSculptedAnimeHead(
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): THREE.Group {
  const headHolder = new THREE.Group();
  headHolder.name = 'SculptedHeadGroup';
  headHolder.scale.setScalar(config.headScale);
  rig.head.add(headHolder);

  // Deform a high-resolution sphere into an anatomical anime head/chin silhouette
  const jawTaper =
    config.faceShape === 'sharp' ? 0.72 : config.faceShape === 'soft' ? 0.9 : 0.8;
  const cheekFullness = config.faceShape === 'soft' ? 1.05 : 0.98;

  const skullGeo = new THREE.SphereGeometry(0.168, 28, 22);
  const pos = skullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Subtle cheek taper & anime pointed chin below the midline
    if (y < 0.01) {
      const t = Math.min(1, Math.abs(y) / 0.168);
      const narrow = THREE.MathUtils.lerp(1.0, jawTaper, t * t);
      x *= narrow;
      if (z > 0) {
        // Gentle chin point forward & downward
        z *= THREE.MathUtils.lerp(1.0, 0.84, t);
        if (Math.abs(x) < 0.05 && y < -0.1) {
          y -= 0.012 * t;
          z += 0.008 * t;
        }
      } else {
        // Sub-occipital taper
        z *= THREE.MathUtils.lerp(1.0, 0.78, t);
      }
    } else {
      x *= cheekFullness;
    }

    // Subtle nose ridge contour right at front center
    if (z > 0.12 && y < 0.01 && y > -0.055 && Math.abs(x) < 0.025) {
      const ridge = (1 - Math.abs(x) / 0.025) * (1 - Math.abs(y + 0.025) / 0.045);
      z += Math.max(0, ridge) * 0.016;
    }

    pos.setXYZ(i, x, y, z);
  }
  skullGeo.computeVertexNormals();

  const skullMesh = new THREE.Mesh(skullGeo, materials.skin);
  skullMesh.position.y = 0.155;
  skullMesh.castShadow = true;
  skullMesh.receiveShadow = true;
  headHolder.add(skullMesh);

  // Sculpted front face patch matching the deformed jaw curvature cleanly
  const faceGeo = new THREE.SphereGeometry(
    0.17,
    24,
    20,
    Math.PI * 0.18,
    Math.PI * 0.64,
    Math.PI * 0.16,
    Math.PI * 0.7,
  );
  const fPos = faceGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    let x = fPos.getX(i);
    let y = fPos.getY(i);
    let z = fPos.getZ(i);
    if (y < 0.01) {
      const t = Math.min(1, Math.abs(y) / 0.17);
      x *= THREE.MathUtils.lerp(1.0, jawTaper, t * t);
      if (z > 0) {
        z *= THREE.MathUtils.lerp(1.0, 0.84, t);
        if (Math.abs(x) < 0.05 && y < -0.1) {
          y -= 0.012 * t;
          z += 0.008 * t;
        }
      }
    } else {
      x *= cheekFullness;
    }
    if (z > 0.12 && y < 0.01 && y > -0.055 && Math.abs(x) < 0.025) {
      const ridge = (1 - Math.abs(x) / 0.025) * (1 - Math.abs(y + 0.025) / 0.045);
      z += Math.max(0, ridge) * 0.0165;
    }
    fPos.setXYZ(i, x, y, z);
  }
  faceGeo.computeVertexNormals();

  const facePatch = new THREE.Mesh(faceGeo, materials.faceFront);
  facePatch.position.y = 0.155;
  facePatch.receiveShadow = true;
  headHolder.add(facePatch);

  // Subtle sculpted anime ears on both sides
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), materials.skin);
    ear.scale.set(0.42, 1.25, 0.72);
    ear.position.set(side * 0.16, 0.135, -0.008);
    ear.rotation.z = side * -0.18;
    ear.rotation.y = side * 0.25;
    headHolder.add(ear);
  });

  return headHolder;
}

/**
 * Generates an arched, tapered 3D hair strand ribbon along a CatmullRomCurve3.
 */
function createHairRibbonGeometry(
  curvePoints: THREE.Vector3[],
  widthProfile: number[],
  thicknessProfile: number[],
  segments = 12,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const frames = curve.computeFrenetFrames(segments, false);
  const crossPts = 5; // arched 5-point ribbon slice (left edge -> crest -> right edge + underside)
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Interpolate width and thickness along strand length
    const wIdx = t * (widthProfile.length - 1);
    const w0 = Math.floor(wIdx);
    const w1 = Math.min(widthProfile.length - 1, w0 + 1);
    const wf = wIdx - w0;
    const halfW = THREE.MathUtils.lerp(widthProfile[w0], widthProfile[w1], wf);

    const tIdx = t * (thicknessProfile.length - 1);
    const t0 = Math.floor(tIdx);
    const t1 = Math.min(thicknessProfile.length - 1, t0 + 1);
    const tf = tIdx - t0;
    const thick = THREE.MathUtils.lerp(thicknessProfile[t0], thicknessProfile[t1], tf);

    // Build closed Diamond/Lens cross section (5 profile samples wrapping around)
    const offsets: Array<[number, number]> = [
      [-halfW, 0],
      [0, thick],
      [halfW, 0],
      [0, -thick * 0.45],
      [-halfW, 0],
    ];

    for (let j = 0; j < crossPts; j++) {
      const [uOff, nOff] = offsets[j];
      const vx = p.x + B.x * uOff + N.x * nOff;
      const vy = p.y + B.y * uOff + N.y * nOff;
      const vz = p.z + B.z * uOff + N.z * nOff;
      positions.push(vx, vy, vz);
      uvs.push(j / (crossPts - 1), t);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < crossPts - 1; j++) {
      const a = i * crossPts + j;
      const b = a + crossPts;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildLayeredAnimeHair(
  headHolder: THREE.Group,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): void {
  const hairBackGroup = new THREE.Group();
  hairBackGroup.name = 'LayeredHairBack';
  hairBackGroup.scale.setScalar(config.headScale);
  rig.hairBackRoot.add(hairBackGroup);

  // Fitted sculpted crown hair cap (sleek skull wrap without bulging edges)
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.181, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.66),
    materials.hair,
  );
  cap.scale.set(1.01, 0.99, 1.03);
  cap.position.set(0, 0.172, -0.012);
  cap.rotation.x = -0.26;
  cap.castShadow = true;
  headHolder.add(cap);

  // Subtle top anime ahoge / crest lock on spiky, wolf_cut, ponytail, twin_tails
  if (
    config.hairStyle === 'spiky' ||
    config.hairStyle === 'wolf_cut' ||
    config.hairStyle === 'ponytail' ||
    config.hairStyle === 'twin_tails'
  ) {
    const ahoge = new THREE.Mesh(
      createHairRibbonGeometry(
        [
          new THREE.Vector3(0.0, 0.335, 0.01),
          new THREE.Vector3(0.028, 0.405, 0.015),
          new THREE.Vector3(0.072, 0.385, 0.0),
        ],
        [0.014, 0.011, 0.002],
        [0.01, 0.008, 0.002],
        8,
      ),
      materials.hairHighlight,
    );
    headHolder.add(ahoge);
  }

  // Multi-strand swept anime bangs (8 feathered overlapping curved ribbons across forehead)
  const bangConfigs: Array<{ x0: number; xTip: number; lenY: number; zCurve: number; w: number }> = [
    { x0: -0.105, xTip: -0.118, lenY: 0.158, zCurve: 0.165, w: 0.028 },
    { x0: -0.072, xTip: -0.056, lenY: 0.142, zCurve: 0.184, w: 0.026 },
    { x0: -0.042, xTip: -0.026, lenY: 0.132, zCurve: 0.193, w: 0.024 },
    { x0: -0.015, xTip: -0.004, lenY: 0.126, zCurve: 0.197, w: 0.023 },
    { x0: 0.015, xTip: 0.008, lenY: 0.129, zCurve: 0.196, w: 0.024 },
    { x0: 0.044, xTip: 0.032, lenY: 0.135, zCurve: 0.192, w: 0.025 },
    { x0: 0.074, xTip: 0.062, lenY: 0.144, zCurve: 0.182, w: 0.026 },
    { x0: 0.105, xTip: 0.118, lenY: 0.16, zCurve: 0.164, w: 0.028 },
  ];

  bangConfigs.forEach((b, idx) => {
    const bangGeo = createHairRibbonGeometry(
      [
        new THREE.Vector3(b.x0 * 0.52, 0.318, 0.062),
        new THREE.Vector3(b.x0, 0.258, b.zCurve * 0.92),
        new THREE.Vector3((b.x0 + b.xTip) * 0.52, 0.258 - b.lenY * 0.54, b.zCurve),
        new THREE.Vector3(b.xTip, 0.258 - b.lenY, b.zCurve * 0.87),
      ],
      [b.w * 0.85, b.w, b.w * 0.62, 0.0025],
      [0.013, 0.015, 0.01, 0.002],
      12,
    );
    const mesh = new THREE.Mesh(
      bangGeo,
      idx === 2 || idx === 5 ? materials.hairHighlight : materials.hair,
    );
    mesh.castShadow = true;
    headHolder.add(mesh);
  });

  // Layered temple framing locks curving past cheekbones (2 tiers per side)
  [-1, 1].forEach((side) => {
    const outerLock = createHairRibbonGeometry(
      [
        new THREE.Vector3(side * 0.115, 0.265, 0.045),
        new THREE.Vector3(side * 0.168, 0.165, 0.076),
        new THREE.Vector3(side * 0.162, 0.055, 0.09),
        new THREE.Vector3(side * 0.13, -0.04, 0.074),
      ],
      [0.027, 0.029, 0.019, 0.0025],
      [0.014, 0.014, 0.01, 0.002],
      12,
    );
    const mOuter = new THREE.Mesh(outerLock, materials.hair);
    mOuter.castShadow = true;
    headHolder.add(mOuter);

    const innerLock = createHairRibbonGeometry(
      [
        new THREE.Vector3(side * 0.125, 0.25, 0.015),
        new THREE.Vector3(side * 0.175, 0.145, 0.03),
        new THREE.Vector3(side * 0.168, 0.02, 0.045),
        new THREE.Vector3(side * 0.142, -0.085, 0.038),
      ],
      [0.024, 0.026, 0.016, 0.0025],
      [0.012, 0.012, 0.008, 0.002],
      12,
    );
    const mInner = new THREE.Mesh(innerLock, materials.hair);
    mInner.castShadow = true;
    headHolder.add(mInner);
  });

  // Style-specific multi-strand volumetric back hair
  const addBackRibbon = (
    pts: THREE.Vector3[],
    widths: number[],
    mat: THREE.Material = materials.hair,
  ) => {
    const g = createHairRibbonGeometry(pts, widths, [0.018, 0.02, 0.014, 0.003], 12);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    hairBackGroup.add(m);
  };

  if (config.hairStyle === 'spiky') {
    const angles = [-0.85, -0.45, -0.15, 0.15, 0.45, 0.85];
    angles.forEach((a, i) => {
      const len = i % 2 === 0 ? 0.22 : 0.18;
      const g = createHairRibbonGeometry(
        [
          new THREE.Vector3(Math.sin(a) * 0.08, 0.14, -0.01),
          new THREE.Vector3(Math.sin(a) * 0.16, 0.14 + len * 0.45, -0.06),
          new THREE.Vector3(Math.sin(a) * (0.19 + len * 0.4), 0.12 + len * 0.72, -0.14),
        ],
        [0.032, 0.026, 0.003],
        [0.016, 0.013, 0.002],
        8,
      );
      const spike = new THREE.Mesh(g, i === 2 ? materials.hairHighlight : materials.hair);
      spike.castShadow = true;
      hairBackGroup.add(spike);
    });
  } else if (config.hairStyle === 'flowing') {
    const cols = [-0.14, -0.085, -0.03, 0.03, 0.085, 0.14];
    cols.forEach((cx, i) => {
      const flare = cx * 1.45;
      addBackRibbon(
        [
          new THREE.Vector3(cx, 0.12, -0.02),
          new THREE.Vector3(cx * 1.2, -0.05, -0.1),
          new THREE.Vector3(flare, -0.24, -0.115),
          new THREE.Vector3(flare * 1.08, -0.44, -0.085),
        ],
        [0.042, 0.048, 0.038, 0.005],
        i === 1 || i === 4 ? materials.hairHighlight : materials.hair,
      );
    });
  } else if (config.hairStyle === 'ponytail') {
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.038, 0.012, 8, 16),
      materials.metalAccent,
    );
    tie.position.set(0, 0.095, -0.105);
    hairBackGroup.add(tie);

    [-0.035, 0, 0.035].forEach((ox, idx) => {
      addBackRibbon(
        [
          new THREE.Vector3(0, 0.095, -0.105),
          new THREE.Vector3(ox * 0.9, 0.01, -0.2),
          new THREE.Vector3(ox * 1.5, -0.18, -0.22),
          new THREE.Vector3(ox * 1.1, -0.38, -0.16),
        ],
        [0.028, 0.045, 0.032, 0.004],
        idx === 1 ? materials.hairHighlight : materials.hair,
      );
    });
  } else if (config.hairStyle === 'bob') {
    [-0.13, -0.065, 0, 0.065, 0.13].forEach((cx) => {
      addBackRibbon(
        [
          new THREE.Vector3(cx, 0.11, -0.015),
          new THREE.Vector3(cx * 1.28, -0.02, -0.09),
          new THREE.Vector3(cx * 1.1, -0.16, -0.06),
        ],
        [0.042, 0.046, 0.012],
      );
    });
  } else if (config.hairStyle === 'crowned') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.174, 0.015, 8, 24),
      materials.metalAccent,
    );
    band.rotation.x = Math.PI / 2 - 0.16;
    band.position.set(0, 0.245, -0.005);
    headHolder.add(band);

    [-0.08, 0, 0.08].forEach((cx) => {
      addBackRibbon(
        [
          new THREE.Vector3(cx * 0.7, 0.11, -0.02),
          new THREE.Vector3(cx * 1.1, 0.0, -0.12),
          new THREE.Vector3(cx * 1.2, -0.14, -0.1),
        ],
        [0.038, 0.034, 0.006],
      );
    });
  } else if (config.hairStyle === 'twin_tails') {
    [-1, 1].forEach((side) => {
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.011, 8, 16),
        materials.metalAccent,
      );
      tie.position.set(side * 0.155, 0.085, -0.04);
      tie.rotation.y = side * 0.5;
      hairBackGroup.add(tie);

      [0, 1].forEach((strand) => {
        addBackRibbon(
          [
            new THREE.Vector3(side * 0.155, 0.085, -0.04),
            new THREE.Vector3(side * (0.22 + strand * 0.03), -0.04, -0.085),
            new THREE.Vector3(side * (0.24 + strand * 0.04), -0.24, -0.095),
            new THREE.Vector3(side * (0.2 + strand * 0.03), -0.44, -0.055),
          ],
          [0.026, 0.036, 0.028, 0.004],
          strand === 1 ? materials.hairHighlight : materials.hair,
        );
      });
    });
  } else if (config.hairStyle === 'samurai_knot') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.036, 14),
      materials.metalAccent,
    );
    band.position.set(0, 0.34, -0.045);
    headHolder.add(band);

    [-0.025, 0.025].forEach((ox) => {
      const knot = new THREE.Mesh(
        createHairRibbonGeometry(
          [
            new THREE.Vector3(ox * 0.4, 0.34, -0.045),
            new THREE.Vector3(ox, 0.39, -0.11),
            new THREE.Vector3(ox * 1.4, 0.31, -0.19),
          ],
          [0.028, 0.036, 0.005],
          [0.018, 0.02, 0.003],
          8,
        ),
        materials.hair,
      );
      knot.castShadow = true;
      headHolder.add(knot);
    });
  } else if (config.hairStyle === 'wolf_cut') {
    [-0.14, -0.07, 0, 0.07, 0.14].forEach((cx, i) => {
      addBackRibbon(
        [
          new THREE.Vector3(cx, 0.11, -0.02),
          new THREE.Vector3(cx * 1.25, -0.03, -0.1),
          new THREE.Vector3(cx * 1.38, -0.22, -0.095),
          new THREE.Vector3(cx * 1.5, -0.32, -0.045),
        ],
        [0.038, 0.042, 0.028, 0.004],
        i % 2 === 1 ? materials.hairHighlight : materials.hair,
      );
    });
  } else if (config.hairStyle === 'royal_braid') {
    const clasp = new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.01, 8, 16),
      materials.metalAccent,
    );
    clasp.position.set(0, 0.06, -0.115);
    hairBackGroup.add(clasp);

    for (let seg = 0; seg < 6; seg++) {
      const sideOff = seg % 2 === 0 ? -0.016 : 0.016;
      const r = 0.042 - seg * 0.004;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), materials.hair);
      knot.scale.set(1.1, 1.35, 0.85);
      knot.position.set(sideOff, 0.01 - seg * 0.068, -0.12 - seg * 0.008);
      knot.castShadow = true;
      hairBackGroup.add(knot);
    }
    addBackRibbon(
      [
        new THREE.Vector3(0, -0.36, -0.165),
        new THREE.Vector3(0, -0.45, -0.17),
        new THREE.Vector3(0, -0.52, -0.155),
      ],
      [0.026, 0.02, 0.003],
      materials.hairHighlight,
    );
  }
}
