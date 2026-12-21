import * as THREE from 'three';
import {
  findWardrobeItem,
  resolveWardrobeColor,
  type KarinWardrobeSelection,
} from '../data/karinWardrobeCatalog';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import {
  VerletClothMesh,
  type ClothBodyCollider,
  type ClothSimulationManager,
} from './clothSimulation';
import type { HumanoidSkeletonRig } from './skeletonBuilder';
import {
  addGarmentMesh,
  applyFoldDisplacement,
  createFaceStickerTexture,
  createTattooTexture,
  createWardrobeFabricMaterial,
} from './wardrobeTextures';

const HEAD_CENTER_Y = 0.112;

// ==================== MODERN CHUNKY SHOES (18) ====================
function buildSingleModernShoe(
  footBone: THREE.Object3D,
  shinBone: THREE.Object3D,
  itemId: string,
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  accentMat: THREE.Material,
): void {
  const isTallBoot =
    itemId === 'tall_lace_and_plain_boots' ||
    itemId === 'knee_laced_boots' ||
    itemId === 'tall_slip_on_smooth' ||
    itemId === 'tall_sport_boots' ||
    itemId === 'tall_smooth_boot';
  const isHighTop =
    itemId === 'high_top_sneakers' || itemId === 'short_chelsea_boot';
  const isLaced =
    itemId === 'tall_lace_and_plain_boots' ||
    itemId === 'knee_laced_boots' ||
    itemId === 'chunky_oversized_sneakers' ||
    itemId === 'wide_colored_sneakers' ||
    itemId === 'tall_sport_boots' ||
    itemId === 'short_sport_sneakers' ||
    itemId === 'high_top_sneakers';
  const isChunky =
    itemId === 'chunky_oversized_sneakers' ||
    itemId === 'wide_colored_sneakers' ||
    itemId === 'colored_chunky_sole_shoes' ||
    itemId === 'wide_chunky_loafers' ||
    itemId === 'tall_slip_on_smooth' ||
    itemId === 'tall_lace_and_plain_boots' ||
    itemId === 'short_modern_shoe';
  const isPlatform = itemId === 'high_platform_shoes';
  const isSandal = itemId === 'wide_strap_sandals';
  const isSlipper = itemId === 'wide_house_slippers';
  const isHeel = itemId === 'wide_low_heel';
  const isBallet = itemId === 'ballet_ribbon_shoes';

  const soleH = isPlatform ? 0.056 : isChunky ? 0.036 : isHeel ? 0.018 : 0.024;
  const width = isChunky || isSlipper ? 0.118 : 0.104;
  const len = isChunky ? 0.258 : 0.242;
  const soleY = -0.048 + soleH * 0.5;

  // Modern sculpted thick outsole block
  const soleGeo = new THREE.BoxGeometry(width, soleH, len);
  const sPos = soleGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const z = sPos.getZ(i);
    const x = sPos.getX(i);
    // Taper toe gently & round edges for chunky street sneaker profile
    if (z > len * 0.25) {
      sPos.setX(i, x * 0.9);
      sPos.setY(i, sPos.getY(i) + (z - len * 0.25) * 0.08);
    }
    if (z < -len * 0.3) {
      sPos.setX(i, x * 0.93);
    }
  }
  soleGeo.computeVertexNormals();
  addGarmentMesh(footBone, soleGeo, soleMat, [0, soleY, 0.056]);

  // Extra chunky sculpted heel block on platform/chunky sneakers/low heel
  if (isPlatform || isHeel || isChunky) {
    const hBlockH = isPlatform ? 0.062 : isHeel ? 0.042 : 0.038;
    const hBlock = new THREE.BoxGeometry(width * 0.92, hBlockH, 0.082);
    addGarmentMesh(footBone, hBlock, soleMat, [0, -0.048 + hBlockH * 0.5, -0.03]);
  }

  // Toe bumper & crisp modern upper shell
  const upperBaseY = soleY + soleH * 0.5;
  if (isSandal) {
    // Wide modern strap bands across instep & toes
    const strap1 = new THREE.BoxGeometry(width * 0.96, 0.022, 0.044);
    addGarmentMesh(footBone, strap1, upperMat, [0, upperBaseY + 0.018, 0.11]);
    const strap2 = new THREE.BoxGeometry(width * 0.98, 0.024, 0.042);
    addGarmentMesh(footBone, strap2, upperMat, [0, upperBaseY + 0.032, 0.025]);
    const ankleStrap = new THREE.TorusGeometry(0.046, 0.01, 8, 16);
    addGarmentMesh(footBone, ankleStrap, upperMat, [0, 0.02, 0], [Math.PI / 2, 0, 0]);
  } else if (isSlipper) {
    // Wide plush cushioned slipper dome
    const dome = new THREE.SphereGeometry(width * 0.52, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    dome.scale(1.0, 0.72, 1.48);
    addGarmentMesh(footBone, dome, upperMat, [0, upperBaseY, 0.075]);
    const trim = new THREE.TorusGeometry(width * 0.48, 0.016, 10, 18, Math.PI);
    addGarmentMesh(footBone, trim, accentMat, [0, upperBaseY + 0.025, 0.015], [0, Math.PI, 0]);
  } else if (isBallet) {
    const vamp = new THREE.SphereGeometry(0.052, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    vamp.scale(0.95, 0.55, 1.9);
    addGarmentMesh(footBone, vamp, upperMat, [0, upperBaseY + 0.002, 0.068]);
    // Wrapped ankle ribbons
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.TorusGeometry(0.043, 0.0055, 6, 16);
      addGarmentMesh(
        footBone,
        rib,
        accentMat,
        [0, upperBaseY + 0.042 + i * 0.028, -0.004],
        [Math.PI / 2 + (i % 2 === 0 ? 0.22 : -0.22), 0, 0],
      );
    }
  } else {
    // Main modern sneaker / boot vamp
    const vamp = new THREE.SphereGeometry(width * 0.52, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6);
    vamp.scale(0.96, isChunky ? 0.78 : 0.68, 1.65);
    addGarmentMesh(footBone, vamp, upperMat, [0, upperBaseY, 0.072]);

    // Sculpted chunky heel counter
    const heelCup = new THREE.CylinderGeometry(0.048, width * 0.48, 0.075, 16);
    addGarmentMesh(footBone, heelCup, upperMat, [0, upperBaseY + 0.032, -0.012]);

    // Contrasting toe cap overlay on modern sneakers
    if (isChunky || itemId === 'high_top_sneakers') {
      const accentCap = new THREE.TorusGeometry(width * 0.42, 0.014, 8, 16, Math.PI);
      addGarmentMesh(footBone, accentCap, accentMat, [0, upperBaseY + 0.01, 0.135], [Math.PI / 2, 0, 0]);
    }

    // Crisp crossed front laces
    if (isLaced) {
      const laceMat = new THREE.MeshStandardMaterial({
        color: accentMat instanceof THREE.MeshPhysicalMaterial ? accentMat.color : '#f8fafc',
        roughness: 0.7,
      });
      const count = isTallBoot ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const lBar = new THREE.BoxGeometry(0.056, 0.008, 0.012);
        addGarmentMesh(
          footBone,
          lBar,
          laceMat,
          [0, upperBaseY + 0.042 + i * 0.016, 0.078 - i * 0.018],
          [0.35, i % 2 === 0 ? 0.18 : -0.18, 0],
        );
      }
    }
  }

  // High-top ankle collar
  if (isHighTop) {
    const collar = new THREE.CylinderGeometry(0.055, 0.052, 0.145, 18);
    applyFoldDisplacement(collar, { sineAmp: 0.003, noiseAmp: 0.002 });
    addGarmentMesh(shinBone, collar, upperMat, [0, -0.34, 0.004]);
    const rim = new THREE.TorusGeometry(0.055, 0.009, 8, 18);
    addGarmentMesh(shinBone, rim, accentMat, [0, -0.27, 0.004], [Math.PI / 2, 0, 0]);
  }

  // Knee-high modern boot shaft
  if (isTallBoot) {
    const shaft = new THREE.CylinderGeometry(0.068, 0.054, 0.38, 20, 8, false);
    applyFoldDisplacement(shaft, { sineAmp: 0.004, noiseAmp: 0.003, pinTopY: 0.9 });
    addGarmentMesh(shinBone, shaft, upperMat, [0, -0.21, 0]);
    const topRim = new THREE.TorusGeometry(0.068, 0.009, 8, 20);
    addGarmentMesh(shinBone, topRim, upperMat, [0, -0.025, 0], [Math.PI / 2, 0, 0]);

    if (itemId === 'tall_lace_and_plain_boots' || itemId === 'knee_laced_boots' || itemId === 'tall_sport_boots') {
      const laceMat = accentMat;
      for (let i = 0; i < 6; i++) {
        const y = -0.35 + i * 0.055;
        const bar1 = new THREE.BoxGeometry(0.054, 0.007, 0.01);
        addGarmentMesh(shinBone, bar1, laceMat, [0, y, 0.059 + i * 0.002], [0, 0, 0.28]);
        const bar2 = new THREE.BoxGeometry(0.054, 0.007, 0.01);
        addGarmentMesh(shinBone, bar2, laceMat, [0, y, 0.061 + i * 0.002], [0, 0, -0.28]);
      }
    }
  }
}

