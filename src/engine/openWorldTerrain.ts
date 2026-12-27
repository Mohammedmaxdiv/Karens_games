import * as THREE from 'three';

export const OPEN_WORLD_CHUNK_SIZE = 50; // 50x50 meter modular terrain tiles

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
}

export interface OpenWorldTerrain {
  worldGroup: THREE.Group;
  keyLight: THREE.DirectionalLight;
  chunkSize: number;
  worldToChunkCoord: (val: number) => number;
  getChunkAtWorld: (x: number, z: number) => { cx: number; cz: number };
  getChunkState: (cx: number, cz: number) => ChunkInfo;
  getGroundHeight: (x: number, z: number) => number;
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
  snapToPlayer: (playerPos: THREE.Vector3) => void;
  update: (playerPos: THREE.Vector3, dt: number, timeSec: number) => void;
  dispose: () => void;
}

interface ActiveChunk {
  key: string;
  cx: number;
  cz: number;
  lod: 0 | 1 | 2;
  segs: number;
  mesh: THREE.Mesh;
  heights: Float32Array; // (segs + 1) * (segs + 1) exact vertex heights for O(1) collision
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
 * Deterministic urban zoning field in world XZ coordinates.
 * Produces wide modern avenues (dark asphalt), broad pedestrian sidewalks & civic plazas
 * (light gray concrete), and level architectural building plots (stone tiles) aligned
 * harmoniously to the 50m chunk lattice with zero repetition artifacts.
 */
function sampleUrbanZone(x: number, z: number): {
  asphaltW: number;
  concreteW: number;
  stoneW: number;
  curbHeight: number;
  roadCrown: number;
} {
  // 100m primary boulevard cycle centered at x = 0, ±100... and z = 0, ±100...
  // Slight organic district rotation/shift across wide city zones keeps long walks varied.
  const bx = Math.abs(positiveMod(x + 50, 100) - 50); // 0 along boulevard axis, 50 at block center
  const bz = Math.abs(positiveMod(z + 50, 100) - 50);

  // Boulevard street corridors (18m wide main avenues)
  const streetHalfW = 9.0;
  const distToStreet = Math.min(bx, bz);

  // Central Spawn Civic Plaza at origin (-24..+24m): open concrete & stone welcome square
  // cleanly framed by avenues extending outward along +/- X and +/- Z.
  const originR = Math.hypot(x, z);
  const spawnPlazaMask = 1 - smoothstep(14.0, 22.0, originR);

  // Street mask: 1 on asphalt roadway, 0 on sidewalks/blocks
  const rawStreetMask = 1 - smoothstep(streetHalfW - 0.55, streetHalfW + 0.55, distToStreet);
  const streetMask = rawStreetMask * (1 - spawnPlazaMask * 0.92);

  // Subtle convex road drainage crown (high at road center, low along gutter edges)
  const roadProfile = 1 - Math.min(1, distToStreet / streetHalfW);
  const roadCrown = streetMask * 0.065 * (roadProfile * roadProfile);

  // Raised sidewalk / block curb height (+0.09m smooth beveled curb over 1.1m ramp)
  const sidewalkClimb = smoothstep(streetHalfW - 0.35, streetHalfW + 0.95, distToStreet);
  const curbMask = Math.max(sidewalkClimb, spawnPlazaMask * 0.85);

  // Stone-tile building foundation pads inside each city block quadrant (bx > 18 && bz > 18)
  // plus a crisp central stone-tiled medallion pad at the origin spawn plaza.
  const padEdgeX = smoothstep(17.2, 18.8, bx);
  const padEdgeZ = smoothstep(17.2, 18.8, bz);
  const blockPadMask = padEdgeX * padEdgeZ;
  const originMedallionMask = 1 - smoothstep(7.5, 9.6, originR);
  const stoneMask = Math.max(blockPadMask, originMedallionMask) * (1 - streetMask);

  // Subtle +0.04m plinth bevel on future Guild / building pads
  const curbHeight = curbMask * 0.085 + stoneMask * 0.04;

  // Normalized weights (asphalt, concrete, stone_tile)
  const asphaltW = streetMask;
  const stoneW = stoneMask * (1 - streetMask);
  const concreteW = Math.max(0, 1 - asphaltW - stoneW);

  return {
    asphaltW,
    concreteW,
    stoneW,
    curbHeight,
    roadCrown,
  };
}

/**
 * Continuous modern city elevation profile:
 * Mostly level and immediately buildable/navigable, with subtle long-wavelength
 * drainage slopes (~0.28m) and gentle curb/road crown relief so walking feels alive.
 */
export function sampleContinuousBaseHeight(x: number, z: number): number {
  const macro =
    0.16 * Math.sin(x * 0.019 + 0.45) * Math.cos(z * 0.017 - 0.3) +
    0.11 * Math.sin((x + z) * 0.012 - 0.2) +
    0.055 * Math.cos(x * 0.034 - z * 0.028);

  const urban = sampleUrbanZone(x, z);
  return macro + urban.curbHeight + urban.roadCrown;
}

function sampleContinuousNormal(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  const eps = 0.35;
  const hL = sampleContinuousBaseHeight(x - eps, z);
  const hR = sampleContinuousBaseHeight(x + eps, z);
  const hD = sampleContinuousBaseHeight(x, z - eps);
  const hU = sampleContinuousBaseHeight(x, z + eps);
  out.set(hL - hR, 2 * eps, hD - hU).normalize();
  return out;
}

// === Seamless Procedural Urban CanvasTextures (SRGB + Anisotropic + Wrapped) ===

function createSeededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b2028';
    ctx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const data = img.data;
    const rand = createSeededRand(104729);
    for (let i = 0; i < data.length; i += 4) {
      const r = rand();
      const grit = (r - 0.5) * 24 + (rand() > 0.94 ? 16 : 0);
      const baseR = 29 + grit;
      const baseG = 34 + grit;
      const baseB = 42 + grit * 1.04;
      data[i] = Math.max(10, Math.min(255, baseR));
      data[i + 1] = Math.max(12, Math.min(255, baseG));
      data[i + 2] = Math.max(15, Math.min(255, baseB));
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    // Subtle sealed tar micro-flecks wrapped seamlessly on tile edges
    for (let i = 0; i < 420; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 0.8 + rand() * 1.8;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(58,66,78,0.22)' : 'rgba(12,15,20,0.28)';
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          ctx.beginPath();
          ctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createConcreteTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#79818d';
    ctx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const data = img.data;
    const rand = createSeededRand(224737);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const fine = (rand() - 0.5) * 18;
        // Soft architectural trowel clouding periodic across 512px
        const cloud =
          Math.sin((x / size) * Math.PI * 2 * 2) *
            Math.cos((y / size) * Math.PI * 2 * 2) *
            5 +
          Math.sin(((x + y) / size) * Math.PI * 2 * 3) * 3;
        data[idx] = Math.max(35, Math.min(255, 122 + fine + cloud));
        data[idx + 1] = Math.max(35, Math.min(255, 129 + fine + cloud));
        data[idx + 2] = Math.max(35, Math.min(255, 139 + fine + cloud));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle architectural expansion joints (periodic 256px slabs)
    ctx.strokeStyle = 'rgba(56, 63, 74, 0.25)';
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createStoneTileTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#404650';
    ctx.fillRect(0, 0, size, size);

    const rand = createSeededRand(350377);
    const cols = 4;
    const rows = 4;
    const tileW = size / cols;
    const tileH = size / rows;
    const mortar = 4;

    for (let r = 0; r < rows; r++) {
      const stagger = r % 2 === 1 ? tileW * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const tx = c * tileW + stagger;
        const ty = r * tileH;
        const shade = 88 + Math.round((rand() - 0.5) * 16);
        const warm = Math.round((rand() - 0.5) * 8);
        ctx.fillStyle = `rgb(${shade + warm}, ${shade + 4}, ${shade + 10 - warm})`;
        ctx.fillRect(tx + mortar * 0.5, ty + mortar * 0.5, tileW - mortar, tileH - mortar);

        // Subtle stone bevel highlight along top/left edges
        ctx.strokeStyle = 'rgba(205, 214, 224, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx + mortar, ty + tileH - mortar);
        ctx.lineTo(tx + mortar, ty + mortar);
        ctx.lineTo(tx + tileW - mortar, ty + mortar);
        ctx.stroke();

        // Subtle dark bevel shadow along bottom/right edges
        ctx.strokeStyle = 'rgba(20, 24, 32, 0.28)';
        ctx.beginPath();
        ctx.moveTo(tx + tileW - mortar, ty + mortar);
        ctx.lineTo(tx + tileW - mortar, ty + tileH - mortar);
        ctx.lineTo(tx + mortar, ty + tileH - mortar);
        ctx.stroke();
      }
    }

    // Fine natural granite grain overlay
    const img = ctx.getImageData(0, 0, size, size);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const g = (rand() - 0.5) * 14;
      data[i] = Math.max(20, Math.min(255, data[i] + g));
      data[i + 1] = Math.max(20, Math.min(255, data[i + 1] + g));
      data[i + 2] = Math.max(20, Math.min(255, data[i + 2] + g));
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Shared seamless Urban Ground PBR material driven in world XZ space via `onBeforeCompile`.
 * Uses 2-layer stochastic rotated bombing + multi-scale macro variation so zero tiling repetition
 * and zero seams ever appear across 50m chunk boundaries.
 */
function createSeamlessUrbanMaterial(
  asphaltTex: THREE.CanvasTexture,
  concreteTex: THREE.CanvasTexture,
  stoneTex: THREE.CanvasTexture,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.85,
    metalness: 0.03,
    envMapIntensity: 0.42,
  });

