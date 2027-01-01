import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BuildingMaterialKey } from './buildingMaterials';

/**
 * 8 Distinct Modern Architectural Building Prototypes for KARINS Open World.
 *
 * Key properties enforced on EVERY prototype:
 * - Exterior: High-detail multi-part architecture matching the user's reference sheets
 *   (glass curtain walls, concrete blocks, coursed sandstone/granite, brushed/perforated
 *   metals, warm wood slat soffits/louvers, gold-veined Carrara marble, brick screens,
 *   cantilevered canopies, linear LED edge lighting, glass railings, roof terraces).
 * - Interior: COMPLETELY HOLLOW & EMPTY structural shell (bare floor slabs, bare columns,
 *   open wide doorways, interior stairs, zero furniture or decor — ready for Phase 3 interiors).
 * - Stairs: Both exterior and interior stair flights with stringers, treads, handrails,
 *   and exact sloped walkable ramp data so the player smoothly climbs to upper floors & roofs.
 * - Grounding: Foundation plinth extends -0.55m beneath y=0 so nothing ever floats on slopes.
 * - Performance: All local meshes merge into 1 BufferGeometry per material bucket so every
 *   building type renders all its copies across all cities via THREE.InstancedMesh.
 */

export type ModernBuildingTypeId =
  | 'atelier_marble_pavilion'
  | 'aurelia_sandstone_academy'
  | 'meridian_brick_mall'
  | 'city_concrete_hospital'
  | 'nexus_basalt_office'
  | 'aurelian_gold_hotel'
  | 'iron_oak_workshop'
  | 'nova_glass_tower';

export interface LocalSolidBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface LocalWalkSlab {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

export interface LocalWalkRamp {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  yAtMin: number;
  yAtMax: number;
}

export type DoorStyle = 'glass_sliding' | 'wood_double' | 'metal_double' | 'bronze_grand';

export interface LocalDoorSlot {
  x: number;
  yBottom: number;
  z: number;
  width: number;
  height: number;
  thickness: number;
  axis: 'x' | 'z';
  style: DoorStyle;
}

export interface ModernBuildingPrototype {
  id: ModernBuildingTypeId;
  nameAr: string;
  materialTagAr: string;
  footprintW: number;
  footprintD: number;
  height: number;
  buckets: Array<{
    materialKey: BuildingMaterialKey;
    geometry: THREE.BufferGeometry;
    castShadow: boolean;
    receiveShadow: boolean;
  }>;
  solids: LocalSolidBox[];
  slabs: LocalWalkSlab[];
  ramps: LocalWalkRamp[];
  doors: LocalDoorSlot[];
  dispose: () => void;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);

function isGlassOrLed(key: BuildingMaterialKey): boolean {
  return key.startsWith('glass_') || key.startsWith('led_');
}

function applyBoxWorldUVs(geo: THREE.BufferGeometry, uvScale: number): void {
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
    if (ny >= nx && ny >= nz) {
      uv.setXY(i, x * uvScale, z * uvScale);
    } else if (nx >= ny && nx >= nz) {
      uv.setXY(i, z * uvScale, y * uvScale);
    } else {
      uv.setXY(i, x * uvScale, y * uvScale);
    }
  }
  uv.needsUpdate = true;
}

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Remove extraneous attributes so mergeGeometries never fails
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

class BuildingCollector {
  private readonly rawBuckets = new Map<BuildingMaterialKey, THREE.BufferGeometry[]>();
  readonly solids: LocalSolidBox[] = [];
  readonly slabs: LocalWalkSlab[] = [];
  readonly ramps: LocalWalkRamp[] = [];
  readonly doors: LocalDoorSlot[] = [];

  private pushGeo(key: BuildingMaterialKey, g: THREE.BufferGeometry): void {
    let arr = this.rawBuckets.get(key);
    if (!arr) {
      arr = [];
      this.rawBuckets.set(key, arr);
    }
    arr.push(normalizeForMerge(g));
  }

  /** Adds a world-UV-scaled box centered at (x, y, z). */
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
    const uvScale = opts?.uvScale ?? (key.startsWith('glass_') ? 0.16 : 0.22);
    applyBoxWorldUVs(g, uvScale);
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
    this.pushGeo(key, g);
    g.dispose();

    const noRot = !opts?.rx && !opts?.ry && !opts?.rz;
    const isAutoSolidGlass =
      noRot &&
      opts?.solid !== false &&
      key.startsWith('glass_') &&
      h >= 1.4 &&
      (w >= 1.4 || d >= 1.4);

