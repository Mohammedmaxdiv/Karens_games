import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BuildingMaterialKey, BuildingMaterialLibrary } from './buildingMaterials';
import type {
  DoorStyle,
  LocalDoorSlot,
  LocalSolidBox,
  LocalWalkSlab,
} from './modernBuildingPrototypes';
import { CITY_DEFINITIONS, type CityDefinition, type CityId } from './worldCitySystem';

/**
 * Real-City Urban Fabric, Attached Row Blocks, Corner Turns, Narrow Alleys,
 * Streetscape Props, and Monumental City Perimeter Wall with 4 Grand Gates.
 *
 * Strictly additive above the locked terrain (never alters ground chunks).
 * Uses THREE.InstancedMesh on the shared BuildingMaterialLibrary so adding hundreds
 * of attached houses, shops, alleys, lamps, trees, and fortified walls stays crisp & 60 FPS!
 */

export const CITY_WALL_HALF = 345; // 690m × 690m real fortified city footprint per city!
export const CITY_WALL_CHAMFER = 70; // Diagonal octagonal corner turn length
export const CITY_GATE_OPENING_W = 18; // Wide boulevard opening for each grand city gate
export const CITY_GATE_HEIGHT = 11.2;

export type UrbanFabricTypeId =
  | 'row_shopfront'
  | 'row_townhouse'
  | 'row_arcade'
  | 'corner_turn_block'
  | 'alley_arch_bridge'
  | 'street_lamp'
  | 'city_tree'
  | 'plaza_bench';

export interface WorldDoorEntry {
  id: string;
  cityId: CityId;
  x: number;
  yBottom: number;
  z: number;
  rotY: number;
  cosY: number;
  sinY: number;
  width: number;
  height: number;
  thickness: number;
  axis: 'x' | 'z';
  style: DoorStyle | 'city_gate';
  isGate?: boolean;
  triggerRadius: number;
  closeRadius: number;
}

export interface FabricPrototype {
  id: UrbanFabricTypeId;
  buckets: Array<{
    materialKey: BuildingMaterialKey;
    geometry: THREE.BufferGeometry;
    castShadow: boolean;
    receiveShadow: boolean;
  }>;
  solids: LocalSolidBox[];
  slabs: LocalWalkSlab[];
  doors: LocalDoorSlot[];
  boundingRadius: number;
  height: number;
  dispose: () => void;
}

export interface PlacedFabricInstance {
  id: string;
  cityId: CityId;
  typeId: UrbanFabricTypeId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  cosY: number;
  sinY: number;
  scale: number;
  boundingRadius: number;
  wallTint: THREE.Color;
  glassTint: THREE.Color;
  ledTint: THREE.Color;
}

export interface WallSegmentRecord {
  cx: number;
  cz: number;
  y: number;
  rotY: number;
  cosY: number;
  sinY: number;
  halfLen: number;
  halfThick: number;
  height: number;
  boundingRadius: number;
}

export interface CityGateInfo {
  id: string;
  cityId: CityId;
  dir: 'north' | 'south' | 'east' | 'west';
  nameAr: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface RealCityDistrictsStats {
  attachedBlocks: number;
  cornerTurns: number;
  alleyBridges: number;
  streetProps: number;
  wallSegments: number;
  cityGates: number;
  cityWallHalfMeters: number;
}

export interface RealCityDistrictsSystem {
  group: THREE.Group;
  wallGroup: THREE.Group;
  fabricInstances: readonly PlacedFabricInstance[];
  wallDoors: readonly WorldDoorEntry[];
  gates: readonly CityGateInfo[];
  getFabricDoors: () => WorldDoorEntry[];
  resolveCollision: (pos: THREE.Vector3, radius: number) => void;
  getWalkableHeight: (
    x: number,
    z: number,
    currentY: number,
    baseGroundY: number,
  ) => number;
  updateVisibility: (cameraPos: THREE.Vector3) => void;
  getStats: () => RealCityDistrictsStats;
  dispose: () => void;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

function applyWorldUVs(geo: THREE.BufferGeometry, uvScale: number): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !norm || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) uv.setXY(i, x * uvScale, z * uvScale);
    else if (nx >= ny && nx >= nz) uv.setXY(i, z * uvScale, y * uvScale);
    else uv.setXY(i, x * uvScale, y * uvScale);
  }
  uv.needsUpdate = true;
}

function normalizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

class MeshBatchCollector {
  private readonly buckets = new Map<BuildingMaterialKey, THREE.BufferGeometry[]>();
  readonly solids: LocalSolidBox[] = [];
  readonly slabs: LocalWalkSlab[] = [];
  readonly doors: LocalDoorSlot[] = [];