export function buildKarinShoes(
  rig: HumanoidSkeletonRig,
  wardrobe: KarinWardrobeSelection,
): void {
  const item = findWardrobeItem('shoes', wardrobe.shoeId);
  if (!item) return;
  const colOpt = resolveWardrobeColor(item, wardrobe.shoeColorId);
  const upperMat = createWardrobeFabricMaterial(colOpt, item.fabric);
  const soleMat = new THREE.MeshPhysicalMaterial({
    color: colOpt.secondary ?? '#f4f6fa',
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.2,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: colOpt.accent ?? colOpt.secondary ?? '#e2e8f0',
    roughness: 0.38,
    metalness: 0.1,
  });

  buildSingleModernShoe(rig.leftFoot, rig.leftLowerLeg, item.id, upperMat, soleMat, accentMat);
  buildSingleModernShoe(rig.rightFoot, rig.rightLowerLeg, item.id, upperMat, soleMat, accentMat);
}

// ==================== HATS (18) ====================
export function buildKarinHat(
  headHolder: THREE.Group,
  wardrobe: KarinWardrobeSelection,
  clothManager: ClothSimulationManager,
): void {
  if (!wardrobe.hatId) return;
  const item = findWardrobeItem('hats', wardrobe.hatId);
  if (!item) return;
  const colOpt = resolveWardrobeColor(item, wardrobe.hatColorId);
  const mat = createWardrobeFabricMaterial(colOpt, item.fabric);
  const secMat = createWardrobeFabricMaterial(
    { id: 'hsec', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
    item.fabric,
    { meshBack: item.id === 'mesh_trucker_cap' },
  );

  const yTop = HEAD_CENTER_Y + 0.068;

  const addBaseballCap = (yawRad: number, meshBack = false) => {
    const g = new THREE.Group();
    g.position.set(0, yTop + 0.006, -0.006);
    g.rotation.y = yawRad;
    const domeGeo = new THREE.SphereGeometry(0.144, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.57);
    domeGeo.scale(1.03, 0.92, 1.12);
    addGarmentMesh(g, domeGeo, mat);

    if (meshBack) {
      const backMesh = new THREE.SphereGeometry(0.146, 18, 12, Math.PI * 0.65, Math.PI * 0.7, 0.05, Math.PI * 0.5);
      backMesh.scale(1.03, 0.92, 1.12);
      addGarmentMesh(g, backMesh, secMat);
    }

    // Slightly curved modern visor brim clearing bangs cleanly
    const brimGeo = new THREE.CylinderGeometry(0.138, 0.15, 0.013, 20, 1, false, -0.78, 1.56);
    brimGeo.scale(1.03, 1.0, 1.52);
    addGarmentMesh(g, brimGeo, mat, [0, 0.002, 0.068], [0.16, 0, 0]);
    const btn = new THREE.SphereGeometry(0.012, 10, 8);
    addGarmentMesh(g, btn, secMat, [0, 0.132, 0]);
    headHolder.add(g);
  };

  switch (item.id) {
    case 'cap_classic':
    case 'cap_front':
      addBaseballCap(0);
      break;
    case 'cap_back':
      addBaseballCap(Math.PI);
      break;
    case 'cap_right':
      addBaseballCap(-Math.PI / 2);
      break;
    case 'cap_left':
      addBaseballCap(Math.PI / 2);
      break;
    case 'mesh_trucker_cap':
      addBaseballCap(0, true);
      break;
    case 'sport_bow_cap': {
      addBaseballCap(0);
      // Prominent fabric bow sitting cleanly on top back/crown
      [-1, 1].forEach((side) => {
        const loop = new THREE.TorusGeometry(0.032, 0.012, 8, 16);
        loop.scale(1.25, 0.8, 0.6);
        addGarmentMesh(headHolder, loop, secMat, [side * 0.038, yTop + 0.1, 0.06], [0.25, side * 0.2, 0]);
      });
      const knot = new THREE.SphereGeometry(0.016, 10, 8);
      addGarmentMesh(headHolder, knot, secMat, [0, yTop + 0.1, 0.066]);
      break;
    }
    case 'full_head_wrap_hat': {
      // Hood/balaclava wrapping head down to neck with open front face oval
      const wrapGeo = new THREE.SphereGeometry(0.136, 24, 18, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI * 0.92);
      applyFoldDisplacement(wrapGeo, { sineAmp: 0.005, noiseAmp: 0.004 });
      addGarmentMesh(headHolder, wrapGeo, mat, [0, HEAD_CENTER_Y + 0.01, -0.012], [0, Math.PI, 0]);
      break;
    }
    case 'bucket_hat': {
      const crown = new THREE.CylinderGeometry(0.118, 0.13, 0.095, 22);
      applyFoldDisplacement(crown, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(headHolder, crown, mat, [0, yTop + 0.04, -0.004]);
      const brim = new THREE.CylinderGeometry(0.132, 0.205, 0.065, 26, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.008, sineFreqX: 6 });
      addGarmentMesh(headHolder, brim, mat, [0, yTop - 0.01, -0.004]);
      break;
    }
    case 'short_beanie': {
      const dome = new THREE.SphereGeometry(0.132, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
      dome.scale(1.0, 1.04, 1.04);
      applyFoldDisplacement(dome, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(headHolder, dome, mat, [0, yTop + 0.005, -0.012], [-0.15, 0, 0]);
      const cuff = new THREE.TorusGeometry(0.128, 0.022, 10, 22);
      addGarmentMesh(headHolder, cuff, mat, [0, yTop + 0.008, -0.008], [Math.PI / 2 - 0.15, 0, 0]);
      break;
    }
    case 'long_slouch_beanie': {
      const dome = new THREE.SphereGeometry(0.134, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
      dome.scale(1.02, 1.05, 1.25);
      addGarmentMesh(headHolder, dome, mat, [0, yTop + 0.01, -0.028], [-0.28, 0, 0]);
      const cuff = new THREE.TorusGeometry(0.128, 0.022, 10, 22);
      addGarmentMesh(headHolder, cuff, mat, [0, yTop + 0.006, -0.008], [Math.PI / 2 - 0.16, 0, 0]);
      // Soft trailing cloth tail behind beanie
      const slouchTail = new VerletClothMesh(headHolder, mat, {
        cols: 10,
        rows: 8,
        width: 0.14,
        height: 0.22,
        pleatAmp: 0.008,
        windFactor: 1.1,
        anchorLocalOffset: new THREE.Vector3(0, yTop + 0.04, -0.145),
      });
      clothManager.add(slouchTail);
      break;
    }
    case 'wide_angler_hat': {
      const crown = new THREE.CylinderGeometry(0.112, 0.126, 0.105, 22);
      addGarmentMesh(headHolder, crown, mat, [0, yTop + 0.042, -0.004]);
      const brim = new THREE.CylinderGeometry(0.128, 0.265, 0.042, 28, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.012, sineFreqX: 5 });
      addGarmentMesh(headHolder, brim, mat, [0, yTop - 0.005, -0.004]);
      break;
    }
    case 'wide_hairband': {
      const band = new THREE.TorusGeometry(0.126, 0.022, 10, 28, Math.PI * 1.15);
      band.scale(1.0, 1.08, 0.85);
      addGarmentMesh(headHolder, band, mat, [0, HEAD_CENTER_Y + 0.025, 0.012], [-0.28, 0, -Math.PI * 0.075]);
      break;
    }
    case 'wide_brim_sun_hat': {
      const crown = new THREE.SphereGeometry(0.126, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
      addGarmentMesh(headHolder, crown, mat, [0, yTop + 0.01, -0.005]);
      const brim = new THREE.CylinderGeometry(0.125, 0.275, 0.02, 30, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.011, sineFreqX: 6 });
      addGarmentMesh(headHolder, brim, mat, [0, yTop + 0.01, -0.005]);
      break;
    }
    case 'headband_hat': {
      const crown = new THREE.SphereGeometry(0.13, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
      addGarmentMesh(headHolder, crown, mat, [0, yTop + 0.008, -0.006]);
      const strap = new THREE.TorusGeometry(0.13, 0.018, 10, 26);
      addGarmentMesh(headHolder, strap, secMat, [0, yTop + 0.016, -0.004], [Math.PI / 2, 0, 0]);
      break;
    }
    case 'festive_cone_hat': {
      const cone = new THREE.ConeGeometry(0.132, 0.34, 22);
      addGarmentMesh(headHolder, cone, mat, [0.02, yTop + 0.14, -0.02], [-0.24, 0, -0.18]);
      const furTrim = new THREE.TorusGeometry(0.13, 0.026, 10, 24);
      addGarmentMesh(headHolder, furTrim, secMat, [0, yTop + 0.008, -0.005], [Math.PI / 2 - 0.12, 0, 0]);
      const pom = new THREE.SphereGeometry(0.03, 12, 10);
      addGarmentMesh(headHolder, pom, secMat, [0.056, yTop + 0.3, -0.064]);
      break;
    }
    case 'cat_ears_band': {
      const band = new THREE.TorusGeometry(0.124, 0.011, 8, 24, Math.PI * 1.1);
      addGarmentMesh(headHolder, band, mat, [0, HEAD_CENTER_Y + 0.028, 0.005], [-0.15, 0, -Math.PI * 0.05]);
      [-1, 1].forEach((side) => {
        const ear = new THREE.ConeGeometry(0.038, 0.088, 4);
        addGarmentMesh(headHolder, ear, mat, [side * 0.072, yTop + 0.095, 0.008], [0.08, Math.PI / 4, side * -0.28]);
        const inner = new THREE.ConeGeometry(0.022, 0.06, 4);
        addGarmentMesh(headHolder, inner, secMat, [side * 0.071, yTop + 0.088, 0.022], [0.12, Math.PI / 4, side * -0.28]);
      });
      break;
    }
    case 'bunny_ears_band': {
      const band = new THREE.TorusGeometry(0.124, 0.011, 8, 24, Math.PI * 1.1);
      addGarmentMesh(headHolder, band, mat, [0, HEAD_CENTER_Y + 0.028, 0.005], [-0.15, 0, -Math.PI * 0.05]);
      [-1, 1].forEach((side) => {
        const ear = new THREE.CapsuleGeometry(0.024, 0.145, 6, 12);
        ear.scale(0.85, 1.0, 0.42);
        addGarmentMesh(headHolder, ear, mat, [side * 0.056, yTop + 0.16, -0.005], [-0.08, 0, side * -0.2]);
        const inner = new THREE.CapsuleGeometry(0.013, 0.105, 6, 10);
        inner.scale(0.85, 1.0, 0.25);
        addGarmentMesh(headHolder, inner, secMat, [side * 0.055, yTop + 0.155, 0.005], [-0.08, 0, side * -0.2]);
      });
      break;
    }
  }
}

// ==================== ACCESSORIES (30) ====================
export function buildKarinAccessories(
  rig: HumanoidSkeletonRig,
  headHolder: THREE.Group,
  config: ResolvedCharacterConfig,
  wardrobe: KarinWardrobeSelection,
  clothManager: ClothSimulationManager,
  colliders: ClothBodyCollider[],
): void {
  const hw = config.hipWidth;
  const sw = config.shoulderWidth;

  for (const entry of wardrobe.accessories) {
    const item = findWardrobeItem('accessories', entry.itemId);
    if (!item) continue;
    const colOpt = resolveWardrobeColor(item, entry.colorId);
    const mat = createWardrobeFabricMaterial(colOpt, item.fabric);
    const secMat = new THREE.MeshPhysicalMaterial({
      color: colOpt.secondary ?? colOpt.primary,
      metalness: item.fabric === 'metal' ? 0.85 : 0.15,
      roughness: item.fabric === 'metal' ? 0.2 : 0.35,
      clearcoat: 0.4,
    });

    switch (item.id) {
      case 'moto_goggles':
      case 'round_sunglasses':
      case 'square_sunglasses':
      case 'clear_frame_glasses': {
        const isClear = item.id === 'clear_frame_glasses';
        const isMoto = item.id === 'moto_goggles';
        const isSquare = item.id === 'square_sunglasses';
        const eyeY = HEAD_CENTER_Y + 0.008;
        const eyeZ = 0.118;
        const lensMat = new THREE.MeshPhysicalMaterial({
          color: isClear ? '#e2f1ff' : isMoto ? colOpt.secondary ?? '#0f172a' : colOpt.primary,
          roughness: 0.06,
          metalness: isMoto ? 0.72 : 0.18,
          transparent: true,
          opacity: isClear ? 0.28 : isMoto ? 0.88 : 0.76,
          clearcoat: 1.0,
        });
        [-1, 1].forEach((side) => {
          if (isSquare) {
            const frame = new THREE.BoxGeometry(0.056, 0.04, 0.012);
            addGarmentMesh(headHolder, frame, mat, [side * 0.036, eyeY, eyeZ]);
            const lens = new THREE.BoxGeometry(0.046, 0.03, 0.014);
            addGarmentMesh(headHolder, lens, lensMat, [side * 0.036, eyeY, eyeZ + 0.002]);
          } else {
            const r = isMoto ? 0.033 : 0.025;
            const ring = new THREE.TorusGeometry(r, isMoto ? 0.0075 : 0.0042, 8, 22);
            addGarmentMesh(headHolder, ring, mat, [side * 0.038, eyeY, eyeZ]);
            const lens = new THREE.CylinderGeometry(r - 0.002, r - 0.002, 0.008, 18);
            addGarmentMesh(headHolder, lens, lensMat, [side * 0.038, eyeY, eyeZ], [Math.PI / 2, 0, 0]);
          }
          // Temple arm
          const arm = new THREE.BoxGeometry(0.006, 0.008, 0.115);
          addGarmentMesh(headHolder, arm, mat, [side * 0.072, eyeY + 0.004, eyeZ - 0.056]);
        });
        // Bridge
        const bridge = new THREE.BoxGeometry(0.028, 0.008, 0.01);
        addGarmentMesh(headHolder, bridge, mat, [0, eyeY + 0.004, eyeZ]);
        if (isMoto) {
          const strap = new THREE.TorusGeometry(0.118, 0.01, 6, 26);
          addGarmentMesh(headHolder, strap, mat, [0, eyeY + 0.004, -0.006], [Math.PI / 2, 0, 0]);
        }
        break;
      }
      case 'multi_joint_scarf': {
        // Cozy wrapped wool neck ring resting cleanly below chin and above thick hoodie collars
        const wrap1 = new THREE.TorusGeometry(0.106, 0.028, 12, 24);
        addGarmentMesh(rig.chest, wrap1, mat, [0, 0.162, -0.002], [Math.PI / 2 + 0.06, 0, 0]);
        const wrap2 = new THREE.TorusGeometry(0.112, 0.024, 10, 24);
        addGarmentMesh(rig.chest, wrap2, mat, [0, 0.184, -0.004], [Math.PI / 2 - 0.06, 0, 0]);
        const scarfTailFront = new VerletClothMesh(rig.chest, mat, {
          cols: 7,
          rows: 12,
          width: 0.078,
          height: 0.34,
          pleatAmp: 0.005,
          wrinkleAmp: 0.003,
          windFactor: 0.6,
          damping: 0.935,
          iterations: 6,
          collisionMargin: 0.026,
          selfCollision: false,
          anchorLocalOffset: new THREE.Vector3(0.044, 0.158, 0.184),
          colliders,
        });
        const scarfTailBack = new VerletClothMesh(rig.chest, mat, {
          cols: 7,
          rows: 12,
          width: 0.088,
          height: 0.4,
          pleatAmp: 0.006,
          wrinkleAmp: 0.004,
          windFactor: 0.9,
          damping: 0.94,
          iterations: 6,
          collisionMargin: 0.026,
          selfCollision: false,
          anchorLocalOffset: new THREE.Vector3(-0.044, 0.158, -0.182),
          colliders,
        });
        clothManager.add(scarfTailFront);
        clothManager.add(scarfTailBack);
        break;
      }
      case 'gold_buckle_belt': {
        const belt = new THREE.TorusGeometry(0.132 * hw, 0.016, 8, 28);
        belt.scale(1.02, 0.82, 1.0);
        addGarmentMesh(rig.hips, belt, mat, [0, 0.115, 0], [Math.PI / 2, 0, 0]);
        const buckle = new THREE.BoxGeometry(0.056, 0.042, 0.016);
        addGarmentMesh(rig.hips, buckle, secMat, [0, 0.115, 0.116]);
        break;
      }
      case 'metal_bracelets': {
        ([1, -1] as const).forEach((side) => {
          const hand = side === 1 ? rig.leftHand : rig.rightHand;
          const b = new THREE.TorusGeometry(0.035, 0.0085, 10, 20);
          addGarmentMesh(hand, b, mat, [0, 0.018, 0], [Math.PI / 2, 0, 0]);
        });
        break;
      }
      case 'multi_rings': {
        ([1, -1] as const).forEach((side) => {
          const fingers = side === 1 ? rig.leftFingers : rig.rightFingers;
          fingers.forEach((chain, idx) => {
            if (!chain[0]) return;
            const ring = new THREE.TorusGeometry(0.0082, 0.0028, 6, 12);
            const rMat =
              idx % 2 === 0
                ? mat
                : new THREE.MeshStandardMaterial({ color: '#e6b945', metalness: 0.9, roughness: 0.22 });
            addGarmentMesh(chain[0], ring, rMat, [0, -0.01, 0], [Math.PI / 2, 0, 0]);
          });
        });
        break;
      }
      case 'flowing_hair_ribbon': {
        const tie = new THREE.TorusGeometry(0.026, 0.009, 8, 16);
        addGarmentMesh(headHolder, tie, mat, [0, HEAD_CENTER_Y + 0.075, -0.105]);
        [-1, 1].forEach((side) => {
          const tail = new VerletClothMesh(headHolder, mat, {
            cols: 5,
            rows: 10,
            width: 0.032,
            height: 0.34,
            windFactor: 1.8,
            anchorLocalOffset: new THREE.Vector3(side * 0.018, HEAD_CENTER_Y + 0.07, -0.115),
          });
          clothManager.add(tail);
        });
        break;
      }
      case 'long_flowing_cloak': {
        // Cloak shoulder mantle + long Verlet cape down to ankles
        const mantle = new THREE.TorusGeometry(0.165 * sw, 0.032, 10, 24, Math.PI * 1.4);
        addGarmentMesh(rig.chest, mantle, mat, [0, 0.16, -0.025], [Math.PI / 2, 0, Math.PI * 0.8]);
        const cape = new VerletClothMesh(rig.chest, mat, {
          cols: 20,
          rows: 16,
          width: 0.62 * sw,
          height: 1.18,
          pleatCount: 6,
          pleatAmp: 0.018,
          wrinkleAmp: 0.01,
          windFactor: 1.65,
          floorY: 0.03,
          anchorLocalOffset: new THREE.Vector3(0, 0.16, -0.135),
          colliders,
        });
        clothManager.add(cape);
        break;
      }
      case 'big_gold_necklace': {
        const chain = new THREE.TorusGeometry(0.105, 0.0085, 8, 28);
        chain.scale(1.0, 1.12, 0.9);
        addGarmentMesh(rig.chest, chain, mat, [0, 0.125, 0.048], [0.58, 0, 0]);
        const medallion = new THREE.CylinderGeometry(0.026, 0.026, 0.009, 18);
        addGarmentMesh(rig.chest, medallion, mat, [0, 0.042, 0.138], [Math.PI / 2 - 0.18, 0, 0]);
        break;
      }
      case 'silver_gem_necklace': {
        const chain = new THREE.TorusGeometry(0.098, 0.005, 8, 26);
        addGarmentMesh(rig.chest, chain, mat, [0, 0.132, 0.045], [0.58, 0, 0]);
        const gem = new THREE.OctahedronGeometry(0.02, 0);
        const gemMat = new THREE.MeshPhysicalMaterial({
          color: colOpt.secondary ?? '#38bdf8',
          emissive: colOpt.secondary ?? '#38bdf8',
          emissiveIntensity: 0.35,
          roughness: 0.08,
          metalness: 0.1,
          clearcoat: 1,
        });
        addGarmentMesh(rig.chest, gem, gemMat, [0, 0.055, 0.134]);
        break;
      }
      case 'neck_choker': {
        const choker = new THREE.TorusGeometry(0.056, 0.0095, 8, 24);
        addGarmentMesh(rig.neck, choker, mat, [0, 0.024, 0], [Math.PI / 2, 0, 0]);
        const charm = new THREE.TorusGeometry(0.012, 0.0032, 6, 14);
        addGarmentMesh(rig.neck, charm, secMat, [0, 0.01, 0.062]);
        break;
      }
      case 'big_gold_earrings':
      case 'silver_dangle_earrings':
      case 'small_color_earrings': {
        const isBig = item.id === 'big_gold_earrings';
        const isDangle = item.id === 'silver_dangle_earrings';
        [-1, 1].forEach((side) => {
          const ex = side * 0.114;
          const ey = HEAD_CENTER_Y - 0.032;
          if (isBig) {
            const hoop = new THREE.TorusGeometry(0.024, 0.004, 8, 18);
            addGarmentMesh(headHolder, hoop, mat, [ex, ey - 0.018, -0.002], [0, Math.PI / 2, 0]);
          } else if (isDangle) {
            const drop = new THREE.CylinderGeometry(0.003, 0.009, 0.056, 8);
            addGarmentMesh(headHolder, drop, mat, [ex, ey - 0.024, -0.002]);
          } else {
            const stud = new THREE.TorusGeometry(0.01, 0.004, 8, 14);
            addGarmentMesh(headHolder, stud, mat, [ex, ey, 0], [0, Math.PI / 2, 0]);
          }
        });
        break;
      }
      case 'small_shoulder_bag': {
        const bag = new THREE.BoxGeometry(0.145, 0.115, 0.062);
        applyFoldDisplacement(bag, { noiseAmp: 0.004 });
        addGarmentMesh(rig.hips, bag, mat, [0.165 * hw, 0.04, 0.05], [0, -0.35, -0.1]);
        const strap = new THREE.TorusGeometry(0.24, 0.009, 6, 28);
        strap.scale(0.8, 1.15, 0.65);
        addGarmentMesh(rig.chest, strap, mat, [0.02, -0.02, 0.01], [0, 0.25, -0.55]);
        break;
      }
      case 'large_backpack': {
        const pack = new THREE.BoxGeometry(0.245, 0.32, 0.135);
        applyFoldDisplacement(pack, { noiseAmp: 0.006, sineAmp: 0.004 });
        addGarmentMesh(rig.chest, pack, mat, [0, -0.02, -0.165]);
        const frontPocket = new THREE.BoxGeometry(0.185, 0.13, 0.048);
        addGarmentMesh(rig.chest, frontPocket, secMat, [0, -0.095, -0.245]);
        [-1, 1].forEach((side) => {
          const strap = new THREE.TorusGeometry(0.135, 0.014, 6, 18);
          strap.scale(0.45, 1.18, 1.0);
          addGarmentMesh(rig.chest, strap, secMat, [side * 0.095, 0.02, -0.02], [0, Math.PI / 2, 0]);
        });
        break;
      }
      case 'waist_pouch_bag': {
        const belt = new THREE.TorusGeometry(0.136 * hw, 0.012, 6, 26);
        belt.scale(1.02, 0.82, 1.0);
        addGarmentMesh(rig.hips, belt, mat, [0, 0.1, 0], [Math.PI / 2, 0, 0]);
        const pouch = new THREE.BoxGeometry(0.135, 0.068, 0.056);
        addGarmentMesh(rig.hips, pouch, mat, [0.025, 0.095, 0.132], [0, 0.12, 0]);
        break;
      }
      case 'large_handbag': {
        const tote = new THREE.BoxGeometry(0.18, 0.155, 0.088);
        addGarmentMesh(rig.rightHand, tote, mat, [-0.02, -0.12, 0], [0, Math.PI / 2, 0]);
        const handle = new THREE.TorusGeometry(0.055, 0.0085, 8, 18, Math.PI);
        addGarmentMesh(rig.rightHand, handle, mat, [-0.02, -0.03, 0], [0, Math.PI / 2, 0]);
        break;
      }
      case 'short_wide_gloves': {
        ([1, -1] as const).forEach((side) => {
          const hand = side === 1 ? rig.leftHand : rig.rightHand;
          const g = new THREE.CylinderGeometry(0.04, 0.038, 0.1, 14);
          addGarmentMesh(hand, g, mat, [0, -0.025, 0]);
        });
        break;
      }
      case 'long_wide_gloves': {
        ([1, -1] as const).forEach((side) => {
          const lower = side === 1 ? rig.leftLowerArm : rig.rightLowerArm;
          const hand = side === 1 ? rig.leftHand : rig.rightHand;
          const sleeve = new THREE.CylinderGeometry(0.048, 0.04, 0.24, 16);
          applyFoldDisplacement(sleeve, { sineAmp: 0.005 });
          addGarmentMesh(lower, sleeve, mat, [0, -0.12, 0]);
          const cuff = new THREE.TorusGeometry(0.048, 0.009, 8, 16);
          addGarmentMesh(lower, cuff, mat, [0, -0.008, 0], [Math.PI / 2, 0, 0]);
          const palm = new THREE.CylinderGeometry(0.04, 0.038, 0.1, 14);
          addGarmentMesh(hand, palm, mat, [0, -0.025, 0]);
        });
        break;
      }
      case 'fabric_wristband': {
        ([1, -1] as const).forEach((side) => {
          const hand = side === 1 ? rig.leftHand : rig.rightHand;
          const wb = new THREE.CylinderGeometry(0.036, 0.035, 0.048, 16);
          addGarmentMesh(hand, wb, mat, [0, 0.02, 0]);
        });
        break;
      }
      case 'gold_waist_chain': {
        const c1 = new THREE.TorusGeometry(0.145 * hw, 0.006, 8, 28);
        c1.scale(1.02, 0.84, 1.0);
        addGarmentMesh(rig.hips, c1, mat, [0, 0.085, 0], [Math.PI / 2 + 0.16, 0, 0]);
        const c2 = new THREE.TorusGeometry(0.15 * hw, 0.0045, 6, 26, Math.PI * 0.65);
        addGarmentMesh(rig.hips, c2, mat, [0.02, 0.045, 0.035], [Math.PI / 2 + 0.35, 0, -Math.PI * 0.25]);
        break;
      }
      case 'chest_medal': {
        const rib = new THREE.CylinderGeometry(0.095, 0.095, 0.024, 16, 1, true, -0.6, 1.2);
        addGarmentMesh(rig.chest, rib, secMat, [0, 0.135, 0.032], [0.42, 0, 0]);
        const disc = new THREE.CylinderGeometry(0.028, 0.028, 0.01, 20);
        addGarmentMesh(rig.chest, disc, mat, [0, 0.048, 0.138], [Math.PI / 2, 0, 0]);
        break;
      }
      case 'over_ear_headphones': {
        const arch = new THREE.TorusGeometry(0.138, 0.016, 10, 28, Math.PI);
        addGarmentMesh(headHolder, arch, mat, [0, HEAD_CENTER_Y + 0.025, 0], [0, 0, 0]);
        [-1, 1].forEach((side) => {
          const cup = new THREE.CylinderGeometry(0.048, 0.048, 0.032, 20);
          addGarmentMesh(headHolder, cup, mat, [side * 0.132, HEAD_CENTER_Y - 0.005, 0], [0, 0, Math.PI / 2]);
          const glow = new THREE.TorusGeometry(0.036, 0.005, 6, 18);
          addGarmentMesh(headHolder, glow, secMat, [side * 0.149, HEAD_CENTER_Y - 0.005, 0], [0, Math.PI / 2, 0]);
        });
        break;
      }
      case 'single_earbud': {
        const bud = new THREE.CapsuleGeometry(0.01, 0.018, 6, 10);
        addGarmentMesh(headHolder, bud, mat, [0.112, HEAD_CENTER_Y - 0.018, 0.004], [0, 0, 0.35]);
        break;
      }
      case 'arm_tattoo': {
        const tTex = createTattooTexture(colOpt);
        const tMat = new THREE.MeshBasicMaterial({ map: tTex, transparent: true, side: THREE.DoubleSide });
        const patch = new THREE.CylinderGeometry(0.056, 0.052, 0.14, 16, 1, true, 0, Math.PI * 1.2);
        addGarmentMesh(rig.leftUpperArm, patch, tMat, [0, -0.13, 0], [0, Math.PI * 0.4, 0]);
        break;
      }
      case 'neck_tattoo': {
        const tTex = createTattooTexture(colOpt);
        const tMat = new THREE.MeshBasicMaterial({ map: tTex, transparent: true, side: THREE.DoubleSide });
        const patch = new THREE.CylinderGeometry(0.048, 0.048, 0.042, 12, 1, true, 0.2, 1.1);
        addGarmentMesh(rig.neck, patch, tMat, [0, 0.02, 0], [0, Math.PI * 0.45, 0]);
        break;
      }
      case 'face_sticker': {
        const sTex = createFaceStickerTexture(colOpt);
        const sMat = new THREE.MeshBasicMaterial({ map: sTex, transparent: true, side: THREE.DoubleSide });
        const sticker = new THREE.PlaneGeometry(0.028, 0.028);
        addGarmentMesh(headHolder, sticker, sMat, [0.058, HEAD_CENTER_Y - 0.022, 0.106], [0, 0.42, 0.15]);
        break;
      }
    }
  }
}

// ==================== 36 HAIRSTYLES ====================
function createHairLock(
  pts: THREE.Vector3[],
  widthStart: number,
  widthMid: number,
  widthTip: number,
  mat: THREE.Material,
  waveAmp = 0,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    if (waveAmp > 0) {
      p.x += Math.sin(t * Math.PI * 3) * waveAmp * t;
      p.z += Math.cos(t * Math.PI * 2.5) * waveAmp * 0.55 * t;
    }
    curve.getTangentAt(t, tangent).normalize();
    side.crossVectors(tangent, upRef);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    normal.crossVectors(side, tangent).normalize();

    const w =
      t < 0.5
        ? THREE.MathUtils.lerp(widthStart, widthMid, t * 2)
        : THREE.MathUtils.lerp(widthMid, widthTip, (t - 0.5) * 2);
    const th = w * 0.48;

    const ring: [number, number][] = [
      [-w, 0],
      [-w * 0.45, th],
      [0, th * 1.15],
      [w * 0.45, th],
      [w, 0],
      [0, -th * 0.55],
    ];
    for (let j = 0; j < ring.length; j++) {
      const [uOff, nOff] = ring[j];
      positions.push(
        p.x + side.x * uOff + normal.x * nOff,
        p.y + side.y * uOff + normal.y * nOff,
        p.z + side.z * uOff + normal.z * nOff,
      );
      uvs.push(j / (ring.length - 1), t);
    }
  }
  const rLen = 6;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < rLen; j++) {
      const jn = (j + 1) % rLen;
      const a = i * rLen + j;
      const b = a + rLen;
      const c = i * rLen + jn + rLen;
      const d = i * rLen + jn;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function createHairMaterial(primaryHex: string, secondaryHex?: string, pattern?: string): THREE.Material {
  if (pattern === 'split_tip' && secondaryHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, primaryHex);
      g.addColorStop(0.62, primaryHex);
      g.addColorStop(1, secondaryHex);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.56, metalness: 0.04, side: THREE.DoubleSide });
  }
  return new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.54,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
}

function addBraidChain(
  parent: THREE.Object3D,
  origin: [number, number, number],
  count: number,
  spreadX: number,
  spreadZ: number,
  mat: THREE.Material,
  tieMat: THREE.Material,
): void {
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const r = THREE.MathUtils.lerp(0.026, 0.015, t);
    const bead = new THREE.SphereGeometry(r, 10, 8);
    bead.scale(1.15, 0.85, 0.9);
    const side = i % 2 === 0 ? 1 : -1;
    addGarmentMesh(
      parent,
      bead,
      mat,
      [origin[0] + spreadX * t + side * 0.008, origin[1] - i * 0.036, origin[2] + spreadZ * t],
      [0, 0, side * 0.35],
    );
  }
  const tie = new THREE.TorusGeometry(0.016, 0.0055, 6, 12);
  addGarmentMesh(
    parent,
    tie,
    tieMat,
    [origin[0] + spreadX, origin[1] - count * 0.036 + 0.012, origin[2] + spreadZ],
    [Math.PI / 2, 0, 0],
  );
}

