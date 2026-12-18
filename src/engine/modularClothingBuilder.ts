import * as THREE from 'three';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import {
  createLoftedSkinnedGeometry,
  type BoneWeightPair,
  type LoftRing,
} from './animeMeshSculptor';
import type { CharacterMaterialSet } from './proceduralTextures';
import {
  bindMeshToSkeleton,
  SKELETON_ANCHORS,
  type HumanoidSkeletonRig,
} from './skeletonBuilder';

/**
 * Assigns directional flare weights around skirt / coat hems so leg swings
 * in Run / Jump / Sit / Crouch push cloth cleanly outward without clipping.
 * When `bottomUp` is true (e.g. coats built from hem to collar), only rows
 * `0..hemRowsEnd` receive flare weights so waist/chest/collar stay locked to Spine/Chest/Neck.
 */
function applyDirectionalSkirtWeights(
  geometry: THREE.BufferGeometry,
  rig: HumanoidSkeletonRig,
  rowCount: number,
  radialSegments: number,
  hemRowsStart: number,
  frontGapHalfAngle = 0,
  bottomUp = false,
  hemRowsEnd?: number,
): void {
  const bIdx = rig.boneIndex;
  const skinIdxAttr = geometry.attributes.skinIndex as THREE.BufferAttribute;
  const skinWtAttr = geometry.attributes.skinWeight as THREE.BufferAttribute;
  const vertsPerRing = radialSegments + 1;
  const endRow = hemRowsEnd ?? rowCount - 1;

  for (let r = hemRowsStart; r <= endRow && r < rowCount; r++) {
    const t = bottomUp
      ? 1 - (r - hemRowsStart) / Math.max(1, endRow - hemRowsStart + 0.6)
      : (r - hemRowsStart) / Math.max(1, endRow - hemRowsStart);
    const flareBlend = THREE.MathUtils.clamp(t * 0.92, 0, 0.92);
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
    config.bodyBuild === 'armored' ? 1.06 : config.bodyBuild === 'agile' ? 0.92 : 0.98;

  // Radial clearance +0.011m over 7.4-head sculpted torso (y = 0.835..1.445)
  const pad = 0.01;
  const isTucked =
    config.topStyle === 'shirt' ||
    config.topStyle === 'cyber_inner' ||
    config.topStyle === 'mage_bodice';
  const hemDrop = isTucked ? 0.945 : config.topStyle === 'tunic' ? 0.94 : 0.915;

  const topRings: LoftRing[] = [
    {
      x: 0,
      y: hemDrop,
      z: 0,
      rx: (isTucked ? 0.114 * ww : 0.126 * hw) + (isTucked ? 0.007 : 0.01),
      rz: (isTucked ? 0.076 : 0.082) + (isTucked ? 0.007 : 0.01),
      frontBulge: 0.004,
      weights: [[bIdx.Hips, 0.78], [bIdx.Spine, 0.22]],
    },
    { x: 0, y: 0.995, z: 0, rx: 0.116 * hw + (isTucked ? 0.008 : pad), rz: 0.078 + (isTucked ? 0.008 : pad), frontBulge: 0.005, weights: [[bIdx.Hips, 0.65], [bIdx.Spine, 0.35]] },
    { x: 0, y: 1.08, z: 0, rx: 0.104 * ww + pad, rz: 0.076 + pad, weights: [[bIdx.Hips, 0.22], [bIdx.Spine, 0.78]] },
    { x: 0, y: 1.19, z: 0, rx: 0.121 * sw + pad, rz: 0.085 + pad, frontBulge: 0.014, weights: [[bIdx.Spine, 0.42], [bIdx.Chest, 0.58]] },
    { x: 0, y: 1.32, z: 0, rx: 0.137 * sw + pad, rz: 0.091 + pad, frontBulge: 0.021, weights: [[bIdx.Chest, 1]] },
    { x: 0, y: 1.398 + slope * 0.7, z: 0, rx: 0.112 * sw + pad, rz: 0.076 + pad, frontBulge: 0.008, weights: [[bIdx.Chest, 0.86], [bIdx.Neck, 0.14]] },
    { x: 0, y: 1.445 + slope * 0.3, z: 0, rx: 0.068, rz: 0.06, weights: [[bIdx.Chest, 0.35], [bIdx.Neck, 0.65]] },
  ];

  const topMat =
    config.topStyle === 'combat_vest' ? materials.secondaryFabric : materials.primaryFabric;
  const topGeo = createLoftedSkinnedGeometry(topRings, { radialSegments: 24 });
  root.add(bindMeshToSkeleton(topGeo, topMat, rig));

  // Tailored Collar / Lapel
  if (config.topStyle !== 'mage_bodice') {
    const collarGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.44 + slope * 0.3, z: 0, rx: 0.07, rz: 0.062, weights: [[bIdx.Chest, 0.35], [bIdx.Neck, 0.65]] },
        {
          x: 0,
          y: 1.488 + slope * 0.2,
          z: 0,
          rx: 0.058,
          rz: 0.055,
          frontGapHalfAngle: config.topStyle === 'cyber_inner' ? 0 : 0.26,
          weights: [[bIdx.Neck, 1]],
        },
      ],
      { radialSegments: 20 },
    );
    root.add(bindMeshToSkeleton(collarGeo, materials.secondaryFabric, rig));
  }

  // Tailored Sleeves synced cleanly to sloped SKELETON_ANCHORS
  const hasLongSleeves =
    config.topStyle === 'shirt' ||
    config.topStyle === 'tunic' ||
    config.topStyle === 'kimono_top' ||
    config.topStyle === 'cyber_inner' ||
    config.topStyle === 'combat_vest';
  const hasShortSleeves = config.topStyle === 'mage_bodice' && config.bottomStyle !== 'royal_dress';

  if (hasLongSleeves || hasShortSleeves) {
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

      const sleeveEndY = hasShortSleeves ? uaY - 0.115 : wrY + 0.038;
      const sleeveEndFlared = (config.topStyle === 'kimono_top' ? 1.42 : 1.06) * cuffK;
      const sPad = 0.011;

      const sleeveRings: LoftRing[] = hasShortSleeves
        ? [
            { x: armX, y: sleeveEndY, z: 0, rx: 0.037 * limbScale * cuffK + sPad, rz: 0.037 * limbScale * cuffK + sPad, weights: [[bUa, 1]] },
            { x: armX, y: uaY - 0.032, z: 0, rx: 0.039 * limbScale + sPad, rz: 0.041 * limbScale + sPad, weights: [[bSh, 0.22], [bUa, 0.78]] },
            { x: THREE.MathUtils.lerp(shX, armX, 0.96), y: uaY - 0.002, z: 0, rx: 0.042 * limbScale + sPad, rz: 0.044 * limbScale + sPad, weights: [[bIdx.Chest, 0.12], [bSh, 0.44], [bUa, 0.44]] },
            { x: THREE.MathUtils.lerp(shX, armX, 0.78), y: uaY + 0.022, z: 0, rx: 0.041 * limbScale + sPad, rz: 0.045 * limbScale + sPad, weights: [[bIdx.Chest, 0.35], [bSh, 0.42], [bUa, 0.23]] },
            { x: THREE.MathUtils.lerp(shX, armX, 0.48), y: armTopY - 0.01, z: 0, rx: 0.038 * limbScale + sPad, rz: 0.043 * limbScale + sPad, weights: [[bIdx.Chest, 0.72], [bSh, 0.28]] },
            { x: shX * 0.52, y: armTopY - 0.008, z: 0, rx: 0.029 * limbScale + sPad, rz: 0.037 * limbScale + sPad, weights: [[bIdx.Chest, 1]] },
          ]
        : [
            { x: armX, y: sleeveEndY, z: 0, rx: 0.026 * sleeveEndFlared * limbScale + sPad, rz: 0.028 * sleeveEndFlared * limbScale + sPad, weights: [[bLa, 1]] },
            { x: armX, y: elY + 0.015, z: 0, rx: 0.032 * limbScale + sPad, rz: 0.033 * limbScale + sPad, weights: [[bUa, 0.48], [bLa, 0.52]] },
            { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: 0.037 * limbScale + sPad, rz: 0.038 * limbScale + sPad, weights: [[bUa, 1]] },
            { x: armX, y: uaY - 0.032, z: 0, rx: 0.039 * limbScale + sPad, rz: 0.041 * limbScale + sPad, weights: [[bSh, 0.22], [bUa, 0.78]] },
            { x: THREE.MathUtils.lerp(shX, armX, 0.96), y: uaY - 0.002, z: 0, rx: 0.042 * limbScale + sPad, rz: 0.044 * limbScale + sPad, weights: [[bIdx.Chest, 0.12], [bSh, 0.44], [bUa, 0.44]] },
            { x: THREE.MathUtils.lerp(shX, armX, 0.78), y: uaY + 0.022, z: 0, rx: 0.041 * limbScale + sPad, rz: 0.045 * limbScale + sPad, weights: [[bIdx.Chest, 0.35], [bSh, 0.42], [bUa, 0.23]] },
            { x: THREE.MathUtils.lerp(shX, armX, 0.48), y: armTopY - 0.01, z: 0, rx: 0.038 * limbScale + sPad, rz: 0.043 * limbScale + sPad, weights: [[bIdx.Chest, 0.72], [bSh, 0.28]] },
            { x: shX * 0.52, y: armTopY - 0.008, z: 0, rx: 0.029 * limbScale + sPad, rz: 0.037 * limbScale + sPad, weights: [[bIdx.Chest, 1]] },
          ];

      const sleeveMat =
        config.topStyle === 'combat_vest' ? materials.secondaryFabric : materials.primaryFabric;
      const sleeveGeo = createLoftedSkinnedGeometry(sleeveRings, { radialSegments: 20, capTop: true });
      root.add(bindMeshToSkeleton(sleeveGeo, sleeveMat, rig));

      // Tucked inner cloth joint plug (prevents gap on extreme arm swings without bulging outward)
      const sCapGeo = new THREE.SphereGeometry(0.037 * limbScale + sPad * 0.65, 14, 10);
      sCapGeo.translate(armX - side * 0.024, uaY - 0.006, 0);
      const scCount = sCapGeo.attributes.position.count;
      const scIdx = new Uint16Array(scCount * 4);
      const scWt = new Float32Array(scCount * 4);
      for (let i = 0; i < scCount; i++) {
        scIdx[i * 4] = bIdx.Chest;
        scIdx[i * 4 + 1] = bSh;
        scIdx[i * 4 + 2] = bUa;
        scWt[i * 4] = 0.25;
        scWt[i * 4 + 1] = 0.4;
        scWt[i * 4 + 2] = 0.35;
      }
      sCapGeo.setAttribute('skinIndex', new THREE.BufferAttribute(scIdx, 4));
      sCapGeo.setAttribute('skinWeight', new THREE.BufferAttribute(scWt, 4));
      root.add(bindMeshToSkeleton(sCapGeo, sleeveMat, rig));

      // Only draw top cuffs when NOT covered by long outerwear jacket/coat sleeves (prevents floating rings!)
      const coveredByOuterwear =
        config.outerwearStyle === 'cropped_jacket' ||
        config.outerwearStyle === 'tactical_coat' ||
        config.outerwearStyle === 'long_coat' ||
        config.outerwearStyle === 'shogun_haori';

      if (hasLongSleeves && !coveredByOuterwear) {
        const isArmored = config.topStyle === 'combat_vest';
        const cuffTop = isArmored ? sleeveEndY + 0.13 : sleeveEndY + 0.028;
        const cuffGeo = createLoftedSkinnedGeometry(
          [
            {
              x: armX,
              y: sleeveEndY - 0.002,
              z: 0,
              rx: 0.026 * sleeveEndFlared * limbScale + sPad + 0.001,
              rz: 0.028 * sleeveEndFlared * limbScale + sPad + 0.001,
              weights: [[bLa, 1]],
            },
            {
              x: armX,
              y: cuffTop,
              z: 0,
              rx: (isArmored ? 0.035 : 0.026 * sleeveEndFlared) * limbScale + sPad + 0.002,
              rz: (isArmored ? 0.037 : 0.028 * sleeveEndFlared) * limbScale + sPad + 0.002,
              weights: [[bLa, 1]],
            },
          ],
          { radialSegments: 16 },
        );
        root.add(
          bindMeshToSkeleton(
            cuffGeo,
            isArmored ? materials.primaryFabric : materials.metalAccent,
            rig,
          ),
        );
      }
    });
  }

  // Sculpted Breastplate (combat_vest) OR Royal Corset Panel + halter straps (mage_bodice)
  if (config.topStyle === 'combat_vest') {
    const cuirassGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.005, z: 0.004, rx: 0.114 * ww + 0.017, rz: 0.086 + 0.016, frontBulge: 0.012, weights: [[bIdx.Hips, 0.2], [bIdx.Spine, 0.8]] },
        { x: 0, y: 1.15, z: 0.006, rx: 0.124 * sw + 0.018, rz: 0.092 + 0.017, frontBulge: 0.018, weights: [[bIdx.Spine, 0.45], [bIdx.Chest, 0.55]] },
        { x: 0, y: 1.31, z: 0.008, rx: 0.142 * sw + 0.018, rz: 0.098 + 0.017, frontBulge: 0.024, weights: [[bIdx.Chest, 1]] },
        { x: 0, y: 1.395 + slope * 0.6, z: 0.004, rx: 0.112 * sw + 0.015, rz: 0.08 + 0.014, weights: [[bIdx.Chest, 0.9], [bIdx.Neck, 0.1]] },
      ],
      { radialSegments: 22 },
    );
    root.add(bindMeshToSkeleton(cuirassGeo, materials.primaryFabric, rig));

    // Sleek sculpted metallic pectoral trim & collar gorget (no bulky barrel hoop)
    const gorgetGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.35 + slope * 0.4, z: 0.006, rx: 0.122 * sw + 0.016, rz: 0.086 + 0.016, frontBulge: 0.018, weights: [[bIdx.Chest, 0.85], [bIdx.Neck, 0.15]] },
        { x: 0, y: 1.42 + slope * 0.4, z: 0.004, rx: 0.088 * sw + 0.012, rz: 0.072 + 0.012, frontBulge: 0.008, weights: [[bIdx.Chest, 0.55], [bIdx.Neck, 0.45]] },
      ],
      { radialSegments: 20 },
    );
    root.add(bindMeshToSkeleton(gorgetGeo, materials.metalAccent, rig));
  } else if (config.topStyle === 'mage_bodice') {
    const bodiceGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 0.985, z: 0.002, rx: 0.12 * hw + 0.015, rz: 0.082 + 0.015, frontBulge: 0.008, weights: [[bIdx.Hips, 0.6], [bIdx.Spine, 0.4]] },
        { x: 0, y: 1.09, z: 0.004, rx: 0.106 * ww + 0.015, rz: 0.078 + 0.015, frontBulge: 0.01, weights: [[bIdx.Spine, 0.75], [bIdx.Chest, 0.25]] },
        { x: 0, y: 1.23, z: 0.006, rx: 0.128 * sw + 0.015, rz: 0.088 + 0.015, frontBulge: 0.018, weights: [[bIdx.Spine, 0.2], [bIdx.Chest, 0.8]] },
        { x: 0, y: 1.33, z: 0.006, rx: 0.138 * sw + 0.015, rz: 0.092 + 0.015, frontBulge: 0.022, weights: [[bIdx.Chest, 1]] },
      ],
      { radialSegments: 22 },
    );
    root.add(bindMeshToSkeleton(bodiceGeo, materials.secondaryFabric, rig));

    // Delicate tailored gold bodice trim + graceful shoulder straps up to neck collar
    const rimGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.32, z: 0.007, rx: 0.14 * sw + 0.016, rz: 0.094 + 0.016, frontBulge: 0.023, weights: [[bIdx.Chest, 1]] },
        { x: 0, y: 1.34, z: 0.007, rx: 0.138 * sw + 0.016, rz: 0.092 + 0.016, frontBulge: 0.022, weights: [[bIdx.Chest, 1]] },
      ],
      { radialSegments: 22 },
    );
    root.add(bindMeshToSkeleton(rimGeo, materials.metalAccent, rig));

    [-1, 1].forEach((side) => {
      const strapGeo = createLoftedSkinnedGeometry(
        [
          { x: side * 0.084 * sw, y: 1.32, z: 0.068, rx: 0.013, rz: 0.008, weights: [[bIdx.Chest, 1]] },
          { x: side * 0.068 * sw, y: 1.405 + slope * 0.5, z: 0.01, rx: 0.015, rz: 0.02, weights: [[bIdx.Chest, 0.8], [bIdx.Neck, 0.2]] },
          { x: side * 0.076 * sw, y: 1.32, z: -0.064, rx: 0.013, rz: 0.008, weights: [[bIdx.Chest, 1]] },
        ],
        { radialSegments: 8 },
      );
      root.add(bindMeshToSkeleton(strapGeo, materials.secondaryFabric, rig));
    });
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
    config.bodyBuild === 'armored' ? 1.06 : config.bodyBuild === 'agile' ? 0.92 : 0.98;

  const isSkirt =
    config.bottomStyle === 'pleated_skirt' ||
    config.bottomStyle === 'scholar_skirt' ||
    config.bottomStyle === 'royal_dress';

  // Fitted Pelvis / Waist Bridge enclosing lower torso & bridging tops of legs with zero skin poke-through!
  const pelvisShortsGeo = createLoftedSkinnedGeometry(
    isSkirt
      ? [
          { x: 0, y: 0.835, z: 0, rx: 0.122 * hw + 0.013, rz: 0.082 + 0.013, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.905, z: 0, rx: 0.132 * hw + 0.014, rz: 0.088 + 0.014, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.995, z: 0, rx: 0.122 * ww + 0.014, rz: 0.084 + 0.014, weights: [[bIdx.Hips, 0.72], [bIdx.Spine, 0.28]] },
        ]
      : [
          { x: 0, y: 0.838, z: 0, rx: 0.098 * hw, rz: 0.076, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.895, z: 0, rx: 0.132 * hw + 0.015, rz: 0.088 + 0.015, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.945, z: 0, rx: 0.13 * hw + 0.015, rz: 0.088 + 0.015, weights: [[bIdx.Hips, 0.9], [bIdx.Spine, 0.1]] },
          { x: 0, y: 1.005, z: 0, rx: 0.118 * ww + 0.015, rz: 0.082 + 0.015, weights: [[bIdx.Hips, 0.68], [bIdx.Spine, 0.32]] },
        ],
    { radialSegments: 22, capBottom: true },
  );
  root.add(bindMeshToSkeleton(pelvisShortsGeo, materials.secondaryFabric, rig));

  if (isSkirt) {
    // Inner safety shorts on upper thighs
    ([1, -1] as const).forEach((side) => {
      const pfx = side === 1 ? 'Left' : 'Right';
      const lx = side * rig.hipJointX;
      const legShortGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: 0.70, z: 0, rx: 0.064 * limbScale + 0.01, rz: 0.066 + 0.01, weights: [[bIdx[`${pfx}UpperLeg`], 1]] },
          { x: lx, y: 0.87, z: 0, rx: 0.072 * hw + 0.012, rz: 0.074 + 0.012, weights: [[bIdx[`${pfx}UpperLeg`], 0.82], [bIdx.Hips, 0.18]] },
        ],
        { radialSegments: 14 },
      );
      root.add(bindMeshToSkeleton(legShortGeo, materials.secondaryFabric, rig));
    });

    const isRoyalDress = config.bottomStyle === 'royal_dress';
    const baseLen = isRoyalDress
      ? 0.56
      : config.bottomStyle === 'scholar_skirt'
        ? 0.60
        : 0.42;
    const skirtLen = baseLen * config.skirtLength;
    const flareK = config.skirtFlare;
    const pleatCount = isRoyalDress ? 14 : config.bottomStyle === 'pleated_skirt' ? 16 : 12;
    const pleatAmp = isRoyalDress ? 0.014 : config.bottomStyle === 'pleated_skirt' ? 0.012 : 0.008;
    const radSegs = 32;
    const waistY = 1.005;
    const bottomY = Math.max(0.18, waistY - skirtLen);
    const flareRx = (isRoyalDress ? 0.35 : config.bottomStyle === 'scholar_skirt' ? 0.32 : 0.27) * flareK;
    const flareRz = (isRoyalDress ? 0.32 : config.bottomStyle === 'scholar_skirt' ? 0.28 : 0.24) * flareK;

    if (isRoyalDress) {
      // Ivory inner lace/petticoat strictly tucked -0.036m inside outer skirt until extending cleanly below hem
      const pettiBottomY = Math.max(0.14, bottomY - 0.045);
      const pettiGeo = createLoftedSkinnedGeometry(
        [
          { x: 0, y: waistY - 0.01, z: 0, rx: 0.118 * hw, rz: 0.082, pleatAmp: 0, pleatCount: 20, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.89, z: 0, rx: 0.132 * hw, rz: 0.095, pleatAmp: 0, pleatCount: 20, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: bottomY + 0.02, z: 0, rx: Math.max(0.14, flareRx * 0.78), rz: Math.max(0.12, flareRz * 0.78), pleatAmp: 0, pleatCount: 20, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: pettiBottomY, z: 0, rx: flareRx * 0.9, rz: flareRz * 0.9, pleatAmp: 0.011, pleatCount: 20, weights: [[bIdx.Hips, 1]] },
        ],
        { radialSegments: radSegs },
      );
      applyDirectionalSkirtWeights(pettiGeo, rig, 4, radSegs, 1, 0);
      root.add(bindMeshToSkeleton(pettiGeo, materials.primaryFabric, rig));
    }

    // Outer pleated skirt (no inverted hemThickness fold -> DoubleSide guarantees crisp solid hem!)
    const skirtRings: LoftRing[] = [
      { x: 0, y: waistY, z: 0, rx: 0.135 * hw + 0.018, rz: 0.094 + 0.018, pleatAmp: 0, pleatCount, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: 0.905, z: 0, rx: 0.165 * hw + 0.02, rz: 0.122 + 0.02, pleatAmp: pleatAmp * 0.45, pleatCount, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: waistY - skirtLen * 0.52, z: 0, rx: THREE.MathUtils.lerp(0.17 * hw, flareRx, 0.58), rz: THREE.MathUtils.lerp(0.128, flareRz, 0.58), pleatAmp: pleatAmp * 0.82, pleatCount, weights: [[bIdx.Hips, 1]] },
      { x: 0, y: bottomY, z: 0, rx: flareRx, rz: flareRz, pleatAmp, pleatCount, weights: [[bIdx.Hips, 1]] },
    ];

    const skirtGeo = createLoftedSkinnedGeometry(skirtRings, { radialSegments: radSegs });
    applyDirectionalSkirtWeights(skirtGeo, rig, skirtRings.length, radSegs, 1, 0);
    root.add(bindMeshToSkeleton(skirtGeo, materials.secondaryFabric, rig));

    if (isRoyalDress) {
      // Flush gold embroidered border flush along skirt bottom edge
      const hemTrimGeo = createLoftedSkinnedGeometry(
        [
          { x: 0, y: bottomY + 0.026, z: 0, rx: flareRx * 0.97 + 0.002, rz: flareRz * 0.97 + 0.002, pleatAmp: pleatAmp * 0.94, pleatCount, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: bottomY - 0.002, z: 0, rx: flareRx + 0.003, rz: flareRz + 0.003, pleatAmp, pleatCount, weights: [[bIdx.Hips, 1]] },
        ],
        { radialSegments: radSegs },
      );
      applyDirectionalSkirtWeights(hemTrimGeo, rig, 2, radSegs, 0, 0);
      root.add(bindMeshToSkeleton(hemTrimGeo, materials.metalAccent, rig));
    }
    return;
  }

  // Tailored Trousers / Cargo Pants / Armored Greaves (synced to hipY = 0.895, kneeY = 0.460, ankleY = 0.050)
  const legPad = config.bottomStyle === 'cargo_pants' ? 0.015 : 0.012;
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * rig.hipJointX;
    const hipY = 0.895;
    const kneeY = hipY - 0.435; // 0.460
    const ankleY = kneeY - 0.41; // 0.050

    const bUl = bIdx[`${pfx}UpperLeg`];
    const bLl = bIdx[`${pfx}LowerLeg`];

    const pantGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: ankleY + 0.085, z: 0, rx: 0.036 * limbScale + legPad, rz: 0.039 * limbScale + legPad, weights: [[bLl, 1]] },
        { x: lx, y: kneeY - 0.145, z: -0.004, rx: 0.049 * limbScale + legPad, rz: 0.052 * limbScale + legPad, weights: [[bLl, 1]] },
        { x: lx, y: kneeY, z: 0.004, rx: 0.046 * limbScale + legPad, rz: 0.048 * limbScale + legPad, weights: [[bUl, 0.48], [bLl, 0.52]] },
        { x: lx, y: (hipY + kneeY) * 0.5, z: 0.004, rx: 0.062 * limbScale + legPad, rz: 0.065 * limbScale + legPad, weights: [[bUl, 1]] },
        { x: lx, y: hipY - 0.035, z: 0, rx: 0.072 * hw + legPad, rz: 0.074 + legPad, weights: [[bUl, 0.8], [bIdx.Hips, 0.2]] },
        { x: lx * 0.78, y: hipY + 0.068, z: 0, rx: 0.068 * hw + legPad, rz: 0.072 + legPad, weights: [[bIdx.Hips, 1]] },
      ],
      { radialSegments: 16 },
    );
    root.add(bindMeshToSkeleton(pantGeo, materials.secondaryFabric, rig));

    // Sleek flush cargo pockets on upper-mid outer thigh (matched to pants/grip tones, never white!)
    if (config.bottomStyle === 'cargo_pants') {
      const pocketX = lx + side * (0.056 * limbScale + legPad);
      const pocketGeo = createLoftedSkinnedGeometry(
        [
          { x: pocketX, y: kneeY + 0.145, z: 0.004, rx: 0.008, rz: 0.028, weights: [[bUl, 1]] },
          { x: pocketX, y: kneeY + 0.24, z: 0.004, rx: 0.008, rz: 0.028, weights: [[bUl, 1]] },
        ],
        { radialSegments: 10, capBottom: true, capTop: true },
      );
      root.add(bindMeshToSkeleton(pocketGeo, materials.secondaryFabric, rig));
    }

    // Armored knee cop & shin greave plates
    if (config.bottomStyle === 'armored_greaves') {
      const kneePlateGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: kneeY - 0.045, z: 0.012, rx: 0.05 * limbScale, rz: 0.048 * limbScale, frontGapHalfAngle: Math.PI * 0.45, weights: [[bUl, 0.42], [bLl, 0.58]] },
          { x: lx, y: kneeY + 0.048, z: 0.014, rx: 0.052 * limbScale, rz: 0.05 * limbScale, frontGapHalfAngle: Math.PI * 0.45, weights: [[bUl, 0.58], [bLl, 0.42]] },
        ],
        { radialSegments: 12 },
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
    config.bodyBuild === 'armored' ? 1.06 : config.bodyBuild === 'agile' ? 0.92 : 0.98;

  if (config.outerwearStyle === 'shoulder_cape') {
    const bCap1 = bIdx.CapeRoot;
    const bCap2 = bIdx.CapeMid;
    // Shoulder mantle collar hugging upper back
    const mantleGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.37 + slope * 0.6, z: -0.01, rx: 0.155 * sw, rz: 0.105, frontGapHalfAngle: 0.55, weights: [[bIdx.Chest, 0.9], [bCap1, 0.1]] },
        { x: 0, y: 1.44 + slope * 0.3, z: -0.008, rx: 0.115 * sw, rz: 0.09, frontGapHalfAngle: 0.45, weights: [[bIdx.Chest, 0.6], [bIdx.Neck, 0.4]] },
      ],
      { radialSegments: 20 },
    );
    root.add(bindMeshToSkeleton(mantleGeo, materials.outerwearFabric, rig));

    const capeGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.41 + slope, z: -0.09, rx: 0.14 * sw, rz: 0.025, weights: [[bIdx.Chest, 0.85], [bCap1, 0.15]] },
        { x: 0, y: 1.12, z: -0.13, rx: 0.21 * sw * flareK, rz: 0.032, weights: [[bCap1, 0.8], [bCap2, 0.2]] },
        { x: 0, y: 0.74, z: -0.16, rx: 0.28 * sw * flareK, rz: 0.035, pleatAmp: 0.01, pleatCount: 8, weights: [[bCap1, 0.3], [bCap2, 0.7]] },
        { x: 0, y: Math.max(0.24, 0.98 - 0.52 * lenK), z: -0.18, rx: 0.33 * sw * flareK, rz: 0.038, pleatAmp: 0.014, pleatCount: 8, weights: [[bCap2, 1]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: true },
    );
    root.add(bindMeshToSkeleton(capeGeo, materials.outerwearFabric, rig));
    return;
  }

  // Jacket / Tactical Coat / Long Coat / Shogun Haori (tailored, open-front, zero collar warping!)
  const cPad = 0.026;
  const isCropped = config.outerwearStyle === 'cropped_jacket';
  const isLong = config.outerwearStyle === 'long_coat';
  const radSegs = 28;
  const openAngle = config.outerwearStyle === 'shogun_haori' ? 0.46 : isCropped ? 0.34 : 0.38;

  const tailDropY = isLong
    ? Math.max(0.24, 0.98 - 0.48 * lenK)
    : Math.max(0.38, 0.98 - 0.28 * lenK);

  const hasLowerTail = !isCropped;
  const coatRings: LoftRing[] = [
    ...(hasLowerTail
      ? [
          {
            x: 0,
            y: tailDropY,
            z: -0.008,
            rx: (isLong ? 0.26 : 0.21) * hw * flareK,
            rz: (isLong ? 0.22 : 0.18) * flareK,
            frontGapHalfAngle: openAngle + 0.16,
            pleatAmp: 0.007,
            pleatCount: 12,
            weights: [[bIdx.Hips, 1]] as BoneWeightPair[],
          },
          {
            x: 0,
            y: 0.89,
            z: -0.004,
            rx: 0.15 * hw + cPad,
            rz: 0.104 + cPad,
            frontGapHalfAngle: openAngle + 0.05,
            weights: [[bIdx.Hips, 0.9], [bIdx.Spine, 0.1]] as BoneWeightPair[],
          },
        ]
      : []),
    { x: 0, y: isCropped ? 0.942 : 0.98, z: 0, rx: 0.132 * hw + cPad, rz: 0.092 + cPad, frontGapHalfAngle: openAngle, weights: [[bIdx.Hips, 0.6], [bIdx.Spine, 0.4]] },
    { x: 0, y: 1.08, z: 0, rx: 0.112 * ww + cPad, rz: 0.082 + cPad, frontGapHalfAngle: openAngle * 0.9, weights: [[bIdx.Hips, 0.2], [bIdx.Spine, 0.8]] },
    { x: 0, y: 1.19, z: 0, rx: 0.125 * sw + cPad, rz: 0.088 + cPad, frontBulge: 0.015, frontGapHalfAngle: openAngle * 0.82, weights: [[bIdx.Spine, 0.4], [bIdx.Chest, 0.6]] },
    { x: 0, y: 1.32, z: 0, rx: 0.142 * sw + cPad, rz: 0.096 + cPad, frontBulge: 0.02, frontGapHalfAngle: openAngle * 0.72, weights: [[bIdx.Chest, 1]] },
    { x: 0, y: 1.402 + slope * 0.7, z: 0, rx: 0.118 * sw + cPad * 0.7, rz: 0.082 + cPad * 0.7, frontGapHalfAngle: openAngle * 0.78, weights: [[bIdx.Chest, 0.82], [bIdx.Neck, 0.18]] },
    { x: 0, y: 1.452 + slope * 0.3, z: -0.004, rx: 0.082, rz: 0.072, frontGapHalfAngle: openAngle * 0.85, weights: [[bIdx.Chest, 0.45], [bIdx.Neck, 0.55]] },
  ];

  const coatGeo = createLoftedSkinnedGeometry(coatRings, { radialSegments: radSegs });
  if (hasLowerTail) {
    // ONLY rows 0 & 1 (below waist!) get leg-clearance skirt bone weights; upper torso/collar stays locked!
    applyDirectionalSkirtWeights(coatGeo, rig, coatRings.length, radSegs, 0, openAngle + 0.12, true, 1);
  }
  root.add(bindMeshToSkeleton(coatGeo, materials.outerwearFabric, rig));

  // Streetwear Hoodie Collar Hood (drapes comfortably around back collar)
  if (isCropped) {
    const hoodCollarGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 1.44 + slope * 0.3, z: -0.01, rx: 0.088, rz: 0.082, frontGapHalfAngle: 0.62, weights: [[bIdx.Chest, 0.45], [bIdx.Neck, 0.55]] },
        { x: 0, y: 1.498 + slope * 0.2, z: -0.038, rx: 0.102, rz: 0.088, frontGapHalfAngle: 0.92, weights: [[bIdx.Chest, 0.35], [bIdx.Neck, 0.65]] },
        { x: 0, y: 1.462 + slope * 0.2, z: -0.074, rx: 0.074, rz: 0.058, frontGapHalfAngle: 1.15, weights: [[bIdx.Chest, 0.7], [bIdx.Neck, 0.3]] },
      ],
      { radialSegments: 20 },
    );
    root.add(bindMeshToSkeleton(hoodCollarGeo, materials.outerwearFabric, rig));
  }

  // Tailored Rounded-Shoulder Outerwear Sleeves synced to sloped SKELETON_ANCHORS (zero white top poke-through!)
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

    const wide = (config.outerwearStyle === 'shogun_haori' ? 1.4 : 1.07) * cuffK;
    const jPad = 0.017;

    const sleeveGeo = createLoftedSkinnedGeometry(
      [
        { x: armX, y: wrY + 0.052, z: 0, rx: 0.029 * wide * limbScale + jPad, rz: 0.031 * wide * limbScale + jPad, weights: [[bLa, 1]] },
        { x: armX, y: elY + 0.015, z: 0, rx: 0.035 * wide * limbScale + jPad, rz: 0.036 * wide * limbScale + jPad, weights: [[bUa, 0.48], [bLa, 0.52]] },
        { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: 0.039 * limbScale + jPad, rz: 0.041 * limbScale + jPad, weights: [[bUa, 1]] },
        { x: armX, y: uaY - 0.032, z: 0, rx: 0.041 * limbScale + jPad, rz: 0.043 * limbScale + jPad, weights: [[bSh, 0.22], [bUa, 0.78]] },
        { x: THREE.MathUtils.lerp(shX, armX, 0.96), y: uaY - 0.002, z: 0, rx: 0.043 * limbScale + jPad * 0.94, rz: 0.045 * limbScale + jPad * 0.94, weights: [[bIdx.Chest, 0.12], [bSh, 0.44], [bUa, 0.44]] },
        { x: THREE.MathUtils.lerp(shX, armX, 0.78), y: uaY + 0.022, z: 0, rx: 0.042 * limbScale + jPad * 0.9, rz: 0.046 * limbScale + jPad * 0.9, weights: [[bIdx.Chest, 0.35], [bSh, 0.42], [bUa, 0.23]] },
        { x: THREE.MathUtils.lerp(shX, armX, 0.48), y: armTopY - 0.008, z: 0, rx: 0.039 * limbScale + jPad * 0.82, rz: 0.044 * limbScale + jPad * 0.82, weights: [[bIdx.Chest, 0.72], [bSh, 0.28]] },
        { x: shX * 0.5, y: armTopY - 0.004, z: 0, rx: 0.032 * limbScale + jPad * 0.65, rz: 0.04 * limbScale + jPad * 0.65, weights: [[bIdx.Chest, 1]] },
      ],
      { radialSegments: 20, capTop: true },
    );
    root.add(bindMeshToSkeleton(sleeveGeo, materials.outerwearFabric, rig));

    // Tucked inner jacket shoulder plug (zero glossy protruding sphere seam!)
    const capGeo = new THREE.SphereGeometry(0.039 * limbScale + jPad * 0.62, 14, 10);
    capGeo.translate(armX - side * 0.024, uaY - 0.006, 0);
    const cCount = capGeo.attributes.position.count;
    const cIdx = new Uint16Array(cCount * 4);
    const cWt = new Float32Array(cCount * 4);
    for (let i = 0; i < cCount; i++) {
      cIdx[i * 4] = bIdx.Chest;
      cIdx[i * 4 + 1] = bSh;
      cIdx[i * 4 + 2] = bUa;
      cWt[i * 4] = 0.25;
      cWt[i * 4 + 1] = 0.4;
      cWt[i * 4 + 2] = 0.35;
    }
    capGeo.setAttribute('skinIndex', new THREE.BufferAttribute(cIdx, 4));
    capGeo.setAttribute('skinWeight', new THREE.BufferAttribute(cWt, 4));
    root.add(bindMeshToSkeleton(capGeo, materials.outerwearFabric, rig));

    // Single flush metallic cuff trim right at outerwear sleeve hem (zero floating bracelets!)
    const cuffGeo = createLoftedSkinnedGeometry(
      [
        { x: armX, y: wrY + 0.048, z: 0, rx: 0.0295 * wide * limbScale + jPad + 0.001, rz: 0.0315 * wide * limbScale + jPad + 0.001, weights: [[bLa, 1]] },
        { x: armX, y: wrY + 0.072, z: 0, rx: 0.03 * wide * limbScale + jPad + 0.0015, rz: 0.032 * wide * limbScale + jPad + 0.0015, weights: [[bLa, 1]] },
      ],
      { radialSegments: 16 },
    );
    root.add(bindMeshToSkeleton(cuffGeo, materials.metalAccent, rig));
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
    config.bodyBuild === 'armored' ? 1.06 : config.bodyBuild === 'agile' ? 0.92 : 0.98;

  const isTall = config.footwearStyle === 'tall_boots' || config.footwearStyle === 'armored_boots';
  const shaftTopOffset =
    config.footwearStyle === 'tech_sneakers' ? 0.085 : isTall ? 0.33 : 0.185;

  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * rig.hipJointX;
    const ankleY = 0.050; // exact ankle bone Y

    const bLl = bIdx[`${pfx}LowerLeg`];
    const bFt = bIdx[`${pfx}Foot`];
    const bTo = bIdx[`${pfx}Toe`];

    // 1. Sleek Boot / Sneaker Upper Shaft
    const shaftGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: 0.022, z: 0.02, rx: 0.044 * limbScale, rz: 0.064, weights: [[bFt, 0.8], [bTo, 0.2]] },
        { x: lx, y: ankleY, z: 0.005, rx: 0.039 * limbScale + 0.015, rz: 0.044 + 0.015, weights: [[bLl, 0.38], [bFt, 0.62]] },
        { x: lx, y: ankleY + shaftTopOffset * 0.5, z: 0, rx: 0.042 * limbScale + 0.016, rz: 0.045 + 0.016, weights: [[bLl, 0.9], [bFt, 0.1]] },
        { x: lx, y: ankleY + shaftTopOffset, z: 0, rx: 0.047 * limbScale + 0.017, rz: 0.05 + 0.017, weights: [[bLl, 1]] },
      ],
      { radialSegments: 16, capBottom: true },
    );
    root.add(bindMeshToSkeleton(shaftGeo, materials.footwear, rig));

    // 2. Sculpted Contoured Outsole & Toe Box planted squarely on y = 0.0
    const soleGeo = createLoftedSkinnedGeometry(
      [
        { x: lx, y: 0.0, z: 0.046, rx: 0.05, rz: 0.098, weights: [[bFt, 0.55], [bTo, 0.45]] },
        { x: lx, y: 0.02, z: 0.046, rx: 0.052, rz: 0.102, weights: [[bFt, 0.55], [bTo, 0.45]] },
        { x: lx, y: 0.048, z: 0.04, rx: 0.045, rz: 0.088, weights: [[bFt, 0.72], [bTo, 0.28]] },
      ],
      { radialSegments: 16, capBottom: true, capTop: true },
    );
    root.add(bindMeshToSkeleton(soleGeo, materials.darkGrip, rig));

    // Contrast ankle collar / metallic strap accent
    if (config.footwearStyle !== 'tech_sneakers') {
      const strapGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: ankleY + 0.032, z: 0.004, rx: 0.043 * limbScale + 0.018, rz: 0.048 + 0.018, weights: [[bLl, 0.5], [bFt, 0.5]] },
          { x: lx, y: ankleY + 0.062, z: 0.004, rx: 0.044 * limbScale + 0.018, rz: 0.049 + 0.018, weights: [[bLl, 0.75], [bFt, 0.25]] },
        ],
        { radialSegments: 16 },
      );
      root.add(bindMeshToSkeleton(strapGeo, materials.metalAccent, rig));
    } else {
      const sneakerTrimGeo = createLoftedSkinnedGeometry(
        [
          { x: lx, y: 0.011, z: 0.047, rx: 0.053, rz: 0.104, weights: [[bFt, 0.55], [bTo, 0.45]] },
          { x: lx, y: 0.023, z: 0.047, rx: 0.052, rz: 0.102, weights: [[bFt, 0.55], [bTo, 0.45]] },
        ],
        { radialSegments: 16 },
      );
      root.add(bindMeshToSkeleton(sneakerTrimGeo, materials.primaryFabric, rig));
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
  const slope = config.shoulderSlope;
  let capeOrScarf: THREE.Object3D | undefined;
  let auraRing: THREE.Object3D | undefined;

  // 1. Waist Accessory (synced cleanly between trousers bPad=+0.018 and coat cPad=+0.026)
  if (config.waistAccessory !== 'none') {
    const bPad = 0.018;
    const beltGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 0.965, z: 0, rx: 0.132 * hw + bPad, rz: 0.092 + bPad, weights: [[bIdx.Hips, 0.72], [bIdx.Spine, 0.28]] },
        { x: 0, y: 1.02, z: 0, rx: 0.12 * ww + bPad, rz: 0.086 + bPad, weights: [[bIdx.Hips, 0.42], [bIdx.Spine, 0.58]] },
      ],
      { radialSegments: 22 },
    );
    root.add(
      bindMeshToSkeleton(
        beltGeo,
        config.waistAccessory === 'ornate_obi' ? materials.metalAccent : materials.darkGrip,
        rig,
      ),
    );

    // Sleek front metallic belt buckle
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.036, 0.018),
      materials.metalAccent,
    );
    buckle.position.set(0, 0.055, 0.104 + bPad * 0.6);
    rig.hips.add(buckle);

    if (config.waistAccessory === 'belt_pouches') {
      [-1, 1].forEach((side) => {
        const pouchGeo = createLoftedSkinnedGeometry(
          [
            { x: side * (0.124 * hw + 0.014), y: 0.905, z: 0.015, rx: 0.016, rz: 0.03, weights: [[bIdx.Hips, 1]] },
            { x: side * (0.124 * hw + 0.014), y: 0.975, z: 0.015, rx: 0.016, rz: 0.03, weights: [[bIdx.Hips, 1]] },
          ],
          { radialSegments: 10, capBottom: true, capTop: true },
        );
        root.add(bindMeshToSkeleton(pouchGeo, materials.darkGrip, rig));
      });
    } else if (config.waistAccessory === 'knight_tassets') {
      // Sleek curved hip tasset plates hugging upper thighs cleanly
      const tassetGeo = createLoftedSkinnedGeometry(
        [
          { x: 0, y: 0.79, z: 0, rx: 0.158 * hw + 0.012, rz: 0.106 + 0.012, frontGapHalfAngle: 0.76, weights: [[bIdx.Hips, 1]] },
          { x: 0, y: 0.96, z: 0, rx: 0.132 * hw + 0.016, rz: 0.092 + 0.016, frontGapHalfAngle: 0.76, weights: [[bIdx.Hips, 1]] },
        ],
        { radialSegments: 22 },
      );
      applyDirectionalSkirtWeights(tassetGeo, rig, 2, 22, 0, 0.76, true, 0);
      root.add(bindMeshToSkeleton(tassetGeo, materials.metalAccent, rig));
    }
  }

  // 2. Back / Shoulder Accessory
  if (config.accessory === 'dark_scarf' || config.accessory === 'hunter_cloak') {
    const isCloak = config.accessory === 'hunter_cloak';
    // Sculpted layered neck cowl / mantle hugging shoulders cleanly
    const collarGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: isCloak ? 1.37 + slope * 0.5 : 1.42 + slope * 0.4, z: -0.004, rx: isCloak ? 0.15 * sw : 0.098, rz: isCloak ? 0.114 : 0.084, weights: [[bIdx.Chest, 0.72], [bIdx.Neck, 0.28]] },
        { x: 0, y: 1.475 + slope * 0.2, z: -0.004, rx: 0.078, rz: 0.072, weights: [[bIdx.Chest, 0.25], [bIdx.Neck, 0.75]] },
      ],
      { radialSegments: 22 },
    );
    root.add(bindMeshToSkeleton(collarGeo, isCloak ? materials.primaryFabric : materials.secondaryFabric, rig));

    // Flowing curved cloth drapes rigged to Chest -> CapeRoot -> CapeMid (zero box planks!)
    const bCap1 = bIdx.CapeRoot;
    const bCap2 = bIdx.CapeMid;
    const drapeMat = isCloak ? materials.primaryFabric : materials.secondaryFabric;

    if (isCloak) {
      const cloakGeo = createLoftedSkinnedGeometry(
        [
          { x: 0, y: 1.41 + slope * 0.4, z: -0.088, rx: 0.136 * sw, rz: 0.024, weights: [[bIdx.Chest, 0.85], [bCap1, 0.15]] },
          { x: 0, y: 1.15, z: -0.128, rx: 0.192 * sw, rz: 0.028, pleatAmp: 0.008, pleatCount: 6, weights: [[bCap1, 0.82], [bCap2, 0.18]] },
          { x: 0, y: 0.82, z: -0.152, rx: 0.242 * sw, rz: 0.032, pleatAmp: 0.012, pleatCount: 6, weights: [[bCap1, 0.25], [bCap2, 0.75]] },
          { x: 0, y: 0.56, z: -0.168, rx: 0.265 * sw, rz: 0.025, pleatAmp: 0.014, pleatCount: 6, weights: [[bCap2, 1]] },
        ],
        { radialSegments: 16, capBottom: true, capTop: true },
      );
      root.add(bindMeshToSkeleton(cloakGeo, drapeMat, rig));
    } else {
      // Sculpted dual scarf tails sweeping smoothly off left/center back
      [-0.032, 0.028].forEach((offsetX, idx) => {
        const tailLenY = idx === 0 ? 0.78 : 0.90;
        const scarfTailGeo = createLoftedSkinnedGeometry(
          [
            { x: offsetX * 0.6, y: 1.44, z: -0.082, rx: 0.044, rz: 0.014, weights: [[bIdx.Chest, 0.85], [bCap1, 0.15]] },
            { x: offsetX * 1.2, y: 1.24, z: -0.118, rx: 0.056, rz: 0.016, weights: [[bCap1, 0.8], [bCap2, 0.2]] },
            { x: offsetX * 1.5, y: (1.24 + tailLenY) * 0.5, z: -0.135, rx: 0.06, rz: 0.014, weights: [[bCap1, 0.3], [bCap2, 0.7]] },
            { x: offsetX * 1.7, y: tailLenY, z: -0.145, rx: 0.038, rz: 0.008, weights: [[bCap2, 1]] },
          ],
          { radialSegments: 12, capBottom: true, capTop: true },
        );
        root.add(bindMeshToSkeleton(scarfTailGeo, drapeMat, rig));
      });
    }
  } else if (config.accessory === 'pauldrons') {
    ([1, -1] as const).forEach((side) => {
      const pShoulder = side === 1 ? rig.leftShoulder : rig.rightShoulder;
      // Sleek sculpted layered shoulder plate seated snugly over sloped deltoid cap
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        materials.metalAccent,
      );
      pauldron.scale.set(0.9, 0.46, 0.84);
      pauldron.position.set(side * (0.072 * sw), -0.012, 0);
      pauldron.rotation.z = -side * 0.42;
      pauldron.castShadow = true;
      pShoulder.add(pauldron);
    });
  } else if (config.accessory === 'explorer_pack') {
    // Sleek stylized Explorer Backpack + warm leather bedroll + gold clasps
    const pack = new THREE.Group();
    pack.position.set(0, 0.015, -0.105);

    const bedrollMat = new THREE.MeshStandardMaterial({
      color: '#7a5c43',
      roughness: 0.84,
      metalness: 0.05,
    });

    const mainBag = new THREE.Mesh(
      new THREE.BoxGeometry(0.185, 0.24, 0.095),
      materials.darkGrip,
    );
    mainBag.castShadow = true;
    pack.add(mainBag);

    const topFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.195, 0.064, 0.105),
      materials.outerwearFabric,
    );
    topFlap.position.set(0, 0.1, -0.004);
    topFlap.castShadow = true;
    pack.add(topFlap);

    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.2, 14),
      bedrollMat,
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.15, -0.015);
    bedroll.castShadow = true;
    pack.add(bedroll);

    [-0.055, 0.055].forEach((bx) => {
      const clasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.04, 0.014),
        materials.metalAccent,
      );
      clasp.position.set(bx, 0.085, -0.055);
      pack.add(clasp);

      // Shoulder strap wrap tucked smoothly around chest/back without poking collar corners
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.16, 0.16),
        materials.darkGrip,
      );
      strap.position.set(bx * 1.38, 0.01, 0.075);
      pack.add(strap);
    });

    rig.chest.add(pack);
  } else if (config.accessory === 'energy_wings') {
    const wingsPivot = new THREE.Group();
    rig.capeRoot.add(wingsPivot);
    [-1, 1].forEach((side) => {
      const feathers: Array<{ len: number; y: number; rotZ: number; w: number; glow: boolean }> = [
        { len: 0.56, y: 0.09, rotZ: side * 0.45, w: 0.085, glow: true },
        { len: 0.45, y: -0.02, rotZ: side * 0.26, w: 0.072, glow: false },
        { len: 0.34, y: -0.13, rotZ: side * 0.1, w: 0.06, glow: true },
      ];
      feathers.forEach((f) => {
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(f.w * 0.5, f.len, 4),
          f.glow ? materials.emissiveGlow : materials.metalAccent,
        );
        blade.scale.set(0.25, 1, 0.85);
        blade.position.set(side * (f.len * 0.48 + 0.06), f.y, -0.05);
        blade.rotation.z = f.rotZ - side * Math.PI * 0.5;
        blade.rotation.y = -side * 0.24;
        wingsPivot.add(blade);
      });
    });
    capeOrScarf = wingsPivot;
  } else if (config.accessory === 'floating_orbs') {
    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 0.12, -0.16);
    rig.chest.add(orbGroup);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), materials.emissiveGlow);
      orb.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.18, -0.04);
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
  // Exact match to HEAD_CENTER_Y = 0.112, skull radii (0.113, 0.124, 0.119), eyes at y = 0.125, x = ±0.034
  if (config.eyewear === 'round_glasses' || config.eyewear === 'tactical_glasses') {
    const glasses = new THREE.Group();
    glasses.position.set(0, 0.123, 0.123);

    const bridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 6),
      materials.metalAccent,
    );
    bridge.rotation.z = Math.PI / 2;
    glasses.add(bridge);

    [-1, 1].forEach((side) => {
      const frame =
        config.eyewear === 'round_glasses'
          ? new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0026, 8, 24), materials.metalAccent)
          : new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.025, 0.004), materials.darkGrip);
      frame.position.set(side * 0.036, 0, 0.002);
      glasses.add(frame);

      const lens =
        config.eyewear === 'round_glasses'
          ? new THREE.Mesh(new THREE.CircleGeometry(0.025, 18), materials.glassLens)
          : new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.021), materials.emissiveGlow);
      lens.position.set(side * 0.036, 0, 0.003);
      glasses.add(lens);

      const temple = new THREE.Mesh(
        new THREE.BoxGeometry(0.003, 0.0035, 0.115),
        materials.metalAccent,
      );
      temple.position.set(side * 0.086, 0.002, -0.056);
      temple.rotation.y = side * 0.44;
      glasses.add(temple);
    });

    headHolder.add(glasses);
  } else if (config.eyewear === 'visor_mask') {
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.124, 0.124, 0.038, 20, 1, true, -Math.PI * 0.32, Math.PI * 0.64),
      materials.emissiveGlow,
    );
    visor.position.set(0, 0.127, 0.005);
    headHolder.add(visor);
  }

  // Headwear calibrated tightly to HEAD_CENTER_Y = 0.112 (crown top ≈ y=0.236)
  if (config.headwear === 'beret_hat') {
    const beret = new THREE.Group();
    beret.position.set(0.015, 0.218, -0.012);
    beret.rotation.z = -0.18;
    beret.rotation.x = -0.12;

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.122, 0.024, 24),
      materials.darkGrip,
    );
    beret.add(rim);

    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.144, 20, 12),
      materials.outerwearFabric,
    );
    crown.scale.set(1.06, 0.38, 1.06);
    crown.position.y = 0.028;
    crown.castShadow = true;
    beret.add(crown);

    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), materials.metalAccent);
    badge.position.set(-0.056, 0.012, 0.114);
    beret.add(badge);

    headHolder.add(beret);
  } else if (config.headwear === 'hunter_cap') {
    const cap = new THREE.Group();
    cap.position.set(0, 0.204, -0.008);
    cap.rotation.x = -0.16;

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.126, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      materials.primaryFabric,
    );
    dome.scale.set(0.99, 0.88, 1.03);
    dome.castShadow = true;
    cap.add(dome);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.148, 0.01, 18, 1, false, -Math.PI * 0.28, Math.PI * 0.56),
      materials.darkGrip,
    );
    visor.position.set(0, 0.006, 0.048);
    visor.rotation.x = 0.16;
    cap.add(visor);

    headHolder.add(cap);
  } else if (config.headwear === 'wizard_hat') {
    const hat = new THREE.Group();
    hat.position.set(0, 0.206, -0.01);
    hat.rotation.x = -0.12;

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.126, 0.242, 0.014, 28),
      materials.outerwearFabric,
    );
    brim.castShadow = true;
    hat.add(brim);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.127, 0.131, 0.022, 24),
      materials.metalAccent,
    );
    band.position.y = 0.012;
    hat.add(band);

    // Single seamless lofted curved spire (zero clipping two-cone seam!)
    const coneGeo = createLoftedSkinnedGeometry(
      [
        { x: 0, y: 0.01, z: 0, rx: 0.125, rz: 0.125, weights: [[0, 1]] },
        { x: 0, y: 0.09, z: -0.006, rx: 0.088, rz: 0.088, weights: [[0, 1]] },
        { x: 0.006, y: 0.175, z: -0.024, rx: 0.052, rz: 0.052, weights: [[0, 1]] },
        { x: 0.016, y: 0.245, z: -0.056, rx: 0.024, rz: 0.024, weights: [[0, 1]] },
        { x: 0.026, y: 0.278, z: -0.092, rx: 0.004, rz: 0.004, weights: [[0, 1]] },
      ],
      { radialSegments: 24, capTop: true },
    );
    const coneMesh = new THREE.Mesh(coneGeo, materials.outerwearFabric);
    coneMesh.castShadow = true;
    hat.add(coneMesh);

    headHolder.add(hat);
  } else if (config.headwear === 'halo_crown') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.007, 8, 32),
      materials.emissiveGlow,
    );
    halo.position.set(0, 0.258, -0.072);
    halo.rotation.x = Math.PI * 0.36;
    headHolder.add(halo);
  } else if (config.headwear === 'oni_horns') {
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.018, 0.105, 10),
        materials.metalAccent,
      );
      horn.position.set(side * 0.056, 0.208, 0.066);
      horn.rotation.set(0.32, 0, -side * 0.36);
      horn.castShadow = true;
      headHolder.add(horn);
    });
  } else if (config.headwear === 'royal_tiara') {
    const tiaraGroup = new THREE.Group();
    tiaraGroup.position.set(0, 0.194, 0.004);
    tiaraGroup.rotation.x = -0.12;

    const circlet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.121, 0.123, 0.016, 18, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      materials.metalAccent,
    );
    tiaraGroup.add(circlet);

    [
      { angle: 0, h: 0.042 },
      { angle: -0.34, h: 0.028 },
      { angle: 0.34, h: 0.028 },
    ].forEach((p) => {
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.009, p.h, 4),
        materials.metalAccent,
      );
      spire.position.set(Math.sin(p.angle) * 0.122, p.h * 0.45, Math.cos(p.angle) * 0.122);
      tiaraGroup.add(spire);
    });

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), materials.emissiveGlow);
    gem.position.set(0, 0.012, 0.125);
    tiaraGroup.add(gem);

    headHolder.add(tiaraGroup);
  }
}

