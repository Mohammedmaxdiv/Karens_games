import * as THREE from 'three';
import type { ResolvedCharacterConfig } from '../data/characterSystem';
import type { FabricKind, KarinWardrobeSelection, WardrobeColorOption } from '../data/karinWardrobeCatalog';
import { getWardrobeFitScale } from '../data/karinWardrobeCatalog';
import { createLoftedSkinnedGeometry, type LoftRing } from './animeMeshSculptor';
import { bindMeshToSkeleton, SKELETON_ANCHORS, type HumanoidSkeletonRig } from './skeletonBuilder';
import { addGarmentMesh, createWardrobeFabricMaterial, tagWardrobeMaterial } from './wardrobeTextures';

export type DesignerBottomId =
  | 'cyber_cargo_zip_pants'
  | 'neo_tech_tactical_joggers'
  | 'exo_carbon_street_pants'
  | 'chrome_circuit_wide_pants'
  | 'orbital_zip_denim'
  | 'aether_stripe_track_pants'
  | 'stealth_kevlar_utility_pants'
  | 'quantum_pleat_wide_pants'
  | 'prism_mecha_shorts';

export function isDesignerBottomId(id: string): id is DesignerBottomId {
  return (
    id === 'cyber_cargo_zip_pants' ||
    id === 'neo_tech_tactical_joggers' ||
    id === 'exo_carbon_street_pants' ||
    id === 'chrome_circuit_wide_pants' ||
    id === 'orbital_zip_denim' ||
    id === 'aether_stripe_track_pants' ||
    id === 'stealth_kevlar_utility_pants' ||
    id === 'quantum_pleat_wide_pants' ||
    id === 'prism_mecha_shorts'
  );
}

const bottomTexCache = new Map<string, THREE.CanvasTexture>();

function getOrDrawBottomTex(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  isColor = true,
): THREE.CanvasTexture {
  const existing = bottomTexCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  bottomTexCache.set(key, tex);
  return tex;
}

function getSkeletonRoot(rig: HumanoidSkeletonRig): THREE.Object3D {
  return rig.hips.parent ?? rig.hips;
}

function getHexLuminance(hex: string): number {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

function shiftHex(hex: string, scale: number, mixTarget?: string, mixAmt = 0): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(scale);
  if (mixTarget && mixAmt > 0) c.lerp(new THREE.Color(mixTarget), mixAmt);
  return `#${c.getHexString()}`;
}

// ==================== CONFORMAL LEG & PELVIS 3D HARDWARE HELPERS ====================

interface LegTubeEval {
  radiusX: number;
  radiusZ: number;
}

/**
 * Generates a curved conformal cloth or armor shell hugging the cylindrical/elliptical leg bone cleanly
 * without sharp square box edges or mesh clipping.
 */
function createConformalLegPatch(
  evalR: (localY: number) => LegTubeEval,
  opts: {
    centerTheta: number;
    yTop: number;
    yBot: number;
    angSpanTop: number;
    angSpanBot: number;
    thickness: number;
    radialClearance?: number;
    slantY?: number;
    cols?: number;
    rows?: number;
    ribCount?: number;
    ribAmp?: number;
  },
): THREE.BufferGeometry {
  const cols = opts.cols ?? 9;
  const rows = opts.rows ?? 8;
  const clear = opts.radialClearance ?? 0.004;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const halfAng = THREE.MathUtils.lerp(opts.angSpanBot, opts.angSpanTop, v) * 0.5;
    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const sx = u * 2 - 1;
      const theta = opts.centerTheta + sx * halfAng;
      const y = THREE.MathUtils.lerp(opts.yBot, opts.yTop, v) + sx * (opts.slantY ?? 0) * v;
      const { radiusX, radiusZ } = evalR(y);

      const edgeU = Math.max(0, 1 - Math.pow(Math.abs(sx), 3.2));
      const edgeV = Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 3.2));
      const rib =
        opts.ribCount && opts.ribCount > 0
          ? Math.abs(Math.sin(v * Math.PI * opts.ribCount)) * (opts.ribAmp ?? 0.004)
          : 0;
      const puff = edgeU * edgeV * opts.thickness + clear + rib * edgeU;

      positions.push(Math.sin(theta) * (radiusX + puff), y, Math.cos(theta) * (radiusZ + puff));
      uvs.push(u, v);
    }
  }

  const stride = cols + 1;
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createZipperPullerMesh(metalMat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const housingShape = new THREE.Shape();
  housingShape.moveTo(-0.0055 * scale, 0.008 * scale);
  housingShape.lineTo(0.0055 * scale, 0.008 * scale);
  housingShape.lineTo(0.0045 * scale, -0.007 * scale);
  housingShape.lineTo(-0.0045 * scale, -0.007 * scale);
  housingShape.closePath();
  const housing = new THREE.ExtrudeGeometry(housingShape, {
    depth: 0.005 * scale,
    bevelEnabled: true,
    bevelThickness: 0.0014 * scale,
    bevelSize: 0.0012 * scale,
    bevelSegments: 2,
  });
  addGarmentMesh(g, housing, metalMat);

  const tabShape = new THREE.Shape();
  tabShape.moveTo(-0.0032 * scale, 0);
  tabShape.lineTo(0.0032 * scale, 0);
  tabShape.lineTo(0.004 * scale, -0.019 * scale);
  tabShape.quadraticCurveTo(0, -0.023 * scale, -0.004 * scale, -0.019 * scale);
  tabShape.closePath();
  const tab = new THREE.ExtrudeGeometry(tabShape, {
    depth: 0.002 * scale,
    bevelEnabled: true,
    bevelThickness: 0.0007 * scale,
    bevelSize: 0.0007 * scale,
    bevelSegments: 2,
  });
  addGarmentMesh(g, tab, metalMat, [0, -0.005 * scale, 0.0055 * scale], [0.22, 0, 0]);
  return g;
}

function createBuckleClaspMesh(metalMat: THREE.Material, accentMat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const frameShape = new THREE.Shape();
  const w = 0.019 * scale;
  const h = 0.013 * scale;
  frameShape.moveTo(-w, -h);
  frameShape.lineTo(w, -h);
  frameShape.lineTo(w, h);
  frameShape.lineTo(-w, h);
  frameShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-w * 0.62, -h * 0.56);
  hole.lineTo(w * 0.62, -h * 0.56);
  hole.lineTo(w * 0.62, h * 0.56);
  hole.lineTo(-w * 0.62, h * 0.56);
  hole.closePath();
  frameShape.holes.push(hole);

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.005 * scale,
    bevelEnabled: true,
    bevelThickness: 0.0014 * scale,
    bevelSize: 0.0012 * scale,
    bevelSegments: 2,
  });
  addGarmentMesh(g, frameGeo, metalMat);

  const barGeo = new THREE.CylinderGeometry(0.0024 * scale, 0.0024 * scale, h * 1.9, 8);
  addGarmentMesh(g, barGeo, accentMat, [0, 0, 0.003 * scale]);
  return g;
}

