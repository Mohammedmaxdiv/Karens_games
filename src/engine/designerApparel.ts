import * as THREE from 'three';
import type { WardrobeColorOption } from '../data/karinWardrobeCatalog';
import { createLoftedSkinnedGeometry, type LoftRing } from './animeMeshSculptor';
import {
  bindMeshToSkeleton,
  SKELETON_ANCHORS,
  type HumanoidSkeletonRig,
} from './skeletonBuilder';
import { type ClothBodyCollider, type ClothSimulationManager } from './clothSimulation';
import {
  addGarmentMesh,
  createWardrobeFabricMaterial,
  tagWardrobeMaterial,
} from './wardrobeTextures';

export type DesignerTopId =
  | 'void_wolf_tee'
  | 'denim_crest_jacket'
  | 'purple_zip_hoodie'
  | 'crimson_striker_jacket';

export type DesignerPrintRole =
  | 'void_wolf_torso'
  | 'void_wolf_sleeve_l'
  | 'void_wolf_sleeve_r'
  | 'denim_crest_torso'
  | 'denim_crest_patch'
  | 'denim_crest_sleeve_l'
  | 'denim_crest_sleeve_r'
  | 'purple_zip_torso'
  | 'purple_zip_sleeve_l'
  | 'purple_zip_sleeve_r'
  | 'crimson_striker_torso'
  | 'crimson_striker_sleeve_l'
  | 'crimson_striker_sleeve_r'
  | 'inner_white_tee'
  | 'braided_cord'
  | 'zipper_teeth';

const CHEST_WORLD_Y =
  SKELETON_ANCHORS.hipRestY +
  SKELETON_ANCHORS.spineOffsetY +
  SKELETON_ANCHORS.chestOffsetY;

const designerTexCache = new Map<string, THREE.CanvasTexture>();

function getOrDrawDesignerTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  isColor = true,
): THREE.CanvasTexture {
  const existing = designerTexCache.get(key);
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
  designerTexCache.set(key, tex);
  return tex;
}

function getSkeletonRoot(rig: HumanoidSkeletonRig): THREE.Object3D {
  return rig.hips.parent ?? rig.hips;
}

function getTorsoWeightsForWorldY(
  bIdx: Record<string, number>,
  worldY: number,
): [number, number][] {
  if (worldY <= 0.99) return [[bIdx.Hips, 1]];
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
  if (worldY <= 1.405) return [[bIdx.Chest, 1]];
  const t = Math.min(1, (worldY - 1.405) / 0.075);
  return [
    [bIdx.Chest, 1 - t * 0.45],
    [bIdx.Neck, t * 0.45],
  ];
}

function shiftColorHex(hex: string, lumScale: number, mixTarget?: string, mixAmount = 0): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(lumScale);
  if (mixTarget && mixAmount > 0) {
    c.lerp(new THREE.Color(mixTarget), mixAmount);
  }
  return `#${c.getHexString()}`;
}

function getHexLuminance(hex: string): number {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

// ==================== LUXURY CLOTH SHADING, FOLDS & WEAVE HELPERS ====================

/** Paints soft multi-directional cloth drape creases, seam shadows & studio sheen onto diffuse maps */
function paintClothTensionCreases(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    shadowRgba: string;
    highlightRgba: string;
    isSleeve?: boolean;
    creaseStrength?: number;
  },
): void {
  const str = opts.creaseStrength ?? 1;

  // Ambient shoulder/armhole & hem contour depth gradient
  const topAO = ctx.createLinearGradient(0, 0, 0, h * 0.24);
  topAO.addColorStop(0, opts.shadowRgba);
  topAO.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, w, h * 0.24);

  // Sculpted multi-scale diagonal cloth tension folds (paired dark shadow + crisp ridge highlight)
  const folds = opts.isSleeve
    ? [
        [0.1, 0.25, 0.45, 0.3, 0.84, 0.22],
        [0.12, 0.4, 0.48, 0.47, 0.88, 0.38],
        [0.14, 0.5, 0.5, 0.57, 0.86, 0.48],
        [0.18, 0.62, 0.52, 0.67, 0.84, 0.6],
        [0.16, 0.74, 0.52, 0.79, 0.82, 0.72],
      ]
    : [
        [0.06, 0.22, 0.16, 0.3, 0.28, 0.34],
        [0.94, 0.22, 0.84, 0.3, 0.72, 0.34],
        [0.3, 0.28, 0.42, 0.36, 0.55, 0.41],
        [0.7, 0.28, 0.58, 0.36, 0.45, 0.41],
        [0.16, 0.54, 0.34, 0.65, 0.52, 0.6],
        [0.84, 0.54, 0.66, 0.65, 0.48, 0.6],
        [0.2, 0.74, 0.42, 0.82, 0.64, 0.72],
        [0.8, 0.73, 0.58, 0.82, 0.36, 0.73],
        [0.12, 0.84, 0.3, 0.9, 0.48, 0.85],
        [0.88, 0.84, 0.7, 0.9, 0.52, 0.85],
      ];

  ctx.save();
  ctx.lineCap = 'round';
  for (const [x1, y1, cx, cy, x2, y2] of folds) {
    // Broad soft valley shadow
    ctx.strokeStyle = opts.shadowRgba;
    ctx.lineWidth = Math.max(6, w * 0.018 * str);
    ctx.beginPath();
    ctx.moveTo(w * x1, h * y1);
    ctx.quadraticCurveTo(w * cx, h * cy, w * x2, h * y2);
    ctx.stroke();

    // Adjacent taut fabric ridge highlight catching key light
    ctx.strokeStyle = opts.highlightRgba;
    ctx.lineWidth = Math.max(3, w * 0.009 * str);
    ctx.beginPath();
    ctx.moveTo(w * x1, h * y1 - 7);
    ctx.quadraticCurveTo(w * cx, h * cy - 8, w * x2, h * y2 - 7);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMicroCottonGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  opts?: { isSleeve?: boolean; isWhite?: boolean },
): void {
  const isLight = getHexLuminance(baseHex) > 0.48;
  // Slightly step off pure #ffffff so studio lighting never clips highlights flat
  const surfaceHex = opts?.isWhite ? shiftColorHex(baseHex, 0.92, '#dbe4f0', 0.14) : baseHex;
  ctx.fillStyle = surfaceHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical body illumination + natural side/underarm ribcage contour shading
  const bodyGlow = ctx.createRadialGradient(w * 0.5, h * 0.34, 16, w * 0.5, h * 0.42, w * 0.52);
  bodyGlow.addColorStop(0, isLight ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)');
  bodyGlow.addColorStop(0.6, 'rgba(0,0,0,0)');
  bodyGlow.addColorStop(1, isLight ? 'rgba(100,116,139,0.24)' : 'rgba(0,0,0,0.38)');
  ctx.fillStyle = bodyGlow;
  ctx.fillRect(0, 0, w, h);

  // Fine jersey knit micro-grain
  ctx.fillStyle = isLight ? 'rgba(30,41,59,0.022)' : 'rgba(255,255,255,0.022)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = isLight ? 'rgba(30,41,59,0.016)' : 'rgba(0,0,0,0.048)';
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

  paintClothTensionCreases(ctx, w, h, {
    shadowRgba: isLight ? 'rgba(100,116,139,0.14)' : 'rgba(0,0,0,0.34)',
    highlightRgba: isLight ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.075)',
    isSleeve: opts?.isSleeve,
    creaseStrength: opts?.isWhite ? 0.95 : 1.05,
  });

  // Soft bottom hem gravity fold shade
  const foldGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
  foldGrad.addColorStop(1, isLight ? 'rgba(71,85,105,0.22)' : 'rgba(0,0,0,0.36)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke?: string,
  lineWidth = 2,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

// ==================== LUXURY GARMENT DIFFUSE ARTWORK PAINTERS ====================

function drawInnerWhiteTee(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
  baseWhiteHex: string,
): void {
  void opt;
  drawMicroCottonGrain(ctx, w, h, baseWhiteHex, { isWhite: true });
  // Deep natural diagonal waist-tuck folds matching draped white inner shirts in references
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(71,85,105,0.28)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.48);
  ctx.quadraticCurveTo(w * 0.5, h * 0.58, w * 0.66, h * 0.53);
  ctx.moveTo(w * 0.35, h * 0.62);
  ctx.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.65, h * 0.67);
  ctx.moveTo(w * 0.36, h * 0.76);
  ctx.quadraticCurveTo(w * 0.5, h * 0.85, w * 0.64, h * 0.81);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.47);
  ctx.quadraticCurveTo(w * 0.5, h * 0.57, w * 0.66, h * 0.52);
  ctx.moveTo(w * 0.35, h * 0.61);
  ctx.quadraticCurveTo(w * 0.5, h * 0.71, w * 0.65, h * 0.66);
  ctx.stroke();
  ctx.restore();
}