  addBox(
    key: BuildingMaterialKey,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    opts?: {
      rx?: number;
      ry?: number;
      rz?: number;
      uvScale?: number;
      solid?: boolean;
      walkableTop?: boolean;
    },
  ): void {
    const g = new THREE.BoxGeometry(w, h, d);
    applyWorldUVs(g, opts?.uvScale ?? (key.startsWith('glass_') ? 0.18 : 0.22));
    if (opts?.rx || opts?.ry || opts?.rz) {
      _euler.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
      _quat.setFromEuler(_euler);
    } else {
      _quat.identity();
    }
    _pos.set(x, y, z);
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    g.applyMatrix4(_mat4);
    let arr = this.buckets.get(key);
    if (!arr) {
      arr = [];
      this.buckets.set(key, arr);
    }
    arr.push(normalizeGeo(g));
    g.dispose();

    const noRot = !opts?.rx && !opts?.ry && !opts?.rz;
    if (noRot && opts?.solid) {
      const colW = h >= 1.2 && w < 0.55 ? 0.55 : w;
      const colD = h >= 1.2 && d < 0.55 ? 0.55 : d;
      this.solids.push({
        minX: x - colW * 0.5,
        maxX: x + colW * 0.5,
        minY: y - h * 0.5,
        maxY: y + h * 0.5,
        minZ: z - colD * 0.5,
        maxZ: z + colD * 0.5,
      });
    }
    if (noRot && opts?.walkableTop) {
      this.slabs.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
        topY: y + h * 0.5,
      });
    }
  }

  addCyl(
    key: BuildingMaterialKey,
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y: number,
    z: number,
    segs = 10,
    solidBox = false,
  ): void {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
    g.translate(x, y, z);
    let arr = this.buckets.get(key);
    if (!arr) {
      arr = [];
      this.buckets.set(key, arr);
    }
    arr.push(normalizeGeo(g));
    g.dispose();
    if (solidBox) {
      const r = Math.max(rTop, rBot);
      this.solids.push({
        minX: x - r,
        maxX: x + r,
        minY: y - h * 0.5,
        maxY: y + h * 0.5,
        minZ: z - r,
        maxZ: z + r,
      });
    }
  }

  addDoorOpening(
    wallMat: BuildingMaterialKey,
    frameMat: BuildingMaterialKey,
    wallW: number,
    wallH: number,
    thick: number,
    cx: number,
    yBase: number,
    cz: number,
    doorW: number,
    doorH: number,
    style: DoorStyle,
  ): void {
    const sideW = Math.max(0.25, (wallW - doorW) * 0.5);
    const transH = Math.max(0.2, wallH - doorH);
    this.addBox(wallMat, sideW, wallH, thick, cx - (doorW + sideW) * 0.5, yBase + wallH * 0.5, cz, { solid: true });
    this.addBox(wallMat, sideW, wallH, thick, cx + (doorW + sideW) * 0.5, yBase + wallH * 0.5, cz, { solid: true });
    this.addBox(wallMat, doorW + 0.16, transH, thick, cx, yBase + doorH + transH * 0.5, cz);
    this.addBox(frameMat, 0.16, doorH, thick + 0.16, cx - doorW * 0.5, yBase + doorH * 0.5, cz);
    this.addBox(frameMat, 0.16, doorH, thick + 0.16, cx + doorW * 0.5, yBase + doorH * 0.5, cz);
    this.addBox(frameMat, doorW + 0.34, 0.2, thick + 0.2, cx, yBase + doorH + 0.08, cz);
    this.doors.push({
      x: cx,
      yBottom: yBase,
      z: cz,
      width: doorW,
      height: doorH,
      thickness: 0.16,
      axis: 'x',
      style,
    });
  }

  build(id: UrbanFabricTypeId, boundingRadius: number, height: number): FabricPrototype {
    const buckets: FabricPrototype['buckets'] = [];
    for (const [materialKey, geos] of this.buckets) {
      if (geos.length === 0) continue;
      const merged = geos.length === 1 ? geos[0].clone() : mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      buckets.push({
        materialKey,
        geometry: merged,
        castShadow: !materialKey.startsWith('glass_') && !materialKey.startsWith('led_'),
        receiveShadow: !materialKey.startsWith('led_'),
      });
    }
    this.buckets.clear();
    return {
      id,
      buckets,
      solids: this.solids,
      slabs: this.slabs,
      doors: this.doors,
      boundingRadius,
      height,
      dispose: () => buckets.forEach((b) => b.geometry.dispose()),
    };
  }
}

// =========================================================================
// ATTACHED ROW BUILDING PROTOTYPES (flush party walls on ±X!)
// =========================================================================

function buildRowShopfront(): FabricPrototype {
  const c = new MeshBatchCollector();
  const W = 16; // Placed flush at 16m pitch -> contiguous street wall!
  const D = 12;
  const f1 = 0.25;
  const f2 = 4.6;
  const roof = 9.2;

  // Low flush ground apron buried -0.6m into terrain so zero gaps on slopes
  c.addBox('granite_light', W + 0.04, f1 + 0.6, D + 1.4, 0, (f1 - 0.6) * 0.5, 0.7, { walkableTop: true });
  // Hollow structural floor slab
  c.addBox('concrete_raw', W - 0.4, 0.22, D - 0.4, 0, f1 - 0.11, 0, { walkableTop: true });
  c.addBox('concrete_raw', W - 0.4, 0.36, D - 0.4, 0, roof - 0.18, 0, { walkableTop: true });

  // Solid party walls on ±X and back -Z + storefront door opening on +Z
  c.addBox('brick_red', 0.48, roof - f1, D, -W * 0.5 + 0.24, (f1 + roof) * 0.5, 0, { solid: true });
  c.addBox('brick_red', 0.48, roof - f1, D, W * 0.5 - 0.24, (f1 + roof) * 0.5, 0, { solid: true });
  c.addBox('brick_dark', W, roof - f1, 0.5, 0, (f1 + roof) * 0.5, -D * 0.5 + 0.25, { solid: true });
  c.addDoorOpening('glass_clear', 'metal_gunmetal', W - 0.96, f2 - f1, 0.26, 0, f1, D * 0.5 - 0.22, 3.6, 3.1, 'glass_sliding');
  // Upper brick/sandstone facade + recessed frosted windows + awning canopy
  c.addBox('sandstone', W, roof - f2, 0.48, 0, (f2 + roof) * 0.5, D * 0.5 - 0.24, { solid: true });
  for (const wx of [-4.6, 0, 4.6]) {
    c.addBox('glass_dark', 2.8, 2.2, 0.18, wx, f2 + 2.3, D * 0.5 + 0.04);
    c.addBox('metal_bronze', 3.1, 0.16, 0.34, wx, f2 + 3.45, D * 0.5 + 0.1);
    c.addBox('metal_bronze', 3.1, 0.16, 0.34, wx, f2 + 1.15, D * 0.5 + 0.1);
  }
  c.addBox('metal_gunmetal', W + 0.06, 0.32, 2.5, 0, f2 - 0.12, D * 0.5 + 1.15);
  c.addBox('wood_warm', W - 0.4, 0.12, 2.1, 0, f2 - 0.32, D * 0.5 + 1.1);
  c.addBox('led_warm', W - 1.2, 0.08, 0.12, 0, f2 - 0.38, D * 0.5 + 1.9);
  // Roof parapet cornice
  c.addBox('brick_dark', W + 0.08, 0.9, 0.55, 0, roof + 0.45, D * 0.5 - 0.18, { solid: true });
  c.addBox('concrete_light', W + 0.08, 0.26, 0.72, 0, roof + 0.95, D * 0.5 - 0.18);
  return c.build('row_shopfront', 12, roof + 1.1);
}

