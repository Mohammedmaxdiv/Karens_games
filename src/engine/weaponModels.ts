import * as THREE from 'three';
import type { LoadedCharacterAsset } from './characterBuilder';
import {
  registerCombatWeapon,
  unregisterCombatGroup,
} from './combatBvhRegistry';

export type WeaponMode = 'none' | 'blue' | 'red' | 'dual';

export const WEAPON_MODE_LABELS: Record<WeaponMode, string> = {
  dual: 'السيفين',
  blue: 'الأزرق',
  red: 'الأحمر',
  none: 'بدون',
};

interface CachedWeaponTextures {
  blueBladeAlbedo: THREE.CanvasTexture;
  blueBladeBump: THREE.CanvasTexture;
  blueRuneEmissive: THREE.CanvasTexture;
  redBladeAlbedo: THREE.CanvasTexture;
  redBladeBump: THREE.CanvasTexture;
  redRuneEmissive: THREE.CanvasTexture;
  blueGripAlbedo: THREE.CanvasTexture;
  redGripAlbedo: THREE.CanvasTexture;
  gripBump: THREE.CanvasTexture;
}

let cachedTextures: CachedWeaponTextures | null = null;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isAlbedo: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isAlbedo) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeDamascusTextures(variant: 'blue' | 'red'): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const [ac, actx] = createCanvas(w, h);
  const [bc, bctx] = createCanvas(w, h);

  // Base metallic gradient across blade width (bright honed edges, darker folded center)
  const aGrad = actx.createLinearGradient(0, 0, w, 0);
  if (variant === 'blue') {
    aGrad.addColorStop(0.0, '#e8f6ff');
    aGrad.addColorStop(0.14, '#c3dce8');
    aGrad.addColorStop(0.45, '#59748b');
    aGrad.addColorStop(0.5, '#3b536b');
    aGrad.addColorStop(0.55, '#59748b');
    aGrad.addColorStop(0.86, '#c3dce8');
    aGrad.addColorStop(1.0, '#e8f6ff');
  } else {
    aGrad.addColorStop(0.0, '#ffd4c2');
    aGrad.addColorStop(0.13, '#6e474b');
    aGrad.addColorStop(0.44, '#241b22');
    aGrad.addColorStop(0.5, '#191218');
    aGrad.addColorStop(0.56, '#241b22');
    aGrad.addColorStop(0.87, '#6e474b');
    aGrad.addColorStop(1.0, '#ffd4c2');
  }
  actx.fillStyle = aGrad;
  actx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Folded Damascus flowing wave bands
  for (let i = 0; i < 42; i++) {
    const phase = i * 0.42;
    const baseY = (i / 42) * h;
    actx.beginPath();
    bctx.beginPath();
    for (let x = 0; x <= w; x += 6) {
      const wave =
        Math.sin(x * 0.055 + phase) * 9 +
        Math.sin(x * 0.022 - phase * 0.6) * 14 +
        Math.cos((x / w) * Math.PI * 2 + phase) * 4;
      const y = baseY + wave;
      if (x === 0) {
        actx.moveTo(x, y);
        bctx.moveTo(x, y);
      } else {
        actx.lineTo(x, y);
        bctx.lineTo(x, y);
      }
    }
    actx.strokeStyle =
      variant === 'blue'
        ? i % 2 === 0
          ? 'rgba(205, 240, 255, 0.24)'
          : 'rgba(28, 52, 74, 0.30)'
        : i % 2 === 0
          ? 'rgba(255, 118, 84, 0.16)'
          : 'rgba(10, 6, 12, 0.42)';
    actx.lineWidth = i % 3 === 0 ? 3.2 : 1.7;
    actx.stroke();

    bctx.strokeStyle = i % 2 === 0 ? 'rgba(210,210,210,0.4)' : 'rgba(65,65,65,0.4)';
    bctx.lineWidth = 2.2;
    bctx.stroke();
  }

  // Fine directional satin polish scratches
  for (let y = 0; y < h; y += 3) {
    actx.fillStyle =
      y % 6 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.035)';
    actx.fillRect(0, y, w, 1);
  }

  // Crisp edge temper line (hamon wave) along both bevel edges
  const drawHamon = (edgeX: number, dir: number) => {
    actx.beginPath();
    actx.moveTo(edgeX, 0);
    for (let y = 0; y <= h; y += 8) {
      const wobble =
        Math.sin(y * 0.085) * 6 + Math.cos(y * 0.031) * 4 + dir * 24;
      actx.lineTo(edgeX + wobble, y);
    }
    actx.lineTo(edgeX, h);
    actx.closePath();
    actx.fillStyle =
      variant === 'blue'
        ? 'rgba(195, 242, 255, 0.34)'
        : 'rgba(255, 110, 64, 0.25)';
    actx.fill();
  };
  drawHamon(0, 1);
  drawHamon(w, -1);

  return {
    albedo: finalizeTexture(ac, true, 1, 1.4),
    bump: finalizeTexture(bc, false, 1, 1.4),
  };
}

