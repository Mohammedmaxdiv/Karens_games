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
    wardrobe.topId === 'purple_zip_hoodie' ||
    wardrobe.topId === 'crimson_striker_jacket' ||
    wardrobe.topId === 'denim_crest_jacket' ||
    wardrobe.topId === 'winter_hood_sweater' ||
    wardrobe.topId === 'winter_pocket_sweater' ||
    wardrobe.topId === 'oversized_long_blazer';

  const hasScarf = wardrobe.accessories.some((a) => a.itemId === 'multi_joint_scarf');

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
    const scarfDrop = hasScarf ? -0.022 : 0;
    const scarfOut = hasScarf ? 0.01 * scarfFit : 0;
    const effDropY = dropY + scarfDrop;
    const zClear =
      frontOutZ +
      (hasBulkyTop ? 0.028 : 0.008) +
      (topFit - 1) * 0.07 +
      scarfOut;
    const pts = [
      new THREE.Vector3(0, 0.174, -0.058),
      new THREE.Vector3(0.064, 0.168, -0.032),
      new THREE.Vector3(0.088, 0.158 + scarfDrop * 0.4, 0.048),
      new THREE.Vector3(0.062, effDropY + 0.042, zClear * 0.96),
      new THREE.Vector3(0, effDropY, zClear),
      new THREE.Vector3(-0.062, effDropY + 0.042, zClear * 0.96),
      new THREE.Vector3(-0.088, 0.158 + scarfDrop * 0.4, 0.048),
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
    pivot.position.set(0, effDropY - 0.004, zClear + 0.006);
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
        // Thick folded wool collar + sculpted front knot with extra clearance over bulky hoodies & drawstrings
        const bulkyLift = hasBulkyTop ? 0.014 : 0.0;
        const bulkyOut = hasBulkyTop ? 0.016 : 0.0;
        const wrap1 = new THREE.TorusGeometry((0.108 + bulkyOut * 0.5) * scarfFit, 0.029 * scarfFit, 12, 28);
        wrap1.scale(1.06, 0.98, 1.04);
        addGarmentMesh(rig.chest, wrap1, mat, [0, 0.168 + bulkyLift, -0.006], [Math.PI / 2 + 0.05, 0, 0]);
        const wrap2 = new THREE.TorusGeometry((0.112 + bulkyOut * 0.5) * scarfFit, 0.024 * scarfFit, 10, 28);
        wrap2.scale(1.06, 0.98, 1.04);
        addGarmentMesh(rig.chest, wrap2, mat, [0, 0.188 + bulkyLift, -0.008], [Math.PI / 2 - 0.05, 0, 0]);

        // Sculpted knit knot seated clearly outside hoodie strings
        const knotX = 0.042 * scarfFit;
        const knotZ = (0.128 + bulkyOut) * scarfFit;
        const knotGeo = new THREE.SphereGeometry(0.032 * scarfFit, 12, 10);
        knotGeo.scale(1.18, 0.86, 0.84);
        addGarmentMesh(rig.chest, knotGeo, mat, [knotX, 0.16 + bulkyLift, knotZ]);
        const knotWrap = new THREE.TorusGeometry(0.028 * scarfFit, 0.008 * scarfFit, 8, 16);
        addGarmentMesh(rig.chest, knotWrap, mat, [knotX, 0.156 + bulkyLift, knotZ], [Math.PI / 2 + 0.18, 0, 0]);

        const scarfTailFront = new VerletClothMesh(rig.chest, mat, {
          cols: 7,
          rows: 12,
          width: 0.074 * Math.min(1.1, scarfFit),
          height: 0.34,
          pleatAmp: 0.005,
          wrinkleAmp: 0.003,
          windFactor: 0.55,
          damping: 0.935,
          iterations: 8,
          collisionMargin: 0.044,
          selfCollision: false,
          anchorLocalOffset: new THREE.Vector3(knotX, 0.152 + bulkyLift, knotZ + 0.022),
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
          iterations: 8,
          collisionMargin: 0.044,
          selfCollision: false,
          anchorLocalOffset: new THREE.Vector3(
            -0.04 * scarfFit,
            0.168 + bulkyLift,
            -(0.148 + bulkyOut * 1.25) * scarfFit,
          ),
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