function drawVoidWolfPrint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
): void {
  const base = opt.primary;
  const violet = opt.secondary ?? '#7c3aed';
  const magenta = opt.accent ?? '#ec4899';
  const isDarkBase = getHexLuminance(base) < 0.35;
  const deepViolet = shiftColorHex(violet, 0.72);
  const deepMagenta = shiftColorHex(magenta, 0.84);
  const inkDark = isDarkBase ? '#e2e8f0' : '#060612';
  const inkLight = isDarkBase ? '#090d16' : '#ffffff';

  drawMicroCottonGrain(ctx, w, h, base, { isWhite: !isDarkBase });

  // Double-needle stitched bottom hem & shoulder drop seam lines
  ctx.strokeStyle = isDarkBase ? 'rgba(255,255,255,0.18)' : 'rgba(51,65,85,0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.962);
  ctx.lineTo(w, h * 0.962);
  ctx.moveTo(0, h * 0.97);
  ctx.lineTo(w, h * 0.97);
  ctx.stroke();
  ctx.setLineDash([]);

  // Right upper chest tag [04] tilted badge (u = 0.36, y = 0.24)
  ctx.save();
  ctx.translate(w * 0.36, h * 0.24);
  ctx.rotate(-0.18);
  ctx.fillStyle = isDarkBase ? 'rgba(124,58,237,0.16)' : 'rgba(109,40,217,0.1)';
  ctx.fillRect(-16, -15, 32, 28);
  ctx.strokeStyle = deepViolet;
  ctx.lineWidth = 2.8;
  ctx.strokeRect(-16, -15, 32, 28);
  ctx.fillStyle = deepViolet;
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('04', 0, 5);
  drawFourPointStar(ctx, 15, -13, 8, 2.5, deepMagenta);
  ctx.restore();

  // Main Center Chest Cyber Wolf Print (u = 0.50, y = 0.435)
  const cx = w * 0.5;
  const cy = h * 0.435;
  ctx.save();
  ctx.translate(cx, cy);
  const s = w * 0.255;

  // Soft electric glow aura around artwork
  const aura = ctx.createRadialGradient(0, -s * 0.12, 10, 0, -s * 0.1, s * 1.15);
  aura.addColorStop(0, 'rgba(109, 40, 217, 0.24)');
  aura.addColorStop(0.6, 'rgba(219, 39, 119, 0.12)');
  aura.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(-s * 1.2, -s * 1.2, s * 2.4, s * 2.4);

  // 1. Razor energy speed slashes behind wolf + crisp white hot cores
  for (let i = -4; i <= 4; i++) {
    ctx.save();
    ctx.rotate(-0.6);
    const grad = ctx.createLinearGradient(-s, 0, s, 0);
    grad.addColorStop(0, deepViolet);
    grad.addColorStop(0.5, deepMagenta);
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    const yy = i * s * 0.125;
    const ww = s * (1.35 - Math.abs(i) * 0.14);
    ctx.beginPath();
    ctx.moveTo(-ww * 0.7, yy - 6);
    ctx.lineTo(ww * 0.76, yy - 13);
    ctx.lineTo(ww * 0.48, yy + 7);
    ctx.lineTo(-ww * 0.84, yy + 3);
    ctx.closePath();
    ctx.fill();
    if (Math.abs(i) <= 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-ww * 0.2, yy - 4, ww * 0.55, 2.5);
    }
    ctx.restore();
  }

  // 2. Fine halftone dot clouds upper-left & bottom-right
  ctx.fillStyle = deepViolet;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const rDot = Math.max(1.0, (7 - row) * 0.62);
      ctx.beginPath();
      ctx.arc(-s * 0.62 + col * 7.5, -s * 0.16 + row * 7.5, rDot, 0, Math.PI * 2);
      ctx.arc(s * 0.18 + col * 7, s * 0.14 + row * 7, rDot * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Crescent Moon + Shattered Cyber Burst Stars
  ctx.save();
  ctx.beginPath();
  ctx.arc(-s * 0.18, -s * 0.49, s * 0.36, 0, Math.PI * 2);
  const moonG = ctx.createLinearGradient(-s * 0.5, -s * 0.8, 0, -s * 0.2);
  moonG.addColorStop(0, '#a78bfa');
  moonG.addColorStop(1, deepViolet);
  ctx.fillStyle = moonG;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-s * 0.03, -s * 0.57, s * 0.295, 0, Math.PI * 2);
  ctx.fillStyle = isDarkBase ? base : shiftColorHex(base, 0.92, '#dbe4f0', 0.14);
  ctx.fill();
  ctx.restore();

  drawFourPointStar(ctx, 0.02 * s, -s * 0.8, s * 0.135, s * 0.032, deepMagenta, inkDark, 2.2);
  drawFourPointStar(ctx, s * 0.37, -s * 0.44, s * 0.18, s * 0.048, inkLight, deepViolet, 2.8);
  drawFourPointStar(ctx, s * 0.37, -s * 0.44, s * 0.11, s * 0.025, deepMagenta);

  // 4. Layered Cyber Wolf Profile (Deep black ink + sculpted silver fur armor + electric mane)
  ctx.beginPath();
  ctx.moveTo(-s * 0.56, s * 0.04);
  ctx.lineTo(-s * 0.26, -s * 0.13);
  ctx.lineTo(-s * 0.17, -s * 0.46);
  ctx.lineTo(-s * 0.02, -s * 0.25);
  ctx.lineTo(s * 0.13, -s * 0.5);
  ctx.lineTo(s * 0.4, -s * 0.17);
  ctx.lineTo(s * 0.5, s * 0.16);
  ctx.lineTo(s * 0.06, s * 0.49);
  ctx.lineTo(-s * 0.36, s * 0.33);
  ctx.lineTo(-s * 0.22, s * 0.14);
  ctx.lineTo(-s * 0.52, s * 0.11);
  ctx.closePath();
  ctx.fillStyle = '#050510';
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = inkDark;
  ctx.stroke();

  // Pearl-silver wolf armor cheek & muzzle plates
  ctx.beginPath();
  ctx.moveTo(-s * 0.52, s * 0.04);
  ctx.lineTo(-s * 0.23, -s * 0.1);
  ctx.lineTo(-s * 0.15, -s * 0.4);
  ctx.lineTo(-s * 0.03, -s * 0.17);
  ctx.lineTo(s * 0.27, -s * 0.13);
  ctx.lineTo(s * 0.02, s * 0.15);
  ctx.lineTo(-s * 0.27, s * 0.11);
  ctx.closePath();
  ctx.fillStyle = '#f1f5f9';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1e1b4b';
  ctx.stroke();

  // Neon violet & magenta cyber mane highlights
  const maneGrad = ctx.createLinearGradient(0, -s * 0.2, s * 0.42, s * 0.35);
  maneGrad.addColorStop(0, deepMagenta);
  maneGrad.addColorStop(0.55, deepViolet);
  maneGrad.addColorStop(1, '#0284c7');
  ctx.beginPath();
  ctx.moveTo(s * 0.02, -s * 0.12);
  ctx.lineTo(s * 0.37, -s * 0.14);
  ctx.lineTo(s * 0.23, s * 0.07);
  ctx.lineTo(s * 0.43, s * 0.15);
  ctx.lineTo(-s * 0.07, s * 0.38);
  ctx.closePath();
  ctx.fillStyle = maneGrad;
  ctx.fill();

  // Glowing magenta eye slit + inner cyan highlight
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, -s * 0.08);
  ctx.lineTo(-s * 0.07, -s * 0.13);
  ctx.lineTo(-s * 0.13, -s * 0.04);
  ctx.closePath();
  ctx.fillStyle = deepMagenta;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-s * 0.16, -s * 0.1, 4, 2);

  // 5. Crisp skewed "VOID" + "ヴォイド" typography + TYPE 04 micro text
  ctx.save();
  ctx.transform(1, 0, -0.22, 1, 0, s * 0.72);
  ctx.font = `900 ${Math.round(s * 0.29)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 8;
  ctx.strokeStyle = inkDark;
  ctx.strokeText('VOID', 0, 0);
  const txtGrad = ctx.createLinearGradient(0, -s * 0.24, 0, 6);
  txtGrad.addColorStop(0, '#ffffff');
  txtGrad.addColorStop(0.45, '#a78bfa');
  txtGrad.addColorStop(1, deepViolet);
  ctx.fillStyle = txtGrad;
  ctx.fillText('VOID', 0, 0);

  ctx.font = `bold ${Math.round(s * 0.135)}px sans-serif`;
  ctx.fillStyle = deepViolet;
  ctx.fillText('ヴォイド', 0, s * 0.165);
  ctx.restore();

  ctx.font = `bold ${Math.round(s * 0.074)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = inkDark;
  ctx.fillText('TYPE 04 — NINE SERIES', 0, s * 1.05);
  ctx.font = `${Math.round(s * 0.048)}px monospace`;
  ctx.fillStyle = violet;
  ctx.fillText('— DREAMS REALITY // 04 —', 0, s * 1.14);
  ctx.restore();
}

function drawVoidWolfSleeve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
  isLeftArm: boolean,
): void {
  drawMicroCottonGrain(ctx, w, h, opt.primary, { isSleeve: true, isWhite: getHexLuminance(opt.primary) > 0.5 });
  // Crisp double-stitched sleeve cuff line
  ctx.strokeStyle = 'rgba(71,85,105,0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.94);
  ctx.lineTo(w, h * 0.94);
  ctx.stroke();
  ctx.setLineDash([]);

  if (!isLeftArm) return;
  const violet = opt.secondary ?? '#7c3aed';
  const magenta = opt.accent ?? '#ec4899';
  const uCenter = w * 0.25;
  const yCenter = h * 0.62;
  drawFourPointStar(ctx, uCenter, yCenter - 32, 22, 5.5, magenta, violet, 2);
  ctx.strokeStyle = violet;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(uCenter - 17, yCenter - 6, 34, 28);
  ctx.fillStyle = violet;
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('04', uCenter, yCenter + 14);
}

function drawDenimWeaveWithStitching(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  topstitchHex = '#e6943a',
  isSleeve = false,
): void {
  // Deepen indigo so studio lighting yields rich luxury denim contrast instead of pastel blue
  const midIndigo = shiftColorHex(baseHex, 0.56);
  const deepIndigo = shiftColorHex(baseHex, 0.24, '#060c1d', 0.3);
  const brightWash = shiftColorHex(baseHex, 0.96, '#93c5fd', 0.14);

  ctx.fillStyle = midIndigo;
  ctx.fillRect(0, 0, w, h);

  // Authentic vintage indigo wash fade (whiskering & worn center chest/sleeve fade)
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.45, 22, w * 0.5, h * 0.45, w * 0.5);
  wash.addColorStop(0, brightWash);
  wash.addColorStop(0.5, midIndigo);
  wash.addColorStop(1, deepIndigo);
  ctx.globalAlpha = 0.84;
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  // Crisp high-frequency diagonal indigo twill weave
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 1.2;
  for (let i = -h; i < w + h; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h * 0.85, h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(4,9,24,0.14)';
  for (let i = -h; i < w + h; i += 7) {
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 2 + h * 0.85, h);
    ctx.stroke();
  }

  paintClothTensionCreases(ctx, w, h, {
    shadowRgba: 'rgba(4,9,26,0.44)',
    highlightRgba: 'rgba(147,197,253,0.18)',
    isSleeve,
    creaseStrength: 1.2,
  });

  // Recessed dark indigo seam AO along horizontal yoke & waistband
  if (!isSleeve) {
    ctx.fillStyle = 'rgba(4,9,24,0.52)';
    ctx.fillRect(0, h * 0.275, w, h * 0.015);
    ctx.fillRect(0, h * 0.892, w, h * 0.018);

    ctx.strokeStyle = topstitchHex;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.272);
    ctx.lineTo(w, h * 0.272);
    ctx.moveTo(0, h * 0.285);
    ctx.lineTo(w, h * 0.285);
    ctx.moveTo(0, h * 0.89);
    ctx.lineTo(w, h * 0.89);
    ctx.moveTo(0, h * 0.905);
    ctx.lineTo(w, h * 0.905);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawCrestEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  violet: string,
  white: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Subtle embroidered drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.arc(0, 3, size * 0.52, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -size * 0.58);
  ctx.lineTo(size * 0.5, -size * 0.28);
  ctx.lineTo(size * 0.37, size * 0.3);
  ctx.lineTo(0, size * 0.6);
  ctx.lineTo(-size * 0.37, size * 0.3);
  ctx.lineTo(-size * 0.5, -size * 0.28);
  ctx.closePath();
  ctx.fillStyle = '#090b16';
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = violet;
  ctx.stroke();

  // Sharp dual metallic white/lavender angel-V wings
  ctx.beginPath();
  ctx.moveTo(-size * 0.34, -size * 0.2);
  ctx.lineTo(0, size * 0.4);
  ctx.lineTo(size * 0.34, -size * 0.2);
  ctx.lineTo(size * 0.14, -size * 0.14);
  ctx.lineTo(0, size * 0.18);
  ctx.lineTo(-size * 0.14, -size * 0.14);
  ctx.closePath();
  ctx.fillStyle = white;
  ctx.fill();

  drawFourPointStar(ctx, 0, -size * 0.32, size * 0.17, size * 0.055, violet, white, 1.8);
  ctx.restore();
}