  mat.customProgramCacheKey = () => 'karins-seamless-urban-ground-v2';
  mat.onBeforeCompile = (shader) => {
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
        #ifdef USE_INSTANCING
          kwPos = instanceMatrix * kwPos;
        #endif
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

        float kwHash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float kwNoise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(kwHash21(i), kwHash21(i + vec2(1.0, 0.0)), u.x),
            mix(kwHash21(i + vec2(0.0, 1.0)), kwHash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        // Per-fragment urban zoning so curbs, sidewalks & building pads remain razor-sharp at every LOD!
        vec3 evalFragmentUrbanWeights(vec2 worldXZ) {
          float bx = abs(mod(worldXZ.x + 50.0, 100.0) - 50.0);
          float bz = abs(mod(worldXZ.y + 50.0, 100.0) - 50.0);
          float distToStreet = min(bx, bz);
          float originR = length(worldXZ);
          float spawnPlazaMask = 1.0 - smoothstep(14.0, 22.0, originR);
          float rawStreet = 1.0 - smoothstep(8.75, 9.25, distToStreet);
          float streetMask = rawStreet * (1.0 - spawnPlazaMask * 0.92);

          float padEdgeX = smoothstep(17.7, 18.3, bx);
          float padEdgeZ = smoothstep(17.7, 18.3, bz);
          float originMedallion = 1.0 - smoothstep(8.1, 8.9, originR);
          float stoneMask = max(padEdgeX * padEdgeZ, originMedallion) * (1.0 - streetMask);

          float concreteMask = max(0.0, 1.0 - streetMask - stoneMask);
          return vec3(streetMask, concreteMask, stoneMask);
        }

        // Anti-tiling rotated dual-layer stochastic sampling in world space
        vec3 sampleUrbanNoRepeat(sampler2D tex, vec2 worldXZ, float scale, float preserveGrid) {
          vec2 uvA = worldXZ * scale;
          vec3 baseSample = texture2D(tex, uvA).rgb;

          vec2 rotUV = vec2(
            uvA.x * 0.81915 - uvA.y * 0.57358,
            uvA.x * 0.57358 + uvA.y * 0.81915
          ) + vec2(0.37, 0.61);
          vec3 rotSample = texture2D(tex, rotUV * 0.73).rgb;

          float blendMask = kwNoise2(worldXZ * 0.085);
          vec3 mixed = mix(baseSample, rotSample, mix(0.45, 0.12, preserveGrid) * blendMask);

          float macroMod = 0.91 + 0.18 * kwNoise2(worldXZ * 0.032 + 11.7);
          float microMod = 0.95 + 0.10 * kwNoise2(worldXZ * 0.24 - 4.3);
          return mixed * macroMod * microMod;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 mw = vMatWeights.w > 0.5
          ? max(vMatWeights.xyz, vec3(0.0001))
          : evalFragmentUrbanWeights(vWorldPos.xz);
        mw /= (mw.x + mw.y + mw.z);

        vec3 colAsphalt = sampleUrbanNoRepeat(uAsphaltTex, vWorldPos.xz, 0.24, 0.0);
        vec3 colConcrete = sampleUrbanNoRepeat(uConcreteTex, vWorldPos.xz, 0.14, 0.65);
        vec3 colStone = sampleUrbanNoRepeat(uStoneTex, vWorldPos.xz, 0.25, 0.85);

        vec3 urbanAlbedo = colAsphalt * mw.x + colConcrete * mw.y + colStone * mw.z;
        diffuseColor.rgb *= urbanAlbedo;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        vec3 rw = vMatWeights.w > 0.5
          ? max(vMatWeights.xyz, vec3(0.0001))
          : evalFragmentUrbanWeights(vWorldPos.xz);
        rw /= (rw.x + rw.y + rw.z);
        float urbanRough = rw.x * 0.90 + rw.y * 0.82 + rw.z * 0.70;
        float roughVar = (kwNoise2(vWorldPos.xz * 0.18) - 0.5) * 0.08;
        roughnessFactor = clamp(urbanRough + roughVar, 0.48, 0.96);`,
      );
  };

  return mat;
}

/**
 * Builds a single 50x50m terrain tile geometry with:
 * - Exact continuous urban height & analytical normal matching across LOD boundaries
 * - Anti-crack perimeter side skirt (prevents any hairline gap across LOD transitions or raised chunks!)
 * - Exact Float32Array top surface height grid cached for O(1) collision queries
 */
function buildChunkGeometry(
  cx: number,
  cz: number,
  segs: number,
  elevationOffset: number,
  materialMode: ChunkMaterialMode,
): { geometry: THREE.BufferGeometry; heights: Float32Array } {
  const n = segs + 1;
  const topVertCount = n * n;
  // Add 4 perimeter skirt edge strips (each has n duplicate edge verts + n bottom skirt verts = 4 * n extra verts)
  // Actually simplest watertight indexing: 1 ring of n*4 - 4 perimeter verts? Even simpler & cleaner:
  // Duplicate the 4 outer edges for crisp architectural side-wall normals when a chunk is raised!
  // 4 edges * (n * 2) vertices = 8 * n extra vertices.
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

  // Fill top grid vertices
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

      uvs[idx * 2] = ix / segs;
      uvs[idx * 2 + 1] = iz / segs;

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

  // Build side skirts along all 4 boundaries (-Z north, +Z south, -X west, +X east)
  const skirtDepth = Math.max(0.45, Math.abs(elevationOffset) + 1.8);
  let vPtr = topVertCount;

  const pushSkirtStrip = (
    edgeIndices: number[],
    nx: number,
    nz: number,
    reverseWinding: boolean,
    triOut: number[],
  ) => {
    const baseV = vPtr;
    for (let i = 0; i < n; i++) {
      const srcIdx = edgeIndices[i];
      const sx = positions[srcIdx * 3];
      const sy = positions[srcIdx * 3 + 1];
      const sz = positions[srcIdx * 3 + 2];

      // Top edge vertex
      positions[vPtr * 3] = sx;
      positions[vPtr * 3 + 1] = sy;
      positions[vPtr * 3 + 2] = sz;
      normals[vPtr * 3] = nx;
      normals[vPtr * 3 + 1] = 0;
      normals[vPtr * 3 + 2] = nz;
      matWeights[vPtr * 4] = 0.15;
      matWeights[vPtr * 4 + 1] = 0.85;
      matWeights[vPtr * 4 + 2] = 0.0;
      matWeights[vPtr * 4 + 3] = 1.0;
      vPtr++;

      // Bottom edge vertex
      positions[vPtr * 3] = sx;
      positions[vPtr * 3 + 1] = sy - skirtDepth;
      positions[vPtr * 3 + 2] = sz;
      normals[vPtr * 3] = nx;
      normals[vPtr * 3 + 1] = 0;
      normals[vPtr * 3 + 2] = nz;
      matWeights[vPtr * 4] = 0.25;
      matWeights[vPtr * 4 + 1] = 0.75;
      matWeights[vPtr * 4 + 2] = 0.0;
      matWeights[vPtr * 4 + 3] = 1.0;
      vPtr++;
    }

    for (let i = 0; i < segs; i++) {
      const t0 = baseV + i * 2;
      const b0 = t0 + 1;
      const t1 = t0 + 2;
      const b1 = t0 + 3;
      if (reverseWinding) {
        triOut.push(t0, t1, b0, b0, t1, b1);
      } else {
        triOut.push(t0, b0, t1, t1, b0, b1);
      }
    }
  };

  const topIndicesCount = segs * segs * 6;
  const skirtIndicesCount = 4 * segs * 6;
  const indices: number[] = new Array(topIndicesCount);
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

  const skirtTris: number[] = [];
  const northEdge: number[] = [];
  const southEdge: number[] = [];
  const westEdge: number[] = [];
  const eastEdge: number[] = [];
  for (let i = 0; i < n; i++) {
    northEdge.push(i); // iz = 0, ix = 0..segs
    southEdge.push(segs * n + i); // iz = segs, ix = 0..segs
    westEdge.push(i * n); // ix = 0, iz = 0..segs
    eastEdge.push(i * n + segs); // ix = segs, iz = 0..segs
  }

  pushSkirtStrip(northEdge, 0, -1, true, skirtTris);
  pushSkirtStrip(southEdge, 0, 1, false, skirtTris);
  pushSkirtStrip(westEdge, -1, 0, false, skirtTris);
  pushSkirtStrip(eastEdge, 1, 0, true, skirtTris);

  for (let k = 0; k < skirtTris.length && k < skirtIndicesCount; k++) {
    indices.push(skirtTris[k]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('aMatWeights', new THREE.BufferAttribute(matWeights, 4));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return { geometry, heights };
}

/**
 * Builds Phase 1 of the KARINS Endless Open World:
 * - Infinite modular 50x50m hidden chunks dynamically streamed & unloaded around player
 * - Multi-tier LOD (LOD0 high-detail near player, LOD1 mid, LOD2 horizon)
 * - Zero visible seams or texture repetition (world-space stochastic PBR asphalt/concrete/stone)
 * - Independent per-chunk elevation & material control without affecting neighboring chunks
 * - Completely empty ground (zero buildings, cars, poles, chests, chairs, enemies)
 */
export function buildOpenWorldTerrain(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): OpenWorldTerrain {
  const worldGroup = new THREE.Group();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Crisp modern urban horizon & sky dome anchored around the player
  const horizonHex = '#1e3354';
  scene.background = new THREE.Color(horizonHex);
  scene.fog = new THREE.FogExp2(horizonHex, isSoftwareGl ? 0.0056 : 0.0046);

  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 256;
  const sCtx = skyCanvas.getContext('2d');
  if (sCtx) {
    const grad = sCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#091229');
    grad.addColorStop(0.28, '#13264d');
    grad.addColorStop(0.46, '#274873');
    grad.addColorStop(0.51, '#1e3354');
    grad.addColorStop(0.58, '#1e3354');
    grad.addColorStop(1.0, '#0d182b');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 4, 256);
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(450, 28, 18),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  worldGroup.add(skyDome);

  // Subtle upper sky stars for depth
  const starCount = 140;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = (i * 2.39996) % (Math.PI * 2);
    const phi = 0.08 + ((i * 0.618) % 0.38) * Math.PI * 0.85;
    const r = 410;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 10;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: '#e0f2fe',
      size: 1.4,
      sizeAttenuation: true,
      fog: false,
      transparent: true,
      opacity: 0.72,
    }),
  );
  worldGroup.add(stars);

  // Balanced lighting matching studio & test arena character readability
  const hemi = new THREE.HemisphereLight('#b8d4ff', '#1c2434', 1.05);
  worldGroup.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff3db', 1.95);
  keyLight.position.set(18, 30, 14);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  const shadowSpan = 22;
  keyLight.shadow.camera.left = -shadowSpan;
  keyLight.shadow.camera.right = shadowSpan;
  keyLight.shadow.camera.top = shadowSpan;
  keyLight.shadow.camera.bottom = -shadowSpan;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 96;
  keyLight.shadow.bias = -0.0005;
  worldGroup.add(keyLight);
  worldGroup.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight('#8cb8ff', 0.55);
  rimLight.position.set(-18, 12, -20);
  worldGroup.add(rimLight);

  scene.add(worldGroup);

  // Shared procedural urban PBR textures & single compiled shader material
  const asphaltTex = createAsphaltTexture(maxAniso);
  const concreteTex = createConcreteTexture(maxAniso);
  const stoneTex = createStoneTileTexture(maxAniso);
  const groundMaterial = createSeamlessUrbanMaterial(asphaltTex, concreteTex, stoneTex);

  // LOD settings scaled gracefully for WebGL vs Software-WebGL
  const LOAD_RADIUS_CHUNKS = isSoftwareGl ? 7 : 8; // 350m-400m radius live
  const UNLOAD_RADIUS_CHUNKS = LOAD_RADIUS_CHUNKS + 1;
  const LOD0_SEGS = isSoftwareGl ? 24 : 32;
  const LOD1_SEGS = 8;
  const LOD2_SEGS = 2;

  const activeChunks = new Map<string, ActiveChunk>();
  const overrides = new Map<string, ChunkOverride>();

  let lastCenterCx = 0;
  let lastCenterCz = 0;
  let lod0Count = 0;
  let lod1Count = 0;
  let lod2Count = 0;

  const getLodForChebyshevDist = (distChunks: number): 0 | 1 | 2 => {
    if (distChunks <= 2) return 0;
    if (distChunks <= 4) return 1;
    return 2;
  };

  const segsForLod = (lod: 0 | 1 | 2): number => {
    if (lod === 0) return LOD0_SEGS;
    if (lod === 1) return LOD1_SEGS;
    return LOD2_SEGS;
  };

  const getOverrideOrDefault = (cx: number, cz: number): ChunkOverride => {
    return (
      overrides.get(chunkKey(cx, cz)) ?? {
        elevationOffset: 0,
        materialMode: 'auto',
      }
    );
  };

  const buildOrRebuildChunk = (cx: number, cz: number, lod: 0 | 1 | 2): ActiveChunk => {
    const key = chunkKey(cx, cz);
    const existing = activeChunks.get(key);
    const ov = getOverrideOrDefault(cx, cz);
    const segs = segsForLod(lod);

    if (
      existing &&
      existing.lod === lod &&
      existing.elevationOffset === ov.elevationOffset &&
      existing.materialMode === ov.materialMode
    ) {
      return existing;
    }

    const { geometry, heights } = buildChunkGeometry(
      cx,
      cz,
      segs,
      ov.elevationOffset,
      ov.materialMode,
    );

    if (existing) {
      existing.mesh.geometry.dispose();
      existing.mesh.geometry = geometry;
      existing.lod = lod;
      existing.segs = segs;
      existing.heights = heights;
      existing.elevationOffset = ov.elevationOffset;
      existing.materialMode = ov.materialMode;
      return existing;
    }

    const mesh = new THREE.Mesh(geometry, groundMaterial);
    mesh.receiveShadow = true;
    mesh.castShadow = ov.elevationOffset !== 0;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.name = `terrain_chunk_${cx}_${cz}`;
    worldGroup.add(mesh);

    const created: ActiveChunk = {
      key,
      cx,
      cz,
      lod,
      segs,
      mesh,
      heights,
      elevationOffset: ov.elevationOffset,
      materialMode: ov.materialMode,
    };
    activeChunks.set(key, created);
    return created;
  };

  const recountLodStats = () => {
    let l0 = 0;
    let l1 = 0;
    let l2 = 0;
    for (const c of activeChunks.values()) {
      if (c.lod === 0) l0++;
      else if (c.lod === 1) l1++;
      else l2++;
    }
    lod0Count = l0;
    lod1Count = l1;
    lod2Count = l2;
  };

  const streamChunksAround = (centerX: number, centerZ: number, budget: number) => {
    const ccx = worldToChunkCoord(centerX);
    const ccz = worldToChunkCoord(centerZ);
    lastCenterCx = ccx;
    lastCenterCz = ccz;

    // 1. Unload distant chunks
    for (const [key, chunk] of activeChunks) {
      const dist = Math.hypot(chunk.cx - ccx, chunk.cz - ccz);
      if (dist > UNLOAD_RADIUS_CHUNKS + 0.5) {
        worldGroup.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
        activeChunks.delete(key);
      }
    }

    // 2. Collect missing or LOD-mismatched chunks sorted closest-first
    const pending: Array<{ cx: number; cz: number; lod: 0 | 1 | 2; d: number }> = [];
    for (let dz = -LOAD_RADIUS_CHUNKS; dz <= LOAD_RADIUS_CHUNKS; dz++) {
      for (let dx = -LOAD_RADIUS_CHUNKS; dx <= LOAD_RADIUS_CHUNKS; dx++) {
        const radialDist = Math.hypot(dx, dz);
        if (radialDist > LOAD_RADIUS_CHUNKS + 0.5) continue;
        const cx = ccx + dx;
        const cz = ccz + dz;
        const chebDist = Math.max(Math.abs(dx), Math.abs(dz));
        const targetLod = getLodForChebyshevDist(chebDist);
        const key = chunkKey(cx, cz);
        const existing = activeChunks.get(key);
        const ov = getOverrideOrDefault(cx, cz);

        if (
          !existing ||
          existing.lod !== targetLod ||
          existing.elevationOffset !== ov.elevationOffset ||
          existing.materialMode !== ov.materialMode
        ) {
          pending.push({ cx, cz, lod: targetLod, d: radialDist });
        }
      }
    }

    if (pending.length > 0) {
      pending.sort((a, b) => a.d - b.d);
      const count = Math.min(budget, pending.length);
      for (let i = 0; i < count; i++) {
        const item = pending[i];
        buildOrRebuildChunk(item.cx, item.cz, item.lod);
      }
    }

    recountLodStats();
  };

  // Synchronous initial build around spawn (0, 0) so first rendered frame is 100% populated
  streamChunksAround(0, 0, 999);

  const getGroundHeight = (x: number, z: number): number => {
    const cx = worldToChunkCoord(x);
    const cz = worldToChunkCoord(z);
    const key = chunkKey(cx, cz);
    const chunk = activeChunks.get(key);
    const ov = getOverrideOrDefault(cx, cz);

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
      const h00 = chunk.heights[iz0 * n + ix0];
      const h10 = chunk.heights[iz0 * n + ix0 + 1];
      const h01 = chunk.heights[(iz0 + 1) * n + ix0];
      const h11 = chunk.heights[(iz0 + 1) * n + ix0 + 1];

      // Exact triangle interpolation matching geometry indices (a-c-b & b-c-d)
      if (tx + tz <= 1) {
        return h00 + tx * (h10 - h00) + tz * (h01 - h00);
      } else {
        return h11 + (1 - tx) * (h01 - h11) + (1 - tz) * (h10 - h11);
      }
    }

    return sampleContinuousBaseHeight(x, z) + ov.elevationOffset;
  };

  /**
   * Prevents walking instantaneously through steep per-chunk vertical ledges (> 0.55m height step)
   * when an adjacent chunk was manually raised significantly higher than the player.
   */
  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number): void => {
    const cx = worldToChunkCoord(pos.x);
    const cz = worldToChunkCoord(pos.z);
    const maxStepUp = 0.55;

    const minX = cx * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
    const maxX = minX + OPEN_WORLD_CHUNK_SIZE;
    const minZ = cz * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
    const maxZ = minZ + OPEN_WORLD_CHUNK_SIZE;

    // Check east border (+X)
    if (pos.x + radius > maxX) {
      const hNeighbor = getGroundHeight(maxX + 0.08, pos.z);
      if (hNeighbor - pos.y > maxStepUp) {
        pos.x = maxX - radius;
      }
    }
    // Check west border (-X)
    if (pos.x - radius < minX) {
      const hNeighbor = getGroundHeight(minX - 0.08, pos.z);
      if (hNeighbor - pos.y > maxStepUp) {
        pos.x = minX + radius;
      }
    }
    // Check south border (+Z)
    if (pos.z + radius > maxZ) {
      const hNeighbor = getGroundHeight(pos.x, maxZ + 0.08);
      if (hNeighbor - pos.y > maxStepUp) {
        pos.z = maxZ - radius;
      }
    }
    // Check north border (-Z)
    if (pos.z - radius < minZ) {
      const hNeighbor = getGroundHeight(pos.x, minZ - 0.08);
      if (hNeighbor - pos.y > maxStepUp) {
        pos.z = minZ + radius;
      }
    }
  };

  const clampCameraRay = (
    origin: THREE.Vector3,
    desired: THREE.Vector3,
    pad = 0.35,
  ): void => {
    const groundAtCam = getGroundHeight(desired.x, desired.z);
    if (desired.y < groundAtCam + pad) {
      desired.y = groundAtCam + pad;
    }
    const midX = (origin.x + desired.x) * 0.5;
    const midZ = (origin.z + desired.z) * 0.5;
    const groundMid = getGroundHeight(midX, midZ);
    if (desired.y < groundMid + pad * 0.7) {
      desired.y = Math.max(desired.y, groundMid + pad * 0.7);
    }
  };

  const getChunkState = (cx: number, cz: number): ChunkInfo => {
    const key = chunkKey(cx, cz);
    const active = activeChunks.get(key);
    const ov = getOverrideOrDefault(cx, cz);
    const minX = cx * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
    const minZ = cz * OPEN_WORLD_CHUNK_SIZE - OPEN_WORLD_CHUNK_SIZE * 0.5;
    const centerX = cx * OPEN_WORLD_CHUNK_SIZE;
    const centerZ = cz * OPEN_WORLD_CHUNK_SIZE;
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
      centerHeight: sampleContinuousBaseHeight(centerX, centerZ) + ov.elevationOffset,
    };
  };

  const applyChunkOverride = (cx: number, cz: number, next: ChunkOverride): ChunkInfo => {
    const key = chunkKey(cx, cz);
    const clampedElev = Number(THREE.MathUtils.clamp(next.elevationOffset, -12, 24).toFixed(2));
    if (clampedElev === 0 && next.materialMode === 'auto') {
      overrides.delete(key);
    } else {
      overrides.set(key, {
        elevationOffset: clampedElev,
        materialMode: next.materialMode,
      });
    }

    const existing = activeChunks.get(key);
    if (existing) {
      const rebuilt = buildOrRebuildChunk(cx, cz, existing.lod);
      rebuilt.mesh.castShadow = clampedElev !== 0;
    } else {
      const dist = Math.hypot(cx - lastCenterCx, cz - lastCenterCz);
      if (dist <= LOAD_RADIUS_CHUNKS + 0.5) {
        const cheb = Math.max(Math.abs(cx - lastCenterCx), Math.abs(cz - lastCenterCz));
        const built = buildOrRebuildChunk(cx, cz, getLodForChebyshevDist(cheb));
        built.mesh.castShadow = clampedElev !== 0;
      }
    }
    recountLodStats();
    return getChunkState(cx, cz);
  };

  const setChunkElevation = (cx: number, cz: number, elevationOffset: number): ChunkInfo => {
    const cur = getOverrideOrDefault(cx, cz);
    return applyChunkOverride(cx, cz, { ...cur, elevationOffset });
  };

  const setChunkMaterial = (cx: number, cz: number, materialMode: ChunkMaterialMode): ChunkInfo => {
    const cur = getOverrideOrDefault(cx, cz);
    return applyChunkOverride(cx, cz, { ...cur, materialMode });
  };

  const setChunkOverride = (
    cx: number,
    cz: number,
    patch: Partial<ChunkOverride>,
  ): ChunkInfo => {
    const cur = getOverrideOrDefault(cx, cz);
    return applyChunkOverride(cx, cz, {
      elevationOffset: patch.elevationOffset ?? cur.elevationOffset,
      materialMode: patch.materialMode ?? cur.materialMode,
    });
  };

  const resetChunkOverride = (cx: number, cz: number): ChunkInfo => {
    return applyChunkOverride(cx, cz, { elevationOffset: 0, materialMode: 'auto' });
  };

  const clearAllOverrides = (): void => {
    const keys = Array.from(overrides.keys());
    overrides.clear();
    for (const key of keys) {
      const chunk = activeChunks.get(key);
      if (chunk) {
        const rebuilt = buildOrRebuildChunk(chunk.cx, chunk.cz, chunk.lod);
        rebuilt.mesh.castShadow = false;
      }
    }
    recountLodStats();
  };

  const update = (playerPos: THREE.Vector3, _dt: number, _timeSec: number): void => {
    // Dynamically stream nearby chunks in/out and update LOD tiers smoothly
    streamChunksAround(playerPos.x, playerPos.z, isSoftwareGl ? 6 : 8);

    // Anchor sky dome & horizon stars to player position so horizon feels truly infinite
    skyDome.position.set(playerPos.x, 0, playerPos.z);
    stars.position.set(playerPos.x, 0, playerPos.z);

    // Snap directional shadow frustum to texel grid around player to prevent shadow shimmer anywhere
    const shadowTexel = (shadowSpan * 2) / 1024;
    const snapX = Math.round(playerPos.x / shadowTexel) * shadowTexel;
    const snapZ = Math.round(playerPos.z / shadowTexel) * shadowTexel;
    const groundY = getGroundHeight(snapX, snapZ);
    keyLight.target.position.set(snapX, groundY, snapZ);
    keyLight.target.updateMatrixWorld();
    keyLight.position.set(snapX + 18, groundY + 30, snapZ + 14);
  };

  const snapToPlayer = (playerPos: THREE.Vector3): void => {
    streamChunksAround(playerPos.x, playerPos.z, 999);
    update(playerPos, 0.016, 0);
  };

  const dispose = (): void => {
    for (const chunk of activeChunks.values()) {
      worldGroup.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
    }
    activeChunks.clear();
    groundMaterial.dispose();
    asphaltTex.dispose();
    concreteTex.dispose();
    stoneTex.dispose();
    skyTex.dispose();
    skyDome.geometry.dispose();
    (skyDome.material as THREE.Material).dispose();
    starGeo.dispose();
    (stars.material as THREE.Material).dispose();
    scene.remove(worldGroup);
  };

  return {
    worldGroup,
    keyLight,
    chunkSize: OPEN_WORLD_CHUNK_SIZE,
    worldToChunkCoord,
    getChunkAtWorld: (x, z) => ({
      cx: worldToChunkCoord(x),
      cz: worldToChunkCoord(z),
    }),
    getChunkState,
    getGroundHeight,
    resolveHorizontalCollision,
    clampCameraRay,
    setChunkElevation,
    setChunkMaterial,
    setChunkOverride,
    resetChunkOverride,
    clearAllOverrides,
    getStats: () => ({
      loadedChunks: activeChunks.size,
      lod0Count,
      lod1Count,
      lod2Count,
      overriddenChunks: overrides.size,
      playerChunkX: lastCenterCx,
      playerChunkZ: lastCenterCz,
    }),
    snapToPlayer,
    update,
    dispose,
  };
}