function buildRowTownhouse(): FabricPrototype {
  const c = new MeshBatchCollector();
  const W = 14;
  const D = 12;
  const f1 = 0.28;
  const f2 = 4.6;
  const f3 = 8.9;
  const roof = 13.0;

  c.addBox('concrete_light', W + 0.04, f1 + 0.6, D + 1.2, 0, (f1 - 0.6) * 0.5, 0.6, { walkableTop: true });
  c.addBox('concrete_raw', W - 0.4, 0.22, D - 0.4, 0, f1 - 0.11, 0, { walkableTop: true });
  c.addBox('concrete_light', W - 0.4, 0.36, D - 0.4, 0, roof - 0.18, 0, { walkableTop: true });

  // Flush party walls
  c.addBox('concrete_light', 0.48, roof - f1, D, -W * 0.5 + 0.24, (f1 + roof) * 0.5, 0, { solid: true });
  c.addBox('concrete_light', 0.48, roof - f1, D, W * 0.5 - 0.24, (f1 + roof) * 0.5, 0, { solid: true });
  c.addBox('concrete_raw', W, roof - f1, 0.5, 0, (f1 + roof) * 0.5, -D * 0.5 + 0.25, { solid: true });
  // Ground entry + warm wood door
  c.addDoorOpening('sandstone', 'wood_warm', W - 0.96, f2 - f1, 0.42, 0, f1, D * 0.5 - 0.24, 3.0, 2.9, 'wood_double');
  // Upper levels with warm wood louver bands & frosted glass bays
  c.addBox('concrete_light', W, roof - f2, 0.48, 0, (f2 + roof) * 0.5, D * 0.5 - 0.24, { solid: true });
  for (const fy of [f2, f3]) {
    c.addBox('concrete_raw', W + 0.08, 0.38, 1.35, 0, fy, D * 0.5 + 0.55);
    c.addBox('glass_dark', 8.6, 2.5, 0.18, -1.2, fy + 2.15, D * 0.5 + 0.04);
    c.addBox('wood_warm', 3.4, 3.3, 0.24, 4.6, fy + 2.1, D * 0.5 + 0.14);
    c.addBox('metal_gunmetal', 9.0, 0.85, 0.08, -1.2, fy + 0.62, D * 0.5 + 1.15);
  }
  c.addBox('concrete_light', W + 0.12, 0.85, 0.52, 0, roof + 0.42, D * 0.5 - 0.2, { solid: true });
  c.addBox('wood_warm', W + 0.18, 0.24, 1.2, 0, roof + 0.86, D * 0.5 + 0.15);
  return c.build('row_townhouse', 12, roof + 1.0);
}

function buildRowArcade(): FabricPrototype {
  const c = new MeshBatchCollector();
  const W = 18;
  const D = 13;
  const f1 = 0.25;
  const f2 = 5.0;
  const roof = 9.8;

  c.addBox('granite_dark', W + 0.04, f1 + 0.6, D + 2.0, 0, (f1 - 0.6) * 0.5, 1.0, { walkableTop: true });
  c.addBox('marble_white', W - 0.4, 0.22, D - 0.4, 0, f1 - 0.11, 0, { walkableTop: true });
  c.addBox('concrete_raw', W - 0.4, 0.36, D - 0.4, 0, roof - 0.18, 0, { walkableTop: true });

  // Solid party walls & rear
  c.addBox('granite_dark', 0.52, roof - f1, D, -W * 0.5 + 0.26, (f1 + roof) * 0.5, 0, { solid: true });
  c.addBox('granite_dark', 0.52, roof - f1, D, W * 0.5 - 0.26, (f1 + roof) * 0.5, 0, { solid: true });
  c.addBox('granite_dark', W, roof - f1, 0.52, 0, (f1 + roof) * 0.5, -D * 0.5 + 0.26, { solid: true });
  // Recessed frosted storefront with automatic bronze door + front arcade columns
  c.addDoorOpening('glass_gold', 'metal_bronze', W - 1.04, f2 - f1, 0.26, 0, f1, D * 0.5 - 2.0, 4.0, 3.3, 'bronze_grand');
  for (const cx of [-7.5, -3.5, 3.5, 7.5]) {
    c.addBox('marble_white', 0.72, f2 - f1, 0.72, cx, (f1 + f2) * 0.5, D * 0.5 + 0.8, { solid: true });
  }
  c.addBox('marble_dark', W + 0.08, roof - f2, 2.2, 0, (f2 + roof) * 0.5, D * 0.5 - 0.1, { solid: true });
  c.addBox('metal_gold', W + 0.12, 0.18, 2.5, 0, f2, D * 0.5);
  c.addBox('led_warm', W - 1.0, 0.09, 0.14, 0, f2 - 0.14, D * 0.5 + 0.7);
  c.addBox('glass_gold', W - 2.8, 2.6, 0.2, 0, f2 + 2.4, D * 0.5 + 1.02);
  c.addBox('metal_gold', W + 0.12, 0.28, 0.75, 0, roof + 0.55, D * 0.5 + 0.85);
  return c.build('row_arcade', 14, roof + 0.8);
}

/**
 * Chamfered L-Shaped Corner Turn Block (منعطف):
 * Wraps cleanly around street corners & alley bends with an angled 45° glazed facade!
 */
function buildCornerTurnBlock(): FabricPrototype {
  const c = new MeshBatchCollector();
  const f1 = 0.25;
  const f2 = 4.8;
  const roof = 10.6;

  // Two flush wings meeting at (-6,-6) forming a solid L-turn with diagonal glazed corner face
  c.addBox('granite_light', 15.0, f1 + 0.6, 15.0, 0, (f1 - 0.6) * 0.5, 0, { walkableTop: true });
  c.addBox('marble_dark', 13.8, roof - f1, 7.6, 0, (f1 + roof) * 0.5, -3.1, { solid: true });
  c.addBox('marble_dark', 7.6, roof - f1, 6.4, -3.1, (f1 + roof) * 0.5, 3.7, { solid: true });
  // Diagonal 45° rounded/chamfered corner showcase turret wrapping the street turn!
  c.addBox('glass_blue', 9.2, f2 - f1, 0.35, 2.0, (f1 + f2) * 0.5, 2.0, { ry: Math.PI * 0.25 });
  c.addBox('glass_blue', 9.2, roof - f2 - 0.8, 0.35, 2.0, (f2 + roof - 0.8) * 0.5, 2.0, { ry: Math.PI * 0.25 });
  c.addBox('metal_gold', 9.8, 0.36, 1.4, 2.1, f2, 2.1, { ry: Math.PI * 0.25 });
  c.addBox('metal_gold', 9.8, 0.42, 1.6, 2.1, roof, 2.1, { ry: Math.PI * 0.25 });
  c.addBox('led_warm', 9.2, 0.1, 0.18, 2.4, f2 - 0.2, 2.4, { ry: Math.PI * 0.25 });
  // Vertical corner pier fin
  c.addBox('marble_white', 1.4, roof + 1.4, 1.4, 5.2, (roof + 1.4) * 0.5, 5.2, { ry: Math.PI * 0.25 });
  c.addBox('concrete_light', 14.2, 0.65, 14.2, 0, roof + 0.25, 0);
  return c.build('corner_turn_block', 12, roof + 1.5);
}

/**
 * Elevated Pedestrian Skybridge / Archway spanning narrow city alleys (أزقة)!
 */
function buildAlleyArchBridge(): FabricPrototype {
  const c = new MeshBatchCollector();
  // Spans 10m along X, sits high (y=5.4..8.4m) so players walk freely underneath!
  c.addBox('concrete_raw', 10.6, 0.55, 3.6, 0, 5.65, 0);
  c.addBox('glass_dark', 10.2, 2.2, 0.22, 0, 7.0, 1.65);
  c.addBox('glass_dark', 10.2, 2.2, 0.22, 0, 7.0, -1.65);
  c.addBox('metal_gunmetal', 10.6, 0.42, 3.9, 0, 8.25, 0);
  c.addBox('led_warm', 9.2, 0.09, 0.16, 0, 5.34, 0);
  return c.build('alley_arch_bridge', 7, 8.5);
}