function drawDenimPatch(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
): void {
  const baseHex = shiftColorHex(opt.primary, 0.54);
  const deepIndigo = shiftColorHex(opt.primary, 0.24, '#050b1c', 0.3);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle wash center highlight + deep recessed seam shadow framing pocket/collar edges
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.5, w * 0.56);
  grad.addColorStop(0, shiftColorHex(opt.primary, 0.86, '#93c5fd', 0.14));
  grad.addColorStop(0.6, baseHex);
  grad.addColorStop(1, deepIndigo);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1.2;
  for (let i = -h; i < w + h; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h * 0.85, h);
    ctx.stroke();
  }

  // Sharp double copper topstitching framing pocket/flap/collar edge
  ctx.strokeStyle = '#df8d3b';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([10, 5]);
  ctx.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  ctx.lineWidth = 2.2;
  ctx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
  ctx.setLineDash([]);
}

function drawDenimTorso(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
): void {
  drawDenimWeaveWithStitching(ctx, w, h, opt.primary, '#df8d3b', false);
  const accent = opt.accent ?? '#8b5cf6';

  // Vertical recessed princess panel seams + double copper stitch lines
  ctx.strokeStyle = 'rgba(8,14,32,0.34)';
  ctx.lineWidth = 5;
  [0.115, 0.39, 0.61, 0.885].forEach((u) => {
    ctx.beginPath();
    ctx.moveTo(w * u, h * 0.08);
    ctx.lineTo(w * u, h * 0.9);
    ctx.stroke();
  });
  ctx.strokeStyle = '#df8d3b';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 4]);
  [0.115, 0.39, 0.61, 0.885].forEach((u) => {
    ctx.beginPath();
    ctx.moveTo(w * u - 2, h * 0.08);
    ctx.lineTo(w * u - 2, h * 0.9);
    ctx.moveTo(w * u + 3, h * 0.08);
    ctx.lineTo(w * u + 3, h * 0.9);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Embroidered copper buttonholes on wearer's left placket
  ctx.strokeStyle = '#e59a4a';
  ctx.lineWidth = 3;
  [0.24, 0.42, 0.62, 0.82].forEach((yFrac) => {
    ctx.fillStyle = '#0a1228';
    ctx.fillRect(w * 0.008, h * yFrac, 16, 5);
    ctx.strokeRect(w * 0.008, h * yFrac, 16, 5);
  });

  // Prominent Left Chest Violet/White Crest above pocket
  drawCrestEmblem(ctx, w * 0.064, h * 0.185, 38, accent, '#f8fafc');
}

function drawDenimSleeve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
  isLeftArm: boolean,
): void {
  drawDenimWeaveWithStitching(ctx, w, h, opt.primary, '#df8d3b', true);
  // Heavy stitched denim wrist cuff band
  ctx.fillStyle = 'rgba(7,12,28,0.28)';
  ctx.fillRect(0, h * 0.86, w, 6);
  ctx.strokeStyle = '#df8d3b';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 4]);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.868);
  ctx.lineTo(w, h * 0.868);
  ctx.moveTo(0, h * 0.975);
  ctx.lineTo(w, h * 0.975);
  ctx.stroke();
  ctx.setLineDash([]);

  if (isLeftArm) {
    const cx = w * 0.25;
    const cy = h * 0.33;
    ctx.save();
    ctx.translate(cx, cy);
    const accent = opt.accent ?? '#8b5cf6';
    ctx.fillStyle = 'rgba(10,12,28,0.35)';
    ctx.fillRect(-28, -36, 56, 72);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(-26, -34, 52, 68);
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 28);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#e9d5ff';
    ctx.fillRect(-3, -20, 6, 40);
    ctx.restore();
  }
}

function drawPurpleZipHoodieTorso(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
): void {
  // Deep jet obsidian base (#0b0c12) so ACESFilmic lighting renders true luxury black instead of gray
  const obsidian = shiftColorHex(opt.primary, 0.24, '#07080d', 0.45);
  const purple = opt.secondary ?? '#7e22ce';
  const brightPurple = shiftColorHex(purple, 1.38, '#e9d5ff', 0.24);
  const white = opt.accent ?? '#f8fafc';

  drawMicroCottonGrain(ctx, w, h, obsidian);

  // Raglan shoulder seams + subtle recessed topstitching
  ctx.strokeStyle = 'rgba(0,0,0,0.72)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.04, 0);
  ctx.lineTo(w * 0.145, h * 0.34);
  ctx.moveTo(w * 0.96, 0);
  ctx.lineTo(w * 0.855, h * 0.34);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sculpted 3D Ribbed Black Hem Band with deep vertical knit grooves + twin neon purple stripes
  ctx.fillStyle = '#040508';
  ctx.fillRect(0, h * 0.865, w, h * 0.135);
  for (let x = 0; x < w; x += 7) {
    ctx.fillStyle = x % 14 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, h * 0.865, 3, h * 0.135);
  }
  ctx.fillStyle = brightPurple;
  ctx.fillRect(0, h * 0.902, w, h * 0.018);
  ctx.fillRect(0, h * 0.938, w, h * 0.018);

  // Left chest: Glowing Multi-Layer V-Shield Crest
  drawCrestEmblem(ctx, w * 0.072, h * 0.255, 40, brightPurple, white);

  // Right chest: Detailed Gothic Crown & Street Script Mark
  ctx.save();
  ctx.translate(w * 0.928, h * 0.25);
  ctx.fillStyle = brightPurple;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.lineTo(-17, -26);
  ctx.lineTo(-6, -12);
  ctx.lineTo(0, -30);
  ctx.lineTo(6, -12);
  ctx.lineTo(17, -26);
  ctx.lineTo(24, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-20, 3, 9, 25);
  ctx.fillRect(-3.5, 7, 7, 21);
  ctx.fillRect(11, 1, 9, 27);
  ctx.restore();
}

function drawPurpleZipSleeve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
  isLeftArm: boolean,
): void {
  const obsidian = shiftColorHex(opt.primary, 0.24, '#07080d', 0.45);
  const purple = opt.secondary ?? '#7e22ce';
  const brightPurple = shiftColorHex(purple, 1.38, '#e9d5ff', 0.24);

  drawMicroCottonGrain(ctx, w, h, obsidian, { isSleeve: true });

  // Vertical ribbed cuff with twin electric purple knit stripes
  ctx.fillStyle = '#040508';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  for (let x = 0; x < w; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.085)' : 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, h * 0.84, 3, h * 0.16);
  }
  ctx.fillStyle = brightPurple;
  ctx.fillRect(0, h * 0.88, w, h * 0.022);
  ctx.fillRect(0, h * 0.924, w, h * 0.022);

  const cx = w * (isLeftArm ? 0.25 : 0.75);
  // Forearm vertical purple cyber tech strap with white diamond runes
  ctx.fillStyle = purple;
  ctx.fillRect(cx - 12, h * 0.55, 24, h * 0.29);
  ctx.strokeStyle = brightPurple;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(cx - 12, h * 0.55, 24, h * 0.29);
  drawFourPointStar(ctx, cx, h * 0.62, 7.5, 2.4, '#ffffff');
  drawFourPointStar(ctx, cx, h * 0.71, 7.5, 2.4, '#ffffff');

  // Upper sleeve cyber shard mark or sleek "01"
  ctx.save();
  ctx.translate(cx, h * 0.355);
  ctx.fillStyle = brightPurple;
  if (isLeftArm) {
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(-0.45);
      ctx.fillRect(-30, i * 11, 60, 6);
      ctx.restore();
    }
    ctx.fillRect(-5, -36, 10, 72);
  } else {
    ctx.font = '900 28px monospace';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.strokeText('01', 0, 10);
    ctx.fillText('01', 0, 10);
    ctx.fillRect(-20, -22, 40, 4.5);
  }
  ctx.restore();
}

function drawCrimsonStrikerTorso(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
): void {
  // Rich blood-ruby to vibrant scarlet (zero coral/salmon pastel washout!)
  const deepRuby = shiftColorHex(opt.primary, 0.22, '#2a0206', 0.25);
  const richCrimson = shiftColorHex(opt.primary, 0.48);
  const black = '#07080d';
  const white = opt.accent ?? '#f8fafc';

  drawMicroCottonGrain(ctx, w, h, richCrimson);

  // Sculpted deep ruby ribcage & shoulder depth gradient
  const depthG = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, w * 0.56);
  depthG.addColorStop(0, 'rgba(220,38,38,0.16)');
  depthG.addColorStop(1, deepRuby);
  ctx.globalAlpha = 0.68;
  ctx.fillStyle = depthG;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  // Ribbed black hem band with vertical knit flutes
  ctx.fillStyle = black;
  ctx.fillRect(0, h * 0.865, w, h * 0.135);
  for (let x = 0; x < w; x += 7) {
    ctx.fillStyle = x % 14 === 0 ? 'rgba(255,255,255,0.075)' : 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, h * 0.865, 3, h * 0.135);
  }

  // Left chest: Razor-sharp Multi-Layer Winged V Emblem
  ctx.save();
  ctx.translate(w * 0.08, h * 0.255);
  ctx.beginPath();
  ctx.moveTo(-28, -20);
  ctx.lineTo(-8, -20);
  ctx.lineTo(0, 10);
  ctx.lineTo(8, -20);
  ctx.lineTo(28, -20);
  ctx.lineTo(7, 26);
  ctx.lineTo(-7, 26);
  ctx.closePath();
  ctx.fillStyle = white;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = black;
  ctx.stroke();
  ctx.fillStyle = white;
  ctx.fillRect(-18, 30, 36, 4.5);
  ctx.restore();

  // Right chest: Crisp White Trident Emblem
  ctx.save();
  ctx.translate(w * 0.92, h * 0.255);
  ctx.strokeStyle = black;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.lineTo(0, 27);
  ctx.moveTo(-17, -18);
  ctx.lineTo(-13, 5);
  ctx.lineTo(13, 5);
  ctx.lineTo(17, -18);
  ctx.stroke();

  ctx.strokeStyle = white;
  ctx.lineWidth = 4.4;
  ctx.stroke();
  ctx.restore();
}

