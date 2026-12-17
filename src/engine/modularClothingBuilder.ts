import * as THREE from 'three';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import {
  createLoftedSkinnedGeometry,
  type BoneWeightPair,
  type LoftRing,
} from './animeMeshSculptor';
import type { CharacterMaterialSet } from './proceduralTextures';
import { bindMeshToSkeleton, type HumanoidSkeletonRig } from './skeletonBuilder';

/**
 * Assigns per-vertex 4-bone directional flare weights around a skirt / coat hem
 * so legs raising in Run, Jump, Sit, or Crouch push the corresponding cloth sector
 * cleanly outward without clipping.
 */
function applyDirectionalSkirtWeights(
  geometry: THREE.BufferGeometry,
  rig: HumanoidSkeletonRig,
  rowCount: number,
  radialSegments: number,
  hemRowsStart: number,
  frontGapHalfAngle = 0,
): void {
  const bIdx = rig.boneIndex;
  const skinIdxAttr = geometry.attributes.skinIndex as THREE.BufferAttribute;
  const skinWtAttr = geometry.attributes.skinWeight as THREE.BufferAttribute;
  const vertsPerRing = radialSegments + 1;

  for (let r = hemRowsStart; r < rowCount; r++) {
    const t = (r - hemRowsStart) / Math.max(1, rowCount - 1 - hemRowsStart);
    const flareBlend = Math.min(1, t * 1.15);
    const hipsWt = 1 - flareBlend;

    for (let s = 0; s <= radialSegments; s++) {
      const vIdx = r * vertsPerRing + s;
      if (vIdx >= skinIdxAttr.count) continue;

      const u = s / radialSegments;
      const theta =
        frontGapHalfAngle > 0.01
          ? frontGapHalfAngle + u * (Math.PI * 2 - frontGapHalfAngle * 2)
          : u * Math.PI * 2;

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const frontW = Math.max(0, cosT);
      const backW = Math.max(0, -cosT);
      const leftW = Math.max(0, sinT);
      const rightW = Math.max(0, -sinT);

      const zBone = frontW >= backW ? bIdx.SkirtFront : bIdx.SkirtBack;
      const zVal = Math.max(frontW, backW);
      const xBone = leftW >= rightW ? bIdx.SkirtLeft : bIdx.SkirtRight;
      const xVal = Math.max(leftW, rightW);
      const sumDir = zVal + xVal || 1;

      const pairs: BoneWeightPair[] = [
        [bIdx.Hips, hipsWt],
        [zBone, flareBlend * (zVal / sumDir)],
        [xBone, flareBlend * (xVal / sumDir)],
      ];

      let normSum = 0;
      const idx = [0, 0, 0, 0];
      const wt = [0, 0, 0, 0];
      for (let k = 0; k < pairs.length; k++) {
        idx[k] = pairs[k][0];
        wt[k] = pairs[k][1];
        normSum += wt[k];
      }
      if (normSum > 0) {
        for (let k = 0; k < 4; k++) wt[k] /= normSum;
      } else {
        wt[0] = 1;
      }

      skinIdxAttr.setXYZW(vIdx, idx[0], idx[1], idx[2], idx[3]);
      skinWtAttr.setXYZW(vIdx, wt[0], wt[1], wt[2], wt[3]);
    }
  }
  skinIdxAttr.needsUpdate = true;
  skinWtAttr.needsUpdate = true;
}

