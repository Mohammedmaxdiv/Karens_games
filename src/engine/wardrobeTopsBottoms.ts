import * as THREE from 'three';
import {
  findWardrobeItem,
  getWardrobeFitScale,
  resolveWardrobeColor,
  type FabricKind,
  type KarinWardrobeSelection,
  type WardrobeColorOption,
} from '../data/karinWardrobeCatalog';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import {
  VerletClothMesh,
  type ClothBodyCollider,
  type ClothSimulationManager,
} from './clothSimulation';
import {
  createLoftedSkinnedGeometry,
  type GarmentCoverage,
  type LoftRing,
} from './animeMeshSculptor';
import {
  bindMeshToSkeleton,
  SKELETON_ANCHORS,
  type HumanoidSkeletonRig,
} from './skeletonBuilder';
import {
  addGarmentMesh,
  applyFoldDisplacement,
  createWardrobeFabricMaterial,
  tagWardrobeMaterial,
} from './wardrobeTextures';
import { buildDesignerTopGarment } from './designerApparel';
import { buildDesignerBottomGarment, isDesignerBottomId } from './designerBottoms';

const CHEST_WORLD_Y =
  SKELETON_ANCHORS.hipRestY +
  SKELETON_ANCHORS.spineOffsetY +
  SKELETON_ANCHORS.chestOffsetY; // 1.26

/**
 * Computes which interior body-skin regions are fully covered by opaque garments
 * so hidden skin can never clip through clothing during walk, run, sit, or wave.
 */
export function computeGarmentCoverage(
  wardrobe: KarinWardrobeSelection,
): GarmentCoverage {
  const top = findWardrobeItem('tops', wardrobe.topId);
  const bottom = findWardrobeItem('bottoms', wardrobe.bottomId);
  const topId = top?.id ?? '';
  const botId = bottom?.id ?? '';

  const isCrop = topId === 'wide_crop_top';
  const isSleeveless = topId === 'sleeveless_jacket';
  const isShortOrElbowSleeve =
    topId === 'void_wolf_tee' ||
    topId === 'oversized_tshirt' ||
    topId === 'short_sleeve_wide_tee' ||
    topId === 'wide_crop_top' ||
    topId === 'short_puffy_dress' ||
    topId === 'long_flowing_dress' ||
    topId === 'short_pleated_skirt' ||
    topId === 'long_wide_skirt' ||
    topId === 'wide_denim_overalls' ||
    topId === 'short_wide_overalls';
  const isLongSleeve = !isSleeveless && !isShortOrElbowSleeve;

  const isDressOrSkirt =
    topId === 'short_puffy_dress' ||
    topId === 'long_flowing_dress' ||
    topId === 'short_pleated_skirt' ||
    topId === 'long_wide_skirt';

  const isFullPants =
    topId === 'wide_denim_overalls' ||
    (!isDressOrSkirt &&
      (botId === 'balloon_cuff_pants' ||
        botId === 'classic_wide_pants' ||
        botId === 'luxury_black_jeans' ||
        botId === 'cargo_wide_pants' ||
        botId === 'super_wide_leg_pants' ||
        botId === 'striped_track_pants' ||
        botId === 'wide_long_jeans' ||
        botId === 'ripped_knee_wide_jeans' ||
        botId === 'light_fabric_wide_pants' ||
        botId === 'loose_leggings' ||
        botId === 'high_waist_wide_pants' ||
        botId === 'cyber_cargo_zip_pants' ||
        botId === 'neo_tech_tactical_joggers' ||
        botId === 'exo_carbon_street_pants' ||
        botId === 'chrome_circuit_wide_pants' ||
        botId === 'orbital_zip_denim' ||
        botId === 'aether_stripe_track_pants' ||
        botId === 'stealth_kevlar_utility_pants' ||
        botId === 'quantum_pleat_wide_pants'));

  const isShortShorts = !isDressOrSkirt && botId === 'wide_sport_shorts';
  const isCroppedPants = !isDressOrSkirt && botId === 'cropped_wide_jeans';
  const isBelowKneePants =
    !isDressOrSkirt &&
    (botId === 'below_knee_relaxed' ||
      botId === 'wide_below_knee_pants' ||
      botId === 'prism_mecha_shorts');
  const isKneeShorts =
    topId === 'short_wide_overalls' ||
    (!isDressOrSkirt &&
      (botId === 'wide_knee_shorts' ||
        botId === 'cargo_short_pants' ||
        botId === 'track_short_pants' ||
        botId === 'wide_denim_shorts'));

  // Exact rest-pose Y cutoffs (1.72m rig space) tucked ~1.5cm inside garment hems
  // so covered VRM thighs/calves never clip through while exposed skin has zero gap.
  const thighHideMinY = isShortShorts
    ? 0.635
    : isKneeShorts
      ? 0.51
      : undefined;
  const calfHideMinY = isBelowKneePants
    ? 0.31
    : isCroppedPants
      ? 0.16
      : undefined;

  return {
    hideUpperTorso: !!top,
    hideLowerTorso: !!top && !isCrop,
    hideUpperArms: isLongSleeve,
    hideLowerArms: isLongSleeve,
    hidePelvis: isDressOrSkirt || !!bottom || topId === 'wide_denim_overalls' || topId === 'short_wide_overalls',
    hideThighs: isFullPants || isCroppedPants || isBelowKneePants || isKneeShorts || isShortShorts,
    thighHideMinY,
    hideCalves: isFullPants || isBelowKneePants || isCroppedPants,
    calfHideMinY,
    hideFeet: !!wardrobe.shoeId && wardrobe.shoeId !== 'wide_strap_sandals',
  };
}

function getSkeletonRoot(rig: HumanoidSkeletonRig): THREE.Object3D {
  return rig.hips.parent ?? rig.hips;
}

function getTorsoWeightsForWorldY(
  bIdx: Record<string, number>,
  worldY: number,
): [number, number][] {
  if (worldY <= 0.99) {
    return [[bIdx.Hips, 1]];
  }
  if (worldY <= 1.075) {
    const t = (worldY - 0.99) / 0.085;
    return [
      [bIdx.Hips, 1 - t * 0.72],
      [bIdx.Spine, t * 0.72],
    ];
  }
  if (worldY <= 1.2) {
    const t = (worldY - 1.075) / 0.125;
    return [
      [bIdx.Spine, 1 - t * 0.65],
      [bIdx.Chest, t * 0.65],
    ];
  }
  if (worldY <= 1.405) {
    return [[bIdx.Chest, 1]];
  }
  const t = Math.min(1, (worldY - 1.405) / 0.075);
  return [
    [bIdx.Chest, 1 - t * 0.45],
    [bIdx.Neck, t * 0.45],
  ];
}

/**
 * Shared loose torso loft helper built as a smooth SkinnedMesh bound to Hips/Spine/Chest/Neck
 * so shirts, hoodies, and jackets bend seamlessly with the body (never slicing waistbands!).
 */
function buildLooseTorsoShell(
  rig: HumanoidSkeletonRig,
  mat: THREE.Material,
  opts: {
    topY: number;
    botY: number;
    topRx: number;
    topRz: number;
    midRx: number;
    midRz: number;
    botRx: number;
    botRz: number;
    openFrontAngle?: number;
    sineAmp?: number;
    noiseAmp?: number;
    flareBottom?: number;
    radialSegs?: number;
    heightSegs?: number;
  },
): THREE.SkinnedMesh {
  const segsR = opts.radialSegs ?? 28;
  const segsH = opts.heightSegs ?? 14;
  const height = opts.topY - opts.botY;
  const gap = opts.openFrontAngle ?? 0;
  const bIdx = rig.boneIndex;
  const rings: LoftRing[] = [];

  for (let iy = 0; iy <= segsH; iy++) {
    const v = iy / segsH; // 0 bottom -> 1 top
    const localY = opts.botY + v * height;
    const worldY = CHEST_WORLD_Y + localY;
    const baseRx =
      v < 0.5
        ? THREE.MathUtils.lerp(opts.botRx, opts.midRx, v * 2)
        : THREE.MathUtils.lerp(opts.midRx, opts.topRx, (v - 0.5) * 2);
    const baseRz =
      v < 0.5
        ? THREE.MathUtils.lerp(opts.botRz, opts.midRz, v * 2)
        : THREE.MathUtils.lerp(opts.midRz, opts.topRz, (v - 0.5) * 2);
    // Natural softly rounded shoulder slope toward open collar neckline
    const shoulderT = v > 0.72 ? (v - 0.72) / 0.28 : 0;
    const shoulderEase = Math.pow(shoulderT, 1.8);
    const collarRoll = v > 0.92 ? ((v - 0.92) / 0.08) * 0.08 : 0;
    const rx = baseRx * (1 - shoulderEase * 0.42 - collarRoll);
    const rz = baseRz * (1 - shoulderEase * 0.34 - collarRoll * 0.8);
    const frontBulge = v > 0.38 && v < 0.9 ? Math.sin(((v - 0.38) / 0.52) * Math.PI) * 0.015 : 0;
    const pleatAmp =
      (opts.sineAmp ?? 0.008) * (1 - v * 0.55) +
      (opts.flareBottom ? Math.pow(1 - v, 2) * opts.flareBottom * 0.45 : 0);

    rings.push({
      x: 0,
      y: worldY,
      z: 0,
      rx,
      rz,
      frontBulge,
      pleatAmp,
      pleatCount: 7,
      frontGapHalfAngle: gap,
      weights: getTorsoWeightsForWorldY(bIdx, worldY),
    });
  }

  const geo = createLoftedSkinnedGeometry(rings, {
    radialSegments: segsR,
    hemThickness: gap > 0.01 ? 0 : 0.01,
    hemDepth: 0.014,
  });

  // Subtle organic cloth wrinkle noise while keeping skin weights intact
  const pos = geo.attributes.position;
  const nAmp = opts.noiseAmp ?? 0.005;
  if (nAmp > 0) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r < 0.02) continue;
      const topPin = THREE.MathUtils.clamp((CHEST_WORLD_Y + opts.topY - y) / Math.max(0.05, height), 0, 1);
      const wave =
        Math.sin(y * 20 + Math.atan2(x, z) * 5) * nAmp * 0.55 +
        Math.cos(y * 31 - x * 24 + z * 19) * nAmp * 0.45;
      const factor = 1 + (wave * topPin) / r;
      pos.setXYZ(i, x * factor, y, z * factor);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  const mesh = bindMeshToSkeleton(geo, mat, rig, true);
  getSkeletonRoot(rig).add(mesh);
  return mesh;
}

