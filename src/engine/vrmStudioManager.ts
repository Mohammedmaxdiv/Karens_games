/**
 * VRM & CharacterStudio Core Integration Module
 * Adapted from M3-org/CharacterStudio (MIT License) for KARINS Studio
 * using @pixiv/three-vrm (v3.x) for real VRM 0.x / 1.0 avatars, spring bones,
 * expressions, auto-blinking, humanoid rig mapping, and material tinting.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  VRM,
  VRMExpressionPresetName,
  VRMLoaderPlugin,
  VRMUtils,
} from '@pixiv/three-vrm';
import {
  CHARACTER_STUDIO_FULL_CATALOG,
  getDefaultEquippedKeys,
  type CsCatalogItem,
  type CsCollectionId,
  type CsTraitCategory,
} from '../data/characterStudioCatalog';

export type VrmEmotionKey =
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'relaxed'
  | 'surprised';

export interface VrmMaterialInfo {
  id: string;
  name: string;
  color: string;
  material: THREE.Material;
}

export interface CharacterStudioPresetManifest {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  manifestUrl: string;
  defaultVrmUrl?: string;
  thumbnailUrl?: string;
}

/**
 * Offline bundled M3-org/CharacterStudio avatar collections (CC0 / loot-assets).
 * Stored locally under /character-studio/loot-assets/ so avatars load with ZERO internet access.
 */
export const CHARACTER_STUDIO_PRESETS: CharacterStudioPresetManifest[] = [
  {
    id: 'anata_female',
    nameAr: 'أناتا (فتاة)',
    nameEn: 'Anata Female',
    descriptionAr: 'نموذج أنمي VRM مدمج محلياً (أوفلاين) من CharacterStudio',
    manifestUrl: '/character-studio/loot-assets/anata/female/manifest.json',
  },
  {
    id: 'anata_male',
    nameAr: 'أناتا (شاب)',
    nameEn: 'Anata Male',
    descriptionAr: 'نموذج أنمي VRM مدمج محلياً (أوفلاين) من CharacterStudio',
    manifestUrl: '/character-studio/loot-assets/anata/male/manifest.json',
  },
  {
    id: 'on1force',
    nameAr: 'أوني فورس',
    nameEn: 'ON1FORCE',
    descriptionAr: 'شخصية مدمجة محلياً (أوفلاين) من مجموعة CharacterStudio',
    manifestUrl: '/character-studio/loot-assets/0N1/manifest.json',
  },
];

export interface VrmLoadResult {
  vrm: VRM;
  root: THREE.Group;
  materials: VrmMaterialInfo[];
  availableExpressions: VrmEmotionKey[];
  isVrm0: boolean;
  metaName: string;
}

const EMOTION_MAP: Record<Exclude<VrmEmotionKey, 'neutral'>, VRMExpressionPresetName> = {
  happy: VRMExpressionPresetName.Happy,
  angry: VRMExpressionPresetName.Angry,
  sad: VRMExpressionPresetName.Sad,
  relaxed: VRMExpressionPresetName.Relaxed,
  surprised: VRMExpressionPresetName.Surprised,
};

/**
 * Ported & typed from M3-org/CharacterStudio `src/library/blinkManager.js` + `EmotionManager.js`.
 * Handles natural randomized blinking and smooth emotion expression transitions on VRM avatars.
 */
export class VrmExpressionController {
  private vrm: VRM;
  private blinkMode: 'ready' | 'closing' | 'open' = 'ready';
  private eyeOpen = 1;
  private blinkTimer = 0;
  private readonly closeDuration = 0.09;
  private readonly openDuration = 0.13;
  private activeEmotion: VrmEmotionKey = 'neutral';
  private intensity = 1;
  private emotionValues: Record<Exclude<VrmEmotionKey, 'neutral'>, number> = {
    happy: 0,
    angry: 0,
    sad: 0,
    relaxed: 0,
    surprised: 0,
  };

  constructor(vrm: VRM) {
    this.vrm = vrm;
  }

  public setEmotion(emotion: VrmEmotionKey): void {
    this.activeEmotion = emotion;
  }

  public setIntensity(value: number): void {
    this.intensity = THREE.MathUtils.clamp(value, 0, 1);
  }

  public getEmotion(): VrmEmotionKey {
    return this.activeEmotion;
  }

