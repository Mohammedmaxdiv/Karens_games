import * as THREE from 'three';
import {
  findWardrobeItem,
  getWardrobeFitScale,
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
  shoeFit: number,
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

  // Sized generously so VRM heel and toes sit completely inside every shoe
  const soleH = isPlatform ? 0.036 : isChunky ? 0.022 : isHeel ? 0.013 : isBallet ? 0.011 : 0.017;
  const width = isChunky || isSlipper ? 0.126 : 0.114;
  const len = isChunky ? 0.284 : 0.268;
  const soleZ = 0.042;
  const halfW = width * 0.5;
  const halfL = len * 0.5;
  const soleBaseY = -0.052;

  // Group scales smoothly around ground plane contact so Fit slider never floats/sinks shoe
  const shoeGroup = new THREE.Group();
  shoeGroup.position.set(0, soleBaseY * (1 - shoeFit), 0);
  shoeGroup.scale.setScalar(shoeFit);
  footBone.add(shoeGroup);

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
    shape.moveTo(0, -hl);
    shape.bezierCurveTo(hw * 0.72, -hl, hw * 0.88, -hl * 0.65, hw * 0.86, -hl * 0.26);
    shape.bezierCurveTo(hw * 0.82, -hl * 0.02, hw * 0.78, hl * 0.08, hw * 0.96, hl * 0.36);
    shape.bezierCurveTo(hw * 1.04, hl * 0.66, hw * 0.72, hl, 0, hl);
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
    geo.rotateX(-Math.PI / 2);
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
      const topT = THREE.MathUtils.clamp(y / Math.max(height, 0.008), 0, 1);
      const taper = 1 - topT * 0.05;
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

  // Primary sleek outsole flush with ground and enclosing full VRM heel + toes
  const soleGeo = buildErgonomicSoleGeo(
    0.99,
    1.0,
    soleH,
    Math.min(0.0045, soleH * 0.25),
    isSandal || isSlipper || isBallet ? 0.006 : 0.013,
  );
  addGarmentMesh(shoeGroup, soleGeo, soleMat, [0, soleBaseY, soleZ]);

  if (!isSandal && !isSlipper && !isBallet) {
    const treadGeo = buildErgonomicSoleGeo(0.96, 0.98, 0.007, 0.002, isHeel ? 0.005 : 0.011);
    addGarmentMesh(shoeGroup, treadGeo, accentMat, [0, soleBaseY - 0.001, soleZ]);
  }

  if (isHeel) {
    const heelGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.026, 16);
    heelGeo.scale(1.06, 1.0, 0.96);
    addGarmentMesh(shoeGroup, heelGeo, soleMat, [0, soleBaseY + 0.013, soleZ - halfL * 0.66]);
  }

  const upperBaseY = soleBaseY + soleH - 0.002;
  if (isSandal) {
    const strap1 = new THREE.TorusGeometry(halfW * 0.88, 0.011, 8, 18, Math.PI);
    strap1.scale(1.0, 0.72, 1.55);
    addGarmentMesh(shoeGroup, strap1, upperMat, [0, upperBaseY + 0.006, soleZ + 0.056], [0, 0, 0]);
    const strap2 = new THREE.TorusGeometry(halfW * 0.9, 0.012, 8, 18, Math.PI);
    strap2.scale(1.0, 0.78, 1.55);
    addGarmentMesh(shoeGroup, strap2, upperMat, [0, upperBaseY + 0.012, soleZ - 0.018], [0, 0, 0]);
    const heelStrap = new THREE.TorusGeometry(halfW * 0.86, 0.0095, 8, 18, Math.PI);
    heelStrap.scale(0.96, 0.68, 1.2);
    addGarmentMesh(shoeGroup, heelStrap, upperMat, [0, upperBaseY + 0.032, soleZ - halfL * 0.64], [0, Math.PI, 0]);
    const ankleStrap = new THREE.TorusGeometry(0.052, 0.009, 8, 18);
    addGarmentMesh(shoeGroup, ankleStrap, upperMat, [0, 0.018, -0.008], [Math.PI / 2, 0, 0]);
  } else if (isSlipper) {
    const dome = new THREE.SphereGeometry(halfW * 0.96, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    dome.scale(0.97, 0.74, 1.62);
    addGarmentMesh(shoeGroup, dome, upperMat, [0, upperBaseY, soleZ + 0.022]);
    const trim = new THREE.TorusGeometry(halfW * 0.88, 0.014, 10, 18, Math.PI);
    addGarmentMesh(shoeGroup, trim, accentMat, [0, upperBaseY + 0.022, soleZ - 0.042], [0, Math.PI, 0]);
  } else if (isBallet) {
    const vamp = new THREE.SphereGeometry(halfW * 0.94, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    vamp.scale(0.95, 0.56, 2.08);
    addGarmentMesh(shoeGroup, vamp, upperMat, [0, upperBaseY + 0.001, soleZ + 0.008]);
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.TorusGeometry(0.048, 0.0055, 6, 16);
      addGarmentMesh(
        shoeGroup,
        rib,
        accentMat,
        [0, upperBaseY + 0.04 + i * 0.026, -0.006],
        [Math.PI / 2 + (i % 2 === 0 ? 0.22 : -0.22), 0, 0],
      );
    }
  } else {
    const vamp = new THREE.SphereGeometry(halfW * 0.96, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
    vamp.scale(0.94, isChunky ? 0.84 : 0.75, 2.02);
    addGarmentMesh(shoeGroup, vamp, upperMat, [0, upperBaseY, soleZ + 0.012]);

    // Deeper rounded heel counter enclosing the VRM heel cleanly
    const heelCup = new THREE.CylinderGeometry(0.052, halfW * 0.86, 0.072, 18);
    heelCup.scale(0.98, 1.0, 1.12);
    addGarmentMesh(shoeGroup, heelCup, upperMat, [0, upperBaseY + 0.034, soleZ - halfL * 0.58]);

    const collarPad = new THREE.TorusGeometry(0.052, 0.0095, 8, 18);
    addGarmentMesh(shoeGroup, collarPad, accentMat, [0, upperBaseY + 0.064, soleZ - halfL * 0.54], [Math.PI / 2 - 0.14, 0, 0]);

    if (isChunky || itemId === 'high_top_sneakers' || itemId === 'short_sport_sneakers') {
      const accentCap = new THREE.TorusGeometry(halfW * 0.76, 0.01, 8, 18, Math.PI);
      addGarmentMesh(shoeGroup, accentCap, accentMat, [0, upperBaseY + 0.008, soleZ + halfL * 0.62], [Math.PI / 2, 0, 0]);
    }

    if (isLaced) {
      const laceMat = new THREE.MeshStandardMaterial({
        color: accentMat instanceof THREE.MeshPhysicalMaterial ? accentMat.color : '#f8fafc',
        roughness: 0.7,
      });
      const count = isTallBoot ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const lBar = new THREE.BoxGeometry(0.052, 0.0068, 0.01);
        addGarmentMesh(
          shoeGroup,
          lBar,
          laceMat,
          [0, upperBaseY + 0.04 + i * 0.015, soleZ + 0.022 - i * 0.017],
          [0.35, i % 2 === 0 ? 0.18 : -0.18, 0],
        );
      }
    }
  }

  const shaftFit = THREE.MathUtils.clamp(shoeFit, 0.96, 1.1);
  if (isHighTop) {
    const collar = new THREE.CylinderGeometry(0.058 * shaftFit, 0.055 * shaftFit, 0.145, 18);
    applyFoldDisplacement(collar, { sineAmp: 0.003, noiseAmp: 0.002 });
    addGarmentMesh(shinBone, collar, upperMat, [0, -0.34, 0.002]);
    const rim = new THREE.TorusGeometry(0.058 * shaftFit, 0.009, 8, 18);
    addGarmentMesh(shinBone, rim, accentMat, [0, -0.27, 0.002], [Math.PI / 2, 0, 0]);
  }

  if (isTallBoot) {
    const shaft = new THREE.CylinderGeometry(0.072 * shaftFit, 0.058 * shaftFit, 0.38, 20, 8, false);
    applyFoldDisplacement(shaft, { sineAmp: 0.004, noiseAmp: 0.003, pinTopY: 0.9 });
    addGarmentMesh(shinBone, shaft, upperMat, [0, -0.21, -0.002]);
    const topRim = new THREE.TorusGeometry(0.072 * shaftFit, 0.009, 8, 20);
    addGarmentMesh(shinBone, topRim, upperMat, [0, -0.025, -0.002], [Math.PI / 2, 0, 0]);

    if (itemId === 'tall_lace_and_plain_boots' || itemId === 'knee_laced_boots' || itemId === 'tall_sport_boots') {
      const laceMat = accentMat;
      for (let i = 0; i < 6; i++) {
        const y = -0.35 + i * 0.055;
        const bar1 = new THREE.BoxGeometry(0.056, 0.007, 0.01);
        addGarmentMesh(shinBone, bar1, laceMat, [0, y, 0.062 * shaftFit + i * 0.002], [0, 0, 0.28]);
        const bar2 = new THREE.BoxGeometry(0.056, 0.007, 0.01);
        addGarmentMesh(shinBone, bar2, laceMat, [0, y, 0.064 * shaftFit + i * 0.002], [0, 0, -0.28]);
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
  const shoeFit = getWardrobeFitScale(wardrobe, 'shoes');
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

  buildSingleModernShoe(rig.leftFoot, rig.leftLowerLeg, item.id, upperMat, soleMat, accentMat, shoeFit);
  buildSingleModernShoe(rig.rightFoot, rig.rightLowerLeg, item.id, upperMat, soleMat, accentMat, shoeFit);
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
  const hatFit = getWardrobeFitScale(wardrobe, 'hats');
  const mat = createWardrobeFabricMaterial(colOpt, item.fabric);
  const secMat = createWardrobeFabricMaterial(
    { id: 'hsec', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
    item.fabric,
    { meshBack: item.id === 'mesh_trucker_cap' },
  );

  // Scale all hats uniformly around exact head center
  const hatRoot = new THREE.Group();
  hatRoot.position.set(0, HEAD_CENTER_Y, 0);
  hatRoot.scale.setScalar(hatFit);
  headHolder.add(hatRoot);

  const yTop = 0.044;

  const addBaseballCap = (yawRad: number, meshBack = false) => {
    const g = new THREE.Group();
    g.position.set(0, yTop, -0.006);
    g.rotation.y = yawRad;
    // Snug VRM-proportioned baseball cap dome (enlarged slightly so side hair stays cleanly tucked inside)
    const domeGeo = new THREE.SphereGeometry(0.12, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.57);
    domeGeo.scale(1.04, 0.95, 1.15);
    addGarmentMesh(g, domeGeo, mat);

    if (meshBack) {
      const backMesh = new THREE.SphereGeometry(0.122, 18, 12, Math.PI * 0.65, Math.PI * 0.7, 0.05, Math.PI * 0.5);
      backMesh.scale(1.04, 0.95, 1.15);
      addGarmentMesh(g, backMesh, secMat);
    }

    const brimGeo = new THREE.CylinderGeometry(0.11, 0.124, 0.011, 22, 1, false, -0.78, 1.56);
    brimGeo.scale(1.03, 1.0, 1.38);
    addGarmentMesh(g, brimGeo, mat, [0, -0.004, 0.06], [0.16, 0, 0]);
    const btn = new THREE.SphereGeometry(0.009, 10, 8);
    addGarmentMesh(g, btn, secMat, [0, 0.113, 0]);
    hatRoot.add(g);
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
      [-1, 1].forEach((side) => {
        const loop = new THREE.TorusGeometry(0.026, 0.01, 8, 16);
        loop.scale(1.25, 0.8, 0.6);
        addGarmentMesh(hatRoot, loop, secMat, [side * 0.032, yTop + 0.084, 0.048], [0.25, side * 0.2, 0]);
      });
      const knot = new THREE.SphereGeometry(0.013, 10, 8);
      addGarmentMesh(hatRoot, knot, secMat, [0, yTop + 0.084, 0.054]);
      break;
    }
    case 'full_head_wrap_hat': {
      const wrapGeo = new THREE.SphereGeometry(0.118, 24, 18, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI * 0.92);
      applyFoldDisplacement(wrapGeo, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(hatRoot, wrapGeo, mat, [0, 0.008, -0.01], [0, Math.PI, 0]);
      break;
    }
    case 'bucket_hat': {
      const crown = new THREE.CylinderGeometry(0.104, 0.114, 0.084, 22);
      applyFoldDisplacement(crown, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.036, -0.004]);
      const brim = new THREE.CylinderGeometry(0.115, 0.178, 0.054, 26, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.007, sineFreqX: 6 });
      addGarmentMesh(hatRoot, brim, mat, [0, yTop - 0.006, -0.004]);
      break;
    }
    case 'short_beanie': {
      const dome = new THREE.SphereGeometry(0.114, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
      dome.scale(1.0, 1.02, 1.04);
      applyFoldDisplacement(dome, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(hatRoot, dome, mat, [0, yTop + 0.004, -0.01], [-0.15, 0, 0]);
      const cuff = new THREE.TorusGeometry(0.112, 0.019, 10, 22);
      addGarmentMesh(hatRoot, cuff, mat, [0, yTop + 0.006, -0.008], [Math.PI / 2 - 0.15, 0, 0]);
      break;
    }
    case 'long_slouch_beanie': {
      const dome = new THREE.SphereGeometry(0.115, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
      dome.scale(1.01, 1.04, 1.24);
      addGarmentMesh(hatRoot, dome, mat, [0, yTop + 0.008, -0.024], [-0.28, 0, 0]);
      const cuff = new THREE.TorusGeometry(0.112, 0.019, 10, 22);
      addGarmentMesh(hatRoot, cuff, mat, [0, yTop + 0.005, -0.008], [Math.PI / 2 - 0.16, 0, 0]);
      const slouchTail = new VerletClothMesh(hatRoot, mat, {
        cols: 10,
        rows: 8,
        width: 0.128,
        height: 0.2,
        pleatAmp: 0.007,
        windFactor: 1.1,
        anchorLocalOffset: new THREE.Vector3(0, yTop + 0.036, -0.126),
      });
      clothManager.add(slouchTail);
      break;
    }
    case 'wide_angler_hat': {
      const crown = new THREE.CylinderGeometry(0.1, 0.112, 0.095, 22);
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.038, -0.004]);
      const brim = new THREE.CylinderGeometry(0.114, 0.235, 0.036, 28, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.01, sineFreqX: 5 });
      addGarmentMesh(hatRoot, brim, mat, [0, yTop - 0.004, -0.004]);
      break;
    }
    case 'wide_hairband': {
      const band = new THREE.TorusGeometry(0.108, 0.019, 10, 28, Math.PI * 1.15);
      band.scale(1.0, 1.06, 0.85);
      addGarmentMesh(hatRoot, band, mat, [0, 0.024, 0.008], [-0.28, 0, -Math.PI * 0.075]);
      break;
    }
    case 'wide_brim_sun_hat': {
      const crown = new THREE.SphereGeometry(0.11, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.008, -0.005]);
      const brim = new THREE.CylinderGeometry(0.11, 0.245, 0.018, 30, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.01, sineFreqX: 6 });
      addGarmentMesh(hatRoot, brim, mat, [0, yTop + 0.008, -0.005]);
      break;
    }
    case 'headband_hat': {
      const crown = new THREE.SphereGeometry(0.112, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.006, -0.006]);
      const strap = new THREE.TorusGeometry(0.112, 0.015, 10, 26);
      addGarmentMesh(hatRoot, strap, secMat, [0, yTop + 0.012, -0.004], [Math.PI / 2, 0, 0]);
      break;
    }
    case 'festive_cone_hat': {
      const cone = new THREE.ConeGeometry(0.112, 0.3, 22);
      addGarmentMesh(hatRoot, cone, mat, [0.018, yTop + 0.125, -0.018], [-0.24, 0, -0.18]);
      const furTrim = new THREE.TorusGeometry(0.112, 0.022, 10, 24);
      addGarmentMesh(hatRoot, furTrim, secMat, [0, yTop + 0.006, -0.005], [Math.PI / 2 - 0.12, 0, 0]);
      const pom = new THREE.SphereGeometry(0.026, 12, 10);
      addGarmentMesh(hatRoot, pom, secMat, [0.05, yTop + 0.265, -0.056]);
      break;
    }
    case 'cat_ears_band': {
      const band = new THREE.TorusGeometry(0.106, 0.01, 8, 24, Math.PI * 1.1);
      addGarmentMesh(hatRoot, band, mat, [0, 0.026, 0.004], [-0.15, 0, -Math.PI * 0.05]);
      [-1, 1].forEach((side) => {
        const ear = new THREE.ConeGeometry(0.034, 0.078, 4);
        addGarmentMesh(hatRoot, ear, mat, [side * 0.064, yTop + 0.084, 0.006], [0.08, Math.PI / 4, side * -0.28]);
        const inner = new THREE.ConeGeometry(0.02, 0.052, 4);
        addGarmentMesh(hatRoot, inner, secMat, [side * 0.063, yTop + 0.078, 0.018], [0.12, Math.PI / 4, side * -0.28]);
      });
      break;
    }
    case 'bunny_ears_band': {
      const band = new THREE.TorusGeometry(0.106, 0.01, 8, 24, Math.PI * 1.1);
      addGarmentMesh(hatRoot, band, mat, [0, 0.026, 0.004], [-0.15, 0, -Math.PI * 0.05]);
      [-1, 1].forEach((side) => {
        const ear = new THREE.CapsuleGeometry(0.021, 0.132, 6, 12);
        ear.scale(0.85, 1.0, 0.42);
        addGarmentMesh(hatRoot, ear, mat, [side * 0.05, yTop + 0.145, -0.004], [-0.08, 0, side * -0.2]);
        const inner = new THREE.CapsuleGeometry(0.012, 0.095, 6, 10);
        inner.scale(0.85, 1.0, 0.25);
        addGarmentMesh(hatRoot, inner, secMat, [side * 0.049, yTop + 0.14, 0.005], [-0.08, 0, side * -0.2]);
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
  const isMasc = config.genderStyle === 'masculine';
  const bottomFit = getWardrobeFitScale(wardrobe, 'bottoms');
  const scarfFit = getWardrobeFitScale(wardrobe, 'scarf');
  const topFit = getWardrobeFitScale(wardrobe, 'tops');
  const isHighWaist = wardrobe.bottomId === 'high_waist_wide_pants';
  const hasBulkyTop =
    wardrobe.topId === 'puffer_jacket' ||
    wardrobe.topId === 'oversized_hoodie' ||
    wardrobe.topId === 'winter_hood_sweater' ||
    wardrobe.topId === 'winter_pocket_sweater' ||
    wardrobe.topId === 'oversized_long_blazer';

  // Match waistband radii to buildPantsBase so belts/pouches sit flush with zero gap
  const waistBaseRx = 0.132 * hw * 1.24 * 0.96 * bottomFit * 1.02;
  const waistBaseRz = 0.104 * 1.22 * 0.96 * bottomFit * 1.07;
  const waistY = isHighWaist ? 0.158 : 0.088;

  // Shared helper for articulated draped necklaces (chain curve + links + swinging pendant pivot)
  const buildDrapedNecklace = (
    chainMat: THREE.Material,
    tubeRadius: number,
    dropY: number,
    frontOutZ: number,
    withLinks: boolean,
  ): THREE.Group => {
    const zClear = frontOutZ + (hasBulkyTop ? 0.028 : 0.008) + (topFit - 1) * 0.07;
    const pts = [
      new THREE.Vector3(0, 0.174, -0.058),
      new THREE.Vector3(0.064, 0.168, -0.032),
      new THREE.Vector3(0.088, 0.158, 0.048),
      new THREE.Vector3(0.062, dropY + 0.044, zClear * 0.96),
      new THREE.Vector3(0, dropY, zClear),
      new THREE.Vector3(-0.062, dropY + 0.044, zClear * 0.96),
      new THREE.Vector3(-0.088, 0.158, 0.048),
      new THREE.Vector3(-0.064, 0.168, -0.032),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, tubeRadius, 8, true);
    addGarmentMesh(rig.chest, tubeGeo, chainMat);

    if (withLinks) {
      const linkCount = 14;
      for (let i = 0; i < linkCount; i++) {
        const t = i / linkCount;
        const p = curve.getPointAt(t);
        const linkGeo = new THREE.TorusGeometry(tubeRadius * 1.65, tubeRadius * 0.45, 5, 10);
        const link = new THREE.Mesh(linkGeo, chainMat);
        link.position.copy(p);
        link.rotation.set(i % 2 === 0 ? Math.PI / 2 : 0, Math.atan2(p.x, p.z), 0);
        link.castShadow = true;
        rig.chest.add(link);
      }
    }

    // Articulated jump-ring & gravity-swaying pendant pivot
    const pivot = new THREE.Group();
    pivot.name = 'NecklacePendantPivot';
    pivot.position.set(0, dropY - 0.004, zClear + 0.006);
    const bail = new THREE.TorusGeometry(0.007, 0.0022, 6, 12);
    addGarmentMesh(pivot, bail, chainMat, [0, -0.005, 0], [0, Math.PI / 2, 0]);
    rig.chest.add(pivot);
    return pivot;
  };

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
        // Aligned directly over VRM pupils & nasal bridge
        const eyeY = HEAD_CENTER_Y - (isMasc ? 0.017 : 0.033);
        const eyeZ = 0.102;
        const lensX = isMoto ? 0.036 : 0.034;
        const lensMat = new THREE.MeshPhysicalMaterial({
          color: isClear ? '#e2f1ff' : isMoto ? colOpt.secondary ?? '#0f172a' : colOpt.primary,
          roughness: 0.06,
          metalness: isMoto ? 0.72 : 0.18,
          transparent: true,
          opacity: isClear ? 0.24 : isMoto ? 0.86 : 0.76,
          clearcoat: 1.0,
        });
        [-1, 1].forEach((side) => {
          if (isSquare) {
            const frame = new THREE.BoxGeometry(0.05, 0.034, 0.01);
            addGarmentMesh(headHolder, frame, mat, [side * lensX, eyeY, eyeZ]);
            const lens = new THREE.BoxGeometry(0.042, 0.026, 0.012);
            addGarmentMesh(headHolder, lens, lensMat, [side * lensX, eyeY, eyeZ + 0.002]);
          } else {
            const r = isMoto ? 0.029 : 0.022;
            const ring = new THREE.TorusGeometry(r, isMoto ? 0.0065 : 0.0038, 8, 22);
            addGarmentMesh(headHolder, ring, mat, [side * lensX, eyeY, eyeZ]);
            const lens = new THREE.CylinderGeometry(r - 0.002, r - 0.002, 0.006, 18);
            addGarmentMesh(headHolder, lens, lensMat, [side * lensX, eyeY, eyeZ], [Math.PI / 2, 0, 0]);
          }
          // Temple arm angled smoothly back toward ears
          const arm = new THREE.BoxGeometry(0.005, 0.006, 0.112);
          addGarmentMesh(headHolder, arm, mat, [side * 0.066, eyeY + 0.003, eyeZ - 0.054], [0, side * -0.18, 0]);
        });
        const bridge = new THREE.BoxGeometry(0.024, 0.006, 0.009);
        addGarmentMesh(headHolder, bridge, mat, [0, eyeY + 0.004, eyeZ + 0.002]);
        if (isMoto) {
          const strap = new THREE.TorusGeometry(0.108, 0.01, 6, 26);
          addGarmentMesh(headHolder, strap, mat, [0, eyeY + 0.004, -0.008], [Math.PI / 2, 0, 0]);
        }
        break;
      }
      case 'multi_joint_scarf': {
        // Thick folded wool collar + sculpted front knot so front/back tails attach seamlessly (zero air gap!)
        const wrap1 = new THREE.TorusGeometry(0.102 * scarfFit, 0.028 * scarfFit, 12, 26);
        wrap1.scale(1.04, 0.96, 1.0);
        addGarmentMesh(rig.chest, wrap1, mat, [0, 0.162, -0.002], [Math.PI / 2 + 0.05, 0, 0]);
        const wrap2 = new THREE.TorusGeometry(0.106 * scarfFit, 0.024 * scarfFit, 10, 26);
        wrap2.scale(1.04, 0.96, 1.0);
        addGarmentMesh(rig.chest, wrap2, mat, [0, 0.182, -0.004], [Math.PI / 2 - 0.05, 0, 0]);

        // Sculpted knit knot connecting wrap1 directly into front hanging tail
        const knotX = 0.04 * scarfFit;
        const knotZ = 0.114 * scarfFit;
        const knotGeo = new THREE.SphereGeometry(0.032 * scarfFit, 12, 10);
        knotGeo.scale(1.18, 0.86, 0.82);
        addGarmentMesh(rig.chest, knotGeo, mat, [knotX, 0.156, knotZ]);
        const knotWrap = new THREE.TorusGeometry(0.028 * scarfFit, 0.008 * scarfFit, 8, 16);
        addGarmentMesh(rig.chest, knotWrap, mat, [knotX, 0.152, knotZ], [Math.PI / 2 + 0.18, 0, 0]);

        const scarfTailFront = new VerletClothMesh(rig.chest, mat, {
          cols: 7,
          rows: 12,
          width: 0.074 * Math.min(1.1, scarfFit),
          height: 0.34,
          pleatAmp: 0.005,
          wrinkleAmp: 0.003,
          windFactor: 0.55,
          damping: 0.935,
          iterations: 6,
          collisionMargin: 0.026,
          selfCollision: false,
          anchorLocalOffset: new THREE.Vector3(knotX, 0.156, knotZ - 0.004),
          colliders,
        });
        const scarfTailBack = new VerletClothMesh(rig.chest, mat, {
          cols: 7,
          rows: 12,
          width: 0.084 * Math.min(1.1, scarfFit),
          height: 0.4,
          pleatAmp: 0.006,
          wrinkleAmp: 0.004,
          windFactor: 0.85,
          damping: 0.94,
          iterations: 6,
          collisionMargin: 0.026,
          selfCollision: false,
          anchorLocalOffset: new THREE.Vector3(-0.04 * scarfFit, 0.158, -0.106 * scarfFit),
          colliders,
        });
        clothManager.add(scarfTailFront);
        clothManager.add(scarfTailBack);
        break;
      }
      case 'gold_buckle_belt': {
        // Seated directly on the pants waistband with oval match, belt loops, and hollow metal buckle frame
        const belt = new THREE.TorusGeometry(waistBaseRx, 0.015, 10, 32);
        belt.scale(1.0, waistBaseRz / waistBaseRx, 1.0);
        addGarmentMesh(rig.hips, belt, mat, [0, waistY, 0], [Math.PI / 2, 0, 0]);

        // Four neat belt loops gripping the band
        for (const ang of [-1.25, -0.5, 0.5, 1.25]) {
          const lx = Math.sin(ang) * waistBaseRx;
          const lz = Math.cos(ang) * waistBaseRz;
          const loop = new THREE.BoxGeometry(0.014, 0.04, 0.022);
          addGarmentMesh(rig.hips, loop, mat, [lx, waistY, lz], [0, ang, 0]);
        }

        // Open 4-bar rectangular buckle frame + tongue pin flush against belt front
        const bz = waistBaseRz + 0.012;
        const topBar = new THREE.BoxGeometry(0.056, 0.008, 0.01);
        const botBar = new THREE.BoxGeometry(0.056, 0.008, 0.01);
        const sideBar = new THREE.BoxGeometry(0.008, 0.04, 0.01);
        const pin = new THREE.BoxGeometry(0.005, 0.006, 0.018);
        addGarmentMesh(rig.hips, topBar, secMat, [0, waistY + 0.016, bz]);
        addGarmentMesh(rig.hips, botBar, secMat, [0, waistY - 0.016, bz]);
        addGarmentMesh(rig.hips, sideBar, secMat, [-0.024, waistY, bz]);
        addGarmentMesh(rig.hips, sideBar, secMat, [0.024, waistY, bz]);
        addGarmentMesh(rig.hips, pin, secMat, [0, waistY, bz + 0.004]);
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
        const tie = new THREE.TorusGeometry(0.024, 0.0085, 8, 16);
        addGarmentMesh(headHolder, tie, mat, [0, HEAD_CENTER_Y + 0.068, -0.104], [0.22, 0, 0]);
        [-1, 1].forEach((side) => {
          const loop = new THREE.TorusGeometry(0.024, 0.007, 8, 14);
          loop.scale(1.25, 0.72, 0.45);
          addGarmentMesh(headHolder, loop, mat, [side * 0.028, HEAD_CENTER_Y + 0.072, -0.106], [0.15, side * 0.25, side * -0.18]);
          const tail = new VerletClothMesh(headHolder, mat, {
            cols: 5,
            rows: 10,
            width: 0.03,
            height: 0.34,
            windFactor: 1.6,
            anchorLocalOffset: new THREE.Vector3(side * 0.016, HEAD_CENTER_Y + 0.065, -0.112),
          });
          clothManager.add(tail);
        });
        break;
      }
      case 'long_flowing_cloak': {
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
        const pivot = buildDrapedNecklace(mat, 0.0062, 0.072, 0.172, true);
        const medallion = new THREE.CylinderGeometry(0.024, 0.024, 0.007, 20);
        addGarmentMesh(pivot, medallion, mat, [0, -0.03, 0], [Math.PI / 2, 0, 0]);
        const rim = new THREE.TorusGeometry(0.024, 0.0032, 6, 20);
        addGarmentMesh(pivot, rim, mat, [0, -0.03, 0.002]);
        break;
      }
      case 'silver_gem_necklace': {
        const pivot = buildDrapedNecklace(mat, 0.0038, 0.084, 0.17, false);
        const bezel = new THREE.TorusGeometry(0.014, 0.003, 6, 16);
        addGarmentMesh(pivot, bezel, mat, [0, -0.022, 0]);
        const gem = new THREE.OctahedronGeometry(0.015, 0);
        const gemMat = new THREE.MeshPhysicalMaterial({
          color: colOpt.secondary ?? '#38bdf8',
          emissive: colOpt.secondary ?? '#38bdf8',
          emissiveIntensity: 0.35,
          roughness: 0.08,
          metalness: 0.1,
          clearcoat: 1,
        });
        addGarmentMesh(pivot, gem, gemMat, [0, -0.022, 0.004]);
        break;
      }
      case 'neck_choker': {
        const choker = new THREE.TorusGeometry(0.058, 0.0085, 8, 24);
        addGarmentMesh(rig.neck, choker, mat, [0, 0.014, -0.002], [Math.PI / 2, 0, 0]);
        const pivot = new THREE.Group();
        pivot.name = 'NecklacePendantPivot';
        pivot.position.set(0, 0.008, 0.064);
        const charm = new THREE.TorusGeometry(0.011, 0.003, 6, 14);
        addGarmentMesh(pivot, charm, secMat, [0, -0.012, 0]);
        rig.neck.add(pivot);
        break;
      }
      case 'big_gold_earrings':
      case 'silver_dangle_earrings':
      case 'small_color_earrings': {
        const isBig = item.id === 'big_gold_earrings';
        const isDangle = item.id === 'silver_dangle_earrings';
        [-1, 1].forEach((side) => {
          const ex = side * 0.104;
          const ey = HEAD_CENTER_Y - 0.044;
          if (isBig) {
            const hoop = new THREE.TorusGeometry(0.022, 0.0038, 8, 18);
            addGarmentMesh(headHolder, hoop, mat, [ex, ey - 0.016, -0.002], [0, Math.PI / 2, 0]);
          } else if (isDangle) {
            const drop = new THREE.CylinderGeometry(0.003, 0.008, 0.052, 8);
            addGarmentMesh(headHolder, drop, mat, [ex, ey - 0.022, -0.002]);
          } else {
            const stud = new THREE.TorusGeometry(0.009, 0.0038, 8, 14);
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
        const belt = new THREE.TorusGeometry(waistBaseRx, 0.012, 8, 28);
        belt.scale(1.0, waistBaseRz / waistBaseRx, 1.0);
        addGarmentMesh(rig.hips, belt, mat, [0, waistY - 0.006, 0], [Math.PI / 2, 0, 0]);
        const pouch = new THREE.BoxGeometry(0.135, 0.068, 0.054);
        addGarmentMesh(rig.hips, pouch, mat, [0.025, waistY - 0.012, waistBaseRz + 0.026], [0, 0.12, 0]);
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
        const c1 = new THREE.TorusGeometry(waistBaseRx * 1.02, 0.0055, 8, 28);
        c1.scale(1.0, waistBaseRz / waistBaseRx, 1.0);
        addGarmentMesh(rig.hips, c1, mat, [0, waistY - 0.01, 0], [Math.PI / 2 + 0.14, 0, 0]);
        const c2 = new THREE.TorusGeometry(waistBaseRx * 1.04, 0.0042, 6, 26, Math.PI * 0.65);
        addGarmentMesh(rig.hips, c2, mat, [0.02, waistY - 0.042, 0.028], [Math.PI / 2 + 0.32, 0, -Math.PI * 0.25]);
        break;
      }
      case 'chest_medal': {
        const pivot = buildDrapedNecklace(secMat, 0.0075, 0.076, 0.17, false);
        const disc = new THREE.CylinderGeometry(0.026, 0.026, 0.008, 20);
        addGarmentMesh(pivot, disc, mat, [0, -0.032, 0], [Math.PI / 2, 0, 0]);
        const star = new THREE.OctahedronGeometry(0.012, 0);
        star.scale(1.0, 1.0, 0.35);
        addGarmentMesh(pivot, star, secMat, [0, -0.032, 0.005]);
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
    const th = w * 0.24;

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
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.74, metalness: 0.02, side: THREE.DoubleSide });
  }
  return new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.74,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
}

/**
 * Continuous woven 3-strand sculpted braid (replaces floating sphere beads!)
 * ending in a snug double-wrapped hair tie and soft tapered wispy tassel.
 */
function addBraidChain(
  parent: THREE.Object3D,
  origin: [number, number, number],
  count: number,
  spreadX: number,
  spreadZ: number,
  mat: THREE.Material,
  tieMat: THREE.Material,
): void {
  const braidLen = Math.max(0.24, count * 0.032);
  const segs = Math.max(20, count * 3);
  const twists = Math.max(3, count * 0.45);

  for (let s = 0; s < 3; s++) {
    const phase = (s * Math.PI * 2) / 3;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const amp = THREE.MathUtils.lerp(0.015, 0.0085, t);
      const bx = origin[0] + spreadX * Math.pow(t, 0.65) + Math.sin(t * Math.PI * 2 * twists + phase) * amp;
      const by = origin[1] - t * braidLen;
      // Drape smoothly over collarbone/chest so front braids clear shirts cleanly
      const bz = origin[2] + spreadZ * Math.pow(t, 0.5) + Math.cos(t * Math.PI * 2 * twists + phase) * amp * 0.72;
      pts.push(new THREE.Vector3(bx, by, bz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, segs, 0.0115, 8, false);
    const pos = tube.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = THREE.MathUtils.clamp((origin[1] - py) / braidLen, 0, 1);
      const center = curve.getPointAt(t);
      const taper = THREE.MathUtils.lerp(1.08, 0.62, t);
      pos.setXYZ(
        i,
        center.x + (pos.getX(i) - center.x) * taper,
        py,
        center.z + (pos.getZ(i) - center.z) * taper,
      );
    }
    tube.computeVertexNormals();
    addGarmentMesh(parent, tube, mat);
  }

  // Snug double hair tie cuff right above tassel tip
  const endX = origin[0] + spreadX;
  const endY = origin[1] - braidLen;
  const endZ = origin[2] + spreadZ;
  const tie1 = new THREE.TorusGeometry(0.013, 0.0046, 8, 16);
  const tie2 = new THREE.TorusGeometry(0.013, 0.0042, 8, 16);
  addGarmentMesh(parent, tie1, tieMat, [endX, endY + 0.006, endZ], [Math.PI / 2, 0, 0]);
  addGarmentMesh(parent, tie2, tieMat, [endX, endY - 0.002, endZ], [Math.PI / 2, 0, 0]);

  // Soft wispy brush tassel below hair tie
  const tipGeo = new THREE.ConeGeometry(0.016, 0.068, 12);
  tipGeo.rotateX(Math.PI);
  addGarmentMesh(parent, tipGeo, mat, [endX, endY - 0.036, endZ]);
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

  // 1. Sculpted matte Afro halo (skip the smooth forehead cap shell so zero flat headband cuts across curls!)
  if (id === 'curly_afro_fluffy') {
    const afroScale = hasCoveringHat ? 0.76 : 1.0;
    const afroMat = new THREE.MeshStandardMaterial({
      color: colOpt.primary,
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.SphereGeometry(0.15 * afroScale, 36, 26);
    halo.scale(1.06, hasCoveringHat ? 0.72 : 0.95, 0.99);
    const hp = halo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i);
      const y = hp.getY(i);
      const z = hp.getZ(i);
      const n =
        Math.sin(x * 58 + y * 32) * 0.0085 +
        Math.cos(y * 64 - z * 42) * 0.0075 +
        Math.sin(z * 52 + x * 44) * 0.0065;
      // Generously recess lower front edge so forehead, brows, eyes & glasses remain completely clear
      const frontTrim = z > 0.04 && y < 0.062 ? (z - 0.04) * 0.62 : 0;
      const rLen = Math.hypot(x, y, z) || 1;
      hp.setXYZ(
        i,
        x + (x / rLen) * n * afroScale,
        y + (y / rLen) * n * afroScale,
        z + (z / rLen) * n * afroScale - frontTrim,
      );
    }
    halo.computeVertexNormals();
    addGarmentMesh(
      headHolder,
      halo,
      afroMat,
      [0, HEAD_CENTER_Y + (hasCoveringHat ? 0.01 : 0.058), -0.054],
    );
    return;
  }

  // 2. Snug base hair cap shell with gently curved front hairline
  const cap = new THREE.SphereGeometry(0.118, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  cap.scale(hasCoveringHat ? 0.9 : 0.97, hasCoveringHat ? 0.93 : 1.03, hasCoveringHat ? 0.93 : 1.02);
  cap.rotateX(-0.14);
  const capPos = cap.attributes.position;
  for (let i = 0; i < capPos.count; i++) {
    const cx = capPos.getX(i);
    const cz = capPos.getZ(i);
    if (cz > 0.01) {
      const frontT = Math.min(1, (cz - 0.01) / 0.11);
      const templeDrop = Math.abs(cx) * 0.08;
      capPos.setY(i, Math.max(capPos.getY(i), frontT * 0.044 - templeDrop));
      capPos.setZ(i, cz * (1 - frontT * 0.08));
    }
  }
  cap.computeVertexNormals();
  addGarmentMesh(headHolder, cap, hairMat, [0, HEAD_CENTER_Y + (hasCoveringHat ? 0.006 : 0.016), -0.016]);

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

  const bangRootY = HEAD_CENTER_Y + (hasCoveringHat ? 0.038 : 0.104);
  const bangMidZ = hasCoveringHat ? 0.072 : 0.102;
  const bangRootZ = hasCoveringHat ? 0.058 : 0.036;

  if (isUpdo && id !== 'half_bun_down') {
    // Clean swept-back hairline with only delicate soft temple wisps (NO heavy frozen curtain bangs!)
    [-1, 1].forEach((side) => {
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.072, bangRootY - (hasCoveringHat ? 0.008 : 0.02), hasCoveringHat ? 0.05 : 0.048),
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
        // Swept-back crown sheen ribbon tucked cleanly inside the bun/ponytail band
        headHolder.add(
          createHairLock(
            [
              new THREE.Vector3(side * 0.028, HEAD_CENTER_Y + 0.104, 0.042),
              new THREE.Vector3(side * 0.036, HEAD_CENTER_Y + 0.108, -0.012),
              new THREE.Vector3(side * 0.014, HEAD_CENTER_Y + (isHighBun ? 0.11 : 0.06), -0.048),
            ],
            0.024,
            0.02,
            0.012,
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
      const spreadX = hasCoveringHat ? 0.064 : 0.078;
      const xBase = f * spreadX + partOff;
      const xTip = xBase + (centerPart ? Math.sign(f || 1) * 0.014 : 0.01 * (i % 2 === 0 ? 1 : -1));
      const tipY = HEAD_CENTER_Y + (isVeryShort ? 0.056 : 0.044) - (hasCoveringHat ? 0.018 : 0);
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(f * (hasCoveringHat ? 0.038 : 0.046), bangRootY, bangRootZ),
            new THREE.Vector3(xBase * 0.84, HEAD_CENTER_Y + (hasCoveringHat ? 0.042 : 0.082), bangMidZ),
            new THREE.Vector3(xTip, tipY, hasCoveringHat ? 0.098 : 0.112),
          ],
          hasCoveringHat ? 0.015 : 0.026,
          hasCoveringHat ? 0.014 : 0.024,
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
      const spreadX = hasCoveringHat ? 0.064 : 0.078;
      const xBase = f * spreadX + partGap;
      const xTip = sideBangs
        ? f * (hasCoveringHat ? 0.06 : 0.072) + 0.026
        : centerPart
          ? f * (hasCoveringHat ? 0.068 : 0.088) + partGap * 1.1
          : f * (hasCoveringHat ? 0.066 : 0.082);
      const archCurve = centerPart ? -Math.abs(f) * 0.016 : 0;
      const tipY =
        HEAD_CENTER_Y +
        (shortBangs ? 0.058 : longBangs ? 0.024 : isBob ? 0.036 : 0.04) +
        archCurve -
        (hasCoveringHat ? 0.02 : 0);
      const lock = createHairLock(
        [
          new THREE.Vector3(f * (hasCoveringHat ? 0.034 : 0.042), bangRootY, bangRootZ),
          new THREE.Vector3(xBase * 0.8, HEAD_CENTER_Y + (hasCoveringHat ? 0.04 : 0.084), bangMidZ),
          new THREE.Vector3(xBase * 0.9, HEAD_CENTER_Y + (hasCoveringHat ? 0.034 : 0.062), hasCoveringHat ? 0.098 : 0.112),
          new THREE.Vector3(xTip, tipY, hasCoveringHat ? 0.098 : 0.11),
        ],
        hasCoveringHat ? 0.015 : 0.028,
        hasCoveringHat ? 0.016 : 0.03,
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
            new THREE.Vector3(side * (hasCoveringHat ? 0.072 : 0.082), HEAD_CENTER_Y + (hasCoveringHat ? 0.032 : 0.075), hasCoveringHat ? 0.02 : 0.022),
            new THREE.Vector3(side * (hasCoveringHat ? 0.092 : 0.106), HEAD_CENTER_Y - 0.005, hasCoveringHat ? 0.034 : 0.04),
            new THREE.Vector3(side * (hasCoveringHat ? 0.096 : 0.104), (HEAD_CENTER_Y + tipY) * 0.5, 0.038),
            new THREE.Vector3(tipX, tipY, 0.03),
          ],
          hasCoveringHat ? 0.017 : 0.022,
          hasCoveringHat ? 0.017 : 0.02,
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
    const ox = isSidePony ? 0.102 : 0;
    const oy = isHighPony
      ? hasCoveringHat ? 0.018 : 0.088
      : isSidePony
        ? hasCoveringHat ? 0.012 : 0.042
        : -0.018;
    const oz = isSidePony ? -0.046 : -0.108;
    const tieYaw = isSidePony ? 0.55 : 0;
    // Layered scrunchie hair tie seated snugly at the ponytail root
    const tie = new THREE.TorusGeometry(0.024, 0.0085, 10, 18);
    const tieRing = new THREE.TorusGeometry(0.022, 0.006, 8, 16);
    addGarmentMesh(backGroup, tie, accentMat, [ox, oy, oz], [0.22, tieYaw, 0]);
    addGarmentMesh(backGroup, tieRing, accentMat, [ox, oy + 0.006, oz - 0.006], [0.22, tieYaw, 0]);
    const tail = new VerletClothMesh(backGroup, hairMat, {
      cols: 8,
      rows: 14,
      width: 0.112,
      height: isHighPony ? 0.44 : 0.39,
      pleatAmp: 0.012,
      wrinkleAmp: 0.007,
      windFactor: 1.3,
      damping: 0.94,
      iterations: 6,
      collisionMargin: 0.032,
      anchorLocalOffset: new THREE.Vector3(ox, oy, oz - 0.006),
      colliders,
    });
    clothManager.add(tail);
  } else if (isHighTwin || isLowTwin) {
    const oy = isHighTwin ? (hasCoveringHat ? 0.012 : 0.068) : -0.018;
    const drop = isHighTwin ? 0.46 : 0.34;
    [-1, 1].forEach((side) => {
      const tie = new THREE.TorusGeometry(0.022, 0.0075, 10, 16);
      addGarmentMesh(backGroup, tie, accentMat, [side * 0.114, oy, -0.042], [0, side * 0.5, 0]);
      const tie2 = new THREE.TorusGeometry(0.02, 0.0055, 8, 14);
      addGarmentMesh(backGroup, tie2, accentMat, [side * 0.122, oy, -0.046], [0, side * 0.5, 0]);
      const twin = new VerletClothMesh(backGroup, hairMat, {
        cols: 7,
        rows: 12,
        width: 0.088,
        height: drop,
        pleatAmp: 0.011,
        windFactor: 1.25,
        damping: 0.94,
        iterations: 6,
        collisionMargin: 0.03,
        anchorLocalOffset: new THREE.Vector3(side * 0.126, oy, -0.048),
        colliders,
      });
      clothManager.add(twin);
    });
  } else if (id === 'side_single_braid') {
    addBraidChain(headHolder, [-0.102, HEAD_CENTER_Y - 0.026, 0.034], 11, -0.024, 0.128, hairMat, accentMat);
  } else if (id === 'twin_short_chest_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(headHolder, [side * 0.102, HEAD_CENTER_Y - 0.026, 0.034], 8, side * 0.02, 0.128, hairMat, accentMat);
    });
  } else if (id === 'twin_long_waist_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(headHolder, [side * 0.106, HEAD_CENTER_Y - 0.026, 0.028], 14, side * 0.026, 0.132, hairMat, accentMat);
    });
  } else if (id === 'single_french_braid') {
    addBraidChain(backGroup, [0, hasCoveringHat ? 0.022 : 0.068, -0.106], 13, 0, -0.042, hairMat, accentMat);
  } else if (id === 'twin_french_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(backGroup, [side * 0.072, hasCoveringHat ? 0.018 : 0.056, -0.096], 13, side * 0.012, -0.034, hairMat, accentMat);
    });
  } else if (isHighBun) {
    if (hasCoveringHat) {
      if (id === 'high_top_bun') {
        const lowBun = new THREE.SphereGeometry(0.05, 18, 14);
        lowBun.scale(1.06, 0.92, 0.94);
        addGarmentMesh(backGroup, lowBun, hairMat, [0, -0.022, -0.102]);
        const band = new THREE.TorusGeometry(0.036, 0.0075, 8, 18);
        addGarmentMesh(backGroup, band, accentMat, [0, -0.022, -0.086], [0, 0, 0]);
      }
    } else {
      const bun = new THREE.SphereGeometry(0.06, 20, 16);
      bun.scale(1.04, 0.9, 1.02);
      addGarmentMesh(headHolder, bun, hairMat, [0, HEAD_CENTER_Y + 0.13, -0.04]);
      const swirl = new THREE.TorusGeometry(0.036, 0.012, 8, 20);
      addGarmentMesh(headHolder, swirl, hairMat, [0, HEAD_CENTER_Y + 0.122, -0.04], [Math.PI / 2, 0.16, 0]);
      const band = new THREE.TorusGeometry(0.044, 0.008, 8, 20);
      addGarmentMesh(headHolder, band, accentMat, [0, HEAD_CENTER_Y + 0.108, -0.038], [Math.PI / 2, 0, 0]);
    }
    if (id === 'half_bun_down') {
      const sheet = new VerletClothMesh(backGroup, hairMat, {
        cols: 12,
        rows: 12,
        width: 0.24,
        height: 0.42,
        pleatAmp: 0.012,
        windFactor: 1.15,
        damping: 0.94,
        iterations: 6,
        collisionMargin: 0.032,
        anchorLocalOffset: new THREE.Vector3(0, 0.035, -0.108),
        colliders,
      });
      clothManager.add(sheet);
    }
  } else if (isLowBun) {
    const bun = new THREE.SphereGeometry(0.054, 18, 14);
    bun.scale(1.06, 0.9, 0.96);
    addGarmentMesh(backGroup, bun, hairMat, [0, -0.02, -0.102]);
    const band = new THREE.TorusGeometry(0.04, 0.008, 8, 18);
    addGarmentMesh(backGroup, band, accentMat, [0, -0.02, -0.088]);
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