/**
 * Adds smooth continuous multi-bone SkinnedMesh sleeves spanning Chest/Shoulder -> UpperArm -> LowerArm -> Hand
 * with rounded fabric shoulder drapes and closed cuff lips (zero hollow floating rings or elbow breaks!).
 */
function buildLooseSleeve(
  rig: HumanoidSkeletonRig,
  mat: THREE.Material,
  lengthKind: 'none' | 'cap' | 'short' | 'elbow' | 'long' | 'extra_long',
  oversize: number,
  foldAmp: number,
  cuffMat?: THREE.Material,
): void {
  if (lengthKind === 'none') return;
  const bIdx = rig.boneIndex;
  const root = getSkeletonRoot(rig);

  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const shX = side * rig.shoulderX;
    const armX = side * (rig.shoulderX + rig.upperArmX);
    const armTopY = CHEST_WORLD_Y + SKELETON_ANCHORS.shoulderOffsetY;
    const uaY = armTopY + SKELETON_ANCHORS.upperArmDropY;
    const elY = uaY + SKELETON_ANCHORS.upperArmLenY;
    const wrY = elY + SKELETON_ANCHORS.lowerArmLenY;

    const bSh = bIdx[`${pfx}Shoulder`];
    const bUa = bIdx[`${pfx}UpperArm`];
    const bLa = bIdx[`${pfx}LowerArm`];
    const bHa = bIdx[`${pfx}Hand`];

    const rTop = 0.056 * oversize;
    const isShort = lengthKind === 'cap' || lengthKind === 'short' || lengthKind === 'elbow';
    const endY =
      lengthKind === 'cap'
        ? uaY - 0.065
        : lengthKind === 'short'
          ? uaY - 0.145
          : lengthKind === 'elbow'
            ? elY + 0.015
            : lengthKind === 'extra_long'
              ? wrY - 0.028
              : wrY + 0.008;

    const rings: LoftRing[] = [
      // Soft shoulder anchor tucked cleanly into torso shoulder seam
      { x: THREE.MathUtils.lerp(shX, armX, 0.35), y: armTopY - 0.01, z: 0, rx: rTop * 0.88, rz: rTop * 0.94, weights: [[bIdx.Chest, 0.72], [bSh, 0.28]] },
      { x: THREE.MathUtils.lerp(shX, armX, 0.76), y: uaY + 0.026, z: 0, rx: rTop * 1.04, rz: rTop * 1.08, weights: [[bIdx.Chest, 0.25], [bSh, 0.45], [bUa, 0.3]] },
      { x: armX, y: uaY - 0.008, z: 0, rx: rTop * 1.06, rz: rTop * 1.08, pleatAmp: foldAmp * 0.35, pleatCount: 6, weights: [[bSh, 0.25], [bUa, 0.75]] },
    ];

    if (isShort) {
      const rBot = 0.058 * oversize;
      const midY = (uaY + endY) * 0.5;
      rings.push(
        { x: armX, y: midY, z: 0, rx: rTop * 1.02, rz: rTop * 1.04, pleatAmp: foldAmp * 0.55, pleatCount: 7, weights: [[bUa, 1]] },
        { x: armX, y: endY, z: 0, rx: rBot, rz: rBot, pleatAmp: foldAmp * 0.6, pleatCount: 7, weights: [[bUa, 1]] },
      );
    } else {
      const rElbow = 0.052 * oversize;
      const rWrist = lengthKind === 'extra_long' ? 0.052 * oversize : 0.042 * oversize;
      rings.push(
        { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: rTop * 0.98, rz: rTop * 1.0, pleatAmp: foldAmp * 0.55, pleatCount: 6, weights: [[bUa, 1]] },
        { x: armX, y: elY + 0.028, z: 0, rx: rElbow * 1.04, rz: rElbow * 1.06, pleatAmp: foldAmp * 0.75, pleatCount: 7, weights: [[bUa, 0.62], [bLa, 0.38]] },
        { x: armX, y: elY - 0.024, z: 0, rx: rElbow * 1.02, rz: rElbow * 1.04, pleatAmp: foldAmp * 0.75, pleatCount: 7, weights: [[bUa, 0.35], [bLa, 0.65]] },
        { x: armX, y: (elY + wrY) * 0.5, z: 0, rx: THREE.MathUtils.lerp(rElbow, rWrist, 0.5), rz: THREE.MathUtils.lerp(rElbow, rWrist, 0.5), pleatAmp: foldAmp * 0.65, pleatCount: 7, weights: [[bLa, 1]] },
        { x: armX, y: endY + 0.014, z: 0, rx: rWrist * 1.04, rz: rWrist * 1.04, pleatAmp: foldAmp * 0.45, pleatCount: 8, weights: [[bLa, 0.85], [bHa, 0.15]] },
        { x: armX, y: endY, z: 0, rx: rWrist * (cuffMat ? 0.92 : 0.98), rz: rWrist * (cuffMat ? 0.92 : 0.98), weights: [[bLa, 0.72], [bHa, 0.28]] },
      );
    }

    const sleeveGeo = createLoftedSkinnedGeometry(rings, {
      radialSegments: 18,
      hemThickness: 0.01,
      hemDepth: 0.012,
    });
    root.add(bindMeshToSkeleton(sleeveGeo, mat, rig, true));

    // Snug fitted cuff band around wrist for cuffed shirts/hoodies (never detached/floating!)
    if (!isShort && cuffMat) {
      const rCuff = lengthKind === 'extra_long' ? 0.044 * oversize : 0.036 * oversize;
      const cuffGeo = createLoftedSkinnedGeometry(
        [
          { x: armX, y: endY + 0.022, z: 0, rx: rCuff * 1.06, rz: rCuff * 1.06, weights: [[bLa, 0.8], [bHa, 0.2]] },
          { x: armX, y: endY - 0.002, z: 0, rx: rCuff * 0.98, rz: rCuff * 0.98, weights: [[bLa, 0.65], [bHa, 0.35]] },
        ],
        { radialSegments: 16, hemThickness: 0.008, hemDepth: 0.008 },
      );
      root.add(bindMeshToSkeleton(cuffGeo, cuffMat, rig, true));
    }
  });
}

function addPufferRings(
  parent: THREE.Object3D,
  mat: THREE.Material,
  topY: number,
  botY: number,
  rxBase: number,
  rzBase: number,
  count: number,
): void {
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const y = THREE.MathUtils.lerp(topY, botY, t);
    const bulge = Math.sin(t * Math.PI) * 0.012;
    const topTaper = t < 0.18 ? THREE.MathUtils.lerp(0.86, 1.0, t / 0.18) : 1.0;
    const rAvg = (rxBase + rzBase) * 0.5;
    const ringGeo = new THREE.TorusGeometry((rAvg + bulge) * topTaper, 0.036, 14, 28);
    ringGeo.scale(rxBase / rAvg, rzBase / rAvg, 1.04);
    addGarmentMesh(parent, ringGeo, mat, [0, y, 0], [Math.PI / 2, 0, 0]);
  }
}