export function buildKarinHair(
  headHolder: THREE.Group,
  rig: HumanoidSkeletonRig,
  wardrobe: KarinWardrobeSelection,
  clothManager: ClothSimulationManager,
  colliders: ClothBodyCollider[],
): void {
  const item = findWardrobeItem('hairstyles', wardrobe.hairId);
  if (!item) return;
  const colOpt = resolveWardrobeColor(item, wardrobe.hairColorId);
  const hairMat = createHairMaterial(colOpt.primary, colOpt.secondary, colOpt.pattern);
  const accentMat = new THREE.MeshStandardMaterial({
    color: colOpt.secondary ?? '#f398b8',
    roughness: 0.45,
    metalness: 0.12,
  });
  const thirdMat = new THREE.MeshStandardMaterial({
    color: colOpt.accent ?? '#f5f6fa',
    roughness: 0.6,
  });
  const id = item.id;

  const backGroup = new THREE.Group();
  backGroup.name = 'KarinHairBack';
  rig.hairBackRoot.add(backGroup);

  // 1. Snug base hair cap shell hugging crown & back skull
  const cap = new THREE.SphereGeometry(0.118, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  cap.scale(0.97, 1.03, 1.02);
  addGarmentMesh(headHolder, cap, hairMat, [0, HEAD_CENTER_Y + 0.014, -0.016], [-0.26, 0, 0]);

  // 2. Signature Afro option replaces standard locks completely
  if (id === 'curly_afro_fluffy') {
    const core = new THREE.SphereGeometry(0.165, 20, 16);
    core.scale(1.06, 0.98, 1.02);
    applyFoldDisplacement(core, { noiseAmp: 0.024, noiseFreq: 28, sineAmp: 0.016, pinTopY: 1.0 });
    addGarmentMesh(headHolder, core, hairMat, [0, HEAD_CENTER_Y + 0.048, -0.028]);
    for (let i = 0; i < 22; i++) {
      const phi = Math.acos(1 - (i + 0.5) / 22);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 0.15;
      const cx = Math.sin(phi) * Math.cos(theta) * r;
      const cy = HEAD_CENTER_Y + 0.055 + Math.cos(phi) * r * 0.9;
      const cz = -0.028 + Math.sin(phi) * Math.sin(theta) * r;
      if (cz > 0.08 && cy < HEAD_CENTER_Y + 0.06) continue;
      const puff = new THREE.SphereGeometry(0.056, 10, 8);
      addGarmentMesh(headHolder, puff, hairMat, [cx, cy, cz]);
    }
    return;
  }

  // 3. Front bangs tailored to style
  const shortBangs = id === 'long_short_bangs' || id === 'very_short_with_bangs';
  const sideBangs = id === 'long_side_bangs';
  const longBangs = id === 'long_front_bangs';
  const isStreaks = id === 'colored_front_streaks';
  const centerPart = id === 'long_center_part' || id === 'long_wavy_shoulders';

  const bangCount = 8;
  for (let i = 0; i < bangCount; i++) {
    const f = (i / (bangCount - 1)) * 2 - 1; // -1 .. 1
    const partGap = centerPart ? Math.sign(f || 1) * 0.01 : 0;
    const xBase = f * 0.084 + partGap;
    const xTip = sideBangs ? xBase + 0.032 : f * 0.094 + partGap;
    const tipY = shortBangs
      ? HEAD_CENTER_Y + 0.062
      : longBangs
        ? HEAD_CENTER_Y + 0.022
        : HEAD_CENTER_Y + 0.042;
    const lock = createHairLock(
      [
        new THREE.Vector3(f * 0.034, HEAD_CENTER_Y + 0.124, 0.016),
        new THREE.Vector3(xBase * 0.72, HEAD_CENTER_Y + 0.094, 0.102),
        new THREE.Vector3(xBase, HEAD_CENTER_Y + 0.068, 0.118),
        new THREE.Vector3(xTip, tipY, 0.116),
      ],
      0.022,
      0.028,
      0.003,
      isStreaks && (i === 0 || i === bangCount - 1) ? accentMat : hairMat,
    );
    headHolder.add(lock);
  }

  // 4. Side face-framing strands
  [-1, 1].forEach((side) => {
    const matToUse = isStreaks ? accentMat : hairMat;
    const isShortHair =
      id === 'very_short_with_bangs' ||
      id === 'short_wavy_neck' ||
      id === 'short_straight_neck' ||
      id === 'blue_short_wavy';
    const tipY = isShortHair ? HEAD_CENTER_Y - 0.12 : HEAD_CENTER_Y - 0.24;
    const sideLock = createHairLock(
      [
        new THREE.Vector3(side * 0.082, HEAD_CENTER_Y + 0.08, 0.02),
        new THREE.Vector3(side * 0.118, HEAD_CENTER_Y - 0.01, 0.048),
        new THREE.Vector3(side * 0.112, (HEAD_CENTER_Y + tipY) * 0.5, 0.044),
        new THREE.Vector3(side * 0.092, tipY, 0.036),
      ],
      0.02,
      0.022,
      0.004,
      matToUse,
      id.includes('wavy') ? 0.008 : 0,
    );
    headHolder.add(sideLock);
  });

  // 5. Back silhouette & dynamic Verlet hair sheets by style
  const isVeryShort = id === 'very_short_with_bangs';
  const isBob = id === 'straight_short_bob' || id === 'wavy_short_bob';
  const isShortNeck = id === 'short_wavy_neck' || id === 'short_straight_neck' || id === 'blue_short_wavy';
  const isWavy = id.includes('wavy');
  const isHighPony = id === 'high_ponytail';
  const isLowPony = id === 'low_ponytail';
  const isSidePony = id === 'side_ponytail';
  const isHighTwin = id === 'high_twintails';
  const isLowTwin = id === 'low_twintails';
  const isHighBun = id === 'high_top_bun' || id === 'half_bun_down';
  const isLowBun = id === 'low_bun_strands';

  if (isVeryShort) {
    [-0.08, -0.04, 0, 0.04, 0.08].forEach((nx) => {
      backGroup.add(
        createHairLock(
          [
            new THREE.Vector3(nx, 0.08, -0.025),
            new THREE.Vector3(nx * 1.1, -0.01, -0.068),
            new THREE.Vector3(nx * 1.0, -0.075, -0.045),
          ],
          0.038,
          0.034,
          0.008,
          hairMat,
        ),
      );
    });
  } else if (isBob || isShortNeck) {
    const dropLen = isBob ? -0.155 : -0.185;
    [-0.102, -0.06, -0.02, 0.02, 0.06, 0.102].forEach((cx) => {
      backGroup.add(
        createHairLock(
          [
            new THREE.Vector3(cx * 0.86, 0.092, -0.022),
            new THREE.Vector3(cx * 1.15, -0.018, -0.092),
            new THREE.Vector3(cx * 1.04, dropLen, -0.068),
          ],
          0.042,
          0.042,
          0.009,
          hairMat,
          isWavy ? 0.01 : 0,
        ),
      );
    });
  } else if (isHighPony || isLowPony || isSidePony) {
    const ox = isSidePony ? 0.105 : 0;
    const oy = isHighPony ? 0.095 : isSidePony ? 0.045 : -0.015;
    const oz = isSidePony ? -0.035 : -0.095;
    const tie = new THREE.TorusGeometry(0.028, 0.009, 8, 16);
    addGarmentMesh(backGroup, tie, accentMat, [ox, oy, oz], [0.2, isSidePony ? 0.6 : 0, 0]);
    const tail = new VerletClothMesh(backGroup, hairMat, {
      cols: 8,
      rows: 14,
      width: 0.125,
      height: isHighPony ? 0.48 : 0.42,
      pleatAmp: 0.014,
      wrinkleAmp: 0.008,
      windFactor: 1.5,
      anchorLocalOffset: new THREE.Vector3(ox, oy, oz - 0.018),
      colliders,
    });
    clothManager.add(tail);
  } else if (isHighTwin || isLowTwin) {
    const oy = isHighTwin ? 0.078 : -0.015;
    const drop = isHighTwin ? 0.52 : 0.36;
    [-1, 1].forEach((side) => {
      const tie = new THREE.TorusGeometry(0.024, 0.008, 8, 16);
      addGarmentMesh(backGroup, tie, accentMat, [side * 0.125, oy, -0.035], [0, side * 0.5, 0]);
      const twin = new VerletClothMesh(backGroup, hairMat, {
        cols: 7,
        rows: 12,
        width: 0.095,
        height: drop,
        pleatAmp: 0.012,
        windFactor: 1.45,
        anchorLocalOffset: new THREE.Vector3(side * 0.145, oy, -0.048),
        colliders,
      });
      clothManager.add(twin);
    });
  } else if (id === 'side_single_braid') {
    addBraidChain(headHolder, [-0.095, HEAD_CENTER_Y - 0.02, 0.015], 11, -0.025, 0.055, hairMat, accentMat);
  } else if (id === 'twin_short_chest_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(headHolder, [side * 0.096, HEAD_CENTER_Y - 0.02, 0.018], 8, side * 0.015, 0.055, hairMat, accentMat);
    });
  } else if (id === 'twin_long_waist_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(headHolder, [side * 0.098, HEAD_CENTER_Y - 0.02, 0.005], 16, side * 0.02, 0.03, hairMat, accentMat);
    });
  } else if (id === 'single_french_braid') {
    addBraidChain(backGroup, [0, 0.08, -0.088], 13, 0, -0.045, hairMat, accentMat);
  } else if (id === 'twin_french_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(backGroup, [side * 0.078, 0.06, -0.075], 13, side * 0.015, -0.03, hairMat, accentMat);
    });
  } else if (isHighBun) {
    const bun = new THREE.SphereGeometry(0.068, 18, 14);
    addGarmentMesh(headHolder, bun, hairMat, [0, HEAD_CENTER_Y + 0.145, -0.045]);
    const band = new THREE.TorusGeometry(0.052, 0.01, 8, 18);
    addGarmentMesh(headHolder, band, accentMat, [0, HEAD_CENTER_Y + 0.118, -0.042], [Math.PI / 2, 0, 0]);
    if (id === 'half_bun_down') {
      const sheet = new VerletClothMesh(backGroup, hairMat, {
        cols: 12,
        rows: 12,
        width: 0.25,
        height: 0.44,
        pleatAmp: 0.012,
        windFactor: 1.25,
        anchorLocalOffset: new THREE.Vector3(0, 0.05, -0.085),
        colliders,
      });
      clothManager.add(sheet);
    }
  } else if (isLowBun) {
    const bun = new THREE.SphereGeometry(0.062, 16, 14);
    addGarmentMesh(backGroup, bun, hairMat, [0, -0.018, -0.095]);
  } else {
    // Full flowing long back hair sheet with real-time Verlet physics & gentle waves
    const longHair = new VerletClothMesh(backGroup, hairMat, {
      cols: 14,
      rows: 14,
      width: 0.28,
      height: id === 'under_cap_hair' ? 0.34 : 0.56,
      pleatCount: isWavy ? 5 : 3,
      pleatAmp: isWavy ? 0.018 : 0.01,
      wrinkleAmp: isWavy ? 0.01 : 0.005,
      windFactor: 1.3,
      anchorLocalOffset: new THREE.Vector3(0, 0.065, -0.075),
      colliders,
    });
    clothManager.add(longHair);

    // Extra side layered volume strands
    [-0.105, 0.105].forEach((cx) => {
      backGroup.add(
        createHairLock(
          [
            new THREE.Vector3(cx * 0.85, 0.08, -0.02),
            new THREE.Vector3(cx * 1.15, -0.08, -0.075),
            new THREE.Vector3(cx * 1.1, -0.26, -0.068),
          ],
          0.036,
          0.038,
          0.008,
          hairMat,
          isWavy ? 0.012 : 0,
        ),
      );
    });
  }

  // 6. Special hair ornaments
  if (id === 'scarf_wrapped_hair') {
    const wrap = new THREE.TorusGeometry(0.122, 0.024, 10, 24);
    addGarmentMesh(headHolder, wrap, accentMat, [0, HEAD_CENTER_Y + 0.045, -0.01], [Math.PI / 2 - 0.18, 0, 0]);
    const stripe = new THREE.TorusGeometry(0.126, 0.009, 6, 24);
    addGarmentMesh(headHolder, stripe, thirdMat, [0, HEAD_CENTER_Y + 0.056, -0.012], [Math.PI / 2 - 0.18, 0, 0]);
  }
  if (id === 'big_bow_hair') {
    [-1, 1].forEach((side) => {
      const loop = new THREE.TorusGeometry(0.046, 0.016, 10, 18);
      loop.scale(1.3, 0.85, 0.55);
      addGarmentMesh(headHolder, loop, accentMat, [side * 0.052, HEAD_CENTER_Y + 0.128, -0.04], [0, side * 0.25, 0]);
    });
    const knot = new THREE.SphereGeometry(0.022, 10, 8);
    addGarmentMesh(headHolder, knot, accentMat, [0, HEAD_CENTER_Y + 0.128, -0.036]);
  }
  if (id === 'colorful_clips_hair') {
    for (let i = 0; i < 4; i++) {
      const clip = new THREE.BoxGeometry(0.034, 0.012, 0.008);
      const side = i < 2 ? -1 : 1;
      const row = i % 2;
      addGarmentMesh(
        headHolder,
        clip,
        accentMat,
        [side * 0.068, HEAD_CENTER_Y + 0.045 + row * 0.022, 0.114],
        [0, side * 0.35, side * -0.22],
      );
    }
  }
  if (id === 'star_hairpins') {
    [-1, 1].forEach((side) => {
      const star = new THREE.OctahedronGeometry(0.022, 0);
      star.scale(1.0, 1.0, 0.32);
      addGarmentMesh(headHolder, star, accentMat, [side * 0.072, HEAD_CENTER_Y + 0.055, 0.11], [0, side * 0.3, 0.4]);
    });
  }
}