  public getAvailableEmotions(): VrmEmotionKey[] {
    const out: VrmEmotionKey[] = ['neutral'];
    const em = this.vrm.expressionManager;
    if (!em) return out;
    (Object.keys(EMOTION_MAP) as Array<Exclude<VrmEmotionKey, 'neutral'>>).forEach((key) => {
      const expr = em.getExpression(EMOTION_MAP[key]);
      if (expr) out.push(key);
    });
    return out;
  }

  public update(dt: number): void {
    const em = this.vrm.expressionManager;
    if (!em) return;
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    // Natural auto-blink cycle (matches CharacterStudio BlinkManager)
    if (this.blinkMode === 'ready') {
      this.blinkTimer += safeDt;
      if (this.blinkTimer >= 2.2) {
        if (Math.random() < 0.45) {
          this.blinkMode = 'closing';
        }
        this.blinkTimer = 0;
      }
    } else if (this.blinkMode === 'closing') {
      this.eyeOpen -= safeDt / this.closeDuration;
      if (this.eyeOpen <= 0) {
        this.eyeOpen = 0;
        this.blinkMode = 'open';
      }
    } else if (this.blinkMode === 'open') {
      this.eyeOpen += safeDt / this.openDuration;
      if (this.eyeOpen >= 1) {
        this.eyeOpen = 1;
        this.blinkMode = 'ready';
      }
    }

    const blinkWeight = this.activeEmotion === 'happy' ? 0 : 1 - this.eyeOpen;
    if (em.getExpression(VRMExpressionPresetName.Blink)) {
      em.setValue(VRMExpressionPresetName.Blink, blinkWeight);
    }

    // Smoothly blend active emotion (matches CharacterStudio EmotionManager)
    (Object.keys(EMOTION_MAP) as Array<Exclude<VrmEmotionKey, 'neutral'>>).forEach((key) => {
      const target = this.activeEmotion === key ? this.intensity : 0;
      this.emotionValues[key] = THREE.MathUtils.damp(this.emotionValues[key], target, 10, safeDt);
      const preset = EMOTION_MAP[key];
      if (em.getExpression(preset)) {
        em.setValue(preset, this.emotionValues[key]);
      }
    });

    em.update();
  }
}

function collectEditableMaterials(root: THREE.Object3D): VrmMaterialInfo[] {
  const seen = new Set<THREE.Material>();
  const list: VrmMaterialInfo[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat || seen.has(mat)) return;
      seen.add(mat);
      const anyMat = mat as THREE.Material & { color?: THREE.Color };
      const hex = anyMat.color ? `#${anyMat.color.getHexString()}` : '#ffffff';
      list.push({
        id: mat.uuid,
        name: mat.name || obj.name || `Material ${list.length + 1}`,
        color: hex,
        material: mat,
      });
    });
  });

  return list;
}

const KCSB_MAGIC = 0x4253434b; // 'KCSB' little-endian (KARIN CharacterStudio Bundle)

function packVrmBundle(buffers: ArrayBuffer[]): ArrayBuffer {
  let total = 8;
  for (const buf of buffers) {
    total += 4 + buf.byteLength;
  }
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, KCSB_MAGIC, true);
  view.setUint32(4, buffers.length, true);
  let offset = 8;
  for (const buf of buffers) {
    view.setUint32(offset, buf.byteLength, true);
    offset += 4;
    out.set(new Uint8Array(buf), offset);
    offset += buf.byteLength;
  }
  return out.buffer;
}

function unpackVrmBundle(buffer: ArrayBuffer): ArrayBuffer[] {
  if (buffer.byteLength < 12) return [buffer];
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== KCSB_MAGIC) return [buffer];
  const count = view.getUint32(4, true);
  const parts: ArrayBuffer[] = [];
  let offset = 8;
  for (let i = 0; i < count; i++) {
    if (offset + 4 > buffer.byteLength) break;
    const len = view.getUint32(offset, true);
    offset += 4;
    if (offset + len > buffer.byteLength) break;
    parts.push(buffer.slice(offset, offset + len));
    offset += len;
  }
  return parts.length > 0 ? parts : [buffer];
}

