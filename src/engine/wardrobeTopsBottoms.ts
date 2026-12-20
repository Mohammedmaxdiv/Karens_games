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
  createWardrobeFabricMaterial,
} from './wardrobeTextures';

/**
 * Shared loose torso loft helper anchored in `rig.chest` local space.
 * `y=0` is chest center (world y=1.26), `y=+0.19` is base of neck, `y=-0.32` is hips.
 */
function buildLooseTorsoShell(
  parent: THREE.Object3D,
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
): THREE.Mesh {
  const segsR = opts.radialSegs ?? 28;
  const segsH = opts.heightSegs ?? 16;
  const height = opts.topY - opts.botY;
  const gap = opts.openFrontAngle ?? 0;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsH; iy++) {
    const v = iy / segsH; // 0 bottom -> 1 top
    const y = opts.botY + v * height;
    // Smooth organic drape curve + natural rounded shoulder slope toward collar
    const baseRx =
      v < 0.5
        ? THREE.MathUtils.lerp(opts.botRx, opts.midRx, v * 2)
        : THREE.MathUtils.lerp(opts.midRx, opts.topRx, (v - 0.5) * 2);
    const baseRz =
      v < 0.5
        ? THREE.MathUtils.lerp(opts.botRz, opts.midRz, v * 2)
        : THREE.MathUtils.lerp(opts.midRz, opts.topRz, (v - 0.5) * 2);
    const shoulderT = v > 0.84 ? (v - 0.84) / 0.16 : 0;
    const rx = baseRx * (1 - shoulderT * shoulderT * 0.28);
    const rz = baseRz * (1 - shoulderT * shoulderT * 0.24);

    for (let ir = 0; ir <= segsR; ir++) {
      const u = ir / segsR;
      const theta =
        gap > 0.01 ? gap + u * (Math.PI * 2 - gap * 2) : u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const chestBulge = cosT > 0 && v > 0.4 && v < 0.9 ? Math.pow(cosT, 1.8) * 0.016 : 0;
      const x = sinT * rx;
      const z = cosT * rz + chestBulge;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segsH; iy++) {
    for (let ir = 0; ir < segsR; ir++) {
      const a = iy * (segsR + 1) + ir;
      const b = a + (segsR + 1);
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

  applyFoldDisplacement(geo, {
    sineAmp: opts.sineAmp ?? 0.009,
    sineFreqX: 7,
    sineFreqY: 16,
    noiseAmp: opts.noiseAmp ?? 0.006,
    noiseFreq: 20,
    pinTopY: 0.9,
    flareBottom: opts.flareBottom ?? 0.012,
  });

  return addGarmentMesh(parent, geo, mat);
}

/**
 * Adds loose tubular folded sleeve onto upperArm (and optionally lowerArm)
 * with realistic 2cm+ arm clearance & shoulder cap sphere so arms never clip!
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

  ([1, -1] as const).forEach((side) => {
    const upper = side === 1 ? rig.leftUpperArm : rig.rightUpperArm;
    const lower = side === 1 ? rig.leftLowerArm : rig.rightLowerArm;

    // Rounded oversized shoulder puff connecting torso seamlessly
    const capGeo = new THREE.SphereGeometry(0.056 * oversize, 16, 12);
    capGeo.scale(1.04, 1.0, 1.08);
    applyFoldDisplacement(capGeo, { sineAmp: foldAmp * 0.6, noiseAmp: foldAmp * 0.4, pinTopY: 1.0 });
    addGarmentMesh(upper, capGeo, mat, [-side * 0.01, -0.008, 0]);

    const uLen =
      lengthKind === 'cap'
        ? 0.08
        : lengthKind === 'short'
          ? 0.145
          : lengthKind === 'elbow'
            ? 0.225
            : 0.245;

    const rTop = 0.055 * oversize;
    const rBot =
      lengthKind === 'short' || lengthKind === 'elbow'
        ? 0.058 * oversize
        : 0.049 * oversize;

    const uGeo = new THREE.CylinderGeometry(rTop, rBot, uLen, 20, 10, true);
    applyFoldDisplacement(uGeo, {
      sineAmp: foldAmp,
      sineFreqX: 5,
      sineFreqY: 20,
      noiseAmp: foldAmp * 0.65,
      pinTopY: 0.88,
      flareBottom: lengthKind === 'short' || lengthKind === 'elbow' ? 0.008 : 0.004,
    });
    addGarmentMesh(upper, uGeo, mat, [0, -uLen * 0.5 + 0.01, 0]);

    if (lengthKind === 'short' || lengthKind === 'elbow') {
      // Thickened cuff ring for oversized tee/short sleeve look
      const cuff = new THREE.TorusGeometry(rBot + 0.002, 0.006, 8, 20);
      addGarmentMesh(upper, cuff, cuffMat ?? mat, [0, -uLen + 0.012, 0], [Math.PI / 2, 0, 0]);
    }

    if (lengthKind === 'long' || lengthKind === 'extra_long') {
      const lLen = lengthKind === 'extra_long' ? 0.265 : 0.215;
      const lrTop = 0.051 * oversize;
      const lrBot = lengthKind === 'extra_long' ? 0.056 * oversize : 0.041 * oversize;

      // Elbow joint rounded drape so bent arms stay sealed cleanly
      const elbowGeo = new THREE.SphereGeometry(lrTop * 0.98, 14, 10);
      addGarmentMesh(lower, elbowGeo, mat, [0, 0, 0]);

      const lGeo = new THREE.CylinderGeometry(lrTop, lrBot, lLen, 20, 10, true);
      applyFoldDisplacement(lGeo, {
        sineAmp: foldAmp * 1.15,
        sineFreqX: 6,
        sineFreqY: 24,
        noiseAmp: foldAmp * 0.7,
        pinTopY: 0.9,
      });
      addGarmentMesh(lower, lGeo, mat, [0, -lLen * 0.5, 0]);

      // Wrist cuff
      const cuff = new THREE.TorusGeometry(lrBot + 0.002, 0.008, 8, 20);
      addGarmentMesh(lower, cuff, cuffMat ?? mat, [0, -lLen + 0.006, 0], [Math.PI / 2, 0, 0]);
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
): void {
  const s = size === 'large' ? 1.18 : 1.0;
  // Back resting hood dome behind neck with generous clearance above hair
  const hoodGeo = new THREE.SphereGeometry(0.132 * s, 20, 14, Math.PI * 0.15, Math.PI * 1.7, 0.25, Math.PI * 0.72);
  applyFoldDisplacement(hoodGeo, {
    sineAmp: 0.01,
    sineFreqX: 6,
    sineFreqY: 14,
    noiseAmp: 0.007,
    pinTopY: 0.95,
  });
  addGarmentMesh(parent, hoodGeo, mat, [0, 0.195, -0.095 * s], [0.55, Math.PI, 0]);

  // Collar hood fold ring hugging neck with wide gap
  const collar = new THREE.TorusGeometry(0.092 * s, 0.024 * s, 10, 22);
  addGarmentMesh(parent, collar, mat, [0, 0.168, -0.012], [Math.PI / 2 + 0.18, 0, 0]);

  // Front drawstrings
  [-0.032, 0.032].forEach((dx) => {
    const cord = new THREE.CylinderGeometry(0.0038, 0.0038, 0.145, 6);
    const cordMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85 });
    addGarmentMesh(parent, cord, cordMat, [dx, 0.095, 0.118 * s], [0.06, 0, dx * 0.4]);
  });
}

function addOpenCollar(
  parent: THREE.Object3D,
  mat: THREE.Material,
  wide = false,
): void {
  const radius = wide ? 0.095 : 0.082;
  const collarGeo = new THREE.CylinderGeometry(radius, radius * 1.08, 0.044, 18, 2, true, 0.35, Math.PI * 2 - 0.7);
  addGarmentMesh(parent, collarGeo, mat, [0, 0.178, -0.004], [0.1, Math.PI, 0]);

  // Folded lapel flaps on front chest
  const flapW = wide ? 0.055 : 0.038;
  const flapH = wide ? 0.16 : 0.065;
  [-1, 1].forEach((side) => {
    const flapGeo = new THREE.BoxGeometry(flapW, flapH, 0.012);
    addGarmentMesh(
      parent,
      flapGeo,
      mat,
      [side * (wide ? 0.058 : 0.044), wide ? 0.09 : 0.15, wide ? 0.118 : 0.086],
      [-0.22, side * 0.32, side * (wide ? -0.18 : -0.35)],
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
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25 });
  const placketGeo = new THREE.BoxGeometry(0.022, topY - botY + 0.03, 0.008);
  const placketMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.12,
  });
  addGarmentMesh(parent, placketGeo, placketMat, [0, (topY + botY) * 0.5, zOff - 0.002]);

  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const y = THREE.MathUtils.lerp(topY, botY, t);
    const btnGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 10);
    addGarmentMesh(parent, btnGeo, mat, [0, y, zOff], [Math.PI / 2, 0, 0]);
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
  const mat = createWardrobeFabricMaterial(colOpt, item.fabric);
  const secMat = createWardrobeFabricMaterial(
    { id: 'sec', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
    item.fabric === 'denim' || item.fabric === 'leather' ? 'cotton' : item.fabric,
  );
  const id = item.id;

  const baseTopY = 0.175;
  const hipRx = 0.146 * hw;
  const hipRz = 0.114;
  const chestRx = 0.158 * sw;
  const chestRz = 0.122;

  switch (id) {
    case 'white_button_shirt': {
      buildLooseTorsoShell(rig.chest, mat, {
        topY: baseTopY,
        botY: -0.34,
        topRx: chestRx * 1.05,
        topRz: chestRz * 1.05,
        midRx: chestRx * 1.06,
        midRz: chestRz * 1.08,
        botRx: hipRx * 1.18,
        botRz: hipRz * 1.18,
        sineAmp: 0.011,
        noiseAmp: 0.006,
        flareBottom: 0.016,
      });
      buildLooseSleeve(rig, mat, 'long', 1.16, 0.009, secMat);
      addOpenCollar(rig.chest, mat, false);
      addFrontButtons(rig.chest, colOpt.primary === '#1a1d24' ? '#e5e7eb' : '#cbd5e1', 5, 0.11, -0.26, chestRz * 1.08);
      break;
    }
    case 'winter_hood_sweater': {
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.24, 0.01);
      addHood(rig.chest, mat, 'normal');
      break;
    }
    case 'sleeveless_jacket': {
      // Inner clean tee under sleeveless vest
      const innerMat = createWardrobeFabricMaterial(
        { id: 'inner', labelAr: '', primary: '#f1f5f9' },
        'cotton',
      );
      buildLooseTorsoShell(rig.chest, innerMat, {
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.22, 0.01);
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.18, 0.011);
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'elbow', 1.28, 0.01);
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'short', 1.18, 0.009);
      break;
    }
    case 'long_sleeve_wide_tee': {
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'extra_long', 1.22, 0.012);
      break;
    }
    case 'oversized_hoodie': {
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.28, 0.012, secMat);
      addHood(rig.chest, mat, 'large');
      // Soft curved kangaroo pouch pocket blended cleanly with hoodie tone
      const pouch = new THREE.BoxGeometry(0.175, 0.095, 0.022);
      const pPos = pouch.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pPos.count; i++) {
        if (pPos.getY(i) > 0) pPos.setX(i, pPos.getX(i) * 0.78);
      }
      pouch.computeVertexNormals();
      applyFoldDisplacement(pouch, { noiseAmp: 0.003, sineAmp: 0.002 });
      const pouchMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(colOpt.primary).multiplyScalar(0.84),
        roughness: 0.9,
        sheen: 0.2,
      });
      addGarmentMesh(rig.chest, pouch, pouchMat, [0, -0.195, chestRz * 1.21], [-0.05, 0, 0]);
      // Soft Verlet bottom rib band
      const rib = new VerletClothMesh(rig.chest, mat, {
        cols: 20,
        rows: 5,
        height: 0.12,
        wrapAround: true,
        topRadiusX: hipRx * 1.22,
        topRadiusZ: hipRz * 1.22,
        bottomRadiusX: hipRx * 1.28,
        bottomRadiusZ: hipRz * 1.26,
        pleatCount: 7,
        pleatAmp: 0.008,
        windFactor: 0.85,
        anchorLocalOffset: new THREE.Vector3(0, -0.26, 0),
        colliders,
      });
      clothManager.add(rib);
      break;
    }
    case 'cropped_wide_hoodie': {
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.22, 0.01, secMat);
      addHood(rig.chest, mat, 'normal');
      break;
    }
    case 'wide_denim_jacket': {
      // Clean white inner tee visible inside open denim jacket
      const teeMat = createWardrobeFabricMaterial({ id: 't', labelAr: '', primary: '#f4f6fa' }, 'cotton');
      buildLooseTorsoShell(rig.chest, teeMat, {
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.22, 0.01);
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
      buildLooseTorsoShell(rig.chest, teeMat, {
        topY: baseTopY - 0.015,
        botY: -0.24,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.95,
        midRz: chestRz * 0.95,
        botRx: hipRx * 0.95,
        botRz: hipRz * 0.95,
      });
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.18, 0.008);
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
      buildLooseTorsoShell(rig.chest, mat, {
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
          const r = new THREE.TorusGeometry(0.056, 0.025, 10, 16);
          addGarmentMesh(upper, r, mat, [0, -0.02 - i * 0.068, 0], [Math.PI / 2, 0, 0]);
        }
        for (let i = 0; i < 3; i++) {
          const r = new THREE.TorusGeometry(0.05, 0.022, 10, 16);
          addGarmentMesh(lower, r, mat, [0, -0.03 - i * 0.068, 0], [Math.PI / 2, 0, 0]);
        }
      });
      break;
    }
    case 'oversized_long_blazer': {
      const innerMat = createWardrobeFabricMaterial({ id: 't', labelAr: '', primary: '#f4f6fa' }, 'cotton');
      buildLooseTorsoShell(rig.chest, innerMat, {
        topY: baseTopY - 0.015,
        botY: -0.28,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.94,
        midRz: chestRz * 0.94,
        botRx: hipRx * 0.94,
        botRz: hipRz * 0.94,
      });
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.18, 0.008);
      addOpenCollar(rig.chest, mat, true);
      break;
    }
    case 'striped_wide_shirt':
    case 'plaid_wide_shirt': {
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'long', 1.18, 0.01);
      addOpenCollar(rig.chest, mat, false);
      addFrontButtons(rig.chest, '#e5e7eb', 5, 0.11, -0.26, chestRz * 1.12);
      break;
    }
    case 'wide_crop_top': {
      buildLooseTorsoShell(rig.chest, mat, {
        topY: baseTopY - 0.01,
        botY: -0.095,
        topRx: chestRx * 1.08,
        topRz: chestRz * 1.08,
        midRx: chestRx * 1.12,
        midRz: chestRz * 1.12,
        botRx: chestRx * 1.16,
        botRz: chestRz * 1.16,
        sineAmp: 0.009,
        noiseAmp: 0.005,
        flareBottom: 0.016,
      });
      buildLooseSleeve(rig, mat, 'short', 1.14, 0.008);
      break;
    }
    case 'strap_top_layered': {
      // Base white long-sleeve shirt underneath
      const whiteShirtMat = createWardrobeFabricMaterial(
        { id: 'w', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
        'cotton',
      );
      buildLooseTorsoShell(rig.chest, whiteShirtMat, {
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
      buildLooseSleeve(rig, whiteShirtMat, 'long', 1.12, 0.007);
      // Outer loose camisole strap top hovering clearly above shirt
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'cap', 1.32, 0.012);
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
      buildLooseTorsoShell(rig.chest, mat, {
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
      buildLooseSleeve(rig, mat, 'short', 1.18, 0.009);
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
      buildLooseTorsoShell(rig.chest, secMat, {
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
      buildLooseSleeve(rig, secMat, 'short', 1.12, 0.007);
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
      buildLooseTorsoShell(rig.chest, secMat, {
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
      buildLooseSleeve(rig, secMat, 'short', 1.12, 0.007);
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
      buildLooseTorsoShell(rig.chest, secMat, {
        topY: baseTopY - 0.01,
        botY: -0.28,
        topRx: chestRx * 1.02,
        topRz: chestRz * 1.02,
        midRx: chestRx * 1.02,
        midRz: chestRz * 1.02,
        botRx: hipRx * 1.04,
        botRz: hipRz * 1.04,
      });
      buildLooseSleeve(rig, secMat, 'short', 1.14, 0.007);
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
        1.32,
        1.28,
        0.01,
      );
      break;
    }
    default: {
      buildLooseTorsoShell(rig.chest, mat, {
        topY: baseTopY,
        botY: -0.32,
        topRx: chestRx * 1.15,
        topRz: chestRz * 1.15,
        midRx: chestRx * 1.18,
        midRz: chestRz * 1.18,
        botRx: hipRx * 1.2,
        botRz: hipRz * 1.2,
      });
      buildLooseSleeve(rig, mat, 'long', 1.2, 0.01);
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
    cargoPockets?: 0 | 2 | 4;
    rippedKnee?: boolean;
    rolledCuff?: boolean;
    cuffColor?: string;
  },
): void {
  // Pelvis / Waistband enclosure
  const waistTopY = opts?.highWaist ? 0.195 : 0.135;
  const waistGeo = new THREE.CylinderGeometry(
    0.134 * hw * Math.min(thighOversize, 1.28) * 0.88,
    0.148 * hw * Math.min(thighOversize, 1.32) * 0.9,
    waistTopY + 0.06,
    24,
    6,
    false,
  );
  waistGeo.scale(1.0, 1.0, 0.78);
  applyFoldDisplacement(waistGeo, {
    sineAmp: foldAmp * 0.7,
    noiseAmp: foldAmp * 0.5,
    pinTopY: 0.9,
  });
  addGarmentMesh(rig.hips, waistGeo, mat, [0, (waistTopY - 0.06) * 0.5, 0]);

  if (opts?.highWaist) {
    const band = new THREE.TorusGeometry(0.125 * hw, 0.018, 8, 22);
    band.scale(1.0, 0.78, 1.0);
    addGarmentMesh(rig.hips, band, mat, [0, waistTopY - 0.015, 0], [Math.PI / 2, 0, 0]);
  }

  const rThighTop = 0.072 * thighOversize * hw;
  const rThighBot = 0.068 * thighOversize * hw;

  ([1, -1] as const).forEach((side) => {
    const uLeg = side === 1 ? rig.leftUpperLeg : rig.rightUpperLeg;
    const lLeg = side === 1 ? rig.leftLowerLeg : rig.rightLowerLeg;

    const uLen = lengthKind === 'short' ? 0.28 : 0.435;
    const uGeo = new THREE.CylinderGeometry(rThighTop, rThighBot, uLen, 20, 10, true);
    applyFoldDisplacement(uGeo, {
      sineAmp: foldAmp,
      sineFreqX: 6,
      sineFreqY: 18,
      noiseAmp: foldAmp * 0.6,
      pinTopY: 0.92,
      flareBottom: lengthKind === 'short' || lengthKind === 'knee' ? 0.012 : 0.005,
    });
    addGarmentMesh(uLeg, uGeo, mat, [0, -uLen * 0.5 + 0.02, 0]);

    // Optional athletic white side stripe
    if (opts?.sideStripeColor) {
      const sMat = new THREE.MeshStandardMaterial({ color: opts.sideStripeColor, roughness: 0.7 });
      const sGeo = new THREE.BoxGeometry(0.012, uLen, 0.022);
      addGarmentMesh(uLeg, sGeo, sMat, [side * (rThighTop * 0.98), -uLen * 0.5 + 0.02, 0]);
    }

    // Cargo pockets
    if (opts?.cargoPockets && opts.cargoPockets >= 2) {
      const p1 = new THREE.BoxGeometry(0.036, 0.11, 0.082);
      applyFoldDisplacement(p1, { noiseAmp: 0.003 });
      addGarmentMesh(uLeg, p1, mat, [side * (rThighTop + 0.004), -0.22, 0]);
      if (opts.cargoPockets === 4) {
        const p2 = new THREE.BoxGeometry(0.034, 0.095, 0.074);
        applyFoldDisplacement(p2, { noiseAmp: 0.003 });
        addGarmentMesh(uLeg, p2, mat, [side * (rThighTop + 0.002), -0.35, 0.012]);
      }
    }

    // Lower leg (knee -> calf -> ankle)
    if (lengthKind === 'below_knee' || lengthKind === 'cropped' || lengthKind === 'full') {
      const lLen =
        lengthKind === 'below_knee' ? 0.16 : lengthKind === 'cropped' ? 0.34 : 0.40;
      const rBot = opts?.balloonCuff ? rThighBot * 0.58 : 0.056 * calfOversize;
      const rMid = opts?.balloonCuff ? 0.088 * calfOversize : rThighBot * 0.96;

      // Knee sphere seals bent joint cleanly
      const kneeGeo = new THREE.SphereGeometry(rThighBot * 0.95, 14, 10);
      addGarmentMesh(lLeg, kneeGeo, mat, [0, 0, 0]);

      if (opts?.balloonCuff) {
        const lathed: THREE.Vector2[] = [];
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          const y = -t * lLen;
          const rad =
            t < 0.72
              ? THREE.MathUtils.lerp(rThighBot, rMid, Math.sin((t / 0.72) * Math.PI * 0.65))
              : THREE.MathUtils.lerp(rMid, rBot, (t - 0.72) / 0.28);
          lathed.push(new THREE.Vector2(rad, y));
        }
        const bGeo = new THREE.LatheGeometry(lathed, 20);
        applyFoldDisplacement(bGeo, { sineAmp: foldAmp * 1.3, noiseAmp: foldAmp * 0.75 });
        addGarmentMesh(lLeg, bGeo, mat, [0, 0.01, 0]);
        // Gathered ankle elastic cuff
        const elastic = new THREE.TorusGeometry(rBot, 0.011, 8, 18);
        addGarmentMesh(lLeg, elastic, mat, [0, -lLen + 0.01, 0], [Math.PI / 2, 0, 0]);
      } else {
        const lGeo = new THREE.CylinderGeometry(rThighBot * 0.96, rBot, lLen, 20, 10, true);
        applyFoldDisplacement(lGeo, {
          sineAmp: foldAmp * 1.05,
          sineFreqX: 6,
          sineFreqY: 20,
          noiseAmp: foldAmp * 0.65,
          pinTopY: 0.92,
          flareBottom: calfOversize > 1.3 ? 0.02 : 0.008,
        });
        addGarmentMesh(lLeg, lGeo, mat, [0, -lLen * 0.5 + 0.01, 0]);
      }

      if (opts?.sideStripeColor) {
        const sMat = new THREE.MeshStandardMaterial({ color: opts.sideStripeColor, roughness: 0.7 });
        const sGeo = new THREE.BoxGeometry(0.012, lLen, 0.022);
        addGarmentMesh(lLeg, sGeo, sMat, [side * (rMid * 0.96), -lLen * 0.5 + 0.01, 0]);
      }

      if (opts?.rippedKnee) {
        // Crisp visible ripped denim cutout patch + white frayed threads across knee
        const skinHint = new THREE.MeshStandardMaterial({ color: '#e8bea2', roughness: 0.85 });
        const ripGeo = new THREE.BoxGeometry(0.072, 0.036, 0.014);
        addGarmentMesh(lLeg, ripGeo, skinHint, [0, -0.02, rThighBot * 0.92]);
        const threadMat = new THREE.MeshStandardMaterial({ color: '#f4f6fa', roughness: 0.9 });
        for (let t = -1; t <= 1; t++) {
          const thr = new THREE.BoxGeometry(0.074, 0.0035, 0.016);
          addGarmentMesh(lLeg, thr, threadMat, [0, -0.02 + t * 0.01, rThighBot * 0.93]);
        }
      }

      if (opts?.rolledCuff) {
        const cuffMat = opts.cuffColor
          ? new THREE.MeshStandardMaterial({ color: opts.cuffColor, roughness: 0.85 })
          : mat;
        const cuff = new THREE.TorusGeometry(rBot + 0.006, 0.013, 10, 20);
        addGarmentMesh(lLeg, cuff, cuffMat, [0, -lLen + 0.012, 0], [Math.PI / 2, 0, 0]);
      }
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
  const mat = createWardrobeFabricMaterial(colOpt, item.fabric);

  switch (item.id) {
    case 'balloon_cuff_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.38, 1.48, 0.012, { balloonCuff: true });
      break;
    case 'wide_knee_shorts': {
      buildPantsBase(rig, mat, hw, 'knee', 1.34, 1.3, 0.01);
      // Light billowing hem ring cloth around shorts hem
      ([1, -1] as const).forEach((side) => {
        const uLeg = side === 1 ? rig.leftUpperLeg : rig.rightUpperLeg;
        const cHem = new VerletClothMesh(uLeg, mat, {
          cols: 14,
          rows: 4,
          height: 0.14,
          wrapAround: true,
          topRadiusX: 0.092 * hw,
          topRadiusZ: 0.092,
          bottomRadiusX: 0.114 * hw,
          bottomRadiusZ: 0.112,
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
      buildPantsBase(rig, mat, hw, 'below_knee', 1.24, 1.2, 0.008);
      break;
    case 'classic_wide_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.28, 1.26, 0.009);
      break;
    case 'luxury_black_jeans':
      buildPantsBase(rig, mat, hw, 'full', 1.26, 1.24, 0.011);
      break;
    case 'cropped_wide_jeans':
      buildPantsBase(rig, mat, hw, 'cropped', 1.28, 1.26, 0.01, {
        rolledCuff: true,
        cuffColor: colOpt.secondary ?? '#b8cce0',
      });
      break;
    case 'cargo_wide_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.36, 1.38, 0.011, { cargoPockets: 4 });
      break;
    case 'cargo_short_pants':
      buildPantsBase(rig, mat, hw, 'knee', 1.34, 1.3, 0.01, { cargoPockets: 2 });
      break;
    case 'super_wide_leg_pants': {
      buildPantsBase(rig, mat, hw, 'full', 1.48, 1.72, 0.014);
      // Soft Verlet wide leg cuffs swinging dynamically
      ([1, -1] as const).forEach((side) => {
        const lLeg = side === 1 ? rig.leftLowerLeg : rig.rightLowerLeg;
        const flare = new VerletClothMesh(lLeg, mat, {
          cols: 16,
          rows: 6,
          height: 0.24,
          wrapAround: true,
          topRadiusX: 0.1 * hw,
          topRadiusZ: 0.1,
          bottomRadiusX: 0.132 * hw,
          bottomRadiusZ: 0.13,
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
      buildPantsBase(rig, mat, hw, 'full', 1.32, 1.32, 0.01, {
        sideStripeColor: colOpt.secondary ?? '#f4f6fa',
      });
      break;
    case 'track_short_pants':
      buildPantsBase(rig, mat, hw, 'knee', 1.28, 1.25, 0.009, {
        sideStripeColor: '#f4f6fa',
      });
      break;
    case 'wide_long_jeans':
      buildPantsBase(rig, mat, hw, 'full', 1.34, 1.38, 0.011);
      break;
    case 'ripped_knee_wide_jeans':
      buildPantsBase(rig, mat, hw, 'full', 1.34, 1.36, 0.012, { rippedKnee: true });
      break;
    case 'light_fabric_wide_pants': {
      buildPantsBase(rig, mat, hw, 'full', 1.4, 1.56, 0.013);
      ([1, -1] as const).forEach((side) => {
        const lLeg = side === 1 ? rig.leftLowerLeg : rig.rightLowerLeg;
        const drape = new VerletClothMesh(lLeg, mat, {
          cols: 16,
          rows: 6,
          height: 0.26,
          wrapAround: true,
          topRadiusX: 0.094 * hw,
          topRadiusZ: 0.094,
          bottomRadiusX: 0.126 * hw,
          bottomRadiusZ: 0.124,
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
      buildPantsBase(rig, mat, hw, 'knee', 1.3, 1.28, 0.01, {
        rolledCuff: true,
        cuffColor: '#b5cbe0',
      });
      break;
    case 'wide_sport_shorts':
      buildPantsBase(rig, mat, hw, 'short', 1.28, 1.22, 0.008);
      break;
    case 'loose_leggings':
      buildPantsBase(rig, mat, hw, 'full', 1.2, 1.18, 0.008);
      break;
    case 'wide_below_knee_pants':
      buildPantsBase(rig, mat, hw, 'below_knee', 1.36, 1.36, 0.011);
      break;
    case 'high_waist_wide_pants':
      buildPantsBase(rig, mat, hw, 'full', 1.38, 1.46, 0.011, { highWaist: true });
      break;
    default:
      buildPantsBase(rig, mat, hw, 'full', 1.3, 1.3, 0.01);
  }
}
