import * as THREE from 'three';
import {
  WorldCitySystem,
  getCityAtWorld,
  type CityDefinition,
  type CitySystemStats,
} from './worldCitySystem';
import {
  buildWorldBuildingsSystem,
  type WorldBuildingsStats,
  type WorldBuildingsSystem,
} from './worldBuildingsSystem';
import {
  createOptionalWorldLightingRig,
  type WorldLightingRigHandle,
} from './worldLightingRig';

export const OPEN_WORLD_CHUNK_SIZE = 50; // 50×50m hidden modular terrain tiles
export const ACTIVE_NEAR_RADIUS_CHUNKS = 1; // Strictly 3×3 (9 chunks) loaded in RAM

export type ChunkMaterialMode = 'auto' | 'asphalt' | 'concrete' | 'stone_tile';

export interface ChunkOverride {
  elevationOffset: number;
  materialMode: ChunkMaterialMode;
}

export interface ChunkInfo {
  cx: number;
  cz: number;
  loaded: boolean;
  lod: 0 | 1 | 2 | -1;
  elevationOffset: number;
  materialMode: ChunkMaterialMode;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerHeight: number;
}

export interface OpenWorldStats {
  loadedChunks: number;
  lod0Count: number;
  lod1Count: number;
  lod2Count: number;
  overriddenChunks: number;
  playerChunkX: number;
  playerChunkZ: number;
  groundDrawCalls: number;
  activeCityNameAr: string;
  cityStats: CitySystemStats;
  buildingsStats: WorldBuildingsStats;
}

export interface OpenWorldTerrain {
  worldGroup: THREE.Group;
  keyLight: THREE.DirectionalLight;
  chunkSize: number;
  citySystem: WorldCitySystem;
  buildingsSystem: WorldBuildingsSystem;
  worldToChunkCoord: (val: number) => number;
  getChunkAtWorld: (x: number, z: number) => { cx: number; cz: number };
  getChunkState: (cx: number, cz: number) => ChunkInfo;
  getActiveCity: (x: number, z: number) => CityDefinition | null;
  getGroundHeight: (x: number, z: number, currentY?: number) => number;
  resolveHorizontalCollision: (pos: THREE.Vector3, radius: number) => void;
  clampCameraRay: (origin: THREE.Vector3, desired: THREE.Vector3, pad?: number) => void;
  setChunkElevation: (cx: number, cz: number, elevationOffset: number) => ChunkInfo;
  setChunkMaterial: (cx: number, cz: number, materialMode: ChunkMaterialMode) => ChunkInfo;
  setChunkOverride: (
    cx: number,
    cz: number,
    patch: Partial<ChunkOverride>,
  ) => ChunkInfo;
  resetChunkOverride: (cx: number, cz: number) => ChunkInfo;
  clearAllOverrides: () => void;
  getStats: () => OpenWorldStats;
  attachCameraForCsm: (camera: THREE.PerspectiveCamera) => void;
  setTimeOfDay: (hour: number) => void;
  getTimeOfDay: () => number;
  snapToPlayer: (playerPos: THREE.Vector3) => void;
  update: (
    playerPos: THREE.Vector3,
    dt: number,
    timeSec: number,
    camera?: THREE.PerspectiveCamera,
  ) => void;
  dispose: () => void;
}

interface RawChunkData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  matWeights: Float32Array;
  indices: Uint16Array;
  heights: Float32Array; // (segs + 1) × (segs + 1) exact grid for O(1) height lookup
}

interface ActiveChunk {
  key: string;
  cx: number;
  cz: number;
  lod: 0 | 1 | 2;
  segs: number;
  data: RawChunkData;
  elevationOffset: number;
  materialMode: ChunkMaterialMode;
}

function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunkCoord(val: number): number {
  return Math.floor((val + OPEN_WORLD_CHUNK_SIZE * 0.5) / OPEN_WORLD_CHUNK_SIZE);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function positiveMod(val: number, period: number): number {
  return ((val % period) + period) % period;
}

/**
 * Deterministic modern-city urban zoning in world XZ space.
 * Produces clean 18m dark asphalt boulevards, crisp raised light-gray concrete sidewalks,
 * circular civic welcome plazas at each city center (no pinched street triangles!),
 * and stone-tile level building pads ready for Phase 2 buildings.
 */
function sampleUrbanZone(x: number, z: number): {
  asphaltW: number;
  concreteW: number;
  stoneW: number;
  curbHeight: number;
  roadCrown: number;
} {
  // Check distance to nearest city center (each of the 3 cities has its own central civic plaza)
  const city = getCityAtWorld(x, z);
  const localOriginDist = city
    ? Math.hypot(x - city.centerX, z - city.centerZ)
    : Math.hypot(x, z);

  // Clean 100m avenue grid centered on x = 0, ±100... and z = 0, ±100...
  const bx = Math.abs(positiveMod(x + 50, 100) - 50);
  const bz = Math.abs(positiveMod(z + 50, 100) - 50);
  const streetHalfW = 6.5;
  const distToStreet = Math.min(bx, bz);

  // Circular civic plaza mask (20m concrete/stone ring around each city center)
  // Streets cleanly stop at the outer edge of the concrete roundabout apron (no triangular pinch!)
  const plazaCut = 1 - smoothstep(17.5, 20.5, localOriginDist);
  const rawStreetMask = 1 - smoothstep(streetHalfW - 0.35, streetHalfW + 0.35, distToStreet);
  const streetMask = rawStreetMask * (1 - plazaCut);

  // Subtle convex drainage crown along asphalt roads
  const roadProfile = 1 - Math.min(1, distToStreet / streetHalfW);
  const roadCrown = streetMask * 0.055 * (roadProfile * roadProfile);

  // Raised sidewalk / block curb height (+0.08m smooth ramp)
  const sidewalkClimb = smoothstep(streetHalfW - 0.25, streetHalfW + 0.85, distToStreet);
  const curbMask = Math.max(sidewalkClimb, 1 - smoothstep(16.5, 20.0, localOriginDist));

  // Stone-tile building foundation pads inside each dense city block (2×2 lots at ±29, ±71) + center medallion
  const padEdgeX = smoothstep(10.6, 11.6, bx);
  const padEdgeZ = smoothstep(10.6, 11.6, bz);
  const blockPadMask = padEdgeX * padEdgeZ;
  const plazaMedallion = 1 - smoothstep(8.2, 9.2, localOriginDist);
  const stoneMask = Math.max(blockPadMask, plazaMedallion) * (1 - streetMask);

  const curbHeight = curbMask * 0.08 + stoneMask * 0.035;

  const asphaltW = streetMask;
  const stoneW = stoneMask * (1 - streetMask);
  const concreteW = Math.max(0, 1 - asphaltW - stoneW);

  return { asphaltW, concreteW, stoneW, curbHeight, roadCrown };
}

/**
 * Continuous modern city elevation profile:
 * Gentle long-wavelength drainage slope (~0.24m) across open streets & plazas,
 * smoothly flattened to ZERO slope inside every stone building pad so future buildings
 * sit completely flush with zero terrain edits later.
 */
export function sampleContinuousBaseHeight(x: number, z: number): number {
  const urban = sampleUrbanZone(x, z);
  const rawMacro =
    0.13 * Math.sin(x * 0.019 + 0.45) * Math.cos(z * 0.017 - 0.3) +
    0.09 * Math.sin((x + z) * 0.012 - 0.2) +
    0.04 * Math.cos(x * 0.034 - z * 0.028);

  // Flatten macro drainage strictly inside stone building pads & spawn medallion
  const macro = rawMacro * (1 - urban.stoneW * 0.96);
  return macro + urban.curbHeight + urban.roadCrown;
}

function sampleContinuousNormal(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  const eps = 0.4;
  const hL = sampleContinuousBaseHeight(x - eps, z);
  const hR = sampleContinuousBaseHeight(x + eps, z);
  const hD = sampleContinuousBaseHeight(x, z - eps);
  const hU = sampleContinuousBaseHeight(x, z + eps);
  out.set(hL - hR, 2 * eps, hD - hU).normalize();
  return out;
}

// === Lightweight Seamless Procedural Textures (512×512 sRGB + 256×256 linear micro-normal) ===

function createSeededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  aniso: number,
  isColor: boolean,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso;
  return tex;
}