function addHood(
  parent: THREE.Object3D,
  mat: THREE.Material,
  size: 'normal' | 'large',
  chestFrontZ?: number,
): void {
  const s = size === 'large' ? 1.14 : 1.0;
  const frontZ = chestFrontZ ?? 0.125 * s;
  // Back resting hood dome behind neck with generous clearance above hair
  const hoodGeo = new THREE.SphereGeometry(0.13 * s, 20, 14, Math.PI * 0.15, Math.PI * 1.7, 0.25, Math.PI * 0.72);
  applyFoldDisplacement(hoodGeo, {
    sineAmp: 0.01,
    sineFreqX: 6,
    sineFreqY: 14,
    noiseAmp: 0.007,
    pinTopY: 0.95,
  });
  addGarmentMesh(parent, hoodGeo, mat, [0, 0.19, -0.095 * s], [0.55, Math.PI, 0]);

  // Collar hood fold ring hugging neck cleanly (zero pale triangle peeking through front!)
  const collar = new THREE.TorusGeometry(0.082 * s, 0.026 * s, 10, 22);
  addGarmentMesh(parent, collar, mat, [0, 0.156, -0.006], [Math.PI / 2 + 0.12, 0, 0]);

  // Soft curved drawstrings draped cleanly OUTSIDE collar & chest shell
  const hoodBaseColor =
    mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial
      ? mat.color.clone()
      : new THREE.Color('#64748b');
  const cordTint = hoodBaseColor.clone().lerp(new THREE.Color('#e2e8f0'), 0.48);
  const cordMat = new THREE.MeshStandardMaterial({ color: cordTint, roughness: 0.92, metalness: 0.02 });
  [-1, 1].forEach((side) => {
    const dx = side * 0.032;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dx * 0.88, 0.152, frontZ * 0.82),
      new THREE.Vector3(dx * 1.05, 0.118, frontZ + 0.008),
      new THREE.Vector3(dx * 1.12, 0.068, frontZ + 0.014),
      new THREE.Vector3(dx * 1.08 + side * 0.005, 0.028, frontZ + 0.01),
    ]);
    const cordGeo = new THREE.TubeGeometry(curve, 12, 0.0033, 6, false);
    addGarmentMesh(parent, cordGeo, cordMat, [0, 0, 0]);
    const agletGeo = new THREE.CylinderGeometry(0.0036, 0.0031, 0.012, 6);
    addGarmentMesh(parent, agletGeo, cordMat, [dx * 1.08 + side * 0.005, 0.023, frontZ + 0.01], [0.12, 0, -side * 0.08]);
  });
}

function addOpenCollar(
  parent: THREE.Object3D,
  mat: THREE.Material,
  wide = false,
): void {
  const radius = wide ? 0.098 : 0.082;
  const collarGeo = new THREE.CylinderGeometry(
    radius * 1.04,
    radius * 1.18,
    0.036,
    22,
    2,
    true,
    0.58,
    Math.PI * 2 - 1.16,
  );
  addGarmentMesh(parent, collarGeo, mat, [0, 0.142, -0.012], [0.18, Math.PI, 0]);

  // Folded lapel flaps opening cleanly around collarbone & sculpted neck
  const flapW = wide ? 0.056 : 0.044;
  const flapH = wide ? 0.165 : 0.072;
  [-1, 1].forEach((side) => {
    const flapGeo = new THREE.BoxGeometry(flapW, flapH, 0.012);
    addGarmentMesh(
      parent,
      flapGeo,
      mat,
      [side * (wide ? 0.062 : 0.05), wide ? 0.078 : 0.122, wide ? 0.124 : 0.096],
      [-0.24, side * 0.36, side * (wide ? -0.2 : -0.34)],
    );
  });
}

function addFrontButtons(
  parent: THREE.Object3D,
  color: string,
  count: number,
  topY: number,
  botY: number,
  zOff: number,
): void {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.22 });
  const midZ = zOff + 0.012;
  const placketGeo = new THREE.BoxGeometry(0.026, topY - botY + 0.045, 0.012);
  const placketMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    transparent: true,
    opacity: 0.22,
    roughness: 0.85,
  });
  addGarmentMesh(parent, placketGeo, placketMat, [0, (topY + botY) * 0.5, midZ - 0.002]);

  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const y = THREE.MathUtils.lerp(topY, botY, t);
    const bulgeZ = Math.sin(t * Math.PI) * 0.01;
    const btnGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 12);
    addGarmentMesh(parent, btnGeo, mat, [0, y, midZ + bulgeZ + 0.003], [Math.PI / 2, 0, 0]);
  }
}