function drawCrimsonStrikerSleeve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
  isLeftArm: boolean,
): void {
  const richCrimson = shiftColorHex(opt.primary, 0.48);
  const black = '#07080d';
  const white = opt.accent ?? '#f8fafc';

  drawMicroCottonGrain(ctx, w, h, richCrimson, { isSleeve: true });

  // Matte-black ribbed cuff with vertical knit flutes
  ctx.fillStyle = black;
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  for (let x = 0; x < w; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.075)' : 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, h * 0.84, 3, h * 0.16);
  }

  const cx = w * (isLeftArm ? 0.25 : 0.75);

  // Diagonal black + jagged white cyber lightning band across mid sleeve
  ctx.save();
  ctx.translate(cx, h * 0.45);
  ctx.rotate(isLeftArm ? -0.35 : 0.35);
  ctx.fillStyle = black;
  ctx.fillRect(-w * 0.36, -19, w * 0.72, 38);
  ctx.fillStyle = white;
  ctx.beginPath();
  ctx.moveTo(-48, -10);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-18, 2);
  ctx.lineTo(15, -10);
  ctx.lineTo(46, -10);
  ctx.lineTo(6, 13);
  ctx.lineTo(12, 2);
  ctx.lineTo(-26, 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Upper arm angular cyber shield crest
  ctx.save();
  ctx.translate(cx, h * 0.235);
  ctx.fillStyle = black;
  ctx.beginPath();
  ctx.moveTo(-28, -20);
  ctx.lineTo(28, -20);
  ctx.lineTo(18, 22);
  ctx.lineTo(-20, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = white;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(12, 10);
  ctx.moveTo(10, -10);
  ctx.lineTo(-10, 10);
  ctx.stroke();
  ctx.restore();

  // Forearm vertical black strip with crisp stacked katakana/tech glyphs + wrist shield
  ctx.fillStyle = black;
  ctx.fillRect(cx - 13, h * 0.55, 26, h * 0.29);
  ctx.fillStyle = white;
  for (let i = 0; i < 4; i++) {
    const gy = h * 0.58 + i * 25;
    ctx.fillRect(cx - 8, gy, 16, 3.5);
    ctx.fillRect(cx - 2, gy - 4, 4, 12);
    if (i % 2 === 0) ctx.fillRect(cx + 3, gy + 5, 5, 3);
  }
}

function drawBraidedCordMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cordColor: string,
): void {
  const base = shiftColorHex(cordColor, 0.92);
  const dark = shiftColorHex(cordColor, 0.45);
  const lite = shiftColorHex(cordColor, 1.35, '#ffffff', 0.25);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Diagonal herringbone braided fibers
  for (let y = -w; y < h + w; y += 10) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w * 0.5, y + w * 0.5);
    ctx.lineTo(w, y);
    ctx.stroke();

    ctx.strokeStyle = lite;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y + 4);
    ctx.lineTo(w * 0.5, y + 4 + w * 0.5);
    ctx.lineTo(w, y + 4);
    ctx.stroke();
  }
}

function drawZipperTeethMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tapeColor: string,
  toothColor: string,
): void {
  ctx.fillStyle = tapeColor;
  ctx.fillRect(0, 0, w, h);

  // Stitched side fabric ridges
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(w * 0.14, 0);
  ctx.lineTo(w * 0.14, h);
  ctx.moveTo(w * 0.86, 0);
  ctx.lineTo(w * 0.86, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Beveled 3D shaded interlocking metallic teeth down center track
  const stepY = 9;
  for (let y = 0; y < h; y += stepY) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(w * 0.24, y + 3, w * 0.52, 6);

    const gL = ctx.createLinearGradient(w * 0.26, y, w * 0.54, y + 5);
    gL.addColorStop(0, shiftColorHex(toothColor, 1.35, '#ffffff', 0.45));
    gL.addColorStop(1, shiftColorHex(toothColor, 0.7));
    ctx.fillStyle = gL;
    ctx.fillRect(w * 0.26, y + 1, w * 0.28, 4.5);

    const gR = ctx.createLinearGradient(w * 0.46, y + 5, w * 0.74, y + 9);
    gR.addColorStop(0, shiftColorHex(toothColor, 1.35, '#ffffff', 0.45));
    gR.addColorStop(1, shiftColorHex(toothColor, 0.7));
    ctx.fillStyle = gR;
    ctx.fillRect(w * 0.46, y + 5.5, w * 0.28, 4.5);
  }
}

// ==================== PROCEDURAL TACTILE BUMP & ROUGHNESS MAPS ====================

function createClothBumpMap(role: DesignerPrintRole): THREE.CanvasTexture {
  const isPatch = role === 'denim_crest_patch';
  const isDenim = role.startsWith('denim_crest');
  const isZip = role === 'zipper_teeth';
  const isCord = role === 'braided_cord';
  const isRibbed = role.includes('hoodie') || role.includes('striker');
  const isSleeve = role.includes('sleeve');

  const key = `bump_v3_${isPatch ? 'patch' : isDenim ? 'denim' : isZip ? 'zip' : isCord ? 'cord' : isRibbed ? (isSleeve ? 'ribsl' : 'rib') : 'cot'}`;
  const size = isZip ? 128 : 512;

  return getOrDrawDesignerTexture(
    key,
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      if (isZip) {
        const stepY = 9;
        for (let y = 0; y < h; y += stepY) {
          ctx.fillStyle = '#141414';
          ctx.fillRect(w * 0.24, y + 3, w * 0.52, 6);
          ctx.fillStyle = '#fafafa';
          ctx.fillRect(w * 0.26, y + 1, w * 0.28, 4.5);
          ctx.fillRect(w * 0.46, y + 5.5, w * 0.28, 4.5);
        }
        return;
      }

      if (isCord) {
        for (let y = -w; y < h + w; y += 10) {
          ctx.strokeStyle = '#262626';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w * 0.5, y + w * 0.5);
          ctx.lineTo(w, y);
          ctx.stroke();
          ctx.strokeStyle = '#f0f0f0';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, y + 4);
          ctx.lineTo(w * 0.5, y + 4 + w * 0.5);
          ctx.lineTo(w, y + 4);
          ctx.stroke();
        }
        return;
      }

      if (isDenim) {
        // Pronounced diagonal twill bump
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.5;
        for (let i = -h; i < w + h; i += 5) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + h * 0.85, h);
          ctx.stroke();
        }
        if (isPatch) {
          ctx.strokeStyle = '#181818';
          ctx.lineWidth = 9;
          ctx.strokeRect(w * 0.03, h * 0.03, w * 0.94, h * 0.94);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([10, 5]);
          ctx.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
          ctx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
          ctx.setLineDash([]);
        }
      } else {
        // Cotton / Fleece fine knit weave
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

        if (isRibbed) {
          const bandY = isSleeve ? 0.84 : 0.865;
          for (let x = 0; x < w; x += 7) {
            ctx.fillStyle = x % 14 === 0 ? '#eaeaea' : '#1e1e1e';
            ctx.fillRect(x, h * bandY, 3, h * (1 - bandY));
          }
        }
      }

      // Soft cloth tension crease bump matching diffuse shadows
      paintClothTensionCreases(ctx, w, h, {
        shadowRgba: 'rgba(18,18,18,0.44)',
        highlightRgba: 'rgba(248,248,248,0.42)',
        isSleeve,
        creaseStrength: 1.15,
      });
    },
    false,
  );
}

function resolveDesignerColorMap(
  role: DesignerPrintRole,
  opt: WardrobeColorOption,
): THREE.CanvasTexture {
  const cacheKey = `des_v3_${role}_${opt.id}_${opt.primary}_${opt.secondary ?? ''}_${opt.accent ?? ''}`;
  if (role === 'void_wolf_torso') {
    return getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawVoidWolfPrint(ctx, w, h, opt),
    );
  }
  if (role === 'void_wolf_sleeve_l' || role === 'void_wolf_sleeve_r') {
    return getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawVoidWolfSleeve(ctx, w, h, opt, role === 'void_wolf_sleeve_l'),
    );
  }
  if (role === 'denim_crest_torso') {
    return getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawDenimTorso(ctx, w, h, opt),
    );
  }
  if (role === 'denim_crest_patch') {
    return getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawDenimPatch(ctx, w, h, opt),
    );
  }
  if (role === 'denim_crest_sleeve_l' || role === 'denim_crest_sleeve_r') {
    return getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawDenimSleeve(ctx, w, h, opt, role === 'denim_crest_sleeve_l'),
    );
  }
  if (role === 'purple_zip_torso') {
    return getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawPurpleZipHoodieTorso(ctx, w, h, opt),
    );
  }
  if (role === 'purple_zip_sleeve_l' || role === 'purple_zip_sleeve_r') {
    return getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawPurpleZipSleeve(ctx, w, h, opt, role === 'purple_zip_sleeve_l'),
    );
  }
  if (role === 'crimson_striker_torso') {
    return getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawCrimsonStrikerTorso(ctx, w, h, opt),
    );
  }
  if (role === 'crimson_striker_sleeve_l' || role === 'crimson_striker_sleeve_r') {
    return getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawCrimsonStrikerSleeve(ctx, w, h, opt, role === 'crimson_striker_sleeve_l'),
    );
  }
  if (role === 'inner_white_tee') {
    const innerHex = opt.accent ?? '#f4f6fa';
    const whiteTone =
      opt.id.includes('indigo') || opt.id.includes('denim')
        ? opt.secondary ?? '#f4f6fa'
        : innerHex;
    return getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawInnerWhiteTee(ctx, w, h, opt, whiteTone),
    );
  }
  if (role === 'braided_cord') {
    const cordHex = opt.secondary ?? '#7e22ce';
    return getOrDrawDesignerTexture(cacheKey, 128, 256, (ctx, w, h) =>
      drawBraidedCordMap(ctx, w, h, cordHex),
    );
  }

  const isPurple = opt.secondary === '#7e22ce' || opt.secondary === '#6b21a8';
  const toothHex = isPurple ? '#c084fc' : '#e2e8f0';
  return getOrDrawDesignerTexture(
    `des_zip_v3_${opt.primary}_${opt.secondary ?? ''}_${toothHex}`,
    128,
    512,
    (ctx, w, h) => drawZipperTeethMap(ctx, w, h, '#0b0d14', toothHex),
  );
}

function resolveLuxurySheenColor(opt: WardrobeColorOption, isDenim: boolean): THREE.Color {
  if (isDenim) return new THREE.Color('#233e7a');
  const lum = getHexLuminance(opt.primary);
  if (lum < 0.2) {
    return new THREE.Color(opt.secondary ?? opt.primary).multiplyScalar(0.32);
  }
  return new THREE.Color(opt.primary).multiplyScalar(0.45);
}

