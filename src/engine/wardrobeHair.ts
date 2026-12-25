import * as THREE from 'three';
import {
  findWardrobeItem,
  resolveWardrobeColor,
  type KarinWardrobeSelection,
} from '../data/karinWardrobeCatalog';
import type { ClothBodyCollider, ClothSimulationManager } from './clothSimulation';
import type { HumanoidSkeletonRig } from './skeletonBuilder';
import { addGarmentMesh, tagWardrobeMaterial } from './wardrobeTextures';

const HEAD_CENTER_Y = 0.112;
const SKULL_Z = -0.008;
// `rig.hairBackRoot` is parented to `head` at (0, 0.09, -0.048)
const BACK_ROOT_Y = 0.09;
const BACK_ROOT_Z = -0.048;

const hairTexCache = new Map<string, THREE.CanvasTexture>();

function headToBack(x: number, yHead: number, zHead: number): THREE.Vector3 {
  return new THREE.Vector3(x, yHead - BACK_ROOT_Y, zHead - BACK_ROOT_Z);
}

function shiftHexColor(hex: string, scale: number, mix?: string, amt = 0): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(scale);
  if (mix && amt > 0) c.lerp(new THREE.Color(mix), amt);
  return `#${c.getHexString()}`;
}

function getOrCreateHairTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  isColor = true,
): THREE.CanvasTexture {
  const hit = hairTexCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  hairTexCache.set(key, tex);
  return tex;
}

/**
 * Generates an anisotropic fine hair-strand diffuse map + tactile strand groove bump map
 * so sculpted 3D locks read as realistic silky hair strands instead of flat cloth or plastic.
 */
function resolveHairDiffMap(primaryHex: string, secondaryHex?: string, pattern?: string): THREE.CanvasTexture {
  const isSplit = pattern === 'split_tip' && !!secondaryHex;
  const mapKey = `hair_strand_diff_v3_${primaryHex}_${secondaryHex ?? ''}_${pattern ?? ''}`;
  return getOrCreateHairTex(mapKey, 256, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    const rootCol = shiftHexColor(primaryHex, 0.72);
    const midCol = primaryHex;
    const tipCol = isSplit && secondaryHex ? secondaryHex : shiftHexColor(primaryHex, 1.06, '#ffffff', 0.08);
    grad.addColorStop(0, rootCol);
    grad.addColorStop(0.22, midCol);
    grad.addColorStop(0.66, isSplit ? midCol : shiftHexColor(midCol, 0.96));
    grad.addColorStop(1, tipCol);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Individual vertical hair fiber streaks
    for (let i = 0; i < 190; i++) {
      const x = (i * 137) % w;
      const isLight = i % 3 === 0;
      ctx.fillStyle = isLight ? 'rgba(255,255,255,0.085)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, i % 4 === 0 ? 2 : 1, h);
    }

    // Soft scalloped anime halo gloss band across mid-crown height
    const halo = ctx.createLinearGradient(0, h * 0.24, 0, h * 0.44);
    halo.addColorStop(0, 'rgba(255,255,255,0)');
    halo.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, h * 0.24, w, h * 0.2);
  });
}

/**
 * Generates an anisotropic fine hair-strand diffuse map + tactile strand groove bump map
 * so sculpted 3D locks read as realistic silky hair strands instead of flat cloth or plastic.
 */
function createHairMaterial(primaryHex: string, secondaryHex?: string, pattern?: string): THREE.Material {
  const bump = getOrCreateHairTex(
    'hair_strand_bump_v3',
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 2) {
        const wave = Math.sin(x * 0.42) * 38 + Math.cos(x * 0.91) * 24;
        const val = Math.round(128 + wave);
        ctx.fillStyle = `rgb(${val},${val},${val})`;
        ctx.fillRect(x, 0, 2, h);
      }
      // Subtle root-to-tip micro organic fiber grain
      for (let i = 0; i < 140; i++) {
        const sx = (i * 73) % w;
        const lum = i % 2 === 0 ? 175 : 85;
        ctx.fillStyle = `rgba(${lum},${lum},${lum},0.35)`;
        ctx.fillRect(sx, 0, 1.5, h);
      }
    },
    false,
  );

  const map = resolveHairDiffMap(primaryHex, secondaryHex, pattern);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map,
    bumpMap: bump,
    bumpScale: 0.016,
    roughness: 0.46,
    metalness: 0.03,
    sheen: 0.22,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(shiftHexColor(primaryHex, 1.15, '#ffffff', 0.25)),
    side: THREE.DoubleSide,
  });

  mat.userData.rebuildDesignerMaterial = (
    std: THREE.MeshStandardMaterial & { sheenColor?: THREE.Color },
    nextOpt: { primary: string; secondary?: string; pattern?: string },
  ) => {
    std.color.set('#ffffff');
    std.map = resolveHairDiffMap(nextOpt.primary, nextOpt.secondary, nextOpt.pattern);
    if (std.sheenColor) {
      std.sheenColor.set(shiftHexColor(nextOpt.primary, 1.15, '#ffffff', 0.25));
    }
  };
  return mat;
}

/**
 * Builds a multi-faceted sculpted 3D hair lock with natural ridge depth, concave underside,
 * and sharp tapered anime strand tip (never flat ribbon sheets!).
 */
