import * as THREE from 'three';
import {
  createBuildingMaterialLibrary,
  type BuildingMaterialKey,
  type BuildingMaterialLibrary,
} from './buildingMaterials';
import {
  ALL_BUILDING_TYPE_IDS,
  buildAllModernBuildingPrototypes,
  buildHuntersGuildLandmark,
  type ModernBuildingPrototype,
  type ModernBuildingTypeId,
} from './modernBuildingPrototypes';
import {
  BuildingLodController,
  CITY_DEFINITIONS,
  VisibilityCuller,
  type CityId,
} from './worldCitySystem';
import {
  buildRealCityDistricts,
  type CityGateInfo,
  type RealCityDistrictsStats,
  type WorldDoorEntry,
} from './realCityDistricts';
import {
  createInteractiveDoorsSystem,
  type InteractiveDoorsStats,
} from './interactiveDoorsSystem';

/**
 * Organized InstancedMesh Modern City Building System for KARINS Open World.
 *
 * - 8 modern glass-rich architectural prototypes replicated cleanly via THREE.InstancedMesh
 *   across all 3 cities (1 draw call per material bucket per building type).
 * - Per-instance visual variety (size tier, rotation, wall shade, glass tint, LED accent glow)
 *   baked into per-instance matrices & color buffers with ZERO extra draw calls.
 * - 9th SPECIAL UNIQUE LANDMARK: نقابة الصيادين (Hunters' Guild) placed ONCE near
 *   Iron Harbor (ميناء الحديد الحديث) as direct unique THREE.Mesh objects — NEVER instanced or cloned.
 * - Progressive visibility culling (Frustum + Distance + simple AABB Occluder culling + adaptive LOD)
 *   packs ONLY visible nearby instances into [0..count) so distant cities cost zero GPU time.
 * - Exact O(1) rotated local-space collision for hollow interiors, exterior & interior
 *   stairs, multi-story floor slabs, and rooftop decks.
 * - Strictly additive above the locked ground: NEVER modifies any ground chunk.
 */

export type BuildingSizeTier = 'small' | 'medium' | 'large';

export const HUNTERS_GUILD_WORLD_POS = {
  x: 1250,
  z: 50,
  rotY: Math.PI,
  cityId: 'iron_harbor' as CityId,
};

export interface PlacedBuildingInstance {
  id: string;
  cityId: CityId;
  typeId: ModernBuildingTypeId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  cosY: number;
  sinY: number;
  scale: number;
  sizeTier: BuildingSizeTier;
  boundingRadius: number;
  footprintW: number;
  footprintD: number;
  height: number;
  isUniqueLandmark?: boolean;
  wallTint: THREE.Color;
  glassTint: THREE.Color;
  ledTint: THREE.Color;
}

export interface WorldBuildingsStats {
  totalBuildings: number;
  uniqueTypes: number;
  uniqueLandmarks: number;
  instancedMeshes: number;
  citiesPopulated: number;
  visibleBuildings: number;
  culledBuildings: number;
  lodScale: number;
  huntersGuildLocation: { x: number; z: number };
  byType: Record<ModernBuildingTypeId, number>;
  districts: RealCityDistrictsStats;
  doors: InteractiveDoorsStats;
}