function buildStreetLamp(): FabricPrototype {
  const c = new MeshBatchCollector();
  c.addCyl('metal_gunmetal', 0.16, 0.24, 0.55, 0, 0.275, 0, 8, true);
  c.addCyl('metal_gunmetal', 0.08, 0.12, 5.6, 0, 3.1, 0, 8);
  c.addBox('metal_gunmetal', 0.12, 0.12, 1.45, 0, 5.85, 0.68);
  c.addBox('led_warm', 0.28, 0.1, 0.72, 0, 5.76, 1.25);
  return c.build('street_lamp', 2, 6.2);
}

function buildCityTree(): FabricPrototype {
  const c = new MeshBatchCollector();
  // Clean architectural granite planter curb with soil bed
  c.addBox('granite_light', 2.35, 0.52, 2.35, 0, 0.26, 0, { solid: true });
  c.addBox('granite_dark', 1.85, 0.1, 1.85, 0, 0.52, 0);
  // Gently tapered trunk + two angled primary limbs
  c.addCyl('wood_weathered', 0.17, 0.28, 3.05, 0, 1.98, 0, 8, true);
  c.addBox('wood_weathered', 0.14, 1.15, 0.14, 0.34, 3.25, 0.12, { rz: -0.58 });
  c.addBox('wood_weathered', 0.13, 1.05, 0.13, -0.3, 3.18, -0.18, { rz: 0.52, rx: -0.25 });
  // Sculpted organic multi-lobe foliage crown (soft octagonal tiers, no harsh cubes)
  c.addCyl('foliage', 1.45, 1.88, 1.15, 0, 3.92, 0, 10);
  c.addCyl('foliage', 1.72, 1.38, 1.05, 0.58, 4.35, 0.22, 9);
  c.addCyl('foliage', 1.52, 1.22, 0.98, -0.56, 4.22, -0.34, 9);
  c.addCyl('foliage', 1.18, 1.58, 1.02, 0.05, 5.18, -0.04, 10);
  c.addCyl('foliage', 0.52, 1.12, 0.72, 0, 5.88, 0, 9);
  return c.build('city_tree', 3, 6.4);
}

function buildPlazaBench(): FabricPrototype {
  const c = new MeshBatchCollector();
  c.addBox('granite_dark', 0.24, 0.42, 0.62, -1.0, 0.21, 0, { solid: true });
  c.addBox('granite_dark', 0.24, 0.42, 0.62, 1.0, 0.21, 0, { solid: true });
  c.addBox('wood_warm', 2.6, 0.1, 0.72, 0, 0.47, 0, { solid: true });
  c.addBox('wood_warm', 2.6, 0.38, 0.09, 0, 0.76, -0.32);
  return c.build('plaza_bench', 2, 1.0);
}

// =========================================================================
// PERIMETER CITY WALL & 4 GRAND CITY GATES (سور وبوابات المدينة)
// =========================================================================