function buildTopGarment(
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
  const cuffK = config.cuffTightness;
  const limbScale =
    config.bodyBuild === 'armored' ? 1.08 : config.bodyBuild === 'agile' ? 0.94 : 1.0;

  // Radial clearance +0.011m over base skin torso so body skin never pokes through
  const pad = 0.011;
  const hemDrop =
    config.topStyle === 'tunic'
      ? 0.855
      : config.topStyle === 'kimono_top'
        ? 0.865
        : 0.895;

  const topRings: LoftRing[] = [
    { x: 0, y: hemDrop, z: 0, rx: 0.148 * hw + pad, rz: 0.102 + pad, frontBulge: 0.008, weights: [[bIdx.Hips, 0.88], [bIdx.Spine, 0.12]] },
    { x: 0, y: 0.94, z: 0, rx: 0.14 * hw + pad, rz: 0.097 + pad, frontBulge: 0.006, weights: [[bIdx.Hips, 0.65], [bIdx.Spine, 0.35]] },
    { x: 0, y: 1.01, z: 0, rx: 0.12 * ww + pad, rz: 0.087 + pad, weights: [[bIdx.Hips, 0.25], [bIdx.Spine, 0.75]] },
    { x: 0, y: 1.11, z: 0, rx: 0.134 * sw + pad, rz: 0.098 + pad, frontBulge: 0.016, weights: [[bIdx.Spine, 0.45], [bIdx.Chest, 0.55]] },
    { x: 0, y: 1.24, z: 0, rx: 0.158 * sw + pad, rz: 0.108 + pad, frontBulge: 0.025, weights: [[bIdx.Chest, 1]] },
    { x: 0, y: 1.35 + slope, z: 0, rx: 0.15 * sw + pad, rz: 0.095 + pad, frontBulge: 0.01, weights: [[bIdx.Chest, 0.88], [bIdx.Neck, 0.12]] },
    { x: 0, y: 1.388 + slope * 0.4, z: 0, rx: 0.082, rz: 0.074, weights: [[bIdx.Chest, 0.4], [bIdx.Neck, 0.6]] },
  ];

  const topMat = materials.primaryFabric;

  const topGeo = createLoftedSkinnedGeometry(topRings, {
    radialSegments: 24,
    hemThickness: 0.008,
    hemDepth: 0.012,
  });
  root.add(bindMeshToSkeleton(topGeo, topMat, rig));

  // Raised collar / lapel detail
  if (config.topStyle !== 'mage_bodice') {
    const collarGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.385 + slope * 0.4, z: 0, rx: 0.086, rz: 0.078, weights: [[bIdx.Chest, 0.4], [bIdx.Neck, 0.6]] },
        { x: 0, y: 1.435 + slope * 0.25, z: 0, rx: 0.074, rz: 0.07, frontGapHalfAngle: config.topStyle === 'cyber_inner' ? 0 : 0.25, weights: [[bIdx.Neck, 1]] },
      ],
      { radialSegments: 20, hemThickness: 0.006, hemDepth: 0.008 },
    );
    root.add(bindMeshToSkeleton(collarGeo, materials.secondaryFabric, rig));
  }

  // Top-specific layered trim & sleeves
  const hasLongSleeves =
    config.topStyle === 'shirt' ||
    config.topStyle === 'tunic' ||
    config.topStyle === 'kimono_top' ||
    config.topStyle === 'cyber_inner';
  const hasShortSleeves = config.topStyle === 'mage_bodice' && config.bottomStyle !== 'royal_dress';

  if (hasLongSleeves || hasShortSleeves) {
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

      const sleeveEndY = hasShortSleeves ? uaY - 0.13 : wrY + 0.032;
      const sleeveEndFlared = (config.topStyle === 'kimono_top' ? 1.45 : 1.08) * cuffK;
      const sPad = 0.011;

      const rings: LoftRing[] = hasShortSleeves
        ? [
            { x: armX, y: sleeveEndY, z: 0, rx: 0.048 * limbScale * cuffK + sPad, rz: 0.048 * limbScale * cuffK + sPad, weights: [[bUa, 1]] },
            { x: armX, y: uaY, z: 0, rx: 0.052 * limbScale + sPad, rz: 0.051 * limbScale + sPad, weights: [[bSh, 0.35], [bUa, 0.65]] },
            { x: (shX + armX) * 0.5, y: armTopY - 0.002, z: 0, rx: 0.049 * limbScale + sPad, rz: 0.054 * limbScale + sPad, weights: [[bIdx.Chest, 0.3], [bSh, 0.7]] },
          ]
        : [
            { x: armX, y: sleeveEndY, z: 0, rx: 0.032 * sleeveEndFlared * limbScale + sPad, rz: 0.034 * sleeveEndFlared * limbScale + sPad, weights: [[bLa, 1]] },
            { x: armX, y: elY + 0.015, z: 0, rx: 0.041 * limbScale + sPad, rz: 0.041 * limbScale + sPad, weights: [[bUa, 0.48], [bLa, 0.52]] },
            { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: 0.047 * limbScale + sPad, rz: 0.047 * limbScale + sPad, weights: [[bUa, 1]] },
            { x: armX, y: uaY, z: 0, rx: 0.052 * limbScale + sPad, rz: 0.051 * limbScale + sPad, weights: [[bSh, 0.35], [bUa, 0.65]] },
            { x: (shX + armX) * 0.5, y: armTopY - 0.002, z: 0, rx: 0.049 * limbScale + sPad, rz: 0.054 * limbScale + sPad, weights: [[bIdx.Chest, 0.3], [bSh, 0.7]] },
          ];

      const sleeveGeo = createLoftedSkinnedGeometry(rings, {
        radialSegments: 16,
        hemThickness: 0.007,
        hemDepth: 0.01,
      });
      root.add(bindMeshToSkeleton(sleeveGeo, materials.primaryFabric, rig));

      // Cuff band on wrist for tailored look
      if (hasLongSleeves) {
        const cuffGeo = createLoftedSkinnedGeometry(
          [
            { x: armX, y: sleeveEndY - 0.006, z: 0, rx: 0.034 * sleeveEndFlared * limbScale + sPad + 0.003, rz: 0.036 * sleeveEndFlared * limbScale + sPad + 0.003, weights: [[bLa, 1]] },
            { x: armX, y: sleeveEndY + 0.035, z: 0, rx: 0.033 * sleeveEndFlared * limbScale + sPad + 0.003, rz: 0.035 * sleeveEndFlared * limbScale + sPad + 0.003, weights: [[bLa, 1]] },
          ],
          { radialSegments: 16, hemThickness: 0.005, hemDepth: 0.006 },
        );
        root.add(bindMeshToSkeleton(cuffGeo, materials.metalAccent, rig));
      }
    });
  }

  // Front chest placket / armor plate accent
  if (config.topStyle === 'combat_vest' || config.topStyle === 'mage_bodice') {
    const plateGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.07, z: 0.01, rx: 0.132 * sw + 0.018, rz: 0.102 + 0.018, frontBulge: 0.018, weights: [[bIdx.Spine, 0.3], [bIdx.Chest, 0.7]] },
        { x: 0, y: 1.25, z: 0.01, rx: 0.162 * sw + 0.018, rz: 0.114 + 0.018, frontBulge: 0.024, weights: [[bIdx.Chest, 1]] },
        { x: 0, y: 1.35, z: 0.008, rx: 0.15 * sw + 0.016, rz: 0.098 + 0.016, weights: [[bIdx.Chest, 1]] },
      ],
      { radialSegments: 20, hemThickness: 0.006, hemDepth: 0.008 },
    );
    root.add(
      bindMeshToSkeleton(
        plateGeo,
        config.topStyle === 'combat_vest' ? materials.metalAccent : materials.secondaryFabric,
        rig,
      ),
    );
  }
}

