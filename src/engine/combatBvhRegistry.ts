import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

/**
 * Extensible multi-weapon & multi-skill collision registry backed by three-mesh-bvh.
 *
 * Uses O(log N) BVH queries (~10 checks instead of scanning thousands of triangles)
 * so dozens of future weapons and 100+ skills can plug in dynamically without ever
 * rebuilding the combat collision system.
 */

export type CombatEntryKind = 'weapon' | 'skill' | 'prop' | 'hurtbox';

export interface CombatBvhEntry {
  id: string;
  kind: CombatEntryKind;
  label: string;
  groupId: string;
  mesh: THREE.Mesh;
  bvh: MeshBVH;
  triangleCount: number;
  tags: string[];
  radius?: number;
  damageMultiplier?: number;
}

export interface CombatBvhHit {
  entryId: string;
  kind: CombatEntryKind;
  label: string;
  groupId: string;
  tags: string[];
  mesh: THREE.Mesh;
  point: THREE.Vector3;
  distance?: number;
}

export interface CombatBvhStats {
  totalEntries: number;
  weapons: number;
  skills: number;
  props: number;
  hurtboxes: number;
  totalTriangles: number;
  totalQueries: number;
}

const _invMat = new THREE.Matrix4();
const _localSphere = new THREE.Sphere();
const _localBox = new THREE.Box3();
const _localRay = new THREE.Ray();
const _hitPoint = new THREE.Vector3();
const _closestOut = { point: new THREE.Vector3(), distance: Infinity, faceIndex: -1 };

const entries = new Map<string, CombatBvhEntry>();
let totalQueries = 0;

function ensureEntryBvh(mesh: THREE.Mesh): MeshBVH | null {
  const geom = mesh.geometry;
  if (!geom || !geom.attributes.position) return null;
  if (geom.attributes.position.count < 3) return null;
  try {
    return new MeshBVH(geom, {
      targetLeafSize: 8,
    });
  } catch {
    return null;
  }
}

function getMeshTriangleCount(geom: THREE.BufferGeometry): number {
  if (geom.index) return Math.floor(geom.index.count / 3);
  const pos = geom.attributes.position;
  return pos ? Math.floor(pos.count / 3) : 0;
}

export interface RegisterObjectOptions {
  groupId: string;
  kind: CombatEntryKind;
  label: string;
  tags?: string[];
  maxMeshes?: number;
  minTriangles?: number;
  damageMultiplier?: number;
}

/**
 * Registers all eligible meshes under a weapon, skill VFX, or combat prop object.
 * Re-registering the same groupId replaces old entries cleanly.
 */
export function registerCombatObject(
  root: THREE.Object3D,
  options: RegisterObjectOptions,
): string[] {
  unregisterCombatGroup(options.groupId);

  const createdIds: string[] = [];
  const minTris = options.minTriangles ?? 2;
  const maxMeshes = options.maxMeshes ?? 24;
  const candidates: Array<{ mesh: THREE.Mesh; tris: number }> = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const tris = getMeshTriangleCount(obj.geometry);
    if (tris < minTris) return;
    candidates.push({ mesh: obj, tris });
  });

  // Prioritize the largest / primary collision meshes when a complex model has dozens of decorative parts
  candidates.sort((a, b) => b.tris - a.tris);
  const selected = candidates.slice(0, maxMeshes);

  for (let i = 0; i < selected.length; i++) {
    const { mesh, tris } = selected[i];
    const bvh = ensureEntryBvh(mesh);
    if (!bvh) continue;
    const id = `${options.groupId}:${i}:${mesh.uuid.slice(0, 6)}`;
    entries.set(id, {
      id,
      kind: options.kind,
      label: options.label,
      groupId: options.groupId,
      mesh,
      bvh,
      triangleCount: tris,
      tags: options.tags ? [...options.tags] : [],
      damageMultiplier: options.damageMultiplier,
    });
    createdIds.push(id);
  }

  return createdIds;
}

export function registerCombatWeapon(
  weaponRoot: THREE.Object3D,
  weaponId: string,
  label: string,
  tags: string[] = ['melee'],
): string[] {
  return registerCombatObject(weaponRoot, {
    groupId: `weapon:${weaponId}`,
    kind: 'weapon',
    label,
    tags,
    maxMeshes: 12,
    minTriangles: 6,
  });
}

export function registerCombatSkill(
  skillRoot: THREE.Object3D,
  skillId: string,
  label: string,
  tags: string[] = ['skill'],
  damageMultiplier = 1,
): string[] {
  return registerCombatObject(skillRoot, {
    groupId: `skill:${skillId}`,
    kind: 'skill',
    label,
    tags,
    maxMeshes: 16,
    minTriangles: 2,
    damageMultiplier,
  });
}

export function unregisterCombatEntry(id: string): boolean {
  return entries.delete(id);
}

export function unregisterCombatGroup(groupId: string): number {
  let removed = 0;
  for (const [id, entry] of entries) {
    if (entry.groupId === groupId) {
      entries.delete(id);
      removed++;
    }
  }
  return removed;
}