function makeRuneTexture(variant: 'blue' | 'red'): THREE.CanvasTexture {
  const w = 64;
  const h = 512;
  const [c, ctx] = createCanvas(w, h);
  ctx.fillStyle = variant === 'blue' ? '#011828' : '#260406';
  ctx.fillRect(0, 0, w, h);

  // Glowing center vein
  const glowGrad = ctx.createLinearGradient(0, 0, w, 0);
  if (variant === 'blue') {
    glowGrad.addColorStop(0.0, 'rgba(2, 132, 199, 0)');
    glowGrad.addColorStop(0.32, '#0284c7');
    glowGrad.addColorStop(0.5, '#e0f2fe');
    glowGrad.addColorStop(0.68, '#0284c7');
    glowGrad.addColorStop(1.0, 'rgba(2, 132, 199, 0)');
  } else {
    glowGrad.addColorStop(0.0, 'rgba(220, 38, 38, 0)');
    glowGrad.addColorStop(0.32, '#dc2626');
    glowGrad.addColorStop(0.5, '#fde047');
    glowGrad.addColorStop(0.68, '#dc2626');
    glowGrad.addColorStop(1.0, 'rgba(220, 38, 38, 0)');
  }
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, w, h);

  // Geometric arcane glyphs etched down the fuller
  ctx.strokeStyle = variant === 'blue' ? '#bae6fd' : '#ffedd5';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let y = 26; y < h - 20; y += 52) {
    ctx.beginPath();
    if (variant === 'blue') {
      // Crystalline frost diamond rune
      ctx.moveTo(w / 2, y - 16);
      ctx.lineTo(w / 2 + 13, y);
      ctx.lineTo(w / 2, y + 16);
      ctx.lineTo(w / 2 - 13, y);
      ctx.closePath();
      ctx.moveTo(w / 2 - 17, y - 6);
      ctx.lineTo(w / 2 + 17, y + 6);
    } else {
      // Aggressive inferno chevron sigil
      ctx.moveTo(w / 2 - 14, y - 10);
      ctx.lineTo(w / 2, y - 2);
      ctx.lineTo(w / 2 + 14, y - 10);
      ctx.moveTo(w / 2 - 11, y + 4);
      ctx.lineTo(w / 2, y + 16);
      ctx.lineTo(w / 2 + 11, y + 4);
      ctx.moveTo(w / 2, y - 14);
      ctx.lineTo(w / 2, y + 12);
    }
    ctx.stroke();
  }

  return finalizeTexture(c, true, 1, 1);
}

function makeGripTextures(): {
  blueAlbedo: THREE.CanvasTexture;
  redAlbedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const s = 128;
  const [bc, bctx] = createCanvas(s, s);
  const [rc, rctx] = createCanvas(s, s);
  const [hc, hctx] = createCanvas(s, s);

  // Under-wrap rayskin
  bctx.fillStyle = '#0c1f38';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#3d0c10';
  rctx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#404040';
  hctx.fillRect(0, 0, s, s);

  // Subtle sharkskin nodules
  for (let i = 0; i < 240; i++) {
    const px = (i * 47) % s;
    const py = (i * 83) % s;
    bctx.fillStyle = 'rgba(130, 195, 255, 0.22)';
    bctx.fillRect(px, py, 2, 2);
    rctx.fillStyle = 'rgba(255, 165, 100, 0.2)';
    rctx.fillRect(px, py, 2, 2);
  }

  // Criss-cross ito diamond leather wrap straps
  const drawWrap = (
    ctx: CanvasRenderingContext2D,
    strapColor: string,
    highlight: string,
    isBump: boolean,
  ) => {
    const step = 32;
    for (let offset = -s; offset <= s * 2; offset += step) {
      ctx.strokeStyle = strapColor;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + s, s);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(offset, s);
      ctx.lineTo(offset + s, 0);
      ctx.stroke();

      ctx.strokeStyle = highlight;
      ctx.lineWidth = isBump ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(offset + 2, 0);
      ctx.lineTo(offset + s + 2, s);
      ctx.stroke();
    }
  };

  drawWrap(bctx, '#0d1522', '#263a5c', false);
  drawWrap(rctx, '#160b0f', '#4e191e', false);
  drawWrap(hctx, '#c8c8c8', '#ffffff', true);

  return {
    blueAlbedo: finalizeTexture(bc, true, 1, 2.2),
    redAlbedo: finalizeTexture(rc, true, 1, 2.2),
    bump: finalizeTexture(hc, false, 1, 2.2),
  };
}

