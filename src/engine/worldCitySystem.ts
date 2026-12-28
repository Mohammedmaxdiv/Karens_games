import * as THREE from 'three';

/**
 * Infrastructure layer preparing KARINS Open World for dense modern cities
 * (buildings, guilds, towers, street props) WITHOUT spawning any meshes in Phase 1.
 *
 * Includes:
 * - 3 separate modern cities with isolated chunk registries
 * - Modular BuildingChunkManager (loads nearby 3×3 chunk blueprints, unloads distant)
 * - Reusable InstancedPropPool (InstancedMesh batching for repeated props/buildings)
 * - VisibilityCuller (Frustum + distance + simple AABB occluder culling)
 * - BuildingLodController (near/mid/far LOD tiers + adaptive FPS guard)
 */

export const CITY_CHUNK_SIZE = 50;

export type CityId = 'karin_central' | 'iron_harbor' | 'nova_spire';

export type BuildingKind =
  | 'hunter_guild'
  | 'merchant_guild'
  | 'modern_tower'
  | 'commercial_midrise'
  | 'civic_plaza'
  | 'streetlight'
  | 'pillar'
  | 'stone_bollard';

export type BuildingLodTier = 'high' | 'medium' | 'impostor' | 'culled';

export interface CityDefinition {
  id: CityId;
  nameAr: string;
  nameEn: string;
  centerX: number;
  centerZ: number;
  radiusMeters: number;
  chunkBounds: {
    minCx: number;
    maxCx: number;
    minCz: number;
    maxCz: number;
  };
  accentHex: string;
}

export interface BuildingBlueprint {
  id: string;
  cityId: CityId;
  cx: number;
  cz: number;
  kind: BuildingKind;
  worldX: number;
  worldZ: number;
  rotationY: number;
  footprintW: number;
  footprintD: number;
  height: number;
  instancedGroup: 'unique' | 'streetlight' | 'pillar' | 'stone_bollard' | 'modular_tower';
  isOccluder: boolean;
}

export interface CitySystemStats {
  activeCityId: CityId | null;
  activeCityNameAr: string;
  loadedBuildingChunks: number;
  registeredBlueprints: number;
  activeBlueprintsInMemory: number;
  instancedPoolsReady: number;
  lodScale: number;
  spawnedBuildingMeshes: number; // Strictly 0 in Phase 1 (ground only)
}

export const CITY_DEFINITIONS: readonly CityDefinition[] = [
  {
    id: 'karin_central',
    nameAr: 'مدينة كارين المركزية',
    nameEn: 'Karin Central',
    centerX: 0,
    centerZ: 0,
    radiusMeters: 450,
    chunkBounds: { minCx: -9, maxCx: 9, minCz: -9, maxCz: 9 },
    accentHex: '#08eaa0',
  },
  {
    id: 'iron_harbor',
    nameAr: 'ميناء الحديد الحديث',
    nameEn: 'Iron Harbor',
    centerX: 1200,
    centerZ: 0,
    radiusMeters: 450,
    chunkBounds: { minCx: 15, maxCx: 33, minCz: -9, maxCz: 9 },
    accentHex: '#38bdf8',
  },
  {
    id: 'nova_spire',
    nameAr: 'أبراج نوفا',
    nameEn: 'Nova Spire',
    centerX: -1200,
    centerZ: 0,
    radiusMeters: 450,
    chunkBounds: { minCx: -33, maxCx: -15, minCz: -9, maxCz: 9 },
    accentHex: '#f5d77f',
  },
];

function cKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

function worldToCityChunk(val: number): number {
  return Math.floor((val + CITY_CHUNK_SIZE * 0.5) / CITY_CHUNK_SIZE);
}

/**
 * Resolves which of the 3 modern cities contains (x, z), or null if between cities.
 */
export function getCityAtWorld(x: number, z: number): CityDefinition | null {
  for (let i = 0; i < CITY_DEFINITIONS.length; i++) {
    const city = CITY_DEFINITIONS[i];
    const dx = x - city.centerX;
    const dz = z - city.centerZ;
    if (dx * dx + dz * dz <= city.radiusMeters * city.radiusMeters) {
      return city;
    }
  }
  return null;
}