    if (noRot && (opts?.solid || isAutoSolidGlass)) {
      // Pad thin walls (like 0.24m glass curtain walls) to >= 0.62m in collision space to prevent sprint tunneling
      const colW = h >= 1.2 && w < 0.62 ? 0.62 : w;
      const colD = h >= 1.2 && d < 0.62 ? 0.62 : d;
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

  /**
   * Adds a solid foundation plinth with walkable top AND an unobstructed recessed channel
   * for the +Z entry steps so characters cannot clip through thresholds on any side
   * while climbing up the front steps cleanly.
   */
  addPlinth(
    key: BuildingMaterialKey,
    w: number,
    h: number,
    d: number,
    x: number,
    yCenter: number,
    z: number,
    entry: { cx: number; width: number; zBack: number },
    uvScale = 0.16,
  ): void {
    this.addBox(key, w, h, d, x, yCenter, z, { walkableTop: true, uvScale });
    const minX = x - w * 0.5;
    const maxX = x + w * 0.5;
    const minY = yCenter - h * 0.5;
    const maxY = yCenter + h * 0.5;
    const minZ = z - d * 0.5;
    const maxZ = z + d * 0.5;
    const gapMinX = entry.cx - entry.width * 0.5;
    const gapMaxX = entry.cx + entry.width * 0.5;
    const splitZ = Math.min(maxZ, entry.zBack - 0.15);

    if (splitZ > minZ + 0.1) {
      this.solids.push({ minX, maxX, minY, maxY, minZ, maxZ: splitZ });
    }
    if (maxZ > splitZ + 0.05) {
      if (gapMinX > minX + 0.1) {
        this.solids.push({ minX, maxX: gapMinX, minY, maxY, minZ: splitZ, maxZ });
      }
      if (maxX > gapMaxX + 0.1) {
        this.solids.push({ minX: gapMaxX, maxX, minY, maxY, minZ: splitZ, maxZ });
      }
    }
  }

  /**
   * Builds a walkable upper floor or roof slab WITH a real open rectangular stairwell
   * cutout so interior staircases rise openly into the upper floor without any ceiling blocking them!
   */
  addSlabWithCutout(
    key: BuildingMaterialKey,
    w: number,
    h: number,
    d: number,
    cx: number,
    yCenter: number,
    cz: number,
    cutout: { minX: number; maxX: number; minZ: number; maxZ: number },
    uvScale = 0.22,
  ): void {
    const sMinX = cx - w * 0.5;
    const sMaxX = cx + w * 0.5;
    const sMinZ = cz - d * 0.5;
    const sMaxZ = cz + d * 0.5;

    const cMinX = Math.max(sMinX, Math.min(sMaxX, cutout.minX));
    const cMaxX = Math.max(sMinX, Math.min(sMaxX, cutout.maxX));
    const cMinZ = Math.max(sMinZ, Math.min(sMaxZ, cutout.minZ));
    const cMaxZ = Math.max(sMinZ, Math.min(sMaxZ, cutout.maxZ));

    if (cMaxX <= cMinX + 0.1 || cMaxZ <= cMinZ + 0.1) {
      this.addBox(key, w, h, d, cx, yCenter, cz, { walkableTop: true, uvScale });
      return;
    }

    // Back strip (minZ .. cMinZ)
    if (cMinZ > sMinZ + 0.12) {
      const sd = cMinZ - sMinZ;
      this.addBox(key, w, h, sd, cx, yCenter, sMinZ + sd * 0.5, { walkableTop: true, uvScale });
    }
    // Front strip (cMaxZ .. maxZ)
    if (sMaxZ > cMaxZ + 0.12) {
      const sd = sMaxZ - cMaxZ;
      this.addBox(key, w, h, sd, cx, yCenter, cMaxZ + sd * 0.5, { walkableTop: true, uvScale });
    }
    // Left strip flanking opening (cMinZ .. cMaxZ, sMinX .. cMinX)
    const midD = cMaxZ - cMinZ;
    const midZ = (cMinZ + cMaxZ) * 0.5;
    if (cMinX > sMinX + 0.12) {
      const sw = cMinX - sMinX;
      this.addBox(key, sw, h, midD, sMinX + sw * 0.5, yCenter, midZ, { walkableTop: true, uvScale });
    }
    // Right strip flanking opening (cMinZ .. cMaxZ, cMaxX .. sMaxX)
    if (sMaxX > cMaxX + 0.12) {
      const sw = sMaxX - cMaxX;
      this.addBox(key, sw, h, midD, cMaxX + sw * 0.5, yCenter, midZ, { walkableTop: true, uvScale });
    }
  }

  /** Adds a cylinder/column with clean height-aligned UVs. */
  addCyl(
    key: BuildingMaterialKey,
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y: number,
    z: number,
    seg = 12,
    opts?: {
      thetaStart?: number;
      thetaLength?: number;
      openEnded?: boolean;
      rx?: number;
      ry?: number;
      rz?: number;
      solidBox?: boolean;
    },
  ): void {
    const g = new THREE.CylinderGeometry(
      rTop,
      rBot,
      h,
      seg,
      1,
      opts?.openEnded ?? false,
      opts?.thetaStart ?? 0,
      opts?.thetaLength ?? Math.PI * 2,
    );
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
    this.pushGeo(key, g);
    g.dispose();

    if (opts?.solidBox) {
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

  /** Adds a custom rounded architectural slab (with optional stairwell cutout hole in building-local XZ coords). */
  addRoundedSlab(
    key: BuildingMaterialKey,
    w: number,
    d: number,
    radius: number,
    thickness: number,
    yBottom: number,
    cx = 0,
    cz = 0,
    uvScale = 0.14,
    hole?: { minX: number; maxX: number; minZ: number; maxZ: number },
  ): void {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const r = Math.min(radius, hw * 0.45, hd * 0.45);
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    if (hole) {
      // ExtrudeGeometry rotated -90° around X maps shape (x, y) -> local (x, -z)
      const hx0 = Math.max(-hw + 0.5, hole.minX - cx);
      const hx1 = Math.min(hw - 0.5, hole.maxX - cx);
      const hy0 = Math.max(-hd + 0.5, -(hole.maxZ - cz));
      const hy1 = Math.min(hd - 0.5, -(hole.minZ - cz));
      if (hx1 - hx0 > 0.4 && hy1 - hy0 > 0.4) {
        const path = new THREE.Path();
        path.moveTo(hx0, hy0);
        path.lineTo(hx0, hy1);
        path.lineTo(hx1, hy1);
        path.lineTo(hx1, hy0);
        path.closePath();
        shape.holes.push(path);
      }
    }

    const g = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: Math.min(0.12, thickness * 0.18),
      bevelSize: Math.min(0.12, thickness * 0.18),
      bevelSegments: 2,
      curveSegments: 8,
    });
    // ExtrudeGeometry builds in XY with depth along +Z -> rotate X -90deg so thickness goes along +Y
    g.rotateX(-Math.PI * 0.5);
    g.translate(cx, yBottom, cz);
    applyBoxWorldUVs(g, uvScale);
    this.pushGeo(key, g);
    g.dispose();
  }

  /** Adds a thick, double-faced horizontal barrel vault arch opening along the Z axis. */
  addVaultArch(
    key: BuildingMaterialKey,
    cx: number,
    yBase: number,
    zCenter: number,
    innerR: number,
    outerR: number,
    depth: number,
    seg = 24,
    uvScale = 0.16,
  ): void {
    const shape = new THREE.Shape();
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI;
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    for (let i = seg; i >= 0; i--) {
      const a = (i / seg) * Math.PI;
      shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    }
    shape.closePath();

    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: seg,
    });
    g.translate(cx, yBase, zCenter - depth * 0.5);
    applyBoxWorldUVs(g, uvScale);
    this.pushGeo(key, g);
    g.dispose();
  }

  /** Adds a hollow curved shell ribbon (glass bay or curved overhang edge). */
  addArcWall(
    key: BuildingMaterialKey,
    cx: number,
    cz: number,
    radius: number,
    height: number,
    yBottom: number,
    thetaStart: number,
    thetaLength: number,
    seg = 12,
  ): void {
    this.addCyl(key, radius, radius, height, cx, yBottom + height * 0.5, cz, seg, {
      thetaStart,
      thetaLength,
      openEnded: true,
    });
  }

  /**
   * Builds a solid perimeter parapet / glass railing around a deck rectangle.
   * Optionally leaves an open gap for stair landing entry on any side!
   */
  addRailingRun(
    railMat: BuildingMaterialKey,
    glassMat: BuildingMaterialKey | null,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    baseY: number,
    height = 1.05,
    solid = false,
  ): void {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const isX = Math.abs(dx) >= Math.abs(dz);
    const w = isX ? len : 0.1;
    const d = isX ? 0.1 : len;

    // Top handrail
    this.addBox(railMat, w, 0.08, d, mx, baseY + height, mz, { solid });
    // Bottom curb shoe
    this.addBox(railMat, w, 0.12, d, mx, baseY + 0.06, mz);
    // Infill glass panel
    if (glassMat) {
      this.addBox(
        glassMat,
        isX ? len - 0.1 : 0.04,
        height - 0.18,
        isX ? 0.04 : len - 0.1,
        mx,
        baseY + height * 0.52,
        mz,
      );
    }
    // End posts
    this.addBox(railMat, 0.12, height, 0.12, x0, baseY + height * 0.5, z0);
    this.addBox(railMat, 0.12, height, 0.12, x1, baseY + height * 0.5, z1);
  }

  /**
   * Builds a wide architectural exterior entrance staircase facing +Z (or any cardinal axis)
   * with visible steps + side cheek walls + walkable smooth ramp.
   */
  addEntrySteps(
    mat: BuildingMaterialKey,
    cheekMat: BuildingMaterialKey,
    cx: number,
    zBack: number,
    zFront: number,
    yBottom: number,
    yTop: number,
    width: number,
    steps = 5,
  ): void {
    const run = zFront - zBack; // positive when descending toward +Z
    const rise = yTop - yBottom;
    const stepD = Math.abs(run) / steps;
    const stepH = rise / steps;
    const dir = run >= 0 ? 1 : -1;

    for (let i = 0; i < steps; i++) {
      const h = (steps - i) * stepH;
      const zCenter = zBack + dir * (i + 0.5) * stepD;
      this.addBox(mat, width, h + 0.25, stepD + 0.02, cx, yBottom + h * 0.5 - 0.125, zCenter);
    }
    // Flanking stone cheek walls
    for (const side of [-1, 1] as const) {
      this.addBox(
        cheekMat,
        0.42,
        rise + 0.35,
        Math.abs(run) + 0.1,
        cx + side * (width * 0.5 + 0.21),
        yBottom + rise * 0.5 - 0.05,
        (zBack + zFront) * 0.5,
        { solid: true },
      );
    }
    // Walkable smooth ramp matching stair slope
    const minZ = Math.min(zBack, zFront);
    const maxZ = Math.max(zBack, zFront);
    this.ramps.push({
      minX: cx - width * 0.5,
      maxX: cx + width * 0.5,
      minZ,
      maxZ,
      axis: 'z',
      yAtMin: dir >= 0 ? yTop : yBottom,
      yAtMax: dir >= 0 ? yBottom : yTop,
    });
  }

  /**
   * Builds a detailed straight staircase flight (interior or exterior) rising from
   * start(x0,y0,z0) -> end(x1,y1,z1) along X or Z axis, with side stringers, individual
   * steps, handrails/glass balustrades, and an exact walkable collision ramp!
   */
  addStairFlight(opts: {
    treadMat: BuildingMaterialKey;
    stringerMat: BuildingMaterialKey;
    railMat: BuildingMaterialKey;
    glassRailMat?: BuildingMaterialKey;
    axis: 'x' | 'z';
    centerCross: number; // z if axis='x', x if axis='z'
    startAlong: number; // x0 if axis='x', z0 if axis='z'
    endAlong: number; // x1 if axis='x', z1 if axis='z'
    yStart: number;
    yEnd: number;
    width: number;
    steps?: number;
    leftRail?: boolean;
    rightRail?: boolean;
  }): void {
    const run = opts.endAlong - opts.startAlong;
    const rise = opts.yEnd - opts.yStart;
    const len = Math.hypot(run, rise);
    const steps = opts.steps ?? Math.max(8, Math.round(Math.abs(rise) * 4.2));
    const slopeAngle = Math.atan2(rise, Math.abs(run)) * (run >= 0 ? 1 : -1);
    const midAlong = (opts.startAlong + opts.endAlong) * 0.5;
    const midY = (opts.yStart + opts.yEnd) * 0.5;
    const stepRun = Math.abs(run) / steps;
    const stepRise = rise / steps;
    const dir = run >= 0 ? 1 : -1;

    // Individual solid-looking treads
    for (let i = 0; i < steps; i++) {
      const a = opts.startAlong + dir * (i + 0.5) * stepRun;
      const ty = opts.yStart + (i + 0.65) * stepRise;
      if (opts.axis === 'x') {
        this.addBox(opts.treadMat, stepRun + 0.06, Math.max(0.11, Math.abs(stepRise) * 0.85), opts.width, a, ty, opts.centerCross);
      } else {
        this.addBox(opts.treadMat, opts.width, Math.max(0.11, Math.abs(stepRise) * 0.85), stepRun + 0.06, opts.centerCross, ty, a);
      }
    }

    // Sloped structural stringers on both edges
    for (const side of [-1, 1] as const) {
      const cross = opts.centerCross + side * (opts.width * 0.5 + 0.06);
      if (opts.axis === 'x') {
        this.addBox(opts.stringerMat, len, 0.24, 0.14, midAlong, midY - 0.08, cross, {
          rz: slopeAngle,
        });
      } else {
        this.addBox(opts.stringerMat, 0.14, 0.24, len, cross, midY - 0.08, midAlong, {
          rx: -slopeAngle,
        });
      }
      const wantRail = side === -1 ? (opts.leftRail ?? true) : (opts.rightRail ?? true);
      if (wantRail) {
        if (opts.axis === 'x') {
          this.addBox(opts.railMat, len, 0.07, 0.07, midAlong, midY + 0.96, cross, {
            rz: slopeAngle,
          });
          if (opts.glassRailMat) {
            this.addBox(opts.glassRailMat, len - 0.1, 0.72, 0.035, midAlong, midY + 0.52, cross, {
              rz: slopeAngle,
            });
          }
          // Start/end stanchions
          this.addBox(opts.railMat, 0.08, 0.98, 0.08, opts.startAlong, opts.yStart + 0.49, cross);
          this.addBox(opts.railMat, 0.08, 0.98, 0.08, opts.endAlong, opts.yEnd + 0.49, cross);
        } else {
          this.addBox(opts.railMat, 0.07, 0.07, len, cross, midY + 0.96, midAlong, {
            rx: -slopeAngle,
          });
          if (opts.glassRailMat) {
            this.addBox(opts.glassRailMat, 0.035, 0.72, len - 0.1, cross, midY + 0.52, midAlong, {
              rx: -slopeAngle,
            });
          }
          this.addBox(opts.railMat, 0.08, 0.98, 0.08, cross, opts.yStart + 0.49, opts.startAlong);
          this.addBox(opts.railMat, 0.08, 0.98, 0.08, cross, opts.yEnd + 0.49, opts.endAlong);
        }
      }
    }

    // Solid under-stair stepped blockers & side rail colliders so players cannot walk through stairs
    const colSegs = 6;
    for (let i = 0; i < colSegs; i++) {
      const t0 = i / colSegs;
      const t1 = (i + 1) / colSegs;
      const a0 = opts.startAlong + run * t0;
      const a1 = opts.startAlong + run * t1;
      const segMinA = Math.min(a0, a1);
      const segMaxA = Math.max(a0, a1);
      const yLow = Math.min(opts.yStart + rise * t0, opts.yStart + rise * t1);
      const yHigh = Math.max(opts.yStart + rise * t0, opts.yStart + rise * t1);

      // Under-stair solid block starting once height exceeds step-up margin
      if (yLow - opts.yStart > 0.34) {
        const underTop = yLow - 0.14;
        const underBot = Math.max(opts.yStart - 0.2, yLow - 0.85);
        if (underTop > underBot + 0.08) {
          if (opts.axis === 'x') {
            this.solids.push({
              minX: segMinA,
              maxX: segMaxA,
              minY: underBot,
              maxY: underTop,
              minZ: opts.centerCross - opts.width * 0.5,
              maxZ: opts.centerCross + opts.width * 0.5,
            });
          } else {
            this.solids.push({
              minX: opts.centerCross - opts.width * 0.5,
              maxX: opts.centerCross + opts.width * 0.5,
              minY: underBot,
              maxY: underTop,
              minZ: segMinA,
              maxZ: segMaxA,
            });
          }
        }
      }

      // Side rail blockers (skip entry/exit ends so stepping onto/off landings is wide open)
      if (i >= 1 && i < colSegs - 1) {
        for (const side of [-1, 1] as const) {
          const wantRail = side === -1 ? (opts.leftRail ?? true) : (opts.rightRail ?? true);
          if (!wantRail) continue;
          const cross = opts.centerCross + side * (opts.width * 0.5 + 0.12);
          const railMinY = yLow + 0.15;
          const railMaxY = yHigh + 1.08;
          if (opts.axis === 'x') {
            this.solids.push({
              minX: segMinA,
              maxX: segMaxA,
              minY: railMinY,
              maxY: railMaxY,
              minZ: cross - 0.14,
              maxZ: cross + 0.14,
            });
          } else {
            this.solids.push({
              minX: cross - 0.14,
              maxX: cross + 0.14,
              minY: railMinY,
              maxY: railMaxY,
              minZ: segMinA,
              maxZ: segMaxA,
            });
          }
        }
      }
    }

    // Exact walkable collision ramp
    const minAlong = Math.min(opts.startAlong, opts.endAlong);
    const maxAlong = Math.max(opts.startAlong, opts.endAlong);
    const yAtMin = dir >= 0 ? opts.yStart : opts.yEnd;
    const yAtMax = dir >= 0 ? opts.yEnd : opts.yStart;
    if (opts.axis === 'x') {
      this.ramps.push({
        minX: minAlong,
        maxX: maxAlong,
        minZ: opts.centerCross - opts.width * 0.5,
        maxZ: opts.centerCross + opts.width * 0.5,
        axis: 'x',
        yAtMin,
        yAtMax,
      });
    } else {
      this.ramps.push({
        minX: opts.centerCross - opts.width * 0.5,
        maxX: opts.centerCross + opts.width * 0.5,
        minZ: minAlong,
        maxZ: maxAlong,
        axis: 'z',
        yAtMin,
        yAtMax,
      });
    }
  }

  /** Helper: builds a hollow rectangular planter box with greenery accent (matching references). */
  addPlanter(
    boxMat: BuildingMaterialKey,
    w: number,
    h: number,
    d: number,
    x: number,
    yBase: number,
    z: number,
  ): void {
    this.addBox(boxMat, w, h, d, x, yBase + h * 0.5, z, { solid: h >= 0.45 });
    this.addBox('foliage', Math.max(0.4, w - 0.35), h * 0.55, Math.max(0.4, d - 0.35), x, yBase + h + h * 0.16, z, {
      uvScale: 0.4,
    });
  }

  /** Helper: builds a wall segment split around a clean doorway AND registers an automatic proximity door! */
  addWallWithDoor(
    mat: BuildingMaterialKey,
    frameMat: BuildingMaterialKey,
    wallWidth: number,
    wallHeight: number,
    thickness: number,
    cx: number,
    yBottom: number,
    cz: number,
    axis: 'x' | 'z',
    doorWidth = 3.8,
    doorHeight = 3.2,
    doorStyle?: DoorStyle,
  ): void {
    const sideW = Math.max(0.2, (wallWidth - doorWidth) * 0.5);
    const transH = Math.max(0.2, wallHeight - doorHeight);

    const resolvedStyle: DoorStyle =
      doorStyle ??
      (mat.startsWith('glass_')
        ? 'glass_sliding'
        : frameMat === 'metal_gold'
          ? 'bronze_grand'
          : mat.startsWith('wood_') || frameMat.startsWith('wood_')
            ? 'wood_double'
            : 'metal_double');

    if (axis === 'x') {
      // Wall spans along X
      if (sideW > 0.25) {
        this.addBox(mat, sideW, wallHeight, thickness, cx - (doorWidth + sideW) * 0.5, yBottom + wallHeight * 0.5, cz, { solid: true });
        this.addBox(mat, sideW, wallHeight, thickness, cx + (doorWidth + sideW) * 0.5, yBottom + wallHeight * 0.5, cz, { solid: true });
      }
      this.addBox(mat, doorWidth + 0.2, transH, thickness, cx, yBottom + doorHeight + transH * 0.5, cz, { solid: false });
      // Door jambs & header frame
      this.addBox(frameMat, 0.18, doorHeight, thickness + 0.18, cx - doorWidth * 0.5, yBottom + doorHeight * 0.5, cz);
      this.addBox(frameMat, 0.18, doorHeight, thickness + 0.18, cx + doorWidth * 0.5, yBottom + doorHeight * 0.5, cz);
      this.addBox(frameMat, doorWidth + 0.36, 0.22, thickness + 0.24, cx, yBottom + doorHeight + 0.1, cz);
    } else {
      // Wall spans along Z
      if (sideW > 0.25) {
        this.addBox(mat, thickness, wallHeight, sideW, cx, yBottom + wallHeight * 0.5, cz - (doorWidth + sideW) * 0.5, { solid: true });
        this.addBox(mat, thickness, wallHeight, sideW, cx, yBottom + wallHeight * 0.5, cz + (doorWidth + sideW) * 0.5, { solid: true });
      }
      this.addBox(mat, thickness, transH, doorWidth + 0.2, cx, yBottom + doorHeight + transH * 0.5, cz, { solid: false });
      this.addBox(frameMat, thickness + 0.18, doorHeight, 0.18, cx, yBottom + doorHeight * 0.5, cz - doorWidth * 0.5);
      this.addBox(frameMat, thickness + 0.18, doorHeight, 0.18, cx, yBottom + doorHeight * 0.5, cz + doorWidth * 0.5);
      this.addBox(frameMat, thickness + 0.24, 0.22, doorWidth + 0.36, cx, yBottom + doorHeight + 0.1, cz);
    }

    this.doors.push({
      x: cx,
      yBottom,
      z: cz,
      width: doorWidth,
      height: doorHeight,
      thickness: Math.min(0.28, Math.max(0.14, thickness * 0.5)),
      axis,
      style: resolvedStyle,
    });
  }

  /** Helper: adds vertical architectural louver screen slats along X or Z. */
  addLouverScreen(
    mat: BuildingMaterialKey,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    yBottom: number,
    height: number,
    count: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      this.addBox(mat, 0.12, height, 0.26, x, yBottom + height * 0.5, z);
    }
  }

  build(meta: {
    id: ModernBuildingTypeId;
    nameAr: string;
    materialTagAr: string;
    footprintW: number;
    footprintD: number;
    height: number;
  }): ModernBuildingPrototype {
    const buckets: ModernBuildingPrototype['buckets'] = [];
    for (const [materialKey, geos] of this.rawBuckets) {
      if (geos.length === 0) continue;
      const merged = geos.length === 1 ? geos[0].clone() : mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      buckets.push({
        materialKey,
        geometry: merged,
        castShadow: !isGlassOrLed(materialKey),
        receiveShadow: !materialKey.startsWith('led_'),
      });
    }
    this.rawBuckets.clear();

    return {
      ...meta,
      buckets,
      solids: this.solids,
      slabs: this.slabs,
      ramps: this.ramps,
      doors: this.doors,
      dispose: () => {
        buckets.forEach((b) => b.geometry.dispose());
      },
    };
  }
}