function getWeaponTextures(): CachedWeaponTextures {
  if (cachedTextures) return cachedTextures;
  const blueD = makeDamascusTextures('blue');
  const redD = makeDamascusTextures('red');
  const grips = makeGripTextures();
  cachedTextures = {
    blueBladeAlbedo: blueD.albedo,
    blueBladeBump: blueD.bump,
    blueRuneEmissive: makeRuneTexture('blue'),
    redBladeAlbedo: redD.albedo,
    redBladeBump: redD.bump,
    redRuneEmissive: makeRuneTexture('red'),
    blueGripAlbedo: grips.blueAlbedo,
    redGripAlbedo: grips.redAlbedo,
    gripBump: grips.bump,
  };
  return cachedTextures;
}

/**
 * Builds a true lofted 8-faceted diamond cross-section blade geometry with
 * subtle sweep curve, razor-honed front/back edges, flared ricasso, and
 * gracefully tapered needle point.
 * Local axes:
 *   +Y: base (0) -> tip (length)
 *   +Z: sharp cutting edge (or front edge)
 *   -Z: spine / back edge
 *   ±X: flat blade bevel cheeks (ridge thickness)
 */
function buildSculptedBladeGeo(opts: {
  length: number;
  baseWidth: number;
  maxWidth: number;
  thickness: number;
  curveZ: number;
  singleEdged: boolean;
  segments?: number;
}): THREE.BufferGeometry {
  const segs = opts.segments ?? 24;
  // 8 vertices around cross-section perimeter (duplicated seam for crisp UV wrap)
  const ringPts = 9;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * opts.length;

    // Blade width profile: slight waist above ricasso, bold belly, sharp clip tip
    let halfW: number;
    if (t < 0.08) {
      halfW = THREE.MathUtils.lerp(opts.baseWidth * 0.52, opts.baseWidth * 0.46, t / 0.08);
    } else if (t < 0.72) {
      const k = (t - 0.08) / 0.64;
      halfW = THREE.MathUtils.lerp(
        opts.baseWidth * 0.46,
        opts.maxWidth * 0.5,
        Math.sin(k * Math.PI * 0.68),
      );
    } else {
      const k = (t - 0.72) / 0.28;
      halfW = opts.maxWidth * 0.5 * Math.pow(1 - k, 1.48);
    }

    // Subtle heroic saber sweep toward -Z (spine side)
    const sweepZ = -opts.curveZ * Math.pow(t, 1.75);
    const halfT = opts.thickness * 0.5 * (1 - Math.pow(t, 1.9) * 0.88);
    const shoulderRatio = opts.singleEdged ? 0.62 : 0.48;
    const backT = opts.singleEdged ? halfT * 0.72 : 0.0005;

    // Perimeter ring: starts at sharp cutting edge (+Z), wraps around ±X, back (-Z)
    const profile: Array<[number, number, number]> = [
      [0, y, sweepZ + halfW], // 0: +Z razor edge
      [halfT * 0.42, y, sweepZ + halfW * 0.68], // 1: front-right bevel
      [halfT, y, sweepZ + halfW * (0.12 - (shoulderRatio - 0.5))], // 2: right ridge
      [halfT * 0.82, y, sweepZ - halfW * 0.52], // 3: back-right bevel
      [backT, y, sweepZ - halfW], // 4: -Z spine right
      [-backT, y, sweepZ - halfW], // 5: -Z spine left
      [-halfT * 0.82, y, sweepZ - halfW * 0.52], // 6: back-left bevel
      [-halfT, y, sweepZ + halfW * (0.12 - (shoulderRatio - 0.5))], // 7: left ridge
      [0, y, sweepZ + halfW], // 8: seam closed at +Z edge
    ];

    for (let j = 0; j < ringPts; j++) {
      const [px, py, pz] = profile[j];
      positions.push(px, py, pz);
      uvs.push(j / (ringPts - 1), t);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * ringPts;
    const r1 = (i + 1) * ringPts;
    for (let j = 0; j < ringPts - 1; j++) {
      const a = r0 + j;
      const b = r0 + j + 1;
      const c = r1 + j + 1;
      const d = r1 + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a curved glowing fuller/rune ribbon along both flat faces of the blade */
function buildFullerRuneRibbon(opts: {
  length: number;
  startT: number;
  endT: number;
  width: number;
  offsetX: number;
  curveZ: number;
  zBias: number;
}): THREE.BufferGeometry {
  const segs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const t = THREE.MathUtils.lerp(opts.startT, opts.endT, u);
    const y = t * opts.length;
    const sweepZ = -opts.curveZ * Math.pow(t, 1.75) + opts.zBias;
    const taper = u < 0.08 ? u / 0.08 : u > 0.85 ? (1 - u) / 0.15 : 1;
    const hw = opts.width * 0.5 * Math.max(0.1, taper);
    const ox = opts.offsetX * (1 - Math.pow(t, 1.9) * 0.86);

    positions.push(ox, y, sweepZ - hw, ox, y, sweepZ + hw);
    uvs.push(0, u, 1, u);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildErgonomicGripGeo(length: number, radiusZ: number, radiusX: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = (t - 0.5) * length;
    // Slight hourglass ergonomic waist flaring at guard & pommel
    const profile =
      1.0 +
      0.16 * Math.pow(Math.abs(t - 0.5) * 2, 1.6) +
      Math.sin(t * Math.PI * 6) * 0.045;
    pts.push(new THREE.Vector2(radiusZ * profile, y));
  }
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(radiusX / radiusZ, 1, 1);
  return geo;
}

function buildWingedGuardShape(variant: 'blue' | 'red'): THREE.Shape {
  const shape = new THREE.Shape();
  if (variant === 'blue') {
    // Swept angelic/frost wing crossguard
    shape.moveTo(0, 0.032);
    shape.quadraticCurveTo(0.032, 0.034, 0.068, 0.024);
    shape.quadraticCurveTo(0.118, 0.046, 0.148, 0.068);
    shape.quadraticCurveTo(0.125, 0.015, 0.105, -0.004);
    shape.quadraticCurveTo(0.068, -0.018, 0.032, -0.022);
    shape.lineTo(0, -0.034);
    shape.lineTo(-0.032, -0.022);
    shape.quadraticCurveTo(-0.068, -0.018, -0.105, -0.004);
    shape.quadraticCurveTo(-0.125, 0.015, -0.148, 0.068);
    shape.quadraticCurveTo(-0.118, 0.046, -0.068, 0.024);
    shape.quadraticCurveTo(-0.032, 0.034, 0, 0.032);
  } else {
    // Aggressive horned dragon-fang crossguard
    shape.moveTo(0, 0.044);
    shape.lineTo(0.036, 0.028);
    shape.quadraticCurveTo(0.088, 0.026, 0.165, 0.084);
    shape.quadraticCurveTo(0.145, 0.024, 0.122, 0.002);
    shape.lineTo(0.145, -0.026);
    shape.quadraticCurveTo(0.095, -0.012, 0.042, -0.026);
    shape.lineTo(0, -0.048);
    shape.lineTo(-0.042, -0.026);
    shape.quadraticCurveTo(-0.095, -0.012, -0.145, -0.026);
    shape.lineTo(-0.122, 0.002);
    shape.quadraticCurveTo(-0.145, 0.024, -0.165, 0.084);
    shape.quadraticCurveTo(-0.088, 0.026, -0.036, 0.028);
    shape.lineTo(0, 0.044);
  }
  return shape;
}

/**
 * High-detail Azure Frost Runeblade (`سيف الصقيع الأزرق`).
 * Origin (0,0,0) is dead-center of the hand grip; blade extends up along +Y.
 */
export function buildBlueSword(): THREE.Group {
  const tex = getWeaponTextures();
  const group = new THREE.Group();
  group.name = 'KarinBlueSword';

  const steelMat = new THREE.MeshStandardMaterial({
    map: tex.blueBladeAlbedo,
    bumpMap: tex.blueBladeBump,
    bumpScale: 0.004,
    metalness: 0.92,
    roughness: 0.2,
    envMapIntensity: 1.4,
  });

  const guardMetalMat = new THREE.MeshStandardMaterial({
    color: '#c8dceb',
    metalness: 0.9,
    roughness: 0.24,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#1f2e42',
    metalness: 0.85,
    roughness: 0.34,
  });

  const runeMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    map: tex.blueRuneEmissive,
    emissive: '#0ea5e9',
    emissiveMap: tex.blueRuneEmissive,
    emissiveIntensity: 2.0,
    metalness: 0.2,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });

  const edgeAuraMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 1.35,
    roughness: 0.1,
    metalness: 0.3,
    transparent: true,
    opacity: 0.52,
  });

  const gripMat = new THREE.MeshStandardMaterial({
    map: tex.blueGripAlbedo,
    bumpMap: tex.gripBump,
    bumpScale: 0.008,
    roughness: 0.72,
    metalness: 0.12,
  });

  const gemMat = new THREE.MeshPhysicalMaterial({
    color: '#0284c7',
    emissive: '#0ea5e9',
    emissiveIntensity: 1.15,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // 1. Ergonomic wrapped hilt centered at Y=0
  const grip = new THREE.Mesh(buildErgonomicGripGeo(0.22, 0.02, 0.015), gripMat);
  grip.castShadow = true;
  group.add(grip);

  // Decorative platinum menuki collar rings along hilt
  for (const ry of [-0.085, -0.025, 0.035, 0.095]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.0205, 0.0036, 8, 20),
      guardMetalMat,
    );
    ring.scale.set(0.76, 1, 1);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    group.add(ring);
  }

  // 2. Sculpted pommel cap + faceted frost crystal
  const pommelCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.018, 0.032, 8),
    darkMetalMat,
  );
  pommelCollar.position.y = -0.12;
  group.add(pommelCollar);

  const pommelRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.0045, 8, 16),
    guardMetalMat,
  );
  pommelRing.rotation.x = Math.PI / 2;
  pommelRing.position.y = -0.132;
  group.add(pommelRing);

  const pommelCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.026, 0),
    gemMat,
  );
  pommelCrystal.scale.set(0.85, 1.55, 0.85);
  pommelCrystal.position.y = -0.165;
  group.add(pommelCrystal);

  // 3. Sculpted Winged Crossguard (extruded & beveled along Z edge plane)
  const guardGeo = new THREE.ExtrudeGeometry(buildWingedGuardShape('blue'), {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  guardGeo.center();
  // Rotate so wings extend out along +Z / -Z aligned with the blade edge
  guardGeo.rotateY(Math.PI / 2);
  const guard = new THREE.Mesh(guardGeo, guardMetalMat);
  guard.position.y = 0.125;
  guard.castShadow = true;
  group.add(guard);

  // Dark inner guard frame boss
  const guardBoss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.03, 0.04, 6),
    darkMetalMat,
  );
  guardBoss.rotation.z = Math.PI / 2;
  guardBoss.scale.set(0.85, 1, 1.25);
  guardBoss.position.y = 0.125;
  group.add(guardBoss);

  // Dual sapphire cabochon gems (left & right faces of crossguard)
  for (const sx of [-1, 1]) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 1), gemMat);
    gem.scale.set(0.55, 1.15, 0.92);
    gem.position.set(sx * 0.022, 0.126, 0);
    group.add(gem);
  }

  // Side accent ice crystals tucked beneath wingtips
  for (const sz of [-1, 1]) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.068, 4), edgeAuraMat);
    shard.position.set(0, 0.165, sz * 0.122);
    shard.rotation.x = sz * -0.52;
    group.add(shard);
  }

  // 4. Sculpted Habaki (blade collar) + stepped bolster
  const habakiGeo = new THREE.CylinderGeometry(0.026, 0.034, 0.072, 6);
  habakiGeo.scale(0.56, 1, 1.32);
  const habaki = new THREE.Mesh(habakiGeo, guardMetalMat);
  habaki.position.y = 0.175;
  group.add(habaki);

  // 5. True lofted diamond-section Frost Runeblade (1.06m long)
  const bladeLen = 1.06;
  const curveZ = 0.065;
  const blade = new THREE.Mesh(
    buildSculptedBladeGeo({
      length: bladeLen,
      baseWidth: 0.082,
      maxWidth: 0.094,
      thickness: 0.02,
      curveZ,
      singleEdged: false,
      segments: 26,
    }),
    steelMat,
  );
  blade.position.y = 0.145;
  blade.castShadow = true;
  group.add(blade);

  // 6. Luminous arcane rune core ribbons on BOTH faces of blade
  for (const side of [-1, 1]) {
    const ribbon = new THREE.Mesh(
      buildFullerRuneRibbon({
        length: bladeLen,
        startT: 0.06,
        endT: 0.78,
        width: 0.021,
        offsetX: side * 0.0108,
        curveZ,
        zBias: -0.002,
      }),
      runeMat,
    );
    ribbon.position.y = 0.145;
    group.add(ribbon);
  }

  // Subtle glowing ice spine crystal ridge near base of blade
  const spineCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.018, 0),
    edgeAuraMat,
  );
  spineCore.scale.set(0.55, 2.8, 0.85);
  spineCore.position.set(0, 0.28, -0.032);
  group.add(spineCore);

  return group;
}