/**
 * Deterministic building blueprint generator per city chunk.
 * Data-only (zero geometry/textures created now). Reserving flat city block plots,
 * Hunter Guild, Merchant Guild, and repeating instanced props for Phase 2.
 */
function generateBlueprintsForCityChunk(
  city: CityDefinition,
  cx: number,
  cz: number,
): BuildingBlueprint[] {
  const localCx = cx - worldToCityChunk(city.centerX);
  const localCz = cz - worldToCityChunk(city.centerZ);
  const baseX = cx * CITY_CHUNK_SIZE;
  const baseZ = cz * CITY_CHUNK_SIZE;
  const out: BuildingBlueprint[] = [];

  // Central spawn/arrival plaza chunk keeps center open for navigation
  if (localCx === 0 && localCz === 0) {
    out.push({
      id: `${city.id}_plaza_0_0`,
      cityId: city.id,
      cx,
      cz,
      kind: 'civic_plaza',
      worldX: baseX,
      worldZ: baseZ,
      rotationY: 0,
      footprintW: 26,
      footprintD: 26,
      height: 0.2,
      instancedGroup: 'unique',
      isOccluder: false,
    });
    return out;
  }

  // Reserve signature guild plots adjacent to each city center
  if (localCx === 1 && localCz === 1) {
    out.push({
      id: `${city.id}_hunter_guild`,
      cityId: city.id,
      cx,
      cz,
      kind: 'hunter_guild',
      worldX: baseX,
      worldZ: baseZ,
      rotationY: Math.PI,
      footprintW: 28,
      footprintD: 26,
      height: 22,
      instancedGroup: 'unique',
      isOccluder: true,
    });
  } else if (localCx === -1 && localCz === 1) {
    out.push({
      id: `${city.id}_merchant_guild`,
      cityId: city.id,
      cx,
      cz,
      kind: 'merchant_guild',
      worldX: baseX,
      worldZ: baseZ,
      rotationY: Math.PI * 0.5,
      footprintW: 26,
      footprintD: 24,
      height: 18,
      instancedGroup: 'unique',
      isOccluder: true,
    });
  } else if (Math.abs(localCx) % 2 === 1 && Math.abs(localCz) % 2 === 1) {
    // Future modular urban tower/midrise pads centered on stone-tile block interiors
    const isCore = Math.hypot(localCx, localCz) <= 4;
    out.push({
      id: `${city.id}_bldg_${cx}_${cz}`,
      cityId: city.id,
      cx,
      cz,
      kind: isCore ? 'modern_tower' : 'commercial_midrise',
      worldX: baseX,
      worldZ: baseZ,
      rotationY: ((Math.abs(cx * 7 + cz * 13) % 4) * Math.PI) / 2,
      footprintW: 24,
      footprintD: 24,
      height: isCore ? 26 + (Math.abs(cx * 3 + cz * 5) % 4) * 8 : 12 + (Math.abs(cx + cz) % 3) * 4,
      instancedGroup: 'modular_tower',
      isOccluder: true,
    });
  }

  // Reserve instanced streetlamp coordinates along avenue curbs
  if (localCx % 2 === 0 || localCz % 2 === 0) {
    out.push({
      id: `${city.id}_lamp_${cx}_${cz}_a`,
      cityId: city.id,
      cx,
      cz,
      kind: 'streetlight',
      worldX: baseX - 10.5,
      worldZ: baseZ - 10.5,
      rotationY: 0,
      footprintW: 0.6,
      footprintD: 0.6,
      height: 6.2,
      instancedGroup: 'streetlight',
      isOccluder: false,
    });
    out.push({
      id: `${city.id}_lamp_${cx}_${cz}_b`,
      cityId: city.id,
      cx,
      cz,
      kind: 'streetlight',
      worldX: baseX + 10.5,
      worldZ: baseZ + 10.5,
      rotationY: Math.PI,
      footprintW: 0.6,
      footprintD: 0.6,
      height: 6.2,
      instancedGroup: 'streetlight',
      isOccluder: false,
    });
  }

  return out;
}