function createHairLock(
  pts: THREE.Vector3[],
  widthStart: number,
  widthMid: number,
  widthTip: number,
  mat: THREE.Material,
  waveAmp = 0,
  thicknessScale = 0.26,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 14;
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
    normal.crossVectors(tangent, sideRef);
    if (normal.lengthSq() < 0.001) {
      normal.crossVectors(tangent, fallbackRef);
    }
    normal.normalize();
    side.crossVectors(normal, tangent).normalize();
    if (normal.z < -0.15 && Math.abs(tangent.y) > 0.35) {
      normal.negate();
      side.negate();
    }

    const w =
      t < 0.45
        ? THREE.MathUtils.lerp(widthStart, widthMid, t / 0.45)
        : THREE.MathUtils.lerp(widthMid, widthTip, (t - 0.45) / 0.55);
    const th = Math.max(0.0014, w * thicknessScale * (1 - t * 0.35));

    // 8-point sculpted almond cross-section with distinct center ridge & bevelled edges
    const ring: [number, number][] = [
      [-w, 0],
      [-w * 0.58, th * 0.78],
      [-w * 0.18, th * 1.15],
      [w * 0.18, th * 1.15],
      [w * 0.58, th * 0.78],
      [w, 0],
      [w * 0.36, -th * 0.48],
      [-w * 0.36, -th * 0.48],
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

  const rLen = 8;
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

/**
 * Full wrap-around anatomical skull hair shell covering crown, temples, behind-ears, and entire
 * lower occiput down to the nape so NO bald skin ever shows idle or while running.
 */
function buildFullScalpWrap(hasCoveringHat: boolean): THREE.BufferGeometry {
  const s = hasCoveringHat ? 0.89 : 1.0;
  const geo = new THREE.SphereGeometry(0.115 * s, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.92);
  geo.scale(0.985, 1.035, 1.02);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Front forehead & temple recess: keep face & bangs cleanly unobstructed (no shiny helmet rim!)
    if (z > -0.012) {
      const frontT = Math.min(1, (z + 0.012) / 0.125);
      const earCut = Math.max(0, Math.abs(x) - 0.064) * 0.34;
      const minFrontY = 0.012 + frontT * 0.056 - Math.abs(x) * 0.06 + earCut * 0.14;
      if (y < minFrontY) {
        y = THREE.MathUtils.lerp(y, minFrontY, 0.96);
      }
      // Pull forward vertices subtly inside the sculpted bang roots
      z -= frontT * frontT * 0.016;
      if (y < 0.055 && z > 0.03) {
        z *= 1 - frontT * 0.22;
      }
    } else {
      // Back & sides: preserve full occipital coverage and gently taper nape toward neck base
      z -= 0.008;
      if (y < -0.028) {
        const napeT = Math.min(1, (-y - 0.028) / 0.09);
        x *= 1 - napeT * 0.15;
        z = Math.min(z, -0.092) - napeT * 0.004;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Interlocking 3D herringbone / chevron woven braid built from plump sculpted teardrop plaits
 * + combed scalp root anchor + double scrunchie + fanned multi-spike brush tips (NO flat banana/cone!).
 */
function addBraidChain(
  parent: THREE.Object3D,
  origin: [number, number, number],
  count: number,
  spreadX: number,
  spreadZ: number,
  mat: THREE.Material,
  tieMat: THREE.Material,
  rootAnchor?: [number, number, number],
): void {
  const braidLen = Math.max(0.24, count * 0.031);
  // Dense 1.1cm pitch guarantees >50% overlap so plaits weave into a seamless herringbone braid (no beads!)
  const plaitCount = Math.max(20, Math.round(braidLen / 0.011));

  const spinePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    spinePts.push(
      new THREE.Vector3(
        origin[0] + spreadX * Math.pow(t, 0.72),
        origin[1] - t * braidLen,
        origin[2] + spreadZ * Math.pow(t, 0.62) + Math.sin(t * Math.PI) * (spreadZ > 0 ? 0.014 : -0.01),
      ),
    );
  }
  const spine = new THREE.CatmullRomCurve3(spinePts);

  // If anchored along scalp (e.g. French braid), sculpt a raised crown-to-nape entry ridge
  if (rootAnchor) {
    parent.add(
      createHairLock(
        [
          new THREE.Vector3(rootAnchor[0], rootAnchor[1], rootAnchor[2]),
          new THREE.Vector3(
            THREE.MathUtils.lerp(rootAnchor[0], origin[0], 0.55),
            THREE.MathUtils.lerp(rootAnchor[1], origin[1], 0.45),
            THREE.MathUtils.lerp(rootAnchor[2], origin[2], 0.65) - 0.012,
          ),
          new THREE.Vector3(origin[0], origin[1], origin[2]),
        ],
        0.028,
        0.031,
        0.022,
        mat,
        0,
        0.5,
      ),
    );
  }

  // Tapered inner core lock so no background gap can show through the plait weave
  parent.add(
    createHairLock(
      [spine.getPointAt(0), spine.getPointAt(0.35), spine.getPointAt(0.7), spine.getPointAt(1)],
      0.016,
      0.014,
      0.008,
      mat,
      0,
      0.7,
    ),
  );

  // Tightly woven overlapping herringbone plait pods along spine
  const podGeo = new THREE.SphereGeometry(0.019, 12, 8);
  podGeo.scale(1.22, 0.84, 0.88);

  for (let i = 0; i < plaitCount; i++) {
    const t = i / plaitCount;
    const p = spine.getPointAt(t);
    const sideSign = i % 2 === 0 ? -1 : 1;
    const taper = THREE.MathUtils.lerp(1.06, 0.56, t);

    const m = new THREE.Mesh(podGeo, mat);
    m.position.set(p.x + sideSign * 0.008 * taper, p.y, p.z + (i % 2 === 0 ? 0.002 : -0.002));
    m.scale.set(taper, taper, taper);
    m.rotation.set(0.22, sideSign * 0.28, sideSign * -0.58);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
  }

  // Snug double scrunchie hair tie hugging braid neck
  const endPt = spine.getPointAt(1);
  const tie1 = new THREE.TorusGeometry(0.012, 0.0044, 8, 16);
  const tie2 = new THREE.TorusGeometry(0.0115, 0.004, 8, 16);
  addGarmentMesh(parent, tie1, tieMat, [endPt.x, endPt.y + 0.004, endPt.z], [Math.PI / 2, 0, 0]);
  addGarmentMesh(parent, tie2, tieMat, [endPt.x, endPt.y - 0.003, endPt.z], [Math.PI / 2, 0, 0]);

  // Multi-strand splayed wispy tassel tips (4 thin curved spikes — no cone/banana!)
  [-1.2, -0.4, 0.4, 1.2].forEach((s, idx) => {
    const tipZ = spreadZ >= 0 ? 0.012 : -0.014;
    parent.add(
      createHairLock(
        [
          new THREE.Vector3(endPt.x, endPt.y - 0.002, endPt.z),
          new THREE.Vector3(endPt.x + s * 0.009, endPt.y - 0.036, endPt.z + (idx % 2 === 0 ? tipZ : -tipZ * 0.3)),
          new THREE.Vector3(endPt.x + s * 0.014, endPt.y - 0.078 - (idx % 2) * 0.012, endPt.z + tipZ * 1.1),
        ],
        0.009,
        0.007,
        0.001,
        mat,
        0,
        0.38,
      ),
    );
  });
}

/**
 * Adds a sculpted coiled braided-rope bun anchored seamlessly into a tight scrunchie & combed base.
 */
function addSculptedRopeBun(
  parent: THREE.Object3D,
  center: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  tieMat: THREE.Material,
  tiltX = 0,
): void {
  const core = new THREE.SphereGeometry(radius * 0.72, 16, 12);
  addGarmentMesh(parent, core, mat, [center.x, center.y, center.z]);

  const pts: THREE.Vector3[] = [];
  const turns = 2.6;
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns;
    const r = radius * THREE.MathUtils.lerp(0.88, 0.28, t);
    const lx = Math.cos(ang) * r;
    const ly = THREE.MathUtils.lerp(-radius * 0.32, radius * 0.48, t);
    const lz = Math.sin(ang) * r;
    const cosT = Math.cos(tiltX);
    const sinT = Math.sin(tiltX);
    pts.push(
      new THREE.Vector3(
        center.x + lx,
        center.y + ly * cosT - lz * sinT,
        center.z + ly * sinT + lz * cosT,
      ),
    );
  }
  const ropeCurve = new THREE.CatmullRomCurve3(pts);
  const ropeGeo = new THREE.TubeGeometry(ropeCurve, 36, radius * 0.28, 10, false);
  addGarmentMesh(parent, ropeGeo, mat);

  const band = new THREE.TorusGeometry(radius * 0.76, radius * 0.14, 10, 20);
  addGarmentMesh(
    parent,
    band,
    tieMat,
    [center.x, center.y - Math.cos(tiltX) * radius * 0.32, center.z - Math.sin(tiltX) * radius * 0.32],
    [Math.PI / 2 + tiltX, 0, 0],
  );
}

/**
 * Adds a full multi-lock 3D ponytail or twintail waterfall emerging smoothly from a solid hair stem
 * anchored on the skull (zero floating rings, zero rectangular cloth curtain!).
 */
function addMultiLockTail(
  headHolder: THREE.Group,
  backGroup: THREE.Group,
  rootHead: THREE.Vector3,
  sweepAnchorsHead: THREE.Vector3[],
  opts: {
    length: number;
    spreadOutX: number;
    flareZ: number;
    tieTilt: [number, number, number];
    hairMat: THREE.Material;
    tieMat: THREE.Material;
    lockCount?: number;
    baseWidth?: number;
    wavy?: boolean;
  },
): void {
  const bMat = opts.hairMat;
  // 1. Combed scalp ribbons converging cleanly INTO the hair tie on headHolder (zero bald gap!)
  sweepAnchorsHead.forEach((src) => {
    headHolder.add(
      createHairLock(
        [
          src,
          new THREE.Vector3(
            THREE.MathUtils.lerp(src.x, rootHead.x, 0.55) * 1.06,
            THREE.MathUtils.lerp(src.y, rootHead.y, 0.55) + 0.015,
            THREE.MathUtils.lerp(src.z, rootHead.z, 0.55) - 0.012,
          ),
          rootHead,
        ],
        0.026,
        0.02,
        0.012,
        bMat,
        0,
        0.32,
      ),
    );
  });

  // Solid hair stem knot gripping through the scrunchie onto headHolder
  const stem = new THREE.SphereGeometry(0.024, 12, 10);
  stem.scale(1.0, 1.0, 1.15);
  addGarmentMesh(headHolder, stem, bMat, [rootHead.x, rootHead.y, rootHead.z]);

  const tie1 = new THREE.TorusGeometry(0.025, 0.0085, 10, 20);
  const tie2 = new THREE.TorusGeometry(0.023, 0.006, 8, 18);
  addGarmentMesh(headHolder, tie1, opts.tieMat, [rootHead.x, rootHead.y, rootHead.z], opts.tieTilt);
  addGarmentMesh(
    headHolder,
    tie2,
    opts.tieMat,
    [rootHead.x, rootHead.y + 0.005, rootHead.z - 0.004],
    opts.tieTilt,
  );

  // 2. Dense, cohesive multi-layered waterfall locks starting right inside the hair tie
  const rBack = headToBack(rootHead.x, rootHead.y, rootHead.z);
  const count = opts.lockCount ?? 11;
  const bw = opts.baseWidth ?? 0.036;

  // Voluminous central hair mass core so locks overlap seamlessly without icicle gaps
  backGroup.add(
    createHairLock(
      [
        rBack.clone(),
        new THREE.Vector3(rBack.x + opts.spreadOutX * 0.42, rBack.y + 0.022, rBack.z + opts.flareZ * 0.68),
        new THREE.Vector3(rBack.x + opts.spreadOutX * 0.85, rBack.y - opts.length * 0.5, rBack.z + opts.flareZ * 0.96),
        new THREE.Vector3(rBack.x + opts.spreadOutX * 0.94, rBack.y - opts.length * 0.94, rBack.z + opts.flareZ * 0.72),
      ],
      bw * 0.82,
      bw * 1.38,
      0.006,
      bMat,
      opts.wavy ? 0.008 : 0.002,
      0.44,
    ),
  );

  for (let i = 0; i < count; i++) {
    const f = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const isOuter = i % 2 === 0;
    const fanX = opts.spreadOutX * (1 + f * 0.34) + f * 0.026;
    const archZ = opts.flareZ - (isOuter ? 0.022 : -0.004);
    const len = opts.length * (1 - Math.abs(f) * 0.12 - (isOuter ? 0 : 0.04));

    const p0 = rBack.clone();
    const p1 = new THREE.Vector3(
      rBack.x + fanX * 0.45,
      rBack.y + 0.024 - Math.abs(f) * 0.01,
      rBack.z + archZ * 0.66,
    );
    const p2 = new THREE.Vector3(
      rBack.x + fanX * 0.9,
      rBack.y - len * 0.52,
      rBack.z + archZ * 1.0,
    );
    const p3 = new THREE.Vector3(
      rBack.x + fanX * 1.02 + Math.sin(f * 2.1) * 0.009,
      rBack.y - len,
      rBack.z + archZ * 0.78,
    );

    backGroup.add(
      createHairLock(
        [p0, p1, p2, p3],
        bw * 0.76,
        bw * (isOuter ? 1.18 : 1.02),
        0.004,
        bMat,
        opts.wavy ? 0.009 : 0.0025,
        0.42,
      ),
    );
  }
}

export function buildKarinHair(
  headHolder: THREE.Group,
  rig: HumanoidSkeletonRig,
  wardrobe: KarinWardrobeSelection,
  _clothManager: ClothSimulationManager,
  _colliders: ClothBodyCollider[],
): void {
  void _clothManager;
  void _colliders;
  const item = findWardrobeItem('hairstyles', wardrobe.hairId);
  if (!item) return;
  const colOpt = resolveWardrobeColor(item, wardrobe.hairColorId);

  const hairMat = tagWardrobeMaterial(
    createHairMaterial(colOpt.primary, colOpt.secondary, colOpt.pattern),
    'hair',
    'primary',
  );
  const accentMat = tagWardrobeMaterial(
    new THREE.MeshPhysicalMaterial({
      color: colOpt.secondary ?? '#f398b8',
      roughness: 0.42,
      metalness: 0.14,
      sheen: 0.2,
    }),
    'hair',
    'secondary',
  );
  const thirdMat = tagWardrobeMaterial(
    new THREE.MeshPhysicalMaterial({
      color: colOpt.accent ?? '#f5f6fa',
      roughness: 0.55,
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

  // 1. Sculpted matte Afro halo
  if (id === 'curly_afro_fluffy') {
    const afroScale = hasCoveringHat ? 0.78 : 1.0;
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
    const halo = new THREE.SphereGeometry(0.152 * afroScale, 36, 26);
    halo.scale(1.06, hasCoveringHat ? 0.76 : 0.98, 1.01);
    const hp = halo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i);
      const y = hp.getY(i);
      const z = hp.getZ(i);
      const n =
        Math.sin(x * 58 + y * 32) * 0.0085 +
        Math.cos(y * 64 - z * 42) * 0.0075 +
        Math.sin(z * 52 + x * 44) * 0.0065;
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

  // 2. Full wrap-around anatomical skull base (eliminates ALL bald spots on occiput/nape/sides!)
  const scalpWrap = buildFullScalpWrap(hasCoveringHat);
  addGarmentMesh(
    headHolder,
    scalpWrap,
    hairMat,
    [0, HEAD_CENTER_Y + (hasCoveringHat ? 0.004 : 0.012), SKULL_Z],
  );

  // Overlapping nape anchor curtain mounted solidly on `headHolder` outside the skull (-0.122)
  // so swinging back hair NEVER reveals bare skull or upper neck during sprint/wind!
  const napeFan = [-0.074, -0.048, -0.024, 0, 0.024, 0.048, 0.074];
  const isNapeLong =
    !hasCoveringHat &&
    id !== 'very_short_with_bangs' &&
    id !== 'high_ponytail' &&
    id !== 'high_top_bun' &&
    id !== 'low_bun_strands';
  napeFan.forEach((nx) => {
    const startZ = -0.119 + Math.abs(nx) * 0.25;
    headHolder.add(
      createHairLock(
        [
          new THREE.Vector3(nx * 0.88, HEAD_CENTER_Y + 0.048, startZ),
          new THREE.Vector3(nx * 0.94, HEAD_CENTER_Y - 0.035, startZ - 0.006),
          new THREE.Vector3(nx * 0.84, HEAD_CENTER_Y - (isNapeLong ? 0.132 : 0.092), startZ + 0.008),
        ],
        0.026,
        0.026,
        0.008,
        hairMat,
        0,
        0.3,
      ),
    );
  });

  // Classify style variants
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

  const shortBangs = id === 'long_short_bangs' || isVeryShort;
  const sideBangs = id === 'long_side_bangs';
  const longBangs = id === 'long_front_bangs';
  const isStreaks = id === 'colored_front_streaks';
  const centerPart = id === 'long_center_part' || id === 'long_wavy_shoulders' || isShortNeck;

  const bangRootY = HEAD_CENTER_Y + (hasCoveringHat ? 0.036 : 0.082);
  const bangMidZ = hasCoveringHat ? 0.072 : 0.091;
  const bangRootZ = hasCoveringHat ? 0.058 : 0.062;

  // 3. Sculpted front bangs / swept-back crown hairline hugging forehead curve (no jutting visor shelf)
  if (isUpdo && id !== 'half_bun_down') {
    [-1, 1].forEach((side) => {
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.074, bangRootY - (hasCoveringHat ? 0.008 : 0.018), hasCoveringHat ? 0.046 : 0.04),
            new THREE.Vector3(side * 0.092, HEAD_CENTER_Y + 0.016, 0.056),
            new THREE.Vector3(side * 0.086, HEAD_CENTER_Y - 0.052, 0.046),
          ],
          0.016,
          0.016,
          0.003,
          hairMat,
          0.003,
          0.34,
        ),
      );
      if (!hasCoveringHat) {
        headHolder.add(
          createHairLock(
            [
              new THREE.Vector3(side * 0.028, HEAD_CENTER_Y + 0.102, 0.04),
              new THREE.Vector3(side * 0.038, HEAD_CENTER_Y + 0.108, -0.02),
              new THREE.Vector3(side * 0.016, HEAD_CENTER_Y + (isHighBun ? 0.11 : 0.06), -0.062),
            ],
            0.028,
            0.024,
            0.012,
            hairMat,
            0,
            0.3,
          ),
        );
      }
    });
  } else if (isShortAny) {
    const count = 9;
    const zPush = hasCoveringHat ? 0 : 0.002;
    const rootY = bangRootY + (hasCoveringHat ? 0 : 0.002);
    for (let i = 0; i < count; i++) {
      const f = (i / (count - 1)) * 2 - 1;
      const partOff = centerPart ? Math.sign(f || 1) * 0.008 : 0;
      const spreadX = hasCoveringHat ? 0.064 : 0.082;
      const xBase = f * spreadX + partOff;
      const xTip = xBase + (centerPart ? Math.sign(f || 1) * 0.014 : 0.006 * (i % 2 === 0 ? 1 : -1));
      const tipY = HEAD_CENTER_Y + (isVeryShort ? 0.044 : 0.04) - (hasCoveringHat ? 0.018 : 0);
      const wrapBackZ = Math.abs(f) * 0.012;
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(f * (hasCoveringHat ? 0.038 : 0.048), rootY, bangRootZ + zPush - wrapBackZ * 0.5),
            new THREE.Vector3(xBase * 0.86, HEAD_CENTER_Y + (hasCoveringHat ? 0.04 : 0.064), bangMidZ + zPush - wrapBackZ),
            new THREE.Vector3(xTip, tipY, (hasCoveringHat ? 0.086 : 0.09) + zPush * 0.5 - wrapBackZ),
          ],
          hasCoveringHat ? 0.016 : 0.028,
          hasCoveringHat ? 0.015 : 0.024,
          0.003,
          isStreaks && (i === 0 || i === count - 1) ? accentMat : hairMat,
          isWavy ? 0.0025 : 0,
          0.32,
        ),
      );
    }
  } else {
    const bangCount = 10;
    for (let i = 0; i < bangCount; i++) {
      const f = (i / (bangCount - 1)) * 2 - 1;
      const partGap = centerPart ? Math.sign(f || 1) * 0.008 : 0;
      const spreadX = hasCoveringHat ? 0.064 : 0.078;
      const xBase = f * spreadX + partGap;
      const xTip = sideBangs
        ? f * (hasCoveringHat ? 0.06 : 0.07) + 0.022
        : centerPart
          ? f * (hasCoveringHat ? 0.068 : 0.084) + partGap * 1.1
          : f * (hasCoveringHat ? 0.066 : 0.078);
      const archCurve = centerPart ? -Math.abs(f) * 0.014 : 0;
      const tipY =
        HEAD_CENTER_Y +
        (shortBangs ? 0.036 : longBangs ? 0.012 : isBob ? 0.022 : 0.024) +
        archCurve -
        (hasCoveringHat ? 0.016 : 0);
      const wrapBackZ = Math.abs(f) * 0.014;
      const microZ = i % 2 === 0 ? 0.0025 : -0.0015;
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(f * (hasCoveringHat ? 0.034 : 0.048), bangRootY, bangRootZ - wrapBackZ * 0.4),
            new THREE.Vector3(xBase * 0.78, HEAD_CENTER_Y + (hasCoveringHat ? 0.034 : 0.058), bangMidZ + microZ - wrapBackZ * 0.7),
            new THREE.Vector3(xBase * 0.88, HEAD_CENTER_Y + (hasCoveringHat ? 0.026 : 0.04), (hasCoveringHat ? 0.088 : 0.092) + microZ - wrapBackZ * 0.9),
            new THREE.Vector3(xTip, tipY, (hasCoveringHat ? 0.084 : 0.088) + microZ - wrapBackZ),
          ],
          hasCoveringHat ? 0.018 : 0.03,
          hasCoveringHat ? 0.018 : 0.029,
          0.004,
          isStreaks && (i === 0 || i === bangCount - 1) ? accentMat : hairMat,
          isWavy ? 0.0025 : 0,
          0.32,
        ),
      );
    }
  }

  // 4. Side face-framing layered cheek/temple locks (natural hug around jaw/collarbone)
  [-1, 1].forEach((side) => {
    const matToUse = isStreaks ? accentMat : hairMat;
    if (isVeryShort) {
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.09, HEAD_CENTER_Y + 0.056, 0.014),
            new THREE.Vector3(side * 0.104, HEAD_CENTER_Y + 0.005, 0.016),
            new THREE.Vector3(side * 0.096, HEAD_CENTER_Y - 0.036, 0.014),
          ],
          0.022,
          0.018,
          0.003,
          matToUse,
          0,
          0.3,
        ),
      );
    } else if (isUpdo && id !== 'half_bun_down') {
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.088, HEAD_CENTER_Y + 0.046, 0.01),
            new THREE.Vector3(side * 0.102, HEAD_CENTER_Y - 0.01, 0.016),
            new THREE.Vector3(side * 0.095, HEAD_CENTER_Y - 0.052, 0.006),
          ],
          0.015,
          0.013,
          0.002,
          matToUse,
          0,
          0.3,
        ),
      );
    } else {
      const tipY = isBob ? HEAD_CENTER_Y - 0.105 : isShortNeck ? HEAD_CENTER_Y - 0.118 : HEAD_CENTER_Y - 0.22;
      const tipX = isBob ? side * 0.086 : side * 0.098;
      // Dual overlapping temple + cheek strands
      [0, 1].forEach((layer) => {
        headHolder.add(
          createHairLock(
            [
              new THREE.Vector3(
                side * (hasCoveringHat ? 0.072 : 0.084),
                HEAD_CENTER_Y + (hasCoveringHat ? 0.032 : 0.075),
                hasCoveringHat ? 0.018 : 0.02 - layer * 0.02,
              ),
              new THREE.Vector3(
                side * (hasCoveringHat ? 0.094 : 0.108),
                HEAD_CENTER_Y - 0.005,
                hasCoveringHat ? 0.032 : 0.038 - layer * 0.025,
              ),
              new THREE.Vector3(
                side * (hasCoveringHat ? 0.096 : 0.105),
                (HEAD_CENTER_Y + tipY) * 0.5,
                0.036 - layer * 0.03,
              ),
              new THREE.Vector3(tipX - side * layer * 0.006, tipY + layer * 0.02, 0.028 - layer * 0.035),
            ],
            hasCoveringHat ? 0.018 : 0.024,
            hasCoveringHat ? 0.017 : 0.021,
            0.003,
            layer === 0 ? matToUse : hairMat,
            isWavy ? 0.007 : 0,
            0.32,
          ),
        );
      });
    }
  });

  // 5. Back silhouette — multi-strand 3D sculpted locks anchored strictly onto skull (`headToBack`)
  if (isVeryShort) {
    [-0.082, -0.042, 0, 0.042, 0.082].forEach((nx) => {
      backGroup.add(
        createHairLock(
          [
            headToBack(nx * 0.9, HEAD_CENTER_Y + (hasCoveringHat ? 0.022 : 0.065), -0.086),
            headToBack(nx * 1.02, HEAD_CENTER_Y - 0.022, -0.124),
            headToBack(nx * 0.92, HEAD_CENTER_Y - 0.095, -0.102),
          ],
          0.036,
          0.032,
          0.006,
          hairMat,
          0,
          0.32,
        ),
      );
    });
  } else if (isBob || isShortNeck) {
    const dropHeadY = isBob ? HEAD_CENTER_Y - 0.165 : HEAD_CENTER_Y - 0.2;
    [-0.096, -0.06, -0.024, 0.012, 0.048, 0.086].forEach((cx, idx) => {
      backGroup.add(
        createHairLock(
          [
            headToBack(cx * 0.88, HEAD_CENTER_Y + (hasCoveringHat ? 0.025 : 0.068), -0.084),
            headToBack(cx * 1.08, HEAD_CENTER_Y - 0.035, -0.132 - (idx % 2) * 0.008),
            headToBack(cx * 0.98, dropHeadY, -0.118),
          ],
          0.038,
          0.036,
          0.007,
          hairMat,
          isWavy ? 0.009 : 0,
          0.33,
        ),
      );
    });
  } else if (isHighPony || isLowPony || isSidePony) {
    const rootHead = isHighPony
      ? new THREE.Vector3(0, HEAD_CENTER_Y + (hasCoveringHat ? 0.008 : 0.072), -0.118)
      : isSidePony
        ? new THREE.Vector3(0.098, HEAD_CENTER_Y + (hasCoveringHat ? -0.008 : 0.022), -0.082)
        : new THREE.Vector3(0, HEAD_CENTER_Y - 0.036, -0.118);

    const sweepSrcs = isSidePony
      ? [
          new THREE.Vector3(-0.07, HEAD_CENTER_Y + 0.055, -0.075),
          new THREE.Vector3(0, HEAD_CENTER_Y + 0.075, -0.08),
          new THREE.Vector3(0.08, HEAD_CENTER_Y + 0.055, -0.02),
        ]
      : [
          new THREE.Vector3(-0.075, HEAD_CENTER_Y + 0.035, -0.065),
          new THREE.Vector3(0, HEAD_CENTER_Y + 0.095, -0.02),
          new THREE.Vector3(0.075, HEAD_CENTER_Y + 0.035, -0.065),
        ];

    addMultiLockTail(headHolder, backGroup, rootHead, sweepSrcs, {
      length: isHighPony ? 0.44 : 0.36,
      spreadOutX: isSidePony ? 0.07 : 0,
      flareZ: isHighPony ? -0.098 : -0.078,
      tieTilt: [isHighPony ? 0.36 : 0.18, isSidePony ? 0.65 : 0, 0],
      hairMat,
      tieMat: accentMat,
      lockCount: 12,
      baseWidth: 0.036,
      wavy: true,
    });
  } else if (isHighTwin || isLowTwin) {
    const oy = isHighTwin ? HEAD_CENTER_Y + (hasCoveringHat ? 0.006 : 0.054) : HEAD_CENTER_Y - 0.038;
    const ox = isHighTwin ? 0.104 : 0.096;
    const oz = isHighTwin ? -0.058 : -0.068;
    const drop = isHighTwin ? 0.46 : 0.35;

    [-1, 1].forEach((side) => {
      const rootHead = new THREE.Vector3(side * ox, oy, oz);
      const sweeps = [
        new THREE.Vector3(side * 0.025, HEAD_CENTER_Y + 0.088, -0.02),
        new THREE.Vector3(side * 0.095, HEAD_CENTER_Y + 0.035, 0.02),
        new THREE.Vector3(side * 0.055, HEAD_CENTER_Y - 0.015, -0.098),
      ];
      addMultiLockTail(headHolder, backGroup, rootHead, sweeps, {
        length: drop,
        spreadOutX: side * 0.068,
        flareZ: -0.048,
        tieTilt: [0, side * 0.65, side * -0.2],
        hairMat,
        tieMat: accentMat,
        lockCount: 10,
        baseWidth: 0.034,
        wavy: isHighTwin,
      });
    });
  } else if (id === 'side_single_braid') {
    addBraidChain(
      headHolder,
      [-0.094, HEAD_CENTER_Y - 0.026, -0.008],
      11,
      -0.02,
      0.165,
      hairMat,
      accentMat,
      [-0.086, HEAD_CENTER_Y + 0.042, -0.045],
    );
  } else if (id === 'twin_short_chest_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(
        headHolder,
        [side * 0.094, HEAD_CENTER_Y - 0.026, -0.008],
        8,
        side * 0.018,
        0.165,
        hairMat,
        accentMat,
        [side * 0.085, HEAD_CENTER_Y + 0.042, -0.042],
      );
    });
  } else if (id === 'twin_long_waist_braids') {
    [-1, 1].forEach((side) => {
      addBraidChain(
        headHolder,
        [side * 0.098, HEAD_CENTER_Y - 0.026, -0.01],
        14,
        side * 0.024,
        0.172,
        hairMat,
        accentMat,
        [side * 0.086, HEAD_CENTER_Y + 0.045, -0.045],
      );
    });
  } else if (id === 'single_french_braid') {
    // Anchored flush along skull occiput from crown down nape!
    const fOrigin = headToBack(0, HEAD_CENTER_Y + (hasCoveringHat ? 0.005 : 0.042), -0.118);
    const fCrown = headToBack(0, HEAD_CENTER_Y + (hasCoveringHat ? 0.02 : 0.098), -0.072);
    addBraidChain(
      backGroup,
      [fOrigin.x, fOrigin.y, fOrigin.z],
      13,
      0,
      -0.026,
      hairMat,
      accentMat,
      [fCrown.x, fCrown.y, fCrown.z],
    );
  } else if (id === 'twin_french_braids') {
    [-1, 1].forEach((side) => {
      const fOrigin = headToBack(side * 0.068, HEAD_CENTER_Y + (hasCoveringHat ? 0.002 : 0.036), -0.104);
      const fCrown = headToBack(side * 0.056, HEAD_CENTER_Y + (hasCoveringHat ? 0.02 : 0.094), -0.056);
      addBraidChain(
        backGroup,
        [fOrigin.x, fOrigin.y, fOrigin.z],
        13,
        side * 0.014,
        -0.022,
        hairMat,
        accentMat,
        [fCrown.x, fCrown.y, fCrown.z],
      );
    });
  } else if (isHighBun) {
    if (hasCoveringHat) {
      if (id === 'high_top_bun') {
        addSculptedRopeBun(
          backGroup,
          headToBack(0, HEAD_CENTER_Y - 0.03, -0.118),
          0.048,
          hairMat,
          accentMat,
          Math.PI * 0.45,
        );
      }
    } else {
      addSculptedRopeBun(
        headHolder,
        new THREE.Vector3(0, HEAD_CENTER_Y + 0.128, -0.042),
        0.058,
        hairMat,
        accentMat,
        0.16,
      );
    }
    if (id === 'half_bun_down') {
      [-0.088, -0.052, -0.018, 0.018, 0.052, 0.088].forEach((cx, idx) => {
        const isOut = idx % 2 === 0;
        backGroup.add(
          createHairLock(
            [
              headToBack(cx * 0.88, HEAD_CENTER_Y + 0.03, -0.096),
              headToBack(cx * 1.1, HEAD_CENTER_Y - 0.08, -0.132 - (isOut ? 0.012 : 0)),
              headToBack(cx * 1.18, HEAD_CENTER_Y - 0.25, -0.136 - (isOut ? 0.018 : 0)),
              headToBack(cx * 1.12, HEAD_CENTER_Y - 0.4, -0.115),
            ],
            0.036,
            0.038,
            0.006,
            hairMat,
            0.006,
            0.34,
          ),
        );
      });
    }
  } else if (isLowBun) {
    addSculptedRopeBun(
      backGroup,
      headToBack(0, HEAD_CENTER_Y - 0.035, -0.118),
      0.052,
      hairMat,
      accentMat,
      Math.PI * 0.42,
    );
  } else {
    // Full Long Hair (straight / wavy / center-part / bangs / streaks / under-cap / scarf / bow)
    // Built from dense staggered 3D sculpted strand layers hugging occiput cleanly down to mid-back!
    const totalLen = id === 'under_cap_hair' ? 0.34 : 0.48;
    const outerOffsets = [-0.098, -0.068, -0.036, 0, 0.036, 0.068, 0.098];
    const innerOffsets = [-0.084, -0.054, -0.024, 0, 0.024, 0.054, 0.084];

    // Inner fill stratum bridging head cleanly behind neck & upper back
    innerOffsets.forEach((cx, i) => {
      const tipDrop = HEAD_CENTER_Y - totalLen * (0.94 - (i % 2) * 0.06);
      backGroup.add(
        createHairLock(
          [
            headToBack(cx * 0.85, HEAD_CENTER_Y + (hasCoveringHat ? 0.018 : 0.068), -0.082),
            headToBack(cx * 1.02, HEAD_CENTER_Y - 0.055, -0.116),
            headToBack(cx * 1.08, HEAD_CENTER_Y - totalLen * 0.56, -0.118),
            headToBack(cx * 1.05, tipDrop, -0.102),
          ],
          0.038,
          0.04,
          0.008,
          hairMat,
          isWavy ? 0.006 : 0.002,
          0.32,
        ),
      );
    });

    // Outer articulated anime lock stratum (distinct layered locks catching studio specular sheen!)
    outerOffsets.forEach((cx, i) => {
      const endDrop = HEAD_CENTER_Y - totalLen * (1.0 - Math.abs(i - 3) * 0.045);
      const depthBump = i % 2 === 0 ? -0.014 : -0.004;
      backGroup.add(
        createHairLock(
          [
            headToBack(cx * 0.84, HEAD_CENTER_Y + (hasCoveringHat ? 0.022 : 0.084), -0.072),
            headToBack(cx * 1.06, HEAD_CENTER_Y - 0.042, -0.128 + depthBump),
            headToBack(cx * 1.15, HEAD_CENTER_Y - totalLen * 0.54, -0.138 + depthBump),
            headToBack(cx * 1.18 + Math.sin(i * 1.4) * 0.01, endDrop, -0.12 + depthBump),
          ],
          0.034,
          0.037,
          0.0045,
          hairMat,
          isWavy ? 0.011 : 0.0025,
          0.36,
        ),
      );
    });

    // Shoulder-draping forward side back-locks framing chest & shoulders cleanly
    [-1, 1].forEach((side) => {
      headHolder.add(
        createHairLock(
          [
            new THREE.Vector3(side * 0.088, HEAD_CENTER_Y + (hasCoveringHat ? 0.015 : 0.055), -0.036),
            new THREE.Vector3(side * 0.114, HEAD_CENTER_Y - 0.065, -0.048),
            new THREE.Vector3(side * 0.112, HEAD_CENTER_Y - 0.24, -0.025),
          ],
          0.028,
          0.026,
          0.004,
          hairMat,
          isWavy ? 0.008 : 0.002,
          0.34,
        ),
      );
    });
  }

  // 6. Special hair ornaments
  if (id === 'scarf_wrapped_hair' && !hasCoveringHat) {
    const wrap = new THREE.TorusGeometry(0.122, 0.024, 10, 24);
    addGarmentMesh(headHolder, wrap, accentMat, [0, HEAD_CENTER_Y + 0.045, -0.01], [Math.PI / 2 - 0.18, 0, 0]);
    const stripe = new THREE.TorusGeometry(0.126, 0.009, 6, 24);
    addGarmentMesh(headHolder, stripe, thirdMat, [0, HEAD_CENTER_Y + 0.056, -0.012], [Math.PI / 2 - 0.18, 0, 0]);
  }
  if (id === 'big_bow_hair') {
    const bowY = hasCoveringHat ? HEAD_CENTER_Y - 0.022 : HEAD_CENTER_Y + 0.126;
    const bowZ = hasCoveringHat ? -0.116 : -0.048;
    const bowParent = headHolder;
    [-1, 1].forEach((side) => {
      const loop = new THREE.TorusGeometry(hasCoveringHat ? 0.036 : 0.046, 0.014, 10, 18);
      loop.scale(1.3, 0.85, 0.55);
      addGarmentMesh(bowParent, loop, accentMat, [side * (hasCoveringHat ? 0.04 : 0.05), bowY, bowZ], [0, side * 0.25, 0]);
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