export function buildKarinTop(
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  wardrobe: KarinWardrobeSelection,
  clothManager: ClothSimulationManager,
  colliders: ClothBodyCollider[],
): void {
  const item = findWardrobeItem('tops', wardrobe.topId);
  if (!item) return;
  const colOpt = resolveWardrobeColor(item, wardrobe.topColorId);
  const sw = config.shoulderWidth;
  const hw = config.hipWidth;
  const mat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(colOpt, item.fabric),
    'top',
    'primary',
    item.fabric,
  );
  const secFabric =
    item.fabric === 'denim' || item.fabric === 'leather' ? 'cotton' : item.fabric;
  const secMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(
      { id: 'sec', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
      secFabric,
    ),
    'top',
    'secondary',
    secFabric,
  );
  const id = item.id;
  const topFit = getWardrobeFitScale(wardrobe, 'tops');

  const baseTopY = 0.175;
  const hipRx = 0.146 * hw * topFit;
  const hipRz = 0.114 * topFit;
  const chestRx = 0.158 * sw * topFit;
  const chestRz = 0.122 * topFit;

  switch (id) {
    case 'void_wolf_tee':
    case 'denim_crest_jacket':
    case 'purple_zip_hoodie':
    case 'crimson_striker_jacket': {
      buildDesignerTopGarment(id, rig, colOpt, clothManager, colliders, {
        baseTopY,
        chestRx,
        chestRz,
        hipRx,
        hipRz,
        topFit,
      });
      break;
    }
    case 'white_button_shirt': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY - 0.026,
        botY: -0.345,
        topRx: chestRx * 1.07,
        topRz: chestRz * 1.06,
        midRx: chestRx * 1.09,
        midRz: chestRz * 1.1,
        botRx: hipRx * 1.29,
        botRz: hipRz * 1.28,
        sineAmp: 0.006,
        noiseAmp: 0.003,
        flareBottom: 0.02,
      });
      buildLooseSleeve(rig, mat, 'long', 1.16 * topFit, 0.009, secMat);
      addOpenCollar(rig.chest, mat, false);
      addFrontButtons(rig.chest, colOpt.primary === '#1a1d24' ? '#e5e7eb' : '#64748b', 5, 0.085, -0.27, chestRz * 1.13);
      break;
    }
    case 'winter_hood_sweater': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY + 0.01,
        botY: -0.33,
        topRx: chestRx * 1.15,
        topRz: chestRz * 1.16,
        midRx: chestRx * 1.18,
        midRz: chestRz * 1.18,
        botRx: hipRx * 1.12,
        botRz: hipRz * 1.12,
        sineAmp: 0.012,
        noiseAmp: 0.008,
      });
      buildLooseSleeve(rig, mat, 'long', 1.24 * topFit, 0.01);
      addHood(rig.chest, mat, 'normal');
      break;
    }
    case 'sleeveless_jacket': {
      // Inner clean tee under sleeveless vest
      const innerMat = createWardrobeFabricMaterial(
        { id: 'inner', labelAr: '', primary: '#f1f5f9' },
        'cotton',
      );
      buildLooseTorsoShell(rig, innerMat, {
        topY: baseTopY - 0.01,
        botY: -0.29,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.94,
        midRz: chestRz * 0.94,
        botRx: hipRx * 0.96,
        botRz: hipRz * 0.96,
        sineAmp: 0.005,
      });
      // Outer open sleeveless vest body
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY,
        botY: -0.24,
        topRx: chestRx * 1.12,
        topRz: chestRz * 1.12,
        midRx: chestRx * 1.14,
        midRz: chestRz * 1.14,
        botRx: hipRx * 1.16,
        botRz: hipRz * 1.16,
        openFrontAngle: 0.34,
        sineAmp: 0.012,
        noiseAmp: 0.007,
      });
      // Dynamic Verlet bottom skirt flap fluttering below waist
      const hemCloth = new VerletClothMesh(rig.hips, mat, {
        cols: 20,
        rows: 8,
        height: 0.25,
        wrapAround: true,
        topRadiusX: hipRx * 1.14,
        topRadiusZ: hipRz * 1.14,
        bottomRadiusX: hipRx * 1.32,
        bottomRadiusZ: hipRz * 1.28,
        frontGapHalfAngle: 0.36,
        pleatCount: 7,
        pleatAmp: 0.011,
        wrinkleAmp: 0.006,
        windFactor: 1.25,
        anchorLocalOffset: new THREE.Vector3(0, 0.11, 0),
        colliders,
      });
      clothManager.add(hemCloth);
      addOpenCollar(rig.chest, mat, true);
      break;
    }
    case 'winter_pocket_sweater': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY,
        botY: -0.34,
        topRx: chestRx * 1.16,
        topRz: chestRz * 1.16,
        midRx: chestRx * 1.2,
        midRz: chestRz * 1.2,
        botRx: hipRx * 1.18,
        botRz: hipRz * 1.18,
        sineAmp: 0.011,
        noiseAmp: 0.009,
      });
      buildLooseSleeve(rig, mat, 'long', 1.22 * topFit, 0.01);
      // Two big angled front pockets
      [-1, 1].forEach((side) => {
        const pocketGeo = new THREE.BoxGeometry(0.092, 0.11, 0.032);
        applyFoldDisplacement(pocketGeo, { noiseAmp: 0.004, sineAmp: 0.003 });
        addGarmentMesh(
          rig.chest,
          pocketGeo,
          secMat,
          [side * 0.072, -0.175, chestRz * 1.18],
          [-0.08, side * 0.18, side * -0.22],
        );
      });
      break;
    }
    case 'long_wrinkled_shirt': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY,
        botY: -0.15,
        topRx: chestRx * 1.14,
        topRz: chestRz * 1.12,
        midRx: chestRx * 1.18,
        midRz: chestRz * 1.16,
        botRx: chestRx * 1.22,
        botRz: chestRz * 1.2,
        sineAmp: 0.014,
        noiseAmp: 0.01,
      });
      buildLooseSleeve(rig, mat, 'long', 1.18 * topFit, 0.011);
      addOpenCollar(rig.chest, mat, false);
      // Full long heavily wrinkled Verlet cloth dropping below knees
      const drapeCloth = new VerletClothMesh(rig.chest, mat, {
        cols: 28,
        rows: 16,
        height: 0.72,
        wrapAround: true,
        topRadiusX: chestRx * 1.18,
        topRadiusZ: chestRz * 1.16,
        bottomRadiusX: hipRx * 1.65,
        bottomRadiusZ: hipRz * 1.55,
        pleatCount: 11,
        pleatAmp: 0.016,
        wrinkleAmp: 0.012,
        windFactor: 1.3,
        selfCollision: true,
        selfCollisionRadius: 0.038,
        iterations: 5,
        anchorLocalOffset: new THREE.Vector3(0, -0.12, 0),
        colliders,
      });
      clothManager.add(drapeCloth);
      break;
    }
    case 'oversized_tshirt': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY - 0.005,
        botY: -0.26,
        topRx: chestRx * 1.2,
        topRz: chestRz * 1.2,
        midRx: chestRx * 1.25,
        midRz: chestRz * 1.25,
        botRx: hipRx * 1.3,
        botRz: hipRz * 1.28,
        sineAmp: 0.012,
        noiseAmp: 0.007,
        flareBottom: 0.018,
      });
      buildLooseSleeve(rig, mat, 'elbow', 1.28 * topFit, 0.01);
      // Soft Verlet lower hem band
      const hemCloth = new VerletClothMesh(rig.chest, mat, {
        cols: 22,
        rows: 6,
        height: 0.16,
        wrapAround: true,
        topRadiusX: hipRx * 1.26,
        topRadiusZ: hipRz * 1.25,
        bottomRadiusX: hipRx * 1.38,
        bottomRadiusZ: hipRz * 1.34,
        pleatCount: 8,
        pleatAmp: 0.009,
        windFactor: 0.9,
        anchorLocalOffset: new THREE.Vector3(0, -0.24, 0),
        colliders,
      });
      clothManager.add(hemCloth);
      break;
    }
    case 'short_sleeve_wide_tee': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY - 0.008,
        botY: -0.29,
        topRx: chestRx * 1.12,
        topRz: chestRz * 1.12,
        midRx: chestRx * 1.15,
        midRz: chestRz * 1.15,
        botRx: hipRx * 1.2,
        botRz: hipRz * 1.18,
        sineAmp: 0.01,
        noiseAmp: 0.008,
      });
      buildLooseSleeve(rig, mat, 'short', 1.18 * topFit, 0.009);
      break;
    }
    case 'long_sleeve_wide_tee': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY - 0.006,
        botY: -0.32,
        topRx: chestRx * 1.12,
        topRz: chestRz * 1.12,
        midRx: chestRx * 1.16,
        midRz: chestRz * 1.15,
        botRx: hipRx * 1.2,
        botRz: hipRz * 1.18,
        sineAmp: 0.01,
        noiseAmp: 0.008,
      });
      buildLooseSleeve(rig, mat, 'extra_long', 1.22 * topFit, 0.012);
      break;
    }
    case 'oversized_hoodie': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY + 0.012,
        botY: -0.28,
        topRx: chestRx * 1.22,
        topRz: chestRz * 1.22,
        midRx: chestRx * 1.26,
        midRz: chestRz * 1.26,
        botRx: hipRx * 1.24,
        botRz: hipRz * 1.24,
        sineAmp: 0.012,
        noiseAmp: 0.009,
      });
      buildLooseSleeve(rig, mat, 'long', 1.28 * topFit, 0.012, secMat);
      addHood(rig.chest, mat, 'large', chestRz * 1.24);
      // Soft contoured kangaroo pouch sharing exact hoodie fabric texture so seams blend smoothly
      const pouch = new THREE.BoxGeometry(0.168, 0.088, 0.028, 8, 4, 2);
      const pPos = pouch.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pPos.count; i++) {
        const px = pPos.getX(i);
        const py = pPos.getY(i);
        const pz = pPos.getZ(i);
        const xNorm = Math.abs(px) / 0.084;
        const yNorm = py / 0.044;
        const topTaper = yNorm > 0 ? THREE.MathUtils.lerp(1.0, 0.82, yNorm) : 1.0;
        const nextX = px * topTaper;
        const wrapBack = xNorm * xNorm * 0.018;
        const frontPillow = pz > 0 ? (1 - xNorm * xNorm * 0.65) * (1 - yNorm * yNorm * 0.35) * 0.008 : 0;
        const nextZ = pz - wrapBack + frontPillow;
        pPos.setXYZ(i, nextX, py, nextZ);
      }
      pouch.computeVertexNormals();
      applyFoldDisplacement(pouch, { noiseAmp: 0.0022, sineAmp: 0.0014 });
      const pouchMat = mat.clone();
      if (pouchMat instanceof THREE.MeshStandardMaterial || pouchMat instanceof THREE.MeshPhysicalMaterial) {
        pouchMat.color = pouchMat.color.clone().multiplyScalar(0.95);
        pouchMat.roughness = 0.92;
      }
      addGarmentMesh(rig.chest, pouch, pouchMat, [0, -0.194, chestRz * 1.21], [-0.04, 0, 0]);
      // Soft snug sweatshirt bottom rib band (gentle taper so no stiff boxy skirt curtain)
      const rib = new VerletClothMesh(rig.chest, mat, {
        cols: 20,
        rows: 4,
        height: 0.085,
        wrapAround: true,
        topRadiusX: hipRx * 1.2,
        topRadiusZ: hipRz * 1.2,
        bottomRadiusX: hipRx * 1.15,
        bottomRadiusZ: hipRz * 1.15,
        pleatCount: 6,
        pleatAmp: 0.004,
        windFactor: 0.65,
        anchorLocalOffset: new THREE.Vector3(0, -0.258, 0),
        colliders,
      });
      clothManager.add(rib);
      break;
    }
    case 'cropped_wide_hoodie': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY + 0.008,
        botY: -0.145,
        topRx: chestRx * 1.18,
        topRz: chestRz * 1.18,
        midRx: chestRx * 1.22,
        midRz: chestRz * 1.22,
        botRx: chestRx * 1.24,
        botRz: chestRz * 1.22,
        sineAmp: 0.011,
        noiseAmp: 0.008,
        flareBottom: 0.016,
      });
      buildLooseSleeve(rig, mat, 'long', 1.22 * topFit, 0.01, secMat);
      addHood(rig.chest, mat, 'normal');
      break;
    }
    case 'wide_denim_jacket': {
      // Clean white inner tee visible inside open denim jacket
      const teeMat = createWardrobeFabricMaterial({ id: 't', labelAr: '', primary: '#f4f6fa' }, 'cotton');
      buildLooseTorsoShell(rig, teeMat, {
        topY: baseTopY - 0.01,
        botY: -0.3,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.95,
        midRz: chestRz * 0.95,
        botRx: hipRx * 0.96,
        botRz: hipRz * 0.96,
        sineAmp: 0.005,
      });
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY + 0.004,
        botY: -0.29,
        topRx: chestRx * 1.16,
        topRz: chestRz * 1.16,
        midRx: chestRx * 1.18,
        midRz: chestRz * 1.18,
        botRx: hipRx * 1.18,
        botRz: hipRz * 1.18,
        openFrontAngle: 0.36,
        sineAmp: 0.01,
        noiseAmp: 0.008,
      });
      buildLooseSleeve(rig, mat, 'long', 1.22 * topFit, 0.01);
      addOpenCollar(rig.chest, mat, true);
      // Chest flap pockets
      [-1, 1].forEach((side) => {
        const pk = new THREE.BoxGeometry(0.064, 0.072, 0.016);
        addGarmentMesh(rig.chest, pk, secMat, [side * 0.088, 0.02, chestRz * 1.18], [0, side * 0.25, 0]);
      });
      break;
    }
    case 'cropped_leather_jacket': {
      const teeMat = createWardrobeFabricMaterial({ id: 't', labelAr: '', primary: '#f1f5f9' }, 'cotton');
      buildLooseTorsoShell(rig, teeMat, {
        topY: baseTopY - 0.015,
        botY: -0.24,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.95,
        midRz: chestRz * 0.95,
        botRx: hipRx * 0.95,
        botRz: hipRz * 0.95,
      });
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY + 0.002,
        botY: -0.17,
        topRx: chestRx * 1.15,
        topRz: chestRz * 1.15,
        midRx: chestRx * 1.16,
        midRz: chestRz * 1.16,
        botRx: chestRx * 1.14,
        botRz: chestRz * 1.14,
        openFrontAngle: 0.32,
        sineAmp: 0.008,
        noiseAmp: 0.005,
      });
      buildLooseSleeve(rig, mat, 'long', 1.18 * topFit, 0.008);
      addOpenCollar(rig.chest, mat, true);
      // Metallic zipper rails
      [-1, 1].forEach((side) => {
        const zip = new THREE.BoxGeometry(0.009, 0.32, 0.012);
        const zipMat = new THREE.MeshStandardMaterial({ color: '#d4d9e2', metalness: 0.9, roughness: 0.25 });
        addGarmentMesh(rig.chest, zip, zipMat, [side * 0.044, -0.01, chestRz * 1.18], [0, side * 0.22, 0]);
      });
      break;
    }
    case 'puffer_jacket': {
      // Solid inner quilted lining shell so zero bare skin shows between down baffles
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY + 0.008,
        botY: -0.275,
        topRx: chestRx * 1.12,
        topRz: chestRz * 1.14,
        midRx: chestRx * 1.16,
        midRz: chestRz * 1.18,
        botRx: hipRx * 1.16,
        botRz: hipRz * 1.16,
        sineAmp: 0.004,
        noiseAmp: 0.003,
      });
      // Sculpted stacked puffy horizontal down baffles
      addPufferRings(rig.chest, mat, 0.125, -0.245, chestRx * 1.14, chestRz * 1.18, 6);
      // High puffy stand collar
      const collar = new THREE.TorusGeometry(0.092, 0.032, 12, 22);
      addGarmentMesh(rig.chest, collar, mat, [0, 0.175, -0.006], [Math.PI / 2, 0, 0]);
      // Puffy ring sleeves
      ([1, -1] as const).forEach((side) => {
        const upper = side === 1 ? rig.leftUpperArm : rig.rightUpperArm;
        const lower = side === 1 ? rig.leftLowerArm : rig.rightLowerArm;
        for (let i = 0; i < 4; i++) {
          const r = new THREE.TorusGeometry(0.056 * topFit, 0.025 * Math.min(1.08, topFit), 10, 16);
          addGarmentMesh(upper, r, mat, [0, -0.02 - i * 0.068, 0], [Math.PI / 2, 0, 0]);
        }
        for (let i = 0; i < 3; i++) {
          const r = new THREE.TorusGeometry(0.05 * topFit, 0.022 * Math.min(1.08, topFit), 10, 16);
          addGarmentMesh(lower, r, mat, [0, -0.03 - i * 0.068, 0], [Math.PI / 2, 0, 0]);
        }
      });
      break;
    }
    case 'oversized_long_blazer': {
      const innerMat = createWardrobeFabricMaterial({ id: 't', labelAr: '', primary: '#f4f6fa' }, 'cotton');
      buildLooseTorsoShell(rig, innerMat, {
        topY: baseTopY - 0.015,
        botY: -0.28,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.94,
        midRz: chestRz * 0.94,
        botRx: hipRx * 0.94,
        botRz: hipRz * 0.94,
      });
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY + 0.008,
        botY: -0.46,
        topRx: chestRx * 1.18,
        topRz: chestRz * 1.14,
        midRx: chestRx * 1.18,
        midRz: chestRz * 1.14,
        botRx: hipRx * 1.32,
        botRz: hipRz * 1.24,
        openFrontAngle: 0.3,
        sineAmp: 0.01,
        noiseAmp: 0.005,
        flareBottom: 0.022,
      });
      buildLooseSleeve(rig, mat, 'long', 1.18 * topFit, 0.008);
      addOpenCollar(rig.chest, mat, true);
      break;
    }
    case 'striped_wide_shirt':
    case 'plaid_wide_shirt': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY,
        botY: -0.34,
        topRx: chestRx * 1.1,
        topRz: chestRz * 1.1,
        midRx: chestRx * 1.14,
        midRz: chestRz * 1.14,
        botRx: hipRx * 1.2,
        botRz: hipRz * 1.2,
        sineAmp: 0.011,
        noiseAmp: 0.006,
      });
      buildLooseSleeve(rig, mat, 'long', 1.18 * topFit, 0.01);
      addOpenCollar(rig.chest, mat, false);
      addFrontButtons(rig.chest, '#e5e7eb', 5, 0.11, -0.26, chestRz * 1.12);
      break;
    }
    case 'wide_crop_top': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY - 0.01,
        botY: -0.125,
        topRx: chestRx * 1.07,
        topRz: chestRz * 1.1,
        midRx: chestRx * 1.11,
        midRz: chestRz * 1.14,
        botRx: chestRx * 1.1,
        botRz: chestRz * 1.1,
        sineAmp: 0.007,
        noiseAmp: 0.004,
        flareBottom: 0.008,
      });
      buildLooseSleeve(rig, mat, 'short', 1.14 * topFit, 0.008);
      break;
    }
    case 'strap_top_layered': {
      // Base white long-sleeve shirt underneath
      const whiteShirtMat = createWardrobeFabricMaterial(
        { id: 'w', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
        'cotton',
      );
      buildLooseTorsoShell(rig, whiteShirtMat, {
        topY: baseTopY - 0.005,
        botY: -0.31,
        topRx: chestRx * 1.0,
        topRz: chestRz * 1.0,
        midRx: chestRx * 1.02,
        midRz: chestRz * 1.02,
        botRx: hipRx * 1.06,
        botRz: hipRz * 1.06,
        sineAmp: 0.007,
      });
      buildLooseSleeve(rig, whiteShirtMat, 'long', 1.12 * topFit, 0.007);
      // Outer loose camisole strap top hovering clearly above shirt
      buildLooseTorsoShell(rig, mat, {
        topY: 0.075,
        botY: -0.18,
        topRx: chestRx * 1.12,
        topRz: chestRz * 1.12,
        midRx: chestRx * 1.16,
        midRz: chestRz * 1.16,
        botRx: hipRx * 1.22,
        botRz: hipRz * 1.2,
        sineAmp: 0.012,
        flareBottom: 0.02,
      });
      [-1, 1].forEach((side) => {
        const strap = new THREE.BoxGeometry(0.016, 0.14, 0.14);
        addGarmentMesh(rig.chest, strap, mat, [side * 0.088, 0.12, 0.01], [0, 0, side * 0.05]);
      });
      break;
    }
    case 'short_puffy_dress': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY - 0.015,
        botY: -0.22,
        topRx: chestRx * 1.04,
        topRz: chestRz * 1.06,
        midRx: chestRx * 1.0,
        midRz: chestRz * 1.02,
        botRx: hipRx * 1.05,
        botRz: hipRz * 1.05,
        sineAmp: 0.008,
      });
      buildLooseSleeve(rig, mat, 'cap', 1.32 * topFit, 0.012);
      // Full puffy dynamic Verlet dress skirt above knees
      const skirtCloth = new VerletClothMesh(rig.hips, mat, {
        cols: 28,
        rows: 12,
        height: 0.46,
        wrapAround: true,
        topRadiusX: hipRx * 1.04,
        topRadiusZ: hipRz * 1.04,
        bottomRadiusX: hipRx * 2.2,
        bottomRadiusZ: hipRz * 2.05,
        pleatCount: 14,
        pleatAmp: 0.022,
        wrinkleAmp: 0.008,
        windFactor: 1.35,
        anchorLocalOffset: new THREE.Vector3(0, 0.13, 0),
        colliders,
      });
      clothManager.add(skirtCloth);
      break;
    }
    case 'long_flowing_dress': {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY - 0.015,
        botY: -0.22,
        topRx: chestRx * 1.02,
        topRz: chestRz * 1.04,
        midRx: chestRx * 1.0,
        midRz: chestRz * 1.02,
        botRx: hipRx * 1.06,
        botRz: hipRz * 1.06,
        sineAmp: 0.008,
      });
      buildLooseSleeve(rig, mat, 'short', 1.18 * topFit, 0.009);
      const longSkirt = new VerletClothMesh(rig.hips, mat, {
        cols: 30,
        rows: 16,
        height: 0.94,
        wrapAround: true,
        topRadiusX: hipRx * 1.06,
        topRadiusZ: hipRz * 1.06,
        bottomRadiusX: hipRx * 2.35,
        bottomRadiusZ: hipRz * 2.2,
        pleatCount: 14,
        pleatAmp: 0.024,
        wrinkleAmp: 0.01,
        windFactor: 1.4,
        selfCollision: true,
        selfCollisionRadius: 0.04,
        floorY: 0.025,
        anchorLocalOffset: new THREE.Vector3(0, 0.13, 0),
        colliders,
      });
      clothManager.add(longSkirt);
      break;
    }
    case 'short_pleated_skirt': {
      // Paired simple fitted top in secondary contrast color
      buildLooseTorsoShell(rig, secMat, {
        topY: baseTopY - 0.015,
        botY: -0.22,
        topRx: chestRx * 1.04,
        topRz: chestRz * 1.04,
        midRx: chestRx * 1.02,
        midRz: chestRz * 1.02,
        botRx: hipRx * 1.04,
        botRz: hipRz * 1.04,
        sineAmp: 0.007,
      });
      buildLooseSleeve(rig, secMat, 'short', 1.12 * topFit, 0.007);
      const miniSkirt = new VerletClothMesh(rig.hips, mat, {
        cols: 28,
        rows: 10,
        height: 0.4,
        wrapAround: true,
        topRadiusX: hipRx * 1.06,
        topRadiusZ: hipRz * 1.06,
        bottomRadiusX: hipRx * 1.95,
        bottomRadiusZ: hipRz * 1.85,
        pleatCount: 16,
        pleatAmp: 0.02,
        windFactor: 1.3,
        anchorLocalOffset: new THREE.Vector3(0, 0.13, 0),
        colliders,
      });
      clothManager.add(miniSkirt);
      break;
    }
    case 'long_wide_skirt': {
      buildLooseTorsoShell(rig, secMat, {
        topY: baseTopY - 0.015,
        botY: -0.22,
        topRx: chestRx * 1.04,
        topRz: chestRz * 1.04,
        midRx: chestRx * 1.02,
        midRz: chestRz * 1.02,
        botRx: hipRx * 1.04,
        botRz: hipRz * 1.04,
        sineAmp: 0.007,
      });
      buildLooseSleeve(rig, secMat, 'short', 1.12 * topFit, 0.007);
      const maxiSkirt = new VerletClothMesh(rig.hips, mat, {
        cols: 30,
        rows: 16,
        height: 0.92,
        wrapAround: true,
        topRadiusX: hipRx * 1.06,
        topRadiusZ: hipRz * 1.06,
        bottomRadiusX: hipRx * 2.25,
        bottomRadiusZ: hipRz * 2.1,
        pleatCount: 14,
        pleatAmp: 0.022,
        wrinkleAmp: 0.009,
        windFactor: 1.35,
        selfCollision: true,
        floorY: 0.025,
        anchorLocalOffset: new THREE.Vector3(0, 0.13, 0),
        colliders,
      });
      clothManager.add(maxiSkirt);
      break;
    }
    case 'wide_denim_overalls':
    case 'short_wide_overalls': {
      // Base white tee underneath
      buildLooseTorsoShell(rig, secMat, {
        topY: baseTopY - 0.01,
        botY: -0.28,
        topRx: chestRx * 1.02,
        topRz: chestRz * 1.02,
        midRx: chestRx * 1.02,
        midRz: chestRz * 1.02,
        botRx: hipRx * 1.04,
        botRz: hipRz * 1.04,
      });
      buildLooseSleeve(rig, secMat, 'short', 1.14 * topFit, 0.007);
      // Front bib + wide straps + buttons + chest pocket
      const bib = new THREE.BoxGeometry(0.19, 0.24, 0.036);
      applyFoldDisplacement(bib, { sineAmp: 0.005, noiseAmp: 0.004 });
      addGarmentMesh(rig.chest, bib, mat, [0, -0.1, chestRz * 1.0]);
      const bibPocket = new THREE.BoxGeometry(0.088, 0.072, 0.018);
      addGarmentMesh(rig.chest, bibPocket, mat, [0, -0.06, chestRz * 1.18]);
      [-1, 1].forEach((side) => {
        const strap = new THREE.BoxGeometry(0.034, 0.28, 0.19);
        addGarmentMesh(rig.chest, strap, mat, [side * 0.078, 0.05, 0.01], [0.06, 0, 0]);
        const btn = new THREE.CylinderGeometry(0.01, 0.01, 0.01, 10);
        addGarmentMesh(
          rig.chest,
          btn,
          new THREE.MeshStandardMaterial({ color: '#e4b846', metalness: 0.85, roughness: 0.25 }),
          [side * 0.072, -0.005, chestRz * 1.15],
          [Math.PI / 2, 0, 0],
        );
      });
      // Overalls hip waist & legs
      buildPantsBase(
        rig,
        mat,
        hw,
        id === 'short_wide_overalls' ? 'knee' : 'full',
        1.32 * topFit,
        1.28 * topFit,
        0.01,
        { bottomFit: topFit },
      );
      break;
    }
    default: {
      buildLooseTorsoShell(rig, mat, {
        topY: baseTopY,
        botY: -0.32,
        topRx: chestRx * 1.15,
        topRz: chestRz * 1.15,
        midRx: chestRx * 1.18,
        midRz: chestRz * 1.18,
        botRx: hipRx * 1.2,
        botRz: hipRz * 1.2,
      });
      buildLooseSleeve(rig, mat, 'long', 1.2 * topFit, 0.01);
    }
  }
}