/**
 * Reusable InstancedMesh Pool ready for Phase 2 (repeated towers, pillars, stones, streetlights).
 * Keeps draw calls strictly at 1 per geometry/material prototype.
 */
export class InstancedPropPool {
  readonly id: string;
  readonly maxInstances: number;
  private mesh: THREE.InstancedMesh | null = null;
  private activeCount = 0;
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3(1, 1, 1);
  private readonly yAxis = new THREE.Vector3(0, 1, 0);

  constructor(id: string, maxInstances: number) {
    this.id = id;
    this.maxInstances = maxInstances;
  }

  attachPrototype(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    options?: { castShadow?: boolean; receiveShadow?: boolean },
  ): THREE.InstancedMesh {
    if (this.mesh) {
      this.dispose();
    }
    const inst = new THREE.InstancedMesh(geometry, material, this.maxInstances);
    inst.count = 0;
    inst.castShadow = options?.castShadow ?? false;
    inst.receiveShadow = options?.receiveShadow ?? true;
    inst.frustumCulled = true;
    inst.name = `instanced_pool_${this.id}`;
    parent.add(inst);
    this.mesh = inst;
    return inst;
  }

  setTransforms(
    items: ReadonlyArray<{ x: number; y: number; z: number; rotY?: number; scale?: number }>,
  ): void {
    if (!this.mesh) return;
    const count = Math.min(items.length, this.maxInstances);
    for (let i = 0; i < count; i++) {
      const it = items[i];
      this.tmpPos.set(it.x, it.y, it.z);
      this.tmpQuat.setFromAxisAngle(this.yAxis, it.rotY ?? 0);
      const s = it.scale ?? 1;
      this.tmpScale.set(s, s, s);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.mesh.setMatrixAt(i, this.tmpMatrix);
    }
    this.mesh.count = count;
    this.activeCount = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }

  getCount(): number {
    return this.activeCount;
  }

  isAttached(): boolean {
    return this.mesh !== null;
  }

  dispose(): void {
    if (this.mesh) {
      this.mesh.parent?.remove(this.mesh);
      this.mesh.geometry.dispose();
      if (Array.isArray(this.mesh.material)) {
        this.mesh.material.forEach((m) => m.dispose());
      } else {
        this.mesh.material.dispose();
      }
      this.mesh = null;
      this.activeCount = 0;
    }
  }
}

/**
 * Combined Frustum + Distance + Simple Occluder Visibility Culler.
 * Ready to skip hidden/distant buildings before any GPU submission in Phase 2.
 */
export class VisibilityCuller {
  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly tmpSphere = new THREE.Sphere();
  private readonly occluders: THREE.Box3[] = [];

  updateCamera(camera: THREE.PerspectiveCamera): void {
    this.projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);
  }

  setOccluders(boxes: ReadonlyArray<THREE.Box3>): void {
    this.occluders.length = 0;
    for (let i = 0; i < boxes.length; i++) {
      this.occluders.push(boxes[i]);
    }
  }

  isVisible(
    centerX: number,
    centerY: number,
    centerZ: number,
    radius: number,
    cameraPos: THREE.Vector3,
    maxDist: number,
  ): boolean {
    const dx = centerX - cameraPos.x;
    const dy = centerY - cameraPos.y;
    const dz = centerZ - cameraPos.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    const limit = maxDist + radius;
    if (distSq > limit * limit) return false;

    this.tmpSphere.center.set(centerX, centerY, centerZ);
    this.tmpSphere.radius = radius;
    if (!this.frustum.intersectsSphere(this.tmpSphere)) return false;

    // Conservative angular occlusion check against large closer occluders
    if (this.occluders.length > 0 && distSq > 900) {
      const targetDist = Math.sqrt(distSq);
      for (let i = 0; i < this.occluders.length; i++) {
        const occ = this.occluders[i];
        const ox = (occ.min.x + occ.max.x) * 0.5 - cameraPos.x;
        const oz = (occ.min.z + occ.max.z) * 0.5 - cameraPos.z;
        const occDist = Math.hypot(ox, oz);
        if (occDist < 6 || occDist >= targetDist - radius) continue;
        // Dot product check: roughly aligned behind occluder from camera view
        const dirDot = (ox * dx + oz * dz) / (occDist * targetDist);
        const occHalfSpan = Math.max(occ.max.x - occ.min.x, occ.max.z - occ.min.z) * 0.42;
        const occTopY = occ.max.y;
        if (dirDot > 0.96 && centerY + radius < occTopY && occHalfSpan > radius * 0.85) {
          return false;
        }
      }
    }

    return true;
  }
}

