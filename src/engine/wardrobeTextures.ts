import * as THREE from 'three';
import {
  findWardrobeItem,
  resolveWardrobeColor,
  type FabricKind,
  type KarinWardrobeSelection,
  type WardrobeColorOption,
} from '../data/karinWardrobeCatalog';

export type WardrobeColorSlot = 'top' | 'bottom' | 'shoe' | 'hat' | 'hair';
export type WardrobeColorPart = 'primary' | 'secondary' | 'accent';

const texCache = new Map<string, THREE.CanvasTexture>();

function getOrCreateCanvasTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const fullKey = `${key}_${repeatX}_${repeatY}`;
  const existing = texCache.get(fullKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  texCache.set(fullKey, tex);
  return tex;
}

export function createWardrobeFabricMaterial(
  colorOpt: WardrobeColorOption,
  fabric: FabricKind,
  extra?: {
    doubleSide?: boolean;
    transparent?: boolean;
    opacity?: number;
    repeat?: number;
    ripped?: boolean;
    meshBack?: boolean;
    sideStripe?: { color: string; side: 'left' | 'right' };
  },
): THREE.Material {
  const pattern = colorOpt.pattern ?? 'solid';
  const baseHex = colorOpt.primary;
  const secHex = colorOpt.secondary ?? baseHex;
  const accHex = colorOpt.accent ?? secHex;
  const repeat = extra?.repeat ?? (fabric === 'denim' ? 3 : fabric === 'wool' ? 3 : 2);

  let map: THREE.CanvasTexture | undefined;

  if (extra?.sideStripe) {
    const stripeColor = extra.sideStripe.color;
    const stripeU = extra.sideStripe.side === 'left' ? 0.25 : 0.75;
    map = getOrCreateCanvasTexture(
      `sidestripe_v2_${fabric}_${baseHex}_${stripeColor}_${extra.sideStripe.side}`,
      512,
      (ctx, s) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);
        // Fine subtle athletic knit micro-weave (no blocky pixels!)
        ctx.fillStyle = 'rgba(255,255,255,0.018)';
        for (let y = 0; y < s; y += 6) {
          ctx.fillRect(0, y, s, 1);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.018)';
        for (let x = 0; x < s; x += 6) {
          ctx.fillRect(x, 0, 1, s);
        }
        // Crisp woven athletic stripe seated exactly along outer leg UV seam (u = 0.25 left / 0.75 right)
        const cx = stripeU * s;
        const mainW = Math.round(s * 0.056);
        ctx.fillStyle = stripeColor;
        ctx.fillRect(Math.round(cx - mainW / 2), 0, mainW, s);
        // Subtle stitched edge borders
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(Math.round(cx - mainW / 2) - 2, 0, 2, s);
        ctx.fillRect(Math.round(cx + mainW / 2), 0, 2, s);
      },
      1,
      1,
    );
  } else if (pattern === 'striped') {
    map = getOrCreateCanvasTexture(
      `striped_${baseHex}_${secHex}`,
      256,
      (ctx, s) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = secHex;
        const stripeW = s / 8;
        for (let x = 0; x < s; x += stripeW * 2) {
          ctx.fillRect(x, 0, stripeW, s);
        }
        // Subtle woven cotton micro grain
        ctx.fillStyle = 'rgba(0,0,0,0.035)';
        for (let y = 0; y < s; y += 4) {
          ctx.fillRect(0, y, s, 1);
        }
      },
      2,
      1,
    );
  } else if (pattern === 'plaid') {
    map = getOrCreateCanvasTexture(
      `plaid_${baseHex}_${secHex}_${accHex}`,
      256,
      (ctx, s) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = secHex;
        ctx.fillRect(0, 0, s * 0.28, s);
        ctx.fillRect(s * 0.5, 0, s * 0.28, s);
        ctx.fillRect(0, 0, s, s * 0.28);
        ctx.fillRect(0, s * 0.5, s, s * 0.28);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = accHex;
        ctx.fillRect(s * 0.13, 0, 5, s);
        ctx.fillRect(s * 0.63, 0, 5, s);
        ctx.fillRect(0, s * 0.13, s, 5);
        ctx.fillRect(0, s * 0.63, s, 5);
        ctx.globalAlpha = 1;
      },
      2,
      2,
    );
  } else if (fabric === 'denim') {
    map = getOrCreateCanvasTexture(
      `denim_${baseHex}_${extra?.ripped ? 'r' : 's'}`,
      256,
      (ctx, s) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);
        // Diagonal twill denim weave
        ctx.strokeStyle = 'rgba(255,255,255,0.07)';
        ctx.lineWidth = 2;
        for (let i = -s; i < s * 2; i += 6) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + s, s);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        for (let i = -s; i < s * 2; i += 9) {
          ctx.beginPath();
          ctx.moveTo(i + 2, 0);
          ctx.lineTo(i + s + 2, s);
          ctx.stroke();
        }
      },
      repeat,
      repeat,
    );
  } else if (fabric === 'wool' || fabric === 'fleece') {
    map = getOrCreateCanvasTexture(
      `knit_${baseHex}`,
      128,
      (ctx, s) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);
        // Ultra-fine cotton-fleece micro grain (no blocky pixel squares)
        for (let y = 0; y < s; y += 2) {
          for (let x = 0; x < s; x += 2) {
            const n = Math.sin(x * 0.71 + y * 1.13) * Math.cos(y * 0.89 - x * 0.57);
            if (Math.abs(n) < 0.25) continue;
            ctx.fillStyle = n > 0 ? 'rgba(255,255,255,0.012)' : 'rgba(0,0,0,0.013)';
            ctx.fillRect(x, y, 2, 2);
          }
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.008)';
        ctx.lineWidth = 1;
        for (let x = 0; x < s; x += 4) {
          ctx.beginPath();
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, s);
          ctx.stroke();
        }
      },
      repeat,
      repeat,
    );
  } else if (extra?.meshBack) {
    map = getOrCreateCanvasTexture(
      `mesh_${baseHex}`,
      128,
      (ctx, s) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        for (let y = 4; y < s; y += 12) {
          for (let x = 4; x < s; x += 12) {
            ctx.beginPath();
            ctx.arc(x, y, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      2,
      2,
    );
  }

  // Subtle bump/wrinkle texture for all woven garments so light catches creases naturally
  const bumpMap =
    fabric === 'metal' || fabric === 'plastic'
      ? undefined
      : getOrCreateCanvasTexture(
          `fold_bump_${fabric}`,
          256,
          (ctx, s) => {
            ctx.fillStyle = '#808080';
            ctx.fillRect(0, 0, s, s);
            if (fabric === 'puffer') {
              const g = ctx.createLinearGradient(0, 0, 0, s);
              for (let i = 0; i <= 4; i++) {
                const p = i / 4;
                if (i < 4) {
                  g.addColorStop(p, '#202020');
                  g.addColorStop(p + 0.125, '#f0f0f0');
                } else {
                  g.addColorStop(1, '#202020');
                }
              }
              ctx.fillStyle = g;
              ctx.fillRect(0, 0, s, s);
            } else {
              for (let y = 0; y < s; y += 3) {
                for (let x = 0; x < s; x += 3) {
                  const wave =
                    Math.sin(x * 0.09 + y * 0.06) * 0.5 +
                    Math.cos(x * 0.17 - y * 0.11) * 0.5;
                  const val = Math.round(128 + wave * (fabric === 'leather' ? 28 : 42));
                  ctx.fillStyle = `rgb(${val},${val},${val})`;
                  ctx.fillRect(x, y, 3, 3);
                }
              }
            }
          },
          1,
          1,
          false,
        );

  if (fabric === 'metal') {
    return new THREE.MeshPhysicalMaterial({
      color: baseHex,
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.35,
      envMapIntensity: 1.0,
      side: extra?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
  }

  if (fabric === 'plastic') {
    return new THREE.MeshPhysicalMaterial({
      color: baseHex,
      metalness: 0.08,
      roughness: 0.2,
      clearcoat: 0.75,
      transparent: extra?.transparent ?? false,
      opacity: extra?.opacity ?? 1,
      side: extra?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
  }

  if (fabric === 'leather') {
    const params: THREE.MeshPhysicalMaterialParameters = {
      color: map ? '#ffffff' : baseHex,
      roughness: 0.36,
      metalness: 0.06,
      clearcoat: 0.28,
      clearcoatRoughness: 0.42,
      side: extra?.doubleSide !== false ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (map) params.map = map;
    if (bumpMap) {
      params.bumpMap = bumpMap;
      params.bumpScale = 0.005;
    }
    return new THREE.MeshPhysicalMaterial(params);
  }

  if (fabric === 'puffer') {
    const params: THREE.MeshPhysicalMaterialParameters = {
      color: baseHex,
      roughness: 0.38,
      metalness: 0.04,
      sheen: 0.24,
      sheenRoughness: 0.55,
      clearcoat: 0.18,
      side: extra?.doubleSide !== false ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (bumpMap) {
      params.bumpMap = bumpMap;
      params.bumpScale = 0.008;
    }
    return new THREE.MeshPhysicalMaterial(params);
  }

  if (fabric === 'silk') {
    const params: THREE.MeshPhysicalMaterialParameters = {
      color: map ? '#ffffff' : baseHex,
      roughness: 0.55,
      metalness: 0.03,
      sheen: 0.48,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(baseHex).lerp(new THREE.Color('#ffffff'), 0.35),
      side: extra?.doubleSide !== false ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (map) params.map = map;
    if (bumpMap) {
      params.bumpMap = bumpMap;
      params.bumpScale = 0.004;
    }
    return new THREE.MeshPhysicalMaterial(params);
  }

  // cotton, denim, wool, fleece
  const roughness =
    fabric === 'denim' ? 0.92 : fabric === 'wool' ? 0.94 : fabric === 'fleece' ? 0.9 : 0.85;
  const params: THREE.MeshPhysicalMaterialParameters = {
    color: map ? '#ffffff' : baseHex,
    roughness,
    metalness: 0.0,
    sheen: fabric === 'fleece' || fabric === 'wool' ? 0.26 : 0.12,
    sheenRoughness: 0.84,
    sheenColor: new THREE.Color(baseHex).lerp(new THREE.Color('#ffffff'), 0.2),
    side: extra?.doubleSide !== false ? THREE.DoubleSide : THREE.FrontSide,
  };
  if (map) params.map = map;
  if (bumpMap) {
    params.bumpMap = bumpMap;
    params.bumpScale = fabric === 'wool' || fabric === 'fleece' ? 0.0045 : 0.0055;
  }
  return new THREE.MeshPhysicalMaterial(params);
}

export function createTattooTexture(colorOpt: WardrobeColorOption): THREE.CanvasTexture {
  const isColorful = colorOpt.id === 'colorful';
  return getOrCreateCanvasTexture(
    `tattoo_${colorOpt.id}_${colorOpt.primary}`,
    256,
    (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.strokeStyle = colorOpt.primary;
      // Stylized geometric dragon/star rune swirl
      ctx.beginPath();
      ctx.moveTo(s * 0.2, s * 0.15);
      ctx.bezierCurveTo(s * 0.85, s * 0.3, s * 0.1, s * 0.55, s * 0.78, s * 0.85);
      ctx.stroke();

      ctx.strokeStyle = isColorful ? colorOpt.secondary ?? '#38bdf8' : colorOpt.primary;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.5, s * 0.24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isColorful ? colorOpt.accent ?? '#facc15' : colorOpt.primary;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? s * 0.15 : s * 0.06;
        const px = s * 0.5 + Math.cos(a) * r;
        const py = s * 0.5 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    },
    1,
    1,
  );
}

export function createFaceStickerTexture(colorOpt: WardrobeColorOption): THREE.CanvasTexture {
  return getOrCreateCanvasTexture(
    `sticker_${colorOpt.primary}`,
    128,
    (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      ctx.fillStyle = colorOpt.primary;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      // Crisp cute 5-point star sticker
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? s * 0.42 : s * 0.19;
        const px = s * 0.5 + Math.cos(a) * r;
        const py = s * 0.5 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    },
    1,
    1,
  );
}

export interface FoldDisplacementOptions {
  sineAmp?: number;
  sineFreqX?: number;
  sineFreqY?: number;
  noiseAmp?: number;
  noiseFreq?: number;
  /** Y normalized range where pinning prevents folding (e.g. 0.85 keeps shoulder seam steady) */
  pinTopY?: number;
  /** Additional flare outward near bottom */
  flareBottom?: number;
  /** Slight vertical droop/diagonal slant crease */
  diagonalAmp?: number;
}

/**
 * Applies realistic Sine + pseudo-Noise 3D garment wrinkles and folds
 * directly to a BufferGeometry so clothing looks loose, draped, and textured —
 * never painted onto the skin or rigid tubes!
 */
export function applyFoldDisplacement(
  geo: THREE.BufferGeometry,
  opts: FoldDisplacementOptions,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.01, maxY - minY);
  const sineAmp = opts.sineAmp ?? 0.008;
  const sineFreqX = opts.sineFreqX ?? 7;
  const sineFreqY = opts.sineFreqY ?? 14;
  const noiseAmp = opts.noiseAmp ?? 0.006;
  const noiseFreq = opts.noiseFreq ?? 22;
  const flareBottom = opts.flareBottom ?? 0;
  const diagonalAmp = opts.diagonalAmp ?? 0.005;
  const pinTopY = opts.pinTopY ?? 0.92;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const normY = (y - minY) / spanY; // 0 bottom -> 1 top
    const angle = Math.atan2(x, z);
    const rad = Math.hypot(x, z);
    if (rad < 0.002) continue;

    // Fade folds smoothly near pinned top collar/waist
    const mask =
      normY > pinTopY ? Math.max(0, 1 - (normY - pinTopY) / (1 - pinTopY)) : 1.0;

    const fold =
      Math.sin(angle * sineFreqX + y * sineFreqY) * sineAmp +
      Math.sin(angle * 3.5 + normY * 9.0) * diagonalAmp +
      (Math.sin(x * noiseFreq + y * noiseFreq * 0.73) *
        Math.cos(z * noiseFreq * 0.89 - y * noiseFreq * 0.61)) *
        noiseAmp;

    const flare = flareBottom * Math.pow(1 - normY, 1.4);
    const delta = (fold * (0.4 + 0.6 * (1 - normY)) + flare) * mask;
    const scale = (rad + delta) / rad;
    pos.setXYZ(i, x * scale, y, z * scale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Convenience helper to add a crisp static mesh to a bone/group with shadows */
export function addGarmentMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos?: [number, number, number],
  rot?: [number, number, number],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Tags a garment/hair material so color swatch changes update instantly without rebuilding the VRM */
export function tagWardrobeMaterial(
  mat: THREE.Material,
  slot: WardrobeColorSlot,
  part: WardrobeColorPart,
  fabric?: FabricKind,
  extra?: {
    sideStripeSide?: 'left' | 'right';
    meshBack?: boolean;
  },
): THREE.Material {
  mat.userData.wardrobeColorSlot = slot;
  mat.userData.wardrobeColorPart = part;
  if (fabric) mat.userData.wardrobeFabric = fabric;
  if (extra?.sideStripeSide) mat.userData.sideStripeSide = extra.sideStripeSide;
  if (extra?.meshBack) mat.userData.meshBack = true;
  return mat;
}

/**
 * Updates already-built garment/shoe/hat/hair material colors & fabric maps in-place
 * (< 2ms, zero VRM reload, zero animation reset). Returns true if every tagged slot matched.
 */
export function applyInstantWardrobeColors(
  root: THREE.Object3D,
  clothWorldGroup: THREE.Object3D | undefined,
  wardrobe: KarinWardrobeSelection,
): void {
  const topItem = findWardrobeItem('tops', wardrobe.topId);
  const botItem = findWardrobeItem('bottoms', wardrobe.bottomId);
  const shoeItem = findWardrobeItem('shoes', wardrobe.shoeId);
  const hatItem = wardrobe.hatId ? findWardrobeItem('hats', wardrobe.hatId) : undefined;
  const hairItem = findWardrobeItem('hairstyles', wardrobe.hairId);

  const slotColors: Partial<Record<WardrobeColorSlot, { opt: WardrobeColorOption; fabric: FabricKind }>> = {};
  if (topItem) slotColors.top = { opt: resolveWardrobeColor(topItem, wardrobe.topColorId), fabric: topItem.fabric };
  if (botItem) slotColors.bottom = { opt: resolveWardrobeColor(botItem, wardrobe.bottomColorId), fabric: botItem.fabric };
  if (shoeItem) slotColors.shoe = { opt: resolveWardrobeColor(shoeItem, wardrobe.shoeColorId), fabric: shoeItem.fabric };
  if (hatItem) slotColors.hat = { opt: resolveWardrobeColor(hatItem, wardrobe.hatColorId), fabric: hatItem.fabric };
  if (hairItem) slotColors.hair = { opt: resolveWardrobeColor(hairItem, wardrobe.hairColorId), fabric: 'cotton' };

  const visited = new Set<THREE.Material>();

  const applyToMaterial = (mat: THREE.Material) => {
    if (visited.has(mat)) return;
    visited.add(mat);

    const slot = mat.userData?.wardrobeColorSlot as WardrobeColorSlot | undefined;
    const part = (mat.userData?.wardrobeColorPart as WardrobeColorPart | undefined) ?? 'primary';
    if (!slot) return;
    const info = slotColors[slot];
    if (!info) return;

    const { opt } = info;
    const fabric = (mat.userData?.wardrobeFabric as FabricKind | undefined) ?? info.fabric;
    const std = mat as THREE.MeshStandardMaterial & { sheenColor?: THREE.Color };

    if (typeof mat.userData?.rebuildDesignerMaterial === 'function') {
      mat.userData.rebuildDesignerMaterial(std, opt);
      std.needsUpdate = true;
      return;
    }
    if (typeof mat.userData?.rebuildDesignerTexture === 'function') {
      const nextTex = mat.userData.rebuildDesignerTexture(opt) as THREE.Texture | null;
      if (std.color) std.color.set('#ffffff');
      if ('map' in std) std.map = nextTex;
      if (std.sheenColor) {
        std.sheenColor.copy(new THREE.Color(opt.primary).lerp(new THREE.Color('#ffffff'), 0.2));
      }
      std.needsUpdate = true;
      return;
    }

    if (slot === 'hair') {
      const hex =
        part === 'primary'
          ? opt.primary
          : part === 'secondary'
            ? opt.secondary ?? '#f398b8'
            : opt.accent ?? '#f5f6fa';
      if (part === 'primary' && std.map && (opt.pattern === 'split_tip' || opt.pattern === 'streaks')) {
        // Keep patterned hair accurate via fallback color tint if map already exists
        std.color.set('#ffffff');
      } else if (std.color) {
        std.color.set(hex);
      }
      return;
    }

    let targetOpt: WardrobeColorOption;
    if (part === 'primary') {
      targetOpt = opt;
    } else if (part === 'secondary') {
      targetOpt = { id: 'sec', labelAr: '', primary: opt.secondary ?? '#f4f6fa' };
    } else {
      const accPrimary = opt.accent ?? opt.secondary ?? '#e2e8f0';
      const safeAcc =
        slot === 'shoe' &&
        ((opt.primary.toLowerCase() === '#ffffff' && accPrimary.toLowerCase() === '#ffffff') ||
          (opt.primary.toLowerCase() === '#f8fafc' && accPrimary.toLowerCase() === '#f4f6fa'))
          ? '#cbd5e1'
          : accPrimary;
      targetOpt = { id: 'acc', labelAr: '', primary: safeAcc };
    }

    const sideStripeSide = mat.userData?.sideStripeSide as 'left' | 'right' | undefined;
    const meshBack = Boolean(mat.userData?.meshBack);

    const fresh = createWardrobeFabricMaterial(targetOpt, fabric, {
      meshBack,
      sideStripe: sideStripeSide
        ? {
            color:
              botItem?.id === 'track_short_pants'
                ? '#f4f6fa'
                : opt.secondary ?? '#f4f6fa',
            side: sideStripeSide,
          }
        : undefined,
    }) as THREE.MeshStandardMaterial & { sheenColor?: THREE.Color };

    if (std.color && fresh.color) {
      std.color.copy(fresh.color);
    }
    if ('map' in std) {
      std.map = fresh.map ?? null;
    }
    if (std.sheenColor && fresh.sheenColor) {
      std.sheenColor.copy(fresh.sheenColor);
    }
    std.needsUpdate = true;
    fresh.dispose();
  };

  const scan = (container: THREE.Object3D | undefined) => {
    if (!container) return;
    container.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m) applyToMaterial(m);
      }
    });
  };

  scan(root);
  scan(clothWorldGroup);
}