type PantLen = 'short' | 'knee' | 'below_knee' | 'cropped' | 'full';

function buildPantsBase(
  rig: HumanoidSkeletonRig,
  mat: THREE.Material,
  hw: number,
  lengthKind: PantLen,
  thighOversize: number,
  calfOversize: number,
  foldAmp: number,
  opts?: {
    balloonCuff?: boolean;
    highWaist?: boolean;
    sideStripeColor?: string;
    stripeColorOpt?: WardrobeColorOption;
    stripeFabric?: FabricKind;
    cargoPockets?: 0 | 2 | 4;
    rippedKnee?: boolean;
    skinColor?: string;
    rolledCuff?: boolean;
    cuffColor?: string;
    bottomFit?: number;
  },
): void {
  const bIdx = rig.boneIndex;
  const root = getSkeletonRoot(rig);
  const hipWorldY = SKELETON_ANCHORS.hipRestY; // 0.94
  const hipJointWorldY = hipWorldY + SKELETON_ANCHORS.hipJointDropY; // 0.895
  const kneeWorldY = hipJointWorldY + SKELETON_ANCHORS.upperLegLenY; // 0.46
  const ankleWorldY = kneeWorldY + SKELETON_ANCHORS.lowerLegLenY; // 0.05
  const bFit = opts?.bottomFit ?? 1.0;
  // Prevent narrow masculine hipWidth or tight fit slider from collapsing pants inside VRM legs/waist
  const hwSafe = Math.max(hw, 0.98);

  const rThighTop = Math.max(0.073 * thighOversize * hwSafe, 0.086);
  const rThighBot = Math.max(0.069 * thighOversize * hwSafe, 0.08);
  const legOuterAnchorX = Math.max(rig.hipJointX, 0.084 * hwSafe * 0.96);

  // 1. Continuous SkinnedMesh pelvis / waistband sized with smooth side flow into legs
  const waistTopWorldY = hipWorldY + (opts?.highWaist ? 0.18 : 0.118);
  const wRxBase = Math.max(0.134 * hwSafe * Math.min(thighOversize, 1.24) * 0.97 * bFit, 0.152);
  // Blend lower hip width closer to combined thigh outer edge so there is zero sharp horizontal shelf
  const combinedHipOuterX = legOuterAnchorX + rThighTop * 0.88;
  const wRxHip = Math.max(wRxBase, THREE.MathUtils.lerp(wRxBase, combinedHipOuterX, 0.62));
  const wRx = wRxBase;
  const wRz = Math.max(0.106 * Math.min(thighOversize, 1.22) * 0.97 * bFit, 0.12);
  const pelvisRings: LoftRing[] = [
    { x: 0, y: hipJointWorldY - 0.004, z: 0, rx: wRxHip * 0.82, rz: wRz * 0.82, weights: [[bIdx.Hips, 1]] },
    { x: 0, y: hipJointWorldY + 0.022, z: 0, rx: wRxHip * 0.94, rz: wRz * 0.92, pleatAmp: foldAmp * 0.05, pleatCount: 6, weights: [[bIdx.Hips, 1]] },
    { x: 0, y: hipWorldY + 0.022, z: 0, rx: wRxHip * 0.985, rz: wRz * 0.965, pleatAmp: foldAmp * 0.1, pleatCount: 6, weights: [[bIdx.Hips, 0.92], [bIdx.Spine, 0.08]] },
    { x: 0, y: hipWorldY + 0.058, z: 0, rx: THREE.MathUtils.lerp(wRxHip, wRx * 0.94, 0.56), rz: wRz * 0.97, pleatAmp: foldAmp * 0.1, pleatCount: 6, weights: [[bIdx.Hips, 0.8], [bIdx.Spine, 0.2]] },
    { x: 0, y: THREE.MathUtils.lerp(hipWorldY + 0.06, waistTopWorldY, 0.58), z: 0, rx: wRx * 0.945, rz: wRz * 0.965, pleatAmp: foldAmp * 0.06, pleatCount: 6, weights: [[bIdx.Hips, 0.7], [bIdx.Spine, 0.3]] },
    { x: 0, y: waistTopWorldY, z: 0, rx: wRx * 0.935, rz: wRz * 0.96, weights: [[bIdx.Hips, 0.62], [bIdx.Spine, 0.38]] },
  ];
  const waistGeo = createLoftedSkinnedGeometry(pelvisRings, {
    radialSegments: 28,
    capBottom: false,
    hemThickness: 0.005,
    hemDepth: 0.01,
  });
  root.add(bindMeshToSkeleton(waistGeo, mat, rig, true));

  if (opts?.highWaist) {
    const band = new THREE.TorusGeometry(wRx * 0.98, 0.014, 8, 24);
    band.scale(1.0, wRz / wRx, 1.0);
    addGarmentMesh(rig.hips, band, mat, [0, waistTopWorldY - hipWorldY - 0.013, 0], [Math.PI / 2, 0, 0]);
  }

  // 2. Continuous multi-bone SkinnedMesh trouser legs (Hips -> UpperLeg -> LowerLeg -> Foot)
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * legOuterAnchorX;
    const uLeg = side === 1 ? rig.leftUpperLeg : rig.rightUpperLeg;
    const lLeg = side === 1 ? rig.leftLowerLeg : rig.rightLowerLeg;
    const bUl = bIdx[`${pfx}UpperLeg`];
    const bLl = bIdx[`${pfx}LowerLeg`];
    const bFt = bIdx[`${pfx}Foot`];

    const legRings: LoftRing[] = [
      // Seamless upper-hip tuck merged softly inside pelvis silhouette with zero step shelf
      { x: lx * 0.72, y: hipWorldY + 0.052, z: 0, rx: rThighTop * 0.96, rz: rThighTop * 0.96, weights: [[bIdx.Hips, 0.92], [bUl, 0.08]] },
      { x: lx * 0.94, y: hipJointWorldY + 0.02, z: 0, rx: rThighTop * 0.99, rz: rThighTop * 1.02, pleatAmp: foldAmp * 0.24, pleatCount: 6, weights: [[bIdx.Hips, 0.48], [bUl, 0.52]] },
      { x: lx, y: hipJointWorldY - 0.12, z: 0, rx: rThighTop * 1.0, rz: rThighTop * 1.02, pleatAmp: foldAmp * 0.56, pleatCount: 7, weights: [[bIdx.Hips, 0.08], [bUl, 0.92]] },
    ];

    let rMid = rThighBot;
    let rBot = rThighBot;
    let flare = 1.0;

    if (lengthKind === 'short') {
      const shortEndY = hipJointWorldY - 0.275;
      legRings.push(
        { x: lx, y: shortEndY, z: 0, rx: rThighBot * 1.08, rz: rThighBot * 1.08, pleatAmp: foldAmp * 0.72, pleatCount: 7, weights: [[bUl, 1]] },
      );
    } else if (lengthKind === 'knee') {
      legRings.push(
        { x: lx, y: kneeWorldY + 0.035, z: 0, rx: rThighBot * 1.06, rz: rThighBot * 1.06, pleatAmp: foldAmp * 0.72, pleatCount: 7, weights: [[bUl, 0.88], [bLl, 0.12]] },
      );
    } else {
      const lowerEndY =
        lengthKind === 'below_knee'
          ? kneeWorldY - 0.165
          : lengthKind === 'cropped'
            ? ankleWorldY + 0.095
            : ankleWorldY + 0.015;
      rBot = opts?.balloonCuff
        ? Math.max(rThighBot * 0.62, 0.064)
        : Math.max(0.064 * calfOversize, 0.068);
      rMid = opts?.balloonCuff
        ? Math.max(0.092 * calfOversize, 0.084)
        : Math.max(rThighBot * 1.0, rBot * 1.05, 0.078);
      flare = calfOversize > 1.3 ? 1.08 : 1.02;

      legRings.push(
        { x: lx, y: (hipJointWorldY + kneeWorldY) * 0.5, z: 0, rx: rThighBot * 1.01, rz: rThighBot * 1.04, pleatAmp: foldAmp * 0.65, pleatCount: 7, weights: [[bUl, 1]] },
        { x: lx, y: kneeWorldY + 0.038, z: 0, rx: rThighBot * 1.02, rz: rThighBot * 1.06, pleatAmp: foldAmp * 0.72, pleatCount: 7, weights: [[bUl, 0.66], [bLl, 0.34]] },
        { x: lx, y: kneeWorldY - 0.025, z: 0, rx: rThighBot * 1.02, rz: rThighBot * 1.06, pleatAmp: foldAmp * 0.72, pleatCount: 7, weights: [[bUl, 0.34], [bLl, 0.66]] },
      );

      if (opts?.balloonCuff) {
        legRings.push(
          { x: lx, y: THREE.MathUtils.lerp(kneeWorldY, lowerEndY, 0.42), z: 0, rx: rMid * 1.04, rz: rMid * 1.05, pleatAmp: foldAmp * 0.92, pleatCount: 8, weights: [[bLl, 1]] },
          { x: lx, y: THREE.MathUtils.lerp(kneeWorldY, lowerEndY, 0.78), z: 0, rx: rMid * 0.94, rz: rMid * 0.95, pleatAmp: foldAmp * 0.82, pleatCount: 9, weights: [[bLl, 1]] },
          { x: lx, y: lowerEndY, z: 0, rx: rBot, rz: rBot, weights: [[bLl, 0.82], [bFt, 0.18]] },
        );
      } else {
        const midY = (kneeWorldY + lowerEndY) * 0.5;
        legRings.push(
          { x: lx, y: midY, z: 0, rx: rMid, rz: rMid * 1.05, pleatAmp: foldAmp * 0.72, pleatCount: 8, weights: [[bLl, 1]] },
          { x: lx, y: lowerEndY, z: 0, rx: rBot * flare, rz: rBot * flare * 1.02, pleatAmp: foldAmp * 0.82, pleatCount: 8, weights: [[bLl, lengthKind === 'full' ? 0.88 : 1], [bFt, lengthKind === 'full' ? 0.12 : 0]] },
        );
      }
    }

    const legGeo = createLoftedSkinnedGeometry(legRings, {
      radialSegments: 24,
      hemThickness: 0.005,
      hemDepth: 0.01,
    });
    // Use UV-baked athletic side stripe material on outer edge of leg (zero floating boxes!)
    const sideStr: 'left' | 'right' = side === 1 ? 'left' : 'right';
    const legMat =
      opts?.sideStripeColor && opts.stripeColorOpt && opts.stripeFabric
        ? tagWardrobeMaterial(
            createWardrobeFabricMaterial(opts.stripeColorOpt, opts.stripeFabric, {
              sideStripe: { color: opts.sideStripeColor, side: sideStr },
            }),
            'bottom',
            'primary',
            opts.stripeFabric,
            { sideStripeSide: sideStr },
          )
        : mat;
    root.add(bindMeshToSkeleton(legGeo, legMat, rig, true));

    // Sculpted beveled cargo pockets flush with outer thigh/calf contour (no raw boxy blocks)
    if (opts?.cargoPockets && opts.cargoPockets >= 2) {
      const makeCargoPocket = (
        parentBone: THREE.Object3D,
        widthZ: number,
        heightY: number,
        depthX: number,
        posX: number,
        posY: number,
        posZ: number,
      ) => {
        const hwZ = widthZ * 0.5;
        const hhY = heightY * 0.5;
        const r = Math.min(0.012, hwZ * 0.3, hhY * 0.3);
        const bodyShape = new THREE.Shape();
        bodyShape.moveTo(-hwZ + r, -hhY);
        bodyShape.lineTo(hwZ - r, -hhY);
        bodyShape.quadraticCurveTo(hwZ, -hhY, hwZ, -hhY + r);
        bodyShape.lineTo(hwZ, hhY - r * 0.4);
        bodyShape.lineTo(-hwZ, hhY - r * 0.4);
        bodyShape.lineTo(-hwZ, -hhY + r);
        bodyShape.quadraticCurveTo(-hwZ, -hhY, -hwZ + r, -hhY);

        const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
          depth: depthX,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.004,
          bevelSegments: 2,
        });
        bodyGeo.center();
        bodyGeo.rotateY(side === 1 ? Math.PI / 2 : -Math.PI / 2);
        applyFoldDisplacement(bodyGeo, { noiseAmp: 0.0018 });
        addGarmentMesh(parentBone, bodyGeo, mat, [posX, posY, posZ]);

        // Angled beveled pocket flap
        const flapH = heightY * 0.3;
        const flapShape = new THREE.Shape();
        flapShape.moveTo(-hwZ - 0.003, -flapH * 0.3);
        flapShape.lineTo(0, -flapH * 0.55);
        flapShape.lineTo(hwZ + 0.003, -flapH * 0.3);
        flapShape.lineTo(hwZ + 0.003, flapH * 0.5);
        flapShape.lineTo(-hwZ - 0.003, flapH * 0.5);
        flapShape.closePath();

        const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
          depth: depthX * 0.32,
          bevelEnabled: true,
          bevelThickness: 0.0035,
          bevelSize: 0.0025,
          bevelSegments: 2,
        });
        flapGeo.center();
        flapGeo.rotateY(side === 1 ? Math.PI / 2 : -Math.PI / 2);
        addGarmentMesh(parentBone, flapGeo, mat, [
          posX + side * (depthX * 0.5 + 0.003),
          posY + hhY - flapH * 0.38,
          posZ,
        ]);
      };

      makeCargoPocket(uLeg, 0.078, 0.108, 0.018, side * (rThighTop - 0.002), -0.22, 0.002);
      if (opts.cargoPockets === 4) {
        makeCargoPocket(lLeg, 0.068, 0.09, 0.016, side * (rThighBot - 0.002), -0.105, 0.01);
      }
    }

    if (opts?.rippedKnee && (lengthKind === 'below_knee' || lengthKind === 'cropped' || lengthKind === 'full')) {
      const skinHint = new THREE.MeshStandardMaterial({
        color: opts.skinColor ?? '#f2cfb8',
        roughness: 0.88,
      });
      const ripR = rThighBot * 1.055;
      const ripGeo = new THREE.CylinderGeometry(ripR, ripR, 0.038, 12, 1, true, -0.34, 0.68);
      addGarmentMesh(lLeg, ripGeo, skinHint, [0, -0.015, 0]);
      const threadMat = new THREE.MeshStandardMaterial({ color: '#eef2f7', roughness: 0.92 });
      for (let t = -1; t <= 1; t++) {
        const thr = new THREE.CylinderGeometry(ripR + 0.002, ripR + 0.002, 0.0038, 12, 1, true, -0.36, 0.72);
        addGarmentMesh(lLeg, thr, threadMat, [0, -0.015 + t * 0.011, 0]);
      }
    }

    if (opts?.rolledCuff && (lengthKind === 'below_knee' || lengthKind === 'cropped' || lengthKind === 'full')) {
      const lLen = lengthKind === 'below_knee' ? 0.165 : lengthKind === 'cropped' ? 0.315 : 0.395;
      const cuffR = opts?.balloonCuff ? rBot : rBot * flare;
      const cuffMat = opts.cuffColor
        ? new THREE.MeshStandardMaterial({ color: opts.cuffColor, roughness: 0.85 })
        : mat;
      const cuff = new THREE.TorusGeometry(cuffR + 0.004, 0.012, 10, 20);
      addGarmentMesh(lLeg, cuff, cuffMat, [0, -lLen + 0.008, 0], [Math.PI / 2, 0, 0]);
    }
  });
}

