import * as THREE from 'three';

/**
 * Shared Procedural PBR Material & Texture Library for KARINS Modern Cities.
 * Produces seamless architectural textures (glass, concrete block, sandstone,
 * dark basalt/granite, brushed/weathered/perforated metal, wood slats/planks,
 * Carrara gold-veined marble, red/charcoal brick, warm linear LEDs, greenery).
 *
 * Uses shared textures (flagged userData.shared = true) so InstancedMesh groups
 * stay ultra-fast with minimal GPU memory and draw calls.
 */

export type BuildingMaterialKey =
  | 'marble_white'
  | 'marble_dark'
  | 'concrete_light'
  | 'concrete_raw'
  | 'sandstone'
  | 'granite_light'
  | 'granite_dark'
  | 'brick_red'
  | 'brick_dark'
  | 'wood_warm'
  | 'wood_weathered'
  | 'metal_gunmetal'
  | 'metal_bronze'
  | 'metal_gold'
  | 'metal_steel'
  | 'metal_white_perf'
  | 'metal_bronze_perf'
  | 'glass_clear'
  | 'glass_blue'
  | 'glass_gold'
  | 'glass_dark'
  | 'led_warm'
  | 'led_cyan'
  | 'foliage'
  | 'stair_stone'
  | 'helipad_mark';

export interface BuildingMaterialLibrary {
  materials: Record<BuildingMaterialKey, THREE.Material>;
  textures: THREE.Texture[];
  setDayFactor: (dayFactor: number) => void;
  dispose: () => void;
}

function makeRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finishTex(
  canvas: HTMLCanvasElement,
  aniso: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso;
  tex.userData.shared = true;
  return tex;
}

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeMarbleTexture(
  aniso: number,
  dark: boolean,
  seed: number,
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  const rand = makeRand(seed);

  ctx.fillStyle = dark ? '#1f2128' : '#ebe8e2';
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy tonal mineral variation
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 40 + rand() * 120;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    if (dark) {
      g.addColorStop(0, `rgba(58, 56, 62, ${0.14 + rand() * 0.14})`);
      g.addColorStop(1, 'rgba(31, 33, 40, 0)');
    } else {
      g.addColorStop(0, `rgba(218, 210, 196, ${0.16 + rand() * 0.16})`);
      g.addColorStop(1, 'rgba(235, 232, 226, 0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Organic Carrara / gold-vein marble streaks (rich contrast matching reference sheets)
  const veins = dark ? 26 : 36;
  for (let v = 0; v < veins; v++) {
    const isGold = rand() > (dark ? 0.35 : 0.38);
    ctx.strokeStyle = isGold
      ? dark
        ? `rgba(218, 178, 96, ${0.26 + rand() * 0.32})`
        : `rgba(182, 134, 62, ${0.32 + rand() * 0.34})`
      : dark
        ? `rgba(138, 146, 162, ${0.22 + rand() * 0.26})`
        : `rgba(116, 114, 112, ${0.26 + rand() * 0.3})`;
    ctx.lineWidth = 1.0 + rand() * 3.8;
    ctx.beginPath();
    let px = rand() * size;
    let py = rand() * size;
    ctx.moveTo(px, py);
    const steps = 10 + Math.floor(rand() * 8);
    const angBase = (rand() - 0.5) * 1.4;
    for (let s = 0; s < steps; s++) {
      const ang = angBase + (rand() - 0.5) * 1.1;
      px += Math.cos(ang) * (24 + rand() * 28);
      py += Math.sin(ang) * (24 + rand() * 28);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Crisp subtle panel joint seams (large architectural marble slabs)
  ctx.strokeStyle = dark ? 'rgba(8, 10, 14, 0.48)' : 'rgba(138, 132, 122, 0.36)';
  ctx.lineWidth = 2;
  for (const p of [0, 256]) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  return finishTex(canvas, aniso, true, 1, 1);
}

function makeBlockMasonryTexture(
  aniso: number,
  opts: {
    baseHex: string;
    mortarHex: string;
    rgb: [number, number, number];
    cols: number;
    rows: number;
    mortar: number;
    variance: number;
    grit: number;
    seed: number;
    perforated?: boolean;
  },
): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cColor, ctx] = createCanvas(size);
  const [cBump, bCtx] = createCanvas(size);
  const rand = makeRand(opts.seed);

  ctx.fillStyle = opts.mortarHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);

  const tw = size / opts.cols;
  const th = size / opts.rows;
  const m = opts.mortar;

  for (let r = 0; r < opts.rows; r++) {
    const stagger = r % 2 === 1 ? tw * 0.5 : 0;
    for (let c = -1; c <= opts.cols; c++) {
      const tx = c * tw + stagger;
      const ty = r * th;
      const v = (rand() - 0.5) * opts.variance;
      const warm = (rand() - 0.5) * opts.variance * 0.35;
      const cr = Math.max(12, Math.min(248, Math.round(opts.rgb[0] + v + warm)));
      const cg = Math.max(12, Math.min(248, Math.round(opts.rgb[1] + v)));
      const cb = Math.max(12, Math.min(248, Math.round(opts.rgb[2] + v - warm * 0.5)));

      // Leave occasional perforated screen holes for brick mashrabiya effect
      if (opts.perforated && (c + r) % 2 === 0 && rand() > 0.36) {
        ctx.fillStyle = '#1b1414';
        ctx.fillRect(tx + m * 0.5, ty + m * 0.5, tw - m, th - m);
        bCtx.fillStyle = '#101010';
        bCtx.fillRect(tx + m * 0.5, ty + m * 0.5, tw - m, th - m);
        continue;
      }

      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(tx + m * 0.5, ty + m * 0.5, tw - m, th - m);

      const bv = Math.max(110, Math.min(245, Math.round(188 + (rand() - 0.5) * 44)));
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(tx + m * 0.5, ty + m * 0.5, tw - m, th - m);

      // Subtle top/left highlight bevel on each block
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx + m, ty + th - m);
      ctx.lineTo(tx + m, ty + m);
      ctx.lineTo(tx + tw - m, ty + m);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.moveTo(tx + tw - m, ty + m);
      ctx.lineTo(tx + tw - m, ty + th - m);
      ctx.lineTo(tx + m, ty + th - m);
      ctx.stroke();
    }
  }

  // Surface stone/concrete grit
  if (opts.grit > 0) {
    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = (rand() - 0.5) * opts.grit;
      d[i] = Math.max(8, Math.min(250, d[i] + g));
      d[i + 1] = Math.max(8, Math.min(250, d[i + 1] + g));
      d[i + 2] = Math.max(8, Math.min(250, d[i + 2] + g));
    }
    ctx.putImageData(img, 0, 0);
  }

  return [
    finishTex(cColor, aniso, true, 1, 1),
    finishTex(cBump, aniso, false, 1, 1),
  ];
}

