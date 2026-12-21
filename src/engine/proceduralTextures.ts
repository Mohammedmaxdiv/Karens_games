import * as THREE from 'three';
import type { ResolvedCharacterConfig } from '../data/characterSystem';

export type FabricTextureKind = 'woven' | 'leather' | 'armor' | 'silk';

export interface CharacterMaterialSet {
  skin: THREE.Material;
  faceFront: THREE.Material;
  hair: THREE.Material;
  hairHighlight: THREE.Material;
  primaryFabric: THREE.Material;
  secondaryFabric: THREE.Material;
  outerwearFabric: THREE.Material;
  footwear: THREE.Material;
  metalAccent: THREE.Material;
  darkGrip: THREE.Material;
  emissiveGlow: THREE.Material;
  glassLens: THREE.Material;
}

function heightFieldToNormalTexture(
  width: number,
  height: number,
  heights: Float32Array,
  strength: number,
  repeatX = 2,
  repeatY = 2,
): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const ym = (y - 1 + height) % height;
    const yp = (y + 1) % height;
    for (let x = 0; x < width; x++) {
      const xm = (x - 1 + width) % width;
      const xp = (x + 1) % width;

      const dX = (heights[y * width + xp] - heights[y * width + xm]) * strength;
      const dY = (heights[yp * width + x] - heights[ym * width + x]) * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(dX, dY, nz);

      const nx = -dX * invLen;
      const ny = -dY * invLen;
      const nzz = nz * invLen;

      const idx = (y * width + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nzz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createFabricNormalAndRoughness(kind: FabricTextureKind): {
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} {
  const size = 64;
  const heights = new Float32Array(size * size);
  const rough = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0.5;
      let r = 205;
      if (kind === 'woven') {
        // Fine micro-twill / denim-linen weave (no large wavy noise!)
        const twill = Math.sin((x + y) * 1.57) * 0.16 + Math.sin(x * 3.14) * 0.08;
        h = 0.5 + twill;
        r = Math.round(205 + twill * 30);
      } else if (kind === 'leather') {
        // Subtle pebbled grain without macro waves
        const pebble = Math.sin(x * 2.1 + y * 1.7) * Math.cos(y * 2.3 - x * 1.3) * 0.14;
        h = 0.5 + pebble;
        r = Math.round(135 + pebble * 40);
      } else if (kind === 'armor') {
        const brush = Math.sin(y * 2.4) * 0.08;
        h = 0.5 + brush;
        r = Math.round(62 + Math.abs(brush) * 40);
      } else {
        // Silky fine diagonal cloth
        const diag = Math.sin((x + y) * 2.2) * 0.1;
        h = 0.5 + diag;
        r = Math.round(170 + diag * 25);
      }

      heights[y * size + x] = h;
      const idx = (y * size + x) * 4;
      rough[idx] = r;
      rough[idx + 1] = r;
      rough[idx + 2] = r;
      rough[idx + 3] = 255;
    }
  }

  const repeat = kind === 'armor' ? 4 : 14;
  const strength = kind === 'woven' ? 0.45 : kind === 'leather' ? 0.55 : kind === 'armor' ? 0.35 : 0.3;
  const normalMap = heightFieldToNormalTexture(size, size, heights, strength, repeat, repeat);

  const roughnessMap = new THREE.DataTexture(rough, size, size, THREE.RGBAFormat);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat, repeat);
  roughnessMap.needsUpdate = true;

  return { normalMap, roughnessMap };
}

