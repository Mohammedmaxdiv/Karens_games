import * as THREE from 'three';
import type { WardrobeColorOption } from '../data/karinWardrobeCatalog';
import { createLoftedSkinnedGeometry, type LoftRing } from './animeMeshSculptor';
import {
  bindMeshToSkeleton,
  SKELETON_ANCHORS,
  type HumanoidSkeletonRig,
} from './skeletonBuilder';
import {
  type ClothBodyCollider,
  type ClothSimulationManager,
} from './clothSimulation';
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

// ==================== PROCEDURAL STREETWEAR GRAPHICS PAINTERS ====================

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke?: string,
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
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMicroCottonGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
): void {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.014)';
  for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.016)';
  for (let x = 0; x < w; x += 5) ctx.fillRect(x, 0, 1, h);

  // Soft vertical cloth fold shade along bottom hem
  const foldGrad = ctx.createLinearGradient(0, h * 0.55, 0, h);
  foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
  foldGrad.addColorStop(1, 'rgba(0,0,0,0.075)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);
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
  const baseCol = new THREE.Color(base);
  const isDarkBase = 0.2126 * baseCol.r + 0.7152 * baseCol.g + 0.0722 * baseCol.b < 0.35;
  const inkDark = isDarkBase ? '#e2e8f0' : '#0f1021';
  const inkLight = isDarkBase ? '#0b0f1a' : '#ffffff';

  drawMicroCottonGrain(ctx, w, h, base);

  // Top ribbed crewneck edge & double stitch hem line
  ctx.strokeStyle = isDarkBase ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, h * 0.96, w, 4);

  // Right upper chest tag [04] (center front is u = 0.5, viewer left = u = 0.34)
  ctx.save();
  ctx.translate(w * 0.37, h * 0.25);
  ctx.rotate(-0.18);
  ctx.strokeStyle = violet;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-14, -14, 28, 26);
  ctx.fillStyle = violet;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('04', 0, 5);
  drawFourPointStar(ctx, 13, -12, 7, 2.2, magenta);
  ctx.restore();

  // Main Chest Artwork anchored around u = 0.50, y = 0.47
  const cx = w * 0.5;
  const cy = h * 0.46;
  ctx.save();
  ctx.translate(cx, cy);
  const s = w * 0.23; // ~235px span across front torso u=0.38..0.62

  // 1. Diagonal energy speed slashes behind wolf
  for (let i = -3; i <= 3; i++) {
    ctx.save();
    ctx.rotate(-0.62);
    const grad = ctx.createLinearGradient(-s, 0, s, 0);
    grad.addColorStop(0, violet);
    grad.addColorStop(0.55, magenta);
    grad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = grad;
    const yy = i * s * 0.14;
    const ww = s * (1.28 - Math.abs(i) * 0.16);
    ctx.beginPath();
    ctx.moveTo(-ww * 0.65, yy - 6);
    ctx.lineTo(ww * 0.72, yy - 13);
    ctx.lineTo(ww * 0.45, yy + 7);
    ctx.lineTo(-ww * 0.8, yy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2. Halftone dot clouds around upper-right & bottom-left
  ctx.fillStyle = violet;
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const rDot = Math.max(1, (6 - row) * 0.62);
      ctx.beginPath();
      ctx.arc(-s * 0.55 + col * 8, -s * 0.12 + row * 8, rDot, 0, Math.PI * 2);
      ctx.arc(s * 0.2 + col * 7, s * 0.15 + row * 7, rDot * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Violet Crescent Moon & Sparkle Stars behind wolf ears
  ctx.save();
  ctx.beginPath();
  ctx.arc(-s * 0.18, -s * 0.48, s * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = violet;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-s * 0.04, -s * 0.56, s * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.restore();

  drawFourPointStar(ctx, 0, -s * 0.78, s * 0.13, s * 0.032, magenta, inkDark);
  drawFourPointStar(ctx, s * 0.36, -s * 0.42, s * 0.16, s * 0.042, inkLight, violet);

  // 4. Stylized Cyber Wolf Profile (facing -X / viewer left)
  // Dark under-silhouette
  ctx.beginPath();
  ctx.moveTo(-s * 0.54, s * 0.04); // muzzle tip
  ctx.lineTo(-s * 0.26, -s * 0.12); // bridge of nose
  ctx.lineTo(-s * 0.16, -s * 0.44); // front ear tip
  ctx.lineTo(-s * 0.02, -s * 0.24);
  ctx.lineTo(s * 0.12, -s * 0.48); // back ear tip
  ctx.lineTo(s * 0.38, -s * 0.16); // mane spike top
  ctx.lineTo(s * 0.48, s * 0.16); // mane spike back
  ctx.lineTo(s * 0.05, s * 0.48); // neck base
  ctx.lineTo(-s * 0.34, s * 0.32); // throat
  ctx.lineTo(-s * 0.22, s * 0.14); // jaw tuck
  ctx.lineTo(-s * 0.5, s * 0.11); // lower jaw
  ctx.closePath();
  ctx.fillStyle = '#0d0c1d';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = inkDark;
  ctx.stroke();

  // Sharp white/silver wolf armor fur plates
  ctx.beginPath();
  ctx.moveTo(-s * 0.51, s * 0.04);
  ctx.lineTo(-s * 0.22, -s * 0.1);
  ctx.lineTo(-s * 0.14, -s * 0.38);
  ctx.lineTo(-s * 0.03, -s * 0.16);
  ctx.lineTo(s * 0.26, -s * 0.12);
  ctx.lineTo(s * 0.02, s * 0.14);
  ctx.lineTo(-s * 0.26, s * 0.11);
  ctx.closePath();
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  // Electric violet & magenta cyber mane highlights
  ctx.beginPath();
  ctx.moveTo(s * 0.02, -s * 0.12);
  ctx.lineTo(s * 0.36, -s * 0.14);
  ctx.lineTo(s * 0.22, s * 0.06);
  ctx.lineTo(s * 0.42, s * 0.14);
  ctx.lineTo(-s * 0.06, s * 0.36);
  ctx.closePath();
  ctx.fillStyle = violet;
  ctx.fill();

  // Glowing magenta eye slit
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, -s * 0.08);
  ctx.lineTo(-s * 0.08, -s * 0.12);
  ctx.lineTo(-s * 0.13, -s * 0.04);
  ctx.closePath();
  ctx.fillStyle = magenta;
  ctx.fill();

  // 5. Crisp skewed "VOID" + "ヴォイド" typography + TYPE 04 micro text
  ctx.save();
  ctx.transform(1, 0, -0.22, 1, 0, s * 0.72);
  ctx.font = `900 ${Math.round(s * 0.28)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = inkDark;
  ctx.strokeText('VOID', 0, 0);
  const txtGrad = ctx.createLinearGradient(0, -s * 0.22, 0, 4);
  txtGrad.addColorStop(0, '#ffffff');
  txtGrad.addColorStop(0.55, '#c4b5fd');
  txtGrad.addColorStop(1, violet);
  ctx.fillStyle = txtGrad;
  ctx.fillText('VOID', 0, 0);

  ctx.font = `bold ${Math.round(s * 0.13)}px sans-serif`;
  ctx.fillStyle = violet;
  ctx.fillText('ヴォイド', 0, s * 0.16);
  ctx.restore();

  ctx.font = `bold ${Math.round(s * 0.072)}px monospace`;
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
  drawMicroCottonGrain(ctx, w, h, opt.primary);
  if (!isLeftArm) return;
  const violet = opt.secondary ?? '#7c3aed';
  const magenta = opt.accent ?? '#ec4899';
  const uCenter = w * 0.25; // Left arm outer face u=0.25
  const yCenter = h * 0.34;
  drawFourPointStar(ctx, uCenter, yCenter - 26, 20, 5, magenta, violet);
  ctx.strokeStyle = violet;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(uCenter - 16, yCenter - 4, 32, 26);
  ctx.fillStyle = violet;
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('04', uCenter, yCenter + 15);
}

function drawDenimWeaveWithStitching(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  topstitchHex = '#d98b3f',
): void {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Fine subtle diagonal indigo/cotton twill weave (high-frequency, zero corduroy moire)
  ctx.strokeStyle = 'rgba(255,255,255,0.032)';
  ctx.lineWidth = 1.1;
  for (let i = -h; i < w + h; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h * 0.85, h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.038)';
  for (let i = -h; i < w + h; i += 7) {
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 2 + h * 0.85, h);
    ctx.stroke();
  }

  // Soft indigo wash fade gradient at upper chest & center panels
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, w * 0.5);
  wash.addColorStop(0, 'rgba(186, 230, 253, 0.09)');
  wash.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // Double copper topstitching dashed lines helper
  ctx.strokeStyle = topstitchHex;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 4]);
  // Horizontal upper chest yoke seam
  ctx.beginPath();
  ctx.moveTo(0, h * 0.28);
  ctx.lineTo(w, h * 0.28);
  ctx.moveTo(0, h * 0.292);
  ctx.lineTo(w, h * 0.292);
  // Waistband hem stitching
  ctx.moveTo(0, h * 0.9);
  ctx.lineTo(w, h * 0.9);
  ctx.moveTo(0, h * 0.912);
  ctx.lineTo(w, h * 0.912);
  ctx.stroke();
  ctx.setLineDash([]);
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
  // Outer dark shield backdrop
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.55);
  ctx.lineTo(size * 0.48, -size * 0.28);
  ctx.lineTo(size * 0.36, size * 0.28);
  ctx.lineTo(0, size * 0.58);
  ctx.lineTo(-size * 0.36, size * 0.28);
  ctx.lineTo(-size * 0.48, -size * 0.28);
  ctx.closePath();
  ctx.fillStyle = '#0c0d18';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = violet;
  ctx.stroke();

  // Winged V / Runic Inner Shards
  ctx.beginPath();
  ctx.moveTo(-size * 0.32, -size * 0.18);
  ctx.lineTo(0, size * 0.38);
  ctx.lineTo(size * 0.32, -size * 0.18);
  ctx.lineTo(size * 0.14, -size * 0.14);
  ctx.lineTo(0, size * 0.16);
  ctx.lineTo(-size * 0.14, -size * 0.14);
  ctx.closePath();
  ctx.fillStyle = white;
  ctx.fill();

  drawFourPointStar(ctx, 0, -size * 0.3, size * 0.15, size * 0.05, violet, white);
  ctx.restore();
}

function drawDenimPatch(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
): void {
  ctx.fillStyle = opt.primary;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1.4;
  for (let i = -h; i < w + h; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h * 0.65, h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  for (let i = -h; i < w + h; i += 9) {
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 2 + h * 0.65, h);
    ctx.stroke();
  }

  // Subtle wash relief in center of pocket/flap + dark shadow around seam perimeter
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.62);
  grad.addColorStop(0, 'rgba(186,230,253,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp double copper topstitching framing pocket/flap edge
  ctx.strokeStyle = '#d98a3c';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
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
  drawDenimWeaveWithStitching(ctx, w, h, opt.primary, '#d98a3c');
  const accent = opt.accent ?? '#8b5cf6';

  // Vertical double copper princess seams + center back panel seams
  ctx.strokeStyle = '#d98a3c';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 4]);
  [0.115, 0.39, 0.61, 0.885].forEach((u) => {
    ctx.beginPath();
    ctx.moveTo(w * u, h * 0.1);
    ctx.lineTo(w * u, h * 0.91);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Embroidered stitched buttonholes on wearer's left placket (near u = 0.012)
  ctx.strokeStyle = '#e09b52';
  ctx.lineWidth = 3;
  [0.24, 0.42, 0.62, 0.82].forEach((yFrac) => {
    ctx.strokeRect(w * 0.008, h * yFrac, 16, 5);
  });

  // Left chest embroidered Violet/White geometric crest squarely above chest pocket (theta ~ 0.70 rad -> u = 0.064)
  drawCrestEmblem(ctx, w * 0.064, h * 0.185, 34, accent, '#f8fafc');
}

function drawDenimSleeve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
  isLeftArm: boolean,
): void {
  drawDenimWeaveWithStitching(ctx, w, h, opt.primary, '#d98a3c');
  // Cuff band double stitching
  ctx.strokeStyle = '#d98a3c';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  ctx.lineTo(w, h * 0.86);
  ctx.stroke();
  ctx.setLineDash([]);

  if (isLeftArm) {
    const cx = w * 0.25;
    const cy = h * 0.32;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = opt.accent ?? '#8b5cf6';
    ctx.lineWidth = 3;
    ctx.strokeRect(-26, -34, 52, 68);
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 28);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#c4b5fd';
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
  const base = opt.primary;
  const purple = opt.secondary ?? '#7e22ce';
  const white = opt.accent ?? '#f8fafc';
  drawMicroCottonGrain(ctx, w, h, base);

  // Subtle shoulder raglan stitching
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(w * 0.04, 0);
  ctx.lineTo(w * 0.145, h * 0.34);
  ctx.moveTo(w * 0.96, 0);
  ctx.lineTo(w * 0.855, h * 0.34);
  ctx.stroke();
  ctx.setLineDash([]);

  // Bottom ribbed knit band with signature twin purple stripes
  ctx.fillStyle = '#0e1017';
  ctx.fillRect(0, h * 0.87, w, h * 0.13);
  ctx.fillStyle = purple;
  ctx.fillRect(0, h * 0.905, w, h * 0.018);
  ctx.fillRect(0, h * 0.94, w, h * 0.018);

  // Left chest: V-Shield Crest squarely on upper chest (theta ~ 0.64 rad -> u = 0.064)
  drawCrestEmblem(ctx, w * 0.064, h * 0.255, 34, purple, white);

  // Right chest: Crown & street script mark squarely on upper chest (u = 0.936)
  ctx.save();
  ctx.translate(w * 0.936, h * 0.25);
  ctx.fillStyle = purple;
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.lineTo(-14, -22);
  ctx.lineTo(-5, -10);
  ctx.lineTo(0, -26);
  ctx.lineTo(5, -10);
  ctx.lineTo(14, -22);
  ctx.lineTo(20, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-18, 2, 9, 22);
  ctx.fillRect(-3.5, 6, 7, 18);
  ctx.fillRect(9, 0, 9, 24);
  ctx.restore();
}

function drawPurpleZipSleeve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
  isLeftArm: boolean,
): void {
  const base = opt.primary;
  const purple = opt.secondary ?? '#7e22ce';
  drawMicroCottonGrain(ctx, w, h, base);

  // Ribbed black cuff with twin purple knit stripes at bottom
  ctx.fillStyle = '#0e1017';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  ctx.fillStyle = purple;
  ctx.fillRect(0, h * 0.88, w, h * 0.024);
  ctx.fillRect(0, h * 0.925, w, h * 0.024);

  const cx = w * (isLeftArm ? 0.25 : 0.75);
  // Purple vertical forearm tape strip
  ctx.fillStyle = purple;
  ctx.fillRect(cx - 10, h * 0.56, 20, h * 0.28);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - 4, h * 0.62, 8, 8);
  ctx.fillRect(cx - 4, h * 0.7, 8, 8);

  // Upper arm geometric cyber street pattern / 01 emblem
  ctx.save();
  ctx.translate(cx, h * 0.34);
  ctx.fillStyle = purple;
  if (isLeftArm) {
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(-0.45);
      ctx.fillRect(-28, i * 11, 56, 6);
      ctx.restore();
    }
    ctx.fillRect(-5, -36, 10, 72);
  } else {
    ctx.font = '900 32px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('01', 0, 12);
    ctx.fillRect(-24, -26, 48, 5);
  }
  ctx.restore();
}

function drawCrimsonStrikerTorso(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opt: WardrobeColorOption,
): void {
  const red = opt.primary;
  const black = opt.secondary ?? '#141720';
  const white = opt.accent ?? '#f8fafc';
  drawMicroCottonGrain(ctx, w, h, red);

  // Crisp black ribbed hem band
  ctx.fillStyle = black;
  ctx.fillRect(0, h * 0.87, w, h * 0.13);

  // Subtle black inner collar border tucked cleanly under conformal chestTrim patches
  ctx.fillStyle = black;
  ctx.fillRect(0, 0, w * 0.025, h * 0.56);
  ctx.fillRect(w * 0.975, 0, w * 0.025, h * 0.56);

  // Left chest: Bold V-Wing Crest squarely on upper chest (theta ~ 0.68 rad -> u = 0.076)
  ctx.save();
  ctx.translate(w * 0.076, h * 0.255);
  ctx.beginPath();
  ctx.moveTo(-24, -17);
  ctx.lineTo(-7, -17);
  ctx.lineTo(0, 9);
  ctx.lineTo(7, -17);
  ctx.lineTo(24, -17);
  ctx.lineTo(5, 22);
  ctx.lineTo(-5, 22);
  ctx.closePath();
  ctx.fillStyle = white;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = black;
  ctx.stroke();
  ctx.fillStyle = white;
  ctx.fillRect(-16, 26, 32, 4);
  ctx.restore();

  // Right chest: White Trident Crest squarely on upper chest (u = 0.924)
  ctx.save();
  ctx.translate(w * 0.924, h * 0.255);
  ctx.strokeStyle = white;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, 24);
  ctx.moveTo(-16, -16);
  ctx.lineTo(-12, 4);
  ctx.lineTo(12, 4);
  ctx.lineTo(16, -16);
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
  const red = opt.primary;
  const black = opt.secondary ?? '#141720';
  const white = opt.accent ?? '#f8fafc';
  drawMicroCottonGrain(ctx, w, h, red);

  // Black ribbed cuff
  ctx.fillStyle = black;
  ctx.fillRect(0, h * 0.84, w, h * 0.16);

  const cx = w * (isLeftArm ? 0.25 : 0.75);
  // Diagonal black + white cyber lightning band across mid sleeve
  ctx.save();
  ctx.translate(cx, h * 0.45);
  ctx.rotate(isLeftArm ? -0.35 : 0.35);
  ctx.fillStyle = black;
  ctx.fillRect(-w * 0.35, -18, w * 0.7, 36);
  ctx.fillStyle = white;
  ctx.beginPath();
  ctx.moveTo(-45, -10);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-18, 2);
  ctx.lineTo(15, -10);
  ctx.lineTo(42, -10);
  ctx.lineTo(6, 12);
  ctx.lineTo(12, 2);
  ctx.lineTo(-24, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Upper sleeve diamond/crest + vertical cyber stripe band
  ctx.save();
  ctx.translate(cx, h * 0.24);
  ctx.fillStyle = black;
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.lineTo(26, -18);
  ctx.lineTo(16, 22);
  ctx.lineTo(-20, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = white;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Forearm vertical black strip with cyber ticks
  ctx.fillStyle = black;
  ctx.fillRect(cx - 12, h * 0.56, 24, h * 0.28);
  ctx.fillStyle = white;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(cx - 7, h * 0.6 + i * 24, 14, 4);
    ctx.fillRect(cx - 2, h * 0.6 + i * 24 - 4, 4, 12);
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
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(w * 0.16, 0);
  ctx.lineTo(w * 0.16, h);
  ctx.moveTo(w * 0.84, 0);
  ctx.lineTo(w * 0.84, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Interlocking metallic zipper teeth down center track
  const stepY = 10;
  for (let y = 0; y < h; y += stepY) {
    ctx.fillStyle = toothColor;
    ctx.fillRect(w * 0.28, y + 1, w * 0.26, 5);
    ctx.fillRect(w * 0.46, y + 6, w * 0.26, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(w * 0.48, y + 4, w * 0.04, 3);
  }
}

/** Creates a dynamic patterned MeshPhysicalMaterial that recolors cleanly on Studio swatch clicks */
export function createDesignerPrintedMaterial(
  role: DesignerPrintRole,
  opt: WardrobeColorOption,
  fabric: 'cotton' | 'denim' | 'fleece',
): THREE.MeshPhysicalMaterial {
  const cacheKey = `des_${role}_${opt.id}_${opt.primary}_${opt.secondary ?? ''}_${opt.accent ?? ''}`;
  let tex: THREE.CanvasTexture;

  if (role === 'void_wolf_torso') {
    tex = getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawVoidWolfPrint(ctx, w, h, opt),
    );
  } else if (role === 'void_wolf_sleeve_l' || role === 'void_wolf_sleeve_r') {
    tex = getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawVoidWolfSleeve(ctx, w, h, opt, role === 'void_wolf_sleeve_l'),
    );
  } else if (role === 'denim_crest_torso') {
    tex = getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawDenimTorso(ctx, w, h, opt),
    );
  } else if (role === 'denim_crest_patch') {
    tex = getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawDenimPatch(ctx, w, h, opt),
    );
  } else if (role === 'denim_crest_sleeve_l' || role === 'denim_crest_sleeve_r') {
    tex = getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawDenimSleeve(ctx, w, h, opt, role === 'denim_crest_sleeve_l'),
    );
  } else if (role === 'purple_zip_torso') {
    tex = getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawPurpleZipHoodieTorso(ctx, w, h, opt),
    );
  } else if (role === 'purple_zip_sleeve_l' || role === 'purple_zip_sleeve_r') {
    tex = getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawPurpleZipSleeve(ctx, w, h, opt, role === 'purple_zip_sleeve_l'),
    );
  } else if (role === 'crimson_striker_torso') {
    tex = getOrDrawDesignerTexture(cacheKey, 1024, 1024, (ctx, w, h) =>
      drawCrimsonStrikerTorso(ctx, w, h, opt),
    );
  } else if (role === 'crimson_striker_sleeve_l' || role === 'crimson_striker_sleeve_r') {
    tex = getOrDrawDesignerTexture(cacheKey, 512, 512, (ctx, w, h) =>
      drawCrimsonStrikerSleeve(ctx, w, h, opt, role === 'crimson_striker_sleeve_l'),
    );
  } else {
    const isSilverZip = opt.primary.toLowerCase().startsWith('#a') || opt.primary.toLowerCase().startsWith('#b') || opt.primary.toLowerCase().startsWith('#c') || opt.primary.toLowerCase().startsWith('#2') || opt.primary.toLowerCase().startsWith('#0');
    const toothHex =
      opt.secondary === '#7e22ce' || opt.secondary === '#6b21a8'
        ? '#a855f7'
        : isSilverZip
          ? '#cbd5e1'
          : '#d8dee9';
    tex = getOrDrawDesignerTexture(
      `des_zip_${opt.primary}_${opt.secondary ?? ''}_${toothHex}`,
      128,
      512,
      (ctx, w, h) =>
        drawZipperTeethMap(
          ctx,
          w,
          h,
          '#11131a',
          toothHex,
        ),
    );
  }

  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: tex,
    roughness: fabric === 'denim' ? 0.9 : fabric === 'fleece' ? 0.88 : 0.82,
    metalness: 0.02,
    sheen: fabric === 'fleece' ? 0.25 : 0.12,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(opt.primary).lerp(new THREE.Color('#ffffff'), 0.2),
    side: THREE.DoubleSide,
  });
  mat.userData.designerPrintRole = role;
  mat.userData.rebuildDesignerTexture = (nextOpt: WardrobeColorOption) => {
    const updated = createDesignerPrintedMaterial(role, nextOpt, fabric);
    const nextMap = updated.map;
    updated.dispose();
    return nextMap;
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

/**
 * Builds a subdivided 3D tailored cloth patch (pocket, curved chest panel, folded flap, lapel)
 * that mathematically hugs the torso curvature with soft rounded pillow edges — zero flat boxes!
 */
function createConformalClothPatch(
  profile: TorsoShellProfile,
  opts: {
    centerTheta: number;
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
    const v = iy / rows; // 0 bottom -> 1 top
    const halfAng = THREE.MathUtils.lerp(opts.angSpanBot, opts.angSpanTop, v) * 0.5;
    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const sx = u * 2 - 1; // -1..1
      const theta = opts.centerTheta + sx * halfAng;
      const slantedTop = opts.yTop + sx * (opts.topSlantOffset ?? 0);
      const y = THREE.MathUtils.lerp(opts.yBot, slantedTop, v);
      const { rx, rz, frontBulge } = evalTorsoRadiusAt(profile, y);

      // Smooth edge tuck so border melts seamlessly into base cloth while center puffs out cleanly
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

/** Creates a Lathe-sculpted domed denim shank button with outer bevel rim */
function createDomedButtonGeometry(radius = 0.0085): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.45, 0.0),
    new THREE.Vector2(radius * 0.96, 0.0018),
    new THREE.Vector2(radius, 0.0042),
    new THREE.Vector2(radius * 0.72, 0.0056),
    new THREE.Vector2(radius * 0.56, 0.0042),
    new THREE.Vector2(0.0, 0.0048),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a Lathe-sculpted beveled grommet eyelet for hoodie drawstrings */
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

/**
 * Builds a tailored curved horseshoe hood collar & shoulder cowl shell using spline-lofted rings
 * (no sphere bulb!) cradling the back neck, plus contrast interior lining, eyelets & drawstrings.
 */
function buildHoodCrescentShell(
  radiusScale: number,
  depthScale: number,
  wallOffset: number,
): THREE.BufferGeometry {
  const segU = 22;
  const segV = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = shoulder/collar base -> 1 = rolled folded back hood lip
    const foldArc = v * Math.PI * 0.92;
    const baseY = 0.142 + Math.sin(foldArc) * 0.048 * radiusScale - Math.pow(v, 1.8) * 0.068 * depthScale;
    const backOffsetZ = -Math.sin(foldArc * 0.85) * 0.115 * depthScale - wallOffset;
    const arcRx = (0.095 + Math.sin(v * Math.PI * 0.75) * 0.044) * radiusScale + wallOffset;
    const arcRz = (0.088 + Math.sin(v * Math.PI * 0.7) * 0.036) * radiusScale + wallOffset;
    const openSpread = THREE.MathUtils.lerp(0.32, 0.72, Math.pow(v, 0.9));

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      // Theta sweeps around back (-Z at u=0.5) leaving open chest/throat front clear
      const theta = openSpread + u * (Math.PI * 2 - openSpread * 2);
      const ripple = Math.sin(theta * 5 + v * 3) * 0.0045 * Math.sin(v * Math.PI);
      const px = Math.sin(theta) * (arcRx + ripple);
      const pz = Math.cos(theta) * (arcRz + ripple) * 0.65 + backOffsetZ - 0.014;
      const py = baseY + Math.cos(theta) * 0.012;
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

  // 1. Draped outer hood shell resting naturally over trapezius & upper back (zero head/hair clipping!)
  const outerShell = buildHoodCrescentShell(s, s * 1.02, 0.007);
  addGarmentMesh(parent, outerShell, outerMat);

  // 2. Contrast inner hood lining nested cleanly inside + folded brim roll visible from front & sides
  const innerShell = buildHoodCrescentShell(s * 0.96, s * 0.95, 0.001);
  addGarmentMesh(parent, innerShell, innerLiningMat, [0, 0.003, 0.004]);

  const brimRoll = new THREE.TorusGeometry(0.089 * s, 0.017 * s, 10, 24, Math.PI * 1.55);
  addGarmentMesh(
    parent,
    brimRoll,
    innerLiningMat,
    [0, 0.148, -0.022],
    [Math.PI / 2 + 0.24, 0, Math.PI * 0.225],
  );
  const outerPiping = new THREE.TorusGeometry(0.098 * s, 0.01 * s, 10, 24, Math.PI * 1.55);
  addGarmentMesh(
    parent,
    outerPiping,
    outerMat,
    [0, 0.144, -0.026],
    [Math.PI / 2 + 0.24, 0, Math.PI * 0.225],
  );

  // 3. Metallic eyelets + braided TubeGeometry drawstrings + knotted bulge + metal aglets
  const eyeletGeo = createEyeletGeometry(0.0065);
  const { rz: frontNeckZ, frontBulge } = evalTorsoRadiusAt(profile, 0.146);
  const startZ = frontNeckZ + frontBulge * 0.85 + 0.012;

  [-1, 1].forEach((side) => {
    const ex = side * 0.036;
    addGarmentMesh(parent, eyeletGeo, metalMat, [ex, 0.146, startZ], [-0.22, side * 0.28, 0]);

    const { rz: midZ, frontBulge: midBulge } = evalTorsoRadiusAt(profile, 0.06);
    const chestClearZ = midZ + midBulge + 0.012;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ex, 0.146, startZ + 0.002),
      new THREE.Vector3(ex * 1.12, 0.11, chestClearZ),
      new THREE.Vector3(ex * 1.18, 0.054, chestClearZ + 0.006),
      new THREE.Vector3(ex * 1.14 + side * 0.004, 0.004, chestClearZ + 0.002),
    ]);
    const cordGeo = new THREE.TubeGeometry(curve, 16, 0.0042, 8, false);
    addGarmentMesh(parent, cordGeo, cordMat);

    const knot = new THREE.SphereGeometry(0.0062, 10, 8);
    addGarmentMesh(parent, knot, cordMat, [ex * 1.14 + side * 0.004, 0.016, chestClearZ + 0.003]);
    const aglet = new THREE.CylinderGeometry(0.0042, 0.0036, 0.016, 8);
    addGarmentMesh(
      parent,
      aglet,
      metalMat,
      [ex * 1.14 + side * 0.004, -0.004, chestClearZ + 0.001],
      [0.08, 0, -side * 0.05],
    );
  });
}

/** Builds sculpted silver neck chain resting gracefully on upper white tee collar */
function buildNeckSilverChain(parent: THREE.Object3D, metalMat: THREE.Material): void {
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.17, -0.05),
      new THREE.Vector3(0.058, 0.158, -0.02),
      new THREE.Vector3(0.068, 0.132, 0.055),
      new THREE.Vector3(0, 0.112, 0.095),
      new THREE.Vector3(-0.068, 0.132, 0.055),
      new THREE.Vector3(-0.058, 0.158, -0.02),
    ],
    true,
  );
  const geo = new THREE.TubeGeometry(curve, 32, 0.0036, 7, true);
  addGarmentMesh(parent, geo, metalMat);
}

/**
 * Builds sculpted realistic zipper track rails hugging the open chest profile (or converging into a
 * centered closed metal zipper below `zipClosedBelowY`), plus beveled metallic slider & hanging puller tab!
 */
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

  // Upper open V-neck zipper rails tracing open front borders cleanly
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

  // Lower unified centered zipped track when jacket is zipped shut up to mid-chest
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

  // Sculpted beveled Zipper Slider & hanging Pull Tab anchored on center or right open rail at sliderY
  const sTheta = opts.zipClosedBelowY !== undefined ? 0 : opts.openAngle - 0.01;
  const { rx, rz, frontBulge } = evalTorsoRadiusAt(profile, opts.sliderY);
  const sx = Math.sin(sTheta) * (rx + 0.009);
  const sz = Math.cos(sTheta) * (rz + 0.009) + Math.pow(Math.cos(sTheta), 1.8) * frontBulge;

  const sliderShape = new THREE.Shape();
  sliderShape.moveTo(-0.007, 0.01);
  sliderShape.lineTo(0.007, 0.01);
  sliderShape.lineTo(0.0055, -0.009);
  sliderShape.lineTo(-0.0055, -0.009);
  sliderShape.closePath();
  const sliderGeo = new THREE.ExtrudeGeometry(sliderShape, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: 0.0015,
    bevelSegments: 2,
  });
  addGarmentMesh(parent, sliderGeo, metalMat, [sx, opts.sliderY, sz], [0, sTheta, 0]);

  const tabShape = new THREE.Shape();
  tabShape.moveTo(-0.0038, 0);
  tabShape.lineTo(0.0038, 0);
  tabShape.lineTo(0.0045, -0.022);
  tabShape.quadraticCurveTo(0, -0.027, -0.0045, -0.022);
  tabShape.closePath();
  const tabGeo = new THREE.ExtrudeGeometry(tabShape, {
    depth: 0.0022,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0008,
    bevelSegments: 2,
  });
  addGarmentMesh(
    parent,
    tabGeo,
    metalMat,
    [sx, opts.sliderY - 0.006, sz + 0.008],
    [0.18, sTheta, 0],
  );
}

/**
 * Shared sleeve & torso loft builder wrapper compatible with designer printed materials
 */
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
  },
  sleeveKind: 'short' | 'elbow' | 'long',
  oversize: number,
  foldAmp: number,
  cuffMat?: THREE.Material,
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
      const tOpen = THREE.MathUtils.clamp(
        (localY - shellOpts.zipClosedBelowY) / 0.045,
        0,
        1,
      );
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
    radialSegments: 32,
    hemThickness: gap > 0.01 ? 0 : 0.01,
    hemDepth: 0.014,
    thetaOffset: shellOpts.thetaOffset,
  });
  const pos = geo.attributes.position;
  const nAmp = shellOpts.noiseAmp ?? 0.004;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.02) continue;
    const topPin = THREE.MathUtils.clamp((CHEST_WORLD_Y + shellOpts.topY - y) / Math.max(0.05, height), 0, 1);
    const wave =
      Math.sin(y * 18 + Math.atan2(x, z) * 5) * nAmp * 0.55 +
      Math.cos(y * 29 - x * 22 + z * 18) * nAmp * 0.45;
    const factor = 1 + (wave * topPin) / r;
    pos.setXYZ(i, x * factor, y, z * factor);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  root.add(bindMeshToSkeleton(geo, torsoMat, rig, true));

  // Left (+1) & Right (-1) Sleeves mapped accurately onto outer arm prints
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
      { x: THREE.MathUtils.lerp(shX, armX, 0.35), y: armTopY - 0.01, z: 0, rx: rTop * 0.88, rz: rTop * 0.94, weights: [[bIdx.Chest, 0.72], [bSh, 0.28]] },
      { x: THREE.MathUtils.lerp(shX, armX, 0.76), y: uaY + 0.026, z: 0, rx: rTop * 1.04, rz: rTop * 1.08, weights: [[bIdx.Chest, 0.25], [bSh, 0.45], [bUa, 0.3]] },
      { x: armX, y: uaY - 0.008, z: 0, rx: rTop * 1.06, rz: rTop * 1.08, pleatAmp: foldAmp * 0.35, pleatCount: 6, weights: [[bSh, 0.25], [bUa, 0.75]] },
    ];

    if (isShort) {
      const rBot = 0.058 * oversize;
      sRings.push(
        { x: armX, y: (uaY + endY) * 0.5, z: 0, rx: rTop * 1.03, rz: rTop * 1.05, pleatAmp: foldAmp * 0.55, pleatCount: 7, weights: [[bUa, 1]] },
        { x: armX, y: endY, z: 0, rx: rBot, rz: rBot, pleatAmp: foldAmp * 0.6, pleatCount: 7, weights: [[bUa, 1]] },
      );
    } else {
      const rElbow = 0.052 * oversize;
      const rWrist = 0.042 * oversize;
      sRings.push(
        { x: armX, y: (uaY + elY) * 0.5, z: 0, rx: rTop * 0.98, rz: rTop * 1.0, pleatAmp: foldAmp * 0.55, pleatCount: 6, weights: [[bUa, 1]] },
        { x: armX, y: elY + 0.028, z: 0, rx: rElbow * 1.04, rz: rElbow * 1.06, pleatAmp: foldAmp * 0.75, pleatCount: 7, weights: [[bUa, 0.62], [bLa, 0.38]] },
        { x: armX, y: elY - 0.024, z: 0, rx: rElbow * 1.02, rz: rElbow * 1.04, pleatAmp: foldAmp * 0.75, pleatCount: 7, weights: [[bUa, 0.35], [bLa, 0.65]] },
        { x: armX, y: (elY + wrY) * 0.5, z: 0, rx: THREE.MathUtils.lerp(rElbow, rWrist, 0.5), rz: THREE.MathUtils.lerp(rElbow, rWrist, 0.5), pleatAmp: foldAmp * 0.65, pleatCount: 7, weights: [[bLa, 1]] },
        { x: armX, y: endY + 0.014, z: 0, rx: rWrist * 1.04, rz: rWrist * 1.04, pleatAmp: foldAmp * 0.45, pleatCount: 8, weights: [[bLa, 0.85], [bHa, 0.15]] },
        { x: armX, y: endY, z: 0, rx: rWrist * (cuffMat ? 0.92 : 0.98), rz: rWrist * (cuffMat ? 0.92 : 0.98), weights: [[bLa, 0.72], [bHa, 0.28]] },
      );
    }

    const sGeo = createLoftedSkinnedGeometry(sRings, {
      radialSegments: 20,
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
      const rCuff = 0.036 * oversize;
      const cuffGeo = createLoftedSkinnedGeometry(
        [
          { x: armX, y: endY + 0.022, z: 0, rx: rCuff * 1.06, rz: rCuff * 1.06, weights: [[bLa, 0.8], [bHa, 0.2]] },
          { x: armX, y: endY - 0.002, z: 0, rx: rCuff * 0.98, rz: rCuff * 0.98, weights: [[bLa, 0.65], [bHa, 0.35]] },
        ],
        { radialSegments: 16, hemThickness: 0.008, hemDepth: 0.008 },
      );
      root.add(bindMeshToSkeleton(cuffGeo, cuffMat, rig, true));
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
  // Intentionally NOT tagged as 'accent' so metal hardware stays crisp brushed silver across all swatches!
  const silverMetalMat = createWardrobeFabricMaterial(
    { id: 'sil', labelAr: '', primary: '#d8dee9' },
    'metal',
  );

  // ---------- 1. VOID // 04 Oversized Cyber Wolf Graphic Tee ----------
  if (id === 'void_wolf_tee') {
    const torsoMat = createDesignerPrintedMaterial('void_wolf_torso', colOpt, 'cotton');
    const sleeveL = createDesignerPrintedMaterial('void_wolf_sleeve_l', colOpt, 'cotton');
    const sleeveR = createDesignerPrintedMaterial('void_wolf_sleeve_r', colOpt, 'cotton');

    const profile: TorsoShellProfile = {
      topY: baseTopY - 0.005,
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
        sineAmp: 0.009,
        noiseAmp: 0.003,
        pleatCount: 9,
        thetaOffset: Math.PI,
      },
      'elbow',
      1.26 * topFit,
      0.005,
    );

    const collarMat = tagWardrobeMaterial(
      createWardrobeFabricMaterial({ id: 'col', labelAr: '', primary: colOpt.primary }, 'cotton'),
      'top',
      'primary',
      'cotton',
    );
    const crewCollar = new THREE.TorusGeometry(0.084 * topFit, 0.016, 12, 26);
    addGarmentMesh(rig.chest, crewCollar, collarMat, [0, 0.16, 0.004], [Math.PI / 2 + 0.16, 0, 0]);
    return;
  }

  // ---------- 2. Tailored Indigo Denim Crest Jacket (4 Stitched Pockets + Lapels + Buttons + Chain) ----------
  if (id === 'denim_crest_jacket') {
    const innerTeeMat = tagWardrobeMaterial(
      createWardrobeFabricMaterial(
        { id: 'inner', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
        'cotton',
      ),
      'top',
      'secondary',
      'cotton',
    );
    const denimMat = createDesignerPrintedMaterial('denim_crest_torso', colOpt, 'denim');
    const denimPatchMat = createDesignerPrintedMaterial('denim_crest_patch', colOpt, 'denim');
    const sleeveL = createDesignerPrintedMaterial('denim_crest_sleeve_l', colOpt, 'denim');
    const sleeveR = createDesignerPrintedMaterial('denim_crest_sleeve_r', colOpt, 'denim');

    buildDesignerTorsoAndSleeves(
      rig,
      innerTeeMat,
      innerTeeMat,
      innerTeeMat,
      {
        topY: baseTopY - 0.012,
        botY: -0.31,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.95,
        midRz: chestRz * 0.95,
        botRx: hipRx * 0.96,
        botRz: hipRz * 0.96,
        sineAmp: 0.003,
        noiseAmp: 0.001,
        thetaOffset: Math.PI,
      },
      'short',
      0.92 * topFit,
      0.002,
    );
    const innerCollar = new THREE.TorusGeometry(0.076 * topFit, 0.011, 10, 22);
    addGarmentMesh(rig.chest, innerCollar, innerTeeMat, [0, 0.16, 0.004], [Math.PI / 2 + 0.15, 0, 0]);
    buildNeckSilverChain(rig.chest, silverMetalMat);

    const profile: TorsoShellProfile = {
      topY: baseTopY + 0.005,
      botY: -0.295,
      topRx: chestRx * 1.16,
      topRz: chestRz * 1.16,
      midRx: chestRx * 1.18,
      midRz: chestRz * 1.18,
      botRx: hipRx * 1.19,
      botRz: hipRz * 1.19,
    };
    const openAngle = 0.34;
    buildDesignerTorsoAndSleeves(
      rig,
      denimMat,
      sleeveL,
      sleeveR,
      { ...profile, openFrontAngle: openAngle, sineAmp: 0.0025, noiseAmp: 0.002 },
      'long',
      1.21 * topFit,
      0.004,
    );

    // Sculpted Fold-Over Spread Denim Collar hugging back & sides of neck cleanly (zero cylinder edges!)
    const collarGeo = buildHoodCrescentShell(0.95, 0.38, 0.002);
    addGarmentMesh(rig.chest, collarGeo, denimPatchMat, [0, 0.008, 0.014]);
    [-1, 1].forEach((side) => {
      const lapelGeo = createConformalClothPatch(profile, {
        centerTheta: side * (openAngle + 0.14),
        yTop: 0.158,
        yBot: 0.032,
        angSpanTop: 0.32,
        angSpanBot: 0.18,
        thickness: 0.011,
        radialClearance: 0.003,
        topSlantOffset: side * -0.018,
        cols: 6,
        rows: 7,
      });
      addGarmentMesh(rig.chest, lapelGeo, denimPatchMat);
    });

    const buttonGeo = createDomedButtonGeometry(0.0082);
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
        radialClearance: 0.003,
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
          Math.sin(pocketTheta) * (crx + 0.018),
          0.028,
          Math.cos(pocketTheta) * (crz + 0.018) + Math.pow(Math.cos(pocketTheta), 1.8) * cfb,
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
        radialClearance: 0.003,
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
        [Math.sin(hipTheta) * (hrx + 0.019), -0.132, Math.cos(hipTheta) * (hrz + 0.019)],
        [0, hipTheta, 0],
      );
    });

    [-0.01, -0.09, -0.18, -0.26].forEach((by) => {
      const btnTheta = -(openAngle + 0.065);
      const { rx, rz, frontBulge } = evalTorsoRadiusAt(profile, by);
      addGarmentMesh(
        rig.chest,
        buttonGeo,
        silverMetalMat,
        [
          Math.sin(btnTheta) * (rx + 0.008),
          by,
          Math.cos(btnTheta) * (rz + 0.008) + Math.pow(Math.cos(btnTheta), 1.8) * frontBulge,
        ],
        [0, btnTheta, 0],
      );
    });
    return;
  }

  // ---------- 3. Obsidian & Purple Lining Zip-Up Street Hoodie ----------
  if (id === 'purple_zip_hoodie') {
    const innerTeeMat = tagWardrobeMaterial(
      createWardrobeFabricMaterial(
        { id: 'inner', labelAr: '', primary: colOpt.accent ?? '#f8fafc' },
        'cotton',
      ),
      'top',
      'accent',
      'cotton',
    );
    const hoodieMat = createDesignerPrintedMaterial('purple_zip_torso', colOpt, 'fleece');
    const sleeveL = createDesignerPrintedMaterial('purple_zip_sleeve_l', colOpt, 'fleece');
    const sleeveR = createDesignerPrintedMaterial('purple_zip_sleeve_r', colOpt, 'fleece');
    const purpleTrimMat = tagWardrobeMaterial(
      createWardrobeFabricMaterial(
        { id: 'lining', labelAr: '', primary: colOpt.secondary ?? '#7e22ce' },
        'fleece',
      ),
      'top',
      'secondary',
      'fleece',
    );

    buildDesignerTorsoAndSleeves(
      rig,
      innerTeeMat,
      innerTeeMat,
      innerTeeMat,
      {
        topY: baseTopY - 0.012,
        botY: -0.3,
        topRx: chestRx * 0.94,
        topRz: chestRz * 0.94,
        midRx: chestRx * 0.95,
        midRz: chestRz * 0.95,
        botRx: hipRx * 0.96,
        botRz: hipRz * 0.96,
        sineAmp: 0.003,
        noiseAmp: 0.001,
        thetaOffset: Math.PI,
      },
      'short',
      0.92 * topFit,
      0.002,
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
      botRx: hipRx * 1.22,
      botRz: hipRz * 1.22,
    };
    const openAngle = 0.28;
    buildDesignerTorsoAndSleeves(
      rig,
      hoodieMat,
      sleeveL,
      sleeveR,
      { ...profile, openFrontAngle: openAngle, sineAmp: 0.0045, noiseAmp: 0.0035 },
      'long',
      1.26 * topFit,
      0.006,
    );

    buildTwoLayerStreetHood(
      rig.chest,
      hoodieMat,
      purpleTrimMat,
      purpleTrimMat,
      silverMetalMat,
      profile,
      { scale: 1.06 },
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
        radialClearance: 0.002,
        topSlantOffset: side * -0.015,
        cols: 4,
        rows: 7,
      });
      addGarmentMesh(rig.chest, weltLip, purpleTrimMat);
    });
    return;
  }

  // ---------- 4. Crimson V-Striker Zip Jacket (Partially Zipped at Mid-Chest + Matte Black Trims) ----------
  const innerTeeMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(
      { id: 'inner', labelAr: '', primary: colOpt.accent ?? '#f8fafc' },
      'cotton',
    ),
    'top',
    'accent',
    'cotton',
  );
  const redMat = createDesignerPrintedMaterial('crimson_striker_torso', colOpt, 'cotton');
  const sleeveL = createDesignerPrintedMaterial('crimson_striker_sleeve_l', colOpt, 'cotton');
  const sleeveR = createDesignerPrintedMaterial('crimson_striker_sleeve_r', colOpt, 'cotton');
  const blackPanelMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(
      { id: 'blk', labelAr: '', primary: colOpt.secondary ?? '#141720' },
      'cotton',
    ),
    'top',
    'secondary',
    'cotton',
  );

  buildDesignerTorsoAndSleeves(
    rig,
    innerTeeMat,
    innerTeeMat,
    innerTeeMat,
    {
      topY: baseTopY - 0.012,
      botY: -0.3,
      topRx: chestRx * 0.94,
      topRz: chestRz * 0.94,
      midRx: chestRx * 0.95,
      midRz: chestRz * 0.95,
      botRx: hipRx * 0.96,
      botRz: hipRz * 0.96,
      sineAmp: 0.003,
      noiseAmp: 0.001,
      thetaOffset: Math.PI,
    },
    'short',
    0.92 * topFit,
    0.002,
  );
  const innerCollar = new THREE.TorusGeometry(0.076 * topFit, 0.011, 10, 22);
  addGarmentMesh(rig.chest, innerCollar, innerTeeMat, [0, 0.16, 0.004], [Math.PI / 2 + 0.15, 0, 0]);
  buildNeckSilverChain(rig.chest, silverMetalMat);

  const profile: TorsoShellProfile = {
    topY: baseTopY + 0.01,
    botY: -0.295,
    topRx: chestRx * 1.19,
    topRz: chestRz * 1.19,
    midRx: chestRx * 1.22,
    midRz: chestRz * 1.22,
    botRx: hipRx * 1.18,
    botRz: hipRz * 1.18,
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
      sineAmp: 0.004,
      noiseAmp: 0.003,
    },
    'long',
    1.22 * topFit,
    0.005,
  );

  buildTwoLayerStreetHood(
    rig.chest,
    redMat,
    blackPanelMat,
    blackPanelMat,
    silverMetalMat,
    profile,
    { scale: 1.05 },
  );

  // Angular matte-black sculpted upper V chest trim panels bordering the unzipped collar
  [-1, 1].forEach((side) => {
    const chestTrim = createConformalClothPatch(profile, {
      centerTheta: side * (openAngle + 0.075),
      yTop: 0.142,
      yBot: zipJoinY,
      angSpanTop: 0.14,
      angSpanBot: 0.06,
      thickness: 0.007,
      radialClearance: 0.0045,
      topSlantOffset: side * -0.015,
      cols: 4,
      rows: 8,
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
      radialClearance: 0.002,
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