function makeWoodSlatTexture(
  aniso: number,
  warm: boolean,
  seed: number,
): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cColor, ctx] = createCanvas(size);
  const [cBump, bCtx] = createCanvas(size);
  const rand = makeRand(seed);

  const slats = warm ? 16 : 8;
  const sw = size / slats;

  ctx.fillStyle = warm ? '#2e1d11' : '#1b1814';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#222222';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < slats; i++) {
    const x = i * sw;
    const gap = warm ? 3 : 4;
    const shade = (rand() - 0.5) * 28;
    const r = Math.max(35, Math.min(230, (warm ? 166 : 112) + shade));
    const g = Math.max(25, Math.min(200, (warm ? 116 : 86) + shade * 0.72));
    const b = Math.max(18, Math.min(165, (warm ? 70 : 62) + shade * 0.5));
    ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    ctx.fillRect(x + gap * 0.5, 0, sw - gap, size);

    const bv = Math.round(190 + (rand() - 0.5) * 28);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x + gap * 0.5, 0, sw - gap, size);

    // Longitudinal wood grain streaks
    for (let s = 0; s < 14; s++) {
      const gx = x + gap + rand() * (sw - gap * 2);
      ctx.strokeStyle =
        rand() > 0.45 ? 'rgba(42,24,10,0.22)' : 'rgba(255,220,175,0.12)';
      ctx.lineWidth = 0.8 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + (rand() - 0.5) * 6,
        size * 0.35,
        gx + (rand() - 0.5) * 6,
        size * 0.7,
        gx,
        size,
      );
      ctx.stroke();
    }
  }

  return [
    finishTex(cColor, aniso, true, 1, 1),
    finishTex(cBump, aniso, false, 1, 1),
  ];
}