// =========================================================================
// 1. ATELIER MARBLE PAVILION (Ref IMG 1: White Carrara Marble + Glass + Wood)
// =========================================================================
function buildAtelierMarblePavilion(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 24;
  const D = 20;
  const f1 = 0.65;
  const f2 = 6.2;
  const roof = 11.4;
  const topRoof = 16.0;

  // Ground plinth buried -0.6m into ground + entry steps on +Z front
  c.addPlinth(
    'granite_light',
    W + 7.2,
    f1 + 0.6,
    D + 4.2,
    0,
    (f1 - 0.6) * 0.5,
    0.5,
    { cx: 0, width: 8.6, zBack: D * 0.5 + 1.8 },
    0.16,
  );
  c.addEntrySteps('marble_white', 'marble_dark', 0, D * 0.5 + 1.8, D * 0.5 + 4.0, 0, f1, 8.6, 4);

  // Interior bare structural floor slabs (Floor 1 empty, Floor 2 empty leaving stair opening)
  c.addBox('marble_white', W - 0.4, 0.25, D - 0.4, 0, f1 - 0.125, 0, { walkableTop: true });
  c.addBox('concrete_light', W - 0.4, 0.42, D - 5.2, 0, f2 - 0.21, -2.6, { walkableTop: true });
  c.addBox('concrete_light', W - 8.2, 0.42, 5.2, -3.9, f2 - 0.21, D * 0.5 - 2.6, { walkableTop: true });

  // Sculpted cantilevered white Carrara marble curved overhang ribbons (signature Ref IMG 1!)
  // Punched open right over the interior stair bay (+X/+Z) so the staircase opens cleanly to Floor 2!
  const atelierStairHole = { minX: 1.5, maxX: 11.4, minZ: D * 0.5 - 4.4, maxZ: D * 0.5 - 0.6 };
  c.addRoundedSlab('marble_white', W + 4.2, D + 3.8, 3.6, 2.2, f2 - 0.45, 0.8, 0.8, 0.12, atelierStairHole);
  c.addRoundedSlab('wood_warm', W + 2.8, D + 2.4, 3.1, 0.18, f2 - 0.62, 0.8, 0.8, 0.24, atelierStairHole);
  c.addRoundedSlab('led_warm', W + 2.1, D + 1.8, 2.8, 0.08, f2 - 0.69, 0.8, 0.8, 0.2, atelierStairHole);

  // Sculpted upper setback volume ribbon
  c.addRoundedSlab('marble_white', W + 1.4, D + 1.2, 3.8, 2.4, roof - 0.5, -0.5, -0.4, 0.12);
  c.addRoundedSlab('wood_warm', W + 0.2, D + 0.2, 3.2, 0.18, roof - 0.68, -0.5, -0.4, 0.24);
  c.addRoundedSlab('led_warm', W - 0.4, D - 0.4, 2.9, 0.08, roof - 0.75, -0.5, -0.4, 0.2);

  // Ground floor open glazed showroom walls (back/sides hollow & empty)
  c.addWallWithDoor('glass_clear', 'metal_gunmetal', W, f2 - f1, 0.24, 0, f1, D * 0.5 - 0.15, 'x', 6.8, 4.2);
  c.addBox('marble_dark', W, f2 - f1, 0.55, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.28, { solid: true });
  c.addBox('marble_white', 0.55, f2 - f1, D, -W * 0.5 + 0.28, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('glass_clear', 0.24, f2 - f1, D - 0.8, W * 0.5 - 0.15, (f1 + f2) * 0.5, 0, { solid: true });
  // Crisp dark bronze/gunmetal vertical mullions framing front & side showroom glass
  for (const fx of [-9.5, -6.5, -3.5, 3.5, 6.5, 9.5]) {
    c.addBox('metal_gunmetal', 0.18, f2 - f1, 0.24, fx, (f1 + f2) * 0.5, D * 0.5 - 0.1);
  }
  for (let z = -D * 0.5 + 2.5; z <= D * 0.5 - 2.0; z += 3.5) {
    c.addBox('metal_gunmetal', 0.18, f2 - f1, 0.18, W * 0.5 - 0.12, (f1 + f2) * 0.5, z);
  }

  // Signature veined marble corner feature column
  c.addBox('marble_dark', 2.2, f2 - f1, 2.2, W * 0.5 - 0.6, (f1 + f2) * 0.5, D * 0.5 - 0.6, { solid: true });

  // Upper floor empty structural enclosure (Floor 2 -> Roof) with doorway aligned dead-center with -X stair landing!
  c.addBox('marble_white', W - 2.0, roof - f2, 0.5, 0, (f2 + roof) * 0.5, -D * 0.5 + 1.0, { solid: true });
  c.addWallWithDoor('wood_warm', 'metal_gunmetal', D - 2.0, roof - f2, 0.45, -W * 0.5 + 1.0, f2, -2.0, 'z', 3.4, 3.3, 'wood_double');
  c.addBox('glass_clear', 0.22, roof - f2, D - 2.4, W * 0.5 - 1.0, (f2 + roof) * 0.5, 0);
  c.addWallWithDoor('glass_clear', 'metal_gunmetal', W - 2.2, roof - f2, 0.22, 0, f2, D * 0.5 - 1.0, 'x', 4.4, 3.4);

  // Structural interior bare columns
  for (const cx of [-6.5, 2.5]) {
    c.addCyl('marble_white', 0.42, 0.42, roof - f1, cx, (f1 + roof) * 0.5, -2.5, 14, { solidBox: true });
  }

  // Roof deck slab (walkable!) + Crown penthouse skylight box (leave opening on -X for exterior stair landing)
  c.addBox('marble_white', W - 0.8, 0.42, D - 0.8, 0, roof - 0.21, 0, { walkableTop: true });
  c.addRailingRun('metal_gunmetal', 'glass_clear', -W * 0.5 + 0.7, D * 0.5 - 0.7, W * 0.5 - 0.7, D * 0.5 - 0.7, roof, 1.1, true);
  c.addRailingRun('metal_gunmetal', 'glass_clear', -W * 0.5 + 0.7, -D * 0.5 + 0.7, W * 0.5 - 0.7, -D * 0.5 + 0.7, roof, 1.1, true);
  c.addRailingRun('metal_gunmetal', 'glass_clear', -W * 0.5 + 0.7, -D * 0.5 + 3.8, -W * 0.5 + 0.7, D * 0.5 - 0.7, roof, 1.1, true);
  c.addRailingRun('metal_gunmetal', 'glass_clear', W * 0.5 - 0.7, -D * 0.5 + 0.7, W * 0.5 - 0.7, D * 0.5 - 0.7, roof, 1.1, true);

  // Upper penthouse marble crown cube
  c.addRoundedSlab('marble_white', 12.6, 10.2, 2.2, topRoof - roof, roof, -2.2, -2.2, 0.14);
  c.addBox('glass_clear', 12.8, topRoof - roof - 1.2, 0.22, -2.2, roof + (topRoof - roof - 1.2) * 0.5 + 0.2, 2.9);

  // Interior grand staircase: Floor 1 -> Floor 2 (on +X/+Z empty bay)
  c.addStairFlight({
    treadMat: 'marble_white',
    stringerMat: 'metal_gunmetal',
    railMat: 'metal_gold',
    glassRailMat: 'glass_clear',
    axis: 'x',
    centerCross: D * 0.5 - 2.6,
    startAlong: 1.5,
    endAlong: 9.8,
    yStart: f1,
    yEnd: f2,
    width: 2.8,
  });

  // Exterior architectural feature stair rising up the left (-X) flank cleanly within building depth to Roof
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_gunmetal',
    railMat: 'metal_gunmetal',
    glassRailMat: 'glass_clear',
    axis: 'z',
    centerCross: -W * 0.5 - 1.65,
    startAlong: 8.4,
    endAlong: -0.6,
    yStart: f1,
    yEnd: f2,
    width: 2.4,
  });
  c.addBox('marble_white', 3.4, 0.4, 3.6, -W * 0.5 - 1.65, f2 - 0.2, -2.4, { walkableTop: true });
  c.addBox('metal_gunmetal', 0.34, f2, 0.34, -W * 0.5 - 3.05, f2 * 0.5, -3.9, { solid: true });
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_gunmetal',
    railMat: 'metal_gunmetal',
    glassRailMat: 'glass_clear',
    axis: 'z',
    centerCross: -W * 0.5 - 1.65,
    startAlong: -1.4,
    endAlong: -8.6,
    yStart: f2,
    yEnd: roof,
    width: 2.2,
  });
  c.addBox('marble_white', 4.6, 0.4, 2.8, -W * 0.5 - 0.2, roof - 0.2, -8.6, { walkableTop: true });
  c.addBox('metal_gunmetal', 0.34, roof, 0.34, -W * 0.5 - 2.3, roof * 0.5, -9.8, { solid: true });

  // Architectural corner planters
  c.addPlanter('marble_white', 4.6, 0.72, 1.8, -8.5, f1, D * 0.5 + 1.4);
  c.addPlanter('marble_white', 4.6, 0.72, 1.8, 8.5, f1, D * 0.5 + 1.4);

  return c.build({
    id: 'atelier_marble_pavilion',
    nameAr: 'جناح أتيليه الرخامي',
    materialTagAr: 'رخام وزجاج وخشب',
    footprintW: W + 7.2,
    footprintD: D + 6,
    height: topRoof,
  });
}

