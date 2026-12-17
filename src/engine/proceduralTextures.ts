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
      let r = 190;
      if (kind === 'woven') {
        const warp = Math.sin(x * 0.785) * 0.5 + 0.5;
        const weft = Math.sin(y * 0.785) * 0.5 + 0.5;
        const checker = ((x >> 2) + (y >> 2)) & 1;
        h = (checker ? warp : weft) * 0.65 + 0.2;
        r = Math.round(175 + (1 - h) * 55);
      } else if (kind === 'leather') {
        const cell =
          Math.sin(x * 0.52 + Math.cos(y * 0.44)) *
          Math.cos(y * 0.48 - Math.sin(x * 0.37));
        h = 0.5 + cell * 0.35;
        r = Math.round(115 + (0.5 - cell * 0.3) * 75);
      } else if (kind === 'armor') {
        const brush = Math.sin(y * 1.45) * 0.14 + Math.sin(x * 0.25) * 0.08;
        h = 0.5 + brush;
        r = Math.round(58 + Math.abs(brush) * 80);
      } else {
        // silk / smooth coat weave
        const diag = Math.sin((x + y) * 0.55) * 0.22;
        h = 0.5 + diag;
        r = Math.round(135 + diag * 40);
      }

      heights[y * size + x] = h;
      const idx = (y * size + x) * 4;
      rough[idx] = r;
      rough[idx + 1] = r;
      rough[idx + 2] = r;
      rough[idx + 3] = 255;
    }
  }

  const repeat = kind === 'armor' ? 2 : 4;
  const strength = kind === 'woven' ? 1.8 : kind === 'leather' ? 2.1 : kind === 'armor' ? 0.9 : 1.1;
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
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);

    // Longitudinal anisotropic hair strand shading
    for (let x = 0; x < 256; x += 4) {
      const wave = Math.sin(x * 0.28) * 0.5 + 0.5;
      ctx.fillStyle =
        wave > 0.72
          ? 'rgba(255, 255, 255, 0.11)'
          : wave < 0.28
            ? 'rgba(0, 0, 0, 0.16)'
            : 'rgba(255, 255, 255, 0.03)';
      ctx.fillRect(x, 0, 3, 256);
    }

    // Horizontal anime angel-ring specular halo band near crown/mid-strand
    const haloGrad = ctx.createLinearGradient(0, 62, 0, 128);
    haloGrad.addColorStop(0, 'rgba(255,255,255,0)');
    haloGrad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    haloGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(0, 62, 256, 66);

    // Soft tip gradient accent
    const tipGrad = ctx.createLinearGradient(0, 175, 0, 256);
    tipGrad.addColorStop(0, 'rgba(0,0,0,0)');
    tipGrad.addColorStop(1, highlightColor);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = tipGrad;
    ctx.fillRect(0, 175, 256, 81);
    ctx.globalAlpha = 1;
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
      nHeights[y * nSize + x] =
        0.5 + Math.sin(x * 0.9) * 0.35 + Math.sin(x * 1.9 + y * 0.08) * 0.12;
    }
  }
  const normalMap = heightFieldToNormalTexture(nSize, nSize, nHeights, 2.2, 2, 1);

  return { map, normalMap };
}

