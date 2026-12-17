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
    config.bodyBuild === 'armored' ? 1.06 : config.bodyBuild === 'agile' ? 0.92 : 0.98;

  // 1. Sleek 7.4-Head Heroic Torso + Clavicles + Neck Loft (trim pelvis so trousers/skirts enclose cleanly!)
  const torsoGeo = createLoftedSkinnedGeometry(
    [
      { x: 0, y: 0.855, z: 0, rx: 0.04 * hw, rz: 0.04, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.915, z: 0, rx: 0.106 * hw, rz: 0.068, frontBulge: 0.005, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.985, z: 0, rx: 0.114 * hw, rz: 0.074, frontBulge: 0.004, weights: [[bIdx.Hips, 0.72], [bIdx.Spine, 0.28]] },
      { x: 0, y: 1.08, z: 0, rx: 0.102 * ww, rz: 0.074, weights: [[bIdx.Hips, 0.22], [bIdx.Spine, 0.78]] },
      { x: 0, y: 1.19, z: 0, rx: 0.12 * sw, rz: 0.084, frontBulge: 0.014, weights: [[bIdx.Spine, 0.4], [bIdx.Chest, 0.6]] },
      { x: 0, y: 1.32, z: 0, rx: 0.136 * sw, rz: 0.09, frontBulge: 0.02, weights: [[bIdx.Chest, 1]] },
      { x: 0, y: 1.395 + slope * 0.7, z: 0, rx: 0.108 * sw, rz: 0.074, frontBulge: 0.008, weights: [[bIdx.Chest, 0.86], [bIdx.Neck, 0.14]] },
      { x: 0, y: 1.44 + slope * 0.3, z: 0, rx: 0.052, rz: 0.048, weights: [[bIdx.Chest, 0.35], [bIdx.Neck, 0.65]] },
      { x: 0, y: 1.485, z: 0, rx: 0.036, rz: 0.038, weights: [[bIdx.Neck, 0.7], [bIdx.Head, 0.3]] },
      { x: 0, y: 1.545, z: 0, rx: 0.035, rz: 0.037, weights: [[bIdx.Head, 1]] },
    ],
    { radialSegments: 24, capBottom: true, capTop: true },
  );
  root.add(bindMeshToSkeleton(torsoGeo, materials.skin, rig));

  // 2. Graceful Sloped-Shoulder Continuous Arms (tucked inside torso -> sloped deltoid -> elbow -> forearm -> wrist)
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

    const armGeo = createLoftedSkinnedGeometry(
      [
        { x: wrX(armX), y: wrY, z: 0, rx: 0.02 * limbScale, rz: 0.023 * limbScale, weights: [[bLa, 0.35], [bHa, 0.65]] },
        { x: armX, y: wrY + 0.1, z: 0, rx: 0.027 * limbScale, rz: 0.029 * limbScale, weights: [[bLa, 1]] },
        { x: armX, y: elY + 0.015, z: 0, rx: 0.031 * limbScale, rz: 0.032 * limbScale, weights: [[bUa, 0.48], [bLa, 0.52]] },
        { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: 0.035 * limbScale, rz: 0.036 * limbScale, weights: [[bUa, 1]] },
        { x: armX, y: uaY - 0.004, z: 0, rx: 0.036 * limbScale, rz: 0.038 * limbScale, weights: [[bSh, 0.35], [bUa, 0.65]] },
        { x: THREE.MathUtils.lerp(shX, armX, 0.48), y: armTopY - 0.028, z: 0, rx: 0.032 * limbScale, rz: 0.038 * limbScale, weights: [[bIdx.Chest, 0.4], [bSh, 0.6]] },
        { x: shX * 0.68, y: armTopY - 0.016, z: 0, rx: 0.028, rz: 0.034, weights: [[bIdx.Chest, 0.88], [bSh, 0.12]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: false },
    );
    root.add(bindMeshToSkeleton(armGeo, materials.skin, rig));

    const handGeo = buildArticulatedHandGeometry(side, rig);
    root.add(bindMeshToSkeleton(handGeo, materials.skin, rig));
  });

  // 3. Long Sleek Legs (Hip -> Thigh -> Knee -> Calf -> Ankle)
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * rig.hipJointX;
    const hipY = 0.895;
    const kneeY = hipY - 0.435;
    const ankleY = kneeY - 0.41;

    const bUl = bIdx[`${pfx}UpperLeg`];
    const bLl = bIdx[`${pfx}LowerLeg`];
    const bFt = bIdx[`${pfx}Foot`];

    const legGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: ankleY - 0.014, z: 0, rx: 0.03 * limbScale, rz: 0.033 * limbScale, weights: [[bLl, 0.4], [bFt, 0.6]] },
        { x: lx, y: ankleY + 0.09, z: 0, rx: 0.033 * limbScale, rz: 0.036 * limbScale, weights: [[bLl, 1]] },
        { x: lx, y: kneeY - 0.15, z: -0.005, rx: 0.048 * limbScale, rz: 0.051 * limbScale, weights: [[bLl, 1]] },
        { x: lx, y: kneeY, z: 0.004, rx: 0.045 * limbScale, rz: 0.047 * limbScale, weights: [[bUl, 0.48], [bLl, 0.52]] },
        { x: lx, y: (hipY + kneeY) * 0.5, z: 0.004, rx: 0.06 * limbScale, rz: 0.063 * limbScale, weights: [[bUl, 1]] },
        { x: lx, y: hipY - 0.04, z: 0, rx: 0.068 * hw, rz: 0.07, weights: [[bUl, 0.8], [bIdx.Hips, 0.2]] },
        { x: lx * 0.82, y: hipY + 0.045, z: 0, rx: 0.058 * hw, rz: 0.064, weights: [[bIdx.Hips, 1]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: true },
    );
    root.add(bindMeshToSkeleton(legGeo, materials.skin, rig));
  });
}