// =========================================================================
// 2. AURELIA SANDSTONE ACADEMY (Ref IMG 2: Sandstone + Timber Louvers + Tower)
// =========================================================================
function buildAureliaSandstoneAcademy(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 26;
  const D = 20;
  const f1 = 1.05;
  const f2 = 6.2;
  const f3 = 11.2;
  const towerTop = 21.5;

  // Raised courtyard podium & grand wide exterior staircase
  c.addPlinth(
    'sandstone',
    W + 3.2,
    f1 + 0.6,
    D + 5.6,
    0,
    (f1 - 0.6) * 0.5,
    1.4,
    { cx: 0, width: 11.2, zBack: D * 0.5 + 4.1 },
    0.16,
  );
  c.addEntrySteps('sandstone', 'granite_light', 0, D * 0.5 + 4.1, D * 0.5 + 6.9, 0, f1, 11.2, 6);

  // Empty structural floor slabs with open stairwell cutouts so stairs lead openly to every upper floor!
  c.addBox('sandstone', W - 0.4, 0.28, D - 0.4, 0, f1 - 0.14, 0, { walkableTop: true });
  c.addSlabWithCutout('concrete_raw', W - 0.8, 0.4, D - 4.4, 0, f2 - 0.2, -2.0, { minX: -9.0, maxX: 0.6, minZ: -9.2, maxZ: -6.0 });
  c.addSlabWithCutout('concrete_raw', W - 0.8, 0.4, D - 4.4, 0, f3 - 0.2, -2.0, { minX: 0.8, maxX: 10.2, minZ: -9.2, maxZ: -6.0 });

  // Sandstone perimeter walls (hollow empty core, open wide front portal!)
  c.addWallWithDoor('sandstone', 'wood_warm', W, f2 - f1, 0.65, 0, f1, D * 0.5 - 0.32, 'x', 6.0, 4.1);
  c.addBox('sandstone', W, f2 - f1, 0.65, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.32, { solid: true });
  c.addBox('sandstone', 0.65, f2 - f1, D, -W * 0.5 + 0.32, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('sandstone', 0.65, f2 - f1, D, W * 0.5 - 0.32, (f1 + f2) * 0.5, 0, { solid: true });

  // Recessed glazed window bays across front & sides
  for (const x of [-8.8, -5.2, 5.2, 8.8]) {
    c.addBox('glass_gold', 2.6, 3.6, 0.16, x, f1 + 2.3, D * 0.5 + 0.04);
    c.addBox('wood_warm', 2.8, 0.22, 0.36, x, f1 + 4.15, D * 0.5 + 0.08);
  }

  // Deep timber eaves & portico columns on front facade (Ref IMG 2!)
  c.addBox('wood_warm', W + 2.6, 0.45, 5.4, 0, f2 - 0.22, D * 0.5 + 2.4, { uvScale: 0.24 });
  c.addBox('led_warm', W + 1.2, 0.08, 0.14, 0, f2 - 0.48, D * 0.5 + 4.6);
  for (const cx of [-10.5, -5.0, 5.0, 10.5]) {
    c.addBox('sandstone', 1.15, f2 - f1, 1.15, cx, (f1 + f2) * 0.5, D * 0.5 + 3.8, { solid: true });
  }

  // Floor 2 walls + Wood louver sun screens + Deep overhanging timber roof eave
  c.addBox('sandstone', W - 2.0, f3 - f2, 0.55, 0, (f2 + f3) * 0.5, -D * 0.5 + 1.0, { solid: true });
  c.addBox('sandstone', 0.55, f3 - f2, D - 2.0, -W * 0.5 + 1.0, (f2 + f3) * 0.5, 0, { solid: true });
  c.addWallWithDoor('sandstone', 'wood_warm', D - 2.0, f3 - f2, 0.55, W * 0.5 - 1.0, f2, -1.0, 'z', 3.2, 3.4);
  c.addWallWithDoor('glass_gold', 'wood_warm', W - 2.2, f3 - f2, 0.24, 0, f2, D * 0.5 - 1.2, 'x', 5.0, 3.5);
  c.addLouverScreen('wood_warm', -11.4, D * 0.5 - 0.4, -4.6, D * 0.5 - 0.4, f2, f3 - f2 - 0.3, 12);
  c.addLouverScreen('wood_warm', 4.6, D * 0.5 - 0.4, 11.4, D * 0.5 - 0.4, f2, f3 - f2 - 0.3, 12);

  // Overhanging upper timber eaves & pergola rooftop
  c.addBox('wood_warm', W + 1.6, 0.48, D + 1.8, 0, f3 + 0.16, 0.2, { uvScale: 0.24 });
  c.addRailingRun('wood_warm', 'metal_bronze', -W * 0.5 + 0.6, D * 0.5 - 0.6, W * 0.5 - 0.6, D * 0.5 - 0.6, f3, 1.05, true);
  c.addRailingRun('wood_warm', 'metal_bronze', -W * 0.5 + 0.6, -D * 0.5 + 0.6, W * 0.5 - 0.6, -D * 0.5 + 0.6, f3, 1.05, true);

  // Signature Central Sandstone Clock/Bell Tower with crisp bronze bezel & clock hands
  c.addBox('sandstone', 6.4, towerTop - f2, 6.4, 0, (f2 + towerTop) * 0.5, -2.5, { solid: true });
  c.addLouverScreen('wood_warm', -2.0, 0.78, 2.0, 0.78, f3 + 0.5, 5.2, 7);
  c.addCyl('metal_bronze', 1.38, 1.38, 0.22, 0, towerTop - 2.3, 0.68, 20, { rx: Math.PI * 0.5 });
  c.addCyl('led_warm', 1.12, 1.12, 0.26, 0, towerTop - 2.3, 0.72, 20, { rx: Math.PI * 0.5 });
  // Crisp dark bronze clock hands
  c.addBox('metal_gunmetal', 0.14, 0.88, 0.08, 0, towerTop - 1.94, 0.88);
  c.addBox('metal_gunmetal', 0.66, 0.12, 0.08, 0.28, towerTop - 2.3, 0.88);
  c.addBox('metal_bronze', 7.1, 0.45, 7.1, 0, towerTop, -2.5);
  c.addCyl('metal_bronze', 0.12, 0.38, 3.8, 0, towerTop + 2.0, -2.5, 8);

  // Interior staircase rising from Floor 1 -> Floor 2 -> Roof terrace (clear of clock tower)
  c.addStairFlight({
    treadMat: 'sandstone',
    stringerMat: 'wood_warm',
    railMat: 'metal_bronze',
    axis: 'x',
    centerCross: -7.6,
    startAlong: -8.5,
    endAlong: 0.5,
    yStart: f1,
    yEnd: f2,
    width: 2.6,
  });
  c.addStairFlight({
    treadMat: 'sandstone',
    stringerMat: 'wood_warm',
    railMat: 'metal_bronze',
    axis: 'x',
    centerCross: -7.6,
    startAlong: 1.0,
    endAlong: 10.0,
    yStart: f2,
    yEnd: f3,
    width: 2.6,
  });

  // Exterior side stair climbing up the right (+X) flank to Floor 2 terrace with grounded pier
  c.addStairFlight({
    treadMat: 'sandstone',
    stringerMat: 'sandstone',
    railMat: 'wood_warm',
    axis: 'z',
    centerCross: W * 0.5 + 1.5,
    startAlong: 8.6,
    endAlong: -1.4,
    yStart: f1,
    yEnd: f2,
    width: 2.3,
  });
  c.addBox('sandstone', 3.4, 0.42, 4.0, W * 0.5 + 1.35, f2 - 0.21, -3.5, { walkableTop: true });
  c.addBox('sandstone', 0.72, f2, 0.72, W * 0.5 + 2.55, f2 * 0.5, -5.0, { solid: true });

  // Courtyard greenery planters
  c.addPlanter('sandstone', 5.2, 0.8, 1.8, -8.2, f1, D * 0.5 + 2.0);
  c.addPlanter('sandstone', 5.2, 0.8, 1.8, 8.2, f1, D * 0.5 + 2.0);
  c.addPlanter('wood_warm', 6.4, 0.55, 1.5, -6.5, f3, D * 0.5 - 1.6);
  c.addPlanter('wood_warm', 6.4, 0.55, 1.5, 6.5, f3, D * 0.5 - 1.6);

  return c.build({
    id: 'aurelia_sandstone_academy',
    nameAr: 'أكاديمية الحجر والخشب',
    materialTagAr: 'حجر رملي وخشب وزجاج',
    footprintW: W + 6,
    footprintD: D + 8,
    height: towerTop + 3.8,
  });
}

// =========================================================================
// 3. MERIDIAN BRICK & BRONZE MALL (Ref IMG 3: Brick + Arched Glass + Ext Stairs)
// =========================================================================
function buildMeridianBrickMall(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 28;
  const D = 22;
  const f1 = 0.72;
  const f2 = 6.0;
  const f3 = 11.2;
  const roof = 15.6;

  // Wide plaza apron + grand entrance steps
  c.addPlinth(
    'granite_light',
    W + 4.4,
    f1 + 0.6,
    D + 4.0,
    0,
    (f1 - 0.6) * 0.5,
    0.4,
    { cx: 0, width: 12.0, zBack: D * 0.5 + 2.2 },
    0.16,
  );
  c.addEntrySteps('stair_stone', 'brick_dark', 0, D * 0.5 + 2.2, D * 0.5 + 4.6, 0, f1, 12.0, 5);

  // Empty structural floor slabs with open stairwell cutouts
  c.addBox('concrete_raw', W - 0.6, 0.28, D - 0.6, 0, f1 - 0.14, 0, { walkableTop: true });
  c.addSlabWithCutout('concrete_raw', W - 0.6, 0.42, D - 5.2, 0, f2 - 0.21, -2.6, { minX: -9.2, maxX: 1.4, minZ: 0.1, maxZ: 3.5 });
  c.addSlabWithCutout('concrete_raw', W - 4.0, 0.42, D - 7.0, 0, f3 - 0.21, -3.5, { minX: 1.2, maxX: 11.2, minZ: -4.9, maxZ: -1.5 });
  c.addBox('concrete_raw', W - 4.0, 0.42, D - 7.0, 0, roof - 0.21, -3.5, { walkableTop: true });

  // Ground floor brick outer shell with giant open glazed arch entrance
  c.addWallWithDoor('brick_red', 'metal_bronze', W, f2 - f1, 0.6, 0, f1, D * 0.5 - 0.3, 'x', 8.6, 4.4);
  c.addBox('brick_dark', W, f2 - f1, 0.6, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.3, { solid: true });
  c.addBox('brick_red', 0.6, f2 - f1, D, -W * 0.5 + 0.3, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('brick_red', 0.6, f2 - f1, D, W * 0.5 - 0.3, (f1 + f2) * 0.5, 0, { solid: true });

  // Signature sweeping horizontal arched bronze & glass atrium canopy on +Z front!
  c.addVaultArch('metal_bronze', 0, f1, D * 0.5 + 1.6, 6.25, 6.75, 4.2, 24, 0.18);
  c.addVaultArch('glass_gold', 0, f1, D * 0.5 + 1.45, 5.95, 6.24, 3.6, 22, 0.18);
  c.addVaultArch('led_warm', 0, f1 + 0.05, D * 0.5 + 3.45, 6.08, 6.24, 0.18, 22, 0.2);
  // Subtle bronze mullion ribs along the glazed arch opening
  for (const angle of [0.35, 0.72, 1.1, Math.PI * 0.5, Math.PI - 1.1, Math.PI - 0.72, Math.PI - 0.35]) {
    const rxPos = Math.cos(angle) * 6.1;
    const ryPos = f1 + Math.sin(angle) * 6.1;
    c.addBox('metal_bronze', 0.16, 0.16, 4.1, rxPos, ryPos, D * 0.5 + 1.6);
  }
  c.addBox('metal_bronze', 0.72, 1.35, 4.5, -6.5, f1 + 0.675, D * 0.5 + 1.6, { solid: true });
  c.addBox('metal_bronze', 0.72, 1.35, 4.5, 6.5, f1 + 0.675, D * 0.5 + 1.6, { solid: true });
  c.addBox('glass_clear', 12.2, 5.4, 0.22, 0, f2 + 2.3, D * 0.5 - 0.5);
  c.addBox('led_warm', 10.6, 0.14, 0.2, 0, f1 + 4.45, D * 0.5 + 1.6);

  // Corner perforated brick anchor towers (Ref IMG 3!)
  for (const sx of [-1, 1] as const) {
    c.addBox('brick_red', 5.2, f3 - f1, 6.2, sx * (W * 0.5 - 2.6), (f1 + f3) * 0.5, D * 0.5 - 3.1, { solid: true });
    c.addBox('brick_dark', 2.0, roof - f1, 2.2, sx * (W * 0.5 - 1.2), (f1 + roof) * 0.5, -D * 0.5 + 1.4, { solid: true });
  }

  // Upper floor empty terraced shells + fully enclosed brick & glass side facades
  c.addBox('glass_clear', W - 10.4, f3 - f2, 0.22, 0, (f2 + f3) * 0.5, D * 0.5 - 2.4);
  c.addBox('brick_dark', W - 4.0, f3 - f2, 0.55, 0, (f2 + f3) * 0.5, -D * 0.5 + 0.3, { solid: true });
  c.addBox('brick_red', 0.55, f3 - f2, D - 4.8, -W * 0.5 + 0.3, (f2 + f3) * 0.5, -2.4, { solid: true });
  c.addWallWithDoor('brick_red', 'metal_bronze', D - 4.8, f3 - f2, 0.55, W * 0.5 - 0.3, f2, -2.4, 'z', 3.4, 3.5);
  c.addBox('glass_gold', W - 8.0, roof - f3, 0.22, 0, (f3 + roof) * 0.5, D * 0.5 - 3.6);
  c.addBox('brick_dark', W - 4.0, roof - f3, 0.55, 0, (f3 + roof) * 0.5, -D * 0.5 + 0.3, { solid: true });
  c.addBox('brick_dark', 0.55, roof - f3, D - 7.0, -W * 0.5 + 2.0, (f3 + roof) * 0.5, -3.5, { solid: true });
  c.addWallWithDoor('glass_gold', 'metal_bronze', D - 7.0, roof - f3, 0.32, W * 0.5 - 2.0, f3, -3.5, 'z', 3.4, 3.2);
  c.addBox('metal_bronze', W - 3.6, 0.36, 0.45, 0, f3 + 0.1, D * 0.5 - 0.2);
  c.addBox('metal_bronze', W - 3.6, 0.36, 0.45, 0, roof + 0.1, D * 0.5 - 3.4);

  // Dramatic signature EXTERIOR escalator-style stairs climbing up right flank with structural piers
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'brick_dark',
    railMat: 'metal_bronze',
    glassRailMat: 'glass_clear',
    axis: 'z',
    centerCross: W * 0.5 + 1.6,
    startAlong: 8.8,
    endAlong: -1.8,
    yStart: f1,
    yEnd: f2,
    width: 2.5,
  });
  c.addBox('concrete_raw', 3.4, 0.4, 3.8, W * 0.5 + 1.6, f2 - 0.2, -3.8, { walkableTop: true });
  c.addBox('brick_dark', 0.7, f2, 0.7, W * 0.5 + 2.85, f2 * 0.5, -5.2, { solid: true });
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'brick_dark',
    railMat: 'metal_bronze',
    glassRailMat: 'glass_clear',
    axis: 'z',
    centerCross: W * 0.5 + 1.6,
    startAlong: -2.0,
    endAlong: -10.2,
    yStart: f2,
    yEnd: f3,
    width: 2.4,
  });
  c.addBox('concrete_raw', 3.6, 0.4, 2.8, W * 0.5 + 0.2, f3 - 0.2, -9.8, { walkableTop: true });
  c.addBox('brick_dark', 0.7, f3, 0.7, W * 0.5 + 2.65, f3 * 0.5, -10.4, { solid: true });

  // Interior wide atrium staircase: Floor 1 -> Floor 2 -> Floor 3
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_bronze',
    railMat: 'metal_bronze',
    glassRailMat: 'glass_clear',
    axis: 'x',
    centerCross: 1.8,
    startAlong: -9.0,
    endAlong: 1.2,
    yStart: f1,
    yEnd: f2,
    width: 3.0,
  });
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_bronze',
    railMat: 'metal_bronze',
    glassRailMat: 'glass_clear',
    axis: 'x',
    centerCross: -3.2,
    startAlong: 1.5,
    endAlong: 11.0,
    yStart: f2,
    yEnd: f3,
    width: 2.8,
  });

  // Rooftop sky terrace planters + glass parapet
  c.addRailingRun('metal_bronze', 'glass_clear', -W * 0.5 + 2.2, D * 0.5 - 3.6, W * 0.5 - 2.2, D * 0.5 - 3.6, roof, 1.1, true);
  c.addPlanter('brick_red', 6.4, 0.72, 1.6, -7.8, f3, D * 0.5 - 2.5);
  c.addPlanter('brick_red', 6.4, 0.72, 1.6, 7.8, f3, D * 0.5 - 2.5);
  c.addPlanter('brick_dark', 8.0, 0.72, 1.8, 0, roof, -4.0);

  return c.build({
    id: 'meridian_brick_mall',
    nameAr: 'مركز ميريديان التجاري',
    materialTagAr: 'طوب وبرونز وزجاج وسلالم خارجية',
    footprintW: W + 6,
    footprintD: D + 6,
    height: roof + 1.5,
  });
}