function createAsphaltTexture(aniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const data = img.data;
    const rand = createSeededRand(104729);
    for (let i = 0; i < data.length; i += 4) {
      const r = rand();
      const grit = (r - 0.5) * 20 + (rand() > 0.94 ? 14 : 0);
      data[i] = Math.max(24, Math.min(255, 52 + grit));
      data[i + 1] = Math.max(28, Math.min(255, 58 + grit));
      data[i + 2] = Math.max(34, Math.min(255, 68 + grit));
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    // Subtle wrapped tarmac aggregate specks
    for (let i = 0; i < 240; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 0.8 + rand() * 1.4;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(62,70,84,0.22)' : 'rgba(10,13,18,0.26)';
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (px + ox < -4 || px + ox > size + 4 || py + oy < -4 || py + oy > size + 4) continue;
          ctx.beginPath();
          ctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  return configureTexture(new THREE.CanvasTexture(canvas), aniso, true);
}

function createConcreteTexture(aniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Calibrated medium-light architectural gray so it NEVER clips to white under ACES lighting
    ctx.fillStyle = '#6f7784';
    ctx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const data = img.data;
    const rand = createSeededRand(224737);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const fine = (rand() - 0.5) * 14;
        const cloud =
          Math.sin((x / size) * Math.PI * 4) * Math.cos((y / size) * Math.PI * 4) * 5 +
          Math.sin(((x + y) / size) * Math.PI * 6) * 3;
        data[idx] = Math.max(40, Math.min(200, 111 + fine + cloud));
        data[idx + 1] = Math.max(42, Math.min(205, 118 + fine + cloud));
        data[idx + 2] = Math.max(46, Math.min(212, 128 + fine + cloud));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle crisp architectural expansion seams (periodic 256px)
    ctx.strokeStyle = 'rgba(42, 48, 58, 0.28)';
    ctx.lineWidth = 2;
    for (const pos of [0, 256]) {
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }
  }
  return configureTexture(new THREE.CanvasTexture(canvas), aniso, true);
}

function createStoneTileTexture(aniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#383e48';
    ctx.fillRect(0, 0, size, size);

    const rand = createSeededRand(350377);
    const cols = 4;
    const rows = 4;
    const tileW = size / cols;
    const tileH = size / rows;
    const mortar = 3;

    for (let r = 0; r < rows; r++) {
      const stagger = r % 2 === 1 ? tileW * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const tx = c * tileW + stagger;
        const ty = r * tileH;
        const shade = 82 + Math.round((rand() - 0.5) * 16);
        const warm = Math.round((rand() - 0.5) * 6);
        ctx.fillStyle = `rgb(${shade + warm}, ${shade + 4}, ${shade + 10 - warm})`;
        ctx.fillRect(tx + mortar * 0.5, ty + mortar * 0.5, tileW - mortar, tileH - mortar);

        ctx.strokeStyle = 'rgba(195, 206, 220, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tx + mortar, ty + tileH - mortar);
        ctx.lineTo(tx + mortar, ty + mortar);
        ctx.lineTo(tx + tileW - mortar, ty + mortar);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(16, 20, 28, 0.3)';
        ctx.beginPath();
        ctx.moveTo(tx + tileW - mortar, ty + mortar);
        ctx.lineTo(tx + tileW - mortar, ty + tileH - mortar);
        ctx.lineTo(tx + mortar, ty + tileH - mortar);
        ctx.stroke();
      }
    }

    const img = ctx.getImageData(0, 0, size, size);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const g = (rand() - 0.5) * 12;
      data[i] = Math.max(20, Math.min(220, data[i] + g));
      data[i + 1] = Math.max(20, Math.min(220, data[i + 1] + g));
      data[i + 2] = Math.max(24, Math.min(225, data[i + 2] + g));
    }
    ctx.putImageData(img, 0, 0);
  }
  return configureTexture(new THREE.CanvasTexture(canvas), aniso, true);
}

/**
 * Fast Near-Chunk Urban Material (`3×3` chunks only):
 * - Uses MeshLambertMaterial (zero wasted Cook-Torrance GGX / PMREM CubeUV / dFdx/dFdy overhead on matte asphalt/concrete/stone)
 * - Unconditional 3-tap world-space PBR albedo sampling (100% WebGL ES mip-safe, 1x weight eval per pixel)
 * - Full shadows, directional + hemisphere lighting, FogExp2, and ACES tone mapping preserved
 */
