import * as THREE from 'three';
import type { BuildingMaterialLibrary } from './buildingMaterials';
import type { WorldDoorEntry } from './realCityDistricts';

/**
 * Interactive Proximity & Touch-Opening Doors + Grand City Gates System.
 *
 * - Every building doorway (all 8 modern buildings, Hunters' Guild, attached row shops/townhouses)
 *   AND all 12 giant perimeter city gates get real animated double-leaf doors!
 * - Ultra-lightweight pooled activation: mounts only doors within 95m (gates within 280m).
 * - Smooth exponential easing: slides/opens automatically as the player touches the door or
 *   gets very close (<= 3.1m for buildings, <= 15m for city gates), and closes gently behind them.
 * - Real solid collision while closed (openAmount < 0.68), clearing smoothly as the leaves retract.
 */

interface ActiveDoorRig {
  entry: WorldDoorEntry;
  openAmount: number;
  targetOpen: number;
  group: THREE.Group;
  leftLeaf: THREE.Mesh;
  rightLeaf: THREE.Mesh;
}

export interface InteractiveDoorsStats {
  totalDoorsRegistered: number;
  totalGatesRegistered: number;
  activeNearbyRigs: number;
  openDoorsNow: number;
}

export interface InteractiveDoorsSystem {
  group: THREE.Group;
  update: (playerPos: THREE.Vector3, dt: number) => void;
  resolveCollision: (pos: THREE.Vector3, radius: number) => void;
  getStats: () => InteractiveDoorsStats;
  getDoorStatesNear: (
    x: number,
    z: number,
    radius: number,
  ) => Array<{ id: string; x: number; z: number; y: number; isGate: boolean; openAmount: number }>;
  dispose: () => void;
}