function buildBottomGarment(
  root: THREE.Group,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): void {
  const bIdx = rig.boneIndex;
  const hw = config.hipWidth;
  const ww = config.waistWidth;
  const limbScale =
    config.bodyBuild === 'armored' ? 1.08 : config.bodyBuild === 'agile' ? 0.94 : 1.0;

  const isSkirt =
    config.bottomStyle === 'pleated_skirt' ||
    config.bottomStyle === 'scholar_skirt' ||
    config.bottomStyle === 'royal_dress';

  // Protective inner fitted shorts / waist brief (always +0.012m over pelvis & hips)
  const pelvisShortsGeo = createLoftedSkinnedGeometry(
    [
      { x: 0, y: 0.77, z: 0, rx: 0.135 * hw + 0.014, rz: 0.095 + 0.014, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.86, z: 0, rx: 0.152 * hw + 0.014, rz: 0.105 + 0.014, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.955, z: 0, rx: 0.135 * ww + 0.014, rz: 0.092 + 0.014, weights: [[bIdx.Hips, 0.7], [bIdx.Spine, 0.3]] },
    ],
    { radialSegments: 22, capBottom: true, hemThickness: 0.006, hemDepth: 0.008 },
  );
  root.add(bindMeshToSkeleton(pelvisShortsGeo, materials.secondaryFabric, rig));

  if (isSkirt) {
    // Inner safety short legs so jumps/crouches never show gaps
    ([1, -1] as const).forEach((side) => {
      const pfx = side === 1 ? 'Left' : 'Right';
      const lx = side * rig.hipJointX;
      const legShortGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: 0.67, z: 0, rx: 0.068 * limbScale + 0.01, rz: 0.07 + 0.01, weights: [[bIdx[`${pfx}UpperLeg`], 1]] },
          { x: lx, y: 0.83, z: 0, rx: 0.078 * hw + 0.012, rz: 0.08 + 0.012, weights: [[bIdx[`${pfx}UpperLeg`], 0.85], [bIdx.Hips, 0.15]] },
        ],
        { radialSegments: 14, hemThickness: 0.005, hemDepth: 0.008 },
      );
      root.add(bindMeshToSkeleton(legShortGeo, materials.secondaryFabric, rig));
    });

    const isRoyalDress = config.bottomStyle === 'royal_dress';
    const baseLen = isRoyalDress
      ? 0.49
      : config.bottomStyle === 'scholar_skirt'
        ? 0.56
        : 0.4;
    const skirtLen = baseLen * config.skirtLength;
    const flareK = config.skirtFlare;
    const pleatCount = isRoyalDress ? 14 : config.bottomStyle === 'pleated_skirt' ? 16 : 12;
    const pleatAmp = isRoyalDress ? 0.015 : config.bottomStyle === 'pleated_skirt' ? 0.013 : 0.008;
    const radSegs = 32;
    const bottomY = Math.max(0.18, 0.93 - skirtLen);
    const flareRx = (isRoyalDress ? 0.365 : config.bottomStyle === 'scholar_skirt' ? 0.34 : 0.285) * flareK;
    const flareRz = (isRoyalDress ? 0.335 : config.bottomStyle === 'scholar_skirt' ? 0.3 : 0.25) * flareK;

    if (isRoyalDress) {
      // Inner ivory/accent petticoat skirt layer slightly longer (+0.04m)
      const pettiLen = skirtLen + 0.045;
      const pettiBottomY = Math.max(0.14, 0.93 - pettiLen);
      const pettiGeo = createLoftedSkinnedGeometry(
        [
          { x: 0, y: 0.92, z: 0, rx: 0.142 * hw + 0.016, rz: 0.1 + 0.016, pleatAmp: 0, pleatCount: 20, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.84, z: 0, rx: 0.18 * hw * flareK, rz: 0.14 * flareK, pleatAmp: 0.008, pleatCount: 20, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: pettiBottomY, z: 0, rx: flareRx * 0.95, rz: flareRz * 0.95, pleatAmp: 0.014, pleatCount: 20, weights: [[bIdx.Hips, 1]] },
        ],
        { radialSegments: radSegs, hemThickness: 0.007, hemDepth: 0.01 },
      );
      root.add(bindMeshToSkeleton(pettiGeo, materials.primaryFabric, rig));
    }

    const skirtRings: LoftRing[] = [
      { x: 0, y: 0.93, z: 0, rx: 0.144 * hw + 0.018, rz: 0.102 + 0.018, pleatAmp: 0, pleatCount, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.86, z: 0, rx: 0.168 * hw + 0.02, rz: 0.128 + 0.02, pleatAmp: pleatAmp * 0.45, pleatCount, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.93 - skirtLen * 0.48, z: 0, rx: THREE.MathUtils.lerp(0.175 * hw, flareRx, 0.55), rz: THREE.MathUtils.lerp(0.135, flareRz, 0.55), pleatAmp: pleatAmp * 0.85, pleatCount, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: bottomY, z: 0, rx: flareRx, rz: flareRz, pleatAmp, pleatCount, weights: [[bIdx.Hips, 1]] },
    ];

    const skirtGeo = createLoftedSkinnedGeometry(skirtRings, {
      radialSegments: radSegs,
      hemThickness: 0.009,
      hemDepth: 0.014,
    });
    applyDirectionalSkirtWeights(skirtGeo, rig, 6, radSegs, 2, 0);
    root.add(bindMeshToSkeleton(skirtGeo, materials.secondaryFabric, rig));

    if (isRoyalDress) {
      // Gold embroidered skirt hem trim ring
      const hemTrimGeo = createLoftedSkinnedGeometry(
        [
          { x: 0, y: bottomY + 0.028, z: 0, rx: flareRx * 0.975, rz: flareRz * 0.975, pleatAmp: pleatAmp * 0.9, pleatCount, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: bottomY - 0.004, z: 0, rx: flareRx + 0.005, rz: flareRz + 0.005, pleatAmp, pleatCount, weights: [[bIdx.Hips, 1]] },
        ],
        { radialSegments: radSegs, hemThickness: 0.006, hemDepth: 0.008 },
      );
      applyDirectionalSkirtWeights(hemTrimGeo, rig, 4, radSegs, 0, 0);
      root.add(bindMeshToSkeleton(hemTrimGeo, materials.metalAccent, rig));
    }
    return;
  }

  // Trousers / Cargo Pants / Armored Greaves (full upper+lower leg tailored sleeves!)
  const legPad = config.bottomStyle === 'cargo_pants' ? 0.017 : 0.013;
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * rig.hipJointX;
    const hipY = 0.85;
    const kneeY = hipY - 0.415;
    const ankleY = kneeY - 0.385;

    const bUl = bIdx[`${pfx}UpperLeg`];
    const bLl = bIdx[`${pfx}LowerLeg`];

    const pantGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: ankleY + 0.095, z: 0, rx: 0.044 * limbScale + legPad, rz: 0.046 * limbScale + legPad, weights: [[bLl, 1]] },
        { x: lx, y: kneeY - 0.14, z: -0.004, rx: 0.056 * limbScale + legPad, rz: 0.059 * limbScale + legPad, weights: [[bLl, 1]] },
        { x: lx, y: kneeY, z: 0.004, rx: 0.053 * limbScale + legPad, rz: 0.055 * limbScale + legPad, weights: [[bUl, 0.48], [bLl, 0.52]] },
        { x: lx, y: (hipY + kneeY) * 0.5, z: 0.004, rx: 0.068 * limbScale + legPad, rz: 0.072 * limbScale + legPad, weights: [[bUl, 1]] },
        { x: lx, y: hipY - 0.03, z: 0, rx: 0.077 * hw + legPad, rz: 0.079 + legPad, weights: [[bUl, 0.82], [bIdx.Hips, 0.18]] },
        { x: lx * 0.84, y: hipY + 0.055, z: 0, rx: 0.07 * hw + legPad, rz: 0.074 + legPad, weights: [[bIdx.Hips, 1]] },
      ],
      { radialSegments: 16, hemThickness: 0.007, hemDepth: 0.01 },
    );
    root.add(bindMeshToSkeleton(pantGeo, materials.secondaryFabric, rig));

    // Cargo pockets weighted to UpperLeg
    if (config.bottomStyle === 'cargo_pants') {
      const pocketX = lx + side * (0.068 * limbScale + legPad + 0.01);
      const pocketGeo = createLoftedSkinnedGeometry(
        [
          { x: pocketX, y: kneeY + 0.13, z: 0.008, rx: 0.018, rz: 0.042, weights: [[bUl, 1]] },
          { x: pocketX, y: kneeY + 0.25, z: 0.008, rx: 0.018, rz: 0.042, weights: [[bUl, 1]] },
        ],
        { radialSegments: 10, capBottom: true, capTop: true },
      );
      root.add(bindMeshToSkeleton(pocketGeo, materials.primaryFabric, rig));
    }

    // Armored thigh/knee greave plates weighted cleanly to UpperLeg / LowerLeg
    if (config.bottomStyle === 'armored_greaves') {
      const kneePlateGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: kneeY - 0.045, z: 0.018, rx: 0.056 * limbScale, rz: 0.052 * limbScale, frontGapHalfAngle: Math.PI * 0.45, weights: [[bUl, 0.45], [bLl, 0.55]] },
          { x: lx, y: kneeY + 0.05, z: 0.02, rx: 0.058 * limbScale, rz: 0.054 * limbScale, frontGapHalfAngle: Math.PI * 0.45, weights: [[bUl, 0.55], [bLl, 0.45]] },
        ],
        { radialSegments: 12, hemThickness: 0.006, hemDepth: 0.006 },
      );
      root.add(bindMeshToSkeleton(kneePlateGeo, materials.metalAccent, rig));
    }
  });
}

