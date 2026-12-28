import { del, get, set } from 'idb-keyval';

/**
 * Zero-permission IndexedDB asset cache powered by idb-keyval + THREE.Cache.
 * Stores ONLY decoded/optimized character geometry manifests & merged metadata —
 * NEVER stores raw GLB files and NEVER requires Android/iOS runtime permissions.
 */

const CACHE_PREFIX = 'karins_opt_char_v1:';
const DECODED_VRM_PREFIX = 'karins_vrm_decoded_v1:';

export interface CachedBakedCharacterSummary {
  key: string;
  characterId: string;
  savedAt: number;
  originalDrawCalls: number;
  mergedDrawCalls: number;
  originalTriangles: number;
  mergedTriangles: number;
  hiddenMicroShadows: number;
  mergedBoneGroups: number;
  /** Compact per-bone merged buffer snapshots (positions/normals/uvs/indices — NOT raw GLB) */
  mergedMeshes: CachedMergedMeshBuffer[];
}

export interface CachedMergedMeshBuffer {
  id: string;
  bonePath: string;
  materialSignature: string;
  positions: Float32Array;
  normals: Float32Array | null;
  uvs: Float32Array | null;
  indices: Uint32Array | Uint16Array | null;
  vertexCount: number;
}

export function computeCharacterCacheKey(
  characterId: string,
  wardrobeFingerprint: string,
): string {
  return `${CACHE_PREFIX}${characterId}:${wardrobeFingerprint}`;
}

export async function saveBakedCharacterSummary(
  summary: CachedBakedCharacterSummary,
): Promise<boolean> {
  try {
    await set(summary.key, summary);
    return true;
  } catch {
    return false;
  }
}

export async function loadBakedCharacterSummary(
  key: string,
): Promise<CachedBakedCharacterSummary | null> {
  try {
    const val = await get<CachedBakedCharacterSummary>(key);
    return val ?? null;
  } catch {
    return null;
  }
}

export async function deleteBakedCharacterSummary(key: string): Promise<void> {
  try {
    await del(key);
  } catch {
    // Non-fatal
  }
}

/**
 * Stores decoded VRM binary payload in IndexedDB via idb-keyval after first Meshopt fetch
 * so subsequent launches read straight from IndexedDB with zero permissions & zero re-decode.
 */
export async function saveDecodedVrmCache(
  variant: string,
  arrayBuffer: ArrayBuffer,
): Promise<void> {
  try {
    await set(`${DECODED_VRM_PREFIX}${variant}`, arrayBuffer);
  } catch {
    // Non-fatal if browser quota is tight
  }
}

export async function loadDecodedVrmCache(
  variant: string,
): Promise<ArrayBuffer | null> {
  try {
    const val = await get<ArrayBuffer>(`${DECODED_VRM_PREFIX}${variant}`);
    return val instanceof ArrayBuffer ? val : null;
  } catch {
    return null;
  }
}