export function createHairStrandTextures(
  baseColor: string,
  highlightColor: string,
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich saturated base hair tone (roots subtly deeper, tips subtly tinted)
    const rootGrad = ctx.createLinearGradient(0, 0, 0, 256);
    const base = new THREE.Color(baseColor);
    const darker = base.clone().multiplyScalar(0.68).getStyle();
    const hi = new THREE.Color(highlightColor);
    const tipBlend = base.clone().lerp(hi, 0.28).getStyle();

    rootGrad.addColorStop(0, darker);
    rootGrad.addColorStop(0.28, baseColor);
    rootGrad.addColorStop(0.82, baseColor);
    rootGrad.addColorStop(1, tipBlend);
    ctx.fillStyle = rootGrad;
    ctx.fillRect(0, 0, 256, 256);

    // Delicate longitudinal strand streaks (subtle depth, never metallic white!)
    for (let x = 0; x < 256; x += 3) {
      const n = Math.sin(x * 0.45) * 0.5 + 0.5;
      ctx.fillStyle = n > 0.68 ? 'rgba(255,255,255,0.04)' : n < 0.32 ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, 0, 2, 256);
    }

    // Soft anime angel-ring sheen band (restrained so dark hair stays rich navy/black)
    const haloGrad = ctx.createLinearGradient(0, 56, 0, 108);
    haloGrad.addColorStop(0, 'rgba(255,255,255,0)');
    haloGrad.addColorStop(0.5, 'rgba(255,255,255,0.065)');
    haloGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(0, 56, 256, 52);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  const nSize = 64;
  const nHeights = new Float32Array(nSize * nSize);
  for (let y = 0; y < nSize; y++) {
    for (let x = 0; x < nSize; x++) {
      nHeights[y * nSize + x] = 0.5 + Math.sin(x * 1.15) * 0.18;
    }
  }
  const normalMap = heightFieldToNormalTexture(nSize, nSize, nHeights, 0.75, 2, 1);

  return { map, normalMap };
}

/**
 * High-resolution 1024x1024 stylized anime/game face texture mapped via planar front UV.
 * UV space: u = 0.5 + x / 0.22 (0.5 is nose bridge), v = 0.5 + (y - headCenterY) / 0.24
 * Canvas Y = (1 - v) * 1024:
 *   - Eyebrows: cy ~ 382
 *   - Eyes:     cy ~ 448 (left ~ 388, right ~ 636)
 *   - Nose:     cy ~ 566
 *   - Mouth:    cy ~ 680
 */