/**
 * High-detail Crimson Inferno Runeblade (`سيف اللهب الأحمر`).
 * Origin (0,0,0) is dead-center of the hand grip; blade extends up along +Y.
 */
export function buildRedSword(): THREE.Group {
  const tex = getWeaponTextures();
  const group = new THREE.Group();
  group.name = 'KarinRedSword';

  const steelMat = new THREE.MeshStandardMaterial({
    map: tex.redBladeAlbedo,
    bumpMap: tex.redBladeBump,
    bumpScale: 0.005,
    metalness: 0.9,
    roughness: 0.22,
    envMapIntensity: 1.45,
  });

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: '#18131a',
    metalness: 0.82,
    roughness: 0.28,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#d9a441',
    metalness: 0.94,
    roughness: 0.24,
  });

  const runeMat = new THREE.MeshStandardMaterial({
    color: '#fb923c',
    map: tex.redRuneEmissive,
    emissive: '#ef4444',
    emissiveMap: tex.redRuneEmissive,
    emissiveIntensity: 2.25,
    metalness: 0.2,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });

  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ffedd5',
    emissive: '#dc2626',
    emissiveIntensity: 1.65,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.62,
  });

  const gripMat = new THREE.MeshStandardMaterial({
    map: tex.redGripAlbedo,
    bumpMap: tex.gripBump,
    bumpScale: 0.009,
    roughness: 0.74,
    metalness: 0.1,
  });

  const rubyMat = new THREE.MeshPhysicalMaterial({
    color: '#b91c1c',
    emissive: '#ef4444',
    emissiveIntensity: 1.35,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  // 1. Braided crimson-black ergonomic hilt
  const grip = new THREE.Mesh(buildErgonomicGripGeo(0.24, 0.022, 0.016), gripMat);
  grip.castShadow = true;
  group.add(grip);

  // Gold ribbed rings along hilt
  for (const ry of [-0.095, -0.032, 0.032, 0.095]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.022, 0.004, 8, 20),
      goldMat,
    );
    ring.scale.set(0.75, 1, 1);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    group.add(ring);
  }

  // 2. Horned obsidian & gold pommel + blazing ruby spear-tip
  const pommelBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.018, 0.038, 6),
    obsidianMat,
  );
  pommelBase.position.y = -0.13;
  group.add(pommelBase);

  for (const sz of [-1, 1]) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.048, 4), goldMat);
    claw.position.set(0, -0.155, sz * 0.018);
    claw.rotation.x = sz * 2.55;
    group.add(claw);
  }

  const pommelRuby = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.028, 0),
    rubyMat,
  );
  pommelRuby.scale.set(0.8, 1.7, 0.9);
  pommelRuby.position.y = -0.175;
  group.add(pommelRuby);

  // 3. Aggressive Horned Dragon Crossguard
  const guardGeo = new THREE.ExtrudeGeometry(buildWingedGuardShape('red'), {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  guardGeo.center();
  guardGeo.rotateY(Math.PI / 2);
  const guard = new THREE.Mesh(guardGeo, obsidianMat);
  guard.position.y = 0.132;
  guard.castShadow = true;
  group.add(guard);

  // Brushed gold collar trim framing the horned guard
  const goldTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.034, 0.006, 8, 18),
    goldMat,
  );
  goldTrim.rotation.y = Math.PI / 2;
  goldTrim.scale.set(1.28, 1.08, 0.95);
  goldTrim.position.y = 0.132;
  group.add(goldTrim);

  // Glowing blazing ruby gems on BOTH faces of crossguard
  for (const sx of [-1, 1]) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 1), rubyMat);
    gem.scale.set(0.55, 1.18, 0.92);
    gem.position.set(sx * 0.025, 0.134, 0);
    group.add(gem);
  }

  // Twin gold guard horns curving up toward blade edge
  for (const sz of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.088, 5), goldMat);
    horn.position.set(0, 0.188, sz * 0.135);
    horn.rotation.x = sz * -0.45;
    group.add(horn);
  }

  // 4. Heavy stepped gold/obsidian ricasso collar
  const ricassoGeo = new THREE.CylinderGeometry(0.032, 0.04, 0.086, 6);
  ricassoGeo.scale(0.55, 1, 1.38);
  const ricasso = new THREE.Mesh(ricassoGeo, goldMat);
  ricasso.position.y = 0.188;
  group.add(ricasso);

  // 5. Broad Crimson Inferno Blade (1.10m long, subtle fierce curve)
  const bladeLen = 1.1;
  const curveZ = 0.042;
  const blade = new THREE.Mesh(
    buildSculptedBladeGeo({
      length: bladeLen,
      baseWidth: 0.105,
      maxWidth: 0.124,
      thickness: 0.024,
      curveZ,
      singleEdged: true,
      segments: 26,
    }),
    steelMat,
  );
  blade.position.y = 0.15;
  blade.castShadow = true;
  group.add(blade);

  // 6. Beveled serrated blade-breaker spine teeth (dragon ridge!)
  const toothGeo = new THREE.ConeGeometry(0.014, 0.042, 4);
  toothGeo.scale(0.45, 1, 1.2);
  for (let i = 0; i < 4; i++) {
    const t = 0.16 + i * 0.095;
    const sweepZ = -curveZ * Math.pow(t, 1.75);
    const tooth = new THREE.Mesh(toothGeo, obsidianMat);
    tooth.position.set(0, 0.15 + t * bladeLen, sweepZ - 0.062 - i * 0.002);
    tooth.rotation.x = -1.18;
    group.add(tooth);
  }

  // 7. Molten crimson-amber rune fuller ribbons on BOTH faces
  for (const side of [-1, 1]) {
    const ribbon = new THREE.Mesh(
      buildFullerRuneRibbon({
        length: bladeLen,
        startT: 0.07,
        endT: 0.79,
        width: 0.027,
        offsetX: side * 0.0128,
        curveZ,
        zBias: -0.004,
      }),
      runeMat,
    );
    ribbon.position.y = 0.15;
    group.add(ribbon);
  }

  // Glowing ember core gem embedded near ricasso base
  const emberGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), emberMat);
  emberGem.scale.set(0.65, 2.2, 0.9);
  emberGem.position.set(0, 0.255, 0.012);
  group.add(emberGem);

  return group;
}