export interface WorldBuildingsSystem {
  group: THREE.Group;
  huntersGuildGroup: THREE.Group;
  huntersGuildPrototype: ModernBuildingPrototype;
  instances: readonly PlacedBuildingInstance[];
  prototypes: Record<ModernBuildingTypeId, ModernBuildingPrototype>;
  gates: readonly CityGateInfo[];
  setDayFactor: (dayFactor: number) => void;
  updateDoors: (playerPos: THREE.Vector3, dt: number) => void;
  updateVisibility: (
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    frameMs?: number,
    force?: boolean,
  ) => void;
  getStats: () => WorldBuildingsStats;
  getDoorStatesNear: (
    x: number,
    z: number,
    radius: number,
  ) => Array<{ id: string; x: number; z: number; y: number; isGate: boolean; openAmount: number }>;
  getNearbyInstances: (x: number, z: number, radius: number) => PlacedBuildingInstance[];
  getWalkableHeight: (
    x: number,
    z: number,
    currentY: number,
    baseGroundY: number,
  ) => number;
  resolveHorizontalCollision: (pos: THREE.Vector3, radius: number) => void;
  clampCameraRay: (origin: THREE.Vector3, desired: THREE.Vector3, pad?: number) => void;
  dispose: () => void;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

// Dense urban sub-block lot centers inside each 100m avenue block (4 buildings per block, ~13-17m alleys)
const BLOCK_OFFSETS = [-229, -171, -129, -71, -29, 29, 71, 129, 171, 229] as const;

// Showcase hero inner ring so ALL 8 distinct buildings frame the central city plaza & nearby streets!
const HERO_RING_MAP = new Map<
  string,
  { typeId: ModernBuildingTypeId; sizeTier: BuildingSizeTier; scale: number; rotY: number }
>([
  ['-29,-29', { typeId: 'atelier_marble_pavilion', sizeTier: 'medium', scale: 0.9, rotY: 0 }],
  ['29,-29', { typeId: 'aurelian_gold_hotel', sizeTier: 'medium', scale: 0.9, rotY: 0 }],
  ['-29,29', { typeId: 'meridian_brick_mall', sizeTier: 'medium', scale: 0.88, rotY: Math.PI }],
  ['29,29', { typeId: 'aurelia_sandstone_academy', sizeTier: 'medium', scale: 0.86, rotY: Math.PI }],
  ['-71,-29', { typeId: 'city_concrete_hospital', sizeTier: 'medium', scale: 0.9, rotY: 0 }],
  ['71,-29', { typeId: 'nexus_basalt_office', sizeTier: 'medium', scale: 0.92, rotY: 0 }],
  ['-29,-71', { typeId: 'nova_glass_tower', sizeTier: 'large', scale: 0.94, rotY: Math.PI * 0.5 }],
  ['29,-71', { typeId: 'iron_oak_workshop', sizeTier: 'medium', scale: 0.9, rotY: -Math.PI * 0.5 }],
]);

// Curated luxury architectural per-instance tints (multiplies base PBR material cleanly)
const WALL_TINTS = ['#ffffff', '#f5f0e6', '#e8eef5', '#f2ede8', '#e6e4df', '#ebe7f0'] as const;
const GLASS_TINTS = ['#ffffff', '#dceeff', '#ffecc9', '#d2f0f7', '#e3e8f8', '#f5e4d3'] as const;
const LED_TINTS = ['#fff4d8', '#b8ebff', '#ffd999', '#d6f7ea', '#ffe2b8'] as const;

function hashCoords(a: number, b: number, seed: number): number {
  let h = (a * 374761393 + b * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function getBucketColorForInstance(
  matKey: BuildingMaterialKey,
  inst: PlacedBuildingInstance,
): THREE.Color {
  if (matKey.startsWith('glass_')) return inst.glassTint;
  if (matKey.startsWith('led_')) return inst.ledTint;
  if (matKey === 'foliage' || matKey === 'helipad_mark') {
    return inst.wallTint;
  }
  return inst.wallTint;
}

/**
 * Generates a dense street-aligned urban layout across all 3 cities:
 * - Buildings sit tightly at ±29 / ±71 inside each 100m block (12-16m side alleys, 24-28m main avenues).
 * - Wide open gathering plazas are reserved specifically at each City Center, 2 Neighborhood
 *   Centers (x=±129, z=±29), and the Iron Harbor Guild Square around (1250, 50).
 */
function buildCityPlacements(
  prototypes: Record<ModernBuildingTypeId, ModernBuildingPrototype>,
  sampleGroundY: (x: number, z: number) => number,
): PlacedBuildingInstance[] {
  const placed: PlacedBuildingInstance[] = [];

  CITY_DEFINITIONS.forEach((city, cityIdx) => {
    for (let zi = 0; zi < BLOCK_OFFSETS.length; zi++) {
      for (let xi = 0; xi < BLOCK_OFFSETS.length; xi++) {
        const lx = BLOCK_OFFSETS[xi];
        const lz = BLOCK_OFFSETS[zi];
        const wx = city.centerX + lx;
        const wz = city.centerZ + lz;

        // Reserve open Harbor Guild Plaza block strictly for the unique Hunters' Guild landmark
        if (
          city.id === 'iron_harbor' &&
          lx >= 20 &&
          lx <= 80 &&
          lz >= 20 &&
          lz <= 80
        ) {
          continue;
        }

        // Reserve 2 open Neighborhood Center squares per city (West & East district plazas)
        if (Math.abs(lx) === 129 && Math.abs(lz) === 29) {
          continue;
        }

        const rDist = Math.hypot(lx, lz);
        if (rDist > 272) continue;

        let typeId: ModernBuildingTypeId;
        let sizeTier: BuildingSizeTier;
        let scale: number;
        let rotY: number;

        const hero = city.id === 'karin_central' ? HERO_RING_MAP.get(`${lx},${lz}`) : undefined;
        if (hero) {
          typeId = hero.typeId;
          sizeTier = hero.sizeTier;
          scale = hero.scale;
          rotY = hero.rotY;
        } else {
          const hType = hashCoords(wx, wz, 17 + cityIdx * 31);
          const idx =
            (Math.floor(hType * ALL_BUILDING_TYPE_IDS.length) + cityIdx + xi * 3 + zi * 5) %
            ALL_BUILDING_TYPE_IDS.length;
          typeId = ALL_BUILDING_TYPE_IDS[idx];

          const hSize = hashCoords(wx, wz, 73 + cityIdx * 19);
          if (hSize < 0.3) {
            sizeTier = 'small';
            scale = 0.76 + (hSize / 0.3) * 0.06;
          } else if (hSize < 0.74) {
            sizeTier = 'medium';
            scale = 0.83 + ((hSize - 0.3) / 0.44) * 0.06;
          } else {
            sizeTier = 'large';
            scale = 0.9 + ((hSize - 0.74) / 0.26) * 0.05;
          }

          // Orient building main entrance toward nearest 100m avenue
          const modX = Math.abs(((lx + 50) % 100 + 100) % 100 - 50);
          const modZ = Math.abs(((lz + 50) % 100 + 100) % 100 - 50);
          if (modZ <= modX) {
            rotY = lz >= 0 ? (modZ < 35 ? Math.PI : 0) : (modZ < 35 ? 0 : Math.PI);
          } else {
            rotY = lx >= 0 ? (modX < 35 ? -Math.PI * 0.5 : Math.PI * 0.5) : (modX < 35 ? Math.PI * 0.5 : -Math.PI * 0.5);
          }
          // Face inner plaza corners toward central plaza avenues cleanly
          if (Math.abs(lx) === 29 && Math.abs(lz) === 29) {
            rotY = lz > 0 ? Math.PI : 0;
          }
        }

        const proto = prototypes[typeId];
        const gy = sampleGroundY(wx, wz);
        const fw = proto.footprintW * scale;
        const fd = proto.footprintD * scale;
        const hWall = Math.floor(hashCoords(wx, wz, 311 + cityIdx) * WALL_TINTS.length);
        const hGlass = Math.floor(hashCoords(wx, wz, 509 + cityIdx) * GLASS_TINTS.length);
        const hLed = Math.floor(hashCoords(wx, wz, 827 + cityIdx) * LED_TINTS.length);

        placed.push({
          id: `${city.id}_${typeId}_${lx}_${lz}`,
          cityId: city.id,
          typeId,
          x: wx,
          y: gy,
          z: wz,
          rotY,
          cosY: Math.cos(rotY),
          sinY: Math.sin(rotY),
          scale,
          sizeTier,
          boundingRadius: Math.hypot(fw * 0.5, fd * 0.5) + 1.5,
          footprintW: fw,
          footprintD: fd,
          height: proto.height * scale,
          wallTint: new THREE.Color(WALL_TINTS[hWall]),
          glassTint: new THREE.Color(GLASS_TINTS[hGlass]),
          ledTint: new THREE.Color(LED_TINTS[hLed]),
        });
      }
    }
  });

  return placed;
}

interface InstancedTypeBatch {
  typeId: ModernBuildingTypeId;
  list: PlacedBuildingInstance[];
  meshes: Array<{
    materialKey: BuildingMaterialKey;
    mesh: THREE.InstancedMesh;
  }>;
}

export function buildWorldBuildingsSystem(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  sampleGroundY: (x: number, z: number) => number,
): WorldBuildingsSystem {
  const group = new THREE.Group();
  group.name = 'karins_modern_buildings_system';

  const matLib: BuildingMaterialLibrary = createBuildingMaterialLibrary(renderer, isSoftwareGl);
  const prototypes = buildAllModernBuildingPrototypes();
  const huntersGuildPrototype = buildHuntersGuildLandmark();

  // 1) Mount 8 instanced building prototypes with per-instance variety tints
  const instances = buildCityPlacements(prototypes, sampleGroundY);
  const byTypeMap = new Map<ModernBuildingTypeId, PlacedBuildingInstance[]>();
  const byTypeCount = {} as Record<ModernBuildingTypeId, number>;
  for (const tid of ALL_BUILDING_TYPE_IDS) {
    byTypeMap.set(tid, []);
    byTypeCount[tid] = 0;
  }
  for (const inst of instances) {
    byTypeMap.get(inst.typeId)!.push(inst);
    byTypeCount[inst.typeId] += 1;
  }

  const instancedBatches: InstancedTypeBatch[] = [];
  const allInstancedMeshes: THREE.InstancedMesh[] = [];

  for (const tid of ALL_BUILDING_TYPE_IDS) {
    const list = byTypeMap.get(tid)!;
    if (list.length === 0) continue;
    const proto = prototypes[tid];
    const batchMeshes: InstancedTypeBatch['meshes'] = [];

    for (const bucket of proto.buckets) {
      const mat = matLib.materials[bucket.materialKey];
      const mesh = new THREE.InstancedMesh(bucket.geometry, mat, list.length);
      mesh.castShadow = !isSoftwareGl && bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      // CPU-culled via VisibilityCuller packing into [0..count), so disable whole-mesh bounding sphere cull
      mesh.frustumCulled = false;
      mesh.name = `bldg_${tid}_${bucket.materialKey}`;

      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        _pos.set(it.x, it.y, it.z);
        _quat.setFromAxisAngle(_yAxis, it.rotY);
        _scale.set(it.scale, it.scale, it.scale);
        _mat4.compose(_pos, _quat, _scale);
        mesh.setMatrixAt(i, _mat4);
        mesh.setColorAt(i, getBucketColorForInstance(bucket.materialKey, it));
      }
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

      group.add(mesh);
      allInstancedMeshes.push(mesh);
      batchMeshes.push({ materialKey: bucket.materialKey, mesh });
    }

    instancedBatches.push({ typeId: tid, list, meshes: batchMeshes });
  }

  // 2) Mount 9th SPECIAL UNIQUE LANDMARK: نقابة الصيادين (NEVER instanced or cloned!)
  const hgGroundY = sampleGroundY(HUNTERS_GUILD_WORLD_POS.x, HUNTERS_GUILD_WORLD_POS.z);
  const huntersGuildGroup = new THREE.Group();
  huntersGuildGroup.name = 'hunters_guild_unique_landmark';
  huntersGuildGroup.position.set(
    HUNTERS_GUILD_WORLD_POS.x,
    hgGroundY,
    HUNTERS_GUILD_WORLD_POS.z,
  );
  huntersGuildGroup.rotation.y = HUNTERS_GUILD_WORLD_POS.rotY;

  for (const bucket of huntersGuildPrototype.buckets) {
    const mat = matLib.materials[bucket.materialKey];
    const uniqueMesh = new THREE.Mesh(bucket.geometry, mat);
    uniqueMesh.castShadow = !isSoftwareGl && bucket.castShadow;
    uniqueMesh.receiveShadow = bucket.receiveShadow;
    uniqueMesh.name = `hunters_guild_${bucket.materialKey}`;
    huntersGuildGroup.add(uniqueMesh);
  }
  group.add(huntersGuildGroup);
  scene.add(group);

  // Unified collision/radar record including the unique landmark
  const huntersGuildRecord: PlacedBuildingInstance = {
    id: 'hunters_guild_unique_landmark',
    cityId: HUNTERS_GUILD_WORLD_POS.cityId,
    typeId: huntersGuildPrototype.id,
    x: HUNTERS_GUILD_WORLD_POS.x,
    y: hgGroundY,
    z: HUNTERS_GUILD_WORLD_POS.z,
    rotY: HUNTERS_GUILD_WORLD_POS.rotY,
    cosY: Math.cos(HUNTERS_GUILD_WORLD_POS.rotY),
    sinY: Math.sin(HUNTERS_GUILD_WORLD_POS.rotY),
    scale: 1,
    sizeTier: 'large',
    boundingRadius:
      Math.hypot(
        huntersGuildPrototype.footprintW * 0.5,
        huntersGuildPrototype.footprintD * 0.5,
      ) + 2,
    footprintW: huntersGuildPrototype.footprintW,
    footprintD: huntersGuildPrototype.footprintD,
    height: huntersGuildPrototype.height,
    isUniqueLandmark: true,
    wallTint: new THREE.Color('#ffffff'),
    glassTint: new THREE.Color('#ffffff'),
    ledTint: new THREE.Color('#38bdf8'),
  };

  const getProtoForRecord = (b: PlacedBuildingInstance): ModernBuildingPrototype =>
    b.isUniqueLandmark ? huntersGuildPrototype : prototypes[b.typeId];

  // Spatial bucket index by 100m block for O(1) collision, stair, and occluder checks
  const cellIndex = new Map<string, PlacedBuildingInstance[]>();
  const cellKey = (cx: number, cz: number) => `${cx},${cz}`;
  const addToCell = (inst: PlacedBuildingInstance) => {
    const cx = Math.floor(inst.x / 100);
    const cz = Math.floor(inst.z / 100);
    const k = cellKey(cx, cz);
    let arr = cellIndex.get(k);
    if (!arr) {
      arr = [];
      cellIndex.set(k, arr);
    }
    arr.push(inst);
  };
  for (const inst of instances) addToCell(inst);
  addToCell(huntersGuildRecord);

  // 3) Real-city urban fabric (attached row blocks, corner turns, alley bridges, lamps, trees, benches, perimeter walls & gates)
  const districts = buildRealCityDistricts(scene, matLib, isSoftwareGl, sampleGroundY);

  // 4) Collect ALL automatic proximity/touch doors across the 8 buildings, Hunters' Guild, attached blocks & 12 grand city gates!
  const allDoors: WorldDoorEntry[] = [];
  const pushDoorsForBuilding = (b: PlacedBuildingInstance) => {
    const proto = getProtoForRecord(b);
    for (let i = 0; i < proto.doors.length; i++) {
      const d = proto.doors[i];
      const wx = b.x + (d.x * b.cosY + d.z * b.sinY) * b.scale;
      const wz = b.z + (-d.x * b.sinY + d.z * b.cosY) * b.scale;
      allDoors.push({
        id: `${b.id}_d${i}`,
        cityId: b.cityId,
        x: wx,
        yBottom: b.y + d.yBottom * b.scale,
        z: wz,
        rotY: b.rotY,
        cosY: b.cosY,
        sinY: b.sinY,
        width: d.width * b.scale,
        height: d.height * b.scale,
        thickness: d.thickness * b.scale,
        axis: d.axis,
        style: d.style,
        triggerRadius: Math.max(3.1, d.width * b.scale * 0.56),
        closeRadius: Math.max(4.8, d.width * b.scale * 0.85),
      });
    }
  };
  for (const inst of instances) pushDoorsForBuilding(inst);
  pushDoorsForBuilding(huntersGuildRecord);
  allDoors.push(...districts.getFabricDoors());
  allDoors.push(...districts.wallDoors);

  const doorsSystem = createInteractiveDoorsSystem(scene, matLib, allDoors);

  // Progressive Frustum + Distance visibility culler
  const culler = new VisibilityCuller();
  const lodController = new BuildingLodController();
  let visibleBuildings = instances.length;
  let culledBuildings = 0;
  let lastCullCamPos = new THREE.Vector3(Number.NaN, 0, 0);
  let lastCullCamDir = new THREE.Vector3(0, 0, 1);

  const updateVisibility = (
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    frameMs?: number,
    force = false,
  ): void => {
    if (typeof frameMs === 'number' && frameMs > 0) {
      lodController.reportFrameMs(frameMs);
    }
    camera.getWorldPosition(_camPos);
    camera.getWorldDirection(_camDir);

    const movedDist = _camPos.distanceToSquared(lastCullCamPos);
    const dirDot = _camDir.dot(lastCullCamDir);
    if (!force && movedDist < 2.25 && dirDot > 0.996) {
      return;
    }
    lastCullCamPos.copy(_camPos);
    lastCullCamDir.copy(_camDir);

    culler.updateCamera(camera);
    culler.setOccluders([]);

    const maxDrawDist = isSoftwareGl ? 360 : 440;
    districts.updateVisibility(_camPos);
    let visCount = 0;
    let culledCount = 0;

    for (let bIdx = 0; bIdx < instancedBatches.length; bIdx++) {
      const batch = instancedBatches[bIdx];
      let writeIdx = 0;

      for (let i = 0; i < batch.list.length; i++) {
        const it = batch.list[i];
        const distXZ = Math.hypot(it.x - _camPos.x, it.z - _camPos.z);
        const tier = lodController.selectTier(distXZ);
        // Keep close surrounding buildings (<58m from player) active so directional shadows never snap off
        const nearShadowKeep =
          Math.hypot(it.x - playerPos.x, it.z - playerPos.z) <= 58;
        const show =
          nearShadowKeep ||
          (tier !== 'culled' &&
            culler.isVisible(
              it.x,
              it.y + it.height * 0.45,
              it.z,
              it.boundingRadius + it.height * 0.45 + 16,
              _camPos,
              maxDrawDist,
            ));
        if (!show) {
          culledCount++;
          continue;
        }
        visCount++;
        _pos.set(it.x, it.y, it.z);
        _quat.setFromAxisAngle(_yAxis, it.rotY);
        _scale.set(it.scale, it.scale, it.scale);
        _mat4.compose(_pos, _quat, _scale);

        for (let mIdx = 0; mIdx < batch.meshes.length; mIdx++) {
          const entry = batch.meshes[mIdx];
          entry.mesh.setMatrixAt(writeIdx, _mat4);
          entry.mesh.setColorAt(writeIdx, getBucketColorForInstance(entry.materialKey, it));
        }
        writeIdx++;
      }

      for (let mIdx = 0; mIdx < batch.meshes.length; mIdx++) {
        const mesh = batch.meshes[mIdx].mesh;
        mesh.count = writeIdx;
        if (writeIdx > 0) {
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    }

    // Cull the unique Hunters' Guild landmark only when far away or completely out of view
    const nearHgKeep =
      Math.hypot(
        huntersGuildRecord.x - playerPos.x,
        huntersGuildRecord.z - playerPos.z,
      ) <= 95;
    huntersGuildGroup.visible =
      nearHgKeep ||
      culler.isVisible(
        huntersGuildRecord.x,
        huntersGuildRecord.y + huntersGuildRecord.height * 0.45,
        huntersGuildRecord.z,
        huntersGuildRecord.boundingRadius + 24,
        _camPos,
        maxDrawDist + 110,
      );

    visibleBuildings = visCount;
    culledBuildings = culledCount;
  };

  const getNearbyInstances = (x: number, z: number, radius: number): PlacedBuildingInstance[] => {
    const minCx = Math.floor((x - radius) / 100);
    const maxCx = Math.floor((x + radius) / 100);
    const minCz = Math.floor((z - radius) / 100);
    const maxCz = Math.floor((z + radius) / 100);
    const out: PlacedBuildingInstance[] = [];
    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const list = cellIndex.get(cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          const d = Math.hypot(it.x - x, it.z - z);
          if (d <= radius + it.boundingRadius) out.push(it);
        }
      }
    }
    return out;
  };

  const getWalkableHeight = (
    x: number,
    z: number,
    currentY: number,
    baseGroundY: number,
  ): number => {
    let bestY = baseGroundY;
    const cx = Math.floor(x / 100);
    const cz = Math.floor(z / 100);
    const maxStepUp = 0.36;

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = cellIndex.get(cellKey(cx + dx, cz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const wx = x - b.x;
          const wz = z - b.z;
          if (wx * wx + wz * wz > b.boundingRadius * b.boundingRadius) continue;

          const lx = (wx * b.cosY - wz * b.sinY) / b.scale;
          const lz = (wx * b.sinY + wz * b.cosY) / b.scale;
          const proto = getProtoForRecord(b);

          for (let s = 0; s < proto.slabs.length; s++) {
            const sl = proto.slabs[s];
            if (lx >= sl.minX - 0.12 && lx <= sl.maxX + 0.12 && lz >= sl.minZ - 0.12 && lz <= sl.maxZ + 0.12) {
              const topY = b.y + sl.topY * b.scale;
              if (topY <= currentY + maxStepUp && topY > bestY) {
                bestY = topY;
              }
            }
          }

          for (let r = 0; r < proto.ramps.length; r++) {
            const rm = proto.ramps[r];
            if (lx >= rm.minX - 0.06 && lx <= rm.maxX + 0.06 && lz >= rm.minZ - 0.06 && lz <= rm.maxZ + 0.06) {
              const along = rm.axis === 'x' ? lx : lz;
              const minA = rm.axis === 'x' ? rm.minX : rm.minZ;
              const maxA = rm.axis === 'x' ? rm.maxX : rm.maxZ;
              const t = Math.max(0, Math.min(1, (along - minA) / Math.max(0.001, maxA - minA)));
              const rampY = b.y + (rm.yAtMin + (rm.yAtMax - rm.yAtMin) * t) * b.scale;
              if (rampY <= currentY + 0.58 && rampY > bestY) {
                bestY = rampY;
              }
            }
          }
        }
      }
    }

    return Math.max(bestY, districts.getWalkableHeight(x, z, currentY, baseGroundY));
  };

  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number): void => {
    const cx = Math.floor(pos.x / 100);
    const cz = Math.floor(pos.z / 100);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = cellIndex.get(cellKey(cx + dx, cz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const relX = pos.x - b.x;
          const relZ = pos.z - b.z;
          const maxR = b.boundingRadius + radius;
          if (relX * relX + relZ * relZ > maxR * maxR) continue;

          let lx = (relX * b.cosY - relZ * b.sinY) / b.scale;
          let lz = (relX * b.sinY + relZ * b.cosY) / b.scale;
          const ly = (pos.y - b.y) / b.scale;
          const lr = radius / b.scale;
          const proto = getProtoForRecord(b);
          let pushed = false;

          // 2 solver passes prevent corner intersections from pushing into adjacent walls
          for (let pass = 0; pass < 2; pass++) {
            let passPushed = false;
            for (let s = 0; s < proto.solids.length; s++) {
              const box = proto.solids[s];
              if (ly + 1.65 / b.scale < box.minY || ly + 0.24 / b.scale > box.maxY) continue;

              const clampX = Math.max(box.minX, Math.min(box.maxX, lx));
              const clampZ = Math.max(box.minZ, Math.min(box.maxZ, lz));
              const ddx = lx - clampX;
              const ddz = lz - clampZ;
              const distSq = ddx * ddx + ddz * ddz;

              if (distSq < lr * lr) {
                if (distSq > 1e-6) {
                  const dist = Math.sqrt(distSq);
                  const push = lr - dist;
                  lx += (ddx / dist) * push;
                  lz += (ddz / dist) * push;
                } else {
                  const penLeft = lx - box.minX + lr;
                  const penRight = box.maxX - lx + lr;
                  const penBack = lz - box.minZ + lr;
                  const penFront = box.maxZ - lz + lr;
                  const minPen = Math.min(penLeft, penRight, penBack, penFront);
                  if (minPen === penLeft) lx = box.minX - lr;
                  else if (minPen === penRight) lx = box.maxX + lr;
                  else if (minPen === penBack) lz = box.minZ - lr;
                  else lz = box.maxZ + lr;
                }
                pushed = true;
                passPushed = true;
              }
            }
            if (!passPushed) break;
          }

          if (pushed) {
            pos.x = b.x + (lx * b.cosY + lz * b.sinY) * b.scale;
            pos.z = b.z + (-lx * b.sinY + lz * b.cosY) * b.scale;
          }
        }
      }
    }