// =========================================================================
// 4. CITY CONCRETE HOSPITAL (Ref IMG 4: White Concrete Block + Blue Glass + Helipad)
// =========================================================================
function buildCityConcreteHospital(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 26;
  const D = 22;
  const f1 = 0.6;
  const f2 = 5.4;
  const f3 = 10.2;
  const f4 = 15.0;
  const roof = 19.6;

  c.addPlinth(
    'concrete_light',
    W + 3.6,
    f1 + 0.6,
    D + 3.8,
    0,
    (f1 - 0.6) * 0.5,
    0.5,
    { cx: 0, width: 9.6, zBack: D * 0.5 + 1.8 },
    0.16,
  );
  c.addEntrySteps('concrete_light', 'concrete_raw', 0, D * 0.5 + 1.8, D * 0.5 + 3.8, 0, f1, 9.6, 4);

  // Empty structural slabs with open stairwell cutouts all the way to the rooftop helipad!
  c.addBox('concrete_light', W - 0.4, 0.25, D - 0.4, 0, f1 - 0.125, 0, { walkableTop: true });
  c.addSlabWithCutout('concrete_light', W - 0.6, 0.4, D - 4.6, 0, f2 - 0.2, -2.3, { minX: -8.7, maxX: 0.7, minZ: -7.4, maxZ: -4.2 });
  c.addSlabWithCutout('concrete_light', W - 2.0, 0.4, D - 4.6, -1.0, f3 - 0.2, -2.3, { minX: 0.2, maxX: 9.2, minZ: -7.4, maxZ: -4.2 });
  c.addSlabWithCutout('concrete_light', W - 3.0, 0.4, D - 6.0, -1.5, f4 - 0.2, -3.0, { minX: 0.2, maxX: 9.2, minZ: -7.4, maxZ: -4.2 });
  c.addSlabWithCutout('concrete_light', W - 3.0, 0.45, D - 6.0, -1.5, roof - 0.22, -3.0, { minX: -8.7, maxX: 0.7, minZ: -7.4, maxZ: -4.2 });

  // Ground floor emergency wood-soffit cantilevered canopy (Ref IMG 4!)
  c.addBox('concrete_light', 14.5, 0.9, 5.4, 0, f1 + 4.2, D * 0.5 + 2.4);
  c.addBox('wood_warm', 13.8, 0.16, 4.9, 0, f1 + 3.72, D * 0.5 + 2.4);
  c.addBox('led_cyan', 12.6, 0.1, 0.14, 0, f1 + 4.58, D * 0.5 + 5.05);

  // Ground floor perimeter walls (open wide glazed ER entry!)
  c.addWallWithDoor('glass_blue', 'metal_steel', W, f2 - f1, 0.28, 0, f1, D * 0.5 - 0.16, 'x', 6.8, 3.6);
  c.addBox('concrete_light', W, f2 - f1, 0.6, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.3, { solid: true });
  c.addBox('concrete_light', 0.6, f2 - f1, D, -W * 0.5 + 0.3, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('glass_blue', 0.28, f2 - f1, D - 0.8, W * 0.5 - 0.18, (f1 + f2) * 0.5, 0, { solid: true });

  // Iconic blue glass curtain wall vertical core + glowing cyan medical cross
  c.addBox('glass_blue', 6.2, roof - f1 + 2.2, 6.4, W * 0.5 - 3.0, (f1 + roof + 2.2) * 0.5, D * 0.5 - 3.1, { solid: true });
  c.addBox('led_cyan', 0.65, 2.8, 0.18, W * 0.5 - 3.0, roof - 1.2, D * 0.5 + 0.16);
  c.addBox('led_cyan', 2.8, 0.65, 0.18, W * 0.5 - 3.0, roof - 1.2, D * 0.5 + 0.16);

  // Stacked white precast concrete block terraced volumes + perforated white metal screens
  c.addBox('concrete_light', 11.4, 4.4, 4.6, -7.2, f2 + 2.2, D * 0.5 - 2.3, { solid: true });
  c.addBox('metal_white_perf', 6.8, 4.0, 0.26, -7.0, f2 + 2.2, D * 0.5 + 0.14);
  c.addBox('glass_blue', 15.6, f3 - f2, 0.24, 0, (f2 + f3) * 0.5, D * 0.5 - 1.2);
  c.addBox('concrete_light', 12.6, 4.2, 5.2, -5.8, f3 + 2.1, D * 0.5 - 3.2, { solid: true });
  c.addBox('metal_white_perf', 6.2, 3.8, 0.26, -1.8, f3 + 2.1, D * 0.5 - 0.5);
  c.addBox('glass_blue', 13.8, roof - f4, 0.24, -1.6, (f4 + roof) * 0.5, D * 0.5 - 2.8);

  // Rear & right-side concrete block closure so all 4 sides are enclosed
  c.addBox('concrete_light', W - 2.0, roof - f2, 0.6, -1.0, (f2 + roof) * 0.5, -D * 0.5 + 0.3, { solid: true });
  c.addBox('concrete_light', 0.6, roof - f2, D - 2.0, -W * 0.5 + 0.3, (f2 + roof) * 0.5, -1.0, { solid: true });
  c.addBox('concrete_light', 0.6, roof - f2, D - 6.8, W * 0.5 - 3.2, (f2 + roof) * 0.5, -4.6, { solid: true });

  // Rooftop Helipad ("H") marking on empty concrete roof deck!
  c.addBox('helipad_mark', 12.0, 0.06, 12.0, -4.0, roof + 0.03, -2.6, { uvScale: 1 / 12 });
  c.addRailingRun('metal_steel', 'glass_blue', -W * 0.5 + 0.4, -D * 0.5 + 0.4, W * 0.5 - 3.4, -D * 0.5 + 0.4, roof, 1.0, true);
  c.addRailingRun('metal_steel', 'glass_blue', -W * 0.5 + 0.4, D * 0.5 - 6.0, W * 0.5 - 3.4, D * 0.5 - 6.0, roof, 1.0, true);

  // Interior multi-floor core stair
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_steel',
    railMat: 'metal_steel',
    axis: 'x',
    centerCross: -5.8,
    startAlong: -8.5,
    endAlong: 0.5,
    yStart: f1,
    yEnd: f2,
    width: 2.6,
  });
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_steel',
    railMat: 'metal_steel',
    axis: 'x',
    centerCross: -5.8,
    startAlong: 0.5,
    endAlong: 9.0,
    yStart: f2,
    yEnd: f3,
    width: 2.6,
  });
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_steel',
    railMat: 'metal_steel',
    axis: 'x',
    centerCross: -5.8,
    startAlong: 9.0,
    endAlong: 0.5,
    yStart: f3,
    yEnd: f4,
    width: 2.6,
  });
  c.addStairFlight({
    treadMat: 'stair_stone',
    stringerMat: 'metal_steel',
    railMat: 'metal_steel',
    axis: 'x',
    centerCross: -5.8,
    startAlong: 0.5,
    endAlong: -8.5,
    yStart: f4,
    yEnd: roof,
    width: 2.6,
  });

  // Exterior terrace greenery modules
  c.addPlanter('concrete_light', 6.0, 0.65, 1.6, 5.2, f2, D * 0.5 - 1.2);
  c.addPlanter('concrete_light', 6.0, 0.65, 1.6, 4.2, f3, D * 0.5 - 2.4);

  return c.build({
    id: 'city_concrete_hospital',
    nameAr: 'المجمع الطبي الخرساني',
    materialTagAr: 'بلوك خرساني وزجاج أزرق ومعدن',
    footprintW: W + 6,
    footprintD: D + 6,
    height: roof + 2.4,
  });
}