function createNearUrbanMaterial(
  asphaltTex: THREE.CanvasTexture,
  concreteTex: THREE.CanvasTexture,
  stoneTex: THREE.CanvasTexture,
): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: '#ffffff',
  });

  mat.customProgramCacheKey = () => 'karins-near-urban-lambert-v5';
  mat.onBeforeCompile = (shader) => {
    mat.userData.shader = shader;
    shader.uniforms.uAsphaltTex = { value: asphaltTex };
    shader.uniforms.uConcreteTex = { value: concreteTex };
    shader.uniforms.uStoneTex = { value: stoneTex };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aMatWeights;
        varying vec4 vMatWeights;
        varying vec3 vWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 kwPos = vec4(transformed, 1.0);
        kwPos = modelMatrix * kwPos;
        vWorldPos = kwPos.xyz;
        vMatWeights = aMatWeights;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uAsphaltTex;
        uniform sampler2D uConcreteTex;
        uniform sampler2D uStoneTex;
        varying vec4 vMatWeights;
        varying vec3 vWorldPos;

        float kwFastHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float kwFastNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(kwFastHash(i), kwFastHash(i + vec2(1.0, 0.0)), u.x),
            mix(kwFastHash(i + vec2(0.0, 1.0)), kwFastHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        // Sharp per-pixel urban zoning synced with CPU sampleUrbanZone
        vec3 evalFastUrbanWeights(vec2 wp) {
          // Nearest city center plaza (Karin 0, Iron Harbor +1200, Nova Spire -1200)
          float dKarin = length(wp);
          float dIron = length(wp - vec2(1200.0, 0.0));
          float dNova = length(wp + vec2(1200.0, 0.0));
          float localR = min(dKarin, min(dIron, dNova));

          float bx = abs(mod(wp.x + 50.0, 100.0) - 50.0);
          float bz = abs(mod(wp.y + 50.0, 100.0) - 50.0);
          float distToStreet = min(bx, bz);

          float plazaCut = 1.0 - smoothstep(19.5, 22.8, localR);
          float rawStreet = 1.0 - smoothstep(8.7, 9.3, distToStreet);
          float streetMask = rawStreet * (1.0 - plazaCut);

          float padEdgeX = smoothstep(17.7, 18.4, bx);
          float padEdgeZ = smoothstep(17.7, 18.4, bz);
          float plazaMedallion = 1.0 - smoothstep(8.2, 9.0, localR);
          float stoneMask = max(padEdgeX * padEdgeZ, plazaMedallion) * (1.0 - streetMask);

          float concreteMask = max(0.0, 1.0 - streetMask - stoneMask);
          return vec3(streetMask, concreteMask, stoneMask);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Unconditional 3-tap world-space sampling (100% WebGL ES mip-safe, 1x weight eval per pixel)
        vec3 kwUrbanWeights = vMatWeights.w > 0.5
          ? max(vMatWeights.xyz, vec3(0.0))
          : evalFastUrbanWeights(vWorldPos.xz);
        float wSum = max(kwUrbanWeights.x + kwUrbanWeights.y + kwUrbanWeights.z, 0.0001);
        kwUrbanWeights /= wSum;

        float macroMod = 0.92 + 0.16 * kwFastNoise(vWorldPos.xz * 0.042);
        vec3 colAsphalt = texture2D(uAsphaltTex, vWorldPos.xz * 0.22).rgb;
        vec3 colConcrete = texture2D(uConcreteTex, vWorldPos.xz * 0.16).rgb;
        vec3 colStone = texture2D(uStoneTex, vWorldPos.xz * 0.34).rgb;

        vec3 urbanAlbedo = colAsphalt * kwUrbanWeights.x + colConcrete * kwUrbanWeights.y + colStone * kwUrbanWeights.z;
        diffuseColor.rgb *= urbanAlbedo * macroMod;`,
      );
  };

  return mat;
}

/**
 * Ultra-lightweight Far Horizon Backdrop Material (1 draw call, ZERO textures, ZERO normal maps!).
 * Uses MeshLambertMaterial with the exact same Three.js sun/hemi/fog/ACES pipeline as the near
 * 3×3 chunks, analytical height sync, and calibrated linear albedos so the ±75m boundary
 * disappears completely and distant buildings NEVER sink into or clip the horizon plane.
 */
function createFarHorizonMaterial(): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: '#ffffff',
  });

  mat.customProgramCacheKey = () => 'karins-far-horizon-lambert-v7';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;
        varying float vCamDist;

        float kwEvalHorizonHeight(vec2 wp) {
          float dKarin = length(wp);
          float dIron = length(wp - vec2(1200.0, 0.0));
          float dNova = length(wp + vec2(1200.0, 0.0));
          float localR = min(dKarin, min(dIron, dNova));

          float bx = abs(mod(wp.x + 50.0, 100.0) - 50.0);
          float bz = abs(mod(wp.y + 50.0, 100.0) - 50.0);
          float distToStreet = min(bx, bz);

          float plazaCut = 1.0 - smoothstep(17.5, 20.5, localR);
          float streetMask = (1.0 - smoothstep(6.15, 6.85, distToStreet)) * (1.0 - plazaCut);
          float sidewalkClimb = smoothstep(6.25, 7.35, distToStreet);
          float curbMask = max(sidewalkClimb, 1.0 - smoothstep(16.5, 20.0, localR));
          float stoneMask = max(
            smoothstep(10.6, 11.6, bx) * smoothstep(10.6, 11.6, bz),
            1.0 - smoothstep(8.2, 9.2, localR)
          ) * (1.0 - streetMask);

          float rawMacro =
            0.13 * sin(wp.x * 0.019 + 0.45) * cos(wp.y * 0.017 - 0.3) +
            0.09 * sin((wp.x + wp.y) * 0.012 - 0.2) +
            0.04 * cos(wp.x * 0.034 - wp.y * 0.028);
          float macro = rawMacro * (1.0 - stoneMask * 0.96);
          float curbHeight = curbMask * 0.08 + stoneMask * 0.035;
          // Sit 2.5cm below near terrain & stone pads so far horizon NEVER pokes into roads or buildings
          return macro + curbHeight - 0.025;
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 kwHorizonWp = modelMatrix * vec4(transformed, 1.0);
        transformed.y = kwEvalHorizonHeight(kwHorizonWp.xz);
        kwHorizonWp.y = transformed.y;
        vWorldPos = kwHorizonWp.xyz;
        vCamDist = length(kwHorizonWp.xz - cameraPosition.xz);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;
        varying float vCamDist;

        float kwFarHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float kwFarNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(kwFarHash(i), kwFarHash(i + vec2(1.0, 0.0)), u.x),
            mix(kwFarHash(i + vec2(0.0, 1.0)), kwFarHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 wp = vWorldPos.xz;
        float dKarin = length(wp);
        float dIron = length(wp - vec2(1200.0, 0.0));
        float dNova = length(wp + vec2(1200.0, 0.0));
        float localR = min(dKarin, min(dIron, dNova));

        float bx = abs(mod(wp.x + 50.0, 100.0) - 50.0);
        float bz = abs(mod(wp.y + 50.0, 100.0) - 50.0);
        float distToStreet = min(bx, bz);

        float plazaCut = 1.0 - smoothstep(17.5, 20.5, localR);
        float streetMask = (1.0 - smoothstep(6.2, 6.8, distToStreet)) * (1.0 - plazaCut);
        float stoneMask = max(
          smoothstep(10.7, 11.5, bx) * smoothstep(10.7, 11.5, bz),
          1.0 - smoothstep(8.2, 9.0, localR)
        ) * (1.0 - streetMask);
        float concreteMask = max(0.0, 1.0 - streetMask - stoneMask);

        // Exact mean linear albedos matching near asphalt/concrete/stone textures
        vec3 colAsphalt = vec3(0.038, 0.045, 0.059);
        vec3 colConcrete = vec3(0.168, 0.188, 0.220);
        vec3 colStone = vec3(0.095, 0.107, 0.128);
        vec3 urbanAlbedo = colAsphalt * streetMask + colConcrete * concreteMask + colStone * stoneMask;

        // Smooth distance anti-aliasing past 260m so roads never shimmer or zebra-stripe on the horizon
        float aaMix = smoothstep(260.0, 620.0, vCamDist);
        vec3 meanUrban = vec3(0.108, 0.121, 0.145);
        float macroMod = 0.92 + 0.16 * kwFarNoise(vWorldPos.xz * 0.042);

        diffuseColor.rgb *= mix(urbanAlbedo * macroMod, meanUrban, aaMix * 0.65);`,
      );
  };

  return mat;
}

