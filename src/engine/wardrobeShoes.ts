import * as THREE from 'three';
import {
  findWardrobeItem,
  getWardrobeFitScale,
  resolveWardrobeColor,
  type KarinWardrobeSelection,
} from '../data/karinWardrobeCatalog';
import type { HumanoidSkeletonRig } from './skeletonBuilder';
import {
  addGarmentMesh,
  applyFoldDisplacement,
  createWardrobeFabricMaterial,
  tagWardrobeMaterial,
} from './wardrobeTextures';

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

    // Deeper rounded heel counter enclosing the VRM heel cleanly from back and sides
    const heelZ = soleZ - halfL * 0.62;
    const heelCup = new THREE.CylinderGeometry(0.054, halfW * 0.9, 0.078, 20);
    heelCup.scale(1.06, 1.0, 1.2);
    addGarmentMesh(shoeGroup, heelCup, upperMat, [0, upperBaseY + 0.036, heelZ]);

    if (!isHighTop && !isTallBoot) {
      const collarPad = new THREE.TorusGeometry(0.054, 0.0085, 8, 20);
      collarPad.scale(1.04, 1.16, 1.0);
      addGarmentMesh(shoeGroup, collarPad, accentMat, [0, upperBaseY + 0.07, heelZ], [Math.PI / 2, 0, 0]);
    }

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
    // Centered cleanly around the VRM ankle/calf (-0.032 Z) so back heel and Achilles stay enclosed
    const ankleZ = -0.032;
    const collar = new THREE.CylinderGeometry(0.058 * shaftFit, 0.056 * shaftFit, 0.125, 20);
    collar.scale(1.04, 1.0, 1.18);
    applyFoldDisplacement(collar, { sineAmp: 0.0025, noiseAmp: 0.0018 });
    addGarmentMesh(shinBone, collar, upperMat, [0, -0.355, ankleZ]);

    const rim = new THREE.TorusGeometry(0.058 * shaftFit, 0.0085, 8, 20);
    rim.scale(1.04, 1.18, 1.0);
    addGarmentMesh(shinBone, rim, accentMat, [0, -0.292, ankleZ], [Math.PI / 2, 0, 0]);

    // Front ankle tongue + crisp top lace bars connecting into the vamp
    const tongue = new THREE.BoxGeometry(0.044 * shaftFit, 0.105, 0.014);
    addGarmentMesh(shinBone, tongue, upperMat, [0, -0.352, ankleZ + 0.062 * shaftFit], [-0.08, 0, 0]);
    for (let i = 0; i < 2; i++) {
      const lBar = new THREE.BoxGeometry(0.046 * shaftFit, 0.0068, 0.009);
      addGarmentMesh(shinBone, lBar, accentMat, [0, -0.335 - i * 0.03, ankleZ + 0.07 * shaftFit], [0.1, 0, 0]);
    }
  }

  if (isTallBoot) {
    const ankleZ = -0.03;
    const shaft = new THREE.CylinderGeometry(0.074 * shaftFit, 0.058 * shaftFit, 0.38, 20, 8, false);
    shaft.scale(1.04, 1.0, 1.16);
    applyFoldDisplacement(shaft, { sineAmp: 0.004, noiseAmp: 0.003, pinTopY: 0.9 });
    addGarmentMesh(shinBone, shaft, upperMat, [0, -0.21, ankleZ]);
    const topRim = new THREE.TorusGeometry(0.074 * shaftFit, 0.009, 8, 20);
    topRim.scale(1.04, 1.16, 1.0);
    addGarmentMesh(shinBone, topRim, upperMat, [0, -0.025, ankleZ], [Math.PI / 2, 0, 0]);

    if (itemId === 'tall_lace_and_plain_boots' || itemId === 'knee_laced_boots' || itemId === 'tall_sport_boots') {
      const laceMat = accentMat;
      for (let i = 0; i < 6; i++) {
        const y = -0.35 + i * 0.055;
        const bar1 = new THREE.BoxGeometry(0.056, 0.007, 0.01);
        addGarmentMesh(shinBone, bar1, laceMat, [0, y, ankleZ + 0.072 * shaftFit + i * 0.002], [0, 0, 0.28]);
        const bar2 = new THREE.BoxGeometry(0.056, 0.007, 0.01);
        addGarmentMesh(shinBone, bar2, laceMat, [0, y, ankleZ + 0.074 * shaftFit + i * 0.002], [0, 0, -0.28]);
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
  const upperMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(colOpt, item.fabric),
    'shoe',
    'primary',
    item.fabric,
  );
  const soleMat = tagWardrobeMaterial(
    new THREE.MeshPhysicalMaterial({
      color: colOpt.secondary ?? '#f4f6fa',
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.2,
    }),
    'shoe',
    'secondary',
    'plastic',
  );
  const accentPrimary = colOpt.accent ?? colOpt.secondary ?? '#e2e8f0';
  const accentColor =
    colOpt.primary.toLowerCase() === '#ffffff' && accentPrimary.toLowerCase() === '#ffffff'
      ? '#cbd5e1'
      : accentPrimary.toLowerCase() === '#f4f6fa' && colOpt.primary.toLowerCase() === '#f8fafc'
        ? '#cbd5e1'
        : accentPrimary;
  const accentMat = tagWardrobeMaterial(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.42,
      metalness: 0.08,
    }),
    'shoe',
    'accent',
    'cotton',
  );

  buildSingleModernShoe(rig.leftFoot, rig.leftLowerLeg, item.id, upperMat, soleMat, accentMat, shoeFit);
  buildSingleModernShoe(rig.rightFoot, rig.rightLowerLeg, item.id, upperMat, soleMat, accentMat, shoeFit);
}