function buildOuterwearGarment(
  root: THREE.Group,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): void {
  if (config.outerwearStyle === 'none') return;

  const bIdx = rig.boneIndex;
  const sw = config.shoulderWidth;
  const ww = config.waistWidth;
  const hw = config.hipWidth;
  const slope = config.shoulderSlope;
  const cuffK = config.cuffTightness;
  const flareK = config.skirtFlare;
  const lenK = config.skirtLength;
  const limbScale =
    config.bodyBuild === 'armored' ? 1.08 : config.bodyBuild === 'agile' ? 0.94 : 1.0;

  if (config.outerwearStyle === 'shoulder_cape') {
    // Sculpted layered cape hanging behind back on CapeRoot -> CapeMid bones
    const bCap1 = bIdx.CapeRoot;
    const bCap2 = bIdx.CapeMid;
    const capeGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.38 + slope, z: -0.095, rx: 0.16 * sw, rz: 0.035, weights: [[bIdx.Chest, 0.8], [bCap1, 0.2]] },
        { x: 0, y: 1.08, z: -0.135, rx: 0.22 * sw * flareK, rz: 0.04, weights: [[bCap1, 0.85], [bCap2, 0.15]] },
        { x: 0, y: 0.72, z: -0.165, rx: 0.29 * sw * flareK, rz: 0.042, pleatAmp: 0.012, pleatCount: 8, weights: [[bCap1, 0.3], [bCap2, 0.7]] },
        { x: 0, y: Math.max(0.24, 0.94 - 0.5 * lenK), z: -0.185, rx: 0.34 * sw * flareK, rz: 0.045, pleatAmp: 0.016, pleatCount: 8, weights: [[bCap2, 1]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: true },
    );
    root.add(bindMeshToSkeleton(capeGeo, materials.outerwearFabric, rig));
    return;
  }

  // Jacket / Tactical Coat / Long Coat / Shogun Haori
  const cPad = 0.025; // clean clearance over top garment (+0.011m)
  const isCropped = config.outerwearStyle === 'cropped_jacket';
  const isLong = config.outerwearStyle === 'long_coat';
  const radSegs = 28;
  const openAngle = config.outerwearStyle === 'shogun_haori' ? 0.48 : 0.38;

  const tailDropY = isLong
    ? Math.max(0.2, 0.93 - 0.47 * lenK)
    : Math.max(0.35, 0.93 - 0.29 * lenK);

  const coatRings: LoftRing[] = [
    ...(isLong || config.outerwearStyle === 'tactical_coat' || config.outerwearStyle === 'shogun_haori'
      ? [
          {
            x: 0,
            y: tailDropY,
            z: -0.01,
            rx: (isLong ? 0.28 : 0.23) * hw * flareK,
            rz: (isLong ? 0.235 : 0.195) * flareK,
            frontGapHalfAngle: openAngle + 0.18,
            pleatAmp: 0.008,
            pleatCount: 12,
            weights: [[bIdx.Hips, 1]] as BoneWeightPair[],
          },
        ]
      : []),
    { x: 0, y: isCropped ? 0.94 : 0.87, z: -0.005, rx: 0.158 * hw + cPad, rz: 0.112 + cPad, frontGapHalfAngle: openAngle, weights: [[bIdx.Hips, 0.85], [bIdx.Spine, 0.15]] },
    { x: 0, y: 1.02, z: 0, rx: 0.132 * ww + cPad, rz: 0.095 + cPad, frontGapHalfAngle: openAngle * 0.9, weights: [[bIdx.Hips, 0.2], [bIdx.Spine, 0.8]] },
    { x: 0, y: 1.15, z: 0, rx: 0.145 * sw + cPad, rz: 0.105 + cPad, frontBulge: 0.016, frontGapHalfAngle: openAngle * 0.82, weights: [[bIdx.Spine, 0.4], [bIdx.Chest, 0.6]] },
    { x: 0, y: 1.32 + slope, z: 0, rx: 0.168 * sw + cPad, rz: 0.112 + cPad, frontBulge: 0.02, frontGapHalfAngle: openAngle * 0.72, weights: [[bIdx.Chest, 1]] },
    { x: 0, y: 1.4 + slope * 0.5, z: 0, rx: 0.112, rz: 0.092, frontGapHalfAngle: openAngle * 0.85, weights: [[bIdx.Chest, 0.6], [bIdx.Neck, 0.4]] },
  ];

  const coatGeo = createLoftedSkinnedGeometry(coatRings, {
    radialSegments: radSegs,
    hemThickness: 0.009,
    hemDepth: 0.012,
  });

  if (!isCropped) {
    applyDirectionalSkirtWeights(coatGeo, rig, coatRings.length + 2, radSegs, 0, openAngle + 0.18);
  }
  root.add(bindMeshToSkeleton(coatGeo, materials.outerwearFabric, rig));

  // Outer jacket/coat sleeves (+0.019m clearance over arm/top sleeves)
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

    const wide = (config.outerwearStyle === 'shogun_haori' ? 1.42 : 1.08) * cuffK;
    const jPad = 0.02;

    const sleeveGeo = createLoftedSkinnedGeometry(
      [
        { x: armX, y: wrY + 0.05, z: 0, rx: 0.036 * wide * limbScale + jPad, rz: 0.038 * wide * limbScale + jPad, weights: [[bLa, 1]] },
        { x: armX, y: elY + 0.015, z: 0, rx: 0.044 * wide * limbScale + jPad, rz: 0.044 * wide * limbScale + jPad, weights: [[bUa, 0.48], [bLa, 0.52]] },
        { x: armX, y: uaY, z: 0, rx: 0.055 * limbScale + jPad, rz: 0.054 * limbScale + jPad, weights: [[bSh, 0.35], [bUa, 0.65]] },
        { x: (shX + armX) * 0.5, y: armTopY, z: 0, rx: 0.052 * limbScale + jPad, rz: 0.056 * limbScale + jPad, weights: [[bIdx.Chest, 0.3], [bSh, 0.7]] },
      ],
      { radialSegments: 16, hemThickness: 0.008, hemDepth: 0.01 },
    );
    root.add(bindMeshToSkeleton(sleeveGeo, materials.outerwearFabric, rig));
  });
}