function makeBrushedMetalTexture(
  aniso: number,
  rgb: [number, number, number],
  seed: number,
  rivets = false,
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  const rand = makeRand(seed);

  ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  ctx.fillRect(0, 0, size, size);

  // Fine brushed linear streaks
  for (let i = 0; i < 480; i++) {
    const y = rand() * size;
    const len = 60 + rand() * 240;
    const x = rand() * size;
    ctx.strokeStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  // Architectural metal panel seams
  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = 2.5;
  for (const p of [0, 128, 256, 384]) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
  }
  for (const p of [0, 256]) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  if (rivets) {
    // Subtle weathering & industrial corner rivets
    for (let px = 0; px < size; px += 128) {
      for (let py = 0; py < size; py += 256) {
        const rust = ctx.createRadialGradient(px + 20, py + 240, 4, px + 20, py + 240, 62);
        rust.addColorStop(0, 'rgba(138, 80, 42, 0.24)');
        rust.addColorStop(1, 'rgba(138, 80, 42, 0)');
        ctx.fillStyle = rust;
        ctx.fillRect(px, py, 128, 256);

        ctx.fillStyle = 'rgba(20, 24, 30, 0.55)';
        for (const [rx, ry] of [
          [10, 10],
          [118, 10],
          [10, 246],
          [118, 246],
        ]) {
          ctx.beginPath();
          ctx.arc(px + rx, py + ry, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  return finishTex(canvas, aniso, true, 1, 1);
}

function makePerforatedScreenTexture(
  aniso: number,
  bgHex: string,
  holeHex: string,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = holeHex;
  const step = 16;
  for (let y = 0; y < size; y += step) {
    const off = (y / step) % 2 === 0 ? 0 : step * 0.5;
    for (let x = -step; x <= size; x += step) {
      ctx.beginPath();
      ctx.arc(x + off + 4, y + 6, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finishTex(canvas, aniso, true, 1, 1);
}

function makeCurtainGlassTexture(
  aniso: number,
  tintHex: string,
  frameHex: string,
  highlightHex: string,
  seed = 8101,
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  const rand = makeRand(seed);
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, highlightHex);
  grad.addColorStop(0.38, tintHex);
  grad.addColorStop(0.72, highlightHex);
  grad.addColorStop(1, tintHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Frosted etched haze clouding & matte micro-grain so glass looks smoked & hazy
  for (let i = 0; i < 36; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const gr = 38 + rand() * 88;
    const fogGrad = ctx.createRadialGradient(gx, gy, 4, gx, gy, gr);
    fogGrad.addColorStop(0, `rgba(195, 212, 228, ${0.06 + rand() * 0.08})`);
    fogGrad.addColorStop(1, 'rgba(195, 212, 228, 0)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, size, size);
  }

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const frost = (rand() - 0.5) * 16;
    d[i] = Math.max(8, Math.min(240, d[i] + frost));
    d[i + 1] = Math.max(8, Math.min(240, d[i + 1] + frost));
    d[i + 2] = Math.max(10, Math.min(245, d[i + 2] + frost));
  }
  ctx.putImageData(img, 0, 0);

  // Subtle diffused horizontal reflection band
  const band = ctx.createLinearGradient(0, size * 0.14, 0, size * 0.56);
  band.addColorStop(0, 'rgba(220,235,248,0)');
  band.addColorStop(0.5, 'rgba(220,235,248,0.12)');
  band.addColorStop(1, 'rgba(220,235,248,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, size, size);

  // Architectural dark curtain-wall mullions
  ctx.fillStyle = frameHex;
  for (const x of [0, 128, 256, 384]) {
    ctx.fillRect(x, 0, 8, size);
  }
  for (const y of [0, 256]) {
    ctx.fillRect(0, y, size, 10);
  }
  return finishTex(canvas, aniso, true, 1, 1);
}

function makeHelipadTexture(aniso: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#525b68';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#f4f7fb';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(256, 256, 198, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#e6c153';
  ctx.lineWidth = 10;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.arc(256, 256, 168, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#f4f7fb';
  ctx.fillRect(172, 136, 34, 240);
  ctx.fillRect(306, 136, 34, 240);
  ctx.fillRect(172, 238, 168, 36);
  return finishTex(canvas, aniso, true, 1, 1);
}

export function createBuildingMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): BuildingMaterialLibrary {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const maxAniso = isSoftwareGl
    ? 1
    : isMobile
      ? Math.min(renderer.capabilities.getMaxAnisotropy(), 4)
      : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const marbleWhiteTex = track(makeMarbleTexture(maxAniso, false, 1001));
  const marbleDarkTex = track(makeMarbleTexture(maxAniso, true, 1002));

  const [concLightCol, concLightBump] = makeBlockMasonryTexture(maxAniso, {
    baseHex: '#d9dde3',
    mortarHex: '#9299a4',
    rgb: [216, 220, 226],
    cols: 2,
    rows: 4,
    mortar: 4,
    variance: 18,
    grit: 18,
    seed: 2001,
  });
  track(concLightCol);
  track(concLightBump);

  const [concRawCol, concRawBump] = makeBlockMasonryTexture(maxAniso, {
    baseHex: '#8d949e',
    mortarHex: '#5e6570',
    rgb: [142, 149, 159],
    cols: 4,
    rows: 4,
    mortar: 3,
    variance: 22,
    grit: 26,
    seed: 2002,
  });
  track(concRawCol);
  track(concRawBump);

  const [sandCol, sandBump] = makeBlockMasonryTexture(maxAniso, {
    baseHex: '#d7be96',
    mortarHex: '#9c8360',
    rgb: [215, 190, 150],
    cols: 3,
    rows: 6,
    mortar: 4,
    variance: 28,
    grit: 22,
    seed: 3001,
  });
  track(sandCol);
  track(sandBump);

  const [granLightCol, granLightBump] = makeBlockMasonryTexture(maxAniso, {
    baseHex: '#8e939b',
    mortarHex: '#4f545c',
    rgb: [142, 147, 155],
    cols: 2,
    rows: 4,
    mortar: 5,
    variance: 24,
    grit: 34,
    seed: 4001,
  });
  track(granLightCol);
  track(granLightBump);

  const [granDarkCol, granDarkBump] = makeBlockMasonryTexture(maxAniso, {
    baseHex: '#31363f',
    mortarHex: '#181b21',
    rgb: [52, 57, 67],
    cols: 2,
    rows: 5,
    mortar: 4,
    variance: 18,
    grit: 28,
    seed: 4002,
  });
  track(granDarkCol);
  track(granDarkBump);

  const [brickRedCol, brickRedBump] = makeBlockMasonryTexture(maxAniso, {
    baseHex: '#9a4936',
    mortarHex: '#4a2a21',
    rgb: [154, 73, 54],
    cols: 4,
    rows: 10,
    mortar: 3,
    variance: 32,
    grit: 22,
    seed: 5001,
  });
  track(brickRedCol);
  track(brickRedBump);

  const [brickDarkCol, brickDarkBump] = makeBlockMasonryTexture(maxAniso, {
    baseHex: '#383b42',
    mortarHex: '#1d2026',
    rgb: [58, 61, 68],
    cols: 4,
    rows: 10,
    mortar: 3,
    variance: 18,
    grit: 18,
    seed: 5002,
  });
  track(brickDarkCol);
  track(brickDarkBump);

  const [woodWarmCol, woodWarmBump] = makeWoodSlatTexture(maxAniso, true, 6001);
  const [woodWeathCol, woodWeathBump] = makeWoodSlatTexture(maxAniso, false, 6002);
  track(woodWarmCol);
  track(woodWarmBump);
  track(woodWeathCol);
  track(woodWeathBump);

  const gunmetalTex = track(makeBrushedMetalTexture(maxAniso, [48, 54, 64], 7001, false));
  const bronzeTex = track(makeBrushedMetalTexture(maxAniso, [132, 92, 60], 7002, false));
  const goldTex = track(makeBrushedMetalTexture(maxAniso, [202, 164, 92], 7003, false));
  const steelTex = track(makeBrushedMetalTexture(maxAniso, [62, 68, 78], 7004, true));
  const whitePerfTex = track(makePerforatedScreenTexture(maxAniso, '#e2e6ed', '#596370'));
  const bronzePerfTex = track(makePerforatedScreenTexture(maxAniso, '#73573f', '#231c17'));

  const glassClearTex = track(makeCurtainGlassTexture(maxAniso, '#364657', '#161b24', '#50667a', 8101));
  const glassBlueTex = track(makeCurtainGlassTexture(maxAniso, '#173452', '#101924', '#2c5680', 8102));
  const glassGoldTex = track(makeCurtainGlassTexture(maxAniso, '#4b3a22', '#261c0f', '#755a33', 8103));
  const glassDarkTex = track(makeCurtainGlassTexture(maxAniso, '#121922', '#0b0e14', '#233040', 8104));
  const helipadTex = track(makeHelipadTexture(maxAniso));

  const useBump = !isSoftwareGl;
  const bumpScale = useBump ? 0.03 : 0;
  const usePhysical = !isSoftwareGl && !isMobile;

  const materials: Record<BuildingMaterialKey, THREE.Material> = {
    marble_white: usePhysical
      ? new THREE.MeshPhysicalMaterial({
          map: marbleWhiteTex,
          roughness: 0.22,
          metalness: 0.05,
          clearcoat: 0.55,
          clearcoatRoughness: 0.16,
          envMapIntensity: 0.9,
        })
      : new THREE.MeshStandardMaterial({
          map: marbleWhiteTex,
          roughness: 0.26,
          metalness: 0.08,
          envMapIntensity: 0.85,
        }),
    marble_dark: usePhysical
      ? new THREE.MeshPhysicalMaterial({
          map: marbleDarkTex,
          roughness: 0.19,
          metalness: 0.09,
          clearcoat: 0.62,
          clearcoatRoughness: 0.14,
          envMapIntensity: 1.0,
        })
      : new THREE.MeshStandardMaterial({
          map: marbleDarkTex,
          roughness: 0.24,
          metalness: 0.12,
          envMapIntensity: 0.95,
        }),
    concrete_light: new THREE.MeshStandardMaterial({
      map: concLightCol,
      ...(useBump ? { bumpMap: concLightBump, bumpScale } : {}),
      roughness: 0.84,
      metalness: 0.04,
    }),
    concrete_raw: new THREE.MeshStandardMaterial({
      map: concRawCol,
      ...(useBump ? { bumpMap: concRawBump, bumpScale: bumpScale * 1.2 } : {}),
      roughness: 0.9,
      metalness: 0.05,
    }),
    sandstone: new THREE.MeshStandardMaterial({
      map: sandCol,
      ...(useBump ? { bumpMap: sandBump, bumpScale: bumpScale * 1.4 } : {}),
      roughness: 0.86,
      metalness: 0.02,
    }),
    granite_light: new THREE.MeshStandardMaterial({
      map: granLightCol,
      ...(useBump ? { bumpMap: granLightBump, bumpScale: bumpScale * 1.3 } : {}),
      roughness: 0.72,
      metalness: 0.08,
    }),
    granite_dark: new THREE.MeshStandardMaterial({
      map: granDarkCol,
      ...(useBump ? { bumpMap: granDarkBump, bumpScale: bumpScale * 1.5 } : {}),
      roughness: 0.62,
      metalness: 0.14,
    }),
    brick_red: new THREE.MeshStandardMaterial({
      map: brickRedCol,
      ...(useBump ? { bumpMap: brickRedBump, bumpScale: bumpScale * 1.5 } : {}),
      roughness: 0.88,
      metalness: 0.02,
    }),
    brick_dark: new THREE.MeshStandardMaterial({
      map: brickDarkCol,
      ...(useBump ? { bumpMap: brickDarkBump, bumpScale: bumpScale * 1.4 } : {}),
      roughness: 0.82,
      metalness: 0.06,
    }),
    wood_warm: new THREE.MeshStandardMaterial({
      map: woodWarmCol,
      ...(useBump ? { bumpMap: woodWarmBump, bumpScale: bumpScale * 1.2 } : {}),
      roughness: 0.64,
      metalness: 0.04,
    }),
    wood_weathered: new THREE.MeshStandardMaterial({
      map: woodWeathCol,
      ...(useBump ? { bumpMap: woodWeathBump, bumpScale: bumpScale * 1.4 } : {}),
      roughness: 0.82,
      metalness: 0.05,
    }),
    metal_gunmetal: new THREE.MeshStandardMaterial({
      map: gunmetalTex,
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.0,
    }),
    metal_bronze: new THREE.MeshStandardMaterial({
      map: bronzeTex,
      roughness: 0.32,
      metalness: 0.84,
      envMapIntensity: 1.1,
    }),
    metal_gold: new THREE.MeshStandardMaterial({
      map: goldTex,
      roughness: 0.24,
      metalness: 0.9,
      envMapIntensity: 1.25,
    }),
    metal_steel: new THREE.MeshStandardMaterial({
      map: steelTex,
      roughness: 0.56,
      metalness: 0.68,
      envMapIntensity: 0.72,
    }),
    metal_white_perf: new THREE.MeshStandardMaterial({
      map: whitePerfTex,
      roughness: 0.48,
      metalness: 0.46,
      envMapIntensity: 0.75,
    }),
    metal_bronze_perf: new THREE.MeshStandardMaterial({
      map: bronzePerfTex,
      roughness: 0.42,
      metalness: 0.72,
      envMapIntensity: 0.9,
    }),
    // Darker, frosted architectural smoked glass (faster Early-Z & hazy realism)
    glass_clear: new THREE.MeshStandardMaterial({
      map: glassClearTex,
      color: '#53687d',
      emissive: '#384b61',
      emissiveIntensity: 0.08,
      roughness: 0.42,
      metalness: 0.22,
      transparent: true,
      opacity: 0.78,
      depthWrite: true,
      side: THREE.FrontSide,
      envMapIntensity: 0.85,
    }),
    glass_blue: new THREE.MeshStandardMaterial({
      map: glassBlueTex,
      color: '#2e577e',
      emissive: '#14385c',
      emissiveIntensity: 0.14,
      roughness: 0.46,
      metalness: 0.28,
      transparent: false,
      side: THREE.FrontSide,
      envMapIntensity: 0.9,
    }),
    glass_gold: new THREE.MeshStandardMaterial({
      map: glassGoldTex,
      color: '#735a38',
      emissive: '#4d3817',
      emissiveIntensity: 0.14,
      roughness: 0.45,
      metalness: 0.3,
      transparent: false,
      side: THREE.FrontSide,
      envMapIntensity: 0.95,
    }),
    glass_dark: new THREE.MeshStandardMaterial({
      map: glassDarkTex,
      color: '#263445',
      emissive: '#1a2a3d',
      emissiveIntensity: 0.1,
      roughness: 0.48,
      metalness: 0.28,
      transparent: false,
      side: THREE.FrontSide,
      envMapIntensity: 0.82,
    }),
    led_warm: new THREE.MeshStandardMaterial({
      color: '#fff1d1',
      emissive: '#ffcf7d',
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.1,
    }),
    led_cyan: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.65,
      roughness: 0.25,
      metalness: 0.1,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: '#466f42',
      roughness: 0.9,
      metalness: 0.02,
    }),
    stair_stone: new THREE.MeshStandardMaterial({
      map: concRawCol,
      color: '#9aa2ad',
      roughness: 0.78,
      metalness: 0.06,
    }),
    helipad_mark: new THREE.MeshStandardMaterial({
      map: helipadTex,
      roughness: 0.85,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  };

  const setDayFactor = (dayFactor: number) => {
    const d = THREE.MathUtils.clamp(dayFactor, 0, 1);
    const night = 1 - d;
    (materials.led_warm as THREE.MeshStandardMaterial).emissiveIntensity = THREE.MathUtils.lerp(1.4, 2.8, night);
    (materials.led_cyan as THREE.MeshStandardMaterial).emissiveIntensity = THREE.MathUtils.lerp(1.6, 3.1, night);
    (materials.glass_clear as THREE.MeshStandardMaterial).emissiveIntensity = THREE.MathUtils.lerp(0.06, 0.34, night);
    (materials.glass_blue as THREE.MeshStandardMaterial).emissiveIntensity = THREE.MathUtils.lerp(0.12, 0.42, night);
    (materials.glass_gold as THREE.MeshStandardMaterial).emissiveIntensity = THREE.MathUtils.lerp(0.12, 0.46, night);
    (materials.glass_dark as THREE.MeshStandardMaterial).emissiveIntensity = THREE.MathUtils.lerp(0.08, 0.32, night);
  };

  return {
    materials,
    textures,
    setDayFactor,
    dispose: () => {
      Object.values(materials).forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