export function createInteractiveDoorsSystem(
  scene: THREE.Scene,
  matLib: BuildingMaterialLibrary,
  entries: readonly WorldDoorEntry[],
): InteractiveDoorsSystem {
  const group = new THREE.Group();
  group.name = 'karins_interactive_doors';
  scene.add(group);

  // Shared unit box geometry reused by every door leaf (zero per-door geometry allocations!)
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  // Spatial bucket index (100m cells) for O(1) proximity & collision queries
  const cellIndex = new Map<string, WorldDoorEntry[]>();
  const cKey = (cx: number, cz: number) => `${cx},${cz}`;
  let totalGates = 0;

  for (const e of entries) {
    if (e.isGate) totalGates++;
    const k = cKey(Math.floor(e.x / 100), Math.floor(e.z / 100));
    let list = cellIndex.get(k);
    if (!list) {
      list = [];
      cellIndex.set(k, list);
    }
    list.push(e);
  }

  // Always keep gate entries in a fast flat list (only 12 total!)
  const gateEntries = entries.filter((e) => e.isGate);

  // Material lookup by door style (reuses shared PBR library)
  const getLeafMaterial = (style: WorldDoorEntry['style']): THREE.Material => {
    switch (style) {
      case 'glass_sliding':
        return matLib.materials.glass_clear;
      case 'wood_double':
        return matLib.materials.wood_warm;
      case 'bronze_grand':
        return matLib.materials.metal_bronze;
      case 'city_gate':
        return matLib.materials.metal_gunmetal;
      case 'metal_double':
      default:
        return matLib.materials.metal_steel;
    }
  };

  const getTrimMaterial = (style: WorldDoorEntry['style']): THREE.Material => {
    switch (style) {
      case 'city_gate':
      case 'bronze_grand':
        return matLib.materials.metal_gold;
      case 'glass_sliding':
        return matLib.materials.metal_gunmetal;
      default:
        return matLib.materials.metal_bronze;
    }
  };

  const activeRigs = new Map<string, ActiveDoorRig>();

  const mountRig = (e: WorldDoorEntry): ActiveDoorRig => {
    const rigGroup = new THREE.Group();
    rigGroup.position.set(e.x, e.yBottom, e.z);
    // Align local +X along the doorway span
    const baseRot = e.axis === 'z' ? e.rotY + Math.PI * 0.5 : e.rotY;
    rigGroup.rotation.y = baseRot;

    const leafW = e.width * 0.5;
    const leafMat = getLeafMaterial(e.style);
    const trimMat = getTrimMaterial(e.style);

    const makeLeaf = (side: -1 | 1): THREE.Mesh => {
      const m = new THREE.Mesh(unitBoxGeo, leafMat);
      m.scale.set(leafW - 0.04, e.height - 0.06, e.thickness);
      m.position.set(side * leafW * 0.5, e.height * 0.5, 0);
      m.castShadow = false;
      m.receiveShadow = true;

      // Subtle vertical edge trim bar / push handle in local leaf space (unit cube scales child inversely if attached directly -> attach trim as sibling instead!)
      return m;
    };

    const leftLeaf = makeLeaf(-1);
    const rightLeaf = makeLeaf(1);
    rigGroup.add(leftLeaf, rightLeaf);

    // Recessed brushed gunmetal sliding track flush on the threshold with a fine gold guide seam
    const trackPlate = new THREE.Mesh(unitBoxGeo, matLib.materials.metal_gunmetal);
    trackPlate.scale.set(e.width * 0.96, 0.04, e.thickness + 0.24);
    trackPlate.position.set(0, 0.015, 0);
    trackPlate.receiveShadow = true;
    rigGroup.add(trackPlate);

    const trackSeam = new THREE.Mesh(unitBoxGeo, matLib.materials.metal_gold);
    trackSeam.scale.set(e.width * 0.92, 0.046, 0.055);
    trackSeam.position.set(0, 0.018, 0);
    rigGroup.add(trackSeam);

    // Overhead frame header beam for crisp silhouette on giant city gates
    if (e.isGate) {
      const topBar = new THREE.Mesh(unitBoxGeo, trimMat);
      topBar.scale.set(e.width + 0.5, 0.45, e.thickness + 0.35);
      topBar.position.set(0, e.height + 0.12, 0);
      rigGroup.add(topBar);
    }

    group.add(rigGroup);
    const rig: ActiveDoorRig = {
      entry: e,
      openAmount: 0,
      targetOpen: 0,
      group: rigGroup,
      leftLeaf,
      rightLeaf,
    };
    activeRigs.set(e.id, rig);
    return rig;
  };

  const unmountRig = (id: string, rig: ActiveDoorRig) => {
    group.remove(rig.group);
    rig.group.clear();
    activeRigs.delete(id);
  };

  let lastScanX = Number.NaN;
  let lastScanZ = Number.NaN;

  const update = (playerPos: THREE.Vector3, dt: number): void => {
    const safeDt = Math.min(0.08, Math.max(0.001, dt));

    // Refresh active nearby door pool whenever player moves >= 6m
    if (
      Number.isNaN(lastScanX) ||
      Math.hypot(playerPos.x - lastScanX, playerPos.z - lastScanZ) >= 6.0
    ) {
      lastScanX = playerPos.x;
      lastScanZ = playerPos.z;
      const keepIds = new Set<string>();

      const pcx = Math.floor(playerPos.x / 100);
      const pcz = Math.floor(playerPos.z / 100);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const list = cellIndex.get(cKey(pcx + dx, pcz + dz));
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const e = list[i];
            if (e.isGate) continue;
            if (Math.hypot(e.x - playerPos.x, e.z - playerPos.z) <= 95) {
              keepIds.add(e.id);
              if (!activeRigs.has(e.id)) mountRig(e);
            }
          }
        }
      }

      for (let i = 0; i < gateEntries.length; i++) {
        const g = gateEntries[i];
        if (Math.hypot(g.x - playerPos.x, g.z - playerPos.z) <= 280) {
          keepIds.add(g.id);
          if (!activeRigs.has(g.id)) mountRig(g);
        }
      }

      for (const [id, rig] of activeRigs) {
        if (!keepIds.has(id)) {
          unmountRig(id, rig);
        }
      }
    }

    // Smooth proximity/touch detection & double-leaf sliding animation
    for (const rig of activeRigs.values()) {
      const e = rig.entry;
      const horizDist = Math.hypot(playerPos.x - e.x, playerPos.z - e.z);
      const vertOk =
        playerPos.y >= e.yBottom - 1.2 && playerPos.y <= e.yBottom + e.height + 0.6;

      if (vertOk && horizDist <= e.triggerRadius) {
        rig.targetOpen = 1;
      } else if (!vertOk || horizDist >= e.closeRadius) {
        rig.targetOpen = 0;
      }

      const speed = e.isGate ? 6.4 : 14.5;
      rig.openAmount = THREE.MathUtils.damp(rig.openAmount, rig.targetOpen, speed, safeDt);
      if (Math.abs(rig.openAmount - rig.targetOpen) < 0.004) {
        rig.openAmount = rig.targetOpen;
      }

      const leafW = e.width * 0.5;
      const slide = rig.openAmount * (leafW * 0.96);
      rig.leftLeaf.position.x = -leafW * 0.5 - slide;
      rig.rightLeaf.position.x = leafW * 0.5 + slide;
    }
  };

  // Solid collision against actual sliding left/right door leaves (center gap opens smoothly!)
  const resolveCollision = (pos: THREE.Vector3, radius: number): void => {
    for (const rig of activeRigs.values()) {
      if (rig.openAmount >= 0.72) continue;
      const e = rig.entry;
      if (pos.y + 1.65 < e.yBottom || pos.y + 0.2 > e.yBottom + e.height) continue;

      const relX = pos.x - e.x;
      const relZ = pos.z - e.z;
      const maxR = e.width * 0.6 + radius;
      if (relX * relX + relZ * relZ > maxR * maxR) continue;

      const baseRot = e.axis === 'z' ? e.rotY + Math.PI * 0.5 : e.rotY;
      const cosR = Math.cos(baseRot);
      const sinR = Math.sin(baseRot);

      let lx = relX * cosR - relZ * sinR;
      let lz = relX * sinR + relZ * cosR;
      const leafW = e.width * 0.5;
      const slide = rig.openAmount * (leafW * 0.96);
      const halfT = Math.max(0.22, e.thickness * 0.5);

      // Push out of whichever closed leaf overlaps the player (gap in the center stays open!)
      const leafCenters: [number, number] = [-leafW * 0.5 - slide, leafW * 0.5 + slide];
      const leafHalf = Math.max(0.05, leafW * 0.5 - 0.04);
      let pushed = false;
      for (const cx of leafCenters) {
        const minX = Math.max(-leafW, cx - leafHalf);
        const maxX = Math.min(leafW, cx + leafHalf);
        if (maxX <= minX) continue;
        const clampX = Math.max(minX, Math.min(maxX, lx));
        const clampZ = Math.max(-halfT, Math.min(halfT, lz));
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
            lz = lz >= 0 ? halfT + radius : -halfT - radius;
          }
          pushed = true;
        }
      }
      if (pushed) {
        pos.x = e.x + (lx * cosR + lz * sinR);
        pos.z = e.z + (-lx * sinR + lz * cosR);
      }
    }
  };

  return {
    group,
    update,
    resolveCollision,
    getStats: () => {
      let openNow = 0;
      for (const r of activeRigs.values()) {
        if (r.openAmount > 0.2) openNow++;
      }
      return {
        totalDoorsRegistered: entries.length,
        totalGatesRegistered: totalGates,
        activeNearbyRigs: activeRigs.size,
        openDoorsNow: openNow,
      };
    },
    getDoorStatesNear: (x, z, radius) => {
      const out: Array<{ id: string; x: number; z: number; y: number; isGate: boolean; openAmount: number }> = [];
      for (const r of activeRigs.values()) {
        if (Math.hypot(r.entry.x - x, r.entry.z - z) <= radius) {
          out.push({
            id: r.entry.id,
            x: r.entry.x,
            z: r.entry.z,
            y: r.entry.yBottom,
            isGate: Boolean(r.entry.isGate),
            openAmount: Number(r.openAmount.toFixed(3)),
          });
        }
      }
      return out;
    },
    dispose: () => {
      for (const rig of activeRigs.values()) {
        group.remove(rig.group);
        rig.group.clear();
      }
      activeRigs.clear();
      unitBoxGeo.dispose();
      scene.remove(group);
    },
  };
}