function bindOutfitMeshesToBaseVrm(baseVrm: VRM, outfitVrm: VRM): void {
  const baseBonesByName = new Map<string, THREE.Object3D>();
  baseVrm.scene.traverse((obj) => {
    if (obj.name) {
      baseBonesByName.set(obj.name, obj);
    }
  });

  const meshesToMove: THREE.Object3D[] = [];
  outfitVrm.scene.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
      meshesToMove.push(obj);
    }
  });

  meshesToMove.forEach((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      const remappedBones: THREE.Bone[] = obj.skeleton.bones.map((bone) => {
        const match = baseBonesByName.get(bone.name);
        return (match as THREE.Bone) || bone;
      });
      const newSkel = new THREE.Skeleton(
        remappedBones,
        obj.skeleton.boneInverses.map((m) => m.clone()),
      );
      obj.bind(newSkel, obj.bindMatrix.clone());
    }
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false;
    baseVrm.scene.add(obj);
  });
}

/**
 * Loads and normalizes a VRM 0.x/1.0 binary (or a KCSB multi-trait clothed bundle)
 * using @pixiv/three-vrm and M3-org/CharacterStudio setup conventions.
 */
export async function parseVrmBinary(
  buffer: ArrayBuffer,
  targetHeight = 1.72,
): Promise<VrmLoadResult> {
  const parts = unpackVrmBundle(buffer);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  const baseGltf = await loader.parseAsync(parts[0], '');
  const vrm = baseGltf.userData.vrm as VRM | undefined;

  if (!vrm) {
    throw new Error('الملف لا يحتوي على بيانات VRM صالحة');
  }

  // Optimization helpers from @pixiv/three-vrm (used by M3-org/CharacterStudio)
  try {
    VRMUtils.removeUnnecessaryVertices(baseGltf.scene);
    if (typeof VRMUtils.combineSkeletons === 'function') {
      VRMUtils.combineSkeletons(baseGltf.scene);
    }
  } catch {
    // Non-fatal if model layout is already compact
  }

  const isVrm0 = vrm.meta?.metaVersion === '0';
  if (isVrm0) {
    VRMUtils.rotateVRM0(vrm);
  }

  // Attach additional modular outfit traits (Chest, Waist, Hands, Shoes, Head) onto base VRM skeleton
  for (let i = 1; i < parts.length; i++) {
    try {
      const traitLoader = new GLTFLoader();
      traitLoader.register((parser) => new VRMLoaderPlugin(parser));
      const traitGltf = await traitLoader.parseAsync(parts[i], '');
      const traitVrm = traitGltf.userData.vrm as VRM | undefined;
      if (traitVrm) {
        if (traitVrm.meta?.metaVersion === '0') {
          VRMUtils.rotateVRM0(traitVrm);
        }
        bindOutfitMeshesToBaseVrm(vrm, traitVrm);
      }
    } catch {
      // Skip any optional outfit piece that fails to parse
    }
  }

  vrm.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
    }
  });

  // Normalize height & plant feet at y = 0
  vrm.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(vrm.scene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = size.y > 0.05 ? size.y : 1.7;
  const scale = targetHeight / rawHeight;
  const root = new THREE.Group();
  root.name = 'karin_vrm_root';

  vrm.scene.scale.multiplyScalar(scale);
  vrm.scene.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale,
  );
  root.add(vrm.scene);

  const exprCtrl = new VrmExpressionController(vrm);
  const metaName =
    (vrm.meta as { name?: string; title?: string } | undefined)?.name ||
    (vrm.meta as { name?: string; title?: string } | undefined)?.title ||
    'VRM Character';

  return {
    vrm,
    root,
    materials: collectEditableMaterials(vrm.scene),
    availableExpressions: exprCtrl.getAvailableEmotions(),
    isVrm0,
    metaName,
  };
}

/**
 * Fetches a fully clothed multi-trait VRM avatar bundle from M3-org/CharacterStudio's
 * official loot-assets manifest (Body + Chest + Waist + Hands + Shoes + Head).
 */