function buildFootwearGarment(
  root: THREE.Group,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): void {
  const bIdx = rig.boneIndex;
  const limbScale =
    config.bodyBuild === 'armored' ? 1.08 : config.bodyBuild === 'agile' ? 0.94 : 1.0;

  const isTall = config.footwearStyle === 'tall_boots' || config.footwearStyle === 'armored_boots';
  const shaftTopOffset =
    config.footwearStyle === 'tech_sneakers' ? 0.09 : isTall ? 0.33 : 0.19;

  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * rig.hipJointX;
    const kneeY = 0.85 - 0.415;
    const ankleY = kneeY - 0.385; // 0.050

    const bLl = bIdx[`${pfx}LowerLeg`];
    const bFt = bIdx[`${pfx}Foot`];
    const bTo = bIdx[`${pfx}Toe`];

    // 1. Sculpted boot/sneaker upper shaft rising smoothly along LowerLeg -> Ankle
    const shaftGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: 0.022, z: 0.022, rx: 0.05 * limbScale, rz: 0.072, weights: [[bFt, 0.8], [bTo, 0.2]] },
        { x: lx, y: ankleY, z: 0.006, rx: 0.045 * limbScale + 0.016, rz: 0.052 + 0.016, weights: [[bLl, 0.35], [bFt, 0.65]] },
        { x: lx, y: ankleY + shaftTopOffset * 0.5, z: 0, rx: 0.048 * limbScale + 0.018, rz: 0.052 + 0.018, weights: [[bLl, 0.9], [bFt, 0.1]] },
        { x: lx, y: ankleY + shaftTopOffset, z: 0, rx: 0.054 * limbScale + 0.02, rz: 0.058 + 0.02, weights: [[bLl, 1]] },
      ],
      { radialSegments: 16, capBottom: true, hemThickness: 0.008, hemDepth: 0.01 },
    );
    root.add(bindMeshToSkeleton(shaftGeo, materials.footwear, rig));

    // 2. Ergonomic sculpted toe box & rubber/armored sole planted squarely on y = 0.0
    const shoeBaseGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: 0.002, z: -0.028, rx: 0.053, rz: 0.036, weights: [[bFt, 1]] },
        { x: lx, y: 0.002, z: 0.035, rx: 0.055, rz: 0.044, weights: [[bFt, 0.7], [bTo, 0.3]] },
        { x: lx, y: 0.002, z: 0.105, rx: 0.051, rz: 0.038, weights: [[bTo, 1]] },
        { x: lx, y: 0.004, z: 0.15, rx: 0.036, rz: 0.022, weights: [[bTo, 1]] },
      ],
      { radialSegments: 14, capBottom: true, capTop: true },
    );
    // Flatten sole base to y >= 0 and round top vamp cleanly
    const pos = shoeBaseGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const heightBoost = z < 0.02 ? 0.052 : z < 0.09 ? 0.045 : 0.032;
      pos.setY(i, y >= 0.002 ? (y > 0.003 ? heightBoost : 0.024) : 0);
    }
    // Wait: let's sculpt explicit outsole + upper vamp loft along Y so sole stays flat at y=0!
    shoeBaseGeo.dispose();

    const soleGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: 0.0, z: 0.048, rx: 0.056, rz: 0.108, weights: [[bFt, 0.6], [bTo, 0.4]] },
        { x: lx, y: 0.022, z: 0.048, rx: 0.058, rz: 0.112, weights: [[bFt, 0.6], [bTo, 0.4]] },
        { x: lx, y: 0.052, z: 0.042, rx: 0.05, rz: 0.095, weights: [[bFt, 0.75], [bTo, 0.25]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: true },
    );
    root.add(bindMeshToSkeleton(soleGeo, materials.darkGrip, rig));

    // Metallic ankle strap / armor cuff accent
    if (config.footwearStyle !== 'tech_sneakers') {
      const strapGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: ankleY + 0.03, z: 0.005, rx: 0.048 * limbScale + 0.02, rz: 0.054 + 0.02, weights: [[bLl, 0.5], [bFt, 0.5]] },
          { x: lx, y: ankleY + 0.065, z: 0.005, rx: 0.049 * limbScale + 0.02, rz: 0.055 + 0.02, weights: [[bLl, 0.7], [bFt, 0.3]] },
        ],
        { radialSegments: 16, hemThickness: 0.004, hemDepth: 0.005 },
      );
      root.add(bindMeshToSkeleton(strapGeo, materials.metalAccent, rig));
    } else {
      const sneakerTrimGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: 0.012, z: 0.05, rx: 0.06, rz: 0.114, weights: [[bFt, 0.6], [bTo, 0.4]] },
          { x: lx, y: 0.026, z: 0.05, rx: 0.059, rz: 0.112, weights: [[bFt, 0.6], [bTo, 0.4]] },
        ],
        { radialSegments: 16 },
      );
      root.add(bindMeshToSkeleton(sneakerTrimGeo, materials.metalAccent, rig));
    }
  });
}

