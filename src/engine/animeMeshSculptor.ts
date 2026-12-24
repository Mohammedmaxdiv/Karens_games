import * as THREE from 'three';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import type { CharacterMaterialSet } from './proceduralTextures';
import {
  bindMeshToSkeleton,
  SKELETON_ANCHORS,
  type HumanoidSkeletonRig,
} from './skeletonBuilder';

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
  /** Optional azimuth offset in radians (e.g. Math.PI puts UV u=0.5 cleanly on center front +Z) */
  thetaOffset?: number;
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
          : u * Math.PI * 2 + (options.thetaOffset ?? 0);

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
  const wristY =
    SKELETON_ANCHORS.hipRestY +
    SKELETON_ANCHORS.spineOffsetY +
    SKELETON_ANCHORS.chestOffsetY +
    SKELETON_ANCHORS.shoulderOffsetY +
    SKELETON_ANCHORS.upperArmDropY +
    SKELETON_ANCHORS.upperArmLenY +
    SKELETON_ANCHORS.lowerArmLenY;

  const parts: THREE.BufferGeometry[] = [];

  // 1. Ergonomic bevelled palm
  const palmRings: LoftRing[] = [
    { x: wristX, y: wristY + 0.008, z: 0, rx: 0.014, rz: 0.023, weights: [[handBone, 1]] },
    { x: wristX, y: wristY - 0.018, z: 0.003, rx: 0.015, rz: 0.032, weights: [[handBone, 1]] },
    { x: wristX, y: wristY - 0.048, z: 0.002, rx: 0.013, rz: 0.034, weights: [[handBone, 1]] },
    { x: wristX, y: wristY - 0.066, z: 0, rx: 0.01, rz: 0.03, weights: [[handBone, 1]] },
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
    { key: 'Thumb', ox: -side * 0.009, oy: -0.022, oz: 0.026, len1: 0.022, len2: 0.02, r: 0.0076, tiltZ: -side * 0.34, tiltX: 0.3 },
    { key: 'Index', ox: -side * 0.003, oy: -0.066, oz: 0.022, len1: 0.026, len2: 0.021, r: 0.0064, tiltZ: 0, tiltX: 0.05 },
    { key: 'Middle', ox: 0, oy: -0.07, oz: 0.007, len1: 0.029, len2: 0.023, r: 0.0066, tiltZ: 0, tiltX: 0 },
    { key: 'Ring', ox: 0, oy: -0.067, oz: -0.008, len1: 0.026, len2: 0.021, r: 0.0062, tiltZ: 0, tiltX: -0.03 },
    { key: 'Pinky', ox: side * 0.003, oy: -0.061, oz: -0.022, len1: 0.02, len2: 0.017, r: 0.0054, tiltZ: 0, tiltX: -0.08 },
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

export interface GarmentCoverage {
  hideLowerTorso?: boolean;
  hideUpperTorso?: boolean;
  hideUpperArms?: boolean;
  hideLowerArms?: boolean;
  hidePelvis?: boolean;
  hideThighs?: boolean;
  /** Optional world-space rest Y cutoff (in 1.72m rig space) above which thigh triangles are hidden */
  thighHideMinY?: number;
  hideCalves?: boolean;
  /** Optional world-space rest Y cutoff (in 1.72m rig space) above which calf triangles are hidden */
  calfHideMinY?: number;
  hideFeet?: boolean;
}

export function buildSculptedAnimeBody(
  root: THREE.Group,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
  coverage: GarmentCoverage = {},
): void {
  const bIdx = rig.boneIndex;
  const isMale = config.genderStyle === 'masculine';
  const isFem = config.genderStyle === 'feminine';

  // Full-body masculine / feminine / neutral anatomical proportions
  const sw = config.shoulderWidth * (isMale ? 1.06 : isFem ? 0.96 : 1.0);
  const ww = config.waistWidth * (isMale ? 1.04 : isFem ? 0.92 : 1.0);
  const hw = config.hipWidth * (isMale ? 0.94 : isFem ? 1.06 : 1.0);
  const slope = config.shoulderSlope;
  const neckScale = isMale ? 1.18 : isFem ? 0.9 : 1.02;
  const bustBulge = isFem ? 0.032 : isMale ? 0.018 : 0.022;
  const chestFirm = isMale ? 0.028 : isFem ? 0.024 : 0.022;
  const limbScale =
    (config.bodyBuild === 'armored' ? 1.06 : config.bodyBuild === 'agile' ? 0.92 : 0.98) *
    (isMale ? 1.06 : isFem ? 0.93 : 1.0);

  // 1. Seamless 7.4-Head Human/Anime Torso + Trapezius + Clavicles + Neck Loft
  // Even when a shirt hides the torso, we ALWAYS keep the upper chest/clavicle/trapezius/neck
  // so open collars and hoodies reveal a continuous anatomical neck (zero floating peg!).
  const torsoRings: LoftRing[] = [];
  if (!coverage.hidePelvis && !coverage.hideLowerTorso) {
    torsoRings.push(
      { x: 0, y: 0.855, z: 0, rx: 0.045 * hw, rz: 0.044, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.915, z: 0, rx: 0.106 * hw, rz: 0.068, frontBulge: 0.005, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.985, z: 0, rx: 0.114 * hw, rz: 0.074, frontBulge: 0.004, weights: [[bIdx.Hips, 0.72], [bIdx.Spine, 0.28]] },
    );
  }
  if (!coverage.hideLowerTorso) {
    if (torsoRings.length === 0) {
      torsoRings.push(
        { x: 0, y: 1.005, z: 0, rx: 0.106 * hw, rz: 0.072, weights: [[bIdx.Hips, 0.6], [bIdx.Spine, 0.4]] },
      );
    }
    torsoRings.push(
      { x: 0, y: 1.08, z: 0, rx: 0.1 * ww, rz: 0.072, weights: [[bIdx.Hips, 0.22], [bIdx.Spine, 0.78]] },
      { x: 0, y: 1.19, z: 0, rx: 0.122 * sw, rz: 0.084, frontBulge: bustBulge, weights: [[bIdx.Spine, 0.4], [bIdx.Chest, 0.6]] },
    );
  }
  if (!coverage.hideUpperTorso) {
    if (torsoRings.length === 0) {
      // Exposed neckline anchor tucked comfortably inside opaque shirts/hoodies
      torsoRings.push(
        { x: 0, y: 1.32, z: 0, rx: 0.118 * sw, rz: 0.076, frontBulge: chestFirm * 0.65, weights: [[bIdx.Chest, 1]] },
      );
    } else {
      torsoRings.push(
        { x: 0, y: 1.32, z: 0, rx: 0.138 * sw, rz: 0.09, frontBulge: chestFirm, weights: [[bIdx.Chest, 1]] },
      );
    }
  } else {
    // Minimal deep clavicle base right under the collar opening
    torsoRings.push(
      { x: 0, y: 1.365 + slope * 0.4, z: 0, rx: 0.102 * sw, rz: 0.068, frontBulge: 0.008, weights: [[bIdx.Chest, 1]] },
    );
  }

  // Continuous Anatomical Clavicle -> Trapezius -> Sternocleidomastoid Neck -> Skull Base
  torsoRings.push(
    { x: 0, y: 1.39 + slope * 0.45, z: -0.002, rx: 0.128 * sw, rz: 0.078, frontBulge: 0.01, weights: [[bIdx.Chest, 0.86], [bIdx.Neck, 0.14]] },
    { x: 0, y: 1.425 + slope * 0.22, z: -0.003, rx: 0.086 * (isMale ? 1.1 : isFem ? 0.94 : 1.0), rz: 0.064 * neckScale, frontBulge: 0.004, weights: [[bIdx.Chest, 0.56], [bIdx.Neck, 0.44]] },
    { x: 0, y: 1.454, z: -0.002, rx: 0.056 * neckScale, rz: 0.051 * neckScale, frontBulge: 0.002, weights: [[bIdx.Chest, 0.18], [bIdx.Neck, 0.68], [bIdx.Head, 0.14]] },
    { x: 0, y: 1.488, z: 0.001, rx: 0.045 * neckScale, rz: 0.046 * neckScale, weights: [[bIdx.Neck, 0.62], [bIdx.Head, 0.38]] },
    { x: 0, y: 1.535, z: 0.002, rx: 0.048 * neckScale, rz: 0.05 * neckScale, weights: [[bIdx.Neck, 0.24], [bIdx.Head, 0.76]] },
    { x: 0, y: 1.592, z: -0.002, rx: 0.052 * neckScale, rz: 0.052 * neckScale, weights: [[bIdx.Head, 1]] },
  );

  const torsoGeo = createLoftedSkinnedGeometry(torsoRings, {
    radialSegments: 26,
    capBottom: true,
    capTop: true,
  });
  root.add(bindMeshToSkeleton(torsoGeo, materials.skin, rig));

  // 2. Seamless Rounded-Deltoid Arms (skip fully covered upper/lower arm segments to eliminate sleeve clipping!)
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const shX = side * rig.shoulderX;
    const armX = side * (rig.shoulderX + rig.upperArmX);
    const armTopY =
      SKELETON_ANCHORS.hipRestY +
      SKELETON_ANCHORS.spineOffsetY +
      SKELETON_ANCHORS.chestOffsetY +
      SKELETON_ANCHORS.shoulderOffsetY +
      slope;
    const uaY = armTopY + SKELETON_ANCHORS.upperArmDropY;
    const elY = uaY + SKELETON_ANCHORS.upperArmLenY;
    const wrY = elY + SKELETON_ANCHORS.lowerArmLenY;

    const bSh = bIdx[`${pfx}Shoulder`];
    const bUa = bIdx[`${pfx}UpperArm`];
    const bLa = bIdx[`${pfx}LowerArm`];
    const bHa = bIdx[`${pfx}Hand`];

    if (!coverage.hideUpperArms || !coverage.hideLowerArms) {
      const armRings: LoftRing[] = [
        { x: wrX(armX), y: wrY, z: 0, rx: 0.02 * limbScale, rz: 0.023 * limbScale, weights: [[bLa, 0.35], [bHa, 0.65]] },
        { x: armX, y: wrY + 0.1, z: 0, rx: 0.026 * limbScale, rz: 0.028 * limbScale, weights: [[bLa, 1]] },
        { x: armX, y: elY + 0.015, z: 0, rx: 0.03 * limbScale, rz: 0.031 * limbScale, weights: [[bUa, 0.48], [bLa, 0.52]] },
      ];
      if (!coverage.hideUpperArms) {
        armRings.push(
          { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: 0.035 * limbScale, rz: 0.036 * limbScale, weights: [[bUa, 1]] },
          { x: armX, y: uaY - 0.032, z: 0, rx: 0.038 * limbScale, rz: 0.04 * limbScale, weights: [[bSh, 0.22], [bUa, 0.78]] },
          { x: THREE.MathUtils.lerp(shX, armX, 0.96), y: uaY - 0.002, z: 0, rx: 0.041 * limbScale, rz: 0.043 * limbScale, weights: [[bIdx.Chest, 0.12], [bSh, 0.44], [bUa, 0.44]] },
          { x: THREE.MathUtils.lerp(shX, armX, 0.78), y: uaY + 0.022, z: 0, rx: 0.04 * limbScale, rz: 0.044 * limbScale, weights: [[bIdx.Chest, 0.35], [bSh, 0.42], [bUa, 0.23]] },
          { x: THREE.MathUtils.lerp(shX, armX, 0.48), y: armTopY - 0.01, z: 0, rx: 0.037 * limbScale, rz: 0.042 * limbScale, weights: [[bIdx.Chest, 0.72], [bSh, 0.28]] },
          { x: shX * 0.52, y: armTopY - 0.008, z: 0, rx: 0.028, rz: 0.036, weights: [[bIdx.Chest, 1]] },
        );
      }
      const armGeo = createLoftedSkinnedGeometry(armRings, {
        radialSegments: 20,
        capBottom: true,
        capTop: true,
      });
      root.add(bindMeshToSkeleton(armGeo, materials.skin, rig));
    } else {
      // Wrist stub inside long sleeve cuffs so wrist never looks disconnected
      const wristStub = createLoftedSkinnedGeometry(
        [
          { x: armX, y: wrY - 0.004, z: 0, rx: 0.02 * limbScale, rz: 0.023 * limbScale, weights: [[bLa, 0.3], [bHa, 0.7]] },
          { x: armX, y: wrY + 0.055, z: 0, rx: 0.022 * limbScale, rz: 0.024 * limbScale, weights: [[bLa, 1]] },
        ],
        { radialSegments: 14, capBottom: true, capTop: true },
      );
      root.add(bindMeshToSkeleton(wristStub, materials.skin, rig));
    }

    if (!coverage.hideUpperArms) {
      // Tucked inner deltoid joint plug (prevents gap during extreme arm swings when bare-armed)
      const deltoidGeo = new THREE.SphereGeometry(0.035 * limbScale, 14, 10);
      deltoidGeo.translate(armX - side * 0.022, uaY - 0.008, 0);
      const dCount = deltoidGeo.attributes.position.count;
      const dIdx = new Uint16Array(dCount * 4);
      const dWt = new Float32Array(dCount * 4);
      for (let i = 0; i < dCount; i++) {
        dIdx[i * 4] = bIdx.Chest;
        dIdx[i * 4 + 1] = bSh;
        dIdx[i * 4 + 2] = bUa;
        dWt[i * 4] = 0.25;
        dWt[i * 4 + 1] = 0.4;
        dWt[i * 4 + 2] = 0.35;
      }
      deltoidGeo.setAttribute('skinIndex', new THREE.BufferAttribute(dIdx, 4));
      deltoidGeo.setAttribute('skinWeight', new THREE.BufferAttribute(dWt, 4));
      root.add(bindMeshToSkeleton(deltoidGeo, materials.skin, rig));
    }

    const handGeo = buildArticulatedHandGeometry(side, rig);
    root.add(bindMeshToSkeleton(handGeo, materials.skin, rig));
  });

  // 3. Long Sleek Legs (skip skin sections completely enclosed inside opaque trousers/overalls!)
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * rig.hipJointX;
    const hipY = 0.895;
    const kneeY = hipY - 0.435;
    const ankleY = kneeY - 0.41;

    const bUl = bIdx[`${pfx}UpperLeg`];
    const bLl = bIdx[`${pfx}LowerLeg`];
    const bFt = bIdx[`${pfx}Foot`];

    const legRings: LoftRing[] = [];
    if (!coverage.hideCalves) {
      legRings.push(
        { x: lx, y: ankleY - 0.014, z: 0, rx: 0.03 * limbScale, rz: 0.033 * limbScale, weights: [[bLl, 0.4], [bFt, 0.6]] },
        { x: lx, y: ankleY + 0.09, z: 0, rx: 0.033 * limbScale, rz: 0.036 * limbScale, weights: [[bLl, 1]] },
        { x: lx, y: kneeY - 0.15, z: -0.005, rx: 0.048 * limbScale, rz: 0.051 * limbScale, weights: [[bLl, 1]] },
      );
    } else {
      // Exposed ankle stub connecting cleanly inside shoes
      legRings.push(
        { x: lx, y: ankleY - 0.014, z: 0, rx: 0.028 * limbScale, rz: 0.031 * limbScale, weights: [[bLl, 0.4], [bFt, 0.6]] },
        { x: lx, y: ankleY + 0.075, z: 0, rx: 0.03 * limbScale, rz: 0.033 * limbScale, weights: [[bLl, 1]] },
      );
      const ankleGeo = createLoftedSkinnedGeometry(legRings, {
        radialSegments: 14,
        capBottom: true,
        capTop: true,
      });
      root.add(bindMeshToSkeleton(ankleGeo, materials.skin, rig));
      return;
    }

    if (!coverage.hideThighs) {
      legRings.push(
        { x: lx, y: kneeY, z: 0.004, rx: 0.045 * limbScale, rz: 0.047 * limbScale, weights: [[bUl, 0.48], [bLl, 0.52]] },
        { x: lx, y: (hipY + kneeY) * 0.5, z: 0.004, rx: 0.06 * limbScale, rz: 0.063 * limbScale, weights: [[bUl, 1]] },
        { x: lx, y: hipY - 0.04, z: 0, rx: 0.068 * hw, rz: 0.07, weights: [[bUl, 0.8], [bIdx.Hips, 0.2]] },
        { x: lx * 0.82, y: hipY + 0.045, z: 0, rx: 0.058 * hw, rz: 0.064, weights: [[bIdx.Hips, 1]] },
      );
    } else {
      legRings.push(
        { x: lx, y: kneeY + 0.025, z: 0.004, rx: 0.042 * limbScale, rz: 0.044 * limbScale, weights: [[bUl, 0.5], [bLl, 0.5]] },
      );
    }

    const legGeo = createLoftedSkinnedGeometry(legRings, {
      radialSegments: 16,
      capBottom: true,
      capTop: true,
    });
    root.add(bindMeshToSkeleton(legGeo, materials.skin, rig));
  });
}