export async function fetchCharacterStudioSampleVrm(
  preset: CharacterStudioPresetManifest,
): Promise<{ buffer: ArrayBuffer; fileName: string }> {
  const res = await fetch(preset.manifestUrl);
  if (!res.ok) {
    throw new Error(`تعذر الوصول إلى ملف manifest (${res.status})`);
  }
  const manifest = await res.json();
  const baseLoc: string =
    manifest.localAssetsLocation || manifest.assetsLocation || '/character-studio/loot-assets/';
  const traitsDir: string = manifest.traitsDirectory || '';
  const traits: Array<{
    trait: string;
    collection?: Array<{ id?: string; directory?: string; name?: string }>;
  }> = manifest.traits || [];

  const normalizedBase = baseLoc.endsWith('/') ? baseLoc.slice(0, -1) : baseLoc;
  const normalizedDir = traitsDir.startsWith('/') ? traitsDir : `/${traitsDir}`;
  const resolveUrl = (relPath: string) =>
    relPath.startsWith('http')
      ? relPath
      : `${normalizedBase}${normalizedDir}${relPath.startsWith('/') ? relPath.slice(1) : relPath}`;

  // Pick a tasteful clothed outfit combination per preset
  const pickTraitItem = (traitName: string, preferredIds: string[]) => {
    const t = traits.find((tr) => tr.trait.toLowerCase() === traitName.toLowerCase());
    if (!t?.collection?.length) return undefined;
    for (const id of preferredIds) {
      const hit = t.collection.find((item) => (item.id || '').toLowerCase() === id.toLowerCase());
      if (hit?.directory) return hit;
    }
    return t.collection[0];
  };

  const bodyItem = pickTraitItem('Body', ['female', 'male', 'ash']);
  if (!bodyItem?.directory) {
    throw new Error('لم يتم العثور على رابط نموذج VRM داخل المستودع');
  }

  const outfitPlan =
    preset.id === 'anata_female'
      ? [
          pickTraitItem('Chest', ['divine_robe', 'linen_robe', 'plate_mail']),
          pickTraitItem('Waist', ['linen_sash', 'brightsilk_sash', 'leather_belt']),
          pickTraitItem('Hands', ['silk_gloves', 'ornate_gloves', 'gloves']),
          pickTraitItem('Shoes', ['leather_boots', 'divine_slippers', 'chain_boots']),
          pickTraitItem('Head', ['linen_hood', 'leather_cap', 'cap']),
        ]
      : preset.id === 'anata_male'
        ? [
            pickTraitItem('Chest', ['plate_mail', 'holy_chestplate', 'hard_leather_armor']),
            pickTraitItem('Waist', ['war_belt', 'leather_belt', 'heavy_belt']),
            pickTraitItem('Hands', ['gauntlets', 'leather_gloves', 'heavy_gloves']),
            pickTraitItem('Shoes', ['leather_boots', 'greaves', 'heavy_boots']),
            pickTraitItem('Head', ['linen_hood', 'leather_cap', 'war_cap']),
          ]
        : [
            pickTraitItem('Chest', ['studded_leather_armor', 'plate_mail', 'leather_armor']),
            pickTraitItem('Waist', ['heavy_belt', 'war_belt', 'studded_leather_belt']),
            pickTraitItem('Hands', ['heavy_gloves', 'gauntlets', 'holy_gauntlets']),
            pickTraitItem('Shoes', ['greaves', 'heavy_boots', 'leather_boots']),
            pickTraitItem('Head', ['war_cap', 'great_helm', 'linen_hood']),
          ];

  const selectedItems = [bodyItem, ...outfitPlan.filter((x): x is NonNullable<typeof x> => Boolean(x?.directory))];

  const buffers = await Promise.all(
    selectedItems.map(async (item, idx) => {
      const url = resolveUrl(item.directory!);
      const r = await fetch(url);
      if (!r.ok) {
        if (idx === 0) {
          throw new Error(`تعذر تنزيل نموذج VRM الأساسي (${r.status})`);
        }
        return null;
      }
      return r.arrayBuffer();
    }),
  );

  const validBuffers = buffers.filter((b): b is ArrayBuffer => b !== null);
  const bundled = validBuffers.length > 1 ? packVrmBundle(validBuffers) : validBuffers[0];

  return {
    buffer: bundled,
    fileName: `${preset.id}_clothed.vrm`,
  };
}

export function applyVrmMaterialTint(material: THREE.Material, hex: string): void {
  const mat = material as THREE.Material & {
    color?: THREE.Color;
    uniforms?: { litFactor?: { value: THREE.Color } };
  };
  if (mat.color) {
    mat.color.set(hex);
    mat.needsUpdate = true;
  }
  if (mat.uniforms?.litFactor?.value) {
    mat.uniforms.litFactor.value.set(hex);
  }
}

export function disposeVrmResources(vrm: VRM | undefined): void {
  if (!vrm) return;
  try {
    VRMUtils.deepDispose(vrm.scene);
  } catch {
    // Best-effort cleanup
  }
}

