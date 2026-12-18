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
    const baseShade = ctx.createRadialGradient(512, 510, 180, 512, 530, 500);
    baseShade.addColorStop(0, 'rgba(255,255,255,0.03)');
    baseShade.addColorStop(0.66, 'rgba(255,255,255,0)');
    baseShade.addColorStop(1, 'rgba(130, 68, 56, 0.2)');
    ctx.fillStyle = baseShade;
    ctx.fillRect(0, 0, 1024, 1024);

    // Delicate anime cheek blush right below outer eye corners
    const drawBlush = (cx: number, cy: number) => {
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 88);
      grad.addColorStop(0, 'rgba(232, 108, 118, 0.28)');
      grad.addColorStop(1, 'rgba(232, 108, 118, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 88, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBlush(296, 616);
    drawBlush(728, 616);

    // Crisp Expressive Anime Eyes (properly centered, larger, jewel-like spacing)
    const drawEye = (cx: number, isLeft: boolean) => {
      const cy = 502;
      const eyeH =
        config.eyeStyle === 'gentle'
          ? 104
          : config.eyeStyle === 'mystic'
            ? 100
            : config.eyeStyle === 'sharp'
              ? 82
              : 96;
      const eyeW = config.eyeStyle === 'sharp' ? 116 : 112;
      const tilt = config.eyeStyle === 'sharp' ? (isLeft ? 10 : -10) : isLeft ? 3 : -3;
      const outerDir = isLeft ? -1 : 1;

      // Soft upper orbital crease shadow
      const orbGrad = ctx.createLinearGradient(cx, cy - eyeH - 36, cx, cy - 8);
      orbGrad.addColorStop(0, 'rgba(105, 58, 48, 0.2)');
      orbGrad.addColorStop(1, 'rgba(105, 58, 48, 0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 22, eyeW + 20, eyeH + 14, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Almond sclera shape (clipped cleanly)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - eyeW, cy + 8 - tilt * 0.4);
      ctx.quadraticCurveTo(cx, cy - eyeH * 1.18, cx + eyeW, cy + 8 + tilt * 0.4);
      ctx.quadraticCurveTo(cx, cy + eyeH * 0.96, cx - eyeW, cy + 8 - tilt * 0.4);
      ctx.closePath();

      const scleraGrad = ctx.createLinearGradient(cx, cy - eyeH, cx, cy + eyeH);
      scleraGrad.addColorStop(0, '#c0cbe0');
      scleraGrad.addColorStop(0.28, '#fafcff');
      scleraGrad.addColorStop(1, '#eef3fc');
      ctx.fillStyle = scleraGrad;
      ctx.fill();
      ctx.clip();

      // Soft upper eyelash cast shadow across sclera & iris
      const lashShadow = ctx.createLinearGradient(cx, cy - eyeH * 0.95, cx, cy - eyeH * 0.25);
      lashShadow.addColorStop(0, 'rgba(20, 26, 48, 0.45)');
      lashShadow.addColorStop(1, 'rgba(20, 26, 48, 0)');
      ctx.fillStyle = lashShadow;
      ctx.fillRect(cx - eyeW - 20, cy - eyeH - 20, (eyeW + 20) * 2, eyeH);

      // Rich dark limbal outer iris ring
      const irisR = Math.min(eyeW * 0.62, eyeH * 0.94);
      ctx.fillStyle = '#090f22';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, irisR, irisR * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();

      // Multi-stop luminous jewel iris gradient
      const irisColor = new THREE.Color(config.eyeColor);
      const deepIris = irisColor.clone().multiplyScalar(0.28).getStyle();
      const brightIris = irisColor.clone().lerp(new THREE.Color('#ffffff'), 0.56).getStyle();
      const irisGrad = ctx.createLinearGradient(cx, cy - irisR, cx, cy + irisR);
      irisGrad.addColorStop(0, deepIris);
      irisGrad.addColorStop(0.38, config.eyeColor);
      irisGrad.addColorStop(0.76, brightIris);
      irisGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, irisR * 0.9, irisR * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft lower crescent glow
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + irisR * 0.58, irisR * 0.62, irisR * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep crisp pupil with soft vertical stretch
      ctx.fillStyle = '#070a18';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, irisR * 0.39, irisR * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp anime specular catchlights (big upper glint + tiny star glint)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - irisR * 0.34, cy - irisR * 0.34, irisR * 0.28, irisR * 0.22, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + irisR * 0.35, cy + irisR * 0.34, irisR * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - irisR * 0.12, cy - irisR * 0.54, irisR * 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Double eyelid line
      ctx.strokeStyle = 'rgba(104, 54, 46, 0.5)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeW + 14, cy - eyeH * 0.62 - tilt * 0.4);
      ctx.quadraticCurveTo(cx, cy - eyeH * 1.24, cx + eyeW - 14, cy - eyeH * 0.62 + tilt * 0.4);
      ctx.stroke();

      // Lush curved upper eyelash & outer wing
      ctx.strokeStyle = '#12101a';
      ctx.lineWidth = config.eyeStyle === 'mystic' ? 19 : 17.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeW - 8, cy + 5 - tilt * 0.45);
      ctx.quadraticCurveTo(cx, cy - eyeH * 1.18, cx + eyeW + 8, cy + 5 + tilt * 0.45);
      ctx.stroke();

      ctx.lineWidth = 9.0;
      ctx.beginPath();
      ctx.moveTo(cx + outerDir * (eyeW + 2), cy + 1);
      ctx.lineTo(cx + outerDir * (eyeW + 28), cy - 18);
      ctx.stroke();

      // Delicate lower lash corner hint
      ctx.strokeStyle = 'rgba(28, 22, 34, 0.48)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - eyeW * 0.58, cy + eyeH * 0.66);
      ctx.quadraticCurveTo(cx, cy + eyeH * 0.8, cx + eyeW * 0.58, cy + eyeH * 0.66);
      ctx.stroke();

      // Sculpted Eyebrow (crisp contrast even on silver/white hair)
      const browColor = new THREE.Color(config.hairColor);
      if (browColor.getHSL({ h: 0, s: 0, l: 0 }).l > 0.58) {
        browColor.multiplyScalar(0.42);
      }
      ctx.strokeStyle = browColor.getStyle();
      ctx.lineWidth = config.eyebrowStyle === 'bold' ? 14 : 10.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const sign = isLeft ? 1 : -1;
      const browY = cy - eyeH - 32;
      if (config.eyebrowStyle === 'straight') {
        ctx.moveTo(cx - 84, browY);
        ctx.lineTo(cx + 84, browY);
      } else if (config.eyebrowStyle === 'gentle') {
        ctx.moveTo(cx - 78, browY + sign * 8);
        ctx.quadraticCurveTo(cx, browY - 18, cx + 78, browY - sign * 8);
      } else if (config.eyebrowStyle === 'bold') {
        ctx.moveTo(cx - 86, browY - sign * 12);
        ctx.quadraticCurveTo(cx, browY - 22, cx + 86, browY + sign * 10);
      } else {
        ctx.moveTo(cx - 80, browY - sign * 8);
        ctx.quadraticCurveTo(cx, browY - 28, cx + 80, browY + sign * 8);
      }
      ctx.stroke();
    };

    drawEye(332, true);
    drawEye(692, false);

    // Delicate anime nose highlight & tiny crisp shadow wedge
    ctx.fillStyle = 'rgba(116, 62, 52, 0.48)';
    if (config.noseStyle === 'defined') {
      ctx.beginPath();
      ctx.moveTo(512, 560);
      ctx.lineTo(504, 636);
      ctx.lineTo(520, 642);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(512, 622);
      ctx.lineTo(506, 642);
      ctx.lineTo(518, 638);
      ctx.closePath();
      ctx.fill();
    }

    // Refined anime mouth line & soft lower lip shade (no cartoon U-smile!)
    ctx.strokeStyle = '#733432';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const mouthY = 724;
    if (config.mouthStyle === 'smile') {
      ctx.moveTo(466, mouthY - 4);
      ctx.quadraticCurveTo(512, mouthY + 20, 558, mouthY - 4);
      ctx.stroke();
    } else if (config.mouthStyle === 'smirk') {
      ctx.moveTo(472, mouthY + 4);
      ctx.quadraticCurveTo(518, mouthY + 8, 560, mouthY - 11);
      ctx.stroke();
    } else if (config.mouthStyle === 'calm') {
      ctx.moveTo(476, mouthY + 1);
      ctx.quadraticCurveTo(512, mouthY + 7, 548, mouthY + 1);
      ctx.stroke();
    } else if (config.mouthStyle === 'serious') {
      ctx.moveTo(474, mouthY + 2);
      ctx.lineTo(550, mouthY);
      ctx.stroke();
    } else {
      ctx.moveTo(472, mouthY + 2);
      ctx.quadraticCurveTo(516, mouthY + 12, 556, mouthY - 5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(204, 96, 102, 0.22)';
    ctx.beginPath();
    ctx.ellipse(512, mouthY + 15, 28, 7, 0, 0, Math.PI * 2);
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