/** Creates a luxury PBR fabric material with tactile bump & rich contrast (zero pastel washout) */
export function createDesignerPrintedMaterial(
  role: DesignerPrintRole,
  opt: WardrobeColorOption,
  fabric: 'cotton' | 'denim' | 'fleece',
): THREE.MeshPhysicalMaterial {
  const tex = resolveDesignerColorMap(role, opt);
  const bump = createClothBumpMap(role);

  const isZip = role === 'zipper_teeth';
  const isDenim = fabric === 'denim';
  const isFleece = fabric === 'fleece';

  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: tex,
    bumpMap: bump,
    bumpScale: isZip ? 0.024 : isDenim ? 0.034 : isFleece ? 0.024 : 0.022,
    roughness: isZip ? 0.26 : isDenim ? 0.88 : isFleece ? 0.86 : 0.82,
    metalness: isZip ? 0.78 : 0.02,
    sheen: isZip ? 0 : isFleece ? 0.1 : 0.07,
    sheenRoughness: 0.78,
    sheenColor: resolveLuxurySheenColor(opt, isDenim),
    side: THREE.DoubleSide,
  });

  mat.userData.designerPrintRole = role;
  mat.userData.rebuildDesignerMaterial = (
    std: THREE.MeshStandardMaterial & { sheenColor?: THREE.Color },
    nextOpt: WardrobeColorOption,
  ) => {
    std.color.set('#ffffff');
    std.map = resolveDesignerColorMap(role, nextOpt);
    if (std.sheenColor) {
      std.sheenColor.copy(resolveLuxurySheenColor(nextOpt, isDenim));
    }
  };
  tagWardrobeMaterial(mat, 'top', 'primary', fabric);
  return mat;
}

// ==================== CONFORMAL 3D TAILORING GEOMETRY HELPERS ====================

interface TorsoShellProfile {
  topY: number;
  botY: number;
  topRx: number;
  topRz: number;
  midRx: number;
  midRz: number;
  botRx: number;
  botRz: number;
}

function evalTorsoRadiusAt(
  p: TorsoShellProfile,
  localY: number,
): { rx: number; rz: number; frontBulge: number } {
  const height = Math.max(0.05, p.topY - p.botY);
  const v = THREE.MathUtils.clamp((localY - p.botY) / height, 0, 1);
  const baseRx =
    v < 0.5
      ? THREE.MathUtils.lerp(p.botRx, p.midRx, v * 2)
      : THREE.MathUtils.lerp(p.midRx, p.topRx, (v - 0.5) * 2);
  const baseRz =
    v < 0.5
      ? THREE.MathUtils.lerp(p.botRz, p.midRz, v * 2)
      : THREE.MathUtils.lerp(p.midRz, p.topRz, (v - 0.5) * 2);
  const shoulderT = v > 0.72 ? (v - 0.72) / 0.28 : 0;
  const shoulderEase = Math.pow(shoulderT, 1.8);
  const collarRoll = v > 0.92 ? ((v - 0.92) / 0.08) * 0.08 : 0;
  const rx = baseRx * (1 - shoulderEase * 0.42 - collarRoll);
  const rz = baseRz * (1 - shoulderEase * 0.34 - collarRoll * 0.8);
  const frontBulge =
    v > 0.38 && v < 0.9 ? Math.sin(((v - 0.38) / 0.52) * Math.PI) * 0.015 : 0;
  return { rx, rz, frontBulge };
}

function createConformalClothPatch(
  profile: TorsoShellProfile,
  opts: {
    centerTheta: number;
    centerThetaBot?: number;
    yTop: number;
    yBot: number;
    angSpanTop: number;
    angSpanBot: number;
    thickness: number;
    radialClearance?: number;
    topSlantOffset?: number;
    cols?: number;
    rows?: number;
  },
): THREE.BufferGeometry {
  const cols = opts.cols ?? 10;
  const rows = opts.rows ?? 8;
  const clear = opts.radialClearance ?? 0.002;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const halfAng = THREE.MathUtils.lerp(opts.angSpanBot, opts.angSpanTop, v) * 0.5;
    const centerT = THREE.MathUtils.lerp(opts.centerThetaBot ?? opts.centerTheta, opts.centerTheta, v);
    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const sx = u * 2 - 1;
      const theta = centerT + sx * halfAng;
      const slantedTop = opts.yTop + sx * (opts.topSlantOffset ?? 0);
      const y = THREE.MathUtils.lerp(opts.yBot, slantedTop, v);
      const { rx, rz, frontBulge } = evalTorsoRadiusAt(profile, y);

      const edgeU = Math.max(0, 1 - Math.pow(Math.abs(sx), 3.4));
      const edgeV = Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 3.4));
      const puff = edgeU * edgeV * opts.thickness + clear;

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const px = sinT * (rx + puff);
      let pz = cosT * (rz + puff);
      if (cosT > 0) pz += Math.pow(cosT, 1.8) * frontBulge;

      positions.push(px, y, pz);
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

/** Embossed multi-step domed denim shank button with inner brass/pewter ring */
function createDomedButtonGeometry(radius = 0.0085): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.45, 0.0),
    new THREE.Vector2(radius * 0.96, 0.0018),
    new THREE.Vector2(radius, 0.0044),
    new THREE.Vector2(radius * 0.78, 0.0058),
    new THREE.Vector2(radius * 0.56, 0.0042),
    new THREE.Vector2(radius * 0.34, 0.0052),
    new THREE.Vector2(0.0, 0.0046),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createEyeletGeometry(outerR = 0.0075): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(outerR * 0.46, -0.002),
    new THREE.Vector2(outerR, 0.001),
    new THREE.Vector2(outerR * 0.92, 0.0032),
    new THREE.Vector2(outerR * 0.48, 0.0032),
    new THREE.Vector2(outerR * 0.44, -0.002),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Upright plush streetwear hood cradling nape and clearly visible framing neck from front & 3/4 */