export function unregisterCombatByKind(kind: CombatEntryKind): number {
  let removed = 0;
  for (const [id, entry] of entries) {
    if (entry.kind === kind) {
      entries.delete(id);
      removed++;
    }
  }
  return removed;
}

export function unregisterAllCombatEntries(): void {
  entries.clear();
}

function matchesFilter(
  entry: CombatBvhEntry,
  kind?: CombatEntryKind,
  requiredTag?: string,
): boolean {
  if (kind && entry.kind !== kind) return false;
  if (requiredTag && !entry.tags.includes(requiredTag)) return false;
  return true;
}

/**
 * Tests a world-space sphere (e.g. enemy body, projectile, hitbox trigger) against
 * registered BVH entries using O(log N) local-space queries.
 */
export function testCombatSphere(
  worldSphere: THREE.Sphere,
  filter?: { kind?: CombatEntryKind; tag?: string },
): CombatBvhHit[] {
  const hits: CombatBvhHit[] = [];
  totalQueries++;

  for (const entry of entries.values()) {
    if (!matchesFilter(entry, filter?.kind, filter?.tag)) continue;
    if (!entry.mesh.visible) continue;

    entry.mesh.updateWorldMatrix(true, false);
    _invMat.copy(entry.mesh.matrixWorld).invert();
    _localSphere.copy(worldSphere).applyMatrix4(_invMat);

    const hit = entry.bvh.intersectsSphere(_localSphere);
    if (!hit) continue;

    _closestOut.distance = Infinity;
    const distInfo = entry.bvh.closestPointToPoint(_localSphere.center, _closestOut);
    if (distInfo) {
      _hitPoint.copy(distInfo.point).applyMatrix4(entry.mesh.matrixWorld);
    } else {
      _hitPoint.copy(worldSphere.center);
    }

    hits.push({
      entryId: entry.id,
      kind: entry.kind,
      label: entry.label,
      groupId: entry.groupId,
      tags: entry.tags,
      mesh: entry.mesh,
      point: _hitPoint.clone(),
      distance: distInfo?.distance,
    });
  }

  return hits;
}

/**
 * Tests a world-space AABB against registered BVH entries.
 */
export function testCombatBox(
  worldBox: THREE.Box3,
  filter?: { kind?: CombatEntryKind; tag?: string },
): CombatBvhHit[] {
  const hits: CombatBvhHit[] = [];
  totalQueries++;

  for (const entry of entries.values()) {
    if (!matchesFilter(entry, filter?.kind, filter?.tag)) continue;
    if (!entry.mesh.visible) continue;

    entry.mesh.updateWorldMatrix(true, false);
    _invMat.copy(entry.mesh.matrixWorld).invert();
    _localBox.copy(worldBox).applyMatrix4(_invMat);

    const hit = entry.bvh.intersectsBox(_localBox, new THREE.Matrix4());
    if (!hit) continue;

    worldBox.getCenter(_hitPoint);
    hits.push({
      entryId: entry.id,
      kind: entry.kind,
      label: entry.label,
      groupId: entry.groupId,
      tags: entry.tags,
      mesh: entry.mesh,
      point: _hitPoint.clone(),
    });
  }

  return hits;
}

/**
 * Tests a world-space ray segment (e.g. slash arc sweep, laser/arrow skill) against
 * registered BVH entries in O(log N) time.
 */
export function testCombatRay(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDistance: number,
  filter?: { kind?: CombatEntryKind; tag?: string },
): CombatBvhHit[] {
  const hits: CombatBvhHit[] = [];
  totalQueries++;

  for (const entry of entries.values()) {
    if (!matchesFilter(entry, filter?.kind, filter?.tag)) continue;
    if (!entry.mesh.visible) continue;

    entry.mesh.updateWorldMatrix(true, false);
    _invMat.copy(entry.mesh.matrixWorld).invert();
    _localRay.set(origin, direction).applyMatrix4(_invMat);

    const result = entry.bvh.raycastFirst(_localRay, THREE.DoubleSide, 0, maxDistance);
    if (!result) continue;

    _hitPoint.copy(result.point).applyMatrix4(entry.mesh.matrixWorld);
    hits.push({
      entryId: entry.id,
      kind: entry.kind,
      label: entry.label,
      groupId: entry.groupId,
      tags: entry.tags,
      mesh: entry.mesh,
      point: _hitPoint.clone(),
      distance: _hitPoint.distanceTo(origin),
    });
  }

  hits.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  return hits;
}

export function getCombatBvhStats(): CombatBvhStats {
  let weapons = 0;
  let skills = 0;
  let props = 0;
  let hurtboxes = 0;
  let totalTriangles = 0;

  for (const entry of entries.values()) {
    totalTriangles += entry.triangleCount;
    if (entry.kind === 'weapon') weapons++;
    else if (entry.kind === 'skill') skills++;
    else if (entry.kind === 'prop') props++;
    else if (entry.kind === 'hurtbox') hurtboxes++;
  }

  return {
    totalEntries: entries.size,
    weapons,
    skills,
    props,
    hurtboxes,
    totalTriangles,
    totalQueries,
  };
}