export function createAnimeFaceTexture(
  config: ResolvedCharacterConfig,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = config.skinColor;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle soft forehead hair-shadow gradient so bangs blend gracefully onto the brow
    const browShadow = ctx.createLinearGradient(0, 190, 0, 460);
    browShadow.addColorStop(0, 'rgba(72, 42, 46, 0.24)');
    browShadow.addColorStop(0.55, 'rgba(92, 52, 50, 0.09)');
    browShadow.addColorStop(1, 'rgba(92, 52, 50, 0)');
    ctx.fillStyle = browShadow;
    ctx.fillRect(0, 0, 1024, 480);

    // Warm subtle under-chin & temple shading for sculpted anime depth
    const baseShade = ctx.createRadialGradient(512, 485, 190, 512, 520, 495);
    baseShade.addColorStop(0, 'rgba(255,255,255,0.04)');
    baseShade.addColorStop(0.62, 'rgba(255,255,255,0)');
    baseShade.addColorStop(1, 'rgba(122, 62, 52, 0.28)');
    ctx.fillStyle = baseShade;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle under-chin contact occlusion right along the jaw base (avoid curving up onto cheeks)
    const chinOcc = ctx.createLinearGradient(0, 912, 0, 1024);
    chinOcc.addColorStop(0, 'rgba(102, 54, 46, 0)');
    chinOcc.addColorStop(0.55, 'rgba(102, 54, 46, 0.1)');
    chinOcc.addColorStop(1, 'rgba(84, 42, 36, 0.24)');
    ctx.fillStyle = chinOcc;
    ctx.fillRect(0, 912, 1024, 112);

    const isMale = config.genderStyle === 'masculine';
    const isNeutral = config.genderStyle === 'neutral';

    // Delicate anime cheek blush only on feminine (and very subtle on neutral)
    if (!isMale) {
      const blushAlpha = isNeutral ? 0.12 : 0.26;
      const drawBlush = (cx: number, cy: number) => {
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 84);
        grad.addColorStop(0, `rgba(232, 108, 118, ${blushAlpha})`);
        grad.addColorStop(1, 'rgba(232, 108, 118, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 82, 38, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      drawBlush(282, 616);
      drawBlush(742, 616);
    } else {
      // Clean-shaven subtle cheekbone hollow shading for masculine depth (no beard, no heavy jaw ring)
      const drawContour = (cx: number, cy: number) => {
        const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 150);
        grad.addColorStop(0, 'rgba(92, 54, 46, 0.13)');
        grad.addColorStop(1, 'rgba(92, 54, 46, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 88, 128, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      drawContour(216, 650);
      drawContour(808, 650);
      // Soft faint jaw edge shading only at outer jaw angles
      ctx.strokeStyle = 'rgba(84, 48, 40, 0.08)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(208, 742);
      ctx.quadraticCurveTo(300, 928, 512, 986);
      ctx.quadraticCurveTo(724, 928, 816, 742);
      ctx.stroke();
    }

    // Crisp Expressive Anime/Stylized Eyes (wider balanced spacing, distinct male vs female lash & height)
    const drawEye = (cx: number, isLeft: boolean) => {
      const cy = isMale ? 496 : 504;
      const eyeH =
        config.eyeStyle === 'sharp_male'
          ? 64
          : config.eyeStyle === 'sharp'
            ? isMale ? 68 : 80
            : config.eyeStyle === 'gentle'
              ? isMale ? 78 : 102
              : config.eyeStyle === 'mystic'
                ? isMale ? 76 : 98
                : isMale
                  ? 74
                  : 92;
      const eyeW =
        config.eyeStyle === 'sharp_male' || isMale
          ? 122
          : config.eyeStyle === 'sharp'
            ? 118
            : 112;
      const tilt =
        config.eyeStyle === 'sharp_male' || config.eyeStyle === 'sharp'
          ? isLeft ? 10 : -10
          : isMale
            ? isLeft ? 6 : -6
            : isLeft ? 3 : -3;
      const outerDir = isLeft ? -1 : 1;

      // Soft upper orbital crease shadow
      const orbGrad = ctx.createLinearGradient(cx, cy - eyeH - 38, cx, cy - 6);
      orbGrad.addColorStop(0, isMale ? 'rgba(84, 48, 40, 0.28)' : 'rgba(105, 58, 48, 0.2)');
      orbGrad.addColorStop(1, 'rgba(105, 58, 48, 0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 22, eyeW + 22, eyeH + 14, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Almond sclera shape (clipped cleanly)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - eyeW, cy + 6 - tilt * 0.45);
      ctx.quadraticCurveTo(cx, cy - eyeH * (isMale ? 1.05 : 1.18), cx + eyeW, cy + 6 + tilt * 0.45);
      ctx.quadraticCurveTo(cx, cy + eyeH * (isMale ? 0.84 : 0.96), cx - eyeW, cy + 6 - tilt * 0.45);
      ctx.closePath();

      const scleraGrad = ctx.createLinearGradient(cx, cy - eyeH, cx, cy + eyeH);
      scleraGrad.addColorStop(0, '#c0cbe0');
      scleraGrad.addColorStop(0.28, '#fafcff');
      scleraGrad.addColorStop(1, '#eef3fc');
      ctx.fillStyle = scleraGrad;
      ctx.fill();
      ctx.clip();

      // Soft upper eyelash cast shadow across sclera & iris
      const lashShadow = ctx.createLinearGradient(cx, cy - eyeH * 0.95, cx, cy - eyeH * 0.2);
      lashShadow.addColorStop(0, 'rgba(18, 24, 44, 0.48)');
      lashShadow.addColorStop(1, 'rgba(18, 24, 44, 0)');
      ctx.fillStyle = lashShadow;
      ctx.fillRect(cx - eyeW - 20, cy - eyeH - 20, (eyeW + 20) * 2, eyeH);

      // Rich dark limbal outer iris ring (smaller & sharper on masculine eyes)
      const irisR = Math.min(eyeW * (isMale ? 0.52 : 0.6), eyeH * (isMale ? 0.86 : 0.92));
      ctx.fillStyle = '#090f22';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, irisR, irisR * (isMale ? 1.02 : 1.08), 0, 0, Math.PI * 2);
      ctx.fill();

      // Multi-stop luminous jewel iris gradient
      const irisColor = new THREE.Color(config.eyeColor);
      const deepIris = irisColor.clone().multiplyScalar(0.26).getStyle();
      const brightIris = irisColor.clone().lerp(new THREE.Color('#ffffff'), isMale ? 0.36 : 0.54).getStyle();
      const irisGrad = ctx.createLinearGradient(cx, cy - irisR, cx, cy + irisR);
      irisGrad.addColorStop(0, deepIris);
      irisGrad.addColorStop(0.4, config.eyeColor);
      irisGrad.addColorStop(0.78, brightIris);
      irisGrad.addColorStop(1, isMale ? brightIris : '#ffffff');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, irisR * 0.9, irisR * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft lower crescent glow
      ctx.fillStyle = isMale ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + irisR * 0.56, irisR * 0.58, irisR * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep crisp pupil
      ctx.fillStyle = '#070a18';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, irisR * 0.38, irisR * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp specular catchlights (restrained on male, sparkling on female)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - irisR * 0.34, cy - irisR * 0.32, irisR * (isMale ? 0.2 : 0.27), irisR * (isMale ? 0.16 : 0.22), -0.25, 0, Math.PI * 2);
      ctx.fill();
      if (!isMale) {
        ctx.beginPath();
        ctx.arc(cx + irisR * 0.35, cy + irisR * 0.34, irisR * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx - irisR * 0.12, cy - irisR * 0.52, irisR * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Double eyelid crease
      ctx.strokeStyle = isMale ? 'rgba(82, 46, 38, 0.62)' : 'rgba(104, 54, 46, 0.5)';
      ctx.lineWidth = isMale ? 4.2 : 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeW + 14, cy - eyeH * 0.6 - tilt * 0.4);
      ctx.quadraticCurveTo(cx, cy - eyeH * 1.18, cx + eyeW - 14, cy - eyeH * 0.6 + tilt * 0.4);
      ctx.stroke();

      // Upper eyelash (clean & understated on male, lush curved wing on female)
      ctx.strokeStyle = '#0e0c14';
      ctx.lineWidth = isMale ? 16 : config.eyeStyle === 'mystic' ? 23 : 20.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeW - 6, cy + 5 - tilt * 0.45);
      ctx.quadraticCurveTo(cx, cy - eyeH * (isMale ? 1.06 : 1.18), cx + eyeW + 6, cy + 5 + tilt * 0.45);
      ctx.stroke();

      if (!isMale) {
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(cx + outerDir * (eyeW + 2), cy + 1);
        ctx.lineTo(cx + outerDir * (eyeW + 26), cy - 17);
        ctx.stroke();
      }

      // Lower lash line hint
      ctx.strokeStyle = 'rgba(28, 22, 34, 0.5)';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(cx - eyeW * 0.6, cy + eyeH * 0.64);
      ctx.quadraticCurveTo(cx, cy + eyeH * 0.78, cx + eyeW * 0.6, cy + eyeH * 0.64);
      ctx.stroke();

      // Sculpted Eyebrow (thicker, lower, straighter on masculine faces)
      const browColor = new THREE.Color(config.hairColor);
      if (browColor.getHSL({ h: 0, s: 0, l: 0 }).l > 0.58) {
        browColor.multiplyScalar(0.42);
      }
      ctx.strokeStyle = browColor.getStyle();
      const browThick =
        config.eyebrowStyle === 'bold'
          ? 24
          : isMale
            ? 20
            : 14;
      ctx.lineWidth = browThick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const sign = isLeft ? 1 : -1;
      const browY = isMale ? cy - eyeH - 22 : cy - eyeH - 32;
      if (config.eyebrowStyle === 'straight' || (isMale && config.eyebrowStyle !== 'gentle' && config.eyebrowStyle !== 'arched')) {
        ctx.moveTo(cx - 98, browY - sign * (isMale ? 9 : 2));
        ctx.lineTo(cx + 98, browY + sign * (isMale ? 9 : 2));
      } else if (config.eyebrowStyle === 'gentle') {
        ctx.moveTo(cx - 84, browY + sign * 8);
        ctx.quadraticCurveTo(cx, browY - 16, cx + 84, browY - sign * 8);
      } else if (config.eyebrowStyle === 'bold') {
        ctx.moveTo(cx - 100, browY - sign * 12);
        ctx.quadraticCurveTo(cx, browY - 20, cx + 100, browY + sign * 10);
      } else {
        ctx.moveTo(cx - 86, browY - sign * 8);
        ctx.quadraticCurveTo(cx, browY - 30, cx + 86, browY + sign * 8);
      }
      ctx.stroke();
    };

    // Slightly wider eye spacing feels much more natural & balanced on the sculpted head
    drawEye(312, true);
    drawEye(712, false);

    // Sculpted Nose bridge & crisp nostril hint
    ctx.fillStyle = isMale ? 'rgba(92, 50, 40, 0.56)' : 'rgba(116, 62, 52, 0.46)';
    if (config.noseStyle === 'prominent' || (isMale && config.noseStyle !== 'delicate' && config.noseStyle !== 'anime')) {
      ctx.beginPath();
      ctx.moveTo(512, 534);
      ctx.lineTo(494, 634);
      ctx.lineTo(526, 646);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 240, 230, 0.25)';
      ctx.beginPath();
      ctx.moveTo(512, 536);
      ctx.lineTo(518, 632);
      ctx.lineTo(504, 632);
      ctx.closePath();
      ctx.fill();
    } else if (config.noseStyle === 'defined') {
      ctx.beginPath();
      ctx.moveTo(512, 556);
      ctx.lineTo(501, 636);
      ctx.lineTo(523, 644);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(512, 620);
      ctx.lineTo(504, 642);
      ctx.lineTo(520, 640);
      ctx.closePath();
      ctx.fill();
    }

    const mouthY = 758;

    // Optional Masculine Facial Hair (natural shaded & textured stubble / mustache / short_beard / full_beard)
    const fh = config.facialHair ?? 'none';
    if (fh !== 'none') {
      const fCol = new THREE.Color(config.hairColor);
      if (fCol.getHSL({ h: 0, s: 0, l: 0 }).l > 0.62) fCol.multiplyScalar(0.45);
      // Warm dark charcoal/brown tint so pure black looks textured and natural under studio lighting
      fCol.lerp(new THREE.Color('#2c221e'), 0.28);
      const r = Math.round(fCol.r * 255);
      const g = Math.round(fCol.g * 255);
      const b = Math.round(fCol.b * 255);

      const drawHairStrokes = (
        xMin: number,
        xMax: number,
        yFn: (x: number) => [number, number],
        count: number,
        alpha: number,
        len: number,
      ) => {
        ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          // Deterministic pseudo-random distribution so face never flickers
          const h1 = Math.sin(i * 12.9898) * 43758.5453;
          const u = h1 - Math.floor(h1);
          const h2 = Math.sin(i * 78.233 + 1.3) * 19453.21;
          const v = h2 - Math.floor(h2);
          const px = xMin + u * (xMax - xMin);
          const [y0, y1] = yFn(px);
          if (y1 <= y0) continue;
          const py = y0 + v * (y1 - y0);
          const lean = ((px - 512) / 300) * 5;
          ctx.moveTo(px, py);
          ctx.lineTo(px + lean, py + len);
        }
        ctx.stroke();
      };

      if (fh === 'stubble') {
        const stGrad = ctx.createRadialGradient(512, 835, 30, 512, 835, 290);
        stGrad.addColorStop(0, `rgba(${r},${g},${b},0.24)`);
        stGrad.addColorStop(0.68, `rgba(${r},${g},${b},0.16)`);
        stGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = stGrad;
        ctx.beginPath();
        ctx.ellipse(512, 845, 295, 175, 0, 0, Math.PI * 2);
        ctx.fill();
        drawHairStrokes(
          255,
          769,
          (px) => {
            const dx = Math.abs(px - 512) / 260;
            const top = 795 - dx * dx * 65;
            const bot = 980 - dx * dx * 120;
            return [top, bot];
          },
          520,
          0.32,
          5,
        );
        // Subtle stubble above upper lip
        drawHairStrokes(440, 584, () => [mouthY - 40, mouthY - 12], 80, 0.28, 4);
      } else if (fh === 'mustache' || fh === 'short_beard' || fh === 'full_beard') {
        // Tapered natural mustache sitting cleanly right above the upper lip
        const mGrad = ctx.createLinearGradient(512, mouthY - 46, 512, mouthY - 6);
        mGrad.addColorStop(0, `rgba(${r},${g},${b},0.65)`);
        mGrad.addColorStop(1, `rgba(${r},${g},${b},0.9)`);
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.moveTo(418, mouthY + 4);
        ctx.quadraticCurveTo(448, mouthY - 38, 512, mouthY - 32);
        ctx.quadraticCurveTo(576, mouthY - 38, 606, mouthY + 4);
        ctx.quadraticCurveTo(574, mouthY - 14, 512, mouthY - 12);
        ctx.quadraticCurveTo(450, mouthY - 14, 418, mouthY + 4);
        ctx.closePath();
        ctx.fill();
      }

      if (fh === 'short_beard' || fh === 'full_beard') {
        const isFull = fh === 'full_beard';
        const bGrad = ctx.createLinearGradient(512, isFull ? 660 : 755, 512, 1020);
        bGrad.addColorStop(0, `rgba(${r},${g},${b},${isFull ? 0.58 : 0.42})`);
        bGrad.addColorStop(0.28, `rgba(${r},${g},${b},${isFull ? 0.84 : 0.72})`);
        bGrad.addColorStop(1, `rgba(${r},${g},${b},${isFull ? 0.92 : 0.82})`);
        ctx.fillStyle = bGrad;

        ctx.beginPath();
        if (isFull) {
          // Natural full beard anchored smoothly from sideburns across lower jaw & chin, wrapping around mouth
          ctx.moveTo(206, 610);
          ctx.quadraticCurveTo(212, 920, 512, 1024);
          ctx.quadraticCurveTo(812, 920, 818, 610);
          // Upper cheek contour curving cleanly into mustache corners (no clown smile!)
          ctx.quadraticCurveTo(758, 708, 678, 738);
          ctx.quadraticCurveTo(632, 756, 604, mouthY + 2);
          // Dip slightly around mouth opening leaving upper/lower lip natural
          ctx.quadraticCurveTo(604, mouthY + 46, 512, mouthY + 52);
          ctx.quadraticCurveTo(420, mouthY + 46, 420, mouthY + 2);
          ctx.quadraticCurveTo(392, 756, 346, 738);
          ctx.quadraticCurveTo(266, 708, 206, 610);
        } else {
          // Trimmed sleek chin beard + jaw fade connecting naturally near mouth corners
          ctx.moveTo(298, 758);
          ctx.quadraticCurveTo(340, 955, 512, 1012);
          ctx.quadraticCurveTo(684, 955, 726, 758);
          ctx.quadraticCurveTo(656, 804, 598, mouthY + 42);
          ctx.quadraticCurveTo(512, mouthY + 56, 426, mouthY + 42);
          ctx.quadraticCurveTo(368, 804, 298, 758);
        }
        ctx.closePath();
        ctx.fill();

        // Subtle soul patch right under lower lip for cohesive realism
        ctx.fillStyle = `rgba(${r},${g},${b},${isFull ? 0.85 : 0.72})`;
        ctx.beginPath();
        ctx.ellipse(512, mouthY + 34, 24, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fine vertical beard strand texture overlay so it never looks like flat paint
        drawHairStrokes(
          isFull ? 235 : 325,
          isFull ? 789 : 699,
          (px) => {
            const dx = Math.abs(px - 512) / (isFull ? 280 : 190);
            if (dx < 0.32) return [mouthY + 44, 1010];
            return [isFull ? 730 - dx * 45 : 795, 995 - dx * dx * 120];
          },
          isFull ? 440 : 240,
          0.3,
          14,
        );
      }
    }

    // Crisp Readable Mouth Line & Subtle Lower Lip Shade
    ctx.strokeStyle = isMale ? '#552c24' : '#7a2b2b';
    ctx.lineWidth = isMale ? 11.5 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const mw = isMale ? 76 : 60;
    if (config.mouthStyle === 'smile') {
      ctx.moveTo(512 - mw, mouthY - 4);
      ctx.quadraticCurveTo(512, mouthY + (isMale ? 20 : 28), 512 + mw, mouthY - 4);
      ctx.stroke();
    } else if (config.mouthStyle === 'smirk') {
      ctx.moveTo(512 - mw + 4, mouthY + 6);
      ctx.quadraticCurveTo(512 + 12, mouthY + 10, 512 + mw + 6, mouthY - 14);
      ctx.stroke();
    } else if (config.mouthStyle === 'calm') {
      ctx.moveTo(512 - mw + 8, mouthY + 2);
      ctx.quadraticCurveTo(512, mouthY + 10, 512 + mw - 8, mouthY + 2);
      ctx.stroke();
    } else if (config.mouthStyle === 'serious') {
      ctx.moveTo(512 - mw + 4, mouthY + 4);
      ctx.lineTo(512 + mw - 4, mouthY + 1);
      ctx.stroke();
    } else {
      ctx.moveTo(512 - mw + 4, mouthY + 3);
      ctx.quadraticCurveTo(512 + 6, mouthY + 16, 512 + mw, mouthY - 6);
      ctx.stroke();
    }
    ctx.fillStyle = isMale ? 'rgba(124, 68, 56, 0.22)' : 'rgba(204, 96, 102, 0.32)';
    ctx.beginPath();
    ctx.ellipse(512, mouthY + 19, isMale ? 40 : 32, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([84, 148, 212, 255]);
  const gradientMap = new THREE.DataTexture(colors, 4, 1, THREE.RedFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

export function createCharacterMaterialSet(
  config: ResolvedCharacterConfig,
): CharacterMaterialSet {
  const isToon = config.materialMode === 'cel_toon';
  const toonGradient = isToon ? createToonGradientMap() : null;

  const wovenMaps = createFabricNormalAndRoughness('woven');
  const leatherMaps = createFabricNormalAndRoughness('leather');
  const armorMaps = createFabricNormalAndRoughness('armor');
  const silkMaps = createFabricNormalAndRoughness('silk');
  const hairMaps = createHairStrandTextures(config.hairColor, config.hairHighlightColor);
  const hairHighlightTone = new THREE.Color(config.hairColor)
    .lerp(new THREE.Color(config.hairHighlightColor), 0.065)
    .getStyle();
  const hairHighlightMaps = createHairStrandTextures(
    hairHighlightTone,
    config.hairHighlightColor,
  );
  const faceTex = createAnimeFaceTexture(config);

  const skin = isToon
    ? new THREE.MeshToonMaterial({
        color: config.skinColor,
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.skinColor,
        roughness: 0.84,
        metalness: 0.0,
        envMapIntensity: 0.08,
        sheen: 0.04,
        sheenRoughness: 0.92,
        sheenColor: new THREE.Color('#ffd3c4'),
      });

  const faceFront = isToon
    ? new THREE.MeshToonMaterial({
        map: faceTex,
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        map: faceTex,
        roughness: 0.82,
        metalness: 0.0,
        envMapIntensity: 0.08,
        sheen: 0.04,
        sheenRoughness: 0.92,
        sheenColor: new THREE.Color('#ffd8cc'),
      });

  const hair = isToon
    ? new THREE.MeshToonMaterial({
        map: hairMaps.map,
        normalMap: hairMaps.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        gradientMap: toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        map: hairMaps.map,
        normalMap: hairMaps.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughness: 0.66,
        metalness: 0.01,
        envMapIntensity: 0.16,
      });

  const hairHighlight = isToon
    ? new THREE.MeshToonMaterial({
        map: hairHighlightMaps.map,
        normalMap: hairHighlightMaps.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        gradientMap: toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        map: hairHighlightMaps.map,
        normalMap: hairHighlightMaps.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughness: 0.62,
        metalness: 0.02,
        envMapIntensity: 0.18,
      });

  const primaryFabric = isToon
    ? new THREE.MeshToonMaterial({
        color: config.outfitPrimaryColor,
        normalMap: wovenMaps.normalMap,
        normalScale: new THREE.Vector2(0.14, 0.14),
        gradientMap: toonGradient,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.outfitPrimaryColor,
        normalMap: wovenMaps.normalMap,
        normalScale: new THREE.Vector2(0.14, 0.14),
        roughnessMap: wovenMaps.roughnessMap,
        roughness: 0.88,
        metalness: 0.02,
        envMapIntensity: 0.22,
        sheen: 0.12,
        sheenRoughness: 0.84,
        sheenColor: new THREE.Color(config.outfitPrimaryColor).lerp(new THREE.Color('#ffffff'), 0.2),
        side: THREE.DoubleSide,
      });

  const secondaryFabric = isToon
    ? new THREE.MeshToonMaterial({
        color: config.outfitSecondaryColor,
        normalMap: silkMaps.normalMap,
        normalScale: new THREE.Vector2(0.12, 0.12),
        gradientMap: toonGradient,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.outfitSecondaryColor,
        normalMap: silkMaps.normalMap,
        normalScale: new THREE.Vector2(0.12, 0.12),
        roughnessMap: silkMaps.roughnessMap,
        roughness: 0.84,
        metalness: 0.02,
        envMapIntensity: 0.22,
        sheen: 0.1,
        sheenRoughness: 0.78,
        side: THREE.DoubleSide,
      });

  const outerwearFabric = isToon
    ? new THREE.MeshToonMaterial({
        color: config.outfitSecondaryColor,
        normalMap: leatherMaps.normalMap,
        normalScale: new THREE.Vector2(0.14, 0.14),
        gradientMap: toonGradient,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.outfitSecondaryColor,
        normalMap: leatherMaps.normalMap,
        normalScale: new THREE.Vector2(0.14, 0.14),
        roughnessMap: leatherMaps.roughnessMap,
        roughness: 0.86,
        metalness: 0.02,
        envMapIntensity: 0.16,
        sheen: 0.08,
        side: THREE.DoubleSide,
      });

  const footwear = isToon
    ? new THREE.MeshToonMaterial({
        color: config.footwearColor,
        normalMap: leatherMaps.normalMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
        gradientMap: toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: config.footwearColor,
        normalMap: leatherMaps.normalMap,
        normalScale: new THREE.Vector2(0.2, 0.2),
        roughnessMap: leatherMaps.roughnessMap,
        roughness: 0.52,
        metalness: 0.12,
        envMapIntensity: 0.42,
      });

  const metalAccent = new THREE.MeshPhysicalMaterial({
    color: config.accentColor,
    normalMap: armorMaps.normalMap,
    normalScale: new THREE.Vector2(0.15, 0.15),
    roughnessMap: armorMaps.roughnessMap,
    roughness: 0.26,
    metalness: 0.85,
    envMapIntensity: 0.9,
    clearcoat: 0.2,
  });

  const darkGrip = new THREE.MeshStandardMaterial({
    color: '#1b1d26',
    normalMap: leatherMaps.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.68,
    metalness: 0.12,
    envMapIntensity: 0.35,
  });

  const emissiveGlow = new THREE.MeshStandardMaterial({
    color: config.eyeColor,
    emissive: config.eyeColor,
    emissiveIntensity: 1.25,
    roughness: 0.25,
    metalness: 0.25,
  });

  const glassLens = new THREE.MeshPhysicalMaterial({
    color: '#a8d8ff',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
  });

  return {
    skin,
    faceFront,
    hair,
    hairHighlight,
    primaryFabric,
    secondaryFabric,
    outerwearFabric,
    footwear,
    metalAccent,
    darkGrip,
    emissiveGlow,
    glassLens,
  };
}