function createStudRivetGeo(r = 0.0046): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r * 0.95, 0.001),
    new THREE.Vector2(r, 0.003),
    new THREE.Vector2(r * 0.5, 0.0042),
    new THREE.Vector2(0, 0.004),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a curved 3D zipper track with metallic teeth tape and pull tab onto a leg bone.
 */
function addLegZipper(
  parent: THREE.Object3D,
  evalR: (y: number) => LegTubeEval,
  zipMat: THREE.Material,
  metalMat: THREE.Material,
  opts: {
    theta: number;
    yTop: number;
    yBot: number;
    slantTheta?: number;
    pullT?: number;
    scale?: number;
  },
): void {
  const pts: THREE.Vector3[] = [];
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = THREE.MathUtils.lerp(opts.yBot, opts.yTop, t);
    const th = opts.theta + (t - 0.5) * (opts.slantTheta ?? 0);
    const { radiusX, radiusZ } = evalR(y);
    pts.push(new THREE.Vector3(Math.sin(th) * (radiusX + 0.0042), y, Math.cos(th) * (radiusZ + 0.0042)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const trackGeo = new THREE.TubeGeometry(curve, 14, 0.0038 * (opts.scale ?? 1), 6, false);
  addGarmentMesh(parent, trackGeo, zipMat);

  const pt = THREE.MathUtils.clamp(opts.pullT ?? 0.85, 0.1, 0.92);
  const p = curve.getPointAt(pt);
  const pullY = THREE.MathUtils.lerp(opts.yBot, opts.yTop, pt);
  const pullTh = opts.theta + (pt - 0.5) * (opts.slantTheta ?? 0);
  const puller = createZipperPullerMesh(metalMat, opts.scale ?? 0.9);
  puller.position.copy(p);
  puller.rotation.set(0, pullTh, 0);
  puller.userData.pullY = pullY;
  parent.add(puller);
}

/**
 * Adds a curved conformal 3D cargo bellow pocket + angled beveled flap + metallic snap stud.
 */
function addConformalCargoPocket(
  parent: THREE.Object3D,
  evalR: (y: number) => LegTubeEval,
  pocketMat: THREE.Material,
  flapMat: THREE.Material,
  metalMat: THREE.Material,
  studGeo: THREE.BufferGeometry,
  opts: {
    centerTheta: number;
    yTop: number;
    yBot: number;
    angSpan?: number;
    thickness?: number;
    slant?: number;
    clearance?: number;
  },
): void {
  const span = opts.angSpan ?? 0.62;
  const thick = opts.thickness ?? 0.015;
  const clear = opts.clearance ?? 0.0025;
  const bag = createConformalLegPatch(evalR, {
    centerTheta: opts.centerTheta,
    yTop: opts.yTop,
    yBot: opts.yBot,
    angSpanTop: span,
    angSpanBot: span * 0.96,
    thickness: thick,
    radialClearance: clear,
    slantY: opts.slant ?? 0,
    cols: 8,
    rows: 7,
  });
  const flapTop = opts.yTop + 0.006;
  const flapBot = opts.yTop - (opts.yTop - opts.yBot) * 0.28;
  const flap = createConformalLegPatch(evalR, {
    centerTheta: opts.centerTheta,
    yTop: flapTop,
    yBot: flapBot,
    angSpanTop: span * 1.05,
    angSpanBot: span * 1.01,
    thickness: thick * 1.28,
    radialClearance: clear + 0.0045,
    slantY: opts.slant ?? 0,
    cols: 8,
    rows: 4,
  });
  addGarmentMesh(parent, bag, pocketMat);
  addGarmentMesh(parent, flap, flapMat);

  // Dual chrome snap studs along pocket flap
  const studY = THREE.MathUtils.lerp(flapBot, flapTop, 0.36);
  const { radiusX, radiusZ } = evalR(studY);
  [-0.22, 0.22].forEach((offsetFrac) => {
    const sTh = opts.centerTheta + span * offsetFrac;
    const rOff = thick * 1.15 + clear + 0.0045;
    addGarmentMesh(
      parent,
      studGeo,
      metalMat,
      [Math.sin(sTh) * (radiusX + rOff), studY + offsetFrac * (opts.slant ?? 0) * 0.5, Math.cos(sTh) * (radiusZ + rOff)],
      [0, sTh, 0],
    );
  });
}

/**
 * Adds a wrap-around tactical leg harness strap + brushed metal buckle at ankle/calf/thigh.
 */
function addConformalLegStrap(
  parent: THREE.Object3D,
  evalR: (y: number) => LegTubeEval,
  strapMat: THREE.Material,
  metalMat: THREE.Material,
  accentMat: THREE.Material,
  y: number,
  height = 0.024,
  buckleTheta = 0,
  clearance = 0.0045,
): void {
  const strap = createConformalLegPatch(evalR, {
    centerTheta: buckleTheta,
    yTop: y + height * 0.5,
    yBot: y - height * 0.5,
    angSpanTop: Math.PI * 1.94,
    angSpanBot: Math.PI * 1.94,
    thickness: 0.0045,
    radialClearance: clearance,
    cols: 20,
    rows: 2,
  });
  addGarmentMesh(parent, strap, strapMat);

  const { radiusX, radiusZ } = evalR(y);
  const b = createBuckleClaspMesh(metalMat, accentMat, 0.92);
  b.position.set(
    Math.sin(buckleTheta) * (radiusX + clearance + 0.0055),
    y,
    Math.cos(buckleTheta) * (radiusZ + clearance + 0.0055),
  );
  b.rotation.set(0, buckleTheta, 0);
  parent.add(b);
}

// ==================== HIGH-RES PROCEDURAL FUTURISTIC FABRIC PAINTERS ====================

function drawClothShadingAndWeave(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  opts?: { denim?: boolean; hexWeave?: boolean; carbon?: boolean; satin?: boolean },
): void {
  const isLight = getHexLuminance(baseHex) > 0.45;
  const surface = isLight ? shiftHex(baseHex, 0.93, '#dbe4f0', 0.1) : baseHex;
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, w, h);

  // Cylindrical depth contour along trouser legs + top pocket AO
  const horizGrad = ctx.createLinearGradient(0, 0, w, 0);
  horizGrad.addColorStop(0, isLight ? 'rgba(30,41,59,0.22)' : 'rgba(0,0,0,0.42)');
  horizGrad.addColorStop(0.25, 'rgba(0,0,0,0.06)');
  horizGrad.addColorStop(0.5, isLight ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)');
  horizGrad.addColorStop(0.75, 'rgba(0,0,0,0.06)');
  horizGrad.addColorStop(1, isLight ? 'rgba(30,41,59,0.22)' : 'rgba(0,0,0,0.42)');
  ctx.fillStyle = horizGrad;
  ctx.fillRect(0, 0, w, h);

  if (opts?.denim) {
    ctx.strokeStyle = isLight ? 'rgba(30,41,59,0.08)' : 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 7) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h * 0.45, h);
      ctx.stroke();
    }
    // Natural knee fade whisker highlight
    const kFade = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, w * 0.28);
    kFade.addColorStop(0, 'rgba(255,255,255,0.16)');
    kFade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = kFade;
    ctx.fillRect(0, h * 0.25, w, h * 0.45);
  } else if (opts?.carbon || opts?.hexWeave) {
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.09)' : 'rgba(255,255,255,0.055)';
    ctx.lineWidth = 1.4;
    const step = opts.carbon ? 12 : 18;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const ox = ((y / step) % 2) * (step * 0.5);
        ctx.strokeRect(x + ox, y, step * 0.52, step * 0.52);
      }
    }
  } else {
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.025)' : 'rgba(255,255,255,0.022)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.018)' : 'rgba(0,0,0,0.05)';
    for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
  }

  // Sculpted diagonal knee & ankle stacking tension folds
  ctx.save();
  ctx.lineCap = 'round';
  const creases: [number, number, number, number, number, number][] = [
    [0.14, 0.43, 0.5, 0.49, 0.86, 0.42],
    [0.16, 0.51, 0.5, 0.56, 0.84, 0.5],
    [0.18, 0.84, 0.5, 0.89, 0.82, 0.83],
    [0.14, 0.91, 0.5, 0.95, 0.86, 0.9],
  ];
  for (const [x1, y1, cx, cy, x2, y2] of creases) {
    ctx.strokeStyle = isLight ? 'rgba(51,65,85,0.16)' : 'rgba(0,0,0,0.34)';
    ctx.lineWidth = w * 0.016;
    ctx.beginPath();
    ctx.moveTo(w * x1, h * y1);
    ctx.quadraticCurveTo(w * cx, h * cy, w * x2, h * y2);
    ctx.stroke();

    ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.07)';
    ctx.lineWidth = w * 0.008;
    ctx.beginPath();
    ctx.moveTo(w * x1, h * y1 - 5);
    ctx.quadraticCurveTo(w * cx, h * cy - 6, w * x2, h * y2 - 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTopStitchingLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 2.4,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws clean futuristic circuit traces + geometric nodes (STRICTLY NO crosses/religious shapes).
 */
function drawCircuitArtwork(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  w: number,
  h: number,
  accentHex: string,
  silverHex: string,
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const traces: [number, number][][] = [
    [[0.15, 0.06], [0.15, 0.3], [0.42, 0.45], [0.42, 0.85]],
    [[0.85, 0.08], [0.85, 0.36], [0.58, 0.52], [0.58, 0.92]],
    [[0.32, 0.14], [0.32, 0.32], [0.68, 0.32], [0.68, 0.68]],
    [[0.2, 0.56], [0.36, 0.68], [0.36, 0.9]],
  ];

  traces.forEach((pts, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? accentHex : silverHex;
    ctx.lineWidth = idx === 0 ? 4.2 : 3.0;
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      const x = x0 + px * w;
      const y = y0 + py * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    const end = pts[pts.length - 1];
    ctx.fillStyle = idx % 2 === 0 ? accentHex : silverHex;
    ctx.beginPath();
    ctx.arc(x0 + end[0] * w, y0 + end[1] * h, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Clean hexagon tech badge (NO crosses)
  const hx = x0 + w * 0.5;
  const hy = y0 + h * 0.46;
  const hr = w * 0.16;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const px = hx + Math.cos(a) * hr;
    const py = hy + Math.sin(a) * hr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(15,23,42,0.55)';
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.fillStyle = silverHex;
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('K9', hx, hy + 6);
  ctx.restore();
}

function drawChevronSpeedPrint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  yStart: number,
  yEnd: number,
  width: number,
  accentHex: string,
  silverHex: string,
): void {
  ctx.save();
  const count = 9;
  const step = (yEnd - yStart) / count;
  for (let i = 0; i < count; i++) {
    const y = yStart + i * step;
    const half = width * 0.5;
    ctx.fillStyle = i % 2 === 0 ? accentHex : silverHex;
    ctx.beginPath();
    ctx.moveTo(cx - half, y);
    ctx.lineTo(cx, y + step * 0.45);
    ctx.lineTo(cx + half, y);
    ctx.lineTo(cx + half, y + step * 0.25);
    ctx.lineTo(cx, y + step * 0.7);
    ctx.lineTo(cx - half, y + step * 0.25);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLegGraphicCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  id: DesignerBottomId,
  opt: WardrobeColorOption,
  side: 'left' | 'right' | 'pelvis',
): void {
  const base = opt.primary;
  const sec = opt.secondary ?? '#38bdf8';
  const acc = opt.accent ?? '#e2e8f0';
  const isLight = getHexLuminance(base) > 0.45;
  const stitchCol = isLight ? 'rgba(30,41,59,0.48)' : sec;
  const outerU = side === 'left' ? 0.75 : 0.25;
  const outerX = w * outerU;

  drawClothShadingAndWeave(ctx, w, h, base, {
    denim: id === 'orbital_zip_denim',
    carbon: id === 'exo_carbon_street_pants',
    hexWeave: id === 'stealth_kevlar_utility_pants',
    satin: id === 'aether_stripe_track_pants' || id === 'quantum_pleat_wide_pants',
  });

  if (side === 'pelvis') {
    // Waistband tonal stitch + subtle tailored fly J-stitch (no harsh neon crotch line!)
    const pelvisStitch = isLight ? 'rgba(30,41,59,0.28)' : 'rgba(226,232,240,0.22)';
    ctx.fillStyle = shiftHex(base, isLight ? 0.92 : 0.78);
    ctx.fillRect(0, 0, w, h * 0.24);
    drawTopStitchingLine(ctx, 0, h * 0.24, w, h * 0.24, pelvisStitch, 2.5);
    drawTopStitchingLine(ctx, 0, h * 0.05, w, h * 0.05, pelvisStitch, 2);
    ctx.strokeStyle = pelvisStitch;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.25);
    ctx.lineTo(w * 0.5, h * 0.64);
    ctx.quadraticCurveTo(w * 0.465, h * 0.74, w * 0.43, h * 0.74);
    ctx.stroke();
    return;
  }

  // Outer vertical twin seam stitch
  drawTopStitchingLine(ctx, outerX - 7, 0, outerX - 7, h, stitchCol, 2);
  drawTopStitchingLine(ctx, outerX + 7, 0, outerX + 7, h, stitchCol, 2);

  if (id === 'cyber_cargo_zip_pants') {
    // Futuristic segmented knee armor block + angled racing chevrons + stencil serial
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(w * 0.28, h * 0.38, w * 0.44, h * 0.2);
    ctx.strokeStyle = sec;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(w * 0.28, h * 0.38, w * 0.44, h * 0.2);
    drawChevronSpeedPrint(ctx, w * 0.5, h * 0.41, h * 0.55, w * 0.22, sec, acc);
    ctx.fillStyle = acc;
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KRN-09 // SEC', outerX, h * 0.22);
    // Neon rim border above cuff
    ctx.fillStyle = sec;
    ctx.fillRect(0, h * 0.89, w, 5);
  } else if (id === 'neo_tech_tactical_joggers') {
    // Diagonal storm-seam stripes + knee panel lines
    ctx.strokeStyle = sec;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.16);
    ctx.lineTo(w * 0.78, h * 0.34);
    ctx.moveTo(w * 0.22, h * 0.64);
    ctx.lineTo(w * 0.78, h * 0.78);
    ctx.stroke();
    ctx.fillStyle = acc;
    ctx.font = 'bold 19px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NEO-TACTIC // 88', w * 0.5, h * 0.72);
    // Ribbed cuff texture at bottom
    ctx.fillStyle = shiftHex(base, 0.75);
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    for (let x = 0; x < w; x += 12) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x, h * 0.88, 4, h * 0.12);
    }
  } else if (id === 'exo_carbon_street_pants') {
    // Contrasting carbon knee pad frame + cyber circuit lines
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.16)' : 'rgba(6,8,12,0.65)';
    ctx.fillRect(w * 0.25, h * 0.38, w * 0.5, h * 0.22);
    drawCircuitArtwork(ctx, outerX - w * 0.14, h * 0.1, w * 0.28, h * 0.42, sec, acc);
    ctx.fillStyle = sec;
    ctx.fillRect(outerX - 5, h * 0.04, 10, h * 0.9);
  } else if (id === 'chrome_circuit_wide_pants') {
    // Full futuristic holographic circuit trace running front-to-outer leg
    drawCircuitArtwork(ctx, w * 0.34, h * 0.22, w * 0.36, h * 0.55, sec, acc);
    ctx.fillStyle = acc;
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SYNTH // 2099', w * 0.5, h * 0.84);
    ctx.strokeStyle = sec;
    ctx.lineWidth = 3;
    ctx.strokeRect(w * 0.34, h * 0.8, w * 0.32, h * 0.055);
  } else if (id === 'orbital_zip_denim') {
    // Washed whiskered denim + double stitched orange/amber seam accents + futuristic hex crest
    drawTopStitchingLine(ctx, w * 0.32, 0, w * 0.32, h, sec, 3);
    drawTopStitchingLine(ctx, w * 0.68, 0, w * 0.68, h, sec, 3);
    ctx.strokeStyle = sec;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.32);
    ctx.lineTo(w * 0.72, h * 0.36);
    ctx.moveTo(w * 0.28, h * 0.44);
    ctx.lineTo(w * 0.72, h * 0.48);
    ctx.stroke();
    ctx.fillStyle = acc;
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ORBITAL-DNM', outerX, h * 0.68);
  } else if (id === 'aether_stripe_track_pants') {
    // Dual futuristic racing stripe band down outer seam + chevron speed print
    ctx.fillStyle = sec;
    ctx.fillRect(outerX - 24, 0, 14, h);
    ctx.fillStyle = acc;
    ctx.fillRect(outerX - 3, 0, 18, h);
    drawChevronSpeedPrint(ctx, outerX, h * 0.14, h * 0.52, 42, sec, acc);
    ctx.fillStyle = sec;
    ctx.font = 'bold 19px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('AETHER // S1', w * 0.5, h * 0.26);
  } else if (id === 'stealth_kevlar_utility_pants') {
    // Reinforced darker ballistic patches on knee/shin + yellow hazard angle bars (NO crosses)
    ctx.fillStyle = shiftHex(base, 0.72);
    ctx.fillRect(w * 0.24, h * 0.36, w * 0.52, h * 0.24);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? sec : acc;
      ctx.fillRect(w * 0.28 + i * 36, h * 0.66, 22, 7);
    }
    ctx.fillStyle = sec;
    ctx.font = 'bold 19px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('UNIT-K8', outerX, h * 0.3);
  } else if (id === 'quantum_pleat_wide_pants') {
    // Sleek tailored center crease highlight + lower leg metallic wave circuit artwork
    const crease = ctx.createLinearGradient(w * 0.46, 0, w * 0.54, 0);
    crease.addColorStop(0, 'rgba(0,0,0,0)');
    crease.addColorStop(0.5, 'rgba(255,255,255,0.2)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(w * 0.46, 0, w * 0.08, h * 0.92);

    ctx.strokeStyle = sec;
    ctx.lineWidth = 3.5;
    for (let a = 0; a < 3; a++) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.8, 38 + a * 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.fillStyle = acc;
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('QUANTUM', w * 0.5, h * 0.86);
  } else {
    // prism_mecha_shorts — sharp diagonal futuristic graphic blocks + MECHA stencil
    ctx.fillStyle = shiftHex(base, isLight ? 0.86 : 1.3);
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.45);
    ctx.lineTo(w * 0.78, h * 0.22);
    ctx.lineTo(w * 0.78, h * 0.65);
    ctx.lineTo(w * 0.22, h * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = sec;
    ctx.fillRect(outerX - 10, h * 0.08, 20, h * 0.82);
    ctx.fillStyle = acc;
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MECHA // 04', w * 0.5, h * 0.72);
  }
}