export function buildKarinBottom(
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  wardrobe: KarinWardrobeSelection,
  clothManager: ClothSimulationManager,
  colliders: ClothBodyCollider[],
): void {
  const topItem = findWardrobeItem('tops', wardrobe.topId);
  // Dresses and overalls supply their own lower garment silhouette
  if (topItem?.isDressOrFull) return;

  const item = findWardrobeItem('bottoms', wardrobe.bottomId);
  if (!item) return;
  const colOpt = resolveWardrobeColor(item, wardrobe.bottomColorId);
  const hw = config.hipWidth;
  const bf = getWardrobeFitScale(wardrobe, 'bottoms');
  if (isDesignerBottomId(item.id)) {
    buildDesignerBottomGarment(item.id, rig, config, colOpt, item.fabric, wardrobe);
    return;
  }

  const mat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(colOpt, item.fabric),
    'bottom',
    'primary',
    item.fabric,
  );

  switch (item.id) {
    case 'balloon_cuff_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.38 * bf, 1.48 * bf, 0.012, { balloonCuff: true, bottomFit: bf });
      break;
    case 'wide_knee_shorts': {
      buildPantsBase(rig, mat, hw, 'knee', 1.34 * bf, 1.3 * bf, 0.01, { bottomFit: bf });
      // Light billowing hem ring cloth aligned cleanly to outer shorts leg shell
      const hwS = Math.max(hw, 0.98);
      ([1, -1] as const).forEach((side) => {
        const uLeg = side === 1 ? rig.leftUpperLeg : rig.rightUpperLeg;
        const cHem = new VerletClothMesh(uLeg, mat, {
          cols: 14,
          rows: 4,
          height: 0.14,
          wrapAround: true,
          topRadiusX: Math.max(0.098 * hwS * bf, 0.094),
          topRadiusZ: Math.max(0.098 * bf, 0.094),
          bottomRadiusX: Math.max(0.118 * hwS * bf, 0.112),
          bottomRadiusZ: Math.max(0.116 * bf, 0.11),
          pleatCount: 6,
          pleatAmp: 0.008,
          windFactor: 0.85,
          anchorLocalOffset: new THREE.Vector3(0, -0.26, 0),
          colliders,
        });
        clothManager.add(cHem);
      });
      break;
    }
    case 'below_knee_relaxed':
      buildPantsBase(rig, mat, hw, 'below_knee', 1.24 * bf, 1.2 * bf, 0.008, { bottomFit: bf });
      break;
    case 'classic_wide_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.28 * bf, 1.26 * bf, 0.009, { bottomFit: bf });
      break;
    case 'luxury_black_jeans':
      buildPantsBase(rig, mat, hw, 'full', 1.26 * bf, 1.24 * bf, 0.011, { bottomFit: bf });
      break;
    case 'cropped_wide_jeans':
      buildPantsBase(rig, mat, hw, 'cropped', 1.28 * bf, 1.26 * bf, 0.01, {
        rolledCuff: true,
        cuffColor: colOpt.secondary ?? '#b8cce0',
        bottomFit: bf,
      });
      break;
    case 'cargo_wide_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.36 * bf, 1.38 * bf, 0.011, { cargoPockets: 4, bottomFit: bf });
      break;
    case 'cargo_short_pants':
      buildPantsBase(rig, mat, hw, 'knee', 1.34 * bf, 1.3 * bf, 0.01, { cargoPockets: 2, bottomFit: bf });
      break;
    case 'super_wide_leg_pants': {
      buildPantsBase(rig, mat, hw, 'full', 1.48 * bf, 1.72 * bf, 0.014, { bottomFit: bf });
      // Soft Verlet wide leg cuffs swinging dynamically outside the skinned shin shell
      const hwS = Math.max(hw, 0.98);
      ([1, -1] as const).forEach((side) => {
        const lLeg = side === 1 ? rig.leftLowerLeg : rig.rightLowerLeg;
        const flare = new VerletClothMesh(lLeg, mat, {
          cols: 16,
          rows: 6,
          height: 0.24,
          wrapAround: true,
          topRadiusX: Math.max(0.112 * hwS * bf, 0.106),
          topRadiusZ: Math.max(0.114 * bf, 0.108),
          bottomRadiusX: Math.max(0.14 * hwS * bf, 0.132),
          bottomRadiusZ: Math.max(0.138 * bf, 0.13),
          pleatCount: 8,
          pleatAmp: 0.012,
          windFactor: 1.0,
          anchorLocalOffset: new THREE.Vector3(0, -0.18, 0),
          colliders,
        });
        clothManager.add(flare);
      });
      break;
    }
    case 'striped_track_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.32 * bf, 1.32 * bf, 0.01, {
        sideStripeColor: colOpt.secondary ?? '#f4f6fa',
        stripeColorOpt: colOpt,
        stripeFabric: item.fabric,
        bottomFit: bf,
      });
      break;
    case 'track_short_pants':
      buildPantsBase(rig, mat, hw, 'knee', 1.28 * bf, 1.25 * bf, 0.009, {
        sideStripeColor: '#f4f6fa',
        stripeColorOpt: colOpt,
        stripeFabric: item.fabric,
        bottomFit: bf,
      });
      break;
    case 'wide_long_jeans':
      buildPantsBase(rig, mat, hw, 'full', 1.34 * bf, 1.38 * bf, 0.011, { bottomFit: bf });
      break;
    case 'ripped_knee_wide_jeans':
      buildPantsBase(rig, mat, hw, 'full', 1.34 * bf, 1.36 * bf, 0.012, {
        rippedKnee: true,
        skinColor: config.skinColor,
        bottomFit: bf,
      });
      break;
    case 'light_fabric_wide_pants': {
      buildPantsBase(rig, mat, hw, 'full', 1.4 * bf, 1.56 * bf, 0.013, { bottomFit: bf });
      const hwS = Math.max(hw, 0.98);
      ([1, -1] as const).forEach((side) => {
        const lLeg = side === 1 ? rig.leftLowerLeg : rig.rightLowerLeg;
        const drape = new VerletClothMesh(lLeg, mat, {
          cols: 16,
          rows: 6,
          height: 0.26,
          wrapAround: true,
          topRadiusX: Math.max(0.104 * hwS * bf, 0.1),
          topRadiusZ: Math.max(0.106 * bf, 0.102),
          bottomRadiusX: Math.max(0.132 * hwS * bf, 0.126),
          bottomRadiusZ: Math.max(0.13 * bf, 0.124),
          pleatCount: 9,
          pleatAmp: 0.012,
          windFactor: 1.15,
          anchorLocalOffset: new THREE.Vector3(0, -0.17, 0),
          colliders,
        });
        clothManager.add(drape);
      });
      break;
    }
    case 'wide_denim_shorts':
      buildPantsBase(rig, mat, hw, 'knee', 1.3 * bf, 1.28 * bf, 0.01, {
        rolledCuff: true,
        cuffColor: '#b5cbe0',
        bottomFit: bf,
      });
      break;
    case 'wide_sport_shorts':
      buildPantsBase(rig, mat, hw, 'short', 1.34 * bf, 1.3 * bf, 0.008, { bottomFit: bf });
      break;
    case 'loose_leggings':
      buildPantsBase(rig, mat, hw, 'full', 1.22 * bf, 1.2 * bf, 0.008, { bottomFit: bf });
      break;
    case 'wide_below_knee_pants':
      buildPantsBase(rig, mat, hw, 'below_knee', 1.36 * bf, 1.36 * bf, 0.011, { bottomFit: bf });
      break;
    case 'high_waist_wide_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.38 * bf, 1.46 * bf, 0.011, { highWaist: true, bottomFit: bf });
      break;
    default:
      buildPantsBase(rig, mat, hw, 'full', 1.3 * bf, 1.3 * bf, 0.01, { bottomFit: bf });
  }
}
