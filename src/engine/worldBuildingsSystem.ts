import * as THREE from 'three';
import {
  createBuildingMaterialLibrary,
  type BuildingMaterialKey,
  type BuildingMaterialLibrary,
} from './buildingMaterials';
import {
  ALL_BUILDING_TYPE_IDS,
  buildAllModernBuildingPrototypes,
  type ModernBuildingPrototype,
  type ModernBuildingTypeId,
} from './modernBuildingPrototypes';
import { CITY_DEFINITIONS, type CityId } from './worldCitySystem';

/**
 * Organized InstancedMesh Modern City Building System for KARINS Open World.
 *
 * - Places all 8 unique modern architectural designs cleanly inside flat stone city
 *   blocks separated by 18m asphalt avenues and wide gathering plazas.
 * - Replicates every building via THREE.InstancedMesh (1 draw call per material bucket
 *   per building type across ALL 3 cities — zero extra draw calls per copy!).
 * - Varied sizes (small / medium / large) and cardinal rotations so entrances ALWAYS
 *   face the street.
 * - Exact O(1) rotated local-space collision for hollow interiors, exterior & interior
 *   stairs, multi-story floor slabs, and rooftop decks.
 * - Strictly additive above the fixed ground: NEVER modifies any ground chunk.
 */

export type BuildingSizeTier = 'small' | 'medium' | 'large';

export interface PlacedBuildingInstance {
  id: string;
  cityId: CityId;
  typeId: ModernBuildingTypeId;
  x: number;
  y: number; // ground height at building center
  z: number;
  rotY: number; // radians (0 = entrance faces +Z)
  cosY: number;
  sinY: number;
  scale: number;
  sizeTier: BuildingSizeTier;
  boundingRadius: number;
  footprintW: number;
  footprintD: number;
  height: number;
}

export interface WorldBuildingsStats {
  totalBuildings: number;
  uniqueTypes: number;
  instancedMeshes: number;
  citiesPopulated: number;
  byType: Record<ModernBuildingTypeId, number>;
}

export interface WorldBuildingsSystem {
  group: THREE.Group;
  instances: readonly PlacedBuildingInstance[];
  prototypes: Record<ModernBuildingTypeId, ModernBuildingPrototype>;
  getStats: () => WorldBuildingsStats;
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

// Clean 100m block center coordinates inside each city radius (6×6 grid = 36 blocks/city, 108 total)
const BLOCK_OFFSETS = [-250, -150, -50, 50, 150, 250] as const;

// Showcase hero inner ring so ALL 8 distinct buildings surround the player right at spawn!
const HERO_RING_MAP = new Map<string, { typeId: ModernBuildingTypeId; sizeTier: BuildingSizeTier; scale: number; rotY: number }>([
  // Directly ahead (-Z) framing the central civic welcome plaza
  ['-50,-50', { typeId: 'atelier_marble_pavilion', sizeTier: 'large', scale: 1.12, rotY: 0 }],
  ['50,-50', { typeId: 'aurelian_gold_hotel', sizeTier: 'large', scale: 1.1, rotY: 0 }],
  // Flanking behind (+Z) across the plaza
  ['-50,50', { typeId: 'meridian_brick_mall', sizeTier: 'medium', scale: 1.0, rotY: Math.PI }],
  ['50,50', { typeId: 'aurelia_sandstone_academy', sizeTier: 'medium', scale: 1.02, rotY: Math.PI }],
  // Visible straight down the grand avenues
  ['-150,-50', { typeId: 'city_concrete_hospital', sizeTier: 'large', scale: 1.12, rotY: Math.PI * 0.5 }],
  ['150,-50', { typeId: 'nexus_basalt_office', sizeTier: 'large', scale: 1.15, rotY: -Math.PI * 0.5 }],
  ['-50,-150', { typeId: 'nova_glass_tower', sizeTier: 'large', scale: 1.18, rotY: 0 }],
  ['50,-150', { typeId: 'iron_oak_workshop', sizeTier: 'medium', scale: 1.05, rotY: 0 }],
]);

function hashCoords(a: number, b: number, seed: number): number {
  let h = (a * 374761393 + b * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Generates an organized street-aligned layout across all 3 cities:
 * - Every building sits centered on a flat stone block pad (bx = ±50, ±150, ±250),
 *   strictly clear of the 18m asphalt streets and the central circular gathering plaza.
 * - Entrances (+Z local) always face an adjacent avenue or the central civic plaza.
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
        const distFromCity = Math.hypot(lx, lz);
        if (distFromCity > city.radiusMeters - 45) continue;

        const key = `${lx},${lz}`;
        const hero = HERO_RING_MAP.get(key);

        let typeId: ModernBuildingTypeId;
        let sizeTier: BuildingSizeTier;
        let scale: number;
        let rotY: number;

        if (hero) {
          // Rotate hero ring slightly per city while keeping Karin Central iconic
          typeId =
            cityIdx === 0
              ? hero.typeId
              : ALL_BUILDING_TYPE_IDS[
                  (ALL_BUILDING_TYPE_IDS.indexOf(hero.typeId) + cityIdx * 2) %
                    ALL_BUILDING_TYPE_IDS.length
                ];
          sizeTier = hero.sizeTier;
          scale = hero.scale;
          rotY = hero.rotY;
        } else {
          const rType = hashCoords(lx, lz, cityIdx * 31 + 7);
          const rSize = hashCoords(lx, lz, cityIdx * 17 + 91);
          const typeIdx = Math.floor(rType * ALL_BUILDING_TYPE_IDS.length) % ALL_BUILDING_TYPE_IDS.length;
          typeId = ALL_BUILDING_TYPE_IDS[typeIdx];

          if (rSize < 0.34) {
            sizeTier = 'small';
            scale = 0.8 + rSize * 0.18;
          } else if (rSize < 0.72) {
            sizeTier = 'medium';
            scale = 0.96 + (rSize - 0.34) * 0.18;
          } else {
            sizeTier = 'large';
            scale = 1.12 + (rSize - 0.72) * 0.36;
          }

          // Always orient front entrance (+Z local) toward the nearest major avenue or city center
          if (Math.abs(lz) <= Math.abs(lx)) {
            rotY = lx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          } else {
            rotY = lz > 0 ? Math.PI : 0;
          }
        }

        const proto = prototypes[typeId];
        const gy = sampleGroundY(wx, wz);
        const boundingRadius =
          Math.hypot(proto.footprintW * 0.5, proto.footprintD * 0.5) * scale + 2.5;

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
          boundingRadius,
          footprintW: proto.footprintW * scale,
          footprintD: proto.footprintD * scale,
          height: proto.height * scale,
        });
      }
    }
  });

  return placed;
}