function buildWaistAndShoulderGear(
  root: THREE.Group,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): { capeOrScarf?: THREE.Object3D; auraRing?: THREE.Object3D } {
  const bIdx = rig.boneIndex;
  const hw = config.hipWidth;
  const ww = config.waistWidth;
  const sw = config.shoulderWidth;
  let capeOrScarf: THREE.Object3D | undefined;
  let auraRing: THREE.Object3D | undefined;

  // 1. Waist Accessory (Skinned to Hips + Spine + Skirt flare)
  if (config.waistAccessory !== 'none') {
    const bPad = 0.028;
    const beltGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 0.91, z: 0, rx: 0.146 * hw + bPad, rz: 0.104 + bPad, weights: [[bIdx.Hips, 0.85], [bIdx.Spine, 0.15]] },
        { x: 0, y: 0.968, z: 0, rx: 0.136 * ww + bPad, rz: 0.095 + bPad, weights: [[bIdx.Hips, 0.65], [bIdx.Spine, 0.35]] },
      ],
      { radialSegments: 22, hemThickness: 0.008, hemDepth: 0.008 },
    );
    root.add(
      bindMeshToSkeleton(
        beltGeo,
        config.waistAccessory === 'ornate_obi' ? materials.primaryFabric : materials.metalAccent,
        rig,
      ),
    );

    if (config.waistAccessory === 'belt_pouches') {
      [-1, 1].forEach((side) => {
        const pouchGeo = createLoftedSkinnedGeometry(
          [
            { x: side * (0.165 * hw + 0.02), y: 0.84, z: 0.02, rx: 0.028, rz: 0.044, weights: [[bIdx.Hips, 1]] },
            { x: side * (0.165 * hw + 0.02), y: 0.93, z: 0.02, rx: 0.028, rz: 0.044, weights: [[bIdx.Hips, 1]] },
          ],
          { radialSegments: 10, capBottom: true, capTop: true },
        );
        root.add(bindMeshToSkeleton(pouchGeo, materials.darkGrip, rig));
      });
    } else if (config.waistAccessory === 'knight_tassets') {
      const tassetGeo = createLoftedSkinnedGeometry(
        [
          { x: 0, y: 0.72, z: 0, rx: 0.21 * hw, rz: 0.15, frontGapHalfAngle: 0.65, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.92, z: 0, rx: 0.158 * hw + 0.026, rz: 0.115 + 0.026, frontGapHalfAngle: 0.65, weights: [[bIdx.Hips, 1]] },
        ],
        { radialSegments: 20, hemThickness: 0.008, hemDepth: 0.01 },
      );
      applyDirectionalSkirtWeights(tassetGeo, rig, 4, 20, 0, 0.65);
      root.add(bindMeshToSkeleton(tassetGeo, materials.metalAccent, rig));
    }
  }

  // 2. Back / Shoulder Accessory (Scarf, Cloak, Pauldrons, Energy Wings, Floating Orbs)
  if (config.accessory === 'dark_scarf' || config.accessory === 'hunter_cloak') {
    const collarGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.37, z: 0, rx: 0.132, rz: 0.112, weights: [[bIdx.Chest, 0.6], [bIdx.Neck, 0.4]] },
        { x: 0, y: 1.445, z: 0, rx: 0.115, rz: 0.105, weights: [[bIdx.Chest, 0.3], [bIdx.Neck, 0.7]] },
      ],
      { radialSegments: 20, hemThickness: 0.014, hemDepth: 0.014 },
    );
    root.add(bindMeshToSkeleton(collarGeo, materials.secondaryFabric, rig));

    const scarfPivot = new THREE.Group();
    scarfPivot.position.set(0, 0, 0);
    rig.capeRoot.add(scarfPivot);
    const scarfLen = config.accessory === 'hunter_cloak' ? 0.8 : 0.58;
    const scarfW = config.accessory === 'hunter_cloak' ? 0.38 : 0.17;
    const scarfMesh = new THREE.Mesh(
      new THREE.BoxGeometry(scarfW, scarfLen, 0.02),
      materials.secondaryFabric,
    );
    scarfMesh.position.set(0, -scarfLen * 0.46, -0.028);
    scarfMesh.rotation.x = 0.12;
    scarfMesh.castShadow = true;
    scarfPivot.add(scarfMesh);
    capeOrScarf = scarfPivot;
  } else if (config.accessory === 'pauldrons') {
    ([1, -1] as const).forEach((side) => {
      const pShoulder = side === 1 ? rig.leftShoulder : rig.rightShoulder;
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        materials.metalAccent,
      );
      pauldron.position.set(side * (0.095 * sw), 0.02, 0);
      pauldron.rotation.z = -side * 0.32;
      pauldron.castShadow = true;
      pShoulder.add(pauldron);
    });
  } else if (config.accessory === 'energy_wings') {
    const wingsPivot = new THREE.Group();
    rig.capeRoot.add(wingsPivot);
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.2, 0.014),
        materials.emissiveGlow,
      );
      wing.position.set(side * 0.31, 0.05, -0.06);
      wing.rotation.z = side * 0.42;
      wing.rotation.y = -side * 0.28;
      wingsPivot.add(wing);

      const lowerWing = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.12, 0.014),
        materials.metalAccent,
      );
      lowerWing.position.set(side * 0.24, -0.14, -0.05);
      lowerWing.rotation.z = side * 0.18;
      lowerWing.rotation.y = -side * 0.28;
      wingsPivot.add(lowerWing);
    });
    capeOrScarf = wingsPivot;
  } else if (config.accessory === 'floating_orbs') {
    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 0.12, -0.16);
    rig.chest.add(orbGroup);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), materials.emissiveGlow);
      orb.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.2, -0.05);
      orbGroup.add(orb);
    }
    auraRing = orbGroup;
  }

  return { capeOrScarf, auraRing };
}