export function createAnimeFaceTexture(
  config: ResolvedCharacterConfig,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich warm-cool anime skin base
    ctx.fillStyle = config.skinColor;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle forehead & jaw ambient anime shading
    const jawShade = ctx.createRadialGradient(256, 252, 95, 256, 258, 265);
    jawShade.addColorStop(0, 'rgba(255,255,255,0.04)');
    jawShade.addColorStop(0.75, 'rgba(255,255,255,0)');
    jawShade.addColorStop(1, 'rgba(128, 72, 64, 0.17)');
    ctx.fillStyle = jawShade;
    ctx.fillRect(0, 0, 512, 512);

    // Delicate anime cheek blush & soft radial warmth
    const drawBlush = (cx: number, cy: number) => {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
      grad.addColorStop(0, 'rgba(242, 114, 122, 0.25)');
      grad.addColorStop(1, 'rgba(242, 114, 122, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBlush(160, 294);
    drawBlush(352, 294);

    // Eyes (VRoid / Anime studio crisp eye rendering)
    const drawEye = (cx: number, isLeft: boolean) => {
      const cy = 248;
      const eyeH =
        config.eyeStyle === 'gentle' ? 44 : config.eyeStyle === 'sharp' ? 31 : 39;
      const eyeW = config.eyeStyle === 'sharp' ? 40 : 35;

      // Upper eyelid crease shadow
      ctx.fillStyle = 'rgba(84, 48, 52, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 8, eyeW + 6, eyeH + 7, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Sclera with top lash cast shadow
      const scleraGrad = ctx.createLinearGradient(cx, cy - eyeH, cx, cy + eyeH);
      scleraGrad.addColorStop(0, '#c6d0e3');
      scleraGrad.addColorStop(0.24, '#fcfdff');
      scleraGrad.addColorStop(1, '#f4f7fc');
      ctx.fillStyle = scleraGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, eyeW, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp dark limbal iris ring
      ctx.fillStyle = '#0e1526';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, eyeW * 0.68, eyeH * 0.83, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rich dual-tone anime iris gradient
      const irisGrad = ctx.createLinearGradient(cx, cy - eyeH * 0.74, cx, cy + eyeH * 0.74);
      irisGrad.addColorStop(0, '#0a0f1f');
      irisGrad.addColorStop(0.38, config.eyeColor);
      irisGrad.addColorStop(0.84, '#dff4ff');
      irisGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, eyeW * 0.62, eyeH * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      // Luminous crescent bounce light in lower iris
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + eyeH * 0.38, eyeW * 0.4, eyeH * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep dark pupil
      ctx.fillStyle = '#070a12';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, eyeW * 0.25, eyeH * 0.33, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp multi-catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - 10, cy - 12, 9, 6.8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 10, cy + 12, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(cx + 11, cy - 13, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Double lash fold + main winged upper eyelash
      const tilt = config.eyeStyle === 'sharp' ? (isLeft ? 7 : -7) : 0;
      const outerDir = isLeft ? -1 : 1;
      ctx.strokeStyle = 'rgba(110, 62, 54, 0.42)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - eyeW + 4, cy - eyeH - 2 - tilt * 0.4);
      ctx.quadraticCurveTo(cx, cy - eyeH - 13, cx + eyeW - 4, cy - eyeH - 2 + tilt * 0.4);
      ctx.stroke();

      ctx.strokeStyle = '#0c101b';
      ctx.lineWidth = config.eyeStyle === 'mystic' ? 8.2 : 7.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeW - 5, cy - 7 - tilt);
      ctx.quadraticCurveTo(cx, cy - eyeH - 9, cx + eyeW + 5, cy - 7 + tilt);
      ctx.stroke();

      // Delicate outer wing flick
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(cx + outerDir * (eyeW + 2), cy - 8);
      ctx.lineTo(cx + outerDir * (eyeW + 10), cy - 13);
      ctx.stroke();

      // Subtle lower eyelash accent
      ctx.strokeStyle = 'rgba(20, 24, 38, 0.45)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - eyeW * 0.65, cy + eyeH - 3);
      ctx.quadraticCurveTo(cx, cy + eyeH + 3, cx + eyeW * 0.65, cy + eyeH - 3);
      ctx.stroke();

      // Eyebrow based on eyebrowStyle
      ctx.strokeStyle = config.hairColor;
      ctx.lineWidth = config.eyebrowStyle === 'bold' ? 8.5 : 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const sign = isLeft ? 1 : -1;
      if (config.eyebrowStyle === 'straight') {
        ctx.moveTo(cx - 32, cy - eyeH - 24);
        ctx.lineTo(cx + 32, cy - eyeH - 24);
      } else if (config.eyebrowStyle === 'gentle') {
        ctx.moveTo(cx - 30, cy - eyeH - 20 + sign * 4);
        ctx.quadraticCurveTo(cx, cy - eyeH - 32, cx + 30, cy - eyeH - 20 - sign * 4);
      } else if (config.eyebrowStyle === 'bold') {
        ctx.moveTo(cx - 33, cy - eyeH - 25 - sign * 7);
        ctx.quadraticCurveTo(cx, cy - eyeH - 31, cx + 33, cy - eyeH - 21 + sign * 7);
      } else {
        // arched
        ctx.moveTo(cx - 32, cy - eyeH - 21 - sign * 4);
        ctx.quadraticCurveTo(cx, cy - eyeH - 35, cx + 32, cy - eyeH - 21 + sign * 4);
      }
      ctx.stroke();
    };

    drawEye(188, true);
    drawEye(324, false);

    // Nose based on noseStyle
    ctx.strokeStyle = 'rgba(110, 62, 50, 0.42)';
    ctx.lineCap = 'round';
    if (config.noseStyle === 'defined') {
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(256, 266);
      ctx.lineTo(252, 297);
      ctx.lineTo(259, 300);
      ctx.stroke();
    } else if (config.noseStyle === 'anime') {
      ctx.fillStyle = 'rgba(110, 62, 50, 0.45)';
      ctx.beginPath();
      ctx.arc(255, 296, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(256, 275);
      ctx.lineTo(253, 296);
      ctx.stroke();
    }

    // Mouth based on mouthStyle
    ctx.strokeStyle = '#7c3f38';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (config.mouthStyle === 'smile') {
      ctx.moveTo(234, 333);
      ctx.quadraticCurveTo(256, 353, 278, 333);
      ctx.stroke();
      ctx.fillStyle = 'rgba(220, 102, 108, 0.25)';
      ctx.beginPath();
      ctx.ellipse(256, 344, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (config.mouthStyle === 'smirk') {
      ctx.moveTo(238, 338);
      ctx.quadraticCurveTo(260, 344, 282, 326);
      ctx.stroke();
    } else if (config.mouthStyle === 'calm') {
      ctx.moveTo(240, 336);
      ctx.quadraticCurveTo(256, 341, 272, 336);
      ctx.stroke();
    } else if (config.mouthStyle === 'serious') {
      ctx.moveTo(238, 338);
      ctx.lineTo(274, 337);
      ctx.stroke();
    } else {
      // confident
      ctx.moveTo(236, 336);
      ctx.quadraticCurveTo(260, 345, 280, 330);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([78, 138, 208, 255]);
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
  const faceTex = createAnimeFaceTexture(config);

  const skin = isToon
    ? new THREE.MeshToonMaterial({
        color: config.skinColor,
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.skinColor,
        roughness: 0.64,
        metalness: 0.0,
        sheen: 0.16,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color('#ffd3c4'),
      });

  const faceFront = isToon
    ? new THREE.MeshToonMaterial({
        map: faceTex,
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        map: faceTex,
        roughness: 0.62,
        metalness: 0.0,
        sheen: 0.14,
        sheenRoughness: 0.8,
        sheenColor: new THREE.Color('#ffd8cc'),
      });

  const hair = isToon
    ? new THREE.MeshToonMaterial({
        map: hairMaps.map,
        normalMap: hairMaps.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        map: hairMaps.map,
        normalMap: hairMaps.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughness: 0.36,
        metalness: 0.08,
        anisotropy: 0.75,
        clearcoat: 0.35,
        clearcoatRoughness: 0.4,
      });

  const hairHighlight = isToon
    ? new THREE.MeshToonMaterial({
        color: config.hairHighlightColor,
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.hairHighlightColor,
        roughness: 0.34,
        metalness: 0.12,
        clearcoat: 0.4,
      });

  const primaryFabric = isToon
    ? new THREE.MeshToonMaterial({
        color: config.outfitPrimaryColor,
        normalMap: wovenMaps.normalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.outfitPrimaryColor,
        normalMap: wovenMaps.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: wovenMaps.roughnessMap,
        roughness: 0.84,
        metalness: 0.06,
        sheen: 0.42,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(config.outfitPrimaryColor).lerp(new THREE.Color('#ffffff'), 0.35),
      });

  const secondaryFabric = isToon
    ? new THREE.MeshToonMaterial({
        color: config.outfitSecondaryColor,
        normalMap: silkMaps.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.outfitSecondaryColor,
        normalMap: silkMaps.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: silkMaps.roughnessMap,
        roughness: 0.68,
        metalness: 0.14,
        sheen: 0.35,
        sheenRoughness: 0.55,
      });

  const outerwearFabric = isToon
    ? new THREE.MeshToonMaterial({
        color: config.outfitSecondaryColor,
        normalMap: leatherMaps.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        gradientMap: toonGradient,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.outfitSecondaryColor,
        normalMap: leatherMaps.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: leatherMaps.roughnessMap,
        roughness: 0.58,
        metalness: 0.12,
        sheen: 0.28,
        clearcoat: 0.14,
        clearcoatRoughness: 0.5,
        side: THREE.DoubleSide,
      });

  const footwear = isToon
    ? new THREE.MeshToonMaterial({
        color: config.footwearColor,
        normalMap: leatherMaps.normalMap,
        gradientMap: toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: config.footwearColor,
        normalMap: leatherMaps.normalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughnessMap: leatherMaps.roughnessMap,
        roughness: 0.42,
        metalness: 0.22,
        clearcoat: 0.32,
        clearcoatRoughness: 0.35,
      });

  const metalAccent = new THREE.MeshPhysicalMaterial({
    color: config.accentColor,
    normalMap: armorMaps.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: armorMaps.roughnessMap,
    roughness: 0.24,
    metalness: 0.9,
    anisotropy: 0.65,
    clearcoat: 0.25,
  });

  const darkGrip = new THREE.MeshStandardMaterial({
    color: '#171a22',
    normalMap: leatherMaps.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.62,
    metalness: 0.2,
  });

  const emissiveGlow = new THREE.MeshStandardMaterial({
    color: config.eyeColor,
    emissive: config.eyeColor,
    emissiveIntensity: 1.45,
    roughness: 0.22,
    metalness: 0.3,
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