function buildCityWallsAndGates(
  wallGroup: THREE.Group,
  matLib: BuildingMaterialLibrary,
  isSoftwareGl: boolean,
  sampleGroundY: (x: number, z: number) => number,
): {
  segments: WallSegmentRecord[];
  wallDoors: WorldDoorEntry[];
  gates: CityGateInfo[];
} {
  const segments: WallSegmentRecord[] = [];
  const wallDoors: WorldDoorEntry[] = [];
  const gates: CityGateInfo[] = [];

  const H = 13.5;
  const T = 5.4;
  const half = CITY_WALL_HALF;
  const ch = CITY_WALL_CHAMFER;
  const straightEnd = half - ch; // 275m
  const gateHalf = CITY_GATE_OPENING_W * 0.5; // 9m

  // Collect raw local-space boxes to merge into ONE single wall geometry per material per city (ultra fast!)
  const makeWallMeshForCity = (city: CityDefinition) => {
    const col = new MeshBatchCollector();
    const baseGy = sampleGroundY(city.centerX, city.centerZ);

    const addWallSpan = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      height = H,
      thick = T,
    ) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const rotY = -Math.atan2(dz, dx); // +X local runs along span
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);

      // Build visual span in local space transformed to city space
      const pushRotatedBox = (
        mat: BuildingMaterialKey,
        bw: number,
        bh: number,
        bd: number,
        lx: number,
        ly: number,
        lz: number,
      ) => {
        const wx = cx + lx * cosY + lz * sinY;
        const wz = cz - lx * sinY + lz * cosY;
        col.addBox(mat, bw, bh, bd, wx, ly, wz, { ry: rotY });
      };

      // Deep grounded foundation (-1.5m into terrain so zero gaps!)
      pushRotatedBox('granite_dark', len + 0.6, 3.2, thick + 1.4, 0, 0.1, 0);
      // Main concrete/stone fortified curtain wall
      pushRotatedBox('concrete_raw', len, height, thick, 0, height * 0.5, 0);
      // Upper parapet & metal gunmetal coping band
      pushRotatedBox('granite_dark', len + 0.2, 1.35, thick + 0.7, 0, height + 0.65, 0);
      pushRotatedBox('metal_gunmetal', len + 0.2, 0.35, thick + 0.9, 0, height + 1.45, 0);
      // Recessed subtle night-time architectural LED runner strip
      pushRotatedBox('led_warm', len - 1.2, 0.18, thick + 0.16, 0, height - 1.2, 0);

      // Architectural exterior buttresses & battlement merlons every ~28m
      const count = Math.max(1, Math.floor(len / 28));
      for (let i = 1; i < count; i++) {
        const lx = -len * 0.5 + (i / count) * len;
        pushRotatedBox('granite_light', 2.4, height + 0.8, thick + 1.8, lx, (height + 0.8) * 0.5, 0);
      }

      segments.push({
        cx: city.centerX + cx,
        cz: city.centerZ + cz,
        y: baseGy,
        rotY,
        cosY,
        sinY,
        halfLen: len * 0.5 + 0.5,
        halfThick: thick * 0.5 + 0.7,
        height: height + 1.6,
        boundingRadius: len * 0.5 + thick + 2,
      });
    };

    const addWatchtower = (tx: number, tz: number, tw = 11.2, th = 21.5) => {
      col.addBox('granite_dark', tw + 1.2, 4.0, tw + 1.2, tx, 0.5, tz);
      col.addBox('concrete_raw', tw, th, tw, tx, th * 0.5, tz);
      col.addBox('metal_gunmetal', tw + 1.4, 1.2, tw + 1.4, tx, th + 0.4, tz);
      col.addBox('glass_dark', tw - 2.0, 2.8, tw + 0.2, tx, th - 2.6, tz);
      col.addBox('glass_dark', tw + 0.2, 2.8, tw - 2.0, tx, th - 2.6, tz);
      col.addBox('led_cyan', tw + 0.5, 0.18, tw + 0.5, tx, th - 0.6, tz);

      segments.push({
        cx: city.centerX + tx,
        cz: city.centerZ + tz,
        y: baseGy,
        rotY: 0,
        cosY: 1,
        sinY: 0,
        halfLen: tw * 0.5 + 0.4,
        halfThick: tw * 0.5 + 0.4,
        height: th + 1.2,
        boundingRadius: tw,
      });
    };

    const addGrandGate = (
      dir: CityGateInfo['dir'],
      nameAr: string,
      gx: number,
      gz: number,
      rotY: number,
    ) => {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const pBox = (
        mat: BuildingMaterialKey,
        bw: number,
        bh: number,
        bd: number,
        lx: number,
        ly: number,
        lz: number,
      ) => {
        const wx = gx + lx * cosY + lz * sinY;
        const wz = gz - lx * sinY + lz * cosY;
        col.addBox(mat, bw, bh, bd, wx, ly, wz, { ry: rotY });
      };

      const towerH = 24.5;
      const towerW = 10.6;
      const towerD = 12.2;
      const sideX = gateHalf + towerW * 0.5;

      // Twin monumental gatehouse towers flanking the wide 18m clear roadway arch!
      for (const sx of [-1, 1] as const) {
        pBox('granite_dark', towerW + 1.2, 4.2, towerD + 1.2, sx * sideX, 0.6, 0);
        pBox('marble_dark', towerW, towerH, towerD, sx * sideX, towerH * 0.5, 0);
        pBox('metal_gold', towerW + 0.8, 0.45, towerD + 0.8, sx * sideX, towerH * 0.62, 0);
        pBox('glass_blue', towerW - 2.4, 3.6, towerD + 0.2, sx * sideX, towerH - 3.6, 0);
        pBox('metal_gunmetal', towerW + 1.4, 1.3, towerD + 1.4, sx * sideX, towerH + 0.45, 0);
        pBox('led_cyan', towerW + 0.35, 0.22, towerD + 0.35, sx * sideX, towerH - 1.1, 0);

        segments.push({
          cx: city.centerX + gx + sx * sideX * cosY,
          cz: city.centerZ + gz - sx * sideX * sinY,
          y: baseGy,
          rotY,
          cosY,
          sinY,
          halfLen: towerW * 0.5 + 0.3,
          halfThick: towerD * 0.5 + 0.3,
          height: towerH + 1.0,
          boundingRadius: 11,
        });
      }

      // Grand monumental overhead bridge lintel spanning clearly ABOVE the 18m roadway (y >= 11.2m)
      pBox('marble_dark', CITY_GATE_OPENING_W + 4.0, 5.4, 9.6, 0, CITY_GATE_HEIGHT + 2.7, 0);
      pBox('metal_gold', CITY_GATE_OPENING_W + 4.6, 0.42, 10.2, 0, CITY_GATE_HEIGHT + 0.15, 0);
      pBox('metal_gold', CITY_GATE_OPENING_W + 4.6, 0.42, 10.2, 0, CITY_GATE_HEIGHT + 5.4, 0);
      pBox('led_cyan', CITY_GATE_OPENING_W + 2.2, 0.24, 9.9, 0, CITY_GATE_HEIGHT + 2.8, 0);
      // Glowing crest emblem above the gate arch
      pBox('metal_gold', 5.2, 5.2, 0.65, 0, CITY_GATE_HEIGHT + 7.2, 0);
      pBox('led_cyan', 3.4, 3.4, 0.85, 0, CITY_GATE_HEIGHT + 7.2, 0);

      gates.push({
        id: `${city.id}_gate_${dir}`,
        cityId: city.id,
        dir,
        nameAr,
        x: city.centerX + gx,
        y: baseGy,
        z: city.centerZ + gz,
        rotY,
      });

      // Giant animated double armored sliding city gate doors!
      wallDoors.push({
        id: `${city.id}_gate_door_${dir}`,
        cityId: city.id,
        x: city.centerX + gx,
        yBottom: baseGy,
        z: city.centerZ + gz,
        rotY,
        cosY,
        sinY,
        width: CITY_GATE_OPENING_W,
        height: CITY_GATE_HEIGHT - 0.15,
        thickness: 0.95,
        axis: 'x',
        style: 'city_gate',
        isGate: true,
        triggerRadius: 15.0,
        closeRadius: 21.0,
      });
    };

    // 4 Cardinal walls split cleanly around the 4 Grand Gates
    // North (-Z)
    addWallSpan(-straightEnd, -half, -gateHalf - 10.6, -half);
    addWallSpan(gateHalf + 10.6, -half, straightEnd, -half);
    addGrandGate('north', `بوابة الشمال - ${city.nameAr}`, 0, -half, 0);

    // South (+Z)
    addWallSpan(-straightEnd, half, -gateHalf - 10.6, half);
    addWallSpan(gateHalf + 10.6, half, straightEnd, half);
    addGrandGate('south', `بوابة الجنوب - ${city.nameAr}`, 0, half, Math.PI);

    // East (+X)
    addWallSpan(half, -straightEnd, half, -gateHalf - 10.6);
    addWallSpan(half, gateHalf + 10.6, half, straightEnd);
    addGrandGate('east', `بوابة الشرق - ${city.nameAr}`, half, 0, Math.PI * 0.5);

    // West (-X)
    addWallSpan(-half, -straightEnd, -half, -gateHalf - 10.6);
    addWallSpan(-half, gateHalf + 10.6, -half, straightEnd);
    addGrandGate('west', `بوابة الغرب - ${city.nameAr}`, -half, 0, -Math.PI * 0.5);

    // 4 Octagonal Chamfered Corner Wall Turns (منعطفات السور) + 8 Massive Corner Bastion Towers
    addWallSpan(-half, -straightEnd, -straightEnd, -half);
    addWallSpan(straightEnd, -half, half, -straightEnd);
    addWallSpan(half, straightEnd, straightEnd, half);
    addWallSpan(-straightEnd, half, -half, straightEnd);

    const corners: Array<[number, number]> = [
      [-straightEnd, -half],
      [-half, -straightEnd],
      [straightEnd, -half],
      [half, -straightEnd],
      [half, straightEnd],
      [straightEnd, half],
      [-straightEnd, half],
      [-half, straightEnd],
    ];
    for (const [cx, cz] of corners) {
      addWatchtower(cx, cz, 12.6, 22.0);
    }

    // Mid-wall watchtowers
    for (const off of [-145, 145]) {
      addWatchtower(off, -half, 9.6, 18.5);
      addWatchtower(off, half, 9.6, 18.5);
      addWatchtower(half, off, 9.6, 18.5);
      addWatchtower(-half, off, 9.6, 18.5);
    }

    const cityWallObj = new THREE.Group();
    cityWallObj.name = `city_wall_${city.id}`;
    cityWallObj.position.set(city.centerX, baseGy, city.centerZ);

    const proto = col.build('row_shopfront', half * 1.5, 26);
    for (const bucket of proto.buckets) {
      const m = new THREE.Mesh(bucket.geometry, matLib.materials[bucket.materialKey]);
      m.castShadow = !isSoftwareGl && bucket.castShadow;
      m.receiveShadow = bucket.receiveShadow;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      cityWallObj.add(m);
    }
    wallGroup.add(cityWallObj);
  };

  for (const city of CITY_DEFINITIONS) {
    makeWallMeshForCity(city);
  }

  return { segments, wallDoors, gates };
}