function buildHeadAccessories(
  headHolder: THREE.Group,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): void {
  // Eyewear (Glasses / Tactical Shades / Cyber Visor)
  if (config.eyewear === 'round_glasses' || config.eyewear === 'tactical_glasses') {
    const glasses = new THREE.Group();
    glasses.position.set(0, 0.145, 0.162);

    const bridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.028, 6),
      materials.metalAccent,
    );
    bridge.rotation.z = Math.PI / 2;
    glasses.add(bridge);

    [-1, 1].forEach((side) => {
      const frame =
        config.eyewear === 'round_glasses'
          ? new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0038, 8, 20), materials.metalAccent)
          : new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.032, 0.006), materials.darkGrip);
      frame.position.set(side * 0.048, 0, 0.004);
      glasses.add(frame);

      const lens =
        config.eyewear === 'round_glasses'
          ? new THREE.Mesh(new THREE.CircleGeometry(0.03, 18), materials.glassLens)
          : new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.024), materials.emissiveGlow);
      lens.position.set(side * 0.048, 0, 0.006);
      glasses.add(lens);

      const temple = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, 0.005, 0.14),
        materials.metalAccent,
      );
      temple.position.set(side * 0.084, 0.002, -0.065);
      glasses.add(temple);
    });

    headHolder.add(glasses);
  } else if (config.eyewear === 'visor_mask') {
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.184, 0.062, 18, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      materials.emissiveGlow,
    );
    visor.position.set(0, 0.155, 0.01);
    headHolder.add(visor);
  }

  // Headwear (Beret, Cap, Crown, Oni Horns, Halo)
  if (config.headwear === 'beret_hat') {
    const beret = new THREE.Group();
    beret.position.set(0.02, 0.3, -0.01);
    beret.rotation.z = -0.18;

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.178, 0.035, 22),
      materials.darkGrip,
    );
    beret.add(rim);

    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 20, 12),
      materials.outerwearFabric,
    );
    crown.scale.set(1.06, 0.42, 1.06);
    crown.position.y = 0.042;
    crown.castShadow = true;
    beret.add(crown);

    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), materials.metalAccent);
    badge.position.set(-0.08, 0.018, 0.165);
    beret.add(badge);

    headHolder.add(beret);
  } else if (config.headwear === 'hunter_cap') {
    const cap = new THREE.Group();
    cap.position.set(0, 0.275, -0.005);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.182, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      materials.primaryFabric,
    );
    dome.castShadow = true;
    cap.add(dome);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.21, 0.014, 16, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
      materials.darkGrip,
    );
    visor.position.set(0, 0.01, 0.065);
    visor.rotation.x = 0.18;
    cap.add(visor);

    headHolder.add(cap);
  } else if (config.headwear === 'halo_crown') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.011, 8, 30),
      materials.emissiveGlow,
    );
    halo.position.set(0, 0.38, -0.045);
    halo.rotation.x = Math.PI * 0.38;
    headHolder.add(halo);
  } else if (config.headwear === 'oni_horns') {
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.028, 0.15, 10),
        materials.metalAccent,
      );
      horn.position.set(side * 0.085, 0.3, 0.09);
      horn.rotation.set(0.32, 0, -side * 0.38);
      horn.castShadow = true;
      headHolder.add(horn);
    });
  } else if (config.headwear === 'royal_tiara') {
    const tiara = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.165, 0.048, 12, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      materials.metalAccent,
    );
    tiara.position.set(0, 0.325, 0.025);
    headHolder.add(tiara);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), materials.emissiveGlow);
    gem.position.set(0, 0.355, 0.175);
    headHolder.add(gem);
  }
}