function wrX(x: number): number {
  return x;
}

const HEAD_CENTER_Y = 0.112;

export interface SculptedAnimeHeadResult {
  headHolder: THREE.Group;
  leftEyelid: THREE.Group;
  rightEyelid: THREE.Group;
}

/**
 * Sculpts an anime/stylized head with gender-aware jaw/chin contour,
 * cheekbones, contoured nose, ears, planar-UV front face patch, and
 * curved blinking eyelid pivots matched directly to the face surface.
 */
export function buildSculptedAnimeHead(
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): SculptedAnimeHeadResult {
  const headHolder = new THREE.Group();
  headHolder.name = 'SculptedHeadGroup';
  headHolder.scale.setScalar(config.headScale);
  rig.head.add(headHolder);

  const isMale = config.genderStyle === 'masculine';
  const jawTaper =
    config.faceShape === 'square'
      ? 0.92
      : config.faceShape === 'sharp'
        ? isMale ? 0.78 : 0.7
        : config.faceShape === 'soft'
          ? 0.86
          : isMale ? 0.85 : 0.78;
  const cheekFullness =
    config.faceShape === 'square' ? 1.04 : config.faceShape === 'soft' ? 1.0 : isMale ? 1.0 : 0.96;
  const chinPointiness =
    config.faceShape === 'square' ? 0.15 : isMale ? 0.42 : 1.0;

  const deformHeadVertex = (x: number, y: number, z: number, outBoost = 0) => {
    // Stylized cranium (~0.236m tall) supporting both sleek V-chin & firmer square masculine jaw
    let nx = x * (isMale || config.faceShape === 'square' ? 0.96 : 0.92);
    let ny = y * 1.02;
    let nz = z * 0.97;

    if (ny < 0.018) {
      const t = THREE.MathUtils.clamp((0.018 - ny) / 0.14, 0, 1);
      const tSmooth = t * t * (3 - 2 * t);
      nx *= THREE.MathUtils.lerp(cheekFullness, jawTaper * (isMale ? 0.96 : 0.9), tSmooth);
      if (nz > 0) {
        nz *= THREE.MathUtils.lerp(1.0, config.faceShape === 'square' ? 0.92 : 0.85, tSmooth);
        const chinSpan = config.faceShape === 'square' ? 0.068 : 0.052;
        const chinCenter = Math.max(0, 1 - Math.abs(nx) / chinSpan);
        ny -= 0.008 * tSmooth * chinCenter * chinPointiness;
        nz += (config.faceShape === 'square' ? 0.01 : 0.006) * tSmooth * chinCenter;
        // Subtle jawline angularity on masculine/square shapes
        if (config.faceShape === 'square' || isMale) {
          const jawAngle = Math.exp(-Math.pow((ny + 0.048) / 0.028, 2));
          nx *= 1 + jawAngle * 0.045;
        }
      } else {
        nz *= THREE.MathUtils.lerp(1.0, 0.72, tSmooth);
      }
    } else {
      nx *= cheekFullness;
    }

    // Subtle contoured nose ridge + tip (slightly firmer on masculine faces)
    if (nz > 0.078 && ny < 0.01 && ny > -0.036 && Math.abs(nx) < 0.016) {
      const ridgeX = 1 - Math.abs(nx) / 0.016;
      const ridgeY = 1 - Math.abs(ny + 0.013) / 0.024;
      nz += Math.max(0, ridgeX * ridgeY) * (isMale || config.noseStyle === 'prominent' ? 0.017 : 0.013);
    }

    if (outBoost !== 0) {
      const len = Math.hypot(nx, ny, nz) || 1;
      nx += (nx / len) * outBoost;
      ny += (ny / len) * outBoost;
      nz += (nz / len) * outBoost;
    }
    return [nx, ny, nz] as const;
  };

  const skullGeo = new THREE.SphereGeometry(0.118, 32, 24);
  const pos = skullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [nx, ny, nz] = deformHeadVertex(pos.getX(i), pos.getY(i), pos.getZ(i), 0);
    pos.setXYZ(i, nx, ny, nz);
  }
  skullGeo.computeVertexNormals();

  const skullMesh = new THREE.Mesh(skullGeo, materials.skin);
  skullMesh.position.y = HEAD_CENTER_Y;
  skullMesh.castShadow = true;
  skullMesh.receiveShadow = true;
  headHolder.add(skullMesh);

  // Planar-UV Front Face Patch aligned with centered anime eyes
  const faceGeo = new THREE.SphereGeometry(
    0.118,
    28,
    24,
    Math.PI * 0.16,
    Math.PI * 0.68,
    Math.PI * 0.16,
    Math.PI * 0.72,
  );
  const fPos = faceGeo.attributes.position;
  const fUv = faceGeo.attributes.uv;
  for (let i = 0; i < fPos.count; i++) {
    const [nx, ny, nz] = deformHeadVertex(fPos.getX(i), fPos.getY(i), fPos.getZ(i), 0.0014);
    fPos.setXYZ(i, nx, ny, nz);
    const u = THREE.MathUtils.clamp(0.5 + nx / 0.195, 0.01, 0.99);
    const v = THREE.MathUtils.clamp(0.52 + ny / 0.215, 0.01, 0.99);
    fUv.setXY(i, u, v);
  }
  fUv.needsUpdate = true;
  faceGeo.computeVertexNormals();

  const facePatch = new THREE.Mesh(faceGeo, materials.faceFront);
  facePatch.position.y = HEAD_CENTER_Y;
  facePatch.receiveShadow = true;
  headHolder.add(facePatch);

  // Curved skin-toned blinking eyelids mapped tightly to the eye coordinates on the planar face UV
  const lashMat = new THREE.MeshStandardMaterial({
    color: '#18141c',
    roughness: 0.75,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const createBlinkingEyelid = (side: -1 | 1): THREE.Group => {
    const eyeCanvasX = side === -1 ? 312 : 712;
    const eyeCanvasY = isMale ? 496 : 504;
    const eyeHpx =
      config.eyeStyle === 'sharp_male'
        ? 64
        : config.eyeStyle === 'sharp'
          ? isMale ? 68 : 80
          : config.eyeStyle === 'gentle'
            ? isMale ? 78 : 102
            : config.eyeStyle === 'mystic'
              ? isMale ? 76 : 98
              : isMale ? 74 : 92;
    const eyeWpx =
      config.eyeStyle === 'sharp_male' || isMale ? 128 : 122;

    const uCenter = eyeCanvasX / 1024;
    const uHalf = (eyeWpx * 1.12) / 1024;
    const vTop = 1 - (eyeCanvasY - eyeHpx * 1.24) / 1024;
    const vBot = 1 - (eyeCanvasY + eyeHpx * 1.06) / 1024;

    const xCenter = (uCenter - 0.5) * 0.195;
    const yTop = (vTop - 0.52) * 0.215;
    const yBot = (vBot - 0.52) * 0.215;
    const halfW = uHalf * 0.195;
    const lidH = Math.max(0.02, yTop - yBot);

    const pivot = new THREE.Group();
    pivot.name = side === -1 ? 'RightEyelid' : 'LeftEyelid';
    pivot.position.set(0, HEAD_CENTER_Y + yTop, 0);
    pivot.scale.y = 0.001;
    pivot.visible = false;

    // Build curved patch matching deformed skull contour at +0.0028 outBoost
    const segU = 10;
    const segV = 4;
    const positions: number[] = [];
    const indices: number[] = [];
    const projectToFace = (tx: number, ty: number, boost: number) => {
      const rx = tx / (isMale || config.faceShape === 'square' ? 0.96 : 0.92);
      const ry = ty / 1.02;
      const rSq = Math.max(0.0001, 0.118 * 0.118 - rx * rx - ry * ry);
      const rz = Math.sqrt(rSq);
      return deformHeadVertex(rx, ry, rz, boost);
    };
    for (let iv = 0; iv <= segV; iv++) {
      const fv = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const fu = iu / segU;
        const angle = (fu - 0.5) * 2;
        const archDrop = Math.pow(angle, 2) * lidH * 0.18;
        const tx = xCenter + angle * halfW;
        const ty = yTop - fv * (lidH - archDrop);
        const [dx, dy, dz] = projectToFace(tx, ty, 0.003);
        positions.push(dx, dy - yTop, dz);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const lidGeo = new THREE.BufferGeometry();
    lidGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    lidGeo.setIndex(indices);
    lidGeo.computeVertexNormals();
    const lidMesh = new THREE.Mesh(lidGeo, materials.skin);
    pivot.add(lidMesh);

    // Subtle curved dark lash crease along bottom edge of lid
    const lashPts: THREE.Vector3[] = [];
    for (let iu = 0; iu <= segU; iu++) {
      const fu = iu / segU;
      const angle = (fu - 0.5) * 2;
      const archDrop = Math.pow(angle, 2) * lidH * 0.18;
      const tx = xCenter + angle * halfW * 0.94;
      const ty = yTop - (lidH - archDrop) * 0.94;
      const [dx, dy, dz] = projectToFace(tx, ty, 0.004);
      lashPts.push(new THREE.Vector3(dx, dy - yTop, dz));
    }
    const lashCurve = new THREE.CatmullRomCurve3(lashPts);
    const lashGeo = new THREE.TubeGeometry(lashCurve, 10, isMale ? 0.0014 : 0.0018, 5, false);
    pivot.add(new THREE.Mesh(lashGeo, lashMat));

    headHolder.add(pivot);
    return pivot;
  };

  const rightEyelid = createBlinkingEyelid(-1);
  const leftEyelid = createBlinkingEyelid(1);

  // Sculpted ears tucked cleanly behind jaw contour
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), materials.skin);
    ear.scale.set(0.36, 1.22, 0.7);
    ear.position.set(side * (isMale || config.faceShape === 'square' ? 0.11 : 0.106), HEAD_CENTER_Y - 0.01, -0.006);
    ear.rotation.z = side * -0.14;
    ear.rotation.y = side * 0.28;
    headHolder.add(ear);
  });

  return { headHolder, leftEyelid, rightEyelid };
}