export function buildWorldBuildingsSystem(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  sampleGroundY: (x: number, z: number) => number,
): WorldBuildingsSystem {
  const group = new THREE.Group();
  group.name = 'karins_modern_city_buildings';

  const matLib: BuildingMaterialLibrary = createBuildingMaterialLibrary(renderer, isSoftwareGl);
  const prototypes = buildAllModernBuildingPrototypes();
  const instances = buildCityPlacements(prototypes, sampleGroundY);

  // Bucket instances by building type
  const byTypeMap = new Map<ModernBuildingTypeId, PlacedBuildingInstance[]>();
  for (const id of ALL_BUILDING_TYPE_IDS) {
    byTypeMap.set(id, []);
  }
  for (const inst of instances) {
    byTypeMap.get(inst.typeId)!.push(inst);
  }

  // Create shared THREE.InstancedMesh per material bucket per building prototype!
  const instancedMeshes: THREE.InstancedMesh[] = [];
  const byTypeCount = {} as Record<ModernBuildingTypeId, number>;

  for (const typeId of ALL_BUILDING_TYPE_IDS) {
    const list = byTypeMap.get(typeId) ?? [];
    byTypeCount[typeId] = list.length;
    if (list.length === 0) continue;

    const proto = prototypes[typeId];
    for (const bucket of proto.buckets) {
      const mat = matLib.materials[bucket.materialKey as BuildingMaterialKey];
      const mesh = new THREE.InstancedMesh(bucket.geometry, mat, list.length);
      mesh.name = `inst_bldg_${typeId}_${bucket.materialKey}`;
      mesh.castShadow = !isSoftwareGl && bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      mesh.frustumCulled = true;
      if (bucket.materialKey.startsWith('glass_')) {
        mesh.renderOrder = 3;
      }

      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        _pos.set(it.x, it.y, it.z);
        _quat.setFromAxisAngle(_yAxis, it.rotY);
        _scale.set(it.scale, it.scale, it.scale);
        _mat4.compose(_pos, _quat, _scale);
        mesh.setMatrixAt(i, _mat4);
      }
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();

      group.add(mesh);
      instancedMeshes.push(mesh);
    }
  }

  scene.add(group);

  // Spatial bucket index by 100m block for O(1) collision & stair checks
  const cellIndex = new Map<string, PlacedBuildingInstance[]>();
  const cellKey = (cx: number, cz: number) => `${cx},${cz}`;
  for (const inst of instances) {
    const cx = Math.floor(inst.x / 100);
    const cz = Math.floor(inst.z / 100);
    const k = cellKey(cx, cz);
    let arr = cellIndex.get(k);
    if (!arr) {
      arr = [];
      cellIndex.set(k, arr);
    }
    arr.push(inst);
  }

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

  /**
   * Computes exact walkable height over ground, podiums, interior empty floor slabs,
   * exterior & interior stair ramps, and rooftop decks!
   */
  const getWalkableHeight = (
    x: number,
    z: number,
    currentY: number,
    baseGroundY: number,
  ): number => {
    let bestY = baseGroundY;
    const cx = Math.floor(x / 100);
    const cz = Math.floor(z / 100);
    const maxStepUp = 1.05;

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = cellIndex.get(cellKey(cx + dx, cz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const wx = x - b.x;
          const wz = z - b.z;
          if (wx * wx + wz * wz > b.boundingRadius * b.boundingRadius) continue;

          // Transform world -> building local coords
          const lx = (wx * b.cosY - wz * b.sinY) / b.scale;
          const lz = (wx * b.sinY + wz * b.cosY) / b.scale;
          const proto = prototypes[b.typeId];

          // Flat slabs (podiums, empty interior floors, balconies, rooftops)
          for (let s = 0; s < proto.slabs.length; s++) {
            const sl = proto.slabs[s];
            if (lx >= sl.minX - 0.15 && lx <= sl.maxX + 0.15 && lz >= sl.minZ - 0.15 && lz <= sl.maxZ + 0.15) {
              const topY = b.y + sl.topY * b.scale;
              if (topY <= currentY + maxStepUp && topY > bestY) {
                bestY = topY;
              }
            }
          }

          // Smooth stair ramps (exterior & interior stair flights)
          for (let r = 0; r < proto.ramps.length; r++) {
            const rm = proto.ramps[r];
            if (lx >= rm.minX - 0.2 && lx <= rm.maxX + 0.2 && lz >= rm.minZ - 0.2 && lz <= rm.maxZ + 0.2) {
              const along = rm.axis === 'x' ? lx : lz;
              const minA = rm.axis === 'x' ? rm.minX : rm.minZ;
              const maxA = rm.axis === 'x' ? rm.maxX : rm.maxZ;
              const t = Math.max(0, Math.min(1, (along - minA) / Math.max(0.001, maxA - minA)));
              const rampY = b.y + (rm.yAtMin + (rm.yAtMax - rm.yAtMin) * t) * b.scale;
              if (rampY <= currentY + maxStepUp + 0.45 && rampY > bestY) {
                bestY = rampY;
              }
            }
          }
        }
      }
    }

    return bestY;
  };

  /**
   * Resolves horizontal player collision against solid exterior walls, interior structural
   * columns, and railings while leaving all open doorways & stair openings freely passable!
   */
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
          const proto = prototypes[b.typeId];
          let pushed = false;

          for (let s = 0; s < proto.solids.length; s++) {
            const box = proto.solids[s];
            // Vertical overlap check (player capsule roughly 0..1.75m above feet)
            if (ly + 1.65 / b.scale < box.minY || ly + 0.28 / b.scale > box.maxY) continue;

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
                // Inside box center: push out nearest horizontal face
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
            }
          }

          if (pushed) {
            // Transform corrected local -> world
            pos.x = b.x + (lx * b.cosY + lz * b.sinY) * b.scale;
            pos.z = b.z + (-lx * b.sinY + lz * b.cosY) * b.scale;
          }
        }
      }
    }
  };

  /** Keeps camera cleanly out of solid exterior masonry walls when orbiting near buildings. */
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
      const proto = prototypes[b.typeId];
      for (let s = 0; s < proto.solids.length; s++) {
        const box = proto.solids[s];
        if (ly < box.minY || ly > box.maxY) continue;
        if (lx > box.minX - pad && lx < box.maxX + pad && lz > box.minZ - pad && lz < box.maxZ + pad) {
          // Gently pull camera closer toward player origin
          desired.lerp(origin, 0.35);
          break;
        }
      }
    }
  };

  return {
    group,
    instances,
    prototypes,
    getStats: () => ({
      totalBuildings: instances.length,
      uniqueTypes: ALL_BUILDING_TYPE_IDS.length,
      instancedMeshes: instancedMeshes.length,
      citiesPopulated: CITY_DEFINITIONS.length,
      byType: byTypeCount,
    }),
    getNearbyInstances,
    getWalkableHeight,
    resolveHorizontalCollision,
    clampCameraRay,
    dispose: () => {
      for (const m of instancedMeshes) {
        group.remove(m);
        m.dispose();
      }
      for (const p of Object.values(prototypes)) {
        p.dispose();
      }
      matLib.dispose();
      scene.remove(group);
    },
  };
}