// =========================================================================
// 5. NEXUS BASALT & GUNMETAL OFFICE (Ref IMG 6: Dark Stone + Metal + Warm Glass)
// =========================================================================
function buildNexusBasaltOffice(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 24;
  const D = 22;
  const f1 = 0.85;
  const f2 = 6.2;
  const f3 = 11.4;
  const f4 = 16.6;
  const f5 = 21.8;
  const roof = 26.8;

  c.addPlinth(
    'granite_dark',
    W + 3.4,
    f1 + 0.6,
    D + 3.6,
    0,
    (f1 - 0.6) * 0.5,
    0.5,
    { cx: 0, width: 10.0, zBack: D * 0.5 + 1.8 },
    0.16,
  );
  c.addEntrySteps('granite_dark', 'metal_gunmetal', 0, D * 0.5 + 1.8, D * 0.5 + 4.2, 0, f1, 10.0, 5);

  // Empty structural slabs with open stairwell cutouts all the way to the roof
  c.addBox('granite_dark', W - 0.4, 0.25, D - 0.4, 0, f1 - 0.125, 0, { walkableTop: true });
  c.addSlabWithCutout('concrete_raw', W - 0.8, 0.4, D - 4.4, 0, f2 - 0.2, -2.2, { minX: -7.4, maxX: 4.4, minZ: -6.9, maxZ: -3.9 });
  c.addSlabWithCutout('concrete_raw', W - 2.4, 0.4, D - 4.8, 0, f3 - 0.2, -2.4, { minX: -7.4, maxX: 4.4, minZ: -6.9, maxZ: -3.9 });
  c.addSlabWithCutout('concrete_raw', W - 3.6, 0.4, D - 5.4, -0.8, f4 - 0.2, -2.7, { minX: -7.4, maxX: 4.4, minZ: -6.9, maxZ: -3.9 });
  c.addSlabWithCutout('concrete_raw', W - 4.4, 0.4, D - 6.0, -1.2, f5 - 0.2, -3.0, { minX: -7.4, maxX: 4.4, minZ: -6.9, maxZ: -3.9 });
  c.addSlabWithCutout('granite_dark', W - 4.4, 0.45, D - 6.0, -1.2, roof - 0.22, -3.0, { minX: -7.4, maxX: 4.4, minZ: -6.9, maxZ: -3.9 });

  // Heavy dark split-face basalt podium base (Floor 1-2, signature Ref IMG 6!)
  c.addWallWithDoor('granite_dark', 'metal_bronze', W, f2 - f1, 0.9, 0, f1, D * 0.5 - 0.45, 'x', 6.8, 4.0);
  c.addBox('granite_dark', W, f2 - f1, 0.9, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.45, { solid: true });
  c.addBox('granite_dark', 0.9, f2 - f1, D, -W * 0.5 + 0.45, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('granite_dark', 0.9, f2 - f1, D, W * 0.5 - 0.45, (f1 + f2) * 0.5, 0, { solid: true });

  // Dramatic cantilevered gunmetal entrance canopy with warm linear LED strips
  c.addBox('metal_gunmetal', 13.6, 0.62, 5.6, 0, f1 + 4.35, D * 0.5 + 2.5);
  c.addBox('led_warm', 11.4, 0.1, 0.16, 0, f1 + 4.0, D * 0.5 + 3.2);
  c.addBox('led_warm', 11.4, 0.1, 0.16, 0, f1 + 4.0, D * 0.5 + 4.5);

  // Upper dark glass + brushed gunmetal + bronze perforated screen stepped floors
  const floors = [
    { yb: f2, yt: f3, fw: W - 1.6, fd: D - 2.4, ox: 0, oz: -0.6 },
    { yb: f3, yt: f4, fw: W - 3.2, fd: D - 3.8, ox: -0.6, oz: -1.4 },
    { yb: f4, yt: f5, fw: W - 4.4, fd: D - 5.2, ox: -1.0, oz: -2.0 },
    { yb: f5, yt: roof, fw: W - 5.2, fd: D - 6.2, ox: -1.2, oz: -2.6 },
  ];
  floors.forEach((fl, i) => {
    const h = fl.yt - fl.yb;
    const cy = (fl.yb + fl.yt) * 0.5;
    c.addBox('metal_gunmetal', fl.fw + 0.8, 0.55, fl.fd + 0.8, fl.ox, fl.yb + 0.12, fl.oz);
    c.addBox('led_warm', fl.fw + 0.5, 0.08, 0.12, fl.ox, fl.yb - 0.18, fl.oz + fl.fd * 0.5 + 0.25);
    c.addBox('glass_dark', fl.fw, h - 0.55, 0.24, fl.ox, cy + 0.15, fl.oz + fl.fd * 0.5);
    if (i === 0) {
      // Open doorway on Floor 2 +X wall aligned with top landing of exterior granite staircase (z = -3.1)!
      c.addWallWithDoor('glass_dark', 'metal_gunmetal', fl.fd, h - 0.55, 0.26, fl.ox + fl.fw * 0.5, fl.yb + 0.4, -3.1, 'z', 3.4, 3.3, 'glass_sliding');
    } else {
      c.addBox('glass_dark', 0.24, h - 0.55, fl.fd, fl.ox + fl.fw * 0.5, cy + 0.15, fl.oz);
    }
    c.addBox('granite_dark', fl.fw, h, 0.55, fl.ox, cy, fl.oz - fl.fd * 0.5, { solid: true });
    c.addBox('metal_gunmetal', 0.55, h, fl.fd, fl.ox - fl.fw * 0.5, cy, fl.oz, { solid: true });
    // Perforated bronze accent screen strip on alternating sides
    if (i % 2 === 0) {
      c.addBox('metal_bronze_perf', 4.6, h - 0.3, 0.24, fl.ox - fl.fw * 0.5 + 2.6, cy, fl.oz + fl.fd * 0.5 + 0.26);
    } else {
      c.addBox('metal_bronze_perf', 0.24, h - 0.3, 4.6, fl.ox + fl.fw * 0.5 + 0.26, cy, fl.oz + fl.fd * 0.5 - 2.6);
    }
  });

  // Heavy basalt corner vertical anchor buttress
  c.addBox('granite_dark', 4.2, roof - f1 + 1.2, 5.4, -W * 0.5 + 1.8, (f1 + roof + 1.2) * 0.5, -D * 0.5 + 3.2, { solid: true });

  // Rooftop sky deck parapet + greenery
  c.addRailingRun('metal_gunmetal', 'glass_dark', -W * 0.5 + 1.4, D * 0.5 - 5.8, W * 0.5 - 3.6, D * 0.5 - 5.8, roof, 1.15, true);
  c.addPlanter('metal_gunmetal', 5.8, 0.65, 1.5, 4.5, f2, D * 0.5 - 0.9);
  c.addPlanter('metal_gunmetal', 5.4, 0.65, 1.5, 3.8, f3, D * 0.5 - 1.9);
  c.addPlanter('granite_dark', 6.4, 0.72, 1.8, -4.0, roof, -4.2);

  // Exterior granite & bronze plaza side stairs up to Floor 2 terrace with landing pier
  c.addStairFlight({
    treadMat: 'granite_dark',
    stringerMat: 'metal_gunmetal',
    railMat: 'metal_bronze',
    glassRailMat: 'glass_dark',
    axis: 'z',
    centerCross: W * 0.5 + 1.5,
    startAlong: 8.6,
    endAlong: -1.6,
    yStart: f1,
    yEnd: f2,
    width: 2.4,
  });
  c.addBox('granite_dark', 3.0, 0.36, 3.0, W * 0.5 + 1.3, f2 - 0.18, -3.1, { walkableTop: true });
  c.addBox('metal_gunmetal', 0.45, f2, 0.45, W * 0.5 + 2.5, f2 * 0.5, -4.2, { solid: true });

  // Interior staircase rising through empty shell to Floor 5 & Roof
  for (let fl = 0; fl < 5; fl++) {
    const y0 = [f1, f2, f3, f4, f5][fl];
    const y1 = [f2, f3, f4, f5, roof][fl];
    c.addStairFlight({
      treadMat: 'granite_dark',
      stringerMat: 'metal_gunmetal',
      railMat: 'metal_bronze',
      axis: 'x',
      centerCross: -5.4,
      startAlong: fl % 2 === 0 ? -7.2 : 4.2,
      endAlong: fl % 2 === 0 ? 4.2 : -7.2,
      yStart: y0,
      yEnd: y1,
      width: 2.4,
    });
  }

  return c.build({
    id: 'nexus_basalt_office',
    nameAr: 'مقر نيكسوس المعدني',
    materialTagAr: 'حجر بازلت داكن ومعدن وزجاج',
    footprintW: W + 6,
    footprintD: D + 6,
    height: roof + 1.8,
  });
}

// =========================================================================
// 6. AURELIAN MARBLE & GOLD HOTEL (Ref IMG 10: Carrara Gold Marble + Brass Glass)
// =========================================================================
function buildAurelianGoldHotel(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 24;
  const D = 20;
  const f1 = 0.72;
  const f2 = 6.2;
  const f3 = 11.4;
  const f4 = 16.6;
  const f5 = 21.8;
  const roof = 26.8;

  c.addPlinth(
    'marble_white',
    W + 4.4,
    f1 + 0.6,
    D + 4.8,
    0,
    (f1 - 0.6) * 0.5,
    0.9,
    { cx: 0, width: 10.6, zBack: D * 0.5 + 3.0 },
    0.14,
  );
  c.addEntrySteps('marble_white', 'metal_gold', 0, D * 0.5 + 3.0, D * 0.5 + 5.2, 0, f1, 10.6, 5);

  // Grand sweeping curved white marble & brushed brass porte-cochère canopy (Ref IMG 10!)
  c.addRoundedSlab('marble_white', 15.6, 8.2, 2.8, 0.78, f1 + 4.4, 0, D * 0.5 + 3.2, 0.14);
  c.addRoundedSlab('metal_gold', 15.9, 8.5, 2.9, 0.14, f1 + 4.25, 0, D * 0.5 + 3.2, 0.25);
  c.addRoundedSlab('led_warm', 14.2, 6.8, 2.4, 0.08, f1 + 4.16, 0, D * 0.5 + 3.2, 0.2);

  // Empty podium floor slab + golden glass lobby
  c.addBox('marble_white', W - 0.4, 0.26, D - 0.4, 0, f1 - 0.13, 0, { walkableTop: true });
  c.addWallWithDoor('glass_gold', 'metal_gold', W, f2 - f1, 0.24, 0, f1, D * 0.5 - 0.15, 'x', 6.8, 3.9);
  c.addBox('marble_white', W, f2 - f1, 0.55, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.28, { solid: true });
  c.addBox('marble_white', 0.55, f2 - f1, D, -W * 0.5 + 0.28, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('glass_gold', 0.24, f2 - f1, D - 0.6, W * 0.5 - 0.15, (f1 + f2) * 0.5, 0, { solid: true });

  // Sweeping stacked rounded Carrara marble balconies + golden glass curtain core
  const levels = [
    { y: f2, w: W + 1.8, d: D + 1.4 },
    { y: f3, w: W - 1.4, d: D - 1.2 },
    { y: f4, w: W - 2.6, d: D - 2.4 },
    { y: f5, w: W - 3.6, d: D - 3.2 },
    { y: roof, w: W - 4.2, d: D - 3.8 },
  ];
  const hotelStairHole = { minX: -6.7, maxX: 4.4, minZ: -6.8, maxZ: -4.0 };
  levels.forEach((lv, i) => {
    c.addRoundedSlab('marble_white', lv.w, lv.d, 3.4, 0.62, lv.y - 0.55, 0, 0, 0.12, hotelStairHole);
    c.addRoundedSlab('metal_gold', lv.w + 0.24, lv.d + 0.24, 3.5, 0.14, lv.y - 0.62, 0, 0, 0.25, hotelStairHole);
    c.addRoundedSlab('led_warm', lv.w - 0.8, lv.d - 0.8, 2.9, 0.08, lv.y - 0.7, 0, 0, 0.2, hotelStairHole);
    // Walkable interior empty slab with open stairwell cutout directly over the interior stair!
    c.addSlabWithCutout('marble_white', lv.w - 2.6, 0.22, lv.d - 5.2, 0, lv.y - 0.11, -1.8, hotelStairHole);
    if (i < levels.length - 1) {
      const nextY = levels[i + 1].y;
      const h = nextY - lv.y - 0.5;
      c.addBox('glass_gold', lv.w - 3.4, h, 0.22, 0, lv.y + h * 0.5, lv.d * 0.5 - 2.1);
      c.addBox('glass_gold', 0.22, h, lv.d - 4.2, lv.w * 0.5 - 1.8, lv.y + h * 0.5, 0);
      c.addBox('glass_gold', 0.22, h, lv.d - 4.2, -lv.w * 0.5 + 1.8, lv.y + h * 0.5, 0);
      c.addBox('marble_white', lv.w - 3.4, h, 0.5, 0, lv.y + h * 0.5, -lv.d * 0.5 + 1.8, { solid: true });
      // Brass vertical accent fins
      for (const fx of [-5.8, 0, 5.8]) {
        c.addBox('metal_gold', 0.22, h, 0.52, fx, lv.y + h * 0.5, lv.d * 0.5 - 2.0);
      }
      // Balcony planter greenery
      c.addPlanter('marble_white', 4.4, 0.58, 1.3, -lv.w * 0.5 + 4.4, lv.y, lv.d * 0.5 - 0.9);
    }
  });

  // Twin vertical marble spire fins framing silhouette
  for (const sx of [-1, 1] as const) {
    c.addBox('marble_white', 1.4, roof + 4.2, 3.6, sx * (W * 0.5 - 2.2), (roof + 4.2) * 0.5, -D * 0.5 + 2.4, { solid: true });
    c.addBox('metal_gold', 0.28, roof + 5.8, 0.48, sx * (W * 0.5 - 1.4), (roof + 5.8) * 0.5, -D * 0.5 + 4.2);
  }

  // Rooftop sky terrace glass railing
  c.addRailingRun('metal_gold', 'glass_clear', -W * 0.5 + 3.0, D * 0.5 - 3.0, W * 0.5 - 3.0, D * 0.5 - 3.0, roof, 1.15, true);

  // Interior staircase rising floor by floor to rooftop sky deck
  for (let fl = 0; fl < 5; fl++) {
    const y0 = [f1, f2, f3, f4, f5][fl];
    const y1 = [f2, f3, f4, f5, roof][fl];
    c.addStairFlight({
      treadMat: 'marble_white',
      stringerMat: 'metal_gold',
      railMat: 'metal_gold',
      glassRailMat: 'glass_clear',
      axis: 'x',
      centerCross: -5.4,
      startAlong: fl % 2 === 0 ? -6.5 : 4.2,
      endAlong: fl % 2 === 0 ? 4.2 : -6.5,
      yStart: y0,
      yEnd: y1,
      width: 2.3,
    });
  }

  return c.build({
    id: 'aurelian_gold_hotel',
    nameAr: 'فندق أوريليان الرخامي',
    materialTagAr: 'رخام أبيض مذهب وزجاج ذهبي',
    footprintW: W + 6,
    footprintD: D + 8,
    height: roof + 5.8,
  });
}

// =========================================================================
// 7. IRON & OAK WORKSHOP (Ref IMG 8: Weathered Timber + Riveted Steel + Ext Stairs)
// =========================================================================
function buildIronOakWorkshop(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 22;
  const D = 18;
  const f1 = 0.55;
  const f2 = 5.4;
  const roof = 10.2;

  c.addPlinth(
    'concrete_raw',
    W + 3.2,
    f1 + 0.6,
    D + 3.4,
    0,
    (f1 - 0.6) * 0.5,
    0.4,
    { cx: -2.5, width: 6.2, zBack: D * 0.5 + 1.4 },
    0.22,
  );
  c.addEntrySteps('wood_weathered', 'metal_steel', -2.5, D * 0.5 + 1.4, D * 0.5 + 3.2, 0, f1, 6.2, 3);

  // Empty floor slabs with open stairwell cutout on Floor 2
  c.addBox('concrete_raw', W - 0.4, 0.24, D - 0.4, 0, f1 - 0.12, 0, { walkableTop: true });
  c.addSlabWithCutout('wood_weathered', W - 0.6, 0.36, D - 4.8, 0, f2 - 0.18, -2.4, { minX: -7.7, maxX: 1.7, minZ: -6.6, maxZ: -3.8 });
  c.addBox('concrete_raw', W - 0.4, 0.42, D - 0.4, 0, roof - 0.21, 0, { walkableTop: true });

  // Heavy weathered oak + riveted steel facade (flush inside corner steel buttresses!)
  c.addWallWithDoor('wood_weathered', 'metal_steel', W, f2 - f1, 0.55, 0, f1, D * 0.5 - 0.28, 'x', 5.2, 3.6);
  c.addBox('metal_steel', W, f2 - f1, 0.55, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.28, { solid: true });
  c.addBox('metal_steel', 0.55, f2 - f1, D, -W * 0.5 + 0.28, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('wood_weathered', 0.55, f2 - f1, D, W * 0.5 - 0.28, (f1 + f2) * 0.5, 0, { solid: true });

  // Storefront multi-pane warm workshop windows flanking central door
  c.addBox('glass_gold', 5.4, 2.8, 0.16, 6.4, f1 + 2.0, D * 0.5 + 0.04);
  c.addBox('metal_steel', 5.6, 0.18, 0.28, 6.4, f1 + 3.45, D * 0.5 + 0.08);
  c.addBox('metal_steel', 5.6, 0.18, 0.28, 6.4, f1 + 0.55, D * 0.5 + 0.08);
  c.addBox('glass_gold', 5.4, 2.8, 0.16, -6.4, f1 + 2.0, D * 0.5 + 0.04);
  c.addBox('metal_steel', 5.6, 0.18, 0.28, -6.4, f1 + 3.45, D * 0.5 + 0.08);
  c.addBox('metal_steel', 5.6, 0.18, 0.28, -6.4, f1 + 0.55, D * 0.5 + 0.08);

  // Overhanging timber awnings supported by diagonal steel struts (Ref IMG 8!)
  c.addBox('wood_weathered', 19.6, 0.28, 3.4, 0, f1 + 4.05, D * 0.5 + 1.5, { rx: 0.16 });
  for (const sx of [-8.0, -2.6, 2.6, 8.0]) {
    c.addBox('metal_steel', 0.16, 0.16, 2.8, sx, f1 + 3.4, D * 0.5 + 0.9, { rx: 0.58 });
  }
  c.addBox('led_warm', 17.8, 0.09, 0.14, 0, f1 + 3.85, D * 0.5 + 1.0);

  // Upper floor weathered timber + doorway aligned with +X exterior stair landing (z = -3.2)!
  c.addBox('wood_weathered', W - 0.8, roof - f2, 0.5, 0, (f2 + roof) * 0.5, -D * 0.5 + 0.25, { solid: true });
  c.addBox('metal_steel', 0.5, roof - f2, D - 0.8, -W * 0.5 + 0.25, (f2 + roof) * 0.5, 0, { solid: true });
  c.addWallWithDoor('metal_steel', 'wood_warm', D - 0.8, roof - f2, 0.5, W * 0.5 - 0.25, f2, -3.2, 'z', 3.4, 3.2, 'metal_double');
  c.addWallWithDoor('wood_weathered', 'metal_steel', W - 0.8, roof - f2, 0.5, 0, f2, D * 0.5 - 0.25, 'x', 4.6, 3.2);

  // Heavy industrial riveted corner buttress stacks (back +X shifted inward slightly to leave roof stair exit clear!)
  c.addBox('metal_steel', 2.4, roof + 1.2, 2.6, -(W * 0.5 - 0.9), (roof + 1.2) * 0.5, -D * 0.5 + 1.0, { solid: true });
  c.addBox('metal_steel', 1.8, roof + 0.5, 1.8, -(W * 0.5 - 0.7), (roof + 0.5) * 0.5, D * 0.5 - 0.7, { solid: true });
  c.addBox('metal_steel', 1.8, roof + 0.5, 1.8, W * 0.5 - 0.7, (roof + 0.5) * 0.5, D * 0.5 - 0.7, { solid: true });
  // Rooftop industrial bulkhead & vent stack
  c.addBox('metal_steel', 6.4, 3.0, 5.2, -5.2, roof + 1.5, -3.2, { solid: true });
  c.addCyl('metal_gunmetal', 0.42, 0.52, 4.4, -7.2, roof + 4.4, -4.4, 10);
  c.addRailingRun('metal_steel', null, -W * 0.5 + 0.4, D * 0.5 - 0.4, W * 0.5 - 0.4, D * 0.5 - 0.4, roof, 1.05, true);

  // Exterior industrial steel stair climbing right (+X) wall all the way to the ROOF with structural post
  c.addStairFlight({
    treadMat: 'metal_steel',
    stringerMat: 'metal_gunmetal',
    railMat: 'metal_bronze',
    axis: 'z',
    centerCross: W * 0.5 + 1.45,
    startAlong: 8.2,
    endAlong: -1.4,
    yStart: f1,
    yEnd: f2,
    width: 2.1,
  });
  c.addBox('metal_steel', 2.9, 0.35, 3.4, W * 0.5 + 1.45, f2 - 0.175, -3.2, { walkableTop: true });
  c.addBox('metal_gunmetal', 0.4, f2, 0.4, W * 0.5 + 2.55, f2 * 0.5, -4.5, { solid: true });
  c.addStairFlight({
    treadMat: 'metal_steel',
    stringerMat: 'metal_gunmetal',
    railMat: 'metal_bronze',
    axis: 'z',
    centerCross: W * 0.5 + 1.45,
    startAlong: -1.6,
    endAlong: -9.2,
    yStart: f2,
    yEnd: roof,
    width: 2.1,
  });

  // Interior timber staircase: Floor 1 -> Floor 2
  c.addStairFlight({
    treadMat: 'wood_weathered',
    stringerMat: 'metal_steel',
    railMat: 'wood_warm',
    axis: 'x',
    centerCross: -5.2,
    startAlong: -7.5,
    endAlong: 1.5,
    yStart: f1,
    yEnd: f2,
    width: 2.3,
  });

  return c.build({
    id: 'iron_oak_workshop',
    nameAr: 'ورشة الحديد والبلوط',
    materialTagAr: 'خشب وفولاذ مبرشم وخرسانة',
    footprintW: W + 6,
    footprintD: D + 6,
    height: roof + 6.4,
  });
}

// =========================================================================
// 8. NOVA GLASS VOID-STACK TOWER (Ref IMG 7 / 12 / 14: Glass + Concrete Cubes + Wood)
// =========================================================================
function buildNovaGlassTower(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 24;
  const D = 22;
  const f1 = 0.65;
  const floorH = 5.0;
  const numFloors = 6;
  const roof = f1 + floorH * numFloors;

  c.addPlinth(
    'concrete_light',
    W + 3.4,
    f1 + 0.6,
    D + 3.4,
    0,
    (f1 - 0.6) * 0.5,
    0.3,
    { cx: 0, width: 9.2, zBack: D * 0.5 + 1.6 },
    0.16,
  );
  c.addEntrySteps('concrete_light', 'metal_gunmetal', 0, D * 0.5 + 1.6, D * 0.5 + 3.8, 0, f1, 9.2, 4);

  // Empty ground floor lobby slab
  c.addBox('concrete_light', W - 0.4, 0.24, D - 0.4, 0, f1 - 0.12, 0, { walkableTop: true });
  c.addWallWithDoor('glass_blue', 'metal_gunmetal', W, floorH, 0.26, 0, f1, D * 0.5 - 0.15, 'x', 6.4, 3.8);
  c.addBox('concrete_light', W, floorH, 0.55, 0, f1 + floorH * 0.5, -D * 0.5 + 0.28, { solid: true });
  c.addBox('glass_clear', 0.26, floorH, D - 0.6, -W * 0.5 + 0.15, f1 + floorH * 0.5, 0);
  c.addBox('glass_clear', 0.26, floorH, D - 0.6, W * 0.5 - 0.15, f1 + floorH * 0.5, 0);

  // Signature stacked offset cantilevered glass & concrete-block cubes ("Void Stack"!)
  for (let i = 1; i < numFloors; i++) {
    const yb = f1 + i * floorH;
    const ox = i % 2 === 0 ? -1.6 : 1.6;
    const oz = i % 3 === 0 ? 1.0 : -0.8;
    const fw = W - 2.0 - (i > 3 ? 1.4 : 0);
    const fd = D - 2.6 - (i > 3 ? 1.4 : 0);

    // Concrete block frame slab with open stairwell cutout directly over the scissor stair
    c.addSlabWithCutout('concrete_light', fw + 0.8, 0.48, fd + 0.8, ox, yb - 0.24, oz, { minX: -6.7, maxX: 4.7, minZ: -6.2, maxZ: -3.4 }, 0.18);
    c.addBox('led_cyan', fw + 0.2, 0.08, 0.12, ox, yb - 0.5, oz + fd * 0.5 + 0.25);

    // Glass cube sides (hollow inside!)
    c.addBox('glass_blue', fw, floorH - 0.48, 0.24, ox, yb + (floorH - 0.48) * 0.5, oz + fd * 0.5);
    c.addBox('glass_clear', 0.24, floorH - 0.48, fd, ox + fw * 0.5, yb + (floorH - 0.48) * 0.5, oz);
    c.addBox('glass_clear', 0.24, floorH - 0.48, fd, ox - fw * 0.5, yb + (floorH - 0.48) * 0.5, oz);
    c.addBox('concrete_light', fw, floorH - 0.48, 0.5, ox, yb + (floorH - 0.48) * 0.5, oz - fd * 0.5, { solid: true });

    // Alternating warm wood louver screens + planted balcony strip (Ref IMG 14!)
    const screenX = i % 2 === 0 ? ox + fw * 0.5 - 3.6 : ox - fw * 0.5 + 3.6;
    c.addLouverScreen('wood_warm', screenX - 1.8, oz + fd * 0.5 + 0.24, screenX + 1.8, oz + fd * 0.5 + 0.24, yb, floorH - 0.6, 8);
    c.addPlanter('concrete_light', 5.2, 0.55, 1.4, -screenX * 0.6, yb, oz + fd * 0.5 + 0.9);
  }

  // Rooftop sky deck with open stairwell cutout + steel pergola frame + glass parapet
  c.addSlabWithCutout('concrete_light', W - 2.6, 0.48, D - 3.2, 0, roof - 0.24, -0.4, { minX: -6.7, maxX: 4.7, minZ: -6.2, maxZ: -3.4 });
  c.addRailingRun('metal_gunmetal', 'glass_blue', -W * 0.5 + 1.6, D * 0.5 - 2.2, W * 0.5 - 1.6, D * 0.5 - 2.2, roof, 1.15, true);
  c.addRailingRun('metal_gunmetal', 'glass_blue', -W * 0.5 + 1.6, -D * 0.5 + 1.4, W * 0.5 - 1.6, -D * 0.5 + 1.4, roof, 1.15, true);
  // Roof pergola slats
  for (let px = -7.0; px <= 7.0; px += 2.3) {
    c.addBox('wood_warm', 0.22, 0.26, 8.2, px, roof + 3.3, -1.6);
  }
  for (const sx of [-7.2, 7.2]) {
    for (const sz of [-5.2, 2.0]) {
      c.addBox('metal_gunmetal', 0.28, 3.3, 0.28, sx, roof + 1.65, sz);
    }
  }

  // Interior scissor staircase climbing all 6 floors up to rooftop deck!
  for (let fl = 0; fl < numFloors; fl++) {
    const y0 = f1 + fl * floorH;
    const y1 = y0 + floorH;
    c.addStairFlight({
      treadMat: 'stair_stone',
      stringerMat: 'metal_gunmetal',
      railMat: 'metal_gunmetal',
      glassRailMat: 'glass_clear',
      axis: 'x',
      centerCross: -4.8,
      startAlong: fl % 2 === 0 ? -6.5 : 4.5,
      endAlong: fl % 2 === 0 ? 4.5 : -6.5,
      yStart: y0,
      yEnd: y1,
      width: 2.3,
    });
  }

  return c.build({
    id: 'nova_glass_tower',
    nameAr: 'برج نوفا الزجاجي',
    materialTagAr: 'زجاج وفولاذ وبلوك خرساني وخشب',
    footprintW: W + 6,
    footprintD: D + 6,
    height: roof + 3.6,
  });
}

export function buildAllModernBuildingPrototypes(): Record<
  ModernBuildingTypeId,
  ModernBuildingPrototype
> {
  return {
    atelier_marble_pavilion: buildAtelierMarblePavilion(),
    aurelia_sandstone_academy: buildAureliaSandstoneAcademy(),
    meridian_brick_mall: buildMeridianBrickMall(),
    city_concrete_hospital: buildCityConcreteHospital(),
    nexus_basalt_office: buildNexusBasaltOffice(),
    aurelian_gold_hotel: buildAurelianGoldHotel(),
    iron_oak_workshop: buildIronOakWorkshop(),
    nova_glass_tower: buildNovaGlassTower(),
  };
}

export const ALL_BUILDING_TYPE_IDS: readonly ModernBuildingTypeId[] = [
  'atelier_marble_pavilion',
  'aurelia_sandstone_academy',
  'meridian_brick_mall',
  'city_concrete_hospital',
  'nexus_basalt_office',
  'aurelian_gold_hotel',
  'iron_oak_workshop',
  'nova_glass_tower',
];

/**
 * 9th SPECIAL UNIQUE LANDMARK: نقابة الصيادين (Hunters' Guild)
 * Placed ONCE near Iron Harbor (ميناء الحديد الحديث) as unique direct meshes — NEVER instanced or cloned!
 * Hollow multi-story interior with exterior flank stairs and interior scissor staircase to the observatory roof.
 */
export function buildHuntersGuildLandmark(): ModernBuildingPrototype {
  const c = new BuildingCollector();
  const W = 34;
  const D = 26;
  const f1 = 1.05;
  const f2 = 7.4;
  const f3 = 13.6;
  const roof = 19.8;

  // Monumental stepped dark granite & gold-veined dark marble plinth (buried -0.7m into ground)
  c.addPlinth(
    'granite_dark',
    W + 8.0,
    f1 + 0.7,
    D + 7.2,
    0,
    (f1 - 0.7) * 0.5,
    0.8,
    { cx: 0, width: 14.0, zBack: D * 0.5 + 2.4 },
    0.14,
  );
  c.addPlinth(
    'marble_dark',
    W + 2.8,
    0.24,
    D + 2.4,
    0,
    f1 - 0.08,
    0,
    { cx: 0, width: 14.0, zBack: D * 0.5 + 2.4 },
    0.14,
  );
  // Wide 14m ceremonial entry steps on +Z front
  c.addEntrySteps('marble_dark', 'metal_gold', 0, D * 0.5 + 2.4, D * 0.5 + 6.2, 0, f1, 14.0, 6);
  // Glowing cyan welcome runner strips along the entry plaza
  for (const sx of [-7.4, 7.4]) {
    c.addBox('led_cyan', 0.24, 0.12, 4.2, sx, f1 - 0.04, D * 0.5 + 4.0);
  }

  // Hollow bare interior floor slabs with open stairwell cutouts up to the observatory deck!
  c.addBox('marble_dark', W - 0.8, 0.26, D - 0.8, 0, f1 - 0.13, 0, { walkableTop: true });
  c.addSlabWithCutout('concrete_raw', W - 1.2, 0.44, D - 6.0, 0, f2 - 0.22, -3.0, { minX: -8.6, maxX: 6.6, minZ: -7.5, maxZ: -4.1 });
  c.addSlabWithCutout('concrete_raw', W - 4.4, 0.44, D - 8.4, 0, f3 - 0.22, -4.2, { minX: -8.6, maxX: 6.6, minZ: -7.5, maxZ: -4.1 });
  c.addSlabWithCutout('granite_dark', W - 4.0, 0.48, D - 8.0, 0, roof - 0.24, -4.0, { minX: -8.6, maxX: 6.6, minZ: -7.5, maxZ: -4.1 });

  // Monumental ground-floor enclosure with 10m open grand portal doorway
  c.addWallWithDoor('marble_dark', 'metal_gold', W, f2 - f1, 0.72, 0, f1, D * 0.5 - 0.36, 'x', 10.0, 5.2);
  c.addBox('marble_dark', W, f2 - f1, 0.72, 0, (f1 + f2) * 0.5, -D * 0.5 + 0.36, { solid: true });
  c.addBox('granite_dark', 0.72, f2 - f1, D, -W * 0.5 + 0.36, (f1 + f2) * 0.5, 0, { solid: true });
  c.addBox('granite_dark', 0.72, f2 - f1, D, W * 0.5 - 0.36, (f1 + f2) * 0.5, 0, { solid: true });

  // Signature brushed-gold vaulted entrance arch + sapphire glass + cyan LED rim
  c.addVaultArch('metal_gold', 0, f1, D * 0.5 + 1.9, 6.8, 7.55, 4.6, 26, 0.18);
  c.addVaultArch('glass_blue', 0, f1, D * 0.5 + 1.75, 6.4, 6.78, 4.0, 24, 0.18);
  c.addVaultArch('led_cyan', 0, f1 + 0.06, D * 0.5 + 4.12, 6.56, 6.76, 0.22, 24, 0.2);
  for (const sx of [-1, 1] as const) {
    c.addBox('marble_dark', 1.4, 2.2, 5.0, sx * 7.2, f1 + 1.1, D * 0.5 + 1.9, { solid: true });
    c.addBox('metal_gold', 1.56, 0.24, 5.2, sx * 7.2, f1 + 2.25, D * 0.5 + 1.9);
  }

  // Glowing Hunter Emblem halo crest floating above the grand arch
  c.addCyl('metal_gold', 2.25, 2.25, 0.24, 0, f2 + 3.4, D * 0.5 + 0.65, 28, {
    rx: Math.PI * 0.5,
  });
  c.addCyl('glass_blue', 1.95, 1.95, 0.3, 0, f2 + 3.4, D * 0.5 + 0.66, 24, {
    rx: Math.PI * 0.5,
  });
  c.addCyl('led_cyan', 1.52, 1.52, 0.34, 0, f2 + 3.4, D * 0.5 + 0.67, 6, {
    rx: Math.PI * 0.5,
  });

  // Flanking sapphire curtain-wall wing towers rising past the roof cornice
  for (const sx of [-1, 1] as const) {
    const tx = sx * (W * 0.5 - 3.6);
    c.addBox('marble_dark', 7.2, roof + 2.8 - f1, 8.8, tx, (f1 + roof + 2.8) * 0.5, D * 0.5 - 4.4, {
      solid: true,
    });
    c.addBox('glass_blue', 5.2, roof - f1 - 1.4, 0.32, tx, (f1 + roof) * 0.5, D * 0.5 + 0.12);
    c.addBox('metal_gold', 0.34, roof + 4.2 - f1, 0.42, tx - sx * 2.55, (f1 + roof + 4.2) * 0.5, D * 0.5 + 0.26);
    c.addBox('metal_gold', 0.34, roof + 4.2 - f1, 0.42, tx + sx * 2.55, (f1 + roof + 4.2) * 0.5, D * 0.5 + 0.26);
    c.addBox('led_cyan', 0.18, roof + 1.8 - f1, 0.22, tx, (f1 + roof + 1.8) * 0.5, D * 0.5 + 0.34);
    c.addBox('metal_gold', 7.8, 0.65, 9.4, tx, roof + 2.8, D * 0.5 - 4.4);
  }

  // Upper cantilevered marble & gold cornice slabs (with open interior scissor-stair cutout!)
  const guildStairHole = { minX: -8.6, maxX: 6.6, minZ: -7.4, maxZ: -4.2 };
  c.addRoundedSlab('marble_dark', W + 3.2, D + 2.2, 3.0, 1.05, f2 - 0.5, 0, 0.2, 0.14, guildStairHole);
  c.addRoundedSlab('metal_gold', W + 3.5, D + 2.5, 3.1, 0.16, f2 - 0.62, 0, 0.2, 0.24, guildStairHole);
  c.addRoundedSlab('led_cyan', W + 2.4, D + 1.4, 2.6, 0.1, f2 - 0.72, 0, 0.2, 0.2, guildStairHole);

  c.addRoundedSlab('marble_dark', W - 1.4, D - 1.4, 3.0, 0.95, f3 - 0.45, 0, -0.6, 0.14, guildStairHole);
  c.addRoundedSlab('metal_gold', W - 1.1, D - 1.1, 3.1, 0.16, f3 - 0.58, 0, -0.6, 0.24, guildStairHole);
  c.addRoundedSlab('led_warm', W - 2.0, D - 2.0, 2.6, 0.1, f3 - 0.66, 0, -0.6, 0.2, guildStairHole);

  // Upper hollow hall sapphire glass walls
  c.addBox('glass_blue', W - 15.0, f3 - f2, 0.28, 0, (f2 + f3) * 0.5, D * 0.5 - 1.4);
  c.addBox('glass_blue', W - 14.0, roof - f3, 0.28, 0, (f3 + roof) * 0.5, D * 0.5 - 2.4);
  c.addBox('marble_dark', W - 2.0, roof - f2, 0.6, 0, (f2 + roof) * 0.5, -D * 0.5 + 0.5, { solid: true });
  // Upper hall side walls with grand doorways aligned dead-center with BOTH exterior flank stair landings (z = -4.3)!
  c.addWallWithDoor('glass_dark', 'metal_gold', D - 6.0, f3 - f2, 0.28, -W * 0.5 + 0.8, f2, -4.0, 'z', 3.6, 3.6, 'bronze_grand');
  c.addWallWithDoor('glass_dark', 'metal_gold', D - 6.0, f3 - f2, 0.28, W * 0.5 - 0.8, f2, -4.0, 'z', 3.6, 3.6, 'bronze_grand');
  c.addBox('glass_dark', 0.28, roof - f3, D - 6.0, -W * 0.5 + 0.8, (f3 + roof) * 0.5, -1.5);
  c.addBox('glass_dark', 0.28, roof - f3, D - 6.0, W * 0.5 - 0.8, (f3 + roof) * 0.5, -1.5);

  // Rooftop sky parapet, glowing beacon observatory spire & gold halo rings
  c.addRailingRun('metal_gold', 'glass_blue', -W * 0.5 + 2.4, D * 0.5 - 4.2, W * 0.5 - 2.4, D * 0.5 - 4.2, roof, 1.25, true);
  c.addRailingRun('metal_gold', 'glass_blue', -W * 0.5 + 2.4, -D * 0.5 + 1.2, W * 0.5 - 2.4, -D * 0.5 + 1.2, roof, 1.25, true);
  c.addCyl('marble_dark', 4.6, 5.4, 2.8, 0, roof + 1.4, -4.0, 20, { solidBox: true });
  c.addCyl('glass_blue', 4.2, 4.2, 3.6, 0, roof + 4.4, -4.0, 20, { solidBox: true });
  c.addCyl('metal_gold', 4.9, 4.9, 0.48, 0, roof + 6.4, -4.0, 20);
  c.addCyl('led_cyan', 4.5, 4.5, 0.24, 0, roof + 6.1, -4.0, 20);
  c.addCyl('metal_gold', 0.22, 0.85, 11.5, 0, roof + 12.1, -4.0, 12);
  c.addCyl('led_cyan', 0.42, 0.42, 1.2, 0, roof + 18.2, -4.0, 12);

  // Twin exterior monumental flank stairs climbing from podium to Floor 2 terrace with marble piers
  for (const sx of [-1, 1] as const) {
    c.addStairFlight({
      treadMat: 'marble_dark',
      stringerMat: 'metal_gold',
      railMat: 'metal_gold',
      glassRailMat: 'glass_blue',
      axis: 'z',
      centerCross: sx * (W * 0.5 + 2.1),
      startAlong: 10.6,
      endAlong: -2.6,
      yStart: f1,
      yEnd: f2,
      width: 2.8,
    });
    c.addBox('marble_dark', 3.4, 0.42, 3.4, sx * (W * 0.5 + 1.9), f2 - 0.21, -4.3, { walkableTop: true });
    c.addBox('marble_dark', 0.85, f2, 0.85, sx * (W * 0.5 + 3.1), f2 * 0.5, -5.4, { solid: true });
  }

  // Interior scissor staircase climbing all 3 empty floors up to the rooftop observatory deck
  for (let fl = 0; fl < 3; fl++) {
    const y0 = [f1, f2, f3][fl];
    const y1 = [f2, f3, roof][fl];
    c.addStairFlight({
      treadMat: 'marble_dark',
      stringerMat: 'metal_gold',
      railMat: 'metal_gold',
      glassRailMat: 'glass_blue',
      axis: 'x',
      centerCross: -5.8,
      startAlong: fl % 2 === 0 ? -8.4 : 6.4,
      endAlong: fl % 2 === 0 ? 6.4 : -8.4,
      yStart: y0,
      yEnd: y1,
      width: 2.8,
    });
  }

  return c.build({
    id: 'hunters_guild_landmark' as ModernBuildingTypeId,
    nameAr: 'نقابة الصيادين',
    materialTagAr: 'رخام أسود مذهب وزجاج ياقوتي ونبض نيون سماوي',
    footprintW: W + 8,
    footprintD: D + 9,
    height: roof + 18.8,
  });
}