function buildHoodCrescentShell(
  radiusScale: number,
  depthScale: number,
  wallOffset: number,
): THREE.BufferGeometry {
  const segU = 26;
  const segV = 15;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const foldArc = v * Math.PI * 0.92;
    const baseY =
      0.148 +
      Math.sin(foldArc) * 0.072 * radiusScale -
      Math.pow(v, 1.9) * 0.045 * depthScale;
    const backOffsetZ = -Math.sin(foldArc * 0.9) * 0.076 * depthScale - wallOffset;
    const arcRx = (0.094 + Math.sin(v * Math.PI * 0.8) * 0.036) * radiusScale + wallOffset;
    const arcRz = (0.088 + Math.sin(v * Math.PI * 0.72) * 0.028) * radiusScale + wallOffset;
    const openSpread = THREE.MathUtils.lerp(0.24, 0.56, Math.pow(v, 0.85));

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = openSpread + u * (Math.PI * 2 - openSpread * 2);
      const ripple = Math.sin(theta * 6 + v * 3.5) * 0.005 * Math.sin(v * Math.PI);
      const px = Math.sin(theta) * (arcRx + ripple);
      const pz = Math.cos(theta) * (arcRz + ripple) * 0.72 + backOffsetZ - 0.008;
      const py = baseY + Math.cos(theta) * 0.011;
      positions.push(px, py, pz);
      uvs.push(u, 1 - v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Tailored crisp spread collar wrapping neckband and folding down onto front lapels (denim jacket) */
function buildSpreadDenimCollar(parent: THREE.Object3D, mat: THREE.Material): void {
  const segU = 22;
  const segV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const isFold = v > 0.45;
    const fT = isFold ? (v - 0.45) / 0.55 : 0;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = 0.28 + u * (Math.PI * 2 - 0.56);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const neckRx = 0.072 + fT * 0.036;
      const neckRz = 0.072 + fT * 0.03;
      const standY = 0.148 + Math.min(v, 0.45) * 0.088;
      const foldDrop = fT * 0.038 + (cosT > 0 ? cosT * fT * 0.022 : 0);
      const px = sinT * neckRx;
      const pz = cosT * neckRz - 0.004;
      const py = standY - foldDrop;
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }
  const collarGeo = new THREE.BufferGeometry();
  collarGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  collarGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  collarGeo.setIndex(indices);
  collarGeo.computeVertexNormals();
  addGarmentMesh(parent, collarGeo, mat);
}

function buildTwoLayerStreetHood(
  parent: THREE.Object3D,
  outerMat: THREE.Material,
  innerLiningMat: THREE.Material,
  cordMat: THREE.Material,
  metalMat: THREE.Material,
  profile: TorsoShellProfile,
  opts?: { scale?: number },
): void {
  const s = opts?.scale ?? 1.05;

  const outerShell = buildHoodCrescentShell(s, s * 0.96, 0.008);
  addGarmentMesh(parent, outerShell, outerMat);

  const innerShell = buildHoodCrescentShell(s * 0.95, s * 0.9, 0.001);
  addGarmentMesh(parent, innerShell, innerLiningMat, [0, 0.005, 0.007]);

  // Plush folded inner hood rim framing both sides & nape cleanly with wide open front throat
  const hoodRimArc = Math.PI * 1.44;
  const hoodRimRotZ = 1.5 * Math.PI - hoodRimArc * 0.5; // Center solid rim at -Z back, leaving +Z front wide open
  const brimRoll = new THREE.TorusGeometry(0.088 * s, 0.017 * s, 12, 26, hoodRimArc);
  addGarmentMesh(
    parent,
    brimRoll,
    innerLiningMat,
    [0, 0.164, -0.014],
    [Math.PI / 2 + 0.12, 0, hoodRimRotZ],
  );
  const outerPiping = new THREE.TorusGeometry(0.098 * s, 0.011 * s, 10, 26, hoodRimArc);
  addGarmentMesh(
    parent,
    outerPiping,
    outerMat,
    [0, 0.16, -0.019],
    [Math.PI / 2 + 0.12, 0, hoodRimRotZ],
  );

  // Grommet eyelets + conformal herringbone braided drawstrings draping cleanly over chest
  const eyeletGeo = createEyeletGeometry(0.0068);
  const { rz: frontNeckZ, frontBulge } = evalTorsoRadiusAt(profile, 0.146);
  const startZ = frontNeckZ + frontBulge * 0.85 + 0.014;

  const ptAtChest = (x: number, y: number, extraZ: number) => {
    const { rz, frontBulge: fb } = evalTorsoRadiusAt(profile, y);
    return new THREE.Vector3(x, y, rz + fb * 0.9 + extraZ);
  };

  [-1, 1].forEach((side) => {
    const ex = side * 0.036;
    addGarmentMesh(parent, eyeletGeo, metalMat, [ex, 0.146, startZ], [-0.22, side * 0.28, 0]);

    const p0 = new THREE.Vector3(ex, 0.146, startZ + 0.002);
    const p1 = ptAtChest(ex * 1.12, 0.105, 0.016);
    const p2 = ptAtChest(ex * 1.18, 0.052, 0.018);
    const p3 = ptAtChest(ex * 1.14 + side * 0.004, 0.004, 0.015);

    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const cordGeo = new THREE.TubeGeometry(curve, 18, 0.0044, 9, false);
    addGarmentMesh(parent, cordGeo, cordMat);

    const knot = new THREE.SphereGeometry(0.0064, 10, 8);
    addGarmentMesh(parent, knot, cordMat, [p3.x, p3.y + 0.011, p3.z + 0.001]);
    const aglet = new THREE.CylinderGeometry(0.0042, 0.0036, 0.018, 10);
    addGarmentMesh(
      parent,
      aglet,
      metalMat,
      [p3.x, p3.y - 0.008, p3.z - 0.001],
      [0.06, 0, -side * 0.04],
    );
  });
}

/** Builds gleaming sculpted Cuban-link chrome neck chain sitting cleanly in front of inner white tee */
function buildNeckSilverChain(
  parent: THREE.Object3D,
  metalMat: THREE.Material,
  innerProfile: TorsoShellProfile,
): void {
  const ptAt = (theta: number, y: number, extraR: number) => {
    const { rx, rz, frontBulge } = evalTorsoRadiusAt(innerProfile, y);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const px = sinT * (rx + extraR);
    let pz = cosT * (rz + extraR);
    if (cosT > 0) pz += Math.pow(cosT, 1.8) * frontBulge;
    return new THREE.Vector3(px, y, pz);
  };

  const curve = new THREE.CatmullRomCurve3(
    [
      ptAt(Math.PI, 0.17, 0.008),
      ptAt(Math.PI * 0.62, 0.16, 0.009),
      ptAt(0.55, 0.141, 0.011),
      ptAt(0, 0.121, 0.014),
      ptAt(-0.55, 0.141, 0.011),
      ptAt(-Math.PI * 0.62, 0.16, 0.009),
    ],
    true,
  );
  const coreGeo = new THREE.TubeGeometry(curve, 38, 0.0028, 6, true);
  addGarmentMesh(parent, coreGeo, metalMat);

  // 28 interlocking angled brushed-chrome curb links catching studio key light
  const linkGeo = new THREE.TorusGeometry(0.0052, 0.0018, 6, 10);
  const up = new THREE.Vector3(0, 1, 0);
  const totalLinks = 28;
  for (let i = 0; i < totalLinks; i++) {
    const t = i / totalLinks;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const linkMesh = new THREE.Mesh(linkGeo, metalMat);
    linkMesh.position.copy(pt);
    linkMesh.quaternion.setFromUnitVectors(up, tangent);
    linkMesh.rotateOnAxis(tangent, (i % 2 === 0 ? 1 : -1) * 0.58);
    linkMesh.castShadow = true;
    parent.add(linkMesh);
  }
}

function buildRealisticZipperFront(
  parent: THREE.Object3D,
  profile: TorsoShellProfile,
  opt: WardrobeColorOption,
  metalMat: THREE.Material,
  opts: {
    openAngle: number;
    yTop: number;
    yBot: number;
    sliderY: number;
    zipClosedBelowY?: number;
  },
): void {
  const zipTapeMat = createDesignerPrintedMaterial('zipper_teeth', opt, 'cotton');
  zipTapeMat.userData.designerPrintRole = 'zipper_teeth';

  const splitY = opts.zipClosedBelowY ?? opts.yBot;

  if (opts.yTop > splitY + 0.02) {
    [-1, 1].forEach((side) => {
      const track = createConformalClothPatch(profile, {
        centerTheta: side * (opts.openAngle - 0.01),
        yTop: opts.yTop,
        yBot: splitY,
        angSpanTop: 0.048,
        angSpanBot: 0.048,
        thickness: 0.0045,
        radialClearance: 0.0055,
        cols: 3,
        rows: 10,
      });
      addGarmentMesh(parent, track, zipTapeMat);
    });
  }

  if (splitY > opts.yBot + 0.02) {
    const centerTrack = createConformalClothPatch(profile, {
      centerTheta: 0,
      yTop: splitY + 0.012,
      yBot: opts.yBot,
      angSpanTop: 0.058,
      angSpanBot: 0.058,
      thickness: 0.0055,
      radialClearance: 0.006,
      cols: 3,
      rows: 10,
    });
    addGarmentMesh(parent, centerTrack, zipTapeMat);
  }

  const sTheta = opts.zipClosedBelowY !== undefined ? 0 : opts.openAngle - 0.01;
  const { rx, rz, frontBulge } = evalTorsoRadiusAt(profile, opts.sliderY);
  const sx = Math.sin(sTheta) * (rx + 0.01);
  const sz = Math.cos(sTheta) * (rz + 0.01) + Math.pow(Math.cos(sTheta), 1.8) * frontBulge;

  const sliderShape = new THREE.Shape();
  sliderShape.moveTo(-0.0075, 0.0105);
  sliderShape.lineTo(0.0075, 0.0105);
  sliderShape.lineTo(0.006, -0.0095);
  sliderShape.lineTo(-0.006, -0.0095);
  sliderShape.closePath();
  const sliderGeo = new THREE.ExtrudeGeometry(sliderShape, {
    depth: 0.0072,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0016,
    bevelSegments: 2,
  });
  addGarmentMesh(parent, sliderGeo, metalMat, [sx, opts.sliderY, sz], [0, sTheta, 0]);

  const tabShape = new THREE.Shape();
  tabShape.moveTo(-0.004, 0);
  tabShape.lineTo(0.004, 0);
  tabShape.lineTo(0.0048, -0.023);
  tabShape.quadraticCurveTo(0, -0.028, -0.0048, -0.023);
  tabShape.closePath();
  const tabGeo = new THREE.ExtrudeGeometry(tabShape, {
    depth: 0.0024,
    bevelEnabled: true,
    bevelThickness: 0.0009,
    bevelSize: 0.0009,
    bevelSegments: 2,
  });
  addGarmentMesh(
    parent,
    tabGeo,
    metalMat,
    [sx, opts.sliderY - 0.006, sz + 0.0085],
    [0.18, sTheta, 0],
  );
}

function buildDesignerTorsoAndSleeves(
  rig: HumanoidSkeletonRig,
  torsoMat: THREE.Material,
  sleeveMatL: THREE.Material,
  sleeveMatR: THREE.Material,
  shellOpts: TorsoShellProfile & {
    openFrontAngle?: number;
    zipClosedBelowY?: number;
    sineAmp?: number;
    noiseAmp?: number;
    thetaOffset?: number;
    pleatCount?: number;
    disableHemWave?: boolean;
  },
  sleeveKind: 'short' | 'elbow' | 'long',
  oversize: number,
  foldAmp: number,
  options?: {
    cuffMat?: THREE.Material;
    buttonedCuffMetal?: THREE.Material;
  },
): void {
  const bIdx = rig.boneIndex;
  const root = getSkeletonRoot(rig);
  const gap = shellOpts.openFrontAngle ?? 0;
  const height = shellOpts.topY - shellOpts.botY;
  const segsH = 18;
  const rings: LoftRing[] = [];

  for (let iy = 0; iy <= segsH; iy++) {
    const v = iy / segsH;
    const localY = shellOpts.botY + v * height;
    const worldY = CHEST_WORLD_Y + localY;
    const { rx, rz, frontBulge } = evalTorsoRadiusAt(shellOpts, localY);

    let ringGap = gap;
    if (gap > 0.01 && shellOpts.zipClosedBelowY !== undefined) {
      const tOpen = THREE.MathUtils.clamp((localY - shellOpts.zipClosedBelowY) / 0.045, 0, 1);
      ringGap = THREE.MathUtils.lerp(0.014, gap, tOpen);
    }

    rings.push({
      x: 0,
      y: worldY,
      z: 0,
      rx,
      rz,
      frontBulge,
      pleatAmp: (shellOpts.sineAmp ?? 0.005) * (1 - v * 0.45),
      pleatCount: shellOpts.pleatCount ?? 7,
      frontGapHalfAngle: ringGap,
      weights: getTorsoWeightsForWorldY(bIdx, worldY),
    });
  }

  const geo = createLoftedSkinnedGeometry(rings, {
    radialSegments: 34,
    hemThickness: gap > 0.01 || shellOpts.disableHemWave ? 0 : 0.01,
    hemDepth: 0.014,
    thetaOffset: shellOpts.thetaOffset,
  });
  const pos = geo.attributes.position;
  const nAmp = shellOpts.noiseAmp ?? 0.0022;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.02) continue;
    const topPin = THREE.MathUtils.clamp(
      (CHEST_WORLD_Y + shellOpts.topY - y) / Math.max(0.05, height),
      0,
      1,
    );
    const theta = Math.atan2(x, z);
    const wave =
      Math.sin(theta * 5 + y * 9) * nAmp * 0.65 +
      Math.cos(theta * 3 - y * 6) * nAmp * 0.35;
    const hemWaveY =
      gap < 0.01 && !shellOpts.disableHemWave
        ? Math.sin(theta * 4 + 0.6) * 0.0028 * topPin
        : 0;
    const factor = 1 + (wave * topPin) / r;
    pos.setXYZ(i, x * factor, y + hemWaveY, z * factor);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  root.add(bindMeshToSkeleton(geo, torsoMat, rig, true));

  const cuffMat = options?.cuffMat;
  const cuffButtonGeo = options?.buttonedCuffMetal ? createDomedButtonGeometry(0.0064) : null;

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
    const isShort = sleeveKind === 'short' || sleeveKind === 'elbow';
    const endY =
      sleeveKind === 'short'
        ? uaY - 0.145
        : sleeveKind === 'elbow'
          ? elY + 0.015
          : wrY + 0.008;

    const sRings: LoftRing[] = [
      {
        x: THREE.MathUtils.lerp(shX, armX, 0.2),
        y: armTopY + 0.01,
        z: 0,
        rx: rTop * 0.96,
        rz: rTop * 0.98,
        weights: [
          [bIdx.Chest, 0.78],
          [bSh, 0.22],
        ],
      },
      {
        x: THREE.MathUtils.lerp(shX, armX, 0.74),
        y: uaY + 0.026,
        z: 0,
        rx: rTop * 1.04,
        rz: rTop * 1.08,
        weights: [
          [bIdx.Chest, 0.25],
          [bSh, 0.45],
          [bUa, 0.3],
        ],
      },
      {
        x: armX,
        y: uaY - 0.008,
        z: 0,
        rx: rTop * 1.06,
        rz: rTop * 1.08,
        pleatAmp: foldAmp * 0.35,
        pleatCount: 6,
        weights: [
          [bSh, 0.25],
          [bUa, 0.75],
        ],
      },
    ];

    if (isShort) {
      const rBot = 0.058 * oversize;
      sRings.push(
        {
          x: armX,
          y: (uaY + endY) * 0.5,
          z: 0,
          rx: rTop * 1.03,
          rz: rTop * 1.05,
          pleatAmp: foldAmp * 0.55,
          pleatCount: 7,
          weights: [[bUa, 1]],
        },
        {
          x: armX,
          y: endY,
          z: 0,
          rx: rBot,
          rz: rBot,
          pleatAmp: foldAmp * 0.6,
          pleatCount: 7,
          weights: [[bUa, 1]],
        },
      );
    } else {
      const rElbow = 0.052 * oversize;
      const rWrist = 0.042 * oversize;
      // Add subtle natural elbow stack ripples so sleeves look softly tailored instead of plain tubes
      sRings.push(
        {
          x: armX,
          y: (uaY + elY) * 0.5,
          z: 0,
          rx: rTop * 0.98,
          rz: rTop * 1.0,
          pleatAmp: foldAmp * 0.5,
          pleatCount: 6,
          weights: [[bUa, 1]],
        },
        {
          x: armX,
          y: elY + 0.036,
          z: 0,
          rx: rElbow * 1.07,
          rz: rElbow * 1.09,
          pleatAmp: foldAmp * 0.95,
          pleatCount: 8,
          weights: [
            [bUa, 0.68],
            [bLa, 0.32],
          ],
        },
        {
          x: armX,
          y: elY + 0.008,
          z: -0.003,
          rx: rElbow * 0.98,
          rz: rElbow * 1.02,
          pleatAmp: foldAmp * 0.8,
          pleatCount: 8,
          weights: [
            [bUa, 0.48],
            [bLa, 0.52],
          ],
        },
        {
          x: armX,
          y: elY - 0.024,
          z: 0,
          rx: rElbow * 1.05,
          rz: rElbow * 1.07,
          pleatAmp: foldAmp * 0.85,
          pleatCount: 7,
          weights: [
            [bUa, 0.32],
            [bLa, 0.68],
          ],
        },
        {
          x: armX,
          y: (elY + wrY) * 0.5,
          z: 0,
          rx: THREE.MathUtils.lerp(rElbow, rWrist, 0.5),
          rz: THREE.MathUtils.lerp(rElbow, rWrist, 0.5),
          pleatAmp: foldAmp * 0.7,
          pleatCount: 7,
          weights: [[bLa, 1]],
        },
        {
          x: armX,
          y: endY + 0.028,
          z: 0,
          rx: rWrist * 1.09,
          rz: rWrist * 1.09,
          pleatAmp: foldAmp * 0.55,
          pleatCount: 8,
          weights: [
            [bLa, 0.85],
            [bHa, 0.15],
          ],
        },
        {
          x: armX,
          y: endY,
          z: 0,
          rx: rWrist * (cuffMat ? 0.95 : 0.98),
          rz: rWrist * (cuffMat ? 0.95 : 0.98),
          weights: [
            [bLa, 0.72],
            [bHa, 0.28],
          ],
        },
      );
    }

    const sGeo = createLoftedSkinnedGeometry(sRings, {
      radialSegments: 22,
      hemThickness: 0.01,
      hemDepth: 0.012,
    });
    const sUv = sGeo.attributes.uv;
    const sUv2 = sGeo.attributes.uv2;
    for (let i = 0; i < sUv.count; i++) {
      const flippedV = 1 - sUv.getY(i);
      sUv.setY(i, flippedV);
      if (sUv2) sUv2.setY(i, flippedV);
    }
    sUv.needsUpdate = true;
    if (sUv2) sUv2.needsUpdate = true;

    const sMat = side === 1 ? sleeveMatL : sleeveMatR;
    root.add(bindMeshToSkeleton(sGeo, sMat, rig, true));

    if (!isShort && cuffMat) {
      const rCuff = 0.041 * oversize;
      const cuffGeo = createLoftedSkinnedGeometry(
        [
          {
            x: armX,
            y: endY + 0.046,
            z: 0,
            rx: rCuff * 1.07,
            rz: rCuff * 1.07,
            weights: [
              [bLa, 0.86],
              [bHa, 0.14],
            ],
          },
          {
            x: armX,
            y: endY + 0.002,
            z: 0,
            rx: rCuff * 1.03,
            rz: rCuff * 1.03,
            weights: [
              [bLa, 0.68],
              [bHa, 0.32],
            ],
          },
        ],
        { radialSegments: 18, hemThickness: 0.009, hemDepth: 0.008 },
      );
      root.add(bindMeshToSkeleton(cuffGeo, cuffMat, rig, true));
    }

    // Flush twin wrist cuff shank buttons seated cleanly on cylinder surface
    if (!isShort && cuffButtonGeo && options?.buttonedCuffMetal) {
      const bMetal = options.buttonedCuffMetal;
      const bone = side === 1 ? rig.leftLowerArm : rig.rightLowerArm;
      const localWristY = endY - elY;
      const rSurf = 0.041 * oversize * 1.045;
      [-0.26, 0.22].forEach((angOffset, idx) => {
        const theta = (side * Math.PI) / 2 + angOffset;
        const bx = Math.sin(theta) * rSurf;
        const bz = Math.cos(theta) * rSurf;
        const by = localWristY + (idx === 0 ? 0.031 : 0.014);
        addGarmentMesh(bone, cuffButtonGeo, bMetal, [bx, by, bz], [0, theta, 0]);
      });
    }
  });
}