// --- Hybrid Offline + Real Remote Trait Cache (IndexedDB) ---

const TRAIT_IDB_NAME = 'karins_cs_traits_v1';
const TRAIT_IDB_STORE = 'traits';

function openTraitsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(TRAIT_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(TRAIT_IDB_STORE)) {
        db.createObjectStore(TRAIT_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

export async function saveCachedTraitBinary(
  key: string,
  buffer: ArrayBuffer,
): Promise<void> {
  try {
    const db = await openTraitsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TRAIT_IDB_STORE, 'readwrite');
      tx.objectStore(TRAIT_IDB_STORE).put(buffer, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function loadCachedTraitBinary(
  key: string,
): Promise<ArrayBuffer | null> {
  try {
    const db = await openTraitsDb();
    const out = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(TRAIT_IDB_STORE, 'readonly');
      const req = tx.objectStore(TRAIT_IDB_STORE).get(key);
      req.onsuccess = () =>
        resolve(req.result instanceof ArrayBuffer ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return out;
  } catch {
    return null;
  }
}

export async function listCachedTraitKeys(): Promise<string[]> {
  try {
    const db = await openTraitsDb();
    const keys = await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(TRAIT_IDB_STORE, 'readonly');
      const req = tx.objectStore(TRAIT_IDB_STORE).getAllKeys();
      req.onsuccess = () =>
        resolve((req.result as unknown[]).map((k) => String(k)));
      req.onerror = () => reject(req.error);
    });
    db.close();
    return keys;
  } catch {
    return [];
  }
}

export async function resolveAndLoadTraitBinary(
  item: CsCatalogItem,
  onStatus?: (msg: string) => void,
): Promise<{ buffer: ArrayBuffer; source: 'bundled' | 'cached' | 'downloaded' }> {
  // 1. Offline bundled inside /public/character-studio/loot-assets/
  if (item.isBundledOffline && item.localUrl) {
    const localRes = await fetch(item.localUrl);
    if (localRes.ok) {
      return { buffer: await localRes.arrayBuffer(), source: 'bundled' };
    }
  }

  // 2. Previously downloaded & cached in device IndexedDB
  const cached = await loadCachedTraitBinary(item.key);
  if (cached) {
    return { buffer: cached, source: 'cached' };
  }

  // 3. Real download from m3-org.github.io/loot-assets/ -> cache permanently on device
  onStatus?.(`جاري تنزيل "${item.name}" من الرابط الرسمي (${(item.sizeKB / 1024).toFixed(1)} MB)...`);
  const remoteRes = await fetch(item.remoteUrl);
  if (!remoteRes.ok) {
    throw new Error(`تعذر تنزيل "${item.name}" (${remoteRes.status})`);
  }
  const buffer = await remoteRes.arrayBuffer();
  await saveCachedTraitBinary(item.key, buffer);
  return { buffer, source: 'downloaded' };
}

export async function buildEquippedVrmBundle(
  collectionId: CsCollectionId,
  equippedKeys: Partial<Record<CsTraitCategory, string>>,
  onStatus?: (msg: string) => void,
): Promise<{ buffer: ArrayBuffer; fileName: string; loadedCount: number }> {
  const defaults = getDefaultEquippedKeys(collectionId);
  const mergedKeys: Partial<Record<CsTraitCategory, string>> = {
    ...defaults,
    ...equippedKeys,
  };

  const order: CsTraitCategory[] = [
    'Body',
    'Chest',
    'Waist',
    'Hands',
    'Shoes',
    'Head',
    'Neck',
    'Weapon',
  ];

  const items: CsCatalogItem[] = [];
  for (const cat of order) {
    const key = mergedKeys[cat];
    if (!key) continue;
    const found = CHARACTER_STUDIO_FULL_CATALOG.find((it) => it.key === key);
    if (found) items.push(found);
  }

  if (items.length === 0 || items[0].trait !== 'Body') {
    throw new Error('يجب اختيار جسم أساسي (Body) صالح أولاً.');
  }

  const buffers: ArrayBuffer[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    try {
      const { buffer } = await resolveAndLoadTraitBinary(it, onStatus);
      buffers.push(buffer);
    } catch (err) {
      if (i === 0) throw err;
    }
  }

  return {
    buffer: buffers.length > 1 ? packVrmBundle(buffers) : buffers[0],
    fileName: `${collectionId}_custom.vrm`,
    loadedCount: buffers.length,
  };
}