function getBottomBumpMap(fabric: FabricKind): THREE.CanvasTexture {
  return getOrDrawBottomTex(
    `des_bot_bump_v1_${fabric}`,
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      const grain = fabric === 'denim' ? 28 : fabric === 'leather' ? 22 : 16;
      for (let y = 0; y < h; y += 3) {
        for (let x = 0; x < w; x += 3) {
          const val = Math.round(
            128 +
              Math.sin(x * 0.14 + y * 0.09) * grain +
              Math.cos(x * 0.27 - y * 0.19) * (grain * 0.5),
          );
          ctx.fillStyle = `rgb(${val},${val},${val})`;
          ctx.fillRect(x, y, 3, 3);
        }
      }
    },
    false,
  );
}

function createBottomPrintMaterial(
  id: DesignerBottomId,
  opt: WardrobeColorOption,
  fabric: FabricKind,
  side: 'left' | 'right' | 'pelvis',
): THREE.MeshPhysicalMaterial {
  const texKey = `des_bot_v1_${id}_${opt.id}_${opt.primary}_${opt.secondary ?? ''}_${opt.accent ?? ''}_${side}`;
  const size = side === 'pelvis' ? 512 : 1024;
  const map = getOrDrawBottomTex(texKey, size, size, (ctx, w, h) =>
    drawLegGraphicCanvas(ctx, w, h, id, opt, side),
  );
  const bumpMap = getBottomBumpMap(fabric);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map,
    bumpMap,
    bumpScale: fabric === 'denim' ? 0.032 : fabric === 'leather' ? 0.028 : 0.022,
    roughness: fabric === 'leather' ? 0.42 : fabric === 'silk' ? 0.58 : fabric === 'denim' ? 0.86 : 0.78,
    metalness: fabric === 'leather' ? 0.08 : 0.02,
    sheen: fabric === 'silk' ? 0.3 : 0.09,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(opt.secondary ?? opt.primary).multiplyScalar(0.35),
    side: THREE.DoubleSide,
  });

  mat.userData.rebuildDesignerMaterial = (
    std: THREE.MeshStandardMaterial & { sheenColor?: THREE.Color },
    nextOpt: WardrobeColorOption,
  ) => {
    const nextKey = `des_bot_v1_${id}_${nextOpt.id}_${nextOpt.primary}_${nextOpt.secondary ?? ''}_${nextOpt.accent ?? ''}_${side}`;
    std.color.set('#ffffff');
    std.map = getOrDrawBottomTex(nextKey, size, size, (ctx, w, h) =>
      drawLegGraphicCanvas(ctx, w, h, id, nextOpt, side),
    );
    if (std.sheenColor) {
      std.sheenColor.set(nextOpt.secondary ?? nextOpt.primary).multiplyScalar(0.35);
    }
  };

  tagWardrobeMaterial(mat, 'bottom', 'primary', fabric);
  return mat;
}