/**
 * Generates a Blender-style 7-point M/W-creased, razor-tapered 3D hair ribbon
 * along a CatmullRomCurve3 using stable radial frames around headCenter (zero Frenet twists!).
 */
function createHairRibbonGeometry(
  curvePoints: THREE.Vector3[],
  widthProfile: number[],
  thicknessProfile: number[],
  segments = 14,
  headCenter: THREE.Vector3 = new THREE.Vector3(0, HEAD_CENTER_Y, 0),
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const crossPts = 7; // W-creased sculpted ridge profile (left -> groove -> center crest -> groove -> right -> underside)
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    curve.getTangentAt(t, tangent).normalize();

    // Stable radial normal pointing away from head center orthogonalized against tangent
    radial.subVectors(p, headCenter);
    if (radial.lengthSq() < 0.0001) radial.set(0, 0, 1);
    radial.addScaledVector(tangent, -radial.dot(tangent));
    if (radial.lengthSq() < 0.0001) {
      radial.set(0, 1, 0).addScaledVector(tangent, -tangent.y);
    }
    normal.copy(radial).normalize();
    binormal.crossVectors(tangent, normal).normalize();

    const wIdx = t * (widthProfile.length - 1);
    const w0 = Math.floor(wIdx);
    const w1 = Math.min(widthProfile.length - 1, w0 + 1);
    const halfW = THREE.MathUtils.lerp(widthProfile[w0], widthProfile[w1], wIdx - w0);

    const tIdx = t * (thicknessProfile.length - 1);
    const t0 = Math.floor(tIdx);
    const t1 = Math.min(thicknessProfile.length - 1, t0 + 1);
    const thick = THREE.MathUtils.lerp(thicknessProfile[t0], thicknessProfile[t1], tIdx - t0);

    // Sleek sculpted curve hair cross-section
    const offsets: Array<[number, number]> = [
      [-halfW, -thick * 0.25],
      [-halfW * 0.45, thick * 0.45],
      [0, thick * 1.0],
      [halfW * 0.45, thick * 0.45],
      [halfW, -thick * 0.25],
      [0, -thick * 0.45],
      [-halfW, -thick * 0.25],
    ];

    for (let j = 0; j < crossPts; j++) {
      const [uOff, nOff] = offsets[j];
      const vx = p.x + binormal.x * uOff + normal.x * nOff;
      const vy = p.y + binormal.y * uOff + normal.y * nOff;
      const vz = p.z + binormal.z * uOff + normal.z * nOff;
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
      indices.push(a, d, b);
      indices.push(b, d, c);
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

  const headCenter = new THREE.Vector3(0, HEAD_CENTER_Y, 0);
  const backHeadCenter = new THREE.Vector3(0, HEAD_CENTER_Y - 0.095, 0.055);

  // 1. Snug Matte Under-Hair Cranium Base Shell (hugs crown & occiput cleanly without clipping jaw)
  const underCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.116, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.54),
    materials.hair,
  );
  underCap.scale.set(0.95, 1.02, 1.01);
  underCap.position.set(0, HEAD_CENTER_Y + 0.014, -0.016);
  underCap.rotation.x = -0.26;
  underCap.castShadow = true;
  headHolder.add(underCap);

  // 2. Smooth Crown Strands hugging the skull tightly (zero mushroom flare on sides!)
  const crownCenter = new THREE.Vector3(0.006, HEAD_CENTER_Y + 0.123, -0.01);
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const isFrontSector = Math.cos(angle) > 0.3;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const rMid = isFrontSector ? 0.111 : 0.114;
    const rEnd = isFrontSector ? 0.112 : 0.109;
    const yEnd = isFrontSector ? HEAD_CENTER_Y + 0.064 : HEAD_CENTER_Y - 0.042;

    const crownRibbon = createHairRibbonGeometry(
      [
        crownCenter.clone(),
        new THREE.Vector3(sinA * (rMid * 0.54), HEAD_CENTER_Y + 0.116, cosA * (rMid * 0.54) - 0.008),
        new THREE.Vector3(sinA * rMid, HEAD_CENTER_Y + 0.072, cosA * rMid - 0.008),
        new THREE.Vector3(sinA * rEnd, yEnd, cosA * rEnd - 0.012),
      ],
      [0.018, 0.038, 0.034, 0.01],
      [0.005, 0.009, 0.007, 0.003],
      10,
      headCenter,
    );
    const m = new THREE.Mesh(
      crownRibbon,
      i % 6 === 2 ? materials.hairHighlight : materials.hair,
    );
    m.castShadow = true;
    headHolder.add(m);
  }

  // 3. Signature Ahoge Crest Lock on sporty/anime styles
  if (
    config.hairStyle === 'spiky' ||
    config.hairStyle === 'wolf_cut' ||
    config.hairStyle === 'ponytail' ||
    config.hairStyle === 'twin_tails'
  ) {
    const ahoge = new THREE.Mesh(
      createHairRibbonGeometry(
        [
          new THREE.Vector3(0.0, HEAD_CENTER_Y + 0.12, 0.0),
          new THREE.Vector3(0.018, HEAD_CENTER_Y + 0.165, 0.01),
          new THREE.Vector3(0.048, HEAD_CENTER_Y + 0.148, -0.004),
        ],
        [0.009, 0.007, 0.0018],
        [0.005, 0.004, 0.0012],
        8,
        headCenter,
      ),
      materials.hairHighlight,
    );
    headHolder.add(ahoge);
  }

  // 4. Feather-Tapered Eye-Framing Forehead Bangs (parted gracefully over brows)
  const bangSpecs: Array<{
    rx: number;
    mx: number;
    tx: number;
    tipY: number;
    zMid: number;
    zTip: number;
    w: number;
    hi?: boolean;
  }> = [
    { rx: -0.032, mx: -0.084, tx: -0.092, tipY: HEAD_CENTER_Y + 0.012, zMid: 0.088, zTip: 0.084, w: 0.022 },
    { rx: -0.018, mx: -0.06, tx: -0.064, tipY: HEAD_CENTER_Y + 0.026, zMid: 0.11, zTip: 0.106, w: 0.021, hi: true },
    { rx: -0.005, mx: -0.036, tx: -0.04, tipY: HEAD_CENTER_Y + 0.034, zMid: 0.118, zTip: 0.115, w: 0.019 },
    { rx: 0.003, mx: -0.008, tx: -0.012, tipY: HEAD_CENTER_Y + 0.038, zMid: 0.123, zTip: 0.118, w: 0.015 },
    { rx: 0.01, mx: 0.018, tx: 0.014, tipY: HEAD_CENTER_Y + 0.036, zMid: 0.123, zTip: 0.118, w: 0.016 },
    { rx: 0.02, mx: 0.042, tx: 0.046, tipY: HEAD_CENTER_Y + 0.032, zMid: 0.118, zTip: 0.114, w: 0.02, hi: true },
    { rx: 0.028, mx: 0.066, tx: 0.072, tipY: HEAD_CENTER_Y + 0.026, zMid: 0.11, zTip: 0.106, w: 0.021 },
    { rx: 0.038, mx: 0.086, tx: 0.094, tipY: HEAD_CENTER_Y + 0.012, zMid: 0.088, zTip: 0.084, w: 0.022 },
  ];

  // Swept-back hairstyles lift bangs slightly higher off brow (knight/samurai elegance)
  const liftY =
    config.hairStyle === 'crowned' || config.hairStyle === 'samurai_knot' ? 0.026 : 0;

  bangSpecs.forEach((b) => {
    const g = createHairRibbonGeometry(
      [
        new THREE.Vector3(b.rx, HEAD_CENTER_Y + 0.12, 0.016),
        new THREE.Vector3(b.mx * 0.85, HEAD_CENTER_Y + 0.094, b.zMid * 0.94),
        new THREE.Vector3(b.mx, HEAD_CENTER_Y + 0.056 + liftY * 0.5, b.zMid),
        new THREE.Vector3(b.tx, b.tipY + liftY, b.zTip),
      ],
      [b.w * 0.78, b.w, b.w * 0.72, 0.002],
      [0.006, 0.009, 0.007, 0.0018],
      12,
      headCenter,
    );
    const m = new THREE.Mesh(g, b.hi ? materials.hairHighlight : materials.hair);
    m.castShadow = true;
    headHolder.add(m);
  });

  // 5. Sleek Cheek-Hugging Temple Side Locks (cleared cleanly outside cheeks & jaw!)
  [-1, 1].forEach((side) => {
    const outerLock = createHairRibbonGeometry(
      [
        new THREE.Vector3(side * 0.078, HEAD_CENTER_Y + 0.088, 0.022),
        new THREE.Vector3(side * 0.11, HEAD_CENTER_Y + 0.012, 0.048),
        new THREE.Vector3(side * 0.104, HEAD_CENTER_Y - 0.06, 0.05),
        new THREE.Vector3(side * 0.084, HEAD_CENTER_Y - 0.118, 0.042),
      ],
      [0.017, 0.017, 0.012, 0.0018],
      [0.006, 0.007, 0.005, 0.0018],
      12,
      headCenter,
    );
    const mOuter = new THREE.Mesh(outerLock, materials.hair);
    mOuter.castShadow = true;
    headHolder.add(mOuter);

    const innerLock = createHairRibbonGeometry(
      [
        new THREE.Vector3(side * 0.088, HEAD_CENTER_Y + 0.076, -0.006),
        new THREE.Vector3(side * 0.116, HEAD_CENTER_Y - 0.006, 0.018),
        new THREE.Vector3(side * 0.11, HEAD_CENTER_Y - 0.078, 0.024),
        new THREE.Vector3(side * 0.094, HEAD_CENTER_Y - 0.132, 0.016),
      ],
      [0.016, 0.017, 0.011, 0.0018],
      [0.006, 0.007, 0.004, 0.0018],
      12,
      headCenter,
    );
    const mInner = new THREE.Mesh(innerLock, materials.hair);
    mInner.castShadow = true;
    headHolder.add(mInner);
  });

  // 6. Style-Specific Sculpted Back & Silhouette Hair (dense overlapping layers)
  const addBackRibbon = (
    pts: THREE.Vector3[],
    widths: number[],
    mat: THREE.Material = materials.hair,
    thicks: number[] = [0.011, 0.013, 0.009, 0.0025],
  ) => {
    const g = createHairRibbonGeometry(pts, widths, thicks, 14, backHeadCenter);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    hairBackGroup.add(m);
  };

  if (config.hairStyle === 'spiky') {
    const angles = [-0.68, -0.42, -0.16, 0.16, 0.42, 0.68];
    angles.forEach((a, i) => {
      const len = i % 2 === 0 ? 0.115 : 0.095;
      addBackRibbon(
        [
          new THREE.Vector3(Math.sin(a) * 0.056, 0.086, -0.022),
          new THREE.Vector3(Math.sin(a) * 0.096, 0.09 + len * 0.25, -0.072),
          new THREE.Vector3(Math.sin(a) * (0.112 + len * 0.18), 0.036 + len * 0.32, -0.118),
        ],
        [0.03, 0.022, 0.003],
        i === 2 ? materials.hairHighlight : materials.hair,
        [0.01, 0.009, 0.002],
      );
    });
    // Dense overlapping nape layers covering back occiput cleanly
    [-0.08, -0.04, 0, 0.04, 0.08].forEach((nx) => {
      addBackRibbon(
        [
          new THREE.Vector3(nx, 0.082, -0.028),
          new THREE.Vector3(nx * 1.12, -0.018, -0.072),
          new THREE.Vector3(nx * 1.04, -0.112, -0.05),
        ],
        [0.042, 0.036, 0.006],
      );
    });
  } else if (config.hairStyle === 'flowing') {
    const cols = [-0.112, -0.074, -0.036, 0, 0.036, 0.074, 0.112];
    cols.forEach((cx, i) => {
      const flare = cx * 1.26;
      addBackRibbon(
        [
          new THREE.Vector3(cx * 0.85, 0.095, -0.028),
          new THREE.Vector3(cx * 1.08, -0.06, -0.112),
          new THREE.Vector3(flare, -0.24, -0.132),
          new THREE.Vector3(flare * 1.05, -0.43, -0.125),
        ],
        [0.044, 0.048, 0.038, 0.006],
        i === 1 || i === 5 ? materials.hairHighlight : materials.hair,
      );
    });
  } else if (config.hairStyle === 'ponytail') {
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.026, 0.008, 8, 16),
      materials.metalAccent,
    );
    tie.position.set(0, 0.07, -0.088);
    hairBackGroup.add(tie);

    [-0.028, 0, 0.028].forEach((ox, idx) => {
      addBackRibbon(
        [
          new THREE.Vector3(0, 0.07, -0.088),
          new THREE.Vector3(ox * 0.85, -0.01, -0.165),
          new THREE.Vector3(ox * 1.4, -0.19, -0.175),
          new THREE.Vector3(ox * 1.05, -0.37, -0.125),
        ],
        [0.022, 0.034, 0.024, 0.003],
        idx === 1 ? materials.hairHighlight : materials.hair,
      );
    });
  } else if (config.hairStyle === 'bob') {
    [-0.1, -0.052, 0, 0.052, 0.1].forEach((cx) => {
      addBackRibbon(
        [
          new THREE.Vector3(cx * 0.85, 0.088, -0.015),
          new THREE.Vector3(cx * 1.14, -0.016, -0.078),
          new THREE.Vector3(cx * 0.94, -0.145, -0.052),
        ],
        [0.046, 0.046, 0.009],
      );
    });
  } else if (config.hairStyle === 'crowned') {
    // Sleek noble swept-back layered hair (dense back coverage)
    [-0.095, -0.048, 0, 0.048, 0.095].forEach((cx, i) => {
      addBackRibbon(
        [
          new THREE.Vector3(cx * 0.72, 0.105, -0.012),
          new THREE.Vector3(cx * 1.06, 0.016, -0.084),
          new THREE.Vector3(cx * 0.96, -0.098, -0.064),
        ],
        [0.044, 0.042, 0.007],
        i === 2 ? materials.hairHighlight : materials.hair,
      );
    });
  } else if (config.hairStyle === 'twin_tails') {
    [-1, 1].forEach((side) => {
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.007, 8, 16),
        materials.metalAccent,
      );
      tie.position.set(side * 0.118, 0.065, -0.028);
      tie.rotation.y = side * 0.5;
      hairBackGroup.add(tie);

      [0, 1].forEach((strand) => {
        addBackRibbon(
          [
            new THREE.Vector3(side * 0.118, 0.065, -0.028),
            new THREE.Vector3(side * (0.175 + strand * 0.024), -0.04, -0.065),
            new THREE.Vector3(side * (0.195 + strand * 0.028), -0.22, -0.072),
            new THREE.Vector3(side * (0.165 + strand * 0.022), -0.39, -0.04),
          ],
          [0.022, 0.032, 0.026, 0.004],
          strand === 1 ? materials.hairHighlight : materials.hair,
        );
      });
    });
  } else if (config.hairStyle === 'samurai_knot') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.024, 14),
      materials.metalAccent,
    );
    band.position.set(0, HEAD_CENTER_Y + 0.125, -0.04);
    headHolder.add(band);

    [-0.018, 0.018].forEach((ox) => {
      const knot = new THREE.Mesh(
        createHairRibbonGeometry(
          [
            new THREE.Vector3(ox * 0.35, HEAD_CENTER_Y + 0.125, -0.04),
            new THREE.Vector3(ox, HEAD_CENTER_Y + 0.165, -0.088),
            new THREE.Vector3(ox * 1.35, HEAD_CENTER_Y + 0.095, -0.145),
          ],
          [0.022, 0.028, 0.005],
          [0.012, 0.014, 0.0025],
          10,
          headCenter,
        ),
        materials.hair,
      );
      knot.castShadow = true;
      headHolder.add(knot);
    });
  } else if (config.hairStyle === 'wolf_cut') {
    [-0.108, -0.072, -0.036, 0, 0.036, 0.072, 0.108].forEach((cx, i) => {
      addBackRibbon(
        [
          new THREE.Vector3(cx * 0.82, 0.098, -0.02),
          new THREE.Vector3(cx * 1.12, -0.022, -0.088),
          new THREE.Vector3(cx * 1.2, -0.185, -0.086),
          new THREE.Vector3(cx * 1.24, -0.265, -0.056),
        ],
        [0.054, 0.054, 0.042, 0.012],
        i === 1 || i === 5 ? materials.hairHighlight : materials.hair,
      );
    });
  } else if (config.hairStyle === 'royal_braid') {
    const clasp = new THREE.Mesh(
      new THREE.TorusGeometry(0.024, 0.007, 8, 16),
      materials.metalAccent,
    );
    clasp.position.set(0, 0.045, -0.092);
    hairBackGroup.add(clasp);

    // Sculpted interlocking braid strands (replaced spheres with crisp braided V-locks!)
    [-1, 1].forEach((side) => {
      const braidPts: THREE.Vector3[] = [];
      for (let seg = 0; seg <= 6; seg++) {
        const t = seg / 6;
        const zig = Math.sin(seg * Math.PI) * 0.016 * side + side * 0.011;
        braidPts.push(new THREE.Vector3(zig, 0.035 - t * 0.36, -0.095 - t * 0.035));
      }
      addBackRibbon(
        braidPts,
        [0.022, 0.02, 0.016, 0.003],
        side === 1 ? materials.hairHighlight : materials.hair,
      );
    });
  }
}