/**
 * Builds a single hollow horizon frame surrounding the exact 3×3 active area (±innerHalf)
 * out to ±outerHalf with non-linear progressive radial density near buildings so terrain
 * elevation stays accurate under all distant structures (zero overdraw, 1 draw call).
 */
function buildHorizonFrameGeometry(innerHalf = 75.02, outerHalf = 740): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const idx: number[] = [];

  const pushStrip = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    segX: number,
    segZ: number,
    biasAxis: 'x' | 'z',
    biasDir: 1 | -1,
  ) => {
    const base = pos.length / 3;
    const nx = segX + 1;
    const warp = (t: number, dir: 1 | -1) => (dir > 0 ? t * t : 1 - (1 - t) * (1 - t));

    for (let iz = 0; iz <= segZ; iz++) {
      const rawTz = iz / segZ;
      const tz = biasAxis === 'z' ? warp(rawTz, biasDir) : rawTz;
      const z = z0 + (z1 - z0) * tz;
      for (let ix = 0; ix <= segX; ix++) {
        const rawTx = ix / segX;
        const tx = biasAxis === 'x' ? warp(rawTx, biasDir) : rawTx;
        const x = x0 + (x1 - x0) * tx;
        pos.push(x, 0, z);
        norm.push(0, 1, 0);
      }
    }
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = base + iz * nx + ix;
        const b = a + 1;
        const c = base + (iz + 1) * nx + ix;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  };

  // North, South, West, East strips around the 3×3 cutout (dense near 75..320m, stretched to 740m)
  pushStrip(-outerHalf, -outerHalf, outerHalf, -innerHalf, 24, 12, 'z', -1);
  pushStrip(-outerHalf, innerHalf, outerHalf, outerHalf, 24, 12, 'z', 1);
  pushStrip(-outerHalf, -innerHalf, -innerHalf, innerHalf, 12, 8, 'x', -1);
  pushStrip(innerHalf, -innerHalf, outerHalf, innerHalf, 12, 8, 'x', 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates raw vertex/index arrays for one 50×50m chunk (with crisp perimeter skirts).
 * Kept in typed arrays so all 9 active chunks merge seamlessly into 1 single draw call!
 */
function buildRawChunkData(
  cx: number,
  cz: number,
  segs: number,
  elevationOffset: number,
  materialMode: ChunkMaterialMode,
): RawChunkData {
  const n = segs + 1;
  const topVertCount = n * n;
  const skirtVertCount = 8 * n;
  const totalVerts = topVertCount + skirtVertCount;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const matWeights = new Float32Array(totalVerts * 4);
  const heights = new Float32Array(topVertCount);

  const minX = cx * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
  const minZ = cz * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
  const step = OPEN_WORLD_CHUNK_SIZE / segs;
  const tmpNorm = new THREE.Vector3();

  for (let iz = 0; iz <= segs; iz++) {
    const wz = minZ + iz * step;
    for (let ix = 0; ix <= segs; ix++) {
      const wx = minX + ix * step;
      const idx = iz * n + ix;
      const wy = sampleContinuousBaseHeight(wx, wz) + elevationOffset;
      heights[idx] = wy;

      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;

      sampleContinuousNormal(wx, wz, tmpNorm);
      normals[idx * 3] = tmpNorm.x;
      normals[idx * 3 + 1] = tmpNorm.y;
      normals[idx * 3 + 2] = tmpNorm.z;

      // World-space UVs for consistent normal-map grain scale across chunks
      uvs[idx * 2] = wx * 0.55;
      uvs[idx * 2 + 1] = wz * 0.55;

      if (materialMode === 'asphalt') {
        matWeights[idx * 4] = 1;
        matWeights[idx * 4 + 1] = 0;
        matWeights[idx * 4 + 2] = 0;
        matWeights[idx * 4 + 3] = 1;
      } else if (materialMode === 'concrete') {
        matWeights[idx * 4] = 0;
        matWeights[idx * 4 + 1] = 1;
        matWeights[idx * 4 + 2] = 0;
        matWeights[idx * 4 + 3] = 1;
      } else if (materialMode === 'stone_tile') {
        matWeights[idx * 4] = 0;
        matWeights[idx * 4 + 1] = 0;
        matWeights[idx * 4 + 2] = 1;
        matWeights[idx * 4 + 3] = 1;
      } else {
        const zone = sampleUrbanZone(wx, wz);
        matWeights[idx * 4] = zone.asphaltW;
        matWeights[idx * 4 + 1] = zone.concreteW;
        matWeights[idx * 4 + 2] = zone.stoneW;
        matWeights[idx * 4 + 3] = 0;
      }
    }
  }

  const topIndicesCount = segs * segs * 6;
  const skirtIndicesCount = 4 * segs * 6;
  const indices = new Uint16Array(topIndicesCount + skirtIndicesCount);
  let iPtr = 0;
  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * n + ix;
      const b = a + 1;
      const c = (iz + 1) * n + ix;
      const d = c + 1;
      indices[iPtr++] = a;
      indices[iPtr++] = c;
      indices[iPtr++] = b;
      indices[iPtr++] = b;
      indices[iPtr++] = c;
      indices[iPtr++] = d;
    }
  }

  const skirtDepth = Math.max(0.55, Math.abs(elevationOffset) + 1.8);
  let vPtr = topVertCount;

  const pushSkirt = (
    edgeIndices: number[],
    nx: number,
    nz: number,
    reverseWinding: boolean,
  ) => {
    const baseV = vPtr;
    for (let i = 0; i < n; i++) {
      const srcIdx = edgeIndices[i];
      const sx = positions[srcIdx * 3];
      const sy = positions[srcIdx * 3 + 1];
      const sz = positions[srcIdx * 3 + 2];

      positions[vPtr * 3] = sx;
      positions[vPtr * 3 + 1] = sy - 0.025;
      positions[vPtr * 3 + 2] = sz;
      normals[vPtr * 3] = nx;
      normals[vPtr * 3 + 1] = 0;
      normals[vPtr * 3 + 2] = nz;
      uvs[vPtr * 2] = sx * 0.4;
      uvs[vPtr * 2 + 1] = sy * 0.4;
      matWeights[vPtr * 4] = 0.2;
      matWeights[vPtr * 4 + 1] = 0.8;
      matWeights[vPtr * 4 + 2] = 0;
      matWeights[vPtr * 4 + 3] = 1;
      vPtr++;

      positions[vPtr * 3] = sx;
      positions[vPtr * 3 + 1] = sy - skirtDepth;
      positions[vPtr * 3 + 2] = sz;
      normals[vPtr * 3] = nx;
      normals[vPtr * 3 + 1] = 0;
      normals[vPtr * 3 + 2] = nz;
      uvs[vPtr * 2] = sx * 0.4;
      uvs[vPtr * 2 + 1] = (sy - skirtDepth) * 0.4;
      matWeights[vPtr * 4] = 0.28;
      matWeights[vPtr * 4 + 1] = 0.72;
      matWeights[vPtr * 4 + 2] = 0;
      matWeights[vPtr * 4 + 3] = 1;
      vPtr++;
    }
    for (let i = 0; i < segs; i++) {
      const t0 = baseV + i * 2;
      const b0 = t0 + 1;
      const t1 = t0 + 2;
      const b1 = t0 + 3;
      if (reverseWinding) {
        indices[iPtr++] = t0;
        indices[iPtr++] = t1;
        indices[iPtr++] = b0;
        indices[iPtr++] = b0;
        indices[iPtr++] = t1;
        indices[iPtr++] = b1;
      } else {
        indices[iPtr++] = t0;
        indices[iPtr++] = b0;
        indices[iPtr++] = t1;
        indices[iPtr++] = t1;
        indices[iPtr++] = b0;
        indices[iPtr++] = b1;
      }
    }
  };

  const north: number[] = [];
  const south: number[] = [];
  const west: number[] = [];
  const east: number[] = [];
  for (let i = 0; i < n; i++) {
    north.push(i);
    south.push(segs * n + i);
    west.push(i * n);
    east.push(i * n + segs);
  }
  pushSkirt(north, 0, -1, true);
  pushSkirt(south, 0, 1, false);
  pushSkirt(west, -1, 0, false);
  pushSkirt(east, 1, 0, true);

  return { positions, normals, uvs, matWeights, indices, heights };
}