// ==================== PUBLIC BUILDER FOR THE 4 DESIGNER GARMENTS ====================

export function buildDesignerTopGarment(
  id: DesignerTopId,
  rig: HumanoidSkeletonRig,
  colOpt: WardrobeColorOption,
  _clothManager: ClothSimulationManager,
  _colliders: ClothBodyCollider[],
  dims: {
    baseTopY: number;
    chestRx: number;
    chestRz: number;
    hipRx: number;
    hipRz: number;
    topFit: number;
  },
): void {
  const { baseTopY, chestRx, chestRz, hipRx, hipRz, topFit } = dims;
  // Bright brushed chrome metal hardware catching RoomEnvironment specular reflections cleanly
  const silverMetalMat = createWardrobeFabricMaterial(
    { id: 'sil_chrome', labelAr: '', primary: '#e2e8f0' },
    'metal',
  );
  (silverMetalMat as THREE.MeshPhysicalMaterial).metalness = 0.94;
  (silverMetalMat as THREE.MeshPhysicalMaterial).roughness = 0.14;

  // ---------- 1. VOID // 04 Oversized Cyber Wolf Graphic Tee ----------
  if (id === 'void_wolf_tee') {
    const torsoMat = createDesignerPrintedMaterial('void_wolf_torso', colOpt, 'cotton');
    const sleeveL = createDesignerPrintedMaterial('void_wolf_sleeve_l', colOpt, 'cotton');
    const sleeveR = createDesignerPrintedMaterial('void_wolf_sleeve_r', colOpt, 'cotton');

    const profile: TorsoShellProfile = {
      topY: baseTopY - 0.004,
      botY: -0.34,
      topRx: chestRx * 1.2,
      topRz: chestRz * 1.2,
      midRx: chestRx * 1.24,
      midRz: chestRz * 1.24,
      botRx: hipRx * 1.32,
      botRz: hipRz * 1.28,
    };

    buildDesignerTorsoAndSleeves(
      rig,
      torsoMat,
      sleeveL,
      sleeveR,
      {
        ...profile,
        sineAmp: 0.0085,
        noiseAmp: 0.0018,
        pleatCount: 9,
        thetaOffset: Math.PI,
      },
      'elbow',
      1.26 * topFit,
      0.007,
    );

    const collarMat = tagWardrobeMaterial(
      createWardrobeFabricMaterial(
        { id: 'col', labelAr: '', primary: shiftColorHex(colOpt.primary, 0.92, '#dbe4f0', 0.14) },
        'cotton',
      ),
      'top',
      'primary',
      'cotton',
    );
    const crewCollar = new THREE.TorusGeometry(0.084 * topFit, 0.016, 14, 28);
    addGarmentMesh(rig.chest, crewCollar, collarMat, [0, 0.16, 0.004], [Math.PI / 2 + 0.16, 0, 0]);
    return;
  }

  // ---------- 2. Vintage Washed Indigo Denim Crest Jacket ----------
  if (id === 'denim_crest_jacket') {
    const innerTeeMat = createDesignerPrintedMaterial('inner_white_tee', colOpt, 'cotton');
    const denimMat = createDesignerPrintedMaterial('denim_crest_torso', colOpt, 'denim');
    const denimPatchMat = createDesignerPrintedMaterial('denim_crest_patch', colOpt, 'denim');
    const sleeveL = createDesignerPrintedMaterial('denim_crest_sleeve_l', colOpt, 'denim');
    const sleeveR = createDesignerPrintedMaterial('denim_crest_sleeve_r', colOpt, 'denim');

    const innerProfile: TorsoShellProfile = {
      topY: baseTopY - 0.012,
      botY: -0.272,
      topRx: chestRx * 0.94,
      topRz: chestRz * 0.94,
      midRx: chestRx * 0.96,
      midRz: chestRz * 0.96,
      botRx: hipRx * 1.18,
      botRz: hipRz * 1.14,
    };
    buildDesignerTorsoAndSleeves(
      rig,
      innerTeeMat,
      innerTeeMat,
      innerTeeMat,
      {
        ...innerProfile,
        sineAmp: 0.005,
        noiseAmp: 0.0016,
        thetaOffset: Math.PI,
        disableHemWave: true,
      },
      'short',
      0.92 * topFit,
      0.003,
    );
    const innerCollar = new THREE.TorusGeometry(0.076 * topFit, 0.011, 10, 24);
    addGarmentMesh(rig.chest, innerCollar, innerTeeMat, [0, 0.16, 0.004], [Math.PI / 2 + 0.15, 0, 0]);
    buildNeckSilverChain(rig.chest, silverMetalMat, innerProfile);

    const profile: TorsoShellProfile = {
      topY: baseTopY + 0.006,
      botY: -0.295,
      topRx: chestRx * 1.16,
      topRz: chestRz * 1.16,
      midRx: chestRx * 1.19,
      midRz: chestRz * 1.19,
      botRx: hipRx * 1.25,
      botRz: hipRz * 1.23,
    };
    const openAngle = 0.34;
    buildDesignerTorsoAndSleeves(
      rig,
      denimMat,
      sleeveL,
      sleeveR,
      { ...profile, openFrontAngle: openAngle, sineAmp: 0.005, noiseAmp: 0.0022 },
      'long',
      1.21 * topFit,
      0.006,
      {
        cuffMat: denimPatchMat,
        buttonedCuffMetal: silverMetalMat,
      },
    );

    buildSpreadDenimCollar(rig.chest, denimPatchMat);
    [-1, 1].forEach((side) => {
      const lapelGeo = createConformalClothPatch(profile, {
        centerTheta: side * (openAngle + 0.15),
        yTop: 0.158,
        yBot: 0.04,
        angSpanTop: 0.3,
        angSpanBot: 0.15,
        thickness: 0.01,
        radialClearance: 0.0025,
        topSlantOffset: side * -0.018,
        cols: 6,
        rows: 7,
      });
      addGarmentMesh(rig.chest, lapelGeo, denimPatchMat);
    });

    const buttonGeo = createDomedButtonGeometry(0.0086);
    [-1, 1].forEach((side) => {
      const pocketTheta = side * (openAngle + 0.36);
      const chestBag = createConformalClothPatch(profile, {
        centerTheta: pocketTheta,
        yTop: 0.044,
        yBot: -0.034,
        angSpanTop: 0.36,
        angSpanBot: 0.32,
        thickness: 0.009,
        radialClearance: 0.001,
        cols: 7,
        rows: 6,
      });
      const chestFlap = createConformalClothPatch(profile, {
        centerTheta: pocketTheta,
        yTop: 0.048,
        yBot: 0.014,
        angSpanTop: 0.39,
        angSpanBot: 0.34,
        thickness: 0.014,
        radialClearance: 0.0035,
        cols: 7,
        rows: 4,
      });
      addGarmentMesh(rig.chest, chestBag, denimPatchMat);
      addGarmentMesh(rig.chest, chestFlap, denimPatchMat);

      const { rx: crx, rz: crz, frontBulge: cfb } = evalTorsoRadiusAt(profile, 0.028);
      addGarmentMesh(
        rig.chest,
        buttonGeo,
        silverMetalMat,
        [
          Math.sin(pocketTheta) * (crx + 0.017),
          0.028,
          Math.cos(pocketTheta) * (crz + 0.017) + Math.pow(Math.cos(pocketTheta), 1.8) * cfb,
        ],
        [0, pocketTheta, 0],
      );

      const hipTheta = side * (openAngle + 0.42);
      const hipBag = createConformalClothPatch(profile, {
        centerTheta: hipTheta,
        yTop: -0.115,
        yBot: -0.225,
        angSpanTop: 0.42,
        angSpanBot: 0.38,
        thickness: 0.01,
        radialClearance: 0.001,
        cols: 7,
        rows: 6,
      });
      const hipFlap = createConformalClothPatch(profile, {
        centerTheta: hipTheta,
        yTop: -0.112,
        yBot: -0.148,
        angSpanTop: 0.44,
        angSpanBot: 0.4,
        thickness: 0.015,
        radialClearance: 0.0035,
        cols: 7,
        rows: 4,
      });
      addGarmentMesh(rig.chest, hipBag, denimPatchMat);
      addGarmentMesh(rig.chest, hipFlap, denimPatchMat);

      const { rx: hrx, rz: hrz } = evalTorsoRadiusAt(profile, -0.132);
      addGarmentMesh(
        rig.chest,
        buttonGeo,
        silverMetalMat,
        [Math.sin(hipTheta) * (hrx + 0.018), -0.132, Math.cos(hipTheta) * (hrz + 0.018)],
        [0, hipTheta, 0],
      );
    });

    // Front button placket strip + 5 embossed brushed-silver shank buttons
    const placketStrip = createConformalClothPatch(profile, {
      centerTheta: -(openAngle + 0.06),
      yTop: 0.06,
      yBot: -0.29,
      angSpanTop: 0.11,
      angSpanBot: 0.11,
      thickness: 0.005,
      radialClearance: 0.002,
      cols: 3,
      rows: 10,
    });
    addGarmentMesh(rig.chest, placketStrip, denimPatchMat);

    [0.04, -0.04, -0.12, -0.2, -0.27].forEach((by) => {
      const btnTheta = -(openAngle + 0.06);
      const { rx, rz, frontBulge } = evalTorsoRadiusAt(profile, by);
      addGarmentMesh(
        rig.chest,
        buttonGeo,
        silverMetalMat,
        [
          Math.sin(btnTheta) * (rx + 0.009),
          by,
          Math.cos(btnTheta) * (rz + 0.009) + Math.pow(Math.cos(btnTheta), 1.8) * frontBulge,
        ],
        [0, btnTheta, 0],
      );
    });
    return;
  }

  // ---------- 3. Obsidian & Neon-Violet Velvet Fleece Zip Hoodie ----------
  if (id === 'purple_zip_hoodie') {
    const innerTeeMat = createDesignerPrintedMaterial('inner_white_tee', colOpt, 'cotton');
    const hoodieMat = createDesignerPrintedMaterial('purple_zip_torso', colOpt, 'fleece');
    const sleeveL = createDesignerPrintedMaterial('purple_zip_sleeve_l', colOpt, 'fleece');
    const sleeveR = createDesignerPrintedMaterial('purple_zip_sleeve_r', colOpt, 'fleece');
    const cordMat = createDesignerPrintedMaterial('braided_cord', colOpt, 'cotton');
    const purpleTrimMat = tagWardrobeMaterial(
      createWardrobeFabricMaterial(
        { id: 'lining', labelAr: '', primary: colOpt.secondary ?? '#7e22ce' },
        'fleece',
      ),
      'top',
      'secondary',
      'fleece',
    );
    (purpleTrimMat as THREE.MeshPhysicalMaterial).sheen = 0.12;

    const innerProfile: TorsoShellProfile = {
      topY: baseTopY - 0.012,
      botY: -0.272,
      topRx: chestRx * 0.94,
      topRz: chestRz * 0.94,
      midRx: chestRx * 0.96,
      midRz: chestRz * 0.96,
      botRx: hipRx * 1.18,
      botRz: hipRz * 1.14,
    };
    buildDesignerTorsoAndSleeves(
      rig,
      innerTeeMat,
      innerTeeMat,
      innerTeeMat,
      {
        ...innerProfile,
        sineAmp: 0.005,
        noiseAmp: 0.0016,
        thetaOffset: Math.PI,
        disableHemWave: true,
      },
      'short',
      0.92 * topFit,
      0.003,
    );
    const innerCollar = new THREE.TorusGeometry(0.076 * topFit, 0.011, 10, 22);
    addGarmentMesh(rig.chest, innerCollar, innerTeeMat, [0, 0.16, 0.004], [Math.PI / 2 + 0.15, 0, 0]);

    const profile: TorsoShellProfile = {
      topY: baseTopY + 0.012,
      botY: -0.295,
      topRx: chestRx * 1.21,
      topRz: chestRz * 1.21,
      midRx: chestRx * 1.25,
      midRz: chestRz * 1.25,
      botRx: hipRx * 1.25,
      botRz: hipRz * 1.24,
    };
    const openAngle = 0.28;
    buildDesignerTorsoAndSleeves(
      rig,
      hoodieMat,
      sleeveL,
      sleeveR,
      { ...profile, openFrontAngle: openAngle, sineAmp: 0.0055, noiseAmp: 0.0022 },
      'long',
      1.26 * topFit,
      0.0065,
    );

    buildTwoLayerStreetHood(
      rig.chest,
      hoodieMat,
      purpleTrimMat,
      cordMat,
      silverMetalMat,
      profile,
      { scale: 1.07 },
    );

    buildRealisticZipperFront(rig.chest, profile, colOpt, silverMetalMat, {
      openAngle,
      yTop: 0.145,
      yBot: -0.275,
      sliderY: -0.22,
    });

    [-1, 1].forEach((side) => {
      const pTheta = side * (openAngle + 0.44);
      const weltLip = createConformalClothPatch(profile, {
        centerTheta: pTheta,
        yTop: -0.135,
        yBot: -0.235,
        angSpanTop: 0.11,
        angSpanBot: 0.11,
        thickness: 0.009,
        radialClearance: 0.003,
        topSlantOffset: side * -0.015,
        cols: 4,
        rows: 7,
      });
      addGarmentMesh(rig.chest, weltLip, purpleTrimMat);
    });
    return;
  }

  // ---------- 4. Deep Crimson V-Striker Cyber Zip Jacket ----------
  const innerTeeMat = createDesignerPrintedMaterial('inner_white_tee', colOpt, 'cotton');
  const redMat = createDesignerPrintedMaterial('crimson_striker_torso', colOpt, 'cotton');
  const sleeveL = createDesignerPrintedMaterial('crimson_striker_sleeve_l', colOpt, 'cotton');
  const sleeveR = createDesignerPrintedMaterial('crimson_striker_sleeve_r', colOpt, 'cotton');
  const cordMat = createDesignerPrintedMaterial('braided_cord', colOpt, 'cotton');
  const blackPanelMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(
      { id: 'blk', labelAr: '', primary: '#07080d' },
      'cotton',
    ),
    'top',
    'secondary',
    'cotton',
  );
  (blackPanelMat as THREE.MeshPhysicalMaterial).roughness = 0.56;

  const innerProfile: TorsoShellProfile = {
    topY: baseTopY - 0.012,
    botY: -0.255,
    topRx: chestRx * 0.94,
    topRz: chestRz * 0.94,
    midRx: chestRx * 0.96,
    midRz: chestRz * 0.96,
    botRx: hipRx * 1.12,
    botRz: hipRz * 1.09,
  };
  buildDesignerTorsoAndSleeves(
    rig,
    innerTeeMat,
    innerTeeMat,
    innerTeeMat,
    {
      ...innerProfile,
      sineAmp: 0.004,
      noiseAmp: 0.0014,
      thetaOffset: Math.PI,
      disableHemWave: true,
    },
    'short',
    0.92 * topFit,
    0.003,
  );
  const innerCollar = new THREE.TorusGeometry(0.076 * topFit, 0.011, 10, 22);
  addGarmentMesh(rig.chest, innerCollar, innerTeeMat, [0, 0.16, 0.004], [Math.PI / 2 + 0.15, 0, 0]);
  buildNeckSilverChain(rig.chest, silverMetalMat, innerProfile);

  const profile: TorsoShellProfile = {
    topY: baseTopY + 0.01,
    botY: -0.295,
    topRx: chestRx * 1.19,
    topRz: chestRz * 1.19,
    midRx: chestRx * 1.22,
    midRz: chestRz * 1.22,
    botRx: hipRx * 1.24,
    botRz: hipRz * 1.22,
  };
  const openAngle = 0.24;
  const zipJoinY = -0.02;
  buildDesignerTorsoAndSleeves(
    rig,
    redMat,
    sleeveL,
    sleeveR,
    {
      ...profile,
      openFrontAngle: openAngle,
      zipClosedBelowY: zipJoinY,
      sineAmp: 0.005,
      noiseAmp: 0.0022,
    },
    'long',
    1.22 * topFit,
    0.0065,
  );

  buildTwoLayerStreetHood(
    rig.chest,
    redMat,
    blackPanelMat,
    cordMat,
    silverMetalMat,
    profile,
    { scale: 1.06 },
  );

  // Tapered black chest lapel trim flowing cleanly into the central zipper seam
  [-1, 1].forEach((side) => {
    const chestTrim = createConformalClothPatch(profile, {
      centerTheta: side * (openAngle + 0.045),
      centerThetaBot: side * 0.032,
      yTop: 0.145,
      yBot: zipJoinY,
      angSpanTop: 0.1,
      angSpanBot: 0.05,
      thickness: 0.006,
      radialClearance: 0.0028,
      topSlantOffset: side * -0.012,
      cols: 4,
      rows: 10,
    });
    addGarmentMesh(rig.chest, chestTrim, blackPanelMat);

    const pTheta = side * (openAngle + 0.44);
    const hipWelt = createConformalClothPatch(profile, {
      centerTheta: pTheta,
      yTop: -0.128,
      yBot: -0.232,
      angSpanTop: 0.11,
      angSpanBot: 0.11,
      thickness: 0.009,
      radialClearance: 0.003,
      topSlantOffset: side * -0.016,
      cols: 4,
      rows: 7,
    });
    addGarmentMesh(rig.chest, hipWelt, blackPanelMat);
  });

  buildRealisticZipperFront(rig.chest, profile, colOpt, silverMetalMat, {
    openAngle,
    yTop: 0.145,
    yBot: -0.275,
    sliderY: zipJoinY,
    zipClosedBelowY: zipJoinY,
  });
}