function wrX(x: number): number {
  return x;
}

const HEAD_CENTER_Y = 0.112;

/**
 * Sculpts an anime/stylized head with refined cheekbones, contoured nose & chin,
 * inner-concha ears, and planar-UV mapped front face patch so eyes never warp.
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

  const jawTaper =
    config.faceShape === 'sharp' ? 0.70 : config.faceShape === 'soft' ? 0.84 : 0.78;
  const cheekFullness = config.faceShape === 'soft' ? 1.0 : 0.96;

  const deformHeadVertex = (x: number, y: number, z: number, outBoost = 0) => {
    // Sleek anime oval cranium (~0.242m tall) with smooth continuous V-jaw contour
    let nx = x * 0.94;
    let ny = y * 1.04;
    let nz = z * 0.99;

    if (ny < 0.025) {
      const t = THREE.MathUtils.clamp((0.025 - ny) / 0.148, 0, 1);
      const tSmooth = t * t * (3 - 2 * t);
      nx *= THREE.MathUtils.lerp(cheekFullness, jawTaper, tSmooth);
      if (nz > 0) {
        nz *= THREE.MathUtils.lerp(1.0, 0.88, tSmooth);
        const chinCenter = Math.max(0, 1 - Math.abs(nx) / 0.06);
        ny -= 0.005 * tSmooth * chinCenter;
        nz += 0.004 * tSmooth * chinCenter;
      } else {
        nz *= THREE.MathUtils.lerp(1.0, 0.74, tSmooth);
      }
    } else {
      nx *= cheekFullness;
    }

    // Subtle recessed eye sockets for natural light falloff
    if (nz > 0.07 && ny > -0.01 && ny < 0.036 && Math.abs(nx) > 0.014 && Math.abs(nx) < 0.056) {
      const ex = (Math.abs(nx) - 0.032) / 0.022;
      const ey = (ny - 0.013) / 0.022;
      const sock = Math.max(0, 1 - (ex * ex + ey * ey));
      nz -= sock * 0.0055;
    }

    // Contoured anime nose bridge + subtle tip
    if (nz > 0.08 && ny < 0.015 && ny > -0.032 && Math.abs(nx) < 0.017) {
      const ridgeX = 1 - Math.abs(nx) / 0.017;
      const ridgeY = 1 - Math.abs(ny + 0.012) / 0.024;
      nz += Math.max(0, ridgeX * ridgeY) * 0.014;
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

  // Planar-UV Front Face Patch so eyes, brows, nose & mouth map distortion-free
  const faceGeo = new THREE.SphereGeometry(
    0.118,
    28,
    24,
    Math.PI * 0.17,
    Math.PI * 0.66,
    Math.PI * 0.16,
    Math.PI * 0.72,
  );
  const fPos = faceGeo.attributes.position;
  const fUv = faceGeo.attributes.uv;
  for (let i = 0; i < fPos.count; i++) {
    const [nx, ny, nz] = deformHeadVertex(fPos.getX(i), fPos.getY(i), fPos.getZ(i), 0.0014);
    fPos.setXYZ(i, nx, ny, nz);
    const u = THREE.MathUtils.clamp(0.5 + nx / 0.21, 0.01, 0.99);
    const v = THREE.MathUtils.clamp(0.5 + ny / 0.23, 0.01, 0.99);
    fUv.setXY(i, u, v);
  }
  fUv.needsUpdate = true;
  faceGeo.computeVertexNormals();

  const facePatch = new THREE.Mesh(faceGeo, materials.faceFront);
  facePatch.position.y = HEAD_CENTER_Y;
  facePatch.receiveShadow = true;
  headHolder.add(facePatch);

  // Sculpted ears with inner helix shadow depression
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), materials.skin);
    ear.scale.set(0.38, 1.25, 0.72);
    ear.position.set(side * 0.112, HEAD_CENTER_Y - 0.01, -0.005);
    ear.rotation.z = side * -0.16;
    ear.rotation.y = side * 0.28;
    headHolder.add(ear);
  });

  return headHolder;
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

    // Creased Blender-curve hair cross-section (sharp central crest + beveled flanks + tucked back)
    const offsets: Array<[number, number]> = [
      [-halfW, -thick * 0.2],
      [-halfW * 0.45, thick * 0.48],
      [0, thick * 1.08],
      [halfW * 0.45, thick * 0.48],
      [halfW, -thick * 0.2],
      [0, -thick * 0.45],
      [-halfW, -thick * 0.2],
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

  // 1. Matte Under-Hair Cranium Base Shell (covers scalp/occiput completely behind locks)
  const underCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.123, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.78),
    materials.hair,
  );
  underCap.scale.set(0.99, 1.04, 1.04);
  underCap.position.set(0, HEAD_CENTER_Y + 0.006, -0.016);
  underCap.rotation.x = -0.22;
  underCap.castShadow = true;
  headHolder.add(underCap);

  // 2. Dense Overlapping Crown Strands radiating seamlessly from hair whorl (zero dome gaps!)
  const crownCenter = new THREE.Vector3(0.01, HEAD_CENTER_Y + 0.126, -0.012);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const isFrontSector = Math.cos(angle) > 0.25;
    const rMid = isFrontSector ? 0.12 : 0.132;
    const rEnd = isFrontSector ? 0.125 : 0.136;
    const yEnd = isFrontSector ? HEAD_CENTER_Y + 0.062 : HEAD_CENTER_Y - 0.05;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    const crownRibbon = createHairRibbonGeometry(
      [
        crownCenter.clone(),
        new THREE.Vector3(sinA * (rMid * 0.56), HEAD_CENTER_Y + 0.118, cosA * (rMid * 0.56) - 0.01),
        new THREE.Vector3(sinA * rMid, HEAD_CENTER_Y + 0.08, cosA * rMid - 0.008),
        new THREE.Vector3(sinA * rEnd, yEnd, cosA * rEnd - 0.008),
      ],
      [0.02, 0.048, 0.044, 0.016],
      [0.006, 0.011, 0.009, 0.004],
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
          new THREE.Vector3(0.0, HEAD_CENTER_Y + 0.124, 0.0),
          new THREE.Vector3(0.02, HEAD_CENTER_Y + 0.175, 0.01),
          new THREE.Vector3(0.052, HEAD_CENTER_Y + 0.158, -0.006),
        ],
        [0.01, 0.008, 0.002],
        [0.006, 0.005, 0.0015],
        8,
        headCenter,
      ),
      materials.hairHighlight,
    );
    headHolder.add(ahoge);
  }

  // 4. Parted Eye-Framing Forehead Bangs (tapered gracefully right above eyebrows!)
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
    { rx: -0.04, mx: -0.094, tx: -0.104, tipY: HEAD_CENTER_Y + 0.012, zMid: 0.098, zTip: 0.094, w: 0.026 },
    { rx: -0.022, mx: -0.068, tx: -0.072, tipY: HEAD_CENTER_Y + 0.026, zMid: 0.12, zTip: 0.116, w: 0.024, hi: true },
    { rx: -0.006, mx: -0.042, tx: -0.045, tipY: HEAD_CENTER_Y + 0.032, zMid: 0.128, zTip: 0.124, w: 0.021 },
    { rx: 0.004, mx: -0.01, tx: -0.014, tipY: HEAD_CENTER_Y + 0.034, zMid: 0.132, zTip: 0.128, w: 0.016 },
    { rx: 0.012, mx: 0.022, tx: 0.018, tipY: HEAD_CENTER_Y + 0.033, zMid: 0.132, zTip: 0.128, w: 0.017 },
    { rx: 0.022, mx: 0.048, tx: 0.052, tipY: HEAD_CENTER_Y + 0.029, zMid: 0.127, zTip: 0.123, w: 0.022, hi: true },
    { rx: 0.032, mx: 0.074, tx: 0.082, tipY: HEAD_CENTER_Y + 0.024, zMid: 0.118, zTip: 0.112, w: 0.025 },
    { rx: 0.046, mx: 0.096, tx: 0.104, tipY: HEAD_CENTER_Y + 0.012, zMid: 0.097, zTip: 0.092, w: 0.026 },
  ];

  // Swept-back hairstyles lift bangs slightly higher off brow (knight/samurai elegance)
  const liftY =
    config.hairStyle === 'crowned' || config.hairStyle === 'samurai_knot' ? 0.026 : 0;

  bangSpecs.forEach((b) => {
    const g = createHairRibbonGeometry(
      [
        new THREE.Vector3(b.rx, HEAD_CENTER_Y + 0.124, 0.02),
        new THREE.Vector3(b.mx * 0.85, HEAD_CENTER_Y + 0.096, b.zMid * 0.94),
        new THREE.Vector3(b.mx, HEAD_CENTER_Y + 0.058 + liftY * 0.5, b.zMid),
        new THREE.Vector3(b.tx, b.tipY + liftY, b.zTip),
      ],
      [b.w * 0.78, b.w, b.w * 0.74, 0.0025],
      [0.007, 0.011, 0.008, 0.002],
      12,
      headCenter,
    );
    const m = new THREE.Mesh(g, b.hi ? materials.hairHighlight : materials.hair);
    m.castShadow = true;
    headHolder.add(m);
  });

  // 5. Softly Draping Temple Side Locks framing cheeks naturally
  [-1, 1].forEach((side) => {
    const outerLock = createHairRibbonGeometry(
      [
        new THREE.Vector3(side * 0.076, HEAD_CENTER_Y + 0.092, 0.02),
        new THREE.Vector3(side * 0.108, HEAD_CENTER_Y + 0.014, 0.044),
        new THREE.Vector3(side * 0.102, HEAD_CENTER_Y - 0.062, 0.042),
        new THREE.Vector3(side * 0.088, HEAD_CENTER_Y - 0.125, 0.03),
      ],
      [0.02, 0.021, 0.014, 0.002],
      [0.008, 0.009, 0.006, 0.002],
      12,
      headCenter,
    );
    const mOuter = new THREE.Mesh(outerLock, materials.hair);
    mOuter.castShadow = true;
    headHolder.add(mOuter);

    const innerLock = createHairRibbonGeometry(
      [
        new THREE.Vector3(side * 0.086, HEAD_CENTER_Y + 0.078, -0.008),
        new THREE.Vector3(side * 0.114, HEAD_CENTER_Y - 0.004, 0.014),
        new THREE.Vector3(side * 0.108, HEAD_CENTER_Y - 0.082, 0.018),
        new THREE.Vector3(side * 0.096, HEAD_CENTER_Y - 0.145, 0.008),
      ],
      [0.019, 0.02, 0.013, 0.002],
      [0.007, 0.008, 0.005, 0.002],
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
    const angles = [-0.95, -0.58, -0.22, 0.22, 0.58, 0.95];
    angles.forEach((a, i) => {
      const len = i % 2 === 0 ? 0.135 : 0.108;
      addBackRibbon(
        [
          new THREE.Vector3(Math.sin(a) * 0.06, 0.082, -0.018),
          new THREE.Vector3(Math.sin(a) * 0.115, 0.08 + len * 0.45, -0.064),
          new THREE.Vector3(Math.sin(a) * (0.14 + len * 0.3), 0.05 + len * 0.65, -0.108),
        ],
        [0.032, 0.024, 0.003],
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