/**
 * Distance-driven LOD tier selector with adaptive frame-budget scaling to preserve 60 FPS.
 */
export class BuildingLodController {
  private lodScale = 1.0;
  private emaFrameMs = 16.0;

  reportFrameMs(frameMs: number): void {
    this.emaFrameMs = this.emaFrameMs * 0.9 + frameMs * 0.1;
    if (this.emaFrameMs > 22) {
      this.lodScale = Math.max(0.55, this.lodScale - 0.04);
    } else if (this.emaFrameMs < 14.5) {
      this.lodScale = Math.min(1.0, this.lodScale + 0.015);
    }
  }

  getScale(): number {
    return Number(this.lodScale.toFixed(2));
  }

  selectTier(distanceMeters: number): BuildingLodTier {
    const s = this.lodScale;
    if (distanceMeters <= 75 * s) return 'high';
    if (distanceMeters <= 165 * s) return 'medium';
    if (distanceMeters <= 320 * s) return 'impostor';
    return 'culled';
  }
}

/**
 * Per-city modular Building Chunk Streaming Manager.
 * Loads blueprint manifests ONLY for the active city's nearby 3×3 chunks in the background;
 * keeps zero building meshes spawned during Phase 1 (ground-only phase).
 */
export class WorldCitySystem {
  readonly cities: readonly CityDefinition[] = CITY_DEFINITIONS;
  readonly visibilityCuller = new VisibilityCuller();
  readonly lodController = new BuildingLodController();
  readonly instancedPools: Record<string, InstancedPropPool>;

  private readonly loadedChunks = new Map<string, BuildingBlueprint[]>();
  private readonly cityChunkCounts = new Map<CityId, number>();
  private activeCity: CityDefinition | null = null;
  private lastCenterCx = Number.NaN;
  private lastCenterCz = Number.NaN;
  private idleHandle: number | null = null;
  private pendingKeys: Array<{ city: CityDefinition; cx: number; cz: number }> = [];
  private disposed = false;

  constructor() {
    this.instancedPools = {
      modular_tower: new InstancedPropPool('modular_tower', 64),
      streetlight: new InstancedPropPool('streetlight', 128),
      pillar: new InstancedPropPool('pillar', 128),
      stone_bollard: new InstancedPropPool('stone_bollard', 256),
    };
    for (const c of this.cities) {
      this.cityChunkCounts.set(c.id, 0);
    }
  }

  private scheduleIdleFlush(): void {
    if (this.disposed || this.idleHandle !== null || this.pendingKeys.length === 0) return;
    const runBatch = () => {
      this.idleHandle = null;
      if (this.disposed) return;
      const batch = Math.min(2, this.pendingKeys.length);
      for (let i = 0; i < batch; i++) {
        const item = this.pendingKeys.shift();
        if (!item) break;
        const fullKey = `${item.city.id}:${cKey(item.cx, item.cz)}`;
        if (this.loadedChunks.has(fullKey)) continue;
        const bps = generateBlueprintsForCityChunk(item.city, item.cx, item.cz);
        this.loadedChunks.set(fullKey, bps);
        this.cityChunkCounts.set(
          item.city.id,
          (this.cityChunkCounts.get(item.city.id) ?? 0) + 1,
        );
      }
      if (this.pendingKeys.length > 0) {
        this.scheduleIdleFlush();
      }
    };

    const w =
      typeof window !== 'undefined'
        ? (window as unknown as {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          })
        : null;
    if (w?.requestIdleCallback) {
      this.idleHandle = w.requestIdleCallback(runBatch, { timeout: 120 });
    } else if (typeof window !== 'undefined') {
      this.idleHandle = globalThis.setTimeout(runBatch, 16) as unknown as number;
    } else {
      runBatch();
    }
  }