    districts.resolveCollision(pos, radius);
    doorsSystem.resolveCollision(pos, radius);
  };

  const clampCameraRay = (origin: THREE.Vector3, desired: THREE.Vector3, pad = 0.35): void => {
    const cx = Math.floor(desired.x / 100);
    const cz = Math.floor(desired.z / 100);
    const list = cellIndex.get(cellKey(cx, cz));
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const relX = desired.x - b.x;
      const relZ = desired.z - b.z;
      if (relX * relX + relZ * relZ > b.boundingRadius * b.boundingRadius) continue;

      const lx = (relX * b.cosY - relZ * b.sinY) / b.scale;
      const lz = (relX * b.sinY + relZ * b.cosY) / b.scale;
      const ly = (desired.y - b.y) / b.scale;
      const proto = getProtoForRecord(b);
      for (let s = 0; s < proto.solids.length; s++) {
        const box = proto.solids[s];
        if (ly < box.minY || ly > box.maxY) continue;
        if (lx > box.minX - pad && lx < box.maxX + pad && lz > box.minZ - pad && lz < box.maxZ + pad) {
          desired.lerp(origin, 0.35);
          break;
        }
      }
    }
  };

  return {
    group,
    huntersGuildGroup,
    huntersGuildPrototype,
    instances,
    prototypes,
    gates: districts.gates,
    setDayFactor: (dayFactor: number) => matLib.setDayFactor(dayFactor),
    updateDoors: (playerPos: THREE.Vector3, dt: number) => doorsSystem.update(playerPos, dt),
    updateVisibility,
    getStats: () => ({
      totalBuildings: instances.length,
      uniqueTypes: ALL_BUILDING_TYPE_IDS.length,
      uniqueLandmarks: 1,
      instancedMeshes: allInstancedMeshes.length,
      citiesPopulated: CITY_DEFINITIONS.length,
      visibleBuildings,
      culledBuildings,
      lodScale: lodController.getScale(),
      huntersGuildLocation: {
        x: HUNTERS_GUILD_WORLD_POS.x,
        z: HUNTERS_GUILD_WORLD_POS.z,
      },
      byType: byTypeCount,
      districts: districts.getStats(),
      doors: doorsSystem.getStats(),
    }),
    getDoorStatesNear: (x, z, radius) => doorsSystem.getDoorStatesNear(x, z, radius),
    getNearbyInstances,
    getWalkableHeight,
    resolveHorizontalCollision,
    clampCameraRay,
    dispose: () => {
      doorsSystem.dispose();
      districts.dispose();
      for (const m of allInstancedMeshes) {
        group.remove(m);
        m.dispose();
      }
      huntersGuildGroup.clear();
      huntersGuildPrototype.dispose();
      for (const p of Object.values(prototypes)) {
        p.dispose();
      }
      matLib.dispose();
      scene.remove(group);
    },
  };
}
