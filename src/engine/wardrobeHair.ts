import * as THREE from 'three';
import {
  findWardrobeItem,
  resolveWardrobeColor,
  type KarinWardrobeSelection,
} from '../data/karinWardrobeCatalog';
import {
  VerletClothMesh,
  type ClothBodyCollider,
  type ClothSimulationManager,
} from './clothSimulation';
import type { HumanoidSkeletonRig } from './skeletonBuilder';
import { addGarmentMesh, tagWardrobeMaterial } from './wardrobeTextures';

const HEAD_CENTER_Y = 0.112;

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
  const sideRef = new THREE.Vector3(1, 0, 0);
  const fallbackRef = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    if (waveAmp > 0) {
      p.x += Math.sin(t * Math.PI * 3) * waveAmp * t;
      p.z += Math.cos(t * Math.PI * 2.5) * waveAmp * 0.55 * t;
    }
    curve.getTangentAt(t, tangent).normalize();
    // Use perpendicular X-axis reference so forward-curving bangs (+Z) never hit a cross-product singularity
    normal.crossVectors(tangent, sideRef);
    if (normal.lengthSq() < 0.001) {
      normal.crossVectors(tangent, fallbackRef);
    }
    normal.normalize();
    side.crossVectors(normal, tangent).normalize();
    // Ensure normal always points outward (+Z / +Y) consistently along every strand
    if (normal.z < -0.15 && Math.abs(tangent.y) > 0.35) {
      normal.negate();
      side.negate();
    }

    const w =
      t < 0.5
        ? THREE.MathUtils.lerp(widthStart, widthMid, t * 2)
        : THREE.MathUtils.lerp(widthMid, widthTip, (t - 0.5) * 2);
    const th = w * 0.19;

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
  const hairMat = tagWardrobeMaterial(
    createHairMaterial(colOpt.primary, colOpt.secondary, colOpt.pattern),
    'hair',
    'primary',
  );
  const accentMat = tagWardrobeMaterial(
    new THREE.MeshStandardMaterial({
      color: colOpt.secondary ?? '#f398b8',
      roughness: 0.45,
      metalness: 0.12,
    }),
    'hair',
    'secondary',
  );
  const thirdMat = tagWardrobeMaterial(
    new THREE.MeshStandardMaterial({
      color: colOpt.accent ?? '#f5f6fa',
      roughness: 0.6,
    }),
    'hair',
    'accent',
  );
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
    const afroMat = tagWardrobeMaterial(
      new THREE.MeshStandardMaterial({
        color: colOpt.primary,
        roughness: 0.94,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
      'hair',
      'primary',
    );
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

  const bangRootY = HEAD_CENTER_Y + (hasCoveringHat ? 0.036 : 0.082);
  const bangMidZ = hasCoveringHat ? 0.072 : 0.102;
  const bangRootZ = hasCoveringHat ? 0.058 : 0.068;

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
    // Textured layered short/masculine fringe pushed cleanly in front of forehead curvature
    const count = isVeryShort ? 7 : 7;
    const zPush = hasCoveringHat ? 0 : isVeryShort ? 0.008 : 0.008;
    const rootY = bangRootY + (hasCoveringHat ? 0 : 0.002);
    for (let i = 0; i < count; i++) {
      const f = (i / (count - 1)) * 2 - 1;
      const partOff = centerPart ? Math.sign(f || 1) * 0.008 : 0;
      const spreadX = hasCoveringHat ? 0.064 : 0.082;
      const xBase = f * spreadX + partOff;
      const xTip = xBase + (centerPart ? Math.sign(f || 1) * 0.014 : 0.007 * (i % 2 === 0 ? 1 : -1));
      const tipY = HEAD_CENTER_Y + (isVeryShort ? 0.042 : 0.04) - (hasCoveringHat ? 0.018 : 0);
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(f * (hasCoveringHat ? 0.038 : 0.048), rootY, bangRootZ + zPush * 0.35),
            new THREE.Vector3(xBase * 0.86, HEAD_CENTER_Y + (hasCoveringHat ? 0.04 : 0.066), bangMidZ + zPush),
            new THREE.Vector3(xTip, tipY, (hasCoveringHat ? 0.098 : 0.106) + zPush * 0.6),
          ],
          hasCoveringHat ? 0.015 : 0.028,
          hasCoveringHat ? 0.014 : 0.025,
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
      const archCurve = centerPart ? -Math.abs(f) * 0.014 : 0;
      const tipY =
        HEAD_CENTER_Y +
        (shortBangs ? 0.036 : longBangs ? 0.008 : isBob ? 0.02 : 0.022) +
        archCurve -
        (hasCoveringHat ? 0.016 : 0);
      const lock = createHairLock(
        [
          new THREE.Vector3(f * (hasCoveringHat ? 0.034 : 0.046), bangRootY, bangRootZ),
          new THREE.Vector3(xBase * 0.78, HEAD_CENTER_Y + (hasCoveringHat ? 0.034 : 0.06), bangMidZ),
          new THREE.Vector3(xBase * 0.9, HEAD_CENTER_Y + (hasCoveringHat ? 0.026 : 0.04), hasCoveringHat ? 0.1 : 0.107),
          new THREE.Vector3(xTip, tipY, hasCoveringHat ? 0.099 : 0.105),
        ],
        hasCoveringHat ? 0.016 : 0.03,
        hasCoveringHat ? 0.017 : 0.032,
        0.006,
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