function disposeObjectSubtree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        // Keep shared cached textures alive; only dispose material wrapper
        m.dispose();
      }
    }
  });
}

function detachExistingWeapons(asset: LoadedCharacterAsset): void {
  unregisterCombatGroup('weapon:blue_sword');
  unregisterCombatGroup('weapon:red_sword');
  const toRemove: THREE.Object3D[] = [];
  asset.root.traverse((obj) => {
    if (obj.userData.karinWeaponMount === true) {
      toRemove.push(obj);
    }
  });
  for (const mount of toRemove) {
    mount.parent?.remove(mount);
    disposeObjectSubtree(mount);
  }
}

function mountSwordInHand(
  asset: LoadedCharacterAsset,
  handSide: 'right' | 'left',
  sword: THREE.Group,
): void {
  const mount = new THREE.Group();
  mount.name = `KarinWeaponMount_${handSide}`;
  mount.userData.karinWeaponMount = true;

  // Prefer actual VRM hand bone if VRM avatar is active so sword sits dead-center in visible palm
  const vrmHand = asset.vrmAvatar?.vrm.humanoid?.getRawBoneNode(
    handSide === 'right' ? 'rightHand' : 'leftHand',
  );
  if (vrmHand) {
    asset.root.updateMatrixWorld(true);
    // Align grip cleanly to character-forward (+Z) regardless of VRM bone local axes
    const handWorldQuat = new THREE.Quaternion();
    vrmHand.getWorldQuaternion(handWorldQuat);
    const rootWorldQuat = new THREE.Quaternion();
    asset.root.getWorldQuaternion(rootWorldQuat);

    // Desired blade world orientation: pointing forward & slightly upward/outward to clear torso and sleeves
    const localDesired = new THREE.Euler(
      Math.PI * 0.42,
      handSide === 'right' ? 0.22 : -0.22,
      handSide === 'right' ? -0.26 : 0.26,
      'YXZ',
    );
    const desiredWorldQuat = rootWorldQuat.clone().multiply(new THREE.Quaternion().setFromEuler(localDesired));
    const localQuat = handWorldQuat.clone().invert().multiply(desiredWorldQuat);

    // Compute palm center offset along character down (-Y) & forward (+Z) so grip rests inside curled fingers
    const handWorldPos = new THREE.Vector3();
    vrmHand.getWorldPosition(handWorldPos);
    const palmOffsetWorld = new THREE.Vector3(
      handSide === 'right' ? 0.012 : -0.012,
      -0.088,
      0.028,
    ).applyQuaternion(rootWorldQuat);
    const palmWorldPos = handWorldPos.add(palmOffsetWorld);
    const localPos = vrmHand.worldToLocal(palmWorldPos.clone());

    mount.position.copy(localPos);
    mount.quaternion.copy(localQuat);
    // Compensate for VRM baseScale if bone hierarchy is scaled
    const worldScale = new THREE.Vector3();
    vrmHand.getWorldScale(worldScale);
    const safeS = worldScale.y > 0.05 ? worldScale.y : 1;
    mount.scale.setScalar(1 / safeS);

    mount.add(sword);
    vrmHand.add(mount);
    return;
  }

  // Fallback for sculpted procedural skeleton or external GLB rig
  const skHand = handSide === 'right' ? asset.rig.rightHand : asset.rig.leftHand;
  if (!skHand) {
    disposeObjectSubtree(sword);
    return;
  }
  mount.position.set(handSide === 'right' ? 0.012 : -0.012, -0.088, 0.028);
  mount.rotation.set(
    Math.PI * 0.42,
    handSide === 'right' ? 0.22 : -0.22,
    handSide === 'right' ? -0.26 : 0.26,
  );
  mount.add(sword);
  skHand.add(mount);
}