// ==================== MAIN PUBLIC BUILDER ====================

export function buildDesignerBottomGarment(
  id: DesignerBottomId,
  rig: HumanoidSkeletonRig,
  config: ResolvedCharacterConfig,
  colOpt: WardrobeColorOption,
  fabric: FabricKind,
  wardrobe: KarinWardrobeSelection,
): void {
  const bIdx = rig.boneIndex;
  const root = getSkeletonRoot(rig);
  const hwSafe = Math.max(config.hipWidth, 0.98);
  const bf = getWardrobeFitScale(wardrobe, 'bottoms');

  const hipWorldY = SKELETON_ANCHORS.hipRestY;
  const hipJointWorldY = hipWorldY + SKELETON_ANCHORS.hipJointDropY;
  const kneeWorldY = hipJointWorldY + SKELETON_ANCHORS.upperLegLenY;
  const ankleWorldY = kneeWorldY + SKELETON_ANCHORS.lowerLegLenY;

  const isWide = id === 'chrome_circuit_wide_pants' || id === 'quantum_pleat_wide_pants';
  const isJoggers = id === 'neo_tech_tactical_joggers';
  const isShorts = id === 'prism_mecha_shorts';

  const thighOversize = (isWide ? 1.44 : isShorts ? 1.38 : 1.36) * bf;
  const calfOversize = (isWide ? 1.56 : isJoggers ? 1.26 : 1.34) * bf;
  const foldAmp = isWide ? 0.013 : 0.009;

  const rThighTop = Math.max(0.075 * thighOversize * hwSafe, 0.088);
  const rThighBot = Math.max(0.071 * thighOversize * hwSafe, 0.083);
  const legOuterAnchorX = Math.max(rig.hipJointX, 0.084 * hwSafe * 0.96);

  const rMidCalf = isJoggers
    ? Math.max(0.092 * bf, 0.085)
    : Math.max(rThighBot * 1.0, 0.068 * calfOversize, 0.08);
  const rAnkle = isJoggers ? Math.max(0.062 * bf, 0.064) : Math.max(0.066 * calfOversize, 0.072);

  // Materials
  const pelvisMat = createBottomPrintMaterial(id, colOpt, fabric, 'pelvis');
  const leftLegMat = createBottomPrintMaterial(id, colOpt, fabric, 'left');
  const rightLegMat = createBottomPrintMaterial(id, colOpt, fabric, 'right');

  const panelMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(
      { id: 'panel', labelAr: '', primary: shiftHex(colOpt.primary, 0.72) },
      fabric,
    ),
    'bottom',
    'primary',
    fabric,
  );
  const accentTrimMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(
      { id: 'acc_trim', labelAr: '', primary: colOpt.secondary ?? '#38bdf8' },
      'cotton',
    ),
    'bottom',
    'secondary',
    'cotton',
  );
  const strapWebbingTex = getOrDrawBottomTex(
    'des_strap_webbing_v1',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#141925';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.065)';
      for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 2, h);
    },
  );
  // Keep tactical webbing matte dark obsidian so brushed chrome buckles & color piping pop cleanly
  const strapMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: strapWebbingTex,
    roughness: 0.84,
    metalness: 0.04,
    sheen: 0.06,
    side: THREE.DoubleSide,
  });
  const chromeMat = createWardrobeFabricMaterial(
    { id: 'chrome_hw', labelAr: '', primary: '#e2e8f0' },
    'metal',
  );
  (chromeMat as THREE.MeshPhysicalMaterial).metalness = 0.94;
  (chromeMat as THREE.MeshPhysicalMaterial).roughness = 0.14;

  const zipTeethMat = getOrDrawBottomTex(
    `des_zip_tooth_${colOpt.secondary ?? '#38bdf8'}`,
    64,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#0c0f17';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e2e8f0';
      for (let y = 0; y < h; y += 7) {
        ctx.fillRect(w * 0.25, y, w * 0.24, 3);
        ctx.fillRect(w * 0.51, y + 3, w * 0.24, 3);
      }
    },
  );
  const zipMat = new THREE.MeshPhysicalMaterial({
    map: zipTeethMat,
    metalness: 0.8,
    roughness: 0.24,
  });

  // 1. Sculpted Pelvis & Reinforced Waistband
  const waistTopWorldY = hipWorldY + 0.125;
  const wRxBase = Math.max(0.136 * hwSafe * Math.min(thighOversize, 1.24) * 0.97 * bf, 0.154);
  const wRxHip = Math.max(wRxBase, THREE.MathUtils.lerp(wRxBase, legOuterAnchorX + rThighTop * 0.88, 0.62));
  const wRz = Math.max(0.108 * Math.min(thighOversize, 1.22) * 0.97 * bf, 0.122);

  const pelvisRings: LoftRing[] = [
    { x: 0, y: hipJointWorldY - 0.018, z: 0, rx: wRxHip * 0.74, rz: wRz * 0.72, weights: [[bIdx.Hips, 1]] },
    { x: 0, y: hipJointWorldY + 0.018, z: 0, rx: wRxHip * 0.94, rz: wRz * 0.91, weights: [[bIdx.Hips, 1]] },
    { x: 0, y: hipWorldY + 0.024, z: 0, rx: wRxHip * 0.99, rz: wRz * 0.97, weights: [[bIdx.Hips, 0.9], [bIdx.Spine, 0.1]] },
    { x: 0, y: hipWorldY + 0.064, z: 0, rx: THREE.MathUtils.lerp(wRxHip, wRxBase * 0.95, 0.56), rz: wRz * 0.98, weights: [[bIdx.Hips, 0.78], [bIdx.Spine, 0.22]] },
    { x: 0, y: THREE.MathUtils.lerp(hipWorldY + 0.065, waistTopWorldY, 0.6), z: 0, rx: wRxBase * 0.95, rz: wRz * 0.97, weights: [[bIdx.Hips, 0.68], [bIdx.Spine, 0.32]] },
    { x: 0, y: waistTopWorldY, z: 0, rx: wRxBase * 0.94, rz: wRz * 0.96, weights: [[bIdx.Hips, 0.6], [bIdx.Spine, 0.4]] },
  ];
  const pelvisGeo = createLoftedSkinnedGeometry(pelvisRings, {
    radialSegments: 30,
    hemThickness: 0,
    hemDepth: 0,
    thetaOffset: Math.PI,
  });
  root.add(bindMeshToSkeleton(pelvisGeo, pelvisMat, rig, true));

  // Tactical / Magnetic Waist Belt + Brushed Chrome Buckle + Clear Outside Hanging Belt Tail
  const waistLocalY = waistTopWorldY - hipWorldY - 0.016;
  const beltTorus = new THREE.TorusGeometry(wRxBase * 0.975, 0.014, 10, 28);
  beltTorus.scale(1.0, (wRz * 1.02) / wRxBase, 1.0);
  addGarmentMesh(rig.hips, beltTorus, strapMat, [0, waistLocalY, 0], [Math.PI / 2, 0, 0]);

  const frontBuckle = createBuckleClaspMesh(chromeMat, accentTrimMat, 1.15);
  frontBuckle.position.set(0, waistLocalY, wRz * 1.0 + 0.012);
  rig.hips.add(frontBuckle);

  // Hanging webbing belt tail (routed cleanly outside pelvis & upper thigh)
  if (
    id === 'cyber_cargo_zip_pants' ||
    id === 'chrome_circuit_wide_pants' ||
    id === 'stealth_kevlar_utility_pants' ||
    id === 'quantum_pleat_wide_pants' ||
    id === 'prism_mecha_shorts'
  ) {
    const tailPts = [
      new THREE.Vector3(0.032, waistLocalY, wRz * 1.04 + 0.016),
      new THREE.Vector3(0.058, waistLocalY - 0.052, wRz * 1.08 + 0.024),
      new THREE.Vector3(0.072, waistLocalY - 0.14, wRz * 1.05 + 0.022),
    ];
    const tailCurve = new THREE.CatmullRomCurve3(tailPts);
    const tailGeo = new THREE.TubeGeometry(tailCurve, 12, 0.0082, 6, false);
    tailGeo.scale(1.18, 1.0, 0.48);
    addGarmentMesh(rig.hips, tailGeo, strapMat);
    const tipCap = new THREE.CylinderGeometry(0.0075, 0.0075, 0.018, 8);
    tipCap.scale(1.22, 1, 0.52);
    addGarmentMesh(rig.hips, tipCap, chromeMat, [0.072, waistLocalY - 0.145, wRz * 1.05 + 0.022], [0, 0, 0.14]);
  }

  // Silver side waist trouser chain on orbital_zip_denim & chrome_circuit_wide_pants
  if (id === 'orbital_zip_denim' || id === 'chrome_circuit_wide_pants') {
    const cPts = [
      new THREE.Vector3(wRxBase * 0.78, waistLocalY - 0.006, wRz * 0.62),
      new THREE.Vector3(wRxBase * 1.04, waistLocalY - 0.095, 0.02),
      new THREE.Vector3(wRxBase * 0.85, waistLocalY - 0.018, -wRz * 0.58),
    ];
    const cCurve = new THREE.CatmullRomCurve3(cPts);
    addGarmentMesh(rig.hips, new THREE.TubeGeometry(cCurve, 18, 0.0024, 6, false), chromeMat);
    const linkGeo = new THREE.TorusGeometry(0.0055, 0.0018, 6, 10);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 14; i++) {
      const t = i / 14;
      const lm = new THREE.Mesh(linkGeo, chromeMat);
      lm.position.copy(cCurve.getPointAt(t));
      lm.quaternion.setFromUnitVectors(up, cCurve.getTangentAt(t).normalize());
      lm.rotateOnAxis(cCurve.getTangentAt(t).normalize(), (i % 2 === 0 ? 1 : -1) * 0.5);
      rig.hips.add(lm);
    }
  }

  const studGeo = createStudRivetGeo(0.0044);

  // 2. Sculpted Dual Skinned Legs (ordered BOTTOM -> TOP so canvas Y=0 is thigh and Y=h is cuff!) + 3D Hardware
  ([1, -1] as const).forEach((side) => {
    const pfx = side === 1 ? 'Left' : 'Right';
    const lx = side * legOuterAnchorX;
    const uLeg = side === 1 ? rig.leftUpperLeg : rig.rightUpperLeg;
    const lLeg = side === 1 ? rig.leftLowerLeg : rig.rightLowerLeg;
    const bUl = bIdx[`${pfx}UpperLeg`];
    const bLl = bIdx[`${pfx}LowerLeg`];
    const bFt = bIdx[`${pfx}Foot`];

    const lowerEndY = isShorts ? kneeWorldY - 0.145 : ankleWorldY + 0.016;
    const kneeTopY = kneeWorldY + 0.038;
    const kneeBotY = kneeWorldY - 0.025;
    const midLowerY = (kneeWorldY + lowerEndY) * 0.5;

    const legRings: LoftRing[] = [];
    if (isShorts) {
      legRings.push(
        { x: lx, y: lowerEndY, z: 0, rx: rThighBot * 1.12, rz: rThighBot * 1.12, pleatAmp: 0, pleatCount: 7, weights: [[bLl, 0.85], [bUl, 0.15]] },
        { x: lx, y: kneeBotY, z: 0, rx: rThighBot * 1.07, rz: rThighBot * 1.08, pleatAmp: foldAmp * 0.7, pleatCount: 7, weights: [[bUl, 0.45], [bLl, 0.55]] },
        { x: lx, y: kneeTopY, z: 0, rx: rThighBot * 1.05, rz: rThighBot * 1.07, pleatAmp: foldAmp * 0.65, pleatCount: 7, weights: [[bUl, 0.72], [bLl, 0.28]] },
      );
    } else if (isJoggers) {
      legRings.push(
        { x: lx, y: lowerEndY, z: 0, rx: rAnkle, rz: rAnkle, pleatAmp: 0, weights: [[bLl, 0.86], [bFt, 0.14]] },
        { x: lx, y: THREE.MathUtils.lerp(kneeWorldY, lowerEndY, 0.78), z: 0, rx: rMidCalf * 0.94, rz: rMidCalf * 0.96, pleatAmp: foldAmp * 0.85, pleatCount: 9, weights: [[bLl, 1]] },
        { x: lx, y: THREE.MathUtils.lerp(kneeWorldY, lowerEndY, 0.42), z: 0, rx: rMidCalf * 1.04, rz: rMidCalf * 1.06, pleatAmp: foldAmp * 0.82, pleatCount: 8, weights: [[bLl, 1]] },
        { x: lx, y: kneeBotY, z: 0, rx: rThighBot * 1.03, rz: rThighBot * 1.06, pleatAmp: foldAmp * 0.72, pleatCount: 7, weights: [[bUl, 0.34], [bLl, 0.66]] },
        { x: lx, y: kneeTopY, z: 0, rx: rThighBot * 1.03, rz: rThighBot * 1.06, pleatAmp: foldAmp * 0.7, pleatCount: 7, weights: [[bUl, 0.66], [bLl, 0.34]] },
      );
    } else {
      legRings.push(
        { x: lx, y: lowerEndY, z: 0, rx: rAnkle * 1.04, rz: rAnkle * 1.05, pleatAmp: 0, pleatCount: 8, weights: [[bLl, 0.88], [bFt, 0.12]] },
        { x: lx, y: midLowerY, z: 0, rx: rMidCalf, rz: rMidCalf * 1.04, pleatAmp: foldAmp * 0.7, pleatCount: 8, weights: [[bLl, 1]] },
        { x: lx, y: kneeBotY, z: 0, rx: rThighBot * 1.03, rz: rThighBot * 1.06, pleatAmp: foldAmp * 0.68, pleatCount: 7, weights: [[bUl, 0.34], [bLl, 0.66]] },
        { x: lx, y: kneeTopY, z: 0, rx: rThighBot * 1.03, rz: rThighBot * 1.06, pleatAmp: foldAmp * 0.68, pleatCount: 7, weights: [[bUl, 0.66], [bLl, 0.34]] },
      );
    }

    legRings.push(
      { x: lx, y: (hipJointWorldY + kneeWorldY) * 0.5, z: 0, rx: rThighBot * 1.02, rz: rThighBot * 1.04, pleatAmp: foldAmp * 0.62, pleatCount: 7, weights: [[bUl, 1]] },
      { x: lx, y: hipJointWorldY - 0.12, z: 0, rx: rThighTop * 1.0, rz: rThighTop * 1.02, pleatAmp: foldAmp * 0.52, pleatCount: 7, weights: [[bIdx.Hips, 0.08], [bUl, 0.92]] },
      { x: lx * 0.94, y: hipJointWorldY + 0.02, z: 0, rx: rThighTop * 0.99, rz: rThighTop * 1.02, pleatAmp: foldAmp * 0.22, pleatCount: 6, weights: [[bIdx.Hips, 0.48], [bUl, 0.52]] },
      { x: lx * 0.72, y: hipWorldY + 0.052, z: 0, rx: rThighTop * 0.96, rz: rThighTop * 0.96, weights: [[bIdx.Hips, 0.92], [bUl, 0.08]] },
    );

    const legGeo = createLoftedSkinnedGeometry(legRings, {
      radialSegments: 28,
      hemThickness: 0.004,
      hemDepth: 0.005,
      thetaOffset: Math.PI,
    });
    const legMesh = bindMeshToSkeleton(legGeo, side === 1 ? leftLegMat : rightLegMat, rig, true);
    root.add(legMesh);

    const outerTheta = (side * Math.PI) / 2;
    const frontOuterTheta = side * 0.62;
    const frontTheta = side * 0.12;

    const evalUpper = (localY: number): LegTubeEval => {
      const t = THREE.MathUtils.clamp(-localY / 0.43, 0, 1);
      return {
        radiusX: THREE.MathUtils.lerp(rThighTop, rThighBot * 1.03, t),
        radiusZ: THREE.MathUtils.lerp(rThighTop * 1.02, rThighBot * 1.06, t),
      };
    };
    const evalLower = (localY: number): LegTubeEval => {
      const t = THREE.MathUtils.clamp(-localY / 0.4, 0, 1);
      return {
        radiusX: THREE.MathUtils.lerp(rThighBot * 1.03, isJoggers ? rAnkle : rAnkle * 1.04, t),
        radiusZ: THREE.MathUtils.lerp(rThighBot * 1.06, isJoggers ? rAnkle : rAnkle * 1.05, t),
      };
    };

    // ---- Model-specific futuristic 3D tailoring, conformal pockets, zippers & buckles ----
    if (id === 'cyber_cargo_zip_pants') {
      addConformalCargoPocket(uLeg, evalUpper, panelMat, strapMat, chromeMat, studGeo, {
        centerTheta: outerTheta,
        yTop: -0.145,
        yBot: -0.285,
        angSpan: 0.66,
        thickness: 0.016,
      });
      addConformalCargoPocket(lLeg, evalLower, panelMat, panelMat, chromeMat, studGeo, {
        centerTheta: outerTheta + side * 0.08,
        yTop: -0.09,
        yBot: -0.215,
        angSpan: 0.58,
        thickness: 0.014,
      });
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontOuterTheta,
        yTop: -0.055,
        yBot: -0.17,
        slantTheta: side * 0.14,
        pullT: 0.82,
      });
      addLegZipper(lLeg, evalLower, zipMat, chromeMat, {
        theta: outerTheta - side * 0.3,
        yTop: -0.24,
        yBot: -0.37,
        pullT: 0.78,
      });
      addConformalLegStrap(lLeg, evalLower, strapMat, chromeMat, accentTrimMat, -0.34, 0.022, frontTheta);
    } else if (id === 'neo_tech_tactical_joggers') {
      // Slanted waterproof hip zippers
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontOuterTheta,
        yTop: -0.04,
        yBot: -0.165,
        slantTheta: side * 0.32,
        pullT: 0.86,
      });
      // Ribbed knee shield plate
      const kneeShield = createConformalLegPatch(evalLower, {
        centerTheta: frontTheta,
        yTop: 0.025,
        yBot: -0.085,
        angSpanTop: 0.92,
        angSpanBot: 0.84,
        thickness: 0.012,
        radialClearance: 0.004,
        ribCount: 4,
        ribAmp: 0.004,
        cols: 10,
        rows: 9,
      });
      addGarmentMesh(lLeg, kneeShield, panelMat);
      // Mid-thigh & calf buckled tactical straps
      addConformalLegStrap(uLeg, evalUpper, strapMat, chromeMat, accentTrimMat, -0.22, 0.024, frontOuterTheta);
      addConformalLegStrap(lLeg, evalLower, strapMat, chromeMat, accentTrimMat, -0.29, 0.022, frontTheta);
    } else if (id === 'exo_carbon_street_pants') {
      // 6-rib sculpted accordion moto knee armor
      const motoPad = createConformalLegPatch(evalLower, {
        centerTheta: frontTheta,
        yTop: 0.032,
        yBot: -0.095,
        angSpanTop: 1.05,
        angSpanBot: 0.92,
        thickness: 0.014,
        radialClearance: 0.0045,
        ribCount: 6,
        ribAmp: 0.0055,
        cols: 10,
        rows: 12,
      });
      addGarmentMesh(lLeg, motoPad, panelMat);
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontOuterTheta,
        yTop: -0.055,
        yBot: -0.2,
        pullT: 0.72,
      });
      addLegZipper(lLeg, evalLower, zipMat, chromeMat, {
        theta: outerTheta,
        yTop: -0.23,
        yBot: -0.375,
        pullT: 0.8,
      });
      addConformalLegStrap(uLeg, evalUpper, strapMat, chromeMat, accentTrimMat, -0.11, 0.02, outerTheta);
    } else if (id === 'chrome_circuit_wide_pants') {
      addConformalCargoPocket(uLeg, evalUpper, panelMat, strapMat, chromeMat, studGeo, {
        centerTheta: outerTheta,
        yTop: -0.16,
        yBot: -0.3,
        angSpan: 0.6,
        thickness: 0.013,
      });
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontOuterTheta,
        yTop: -0.06,
        yBot: -0.17,
        slantTheta: side * 0.2,
        pullT: 0.84,
      });
      // Ankle parachute bungee cinch strap + chrome toggle lock
      addConformalLegStrap(lLeg, evalLower, accentTrimMat, chromeMat, strapMat, -0.365, 0.016, outerTheta);
    } else if (id === 'orbital_zip_denim') {
      // Iconic horizontal-angled twin thigh/knee zippers on each leg
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontTheta,
        yTop: -0.31,
        yBot: -0.34,
        slantTheta: side * 1.1,
        pullT: 0.88,
        scale: 1.05,
      });
      addLegZipper(lLeg, evalLower, zipMat, chromeMat, {
        theta: frontTheta,
        yTop: -0.045,
        yBot: -0.075,
        slantTheta: side * 1.05,
        pullT: 0.86,
        scale: 1.05,
      });
      // Back & front denim seam studs
      const hipStud = [Math.sin(outerTheta - side * 0.4) * (rThighTop + 0.008), -0.045, Math.cos(outerTheta - side * 0.4) * (rThighTop + 0.008)] as const;
      addGarmentMesh(uLeg, studGeo, chromeMat, [hipStud[0], hipStud[1], hipStud[2]], [0, outerTheta - side * 0.4, 0]);
    } else if (id === 'aether_stripe_track_pants') {
      // Exposed metallic ankle side-zipper gussets + upper welt pocket zip
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontOuterTheta,
        yTop: -0.05,
        yBot: -0.175,
        pullT: 0.88,
      });
      addLegZipper(lLeg, evalLower, zipMat, chromeMat, {
        theta: outerTheta,
        yTop: -0.21,
        yBot: -0.375,
        pullT: 0.82,
        scale: 1.02,
      });
    } else if (id === 'stealth_kevlar_utility_pants') {
      // Asymmetrical modular holster pouch + curved utility knee plate + drop strap
      addConformalCargoPocket(uLeg, evalUpper, panelMat, strapMat, chromeMat, studGeo, {
        centerTheta: outerTheta,
        yTop: -0.135,
        yBot: -0.28,
        angSpan: side === 1 ? 0.72 : 0.54,
        thickness: side === 1 ? 0.018 : 0.013,
      });
      const kevKnee = createConformalLegPatch(evalLower, {
        centerTheta: frontTheta,
        yTop: 0.02,
        yBot: -0.09,
        angSpanTop: 0.96,
        angSpanBot: 0.86,
        thickness: 0.014,
        radialClearance: 0.0045,
        cols: 8,
        rows: 7,
      });
      addGarmentMesh(lLeg, kevKnee, panelMat);
      addConformalLegStrap(uLeg, evalUpper, strapMat, chromeMat, accentTrimMat, -0.29, 0.022, frontOuterTheta);
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontOuterTheta,
        yTop: -0.045,
        yBot: -0.15,
        pullT: 0.84,
      });
    } else if (id === 'quantum_pleat_wide_pants') {
      // Sleek architectural front double-pleat folds + concealed chrome zip pockets
      const pleat1 = createConformalLegPatch(evalUpper, {
        centerTheta: frontTheta,
        yTop: -0.02,
        yBot: -0.32,
        angSpanTop: 0.24,
        angSpanBot: 0.14,
        thickness: 0.01,
        radialClearance: 0.003,
        cols: 5,
        rows: 10,
      });
      addGarmentMesh(uLeg, pleat1, panelMat);
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: outerTheta - side * 0.28,
        yTop: -0.045,
        yBot: -0.175,
        pullT: 0.86,
      });
    } else {
      // prism_mecha_shorts — angled mecha pockets + twin chrome zippers + knee strap cuff
      addConformalCargoPocket(uLeg, evalUpper, panelMat, strapMat, chromeMat, studGeo, {
        centerTheta: outerTheta,
        yTop: -0.14,
        yBot: -0.305,
        angSpan: 0.68,
        thickness: 0.016,
        slant: side * 0.025,
      });
      addLegZipper(uLeg, evalUpper, zipMat, chromeMat, {
        theta: frontOuterTheta,
        yTop: -0.055,
        yBot: -0.185,
        slantTheta: side * 0.2,
        pullT: 0.84,
      });
      addConformalLegStrap(lLeg, evalLower, strapMat, chromeMat, accentTrimMat, -0.095, 0.022, outerTheta);
    }
  });
}