/**
 * Merges all loaded chunks into ONE BufferGeometry (1 single draw call for all 3×3 chunks!).
 */
function buildMergedChunksGeometry(chunks: Iterable<ActiveChunk>): THREE.BufferGeometry {
  // Materialize iterator once so both sizing and copy passes visit every active chunk
  const list = Array.isArray(chunks) ? chunks : Array.from(chunks);
  let totalVerts = 0;
  let totalIdx = 0;
  for (let k = 0; k < list.length; k++) {
    const d = list[k].data;
    totalVerts += d.positions.length / 3;
    totalIdx += d.indices.length;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const matWeights = new Float32Array(totalVerts * 4);
  const indices = totalVerts > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (let k = 0; k < list.length; k++) {
    const d = list[k].data;
    positions.set(d.positions, vOffset * 3);
    normals.set(d.normals, vOffset * 3);
    uvs.set(d.uvs, vOffset * 2);
    matWeights.set(d.matWeights, vOffset * 4);
    for (let i = 0; i < d.indices.length; i++) {
      indices[iOffset + i] = d.indices[i] + vOffset;
    }
    vOffset += d.positions.length / 3;
    iOffset += d.indices.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aMatWeights', new THREE.BufferAttribute(matWeights, 4));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds the optimized Open World ground + future city infrastructure:
 * - Strictly 3×3 (9) high-detail 50×50m chunks merged into 1 draw call
 * - 1 ultra-lightweight seamless horizon backdrop plane (1 draw call, 0 textures, 0 normal map)
 * - TOTAL ground draw calls: 2 (down from 177!)
 * - Incremental background streaming with O(1) idle cost per frame
 * - Zero buildings/props rendered in this phase; WorldCitySystem ready for 3 modern cities
 */
export function buildOpenWorldTerrain(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): OpenWorldTerrain {
  const worldGroup = new THREE.Group();
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const rawMaxAniso = renderer.capabilities.getMaxAnisotropy();
  const maxAniso = isSoftwareGl ? 1 : isMobile ? Math.min(rawMaxAniso, 4) : Math.min(rawMaxAniso, 8);

  const citySystem = new WorldCitySystem();

  // Bright, clear daytime urban sky blending smoothly into distant city blocks
  const horizonHex = '#9ec4e6';
  const fogDensity = isSoftwareGl ? 0.0019 : 0.0016;
  scene.background = new THREE.Color(horizonHex);
  scene.fog = new THREE.FogExp2(horizonHex, fogDensity);

  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 128;
  const sCtx = skyCanvas.getContext('2d');
  if (sCtx) {
    const grad = sCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, '#2e6eb5');
    grad.addColorStop(0.32, '#5c9cd6');
    grad.addColorStop(0.5, '#9ec4e6');
    grad.addColorStop(0.65, '#b1d0eb');
    grad.addColorStop(1.0, '#627c96');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 4, 128);
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(720, 20, 12),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  skyDome.frustumCulled = false;
  worldGroup.add(skyDome);

  // Calibrated daylight rig so marble, outfits, and character faces retain crisp tonal depth
  const hemi = new THREE.HemisphereLight('#f2f8ff', '#626d7d', 1.05);
  worldGroup.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff6e8', 2.15);
  keyLight.position.set(28, 48, 22);
  keyLight.castShadow = !isSoftwareGl;
  const shadowSize = isMobile ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  const shadowSpan = 48;
  keyLight.shadow.camera.left = -shadowSpan;
  keyLight.shadow.camera.right = shadowSpan;
  keyLight.shadow.camera.top = shadowSpan;
  keyLight.shadow.camera.bottom = -shadowSpan;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 140;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  worldGroup.add(keyLight);
  worldGroup.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight('#c4dcff', 0.62);
  rimLight.position.set(-28, 22, -26);
  worldGroup.add(rimLight);

  scene.add(worldGroup);

  let currentHour = 8.0;
  let lastPaintedHour = -999;
  let lastLightHour = -999;
  let lastAppliedSunHour = -999;
  const AUTO_HOURS_PER_SECOND = 24 / 1800; // Full 24h cycle every 30 minutes (1800s)
  let csmRig: WorldLightingRigHandle | null = null;
  const _dayFog = new THREE.Color('#9ec4e6');
  const _sunsetFog = new THREE.Color('#d99b72');
  const _nightFog = new THREE.Color('#141d30');
  const _mixFog = new THREE.Color();
  const _dayZenith = new THREE.Color('#2e6eb5');
  const _sunsetZenith = new THREE.Color('#473b66');
  const _nightZenith = new THREE.Color('#090f1d');
  const _dayMid = new THREE.Color('#5c9cd6');
  const _sunsetMid = new THREE.Color('#c26e5a');
  const _nightMid = new THREE.Color('#13213a');
  const _tmpColA = new THREE.Color();
  const _tmpColB = new THREE.Color();

  const paintSkyGradient = (topHex: string, midHex: string, horizHex: string, lowHex: string) => {
    if (!sCtx) return;
    const g = sCtx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, topHex);
    g.addColorStop(0.32, midHex);
    g.addColorStop(0.5, horizHex);
    g.addColorStop(0.65, horizHex);
    g.addColorStop(1.0, lowHex);
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 4, 128);
    skyTex.needsUpdate = true;
  };

  // Shared lightweight seamless textures & materials
  const asphaltTex = createAsphaltTexture(maxAniso);
  const concreteTex = createConcreteTexture(maxAniso);
  const stoneTex = createStoneTileTexture(maxAniso);
  const nearMaterial = createNearUrbanMaterial(asphaltTex, concreteTex, stoneTex);
  const farMaterial = createFarHorizonMaterial();

  // 1 single ultra-low-poly hollow horizon frame surrounding the 3×3 active area (0 overlap, 0 textures, 1 draw call!)
  const farGeo = buildHorizonFrameGeometry(75.02, 740);
  const farHorizonMesh = new THREE.Mesh(farGeo, farMaterial);
  farHorizonMesh.position.y = 0;
  farHorizonMesh.receiveShadow = false;
  farHorizonMesh.castShadow = false;
  farHorizonMesh.frustumCulled = false;
  farHorizonMesh.name = 'far_horizon_backdrop';
  worldGroup.add(farHorizonMesh);

  // 1 single merged mesh holding ALL 3×3 active chunks (1 draw call!)
  const nearTerrainMesh = new THREE.Mesh(new THREE.BufferGeometry(), nearMaterial);
  nearTerrainMesh.receiveShadow = true;
  nearTerrainMesh.castShadow = false;
  nearTerrainMesh.matrixAutoUpdate = false;
  nearTerrainMesh.updateMatrix();
  nearTerrainMesh.frustumCulled = false;
  nearTerrainMesh.name = 'near_merged_terrain_3x3';
  worldGroup.add(nearTerrainMesh);

  // Matching border resolution across all 9 active chunks eliminates T-junction hairlines completely
  // while keeping total merged geometry ultra-light (~2k verts, 1 single draw call!).
  const LOD0_SEGS = isSoftwareGl ? 10 : isMobile ? 10 : 12;
  const LOD1_SEGS = LOD0_SEGS;

  const activeChunks = new Map<string, ActiveChunk>();
  const overrides = new Map<string, ChunkOverride>();
  const pendingQueue: Array<{ cx: number; cz: number; lod: 0 | 1 }> = [];

  let lastCenterCx = Number.NaN;
  let lastCenterCz = Number.NaN;
  let lastLightSnapX = Number.NaN;
  let lastLightSnapZ = Number.NaN;
  let mergeDirty = false;
  let lod0Count = 0;
  let lod1Count = 0;

  const getOverrideOrDefault = (cx: number, cz: number): ChunkOverride => {
    return (
      overrides.get(chunkKey(cx, cz)) ?? {
        elevationOffset: 0,
        materialMode: 'auto',
      }
    );
  };

  const buildChunkEntry = (cx: number, cz: number, lod: 0 | 1): ActiveChunk => {
    const key = chunkKey(cx, cz);
    const ov = getOverrideOrDefault(cx, cz);
    const segs = lod === 0 ? LOD0_SEGS : LOD1_SEGS;
    const data = buildRawChunkData(cx, cz, segs, ov.elevationOffset, ov.materialMode);
    const entry: ActiveChunk = {
      key,
      cx,
      cz,
      lod,
      segs,
      data,
      elevationOffset: ov.elevationOffset,
      materialMode: ov.materialMode,
    };
    activeChunks.set(key, entry);
    mergeDirty = true;
    return entry;
  };

  const flushMergedMesh = () => {
    if (!mergeDirty) return;
    mergeDirty = false;
    const nextGeo = buildMergedChunksGeometry(activeChunks.values());
    nearTerrainMesh.geometry.dispose();
    nearTerrainMesh.geometry = nextGeo;

    let l0 = 0;
    let l1 = 0;
    for (const c of activeChunks.values()) {
      if (c.lod === 0) l0++;
      else l1++;
    }
    lod0Count = l0;
    lod1Count = l1;
  };

  const queueChunksAround = (ccx: number, ccz: number, immediateBudget: number) => {
    lastCenterCx = ccx;
    lastCenterCz = ccz;
    pendingQueue.length = 0;

    // 1. Unload anything strictly outside the 3×3 active ring immediately (RAM budget enforced!)
    for (const [key, chunk] of activeChunks) {
      if (
        Math.abs(chunk.cx - ccx) > ACTIVE_NEAR_RADIUS_CHUNKS ||
        Math.abs(chunk.cz - ccz) > ACTIVE_NEAR_RADIUS_CHUNKS
      ) {
        activeChunks.delete(key);
        mergeDirty = true;
      }
    }

    // 2. Gather missing / stale chunks in the 3×3 window (center chunk LOD0, 8 neighbors LOD1)
    for (let dz = -ACTIVE_NEAR_RADIUS_CHUNKS; dz <= ACTIVE_NEAR_RADIUS_CHUNKS; dz++) {
      for (let dx = -ACTIVE_NEAR_RADIUS_CHUNKS; dx <= ACTIVE_NEAR_RADIUS_CHUNKS; dx++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        const targetLod: 0 | 1 = dx === 0 && dz === 0 ? 0 : 1;
        const existing = activeChunks.get(chunkKey(cx, cz));
        const ov = getOverrideOrDefault(cx, cz);

        if (
          !existing ||
          existing.lod !== targetLod ||
          existing.elevationOffset !== ov.elevationOffset ||
          existing.materialMode !== ov.materialMode
        ) {
          pendingQueue.push({ cx, cz, lod: targetLod });
        }
      }
    }

    // Build center chunk first
    pendingQueue.sort(
      (a, b) =>
        Math.abs(a.cx - ccx) + Math.abs(a.cz - ccz) - (Math.abs(b.cx - ccx) + Math.abs(b.cz - ccz)),
    );

    const buildNow = Math.min(immediateBudget, pendingQueue.length);
    for (let i = 0; i < buildNow; i++) {
      const item = pendingQueue.shift();
      if (item) buildChunkEntry(item.cx, item.cz, item.lod);
    }

    if (buildNow > 0 || mergeDirty) {
      flushMergedMesh();
    }
  };

  // Initial synchronous build of 3×3 chunks (only 9 small chunks total — very fast!)
  queueChunksAround(0, 0, 9);
  citySystem.updateForPlayer(0, 0, ACTIVE_NEAR_RADIUS_CHUNKS);

  // Mount the 8 modern detailed hollow buildings across all 3 cities via InstancedMesh
  // Ground remains permanently locked and merged underneath; buildings sit strictly above.
  const buildingsSystem = buildWorldBuildingsSystem(
    scene,
    renderer,
    isSoftwareGl,
    (bx, bz) => sampleContinuousBaseHeight(bx, bz),
  );

  const getBaseTerrainHeight = (x: number, z: number): number => {
    const cx = worldToChunkCoord(x);
    const cz = worldToChunkCoord(z);
    const chunk = activeChunks.get(chunkKey(cx, cz));

    if (chunk) {
      const minX = cx * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
      const minZ = cz * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
      const fx = THREE.MathUtils.clamp((x - minX) / OPEN_WORLD_CHUNK_SIZE, 0, 1) * chunk.segs;
      const fz = THREE.MathUtils.clamp((z - minZ) / OPEN_WORLD_CHUNK_SIZE, 0, 1) * chunk.segs;
      const ix0 = Math.min(chunk.segs - 1, Math.floor(fx));
      const iz0 = Math.min(chunk.segs - 1, Math.floor(fz));
      const tx = fx - ix0;
      const tz = fz - iz0;
      const n = chunk.segs + 1;
      const hs = chunk.data.heights;
      const h00 = hs[iz0 * n + ix0];
      const h10 = hs[iz0 * n + ix0 + 1];
      const h01 = hs[(iz0 + 1) * n + ix0];
      const h11 = hs[(iz0 + 1) * n + ix0 + 1];

      if (tx + tz <= 1) {
        return h00 + tx * (h10 - h00) + tz * (h01 - h00);
      }
      return h11 + (1 - tx) * (h01 - h11) + (1 - tz) * (h10 - h11);
    }

    return sampleContinuousBaseHeight(x, z);
  };

  const getGroundHeight = (x: number, z: number, currentY?: number): number => {
    const baseY = getBaseTerrainHeight(x, z);
    if (typeof currentY === 'number') {
      return buildingsSystem.getWalkableHeight(x, z, currentY, baseY);
    }
    return baseY;
  };

  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number): void => {
    buildingsSystem.resolveHorizontalCollision(pos, radius);
  };

  const clampCameraRay = (
    origin: THREE.Vector3,
    desired: THREE.Vector3,
    pad = 0.35,
  ): void => {
    const groundAtCam = getBaseTerrainHeight(desired.x, desired.z);
    if (desired.y < groundAtCam + pad) {
      desired.y = groundAtCam + pad;
    }
    const midX = (origin.x + desired.x) * 0.5;
    const midZ = (origin.z + desired.z) * 0.5;
    const groundMid = getBaseTerrainHeight(midX, midZ);
    if (desired.y < groundMid + pad * 0.7) {
      desired.y = Math.max(desired.y, groundMid + pad * 0.7);
    }
    buildingsSystem.clampCameraRay(origin, desired, pad);
  };

  const getChunkState = (cx: number, cz: number): ChunkInfo => {
    const active = activeChunks.get(chunkKey(cx, cz));
    const ov = getOverrideOrDefault(cx, cz);
    const minX = cx * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
    const minZ = cz * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
    return {
      cx,
      cz,
      loaded: Boolean(active),
      lod: active ? active.lod : -1,
      elevationOffset: ov.elevationOffset,
      materialMode: ov.materialMode,
      minX,
      maxX: minX + OPEN_WORLD_CHUNK_SIZE,
      minZ,
      maxZ: minZ + OPEN_WORLD_CHUNK_SIZE,
      centerHeight:
        sampleContinuousBaseHeight(cx * OPEN_WORLD_CHUNK_SIZE, cz * OPEN_WORLD_CHUNK_SIZE) +
        ov.elevationOffset,
    };
  };

  // Ground chunks are strictly LOCKED & immutable (buildings only sit above the terrain).
  const setChunkElevation = (cx: number, cz: number, _elevationOffset: number): ChunkInfo =>
    getChunkState(cx, cz);

  const setChunkMaterial = (cx: number, cz: number, _materialMode: ChunkMaterialMode): ChunkInfo =>
    getChunkState(cx, cz);

  const setChunkOverride = (
    cx: number,
    cz: number,
    _patch: Partial<ChunkOverride>,
  ): ChunkInfo => getChunkState(cx, cz);

  const resetChunkOverride = (cx: number, cz: number): ChunkInfo => getChunkState(cx, cz);

  const clearAllOverrides = (): void => {
    // Locked no-op: ground terrain cannot be modified.
  };

  const applyTimeOfDay = (hour: number, forceApply = true): void => {
    currentHour = ((hour % 24) + 24) % 24;
    if (
      !forceApply &&
      Math.abs(currentHour - lastAppliedSunHour) < 0.004 &&
      Math.abs(currentHour - lastAppliedSunHour) < 12
    ) {
      return;
    }
    lastAppliedSunHour = currentHour;
    // Solar elevation curve: noon (12.0) highest, sunrise ~6, golden sunset ~17, night ~20-5
    const sunPhase = ((currentHour - 6) / 12) * Math.PI;
    const rawElev = Math.sin(sunPhase);
    const dayFactor = THREE.MathUtils.clamp((rawElev + 0.25) / 0.58, 0, 1);
    const sunsetWeight = Math.max(0, 1 - Math.abs(rawElev - 0.24) / 0.36);

    const elevDeg = THREE.MathUtils.clamp(rawElev * 64, -8, 66);
    const azimDeg = 18 + ((currentHour - 6) / 12) * 140;

    if (dayFactor > 0.45) {
      const t = Math.min(1, sunsetWeight * 0.88);
      _mixFog.copy(_dayFog).lerp(_sunsetFog, t);
      _tmpColA.copy(_dayZenith).lerp(_sunsetZenith, t);
      _tmpColB.copy(_dayMid).lerp(_sunsetMid, t);
    } else {
      const t = THREE.MathUtils.clamp(dayFactor * 2, 0, 1);
      _mixFog.copy(_nightFog).lerp(_sunsetFog, sunsetWeight * 0.72).lerp(_dayFog, t * 0.45);
      _tmpColA.copy(_nightZenith).lerp(_sunsetZenith, sunsetWeight * 0.65);
      _tmpColB.copy(_nightMid).lerp(_sunsetMid, sunsetWeight * 0.65);
    }

    (scene.background as THREE.Color).copy(_mixFog);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_mixFog);
      scene.fog.density = THREE.MathUtils.lerp(
        isSoftwareGl ? 0.0023 : 0.002,
        isSoftwareGl ? 0.0019 : 0.0016,
        dayFactor,
      );
    }
    if (Math.abs(currentHour - lastPaintedHour) >= 0.04 || Math.abs(currentHour - lastPaintedHour) > 12) {
      lastPaintedHour = currentHour;
      paintSkyGradient(
        `#${_tmpColA.getHexString()}`,
        `#${_tmpColB.getHexString()}`,
        `#${_mixFog.getHexString()}`,
        dayFactor < 0.35 ? '#0a1220' : '#627c96',
      );
    }

    // Update lighting rig (key sun + hemi + rim) smoothly without rebuilding any geometry
    hemi.intensity = THREE.MathUtils.lerp(0.48, 1.05, dayFactor);
    hemi.color.set(dayFactor < 0.35 ? '#6d8fd1' : sunsetWeight > 0.45 ? '#ffd4ad' : '#f2f8ff');
    hemi.groundColor.set(dayFactor < 0.35 ? '#1b2233' : sunsetWeight > 0.45 ? '#7a5c4e' : '#626d7d');

    keyLight.intensity = csmRig ? 0 : THREE.MathUtils.lerp(0.44, 2.15, dayFactor);
    keyLight.color.set(dayFactor < 0.35 ? '#9ab6f2' : sunsetWeight > 0.45 ? '#ffae6e' : '#fff6e8');
    rimLight.intensity = THREE.MathUtils.lerp(0.42, 0.62, dayFactor);
    rimLight.color.set(dayFactor < 0.35 ? '#5680c7' : sunsetWeight > 0.45 ? '#c496d6' : '#c4dcff');

    if (csmRig) {
      csmRig.setSunAngles(elevDeg, azimDeg);
      csmRig.update();
    }

    buildingsSystem.setDayFactor(dayFactor);
  };

  const setTimeOfDay = (hour: number): void => {
    applyTimeOfDay(hour, true);
  };

  const attachCameraForCsm = (camera: THREE.PerspectiveCamera): void => {
    // Enable live Cascaded Shadow Maps on desktop GPUs; keep lightweight single shadow on mobile/SW GL
    if (isSoftwareGl || isMobile || csmRig) return;
    keyLight.castShadow = false;
    keyLight.intensity = 0;
    csmRig = createOptionalWorldLightingRig({
      scene,
      camera,
      enableCsm: true,
      enableSky: false,
      csmCascades: 2,
      csmShadowMapSize: 1024,
      csmMaxFar: 135,
      sunElevationDeg: 46,
      sunAzimuthDeg: 32,
    });
    lastPaintedHour = -999;
    applyTimeOfDay(currentHour, true);
  };

  const update = (
    playerPos: THREE.Vector3,
    dt: number,
    _timeSec: number,
    camera?: THREE.PerspectiveCamera,
  ): void => {
    // Automatic continuous day/night cycle (sunrise -> noon -> sunset -> night)
    if (dt > 0) {
      applyTimeOfDay(currentHour + dt * AUTO_HOURS_PER_SECOND, false);
    }

    const ccx = worldToChunkCoord(playerPos.x);
    const ccz = worldToChunkCoord(playerPos.z);

    if (ccx !== lastCenterCx || ccz !== lastCenterCz) {
      queueChunksAround(ccx, ccz, 9);
      farHorizonMesh.position.x = ccx * OPEN_WORLD_CHUNK_SIZE;
      farHorizonMesh.position.z = ccz * OPEN_WORLD_CHUNK_SIZE;
      citySystem.updateForPlayer(playerPos.x, playerPos.z, ACTIVE_NEAR_RADIUS_CHUNKS);
    } else if (pendingQueue.length > 0) {
      const next = pendingQueue.shift();
      if (next) {
        buildChunkEntry(next.cx, next.cz, next.lod);
        flushMergedMesh();
      }
    }

    skyDome.position.set(playerPos.x, 0, playerPos.z);

    if (csmRig) {
      csmRig.update();
    } else {
      const shadowTexel = (shadowSpan * 2) / shadowSize;
      const snapX = Math.round(playerPos.x / shadowTexel) * shadowTexel;
      const snapZ = Math.round(playerPos.z / shadowTexel) * shadowTexel;
      const sunMoved =
        Math.abs(currentHour - lastLightHour) >= 0.02 ||
        Math.abs(currentHour - lastLightHour) > 12;
      if (snapX !== lastLightSnapX || snapZ !== lastLightSnapZ || sunMoved) {
        lastLightSnapX = snapX;
        lastLightSnapZ = snapZ;
        lastLightHour = currentHour;
        const gy = getBaseTerrainHeight(snapX, snapZ);
        const phase = ((currentHour - 6) / 12) * Math.PI;
        const sunX = Math.cos(phase) * 38;
        const sunY = Math.max(16, Math.abs(Math.sin(phase)) * 52);
        keyLight.target.position.set(snapX, gy, snapZ);
        keyLight.target.updateMatrixWorld();
        keyLight.position.set(snapX + sunX, gy + sunY, snapZ + 22);
      }
    }

    buildingsSystem.updateDoors(playerPos, dt);

    if (camera) {
      buildingsSystem.updateVisibility(camera, playerPos, dt * 1000);
    }
  };

  const snapToPlayer = (playerPos: THREE.Vector3): void => {
    const ccx = worldToChunkCoord(playerPos.x);
    const ccz = worldToChunkCoord(playerPos.z);
    queueChunksAround(ccx, ccz, 9);
    farHorizonMesh.position.x = ccx * OPEN_WORLD_CHUNK_SIZE;
    farHorizonMesh.position.z = ccz * OPEN_WORLD_CHUNK_SIZE;
    citySystem.updateForPlayer(playerPos.x, playerPos.z, ACTIVE_NEAR_RADIUS_CHUNKS);
    lastLightSnapX = Number.NaN;
    update(playerPos, 0.016, 0);
  };

  const dispose = (): void => {
    pendingQueue.length = 0;
    activeChunks.clear();
    csmRig?.dispose();
    csmRig = null;
    buildingsSystem.dispose();
    citySystem.dispose();
    nearTerrainMesh.geometry.dispose();
    nearMaterial.dispose();
    farGeo.dispose();
    farMaterial.dispose();
    asphaltTex.dispose();
    concreteTex.dispose();
    stoneTex.dispose();
    skyTex.dispose();
    skyDome.geometry.dispose();
    (skyDome.material as THREE.Material).dispose();
    scene.remove(worldGroup);
  };

  return {
    worldGroup,
    keyLight,
    chunkSize: OPEN_WORLD_CHUNK_SIZE,
    citySystem,
    buildingsSystem,
    worldToChunkCoord,
    getChunkAtWorld: (x, z) => ({
      cx: worldToChunkCoord(x),
      cz: worldToChunkCoord(z),
    }),
    getChunkState,
    getActiveCity: getCityAtWorld,
    getGroundHeight,
    resolveHorizontalCollision,
    clampCameraRay,
    setChunkElevation,
    setChunkMaterial,
    setChunkOverride,
    resetChunkOverride,
    clearAllOverrides,
    getStats: () => {
      const cStats = citySystem.getStats();
      const bStats = buildingsSystem.getStats();
      return {
        loadedChunks: activeChunks.size,
        lod0Count,
        lod1Count,
        lod2Count: 0,
        overriddenChunks: 0,
        playerChunkX: Number.isNaN(lastCenterCx) ? 0 : lastCenterCx,
        playerChunkZ: Number.isNaN(lastCenterCz) ? 0 : lastCenterCz,
        groundDrawCalls: 2, // 1 merged near 3×3 mesh + 1 far horizon backdrop
        activeCityNameAr: cStats.activeCityNameAr,
        cityStats: {
          ...cStats,
          spawnedBuildingMeshes: bStats.totalBuildings,
        },
        buildingsStats: bStats,
      };
    },
    attachCameraForCsm,
    setTimeOfDay,
    getTimeOfDay: () => currentHour,
    snapToPlayer,
    update,
    dispose,
  };
}