function buildWeaponsOnHands(
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): THREE.Object3D | undefined {
  let auraRing: THREE.Object3D | undefined;

  if (config.weaponStyle === 'dual_daggers') {
    [rig.leftHand, rig.rightHand].forEach((handBone) => {
      const dagger = new THREE.Group();
      dagger.position.set(0, -0.055, 0.025);
      dagger.rotation.x = Math.PI * 0.44;

      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), materials.darkGrip);
      dagger.add(hilt);

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.026), materials.metalAccent);
      guard.position.y = 0.065;
      dagger.add(guard);

      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.33, 4), materials.emissiveGlow);
      blade.position.y = 0.23;
      dagger.add(blade);

      handBone.add(dagger);
    });
  } else if (config.weaponStyle === 'aura_staff') {
    const staff = new THREE.Group();
    staff.position.set(0, -0.055, 0.025);
    staff.rotation.x = Math.PI * 0.46;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 1.45, 10), materials.metalAccent);
    pole.position.y = 0.22;
    pole.castShadow = true;
    staff.add(pole);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), materials.emissiveGlow);
    crystal.position.y = 1.02;
    staff.add(crystal);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.011, 8, 24), materials.metalAccent);
    ring.position.y = 1.02;
    staff.add(ring);
    auraRing = ring;

    rig.rightHand.add(staff);
  } else if (config.weaponStyle === 'golden_spear') {
    const spear = new THREE.Group();
    spear.position.set(0, -0.055, 0.022);
    spear.rotation.x = Math.PI * 0.46;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.75, 10), materials.darkGrip);
    shaft.position.y = 0.25;
    shaft.castShadow = true;
    spear.add(shaft);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.022, 0.1, 8), materials.metalAccent);
    collar.position.y = 1.12;
    spear.add(collar);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.34, 4), materials.emissiveGlow);
    tip.position.y = 1.32;
    spear.add(tip);

    rig.rightHand.add(spear);
  } else if (config.weaponStyle === 'rune_bow') {
    const bow = new THREE.Group();
    bow.position.set(0, -0.055, 0.035);
    bow.rotation.x = Math.PI * 0.15;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.45, -0.1),
      new THREE.Vector3(0, -0.22, 0.08),
      new THREE.Vector3(0, 0, 0.13),
      new THREE.Vector3(0, 0.22, 0.08),
      new THREE.Vector3(0, 0.45, -0.1),
    ]);
    const bowFrame = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.016, 8, false), materials.metalAccent);
    bowFrame.castShadow = true;
    bow.add(bowFrame);

    const bowString = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.9, 6),
      materials.emissiveGlow,
    );
    bowString.position.z = -0.1;
    bow.add(bowString);

    rig.leftHand.add(bow);
  } else if (config.weaponStyle === 'katana_blade') {
    const katana = new THREE.Group();
    katana.position.set(0, -0.055, 0.025);
    katana.rotation.x = Math.PI * 0.44;

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.23, 8), materials.darkGrip);
    hilt.position.y = -0.02;
    katana.add(hilt);

    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.014, 14), materials.metalAccent);
    tsuba.position.y = 0.095;
    katana.add(tsuba);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.95, 0.032), materials.emissiveGlow);
    blade.position.y = 0.58;
    blade.castShadow = true;
    katana.add(blade);

    rig.rightHand.add(katana);
  } else if (config.weaponStyle === 'twin_chakrams') {
    [rig.leftHand, rig.rightHand].forEach((handBone) => {
      const chakram = new THREE.Group();
      chakram.position.set(0, -0.055, 0.035);
      chakram.rotation.y = Math.PI / 2;

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.015, 8, 24), materials.metalAccent);
      chakram.add(rim);

      const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.008, 8, 24), materials.emissiveGlow);
      chakram.add(innerGlow);

      handBone.add(chakram);
    });
  } else if (config.weaponStyle === 'greatsword') {
    const gs = new THREE.Group();
    gs.position.set(0, -0.055, 0.028);
    gs.rotation.x = Math.PI * 0.44;

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.28, 10), materials.darkGrip);
    gs.add(grip);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.038, 0.052), materials.metalAccent);
    cross.position.y = 0.15;
    gs.add(cross);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.092, 1.15, 0.022), materials.metalAccent);
    blade.position.y = 0.75;
    blade.castShadow = true;
    gs.add(blade);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.96, 0.03), materials.emissiveGlow);
    core.position.y = 0.71;
    gs.add(core);

    rig.rightHand.add(gs);
  }

  return auraRing;
}

export function buildModularOutfitAndGear(
  root: THREE.Group,
  rig: HumanoidSkeletonRig,
  headHolder: THREE.Group,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): { capeOrScarf?: THREE.Object3D; auraRing?: THREE.Object3D } {
  buildTopGarment(root, rig, config, materials);
  buildBottomGarment(root, rig, config, materials);
  buildOuterwearGarment(root, rig, config, materials);
  buildFootwearGarment(root, rig, config, materials);
  buildHeadAccessories(headHolder, config, materials);

  const gearRefs = buildWaistAndShoulderGear(root, rig, config, materials);
  const weaponAura = buildWeaponsOnHands(rig, config, materials);

  return {
    capeOrScarf: gearRefs.capeOrScarf,
    auraRing: weaponAura ?? gearRefs.auraRing,
  };
}