/**
 * Equips the chosen weapon loadout cleanly onto the character rig.
 * - 'dual': Blue sword in right hand, Red sword in left hand
 * - 'blue': Blue sword in right hand
 * - 'red':  Red sword in right hand
 * - 'none': Unarmed
 */
export function attachWeaponToRig(
  asset: LoadedCharacterAsset,
  mode: WeaponMode,
): void {
  detachExistingWeapons(asset);
  asset.hasWeapon = mode !== 'none';

  if (mode === 'none') return;

  if (mode === 'blue') {
    const blueSword = buildBlueSword();
    mountSwordInHand(asset, 'right', blueSword);
    registerCombatWeapon(blueSword, 'blue_sword', 'السيف الأزرق', ['melee', 'sword', 'ice']);
    return;
  }
  if (mode === 'red') {
    const redSword = buildRedSword();
    mountSwordInHand(asset, 'right', redSword);
    registerCombatWeapon(redSword, 'red_sword', 'السيف الأحمر', ['melee', 'sword', 'fire']);
    return;
  }
  // Dual wield: Azure Frost (Right) + Crimson Inferno (Left)
  const blueSword = buildBlueSword();
  const redSword = buildRedSword();
  mountSwordInHand(asset, 'right', blueSword);
  mountSwordInHand(asset, 'left', redSword);
  registerCombatWeapon(blueSword, 'blue_sword', 'السيف الأزرق', ['melee', 'sword', 'ice']);
  registerCombatWeapon(redSword, 'red_sword', 'السيف الأحمر', ['melee', 'sword', 'fire']);
}

export function disposeWeaponCache(): void {
  if (!cachedTextures) return;
  Object.values(cachedTextures).forEach((t) => t.dispose());
  cachedTextures = null;
}