  /**
   * Synchronizes the active city & streams its nearby 3×3 blueprint chunks ONLY when
   * crossing a chunk border or switching cities (O(1) no-op otherwise).
   */
  updateForPlayer(x: number, z: number, radiusChunks = 1): void {
    const cx = worldToCityChunk(x);
    const cz = worldToCityChunk(z);
    const city = getCityAtWorld(x, z);
    const cityChanged = (city?.id ?? null) !== (this.activeCity?.id ?? null);

    if (!cityChanged && cx === this.lastCenterCx && cz === this.lastCenterCz) {
      return;
    }

    this.activeCity = city;
    this.lastCenterCx = cx;
    this.lastCenterCz = cz;
    this.pendingKeys.length = 0;

    // 1. Unload any chunk outside active city or outside radiusChunks (3×3 by default)
    for (const [fullKey] of this.loadedChunks) {
      const [cidStr, coordsStr] = fullKey.split(':');
      const [kcxStr, kczStr] = coordsStr.split(',');
      const kcx = Number(kcxStr);
      const kcz = Number(kczStr);
      const keep =
        city !== null &&
        cidStr === city.id &&
        Math.abs(kcx - cx) <= radiusChunks &&
        Math.abs(kcz - cz) <= radiusChunks;
      if (!keep) {
        this.loadedChunks.delete(fullKey);
        const cid = cidStr as CityId;
        this.cityChunkCounts.set(cid, Math.max(0, (this.cityChunkCounts.get(cid) ?? 1) - 1));
      }
    }

    if (!city) return;

    // 2. Queue missing chunks inside the active city's 3×3 ring for background loading
    for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const ncx = cx + dx;
        const ncz = cz + dz;
        if (
          ncx < city.chunkBounds.minCx ||
          ncx > city.chunkBounds.maxCx ||
          ncz < city.chunkBounds.minCz ||
          ncz > city.chunkBounds.maxCz
        ) {
          continue;
        }
        const fullKey = `${city.id}:${cKey(ncx, ncz)}`;
        if (!this.loadedChunks.has(fullKey)) {
          this.pendingKeys.push({ city, cx: ncx, cz: ncz });
        }
      }
    }

    this.scheduleIdleFlush();
  }

  getActiveCity(): CityDefinition | null {
    return this.activeCity;
  }

  getChunkBlueprints(cx: number, cz: number): ReadonlyArray<BuildingBlueprint> {
    if (!this.activeCity) return [];
    return this.loadedChunks.get(`${this.activeCity.id}:${cKey(cx, cz)}`) ?? [];
  }

  getStats(): CitySystemStats {
    let activeBps = 0;
    for (const list of this.loadedChunks.values()) {
      activeBps += list.length;
    }
    return {
      activeCityId: this.activeCity?.id ?? null,
      activeCityNameAr: this.activeCity?.nameAr ?? 'خارج حدود المدن',
      loadedBuildingChunks: this.loadedChunks.size,
      registeredBlueprints: this.cities.length * 19 * 19,
      activeBlueprintsInMemory: activeBps,
      instancedPoolsReady: Object.keys(this.instancedPools).length,
      lodScale: this.lodController.getScale(),
      spawnedBuildingMeshes: 0,
    };
  }

  dispose(): void {
    this.disposed = true;
    if (this.idleHandle !== null && typeof window !== 'undefined') {
      const w = window as unknown as { cancelIdleCallback?: (id: number) => void };
      if (w.cancelIdleCallback) {
        w.cancelIdleCallback(this.idleHandle);
      } else {
        globalThis.clearTimeout(this.idleHandle);
      }
      this.idleHandle = null;
    }
    this.pendingKeys.length = 0;
    this.loadedChunks.clear();
    for (const pool of Object.values(this.instancedPools)) {
      pool.dispose();
    }
  }
}