function hashVal(a: number, b: number, s: number): number {
  let h = (a * 374761393 + b * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const FABRIC_WALL_TINTS = ['#ffffff', '#f5ede2', '#e4ecf5', '#eee9df', '#dedbd6', '#eae3ee'] as const;
const FABRIC_GLASS_TINTS = ['#dce8f5', '#f2e4ce', '#c9dfeb', '#d8e0ef'] as const;

export function buildRealCityDistricts(
  scene: THREE.Scene,
  matLib: BuildingMaterialLibrary,
  isSoftwareGl: boolean,
  sampleGroundY: (x: number, z: number) => number,
): RealCityDistrictsSystem {
  const group = new THREE.Group();
  group.name = 'karins_real_city_districts';
  const wallGroup = new THREE.Group();
  wallGroup.name = 'karins_city_walls';
  scene.add(group);
  scene.add(wallGroup);

  const prototypes: Record<UrbanFabricTypeId, FabricPrototype> = {
    row_shopfront: buildRowShopfront(),
    row_townhouse: buildRowTownhouse(),
    row_arcade: buildRowArcade(),
    corner_turn_block: buildCornerTurnBlock(),
    alley_arch_bridge: buildAlleyArchBridge(),
    street_lamp: buildStreetLamp(),
    city_tree: buildCityTree(),
    plaza_bench: buildPlazaBench(),
  };

  const placed: PlacedFabricInstance[] = [];
  let attachedBlocks = 0;
  let cornerTurns = 0;
  let alleyBridges = 0;
  let streetProps = 0;

  const pushInst = (
    cityId: CityId,
    typeId: UrbanFabricTypeId,
    wx: number,
    wz: number,
    rotY: number,
    scale = 1,
    seed = 1,
  ) => {
    const gy = sampleGroundY(wx, wz);
    const proto = prototypes[typeId];
    const hW = Math.floor(hashVal(Math.round(wx), Math.round(wz), seed) * FABRIC_WALL_TINTS.length);
    const hG = Math.floor(hashVal(Math.round(wx), Math.round(wz), seed + 97) * FABRIC_GLASS_TINTS.length);
    placed.push({
      id: `${cityId}_${typeId}_${Math.round(wx)}_${Math.round(wz)}_${seed}`,
      cityId,
      typeId,
      x: wx,
      y: gy,
      z: wz,
      rotY,
      cosY: Math.cos(rotY),
      sinY: Math.sin(rotY),
      scale,
      boundingRadius: proto.boundingRadius * scale,
      wallTint: new THREE.Color(FABRIC_WALL_TINTS[hW]),
      glassTint: new THREE.Color(FABRIC_GLASS_TINTS[hG]),
      ledTint: new THREE.Color('#fff1d1'),
    });
  };

  // Populate every city with dense attached rows, chamfered corner turns, narrow alleys & streetscapes!
  CITY_DEFINITIONS.forEach((city, cIdx) => {
    // A. Attached contiguous outer-ring & mid-ring row blocks along major streets & avenues (leaving ±100m roads & central plaza wide open!)
    const rowBlocksX = [-250, -150, 150, 250];
    const rowBlocksZ = [-250, -150, -50, 50, 150, 250];
    const innerEdge = 32; // Keep inside blocks clean of overlapping hero buildings

    // Outer perimeter continuous attached shophouse/townhouse boulevard strips just inside the city walls (±296m)
    const ringLines = [-296, 296];
    const stripCoords = [-212, -196, -180, -164, -148, -132, -72, -56, -40, 40, 56, 72, 132, 148, 164, 180, 196, 212];
    for (const rz of ringLines) {
      const faceCenterRot = rz > 0 ? Math.PI : 0;
      stripCoords.forEach((sx, i) => {
        const pick: UrbanFabricTypeId =
          i % 3 === 0 ? 'row_shopfront' : i % 3 === 1 ? 'row_townhouse' : 'row_arcade';
        const wStep = pick === 'row_townhouse' ? 14 : pick === 'row_arcade' ? 18 : 16;
        // Nudge along row strictly for zero gap while preserving 16m cadence
        pushInst(city.id, pick, city.centerX + sx, city.centerZ + rz, faceCenterRot, 16 / wStep, 11 + i + cIdx * 7);
        attachedBlocks++;
      });
      // Alley arch bridge connecting strip across narrow side street around ±116 and ±164
      for (const ax of [-224, -124, -24, 24, 124, 224]) {
        if (Math.abs(ax) < innerEdge) continue;
        pushInst(city.id, 'alley_arch_bridge', city.centerX + ax, city.centerZ + rz + (rz > 0 ? -12 : 12), Math.PI * 0.5, 1, 41 + cIdx);
        alleyBridges++;
      }
    }

    for (const rx of ringLines) {
      const faceCenterRot = rx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      stripCoords.forEach((sz, i) => {
        if (city.id === 'iron_harbor' && rx > 0 && sz > 10 && sz < 95) return; // keep harbor sightline clear
        const pick: UrbanFabricTypeId =
          i % 3 === 0 ? 'row_townhouse' : i % 3 === 1 ? 'row_shopfront' : 'row_arcade';
        const wStep = pick === 'row_townhouse' ? 14 : pick === 'row_arcade' ? 18 : 16;
        pushInst(city.id, pick, city.centerX + rx, city.centerZ + sz, faceCenterRot, 16 / wStep, 23 + i + cIdx * 13);
        attachedBlocks++;
      });
    }

    // B. Mid-city attached row strips running along the Z=±100 and X=±100 avenues (creating real streets & narrow 6m alleys!)
    for (const bx of rowBlocksX) {
      for (const bz of rowBlocksZ) {
        // Reserve district centers & Hunters' Guild square
        if (city.id === 'iron_harbor' && bx >= 0 && bx <= 100 && bz >= 0 && bz <= 100) continue;
        if (Math.abs(bx) === 150 && Math.abs(bz) === 50) continue;

        // Chamfered L-corner turn building wrapping intersection edge!
        const sx = bx >= 0 ? -1 : 1;
        const sz = bz >= 0 ? -1 : 1;
        const cx = city.centerX + bx + sx * 39;
        const cz = city.centerZ + bz + sz * 39;
        if (Math.hypot(bx, bz) <= 290) {
          const turnRot =
            sx > 0 && sz > 0 ? 0 : sx < 0 && sz > 0 ? -Math.PI * 0.5 : sx < 0 && sz < 0 ? Math.PI : Math.PI * 0.5;
          pushInst(city.id, 'corner_turn_block', cx, cz, turnRot, 0.92, 57 + cIdx);
          cornerTurns++;
        }

        // Attached row pair hugging the outer curb of outer blocks (framing a crisp alley behind ±229m buildings)
        if (Math.abs(bx) === 250 || Math.abs(bz) === 250) {
          if (Math.hypot(bx, bz) > 295) continue;
          const rot = Math.abs(bx) === 250 ? (bx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) : bz > 0 ? Math.PI : 0;
          const ox = Math.abs(bx) === 250 ? (bx > 0 ? 266 : -266) : bx;
          const oz = Math.abs(bz) === 250 ? (bz > 0 ? 266 : -266) : bz;
          pushInst(city.id, 'row_shopfront', city.centerX + ox, city.centerZ + oz, rot, 1.0, 61 + cIdx);
          attachedBlocks++;
        }
      }
    }

    // C. Narrow urban alley arches & mid-city corner turns near spawn avenues (framing dramatic street bends right around the player!)
    const heroCorners: Array<[number, number, number]> = [
      [-100, -100, 0],
      [100, -100, -Math.PI * 0.5],
      [100, 100, Math.PI],
      [-100, 100, Math.PI * 0.5],
    ];
    for (const [hx, hz, rot] of heroCorners) {
      if (city.id === 'iron_harbor' && hx > 0 && hz > 0) continue;
      pushInst(city.id, 'alley_arch_bridge', city.centerX + hx, city.centerZ + hz, rot, 1.0, 79 + cIdx);
      alleyBridges++;
    }

    // Attached row alley strips directly inside Karin Central & sister cities framing narrow alleys between outer buildings!
    const nearAlleyX = [-50, 50];
    for (const ax of nearAlleyX) {
      pushInst(city.id, 'alley_arch_bridge', city.centerX + ax, city.centerZ - 50, 0, 1.0, 83 + cIdx);
      alleyBridges++;
      if (!(city.id === 'iron_harbor' && ax > 0)) {
        pushInst(city.id, 'alley_arch_bridge', city.centerX + ax, city.centerZ + 50, 0, 1.0, 89 + cIdx);
        alleyBridges++;
      }
    }

    // D. Streetscape Props: Lamps, Shade Trees, & Plaza Benches
    // Main cardinal avenue streetlamps every 40m all the way to the 4 Grand City Gates!
    for (let d = 28; d <= 318; d += 40) {
      // North/South boulevard
      pushInst(city.id, 'street_lamp', city.centerX - 8.2, city.centerZ - d, Math.PI * 0.5, 1, 101);
      pushInst(city.id, 'street_lamp', city.centerX + 8.2, city.centerZ - d, -Math.PI * 0.5, 1, 101);
      pushInst(city.id, 'street_lamp', city.centerX - 8.2, city.centerZ + d, Math.PI * 0.5, 1, 101);
      pushInst(city.id, 'street_lamp', city.centerX + 8.2, city.centerZ + d, -Math.PI * 0.5, 1, 101);
      // East/West boulevard
      pushInst(city.id, 'street_lamp', city.centerX - d, city.centerZ - 8.2, 0, 1, 103);
      pushInst(city.id, 'street_lamp', city.centerX - d, city.centerZ + 8.2, Math.PI, 1, 103);
      pushInst(city.id, 'street_lamp', city.centerX + d, city.centerZ - 8.2, 0, 1, 103);
      pushInst(city.id, 'street_lamp', city.centerX + d, city.centerZ + 8.2, Math.PI, 1, 103);
      streetProps += 8;
    }

    // Central Plaza ring of shade trees & modern benches (clean sightlines around spawn!)
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      pushInst(city.id, 'city_tree', city.centerX + Math.cos(ang) * 14.5, city.centerZ + Math.sin(ang) * 14.5, ang, 1.0, 200 + i);
      if (i % 2 === 0) {
        pushInst(city.id, 'plaza_bench', city.centerX + Math.cos(ang) * 10.8, city.centerZ + Math.sin(ang) * 10.8, -ang + Math.PI * 0.5, 1.0, 250 + i);
        streetProps++;
      }
      streetProps++;
    }

    // Street trees along mid-city avenues
    for (let d = 58; d <= 260; d += 68) {
      pushInst(city.id, 'city_tree', city.centerX - 10.5, city.centerZ - d, 0, 0.95, 301);
      pushInst(city.id, 'city_tree', city.centerX + 10.5, city.centerZ + d, 0, 0.95, 303);
      pushInst(city.id, 'city_tree', city.centerX - d, city.centerZ + 10.5, 0, 0.95, 305);
      pushInst(city.id, 'city_tree', city.centerX + d, city.centerZ - 10.5, 0, 0.95, 307);
      streetProps += 4;
    }
  });

  // Build InstancedMeshes grouped by fabric type & material bucket
  const allInstMeshes: THREE.InstancedMesh[] = [];
  const byTypeMap = new Map<UrbanFabricTypeId, PlacedFabricInstance[]>();
  (Object.keys(prototypes) as UrbanFabricTypeId[]).forEach((k) => byTypeMap.set(k, []));
  for (const it of placed) byTypeMap.get(it.typeId)!.push(it);

  for (const [tid, list] of byTypeMap) {
    if (list.length === 0) continue;
    const proto = prototypes[tid];
    for (const bucket of proto.buckets) {
      const mat = matLib.materials[bucket.materialKey];
      const mesh = new THREE.InstancedMesh(bucket.geometry, mat, list.length);
      mesh.castShadow = !isSoftwareGl && bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      mesh.frustumCulled = false;
      mesh.name = `fabric_${tid}_${bucket.materialKey}`;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        _pos.set(it.x, it.y, it.z);
        _quat.setFromAxisAngle(_yAxis, it.rotY);
        _scale.set(it.scale, it.scale, it.scale);
        _mat4.compose(_pos, _quat, _scale);
        mesh.setMatrixAt(i, _mat4);
        const col = bucket.materialKey.startsWith('glass_')
          ? it.glassTint
          : bucket.materialKey.startsWith('led_')
            ? it.ledTint
            : it.wallTint;
        mesh.setColorAt(i, col);
      }
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
      allInstMeshes.push(mesh);
    }
  }

  // Build monumental Perimeter City Walls & 4 Grand Gates for all 3 cities!
  const { segments: wallSegments, wallDoors, gates } = buildCityWallsAndGates(
    wallGroup,
    matLib,
    isSoftwareGl,
    sampleGroundY,
  );

  // Spatial bucket index (100m cells) for ultra-fast collision & walkable queries
  const cellIndex = new Map<string, PlacedFabricInstance[]>();
  const cKey = (cx: number, cz: number) => `${cx},${cz}`;
  for (const it of placed) {
    const k = cKey(Math.floor(it.x / 100), Math.floor(it.z / 100));
    let arr = cellIndex.get(k);
    if (!arr) {
      arr = [];
      cellIndex.set(k, arr);
    }
    arr.push(it);
  }

  const getFabricDoors = (): WorldDoorEntry[] => {
    const out: WorldDoorEntry[] = [];
    for (const it of placed) {
      const proto = prototypes[it.typeId];
      for (let i = 0; i < proto.doors.length; i++) {
        const d = proto.doors[i];
        const wx = it.x + (d.x * it.cosY + d.z * it.sinY) * it.scale;
        const wz = it.z + (-d.x * it.sinY + d.z * it.cosY) * it.scale;
        out.push({
          id: `${it.id}_d${i}`,
          cityId: it.cityId,
          x: wx,
          yBottom: it.y + d.yBottom * it.scale,
          z: wz,
          rotY: it.rotY,
          cosY: it.cosY,
          sinY: it.sinY,
          width: d.width * it.scale,
          height: d.height * it.scale,
          thickness: d.thickness * it.scale,
          axis: d.axis,
          style: d.style,
          triggerRadius: 3.1,
          closeRadius: 4.8,
        });
      }
    }
    return out;
  };

  const resolveCollision = (pos: THREE.Vector3, radius: number): void => {
    // 1. Attached urban fabric & street props
    const cx = Math.floor(pos.x / 100);
    const cz = Math.floor(pos.z / 100);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = cellIndex.get(cKey(cx + dx, cz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const relX = pos.x - b.x;
          const relZ = pos.z - b.z;
          const maxR = b.boundingRadius + radius;
          if (relX * relX + relZ * relZ > maxR * maxR) continue;
          const proto = prototypes[b.typeId];
          if (proto.solids.length === 0) continue;

          let lx = (relX * b.cosY - relZ * b.sinY) / b.scale;
          let lz = (relX * b.sinY + relZ * b.cosY) / b.scale;
          const ly = (pos.y - b.y) / b.scale;
          const lr = radius / b.scale;
          let pushed = false;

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
                const penL = lx - box.minX + lr;
                const penR = box.maxX - lx + lr;
                const penB = lz - box.minZ + lr;
                const penF = box.maxZ - lz + lr;
                const m = Math.min(penL, penR, penB, penF);
                if (m === penL) lx = box.minX - lr;
                else if (m === penR) lx = box.maxX + lr;
                else if (m === penB) lz = box.minZ - lr;
                else lz = box.maxZ + lr;
              }
              pushed = true;
            }
          }
          if (pushed) {
            pos.x = b.x + (lx * b.cosY + lz * b.sinY) * b.scale;
            pos.z = b.z + (-lx * b.sinY + lz * b.cosY) * b.scale;
          }
        }
      }
    }

    // 2. Monumental perimeter city wall segments & gatehouse towers (rotated local-space AABB!)
    for (let i = 0; i < wallSegments.length; i++) {
      const seg = wallSegments[i];
      const relX = pos.x - seg.cx;
      const relZ = pos.z - seg.cz;
      const maxR = seg.boundingRadius + radius;
      if (relX * relX + relZ * relZ > maxR * maxR) continue;
      if (pos.y > seg.y + seg.height) continue;

      let lx = relX * seg.cosY - relZ * seg.sinY;
      let lz = relX * seg.sinY + relZ * seg.cosY;
      const clampX = Math.max(-seg.halfLen, Math.min(seg.halfLen, lx));
      const clampZ = Math.max(-seg.halfThick, Math.min(seg.halfThick, lz));
      const ddx = lx - clampX;
      const ddz = lz - clampZ;
      const distSq = ddx * ddx + ddz * ddz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          lx += (ddx / dist) * push;
          lz += (ddz / dist) * push;
        } else {
          if (seg.halfThick - Math.abs(lz) <= seg.halfLen - Math.abs(lx)) {
            lz = lz >= 0 ? seg.halfThick + radius : -seg.halfThick - radius;
          } else {
            lx = lx >= 0 ? seg.halfLen + radius : -seg.halfLen - radius;
          }
        }
        pos.x = seg.cx + (lx * seg.cosY + lz * seg.sinY);
        pos.z = seg.cz + (-lx * seg.sinY + lz * seg.cosY);
      }
    }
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
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = cellIndex.get(cKey(cx + dx, cz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const wx = x - b.x;
          const wz = z - b.z;
          if (wx * wx + wz * wz > b.boundingRadius * b.boundingRadius) continue;
          const proto = prototypes[b.typeId];
          if (proto.slabs.length === 0) continue;
          const lx = (wx * b.cosY - wz * b.sinY) / b.scale;
          const lz = (wx * b.sinY + wz * b.cosY) / b.scale;
          for (let s = 0; s < proto.slabs.length; s++) {
            const sl = proto.slabs[s];
            if (lx >= sl.minX - 0.1 && lx <= sl.maxX + 0.1 && lz >= sl.minZ - 0.1 && lz <= sl.maxZ + 0.1) {
              const topY = b.y + sl.topY * b.scale;
              if (topY <= currentY + 0.36 && topY > bestY) {
                bestY = topY;
              }
            }
          }
        }
      }
    }
    return bestY;
  };

  const updateVisibility = (cameraPos: THREE.Vector3): void => {
    // Only render city wall mesh for cities within 950m (keeps GPU free in distant cities)
    for (const child of wallGroup.children) {
      const d = Math.hypot(child.position.x - cameraPos.x, child.position.z - cameraPos.z);
      child.visible = d <= 1050;
    }
  };

  return {
    group,
    wallGroup,
    fabricInstances: placed,
    wallDoors,
    gates,
    getFabricDoors,
    resolveCollision,
    getWalkableHeight,
    updateVisibility,
    getStats: () => ({
      attachedBlocks,
      cornerTurns,
      alleyBridges,
      streetProps,
      wallSegments: wallSegments.length,
      cityGates: gates.length,
      cityWallHalfMeters: CITY_WALL_HALF,
    }),
    dispose: () => {
      for (const m of allInstMeshes) {
        group.remove(m);
        m.dispose();
      }
      wallGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      wallGroup.clear();
      Object.values(prototypes).forEach((p) => p.dispose());
      scene.remove(group);
      scene.remove(wallGroup);
    },
  };
}
