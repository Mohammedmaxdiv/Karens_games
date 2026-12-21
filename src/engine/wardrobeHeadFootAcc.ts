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

  const soleH = isPlatform ? 0.036 : isChunky ? 0.022 : isHeel ? 0.013 : isBallet ? 0.011 : 0.017;
  const width = isChunky || isSlipper ? 0.11 : 0.098;
  const len = isChunky ? 0.246 : 0.232;
  const halfW = width * 0.5;
  const halfL = len * 0.5;
  const soleBaseY = -0.048;

  // Sculpted ergonomic curved sneaker footprint (rounded toe, contoured midfoot arch, tapered heel)
  const buildErgonomicSoleGeo = (
    scaleX: number,
    scaleZ: number,
    height: number,
    bevel: number,
    toeSpring = 0.012,
  ): THREE.BufferGeometry => {
    const hw = halfW * scaleX;
    const hl = halfL * scaleZ;
    const shape = new THREE.Shape();
    // Shape plane maps X -> X, Y -> -Z once rotated -PI/2 around X
    shape.moveTo(0, -hl); // rear heel center
    shape.bezierCurveTo(hw * 0.72, -hl, hw * 0.88, -hl * 0.65, hw * 0.86, -hl * 0.26);
    shape.bezierCurveTo(hw * 0.82, -hl * 0.02, hw * 0.78, hl * 0.08, hw * 0.96, hl * 0.36); // arch waist to forefoot
    shape.bezierCurveTo(hw * 1.04, hl * 0.66, hw * 0.72, hl, 0, hl); // rounded toe
    shape.bezierCurveTo(-hw * 0.72, hl, -hw * 1.04, hl * 0.66, -hw * 0.96, hl * 0.36);
    shape.bezierCurveTo(-hw * 0.78, hl * 0.08, -hw * 0.82, -hl * 0.02, -hw * 0.86, -hl * 0.26);
    shape.bezierCurveTo(-hw * 0.88, -hl * 0.65, -hw * 0.72, -hl, 0, -hl);

    const extrudeDepth = Math.max(0.004, height - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: extrudeDepth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 16,
    });
    // Lay flat on XZ plane: local +Y becomes -Z, local +Z becomes +Y
    geo.rotateX(-Math.PI / 2);
    // Align bottom to Y = 0 and add gentle athletic toe-spring + subtle heel taper
    const pos = geo.attributes.position as THREE.BufferAttribute;
    let minY = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < minY) minY = y;
    }
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i) - minY;
      const z = pos.getZ(i);
      const toeT = THREE.MathUtils.clamp((z - hl * 0.38) / (hl * 0.62), 0, 1);
      const heelT = THREE.MathUtils.clamp((-z - hl * 0.45) / (hl * 0.55), 0, 1);
      // Slight athletic taper on upper edge of sole so it hugs upper cleanly without overhanging lip
      const topT = THREE.MathUtils.clamp(y / Math.max(height, 0.008), 0, 1);
      const taper = 1 - topT * 0.06;
      pos.setXYZ(
        i,
        x * taper,
        y + toeT * toeT * toeSpring + heelT * heelT * 0.003,
        z,
      );
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Primary sleek outsole flush with foot bottom
  const soleGeo = buildErgonomicSoleGeo(
    0.98,
    1.0,
    soleH,
    Math.min(0.0045, soleH * 0.25),
    isSandal || isSlipper || isBallet ? 0.006 : 0.014,
  );
  addGarmentMesh(footBone, soleGeo, soleMat, [0, soleBaseY, 0.056]);

  // Subtle slim contrasting outsole tread strip under sneakers/chunky/platform (zero brick look)
  if (!isSandal && !isSlipper && !isBallet) {
    const treadGeo = buildErgonomicSoleGeo(0.95, 0.98, 0.007, 0.002, isHeel ? 0.005 : 0.012);
    addGarmentMesh(footBone, treadGeo, accentMat, [0, soleBaseY - 0.001, 0.056]);
  }

  // Sculpted tapered oval heel only on low-heel dress shoe (replaces square block!)
  if (isHeel) {
    const heelGeo = new THREE.CylinderGeometry(0.026, 0.02, 0.026, 16);
    heelGeo.scale(1.05, 1.0, 0.95);
    addGarmentMesh(footBone, heelGeo, soleMat, [0, soleBaseY + 0.013, -0.024]);
  }

  // Toe bumper & crisp modern upper shell hugging the sculpted sole footprint snugly
  const upperBaseY = soleBaseY + soleH - 0.002;
  if (isSandal) {
    const strap1 = new THREE.TorusGeometry(halfW * 0.86, 0.01, 8, 18, Math.PI);
    strap1.scale(1.0, 0.65, 1.5);
    addGarmentMesh(footBone, strap1, upperMat, [0, upperBaseY + 0.004, 0.11], [0, 0, 0]);
    const strap2 = new THREE.TorusGeometry(halfW * 0.88, 0.011, 8, 18, Math.PI);
    strap2.scale(1.0, 0.72, 1.5);
    addGarmentMesh(footBone, strap2, upperMat, [0, upperBaseY + 0.01, 0.03], [0, 0, 0]);
    const ankleStrap = new THREE.TorusGeometry(0.044, 0.0085, 8, 16);
    addGarmentMesh(footBone, ankleStrap, upperMat, [0, 0.018, 0], [Math.PI / 2, 0, 0]);
  } else if (isSlipper) {
    const dome = new THREE.SphereGeometry(halfW * 0.94, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    dome.scale(0.96, 0.72, 1.48);
    addGarmentMesh(footBone, dome, upperMat, [0, upperBaseY, 0.072]);
    const trim = new THREE.TorusGeometry(halfW * 0.86, 0.014, 10, 18, Math.PI);
    addGarmentMesh(footBone, trim, accentMat, [0, upperBaseY + 0.022, 0.012], [0, Math.PI, 0]);
  } else if (isBallet) {
    const vamp = new THREE.SphereGeometry(halfW * 0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    vamp.scale(0.94, 0.54, 1.98);
    addGarmentMesh(footBone, vamp, upperMat, [0, upperBaseY + 0.001, 0.062]);
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.TorusGeometry(0.042, 0.005, 6, 16);
      addGarmentMesh(
        footBone,
        rib,
        accentMat,
        [0, upperBaseY + 0.04 + i * 0.026, -0.004],
        [Math.PI / 2 + (i % 2 === 0 ? 0.22 : -0.22), 0, 0],
      );
    }
  } else {
    // Sleek contoured sneaker / boot vamp seated cleanly inside sole rim
    const vamp = new THREE.SphereGeometry(halfW * 0.94, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
    vamp.scale(0.93, isChunky ? 0.82 : 0.72, 1.88);
    addGarmentMesh(footBone, vamp, upperMat, [0, upperBaseY, 0.066]);

    // Contoured rounded heel counter tapering cleanly into the collar
    const heelCup = new THREE.CylinderGeometry(0.044, halfW * 0.84, 0.068, 18);
    heelCup.scale(0.98, 1.0, 1.06);
    addGarmentMesh(footBone, heelCup, upperMat, [0, upperBaseY + 0.03, -0.012]);

    // Subtle padded collar rim hugging ankle smoothly
    const collarPad = new THREE.TorusGeometry(0.044, 0.0085, 8, 18);
    addGarmentMesh(footBone, collarPad, accentMat, [0, upperBaseY + 0.06, -0.008], [Math.PI / 2 - 0.14, 0, 0]);

    // Sleek front toe guard arc
    if (isChunky || itemId === 'high_top_sneakers' || itemId === 'short_sport_sneakers') {
      const accentCap = new THREE.TorusGeometry(halfW * 0.74, 0.0095, 8, 18, Math.PI);
      addGarmentMesh(footBone, accentCap, accentMat, [0, upperBaseY + 0.008, 0.128], [Math.PI / 2, 0, 0]);
    }

    // Crisp crossed front laces
    if (isLaced) {
      const laceMat = new THREE.MeshStandardMaterial({
        color: accentMat instanceof THREE.MeshPhysicalMaterial ? accentMat.color : '#f8fafc',
        roughness: 0.7,
      });
      const count = isTallBoot ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const lBar = new THREE.BoxGeometry(0.048, 0.0065, 0.01);
        addGarmentMesh(
          footBone,
          lBar,
          laceMat,
          [0, upperBaseY + 0.038 + i * 0.015, 0.072 - i * 0.017],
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
  const accentPrimary = colOpt.accent ?? colOpt.secondary ?? '#e2e8f0';
  const accentColor =
    colOpt.primary.toLowerCase() === '#ffffff' && accentPrimary.toLowerCase() === '#ffffff'
      ? '#cbd5e1'
      : accentPrimary.toLowerCase() === '#f4f6fa' && colOpt.primary.toLowerCase() === '#f8fafc'
        ? '#cbd5e1'
        : accentPrimary;
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.42,
    metalness: 0.08,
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

  const yTop = HEAD_CENTER_Y + 0.048;

  const addBaseballCap = (yawRad: number, meshBack = false) => {
    const g = new THREE.Group();
    g.position.set(0, yTop + 0.002, -0.004);
    g.rotation.y = yawRad;
    const domeGeo = new THREE.SphereGeometry(0.134, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
    domeGeo.scale(1.03, 0.95, 1.16);
    addGarmentMesh(g, domeGeo, mat);

    if (meshBack) {
      const backMesh = new THREE.SphereGeometry(0.136, 18, 12, Math.PI * 0.65, Math.PI * 0.7, 0.05, Math.PI * 0.5);
      backMesh.scale(1.03, 0.95, 1.16);
      addGarmentMesh(g, backMesh, secMat);
    }

    // Slightly curved modern visor brim clearing tucked bangs cleanly
    const brimGeo = new THREE.CylinderGeometry(0.128, 0.144, 0.013, 22, 1, false, -0.78, 1.56);
    brimGeo.scale(1.03, 1.0, 1.54);
    addGarmentMesh(g, brimGeo, mat, [0, -0.004, 0.072], [0.15, 0, 0]);
    const btn = new THREE.SphereGeometry(0.011, 10, 8);
    addGarmentMesh(g, btn, secMat, [0, 0.124, 0]);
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
        const pivot = new THREE.Group();
        pivot.name = 'HeldHandbagPivot';
        pivot.position.set(-0.028, -0.048, 0.008);
        rig.rightHand.add(pivot);

        // Rounded beveled leather tote body (composite multi-part craft)
        const bagShape = new THREE.Shape();
        bagShape.moveTo(-0.088, 0);
        bagShape.lineTo(0.088, 0);
        bagShape.lineTo(0.102, -0.145);
        bagShape.quadraticCurveTo(0.1, -0.168, 0.078, -0.168);
        bagShape.lineTo(-0.078, -0.168);
        bagShape.quadraticCurveTo(-0.1, -0.168, -0.102, -0.145);
        bagShape.closePath();

        const toteGeo = new THREE.ExtrudeGeometry(bagShape, {
          depth: 0.068,
          bevelEnabled: true,
          bevelThickness: 0.014,
          bevelSize: 0.01,
          bevelSegments: 3,
        });
        toteGeo.translate(0, 0, -0.034);
        toteGeo.rotateY(Math.PI / 2);
        addGarmentMesh(pivot, toteGeo, mat, [0, -0.062, 0]);

        // Contrast top rim band & gold magnetic clasp
        const trimGeo = new THREE.BoxGeometry(0.094, 0.02, 0.194);
        addGarmentMesh(pivot, trimGeo, secMat, [0, -0.064, 0]);
        const claspMat = new THREE.MeshStandardMaterial({
          color: '#d9b562',
          metalness: 0.88,
          roughness: 0.24,
        });
        const claspGeo = new THREE.BoxGeometry(0.012, 0.022, 0.034);
        addGarmentMesh(pivot, claspGeo, claspMat, [-0.05, -0.095, 0]);

        // Twin curved leather handles seated squarely inside the palm grip
        [-0.024, 0.024].forEach((ox) => {
          const handleGeo = new THREE.TorusGeometry(0.056, 0.0068, 8, 22, Math.PI);
          handleGeo.rotateY(Math.PI / 2);
          handleGeo.scale(1.0, 1.15, 0.92);
          addGarmentMesh(pivot, handleGeo, mat, [ox, -0.056, 0]);
        });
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
    const th = w * 0.32;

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

  const hatId = wardrobe.hatId;
  const hasCoveringHat =
    !!hatId &&
    hatId !== 'cat_ears_band' &&
    hatId !== 'bunny_ears_band' &&
    hatId !== 'wide_hairband';

  const backGroup = new THREE.Group();
  backGroup.name = 'KarinHairBack';
  rig.hairBackRoot.add(backGroup);

  // 1. Snug base hair cap shell with raised front hairline so bangs sit cleanly on the forehead
  const cap = new THREE.SphereGeometry(0.118, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  cap.scale(hasCoveringHat ? 0.92 : 0.97, hasCoveringHat ? 0.95 : 1.03, hasCoveringHat ? 0.95 : 1.02);
  cap.rotateX(-0.14);
  const capPos = cap.attributes.position;
  for (let i = 0; i < capPos.count; i++) {
    const cz = capPos.getZ(i);
    if (cz > 0.01) {
      const frontT = Math.min(1, (cz - 0.01) / 0.11);
      capPos.setY(i, Math.max(capPos.getY(i), frontT * 0.048));
      capPos.setZ(i, cz * (1 - frontT * 0.08));
    }
  }
  cap.computeVertexNormals();
  addGarmentMesh(headHolder, cap, hairMat, [0, HEAD_CENTER_Y + (hasCoveringHat ? 0.008 : 0.016), -0.016]);

  // 2. Signature Afro option replaces standard locks completely (flattens under covering hats)
  if (id === 'curly_afro_fluffy') {
    const afroScale = hasCoveringHat ? 0.72 : 1.0;
    const core = new THREE.SphereGeometry(0.165 * afroScale, 20, 16);
    core.scale(1.06, hasCoveringHat ? 0.74 : 0.98, 1.02);
    applyFoldDisplacement(core, { noiseAmp: 0.022 * afroScale, noiseFreq: 28, sineAmp: 0.014 * afroScale, pinTopY: 1.0 });
    addGarmentMesh(headHolder, core, hairMat, [0, HEAD_CENTER_Y + (hasCoveringHat ? 0.01 : 0.048), -0.032]);
    const puffCount = hasCoveringHat ? 12 : 22;
    for (let i = 0; i < puffCount; i++) {
      const phi = Math.acos(1 - (i + 0.5) / puffCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 0.145 * afroScale;
      const cx = Math.sin(phi) * Math.cos(theta) * r;
      const cy = HEAD_CENTER_Y + (hasCoveringHat ? 0.005 : 0.055) + Math.cos(phi) * r * (hasCoveringHat ? 0.5 : 0.9);
      const cz = -0.032 + Math.sin(phi) * Math.sin(theta) * r;
      if (cz > 0.075 && cy < HEAD_CENTER_Y + 0.06) continue;
      if (hasCoveringHat && cy > HEAD_CENTER_Y + 0.055) continue;
      const puff = new THREE.SphereGeometry(0.054 * afroScale, 10, 8);
      addGarmentMesh(headHolder, puff, hairMat, [cx, cy, cz]);
    }
    return;
  }

  // Classify styles so bangs & side locks genuinely change per hairstyle (zero frozen shared bangs!)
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
  const isUpdo = isHighBun || isLowBun || isHighPony || isLowPony || isSidePony;
  const isShortAny = isVeryShort || isShortNeck;

  // 3. Front bangs tailored specifically to each style category & tucked cleanly under covering hats
  const shortBangs = id === 'long_short_bangs' || isVeryShort;
  const sideBangs = id === 'long_side_bangs';
  const longBangs = id === 'long_front_bangs';
  const isStreaks = id === 'colored_front_streaks';
  const centerPart = id === 'long_center_part' || id === 'long_wavy_shoulders' || isShortNeck;

  const bangRootY = HEAD_CENTER_Y + (hasCoveringHat ? 0.054 : 0.104);
  const bangMidZ = hasCoveringHat ? 0.088 : 0.102;
  const bangRootZ = hasCoveringHat ? 0.072 : 0.036;

  if (isUpdo && id !== 'half_bun_down') {
    // Clean swept-back hairline with only delicate soft temple wisps (NO heavy frozen curtain bangs!)
    [-1, 1].forEach((side) => {
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.072, bangRootY - (hasCoveringHat ? 0.01 : 0.02), hasCoveringHat ? 0.055 : 0.048),
            new THREE.Vector3(side * 0.094, HEAD_CENTER_Y + 0.016, 0.064),
            new THREE.Vector3(side * 0.088, HEAD_CENTER_Y - 0.055, 0.054),
          ],
          0.012,
          0.014,
          0.0025,
          hairMat,
          0.004,
        ),
      );
      if (!hasCoveringHat) {
        // Swept-back crown sheen ribbon toward the bun/ponytail
        headHolder.add(
          createHairLock(
            [
              new THREE.Vector3(side * 0.032, HEAD_CENTER_Y + 0.108, 0.048),
              new THREE.Vector3(side * 0.048, HEAD_CENTER_Y + 0.114, -0.025),
              new THREE.Vector3(side * 0.02, HEAD_CENTER_Y + (isHighBun ? 0.122 : 0.065), -0.085),
            ],
            0.03,
            0.034,
            0.015,
            hairMat,
          ),
        );
      }
    });
  } else if (isShortAny) {
    // Textured layered short/masculine fringe hugging the brow (no rigid blocky girl bangs)
    const count = isVeryShort ? 7 : 7;
    for (let i = 0; i < count; i++) {
      const f = (i / (count - 1)) * 2 - 1;
      const partOff = centerPart ? Math.sign(f || 1) * 0.008 : 0;
      const xBase = f * 0.078 + partOff;
      const xTip = xBase + (centerPart ? Math.sign(f || 1) * 0.016 : 0.01 * (i % 2 === 0 ? 1 : -1));
      const tipY = HEAD_CENTER_Y + (isVeryShort ? 0.056 : 0.044) - (hasCoveringHat ? 0.014 : 0);
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(f * 0.046, bangRootY, bangRootZ),
            new THREE.Vector3(xBase * 0.86, HEAD_CENTER_Y + (hasCoveringHat ? 0.05 : 0.082), bangMidZ),
            new THREE.Vector3(xTip, tipY, hasCoveringHat ? 0.104 : 0.112),
          ],
          hasCoveringHat ? 0.018 : 0.026,
          hasCoveringHat ? 0.016 : 0.024,
          0.005,
          isStreaks && (i === 0 || i === count - 1) ? accentMat : hairMat,
          isWavy ? 0.003 : 0,
        ),
      );
    }
  } else {
    // Full smooth feathered bangs curved flush onto forehead with zero horn gap above crown
    const bangCount = 8;
    for (let i = 0; i < bangCount; i++) {
      const f = (i / (bangCount - 1)) * 2 - 1;
      const partGap = centerPart ? Math.sign(f || 1) * 0.007 : 0;
      const xBase = f * 0.078 + partGap;
      const xTip = sideBangs
        ? f * 0.072 + 0.03
        : centerPart
          ? f * 0.088 + partGap * 1.1
          : f * 0.082;
      const archCurve = centerPart ? -Math.abs(f) * 0.016 : 0;
      const tipY =
        HEAD_CENTER_Y +
        (shortBangs ? 0.058 : longBangs ? 0.024 : isBob ? 0.036 : 0.04) +
        archCurve -
        (hasCoveringHat ? 0.016 : 0);
      const lock = createHairLock(
        [
          new THREE.Vector3(f * 0.042, bangRootY, bangRootZ),
          new THREE.Vector3(xBase * 0.82, HEAD_CENTER_Y + (hasCoveringHat ? 0.05 : 0.084), bangMidZ),
          new THREE.Vector3(xBase * 0.94, HEAD_CENTER_Y + (hasCoveringHat ? 0.04 : 0.062), hasCoveringHat ? 0.104 : 0.112),
          new THREE.Vector3(xTip, tipY, hasCoveringHat ? 0.104 : 0.11),
        ],
        hasCoveringHat ? 0.018 : 0.028,
        hasCoveringHat ? 0.02 : 0.03,
        0.005,
        isStreaks && (i === 0 || i === bangCount - 1) ? accentMat : hairMat,
        isWavy ? 0.003 : 0,
      );
      headHolder.add(lock);
    }
  }

  // 4. Side face-framing strands tailored cleanly per style (NO rigid frozen long cheek tubes!)
  [-1, 1].forEach((side) => {
    const matToUse = isStreaks ? accentMat : hairMat;
    if (isVeryShort) {
      // Short clean tapered sideburns ending at ear level
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.088, HEAD_CENTER_Y + 0.056, 0.015),
            new THREE.Vector3(side * 0.102, HEAD_CENTER_Y + 0.005, 0.018),
            new THREE.Vector3(side * 0.096, HEAD_CENTER_Y - 0.035, 0.016),
          ],
          0.02,
          0.016,
          0.003,
          matToUse,
        ),
      );
    } else if (isUpdo && id !== 'half_bun_down') {
      // Subtle tucked ear wisps only (kept close to skull)
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.088, HEAD_CENTER_Y + 0.048, 0.012),
            new THREE.Vector3(side * 0.104, HEAD_CENTER_Y - 0.01, 0.018),
            new THREE.Vector3(side * 0.098, HEAD_CENTER_Y - 0.055, 0.008),
          ],
          0.014,
          0.012,
          0.002,
          matToUse,
        ),
      );
    } else {
      const tipY = isBob
        ? HEAD_CENTER_Y - 0.105
        : isShortNeck
          ? HEAD_CENTER_Y - 0.115
          : HEAD_CENTER_Y - 0.21;
      const tipX = isBob ? side * 0.086 : side * 0.098;
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.082, HEAD_CENTER_Y + (hasCoveringHat ? 0.052 : 0.075), 0.022),
            new THREE.Vector3(side * 0.106, HEAD_CENTER_Y - 0.005, 0.04),
            new THREE.Vector3(side * 0.104, (HEAD_CENTER_Y + tipY) * 0.5, 0.038),
            new THREE.Vector3(tipX, tipY, 0.03),
          ],
          0.022,
          0.02,
          0.004,
          matToUse,
          isWavy ? 0.007 : 0,
        ),
      );
    }
  });

  // 5. Back silhouette & dynamic Verlet hair sheets (with strong collisionMargin to clear hoodies & scarves!)
  if (isVeryShort) {
    [-0.075, -0.038, 0, 0.038, 0.075].forEach((nx) => {
      backGroup.add(
        createHairLock(
          [
            new THREE.Vector3(nx, hasCoveringHat ? 0.04 : 0.08, -0.028),
            new THREE.Vector3(nx * 1.06, -0.01, -0.076),
            new THREE.Vector3(nx * 0.96, -0.072, -0.058),
          ],
          0.038,
          0.034,
          0.008,
          hairMat,
        ),
      );
    });
  } else if (isBob || isShortNeck) {
    const dropLen = isBob ? -0.145 : -0.175;
    [-0.096, -0.056, -0.018, 0.018, 0.056, 0.096].forEach((cx) => {
      backGroup.add(
        createHairLock(
          [
            new THREE.Vector3(cx * 0.86, hasCoveringHat ? 0.045 : 0.088, -0.026),
            new THREE.Vector3(cx * 1.12, -0.018, -0.098),
            new THREE.Vector3(cx * 1.0, dropLen, -0.088),
          ],
          0.042,
          0.04,
          0.009,
          hairMat,
          isWavy ? 0.009 : 0,
        ),
      );
    });
  } else if (isHighPony || isLowPony || isSidePony) {
    const ox = isSidePony ? 0.105 : 0;
    const oy = isHighPony
      ? hasCoveringHat ? 0.018 : 0.095
      : isSidePony
        ? hasCoveringHat ? 0.012 : 0.045
        : -0.018;
    const oz = isSidePony ? -0.042 : -0.118;
    const tie = new THREE.TorusGeometry(0.026, 0.0085, 8, 16);
    addGarmentMesh(backGroup, tie, accentMat, [ox, oy, oz], [0.2, isSidePony ? 0.6 : 0, 0]);
    const tail = new VerletClothMesh(backGroup, hairMat, {
      cols: 8,
      rows: 14,
      width: 0.12,
      height: isHighPony ? 0.44 : 0.39,
      pleatAmp: 0.013,
      wrinkleAmp: 0.007,
      windFactor: 1.35,
      damping: 0.94,
      iterations: 6,
      collisionMargin: 0.032,
      anchorLocalOffset: new THREE.Vector3(ox, oy, oz - 0.014),
      colliders,
    });
    clothManager.add(tail);
  } else if (isHighTwin || isLowTwin) {
    const oy = isHighTwin ? (hasCoveringHat ? 0.012 : 0.072) : -0.018;
    const drop = isHighTwin ? 0.48 : 0.34;
    [-1, 1].forEach((side) => {
      const tie = new THREE.TorusGeometry(0.024, 0.008, 8, 16);
      addGarmentMesh(backGroup, tie, accentMat, [side * 0.122, oy, -0.045], [0, side * 0.5, 0]);
      const twin = new VerletClothMesh(backGroup, hairMat, {
        cols: 7,
        rows: 12,
        width: 0.092,
        height: drop,
        pleatAmp: 0.011,
        windFactor: 1.3,
        damping: 0.94,
        iterations: 6,
        collisionMargin: 0.03,
        anchorLocalOffset: new THREE.Vector3(side * 0.145, oy, -0.06),
        colliders,
      });
      clothManager.add(twin);
    });
  } else if (id === 'side_single_braid') {
    addBraidChain(headHolder, [-0.098, HEAD_CENTER_Y - 0.02, 0.018], 11, -0.025, 0.055, hairMat, accentMat);
  } else if (id === 'twin_short_chest_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(headHolder, [side * 0.098, HEAD_CENTER_Y - 0.02, 0.02], 8, side * 0.015, 0.055, hairMat, accentMat);
    });
  } else if (id === 'twin_long_waist_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(headHolder, [side * 0.102, HEAD_CENTER_Y - 0.02, 0.008], 15, side * 0.02, 0.03, hairMat, accentMat);
    });
  } else if (id === 'single_french_braid') {
    addBraidChain(backGroup, [0, hasCoveringHat ? 0.025 : 0.075, -0.118], 13, 0, -0.055, hairMat, accentMat);
  } else if (id === 'twin_french_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(backGroup, [side * 0.08, hasCoveringHat ? 0.02 : 0.06, -0.102], 13, side * 0.015, -0.04, hairMat, accentMat);
    });
  } else if (isHighBun) {
    // Under covering hats, tuck the top bun cleanly down at the nape so it NEVER pierces the crown!
    if (hasCoveringHat) {
      if (id === 'high_top_bun') {
        const lowBun = new THREE.SphereGeometry(0.052, 16, 12);
        addGarmentMesh(backGroup, lowBun, hairMat, [0, -0.024, -0.108]);
        const band = new THREE.TorusGeometry(0.04, 0.008, 8, 16);
        addGarmentMesh(backGroup, band, accentMat, [0, -0.024, -0.088], [0, 0, 0]);
      }
    } else {
      const bun = new THREE.SphereGeometry(0.066, 18, 14);
      addGarmentMesh(headHolder, bun, hairMat, [0, HEAD_CENTER_Y + 0.145, -0.045]);
      const band = new THREE.TorusGeometry(0.05, 0.0095, 8, 18);
      addGarmentMesh(headHolder, band, accentMat, [0, HEAD_CENTER_Y + 0.118, -0.042], [Math.PI / 2, 0, 0]);
    }
    if (id === 'half_bun_down') {
      const sheet = new VerletClothMesh(backGroup, hairMat, {
        cols: 12,
        rows: 12,
        width: 0.25,
        height: 0.42,
        pleatAmp: 0.012,
        windFactor: 1.2,
        damping: 0.94,
        iterations: 6,
        collisionMargin: 0.032,
        anchorLocalOffset: new THREE.Vector3(0, 0.035, -0.118),
        colliders,
      });
      clothManager.add(sheet);
    }
  } else if (isLowBun) {
    const bun = new THREE.SphereGeometry(0.058, 16, 14);
    addGarmentMesh(backGroup, bun, hairMat, [0, -0.022, -0.108]);
  } else {
    // Dense curved nape locks hugging occiput seamlessly from crown cap down to back hair
    [-0.086, -0.044, 0, 0.044, 0.086].forEach((cx) => {
      backGroup.add(
        createHairLock(
          [
            new THREE.Vector3(cx * 0.84, hasCoveringHat ? 0.042 : 0.088, -0.018),
            new THREE.Vector3(cx * 1.04, -0.018, -0.096),
            new THREE.Vector3(cx * 0.98, -0.125, -0.092),
          ],
          0.044,
          0.042,
          0.014,
          hairMat,
          isWavy ? 0.006 : 0,
        ),
      );
    });

    // Full flowing long back hair sheet anchored snugly at occiput (zero floating side-profile gap!)
    const longHair = new VerletClothMesh(backGroup, hairMat, {
      cols: 14,
      rows: 14,
      width: 0.25,
      height: id === 'under_cap_hair' ? 0.34 : 0.52,
      pleatCount: isWavy ? 5 : 3,
      pleatAmp: isWavy ? 0.014 : 0.009,
      wrinkleAmp: isWavy ? 0.008 : 0.005,
      windFactor: 0.52,
      damping: 0.955,
      iterations: 6,
      collisionMargin: 0.028,
      anchorLocalOffset: new THREE.Vector3(0, hasCoveringHat ? 0.024 : 0.042, -0.092),
      colliders,
    });
    clothManager.add(longHair);

    // Extra side layered back volume strands bridging cap to shoulders cleanly
    [-0.102, 0.102].forEach((cx) => {
      backGroup.add(
        createHairLock(
          [
            new THREE.Vector3(cx * 0.86, hasCoveringHat ? 0.036 : 0.072, -0.022),
            new THREE.Vector3(cx * 1.1, -0.082, -0.086),
            new THREE.Vector3(cx * 1.06, -0.24, -0.098),
          ],
          0.036,
          0.036,
          0.008,
          hairMat,
          isWavy ? 0.009 : 0,
        ),
      );
    });
  }

  // 6. Special hair ornaments (suppress tall crown bows under covering hats!)
  if (id === 'scarf_wrapped_hair' && !hasCoveringHat) {
    const wrap = new THREE.TorusGeometry(0.122, 0.024, 10, 24);
    addGarmentMesh(headHolder, wrap, accentMat, [0, HEAD_CENTER_Y + 0.045, -0.01], [Math.PI / 2 - 0.18, 0, 0]);
    const stripe = new THREE.TorusGeometry(0.126, 0.009, 6, 24);
    addGarmentMesh(headHolder, stripe, thirdMat, [0, HEAD_CENTER_Y + 0.056, -0.012], [Math.PI / 2 - 0.18, 0, 0]);
  }
  if (id === 'big_bow_hair') {
    const bowY = hasCoveringHat ? -0.012 : HEAD_CENTER_Y + 0.128;
    const bowZ = hasCoveringHat ? -0.118 : -0.04;
    const bowParent = hasCoveringHat ? backGroup : headHolder;
    [-1, 1].forEach((side) => {
      const loop = new THREE.TorusGeometry(hasCoveringHat ? 0.038 : 0.046, 0.014, 10, 18);
      loop.scale(1.3, 0.85, 0.55);
      addGarmentMesh(bowParent, loop, accentMat, [side * (hasCoveringHat ? 0.042 : 0.052), bowY, bowZ], [0, side * 0.25, 0]);
    });
    const knot = new THREE.SphereGeometry(hasCoveringHat ? 0.018 : 0.022, 10, 8);
    addGarmentMesh(bowParent, knot, accentMat, [0, bowY, bowZ + 0.004]);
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
        [side * 0.068, HEAD_CENTER_Y + (hasCoveringHat ? 0.032 : 0.045) + row * 0.02, 0.114],
        [0, side * 0.35, side * -0.22],
      );
    }
  }
  if (id === 'star_hairpins') {
    [-1, 1].forEach((side) => {
      const star = new THREE.OctahedronGeometry(0.02, 0);
      star.scale(1.0, 1.0, 0.32);
      addGarmentMesh(headHolder, star, accentMat, [side * 0.072, HEAD_CENTER_Y + (hasCoveringHat ? 0.036 : 0.055), 0.11], [0, side * 0.3, 0.4]);
    });
  }
}