function buildWeaponsOnHands(
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  materials: CharacterMaterialSet,
): THREE.Object3D | undefined {
  let auraRing: THREE.Object3D | undefined;

  if (config.weaponStyle === 'dual_daggers') {
    [rig.leftHand, rig.rightHand].forEach((handBone, idx) => {
      const side = idx === 0 ? 1 : -1;
      const dagger = new THREE.Group();
      dagger.position.set(side * 0.008, -0.056, 0.008);
      // Graceful downward-back anime reverse grip (never pokes straight horizontally forward!)
      dagger.rotation.x = -Math.PI * 0.78;
      dagger.rotation.z = side * 0.12;

      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.105, 8), materials.darkGrip);
      dagger.add(hilt);

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.018), materials.metalAccent);
      guard.position.y = 0.052;
      dagger.add(guard);

      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.25, 4), materials.emissiveGlow);
      blade.scale.set(0.45, 1, 1);
      blade.position.y = 0.175;
      dagger.add(blade);

      handBone.add(dagger);
    });
  } else if (config.weaponStyle === 'aura_staff') {
    const staff = new THREE.Group();
    staff.position.set(0, -0.052, 0.038);
    staff.rotation.x = Math.PI * 0.45;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 1.42, 10), materials.metalAccent);
    pole.position.y = 0.22;
    pole.castShadow = true;
    staff.add(pole);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 0), materials.emissiveGlow);
    crystal.position.y = 0.99;
    staff.add(crystal);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.01, 8, 24), materials.metalAccent);
    ring.position.y = 0.99;
    staff.add(ring);
    auraRing = ring;

    rig.rightHand.add(staff);
  } else if (config.weaponStyle === 'golden_spear') {
    const spear = new THREE.Group();
    spear.position.set(0, -0.052, 0.036);
    spear.rotation.x = Math.PI * 0.45;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.68, 10), materials.darkGrip);
    shaft.position.y = 0.24;
    shaft.castShadow = true;
    spear.add(shaft);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.09, 8), materials.metalAccent);
    collar.position.y = 1.07;
    spear.add(collar);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.31, 4), materials.emissiveGlow);
    tip.scale.set(0.65, 1, 1);
    tip.position.y = 1.25;
    spear.add(tip);

    rig.rightHand.add(spear);
  } else if (config.weaponStyle === 'rune_bow') {
    const bow = new THREE.Group();
    bow.position.set(0.015, -0.048, 0.048);
    bow.rotation.x = Math.PI * 0.3;
    bow.rotation.z = 0.22;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.44, -0.14),
      new THREE.Vector3(0, -0.22, -0.01),
      new THREE.Vector3(0, 0, 0.04),
      new THREE.Vector3(0, 0.22, -0.01),
      new THREE.Vector3(0, 0.44, -0.14),
    ]);
    const bowFrame = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.014, 8, false), materials.metalAccent);
    bowFrame.castShadow = true;
    bow.add(bowFrame);

    const bowString = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.88, 6),
      materials.emissiveGlow,
    );
    bowString.position.z = -0.14;
    bow.add(bowString);

    rig.leftHand.add(bow);
  } else if (config.weaponStyle === 'katana_blade') {
    const katana = new THREE.Group();
    katana.position.set(0, -0.052, 0.032);
    katana.rotation.x = Math.PI * 0.44;

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.22, 8), materials.darkGrip);
    hilt.position.y = -0.02;
    katana.add(hilt);

    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 14), materials.metalAccent);
    tsuba.position.y = 0.09;
    katana.add(tsuba);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.92, 0.028), materials.emissiveGlow);
    blade.position.y = 0.56;
    blade.castShadow = true;
    katana.add(blade);

    rig.rightHand.add(katana);
  } else if (config.weaponStyle === 'twin_chakrams') {
    [rig.leftHand, rig.rightHand].forEach((handBone) => {
      const chakram = new THREE.Group();
      chakram.position.set(0, -0.052, 0.04);
      chakram.rotation.y = Math.PI / 2;

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.013, 8, 24), materials.metalAccent);
      chakram.add(rim);

      const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.007, 8, 24), materials.emissiveGlow);
      chakram.add(innerGlow);

      handBone.add(chakram);
    });
  } else if (config.weaponStyle === 'greatsword') {
    const gs = new THREE.Group();
    gs.position.set(0, -0.052, 0.035);
    gs.rotation.x = Math.PI * 0.44;

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.015, 0.26, 10), materials.darkGrip);
    gs.add(grip);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.034, 0.045), materials.metalAccent);
    cross.position.y = 0.14;
    gs.add(cross);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.082, 1.08, 0.018), materials.metalAccent);
    blade.position.y = 0.71;
    blade.castShadow = true;
    gs.add(blade);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.9, 0.026), materials.emissiveGlow);
    core.position.y = 0.68;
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
