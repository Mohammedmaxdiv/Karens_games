import { KARIN_CHARACTER_PRESETS } from './karinCharacters';
import { loadWorldProfiles, saveWorldProfile } from './worlds';

export type HairStyle =
  | 'spiky'
  | 'flowing'
  | 'ponytail'
  | 'bob'
  | 'crowned'
  | 'twin_tails'
  | 'samurai_knot'
  | 'wolf_cut'
  | 'royal_braid';
export type EyeStyle = 'determined' | 'gentle' | 'mystic' | 'sharp';
export type ExpressionStyle = 'confident' | 'smile' | 'serious';
export type OutfitStyle =
  | 'shadow_hunter'
  | 'aura_mage'
  | 'fortress_knight'
  | 'rune_ranger'
  | 'cyber_ronin'
  | 'celestial_valkyrie'
  | 'crimson_shogun'
  | 'astral_scholar';
export type WeaponStyle =
  | 'dual_daggers'
  | 'aura_staff'
  | 'golden_spear'
  | 'rune_bow'
  | 'katana_blade'
  | 'twin_chakrams'
  | 'greatsword'
  | 'none';
export type AccessoryStyle =
  | 'dark_scarf'
  | 'halo_crown'
  | 'pauldrons'
  | 'hunter_cloak'
  | 'energy_wings'
  | 'oni_horns'
  | 'floating_orbs'
  | 'visor_mask'
  | 'none';
export type BodyBuild = 'agile' | 'balanced' | 'armored';

export interface KarinCharacterConfig {
  id: string;
  nameAr: string;
  roleAr: string;
  description: string;
  basePresetId: string;
  isCustom: boolean;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  eyeStyle: EyeStyle;
  eyeColor: string;
  expression: ExpressionStyle;
  outfitStyle: OutfitStyle;
  outfitPrimaryColor: string;
  outfitSecondaryColor: string;
  accentColor: string;
  weaponStyle: WeaponStyle;
  accessory: AccessoryStyle;
  bodyBuild: BodyBuild;
  heightScale: number;
  customModelId?: string;
  customModelName?: string;
  updatedAt: number;
}

export const PRESET_CHARACTER_CONFIGS: KarinCharacterConfig[] = [
  {
    id: 'kyle',
    nameAr: 'كايل',
    roleAr: 'صياد الظل',
    description: KARIN_CHARACTER_PRESETS[0].description,
    basePresetId: 'kyle',
    isCustom: false,
    skinColor: '#f3cfb6',
    hairStyle: 'spiky',
    hairColor: '#1b2234',
    eyeStyle: 'determined',
    eyeColor: '#f5c443',
    expression: 'confident',
    outfitStyle: 'shadow_hunter',
    outfitPrimaryColor: '#191f2e',
    outfitSecondaryColor: '#2d354a',
    accentColor: '#d4af37',
    weaponStyle: 'dual_daggers',
    accessory: 'dark_scarf',
    bodyBuild: 'agile',
    heightScale: 1.0,
    updatedAt: 1,
  },
  {
    id: 'lyra',
    nameAr: 'ليرا',
    roleAr: 'ساحرة الهالة',
    description: KARIN_CHARACTER_PRESETS[1].description,
    basePresetId: 'lyra',
    isCustom: false,
    skinColor: '#f7d8c4',
    hairStyle: 'flowing',
    hairColor: '#e4e9f5',
    eyeStyle: 'mystic',
    eyeColor: '#56ccf2',
    expression: 'smile',
    outfitStyle: 'aura_mage',
    outfitPrimaryColor: '#eef2fb',
    outfitSecondaryColor: '#16274f',
    accentColor: '#f0c954',
    weaponStyle: 'aura_staff',
    accessory: 'halo_crown',
    bodyBuild: 'agile',
    heightScale: 0.96,
    updatedAt: 1,
  },
  {
    id: 'zain',
    nameAr: 'زين',
    roleAr: 'فارس الحصن',
    description: KARIN_CHARACTER_PRESETS[2].description,
    basePresetId: 'zain',
    isCustom: false,
    skinColor: '#e7be9f',
    hairStyle: 'crowned',
    hairColor: '#3a2b22',
    eyeStyle: 'sharp',
    eyeColor: '#ff9f43',
    expression: 'serious',
    outfitStyle: 'fortress_knight',
    outfitPrimaryColor: '#485468',
    outfitSecondaryColor: '#1f2633',
    accentColor: '#e0b84c',
    weaponStyle: 'golden_spear',
    accessory: 'pauldrons',
    bodyBuild: 'armored',
    heightScale: 1.06,
    updatedAt: 1,
  },
  {
    id: 'akira',
    nameAr: 'أكيرا',
    roleAr: 'قناص الرونية',
    description: KARIN_CHARACTER_PRESETS[3].description,
    basePresetId: 'akira',
    isCustom: false,
    skinColor: '#f1ccb3',
    hairStyle: 'ponytail',
    hairColor: '#173832',
    eyeStyle: 'gentle',
    eyeColor: '#58e2a7',
    expression: 'confident',
    outfitStyle: 'rune_ranger',
    outfitPrimaryColor: '#1a3833',
    outfitSecondaryColor: '#2c2924',
    accentColor: '#e8c45e',
    weaponStyle: 'rune_bow',
    accessory: 'hunter_cloak',
    bodyBuild: 'balanced',
    heightScale: 0.99,
    updatedAt: 1,
  },
];

const CHARACTERS_STORAGE_KEY = 'karins_saved_characters_v1';
const ACTIVE_CHARACTER_ID_KEY = 'karins_active_character_id_v1';

function isValidHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

export function sanitizeCharacterConfig(raw: unknown): KarinCharacterConfig | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : null;
  const nameAr = typeof r.nameAr === 'string' && r.nameAr.trim() ? r.nameAr.trim() : null;
  if (!id || !nameAr) return null;

  const base =
    PRESET_CHARACTER_CONFIGS.find((p) => p.id === r.basePresetId) ??
    PRESET_CHARACTER_CONFIGS[0];

  return {
    id,
    nameAr,
    roleAr: typeof r.roleAr === 'string' && r.roleAr.trim() ? r.roleAr.trim() : base.roleAr,
    description:
      typeof r.description === 'string' && r.description.trim()
        ? r.description.trim()
        : 'شخصية مخصصة في عالم كارين.',
    basePresetId: base.id,
    isCustom: Boolean(r.isCustom),
    skinColor: isValidHexColor(r.skinColor, base.skinColor),
    hairStyle: ([
      'spiky',
      'flowing',
      'ponytail',
      'bob',
      'crowned',
      'twin_tails',
      'samurai_knot',
      'wolf_cut',
      'royal_braid',
    ].includes(String(r.hairStyle))
      ? r.hairStyle
      : base.hairStyle) as HairStyle,
    hairColor: isValidHexColor(r.hairColor, base.hairColor),
    eyeStyle: (['determined', 'gentle', 'mystic', 'sharp'].includes(String(r.eyeStyle))
      ? r.eyeStyle
      : base.eyeStyle) as EyeStyle,
    eyeColor: isValidHexColor(r.eyeColor, base.eyeColor),
    expression: (['confident', 'smile', 'serious'].includes(String(r.expression))
      ? r.expression
      : base.expression) as ExpressionStyle,
    outfitStyle: ([
      'shadow_hunter',
      'aura_mage',
      'fortress_knight',
      'rune_ranger',
      'cyber_ronin',
      'celestial_valkyrie',
      'crimson_shogun',
      'astral_scholar',
    ].includes(String(r.outfitStyle))
      ? r.outfitStyle
      : base.outfitStyle) as OutfitStyle,
    outfitPrimaryColor: isValidHexColor(r.outfitPrimaryColor, base.outfitPrimaryColor),
    outfitSecondaryColor: isValidHexColor(
      r.outfitSecondaryColor,
      base.outfitSecondaryColor,
    ),
    accentColor: isValidHexColor(r.accentColor, base.accentColor),
    weaponStyle: ([
      'dual_daggers',
      'aura_staff',
      'golden_spear',
      'rune_bow',
      'katana_blade',
      'twin_chakrams',
      'greatsword',
      'none',
    ].includes(String(r.weaponStyle))
      ? r.weaponStyle
      : base.weaponStyle) as WeaponStyle,
    accessory: ([
      'dark_scarf',
      'halo_crown',
      'pauldrons',
      'hunter_cloak',
      'energy_wings',
      'oni_horns',
      'floating_orbs',
      'visor_mask',
      'none',
    ].includes(String(r.accessory))
      ? r.accessory
      : base.accessory) as AccessoryStyle,
    bodyBuild: (['agile', 'balanced', 'armored'].includes(String(r.bodyBuild))
      ? r.bodyBuild
      : base.bodyBuild) as BodyBuild,
    heightScale:
      typeof r.heightScale === 'number' && Number.isFinite(r.heightScale)
        ? Math.min(1.14, Math.max(0.88, r.heightScale))
        : base.heightScale,
    customModelId: typeof r.customModelId === 'string' ? r.customModelId : undefined,
    customModelName:
      typeof r.customModelName === 'string' ? r.customModelName : undefined,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  };
}

export function loadCustomCharacters(): KarinCharacterConfig[] {
  try {
    const raw = window.localStorage.getItem(CHARACTERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const results: KarinCharacterConfig[] = [];
    for (const item of parsed) {
      const clean = sanitizeCharacterConfig(item);
      if (clean) results.push(clean);
    }
    return results;
  } catch {
    return [];
  }
}

export function loadAllKarinCharacters(): KarinCharacterConfig[] {
  const customList = loadCustomCharacters();
  const customMap = new Map(customList.map((c) => [c.id, c]));
  const merged: KarinCharacterConfig[] = PRESET_CHARACTER_CONFIGS.map(
    (preset) => customMap.get(preset.id) ?? preset,
  );
  for (const c of customList) {
    if (!PRESET_CHARACTER_CONFIGS.some((p) => p.id === c.id)) {
      merged.push(c);
    }
  }
  return merged;
}

export function getActiveKarinCharacterId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_CHARACTER_ID_KEY);
  } catch {
    return null;
  }
}

export function getActiveKarinCharacter(): KarinCharacterConfig {
  const all = loadAllKarinCharacters();
  const activeId = getActiveKarinCharacterId();
  if (activeId) {
    const foundById = all.find((c) => c.id === activeId);
    if (foundById) return foundById;
  }

  // Fallback compatibility with existing karins_world_profiles
  const profiles = loadWorldProfiles();
  const karinName = profiles.karin;
  if (karinName) {
    const foundByName = all.find((c) => c.nameAr === karinName);
    if (foundByName) return foundByName;
  }

  return all[0];
}

export function saveCharacterConfig(
  config: KarinCharacterConfig,
): KarinCharacterConfig[] {
  const existing = loadCustomCharacters().filter((c) => c.id !== config.id);
  const nextEntry: KarinCharacterConfig = {
    ...config,
    updatedAt: Date.now(),
  };
  const nextList = [nextEntry, ...existing];
  try {
    window.localStorage.setItem(CHARACTERS_STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore quota limits
  }
  return loadAllKarinCharacters();
}

export function activateKarinCharacter(
  config: KarinCharacterConfig,
): { all: KarinCharacterConfig[]; active: KarinCharacterConfig } {
  const all = saveCharacterConfig(config);
  try {
    window.localStorage.setItem(ACTIVE_CHARACTER_ID_KEY, config.id);
  } catch {
    // Ignore storage error
  }
  saveWorldProfile('karin', config.nameAr);
  return { all, active: config };
}

export function deleteCustomCharacter(id: string): KarinCharacterConfig[] {
  if (PRESET_CHARACTER_CONFIGS.some((p) => p.id === id)) {
    // Reset preset override back to factory default
    const nextList = loadCustomCharacters().filter((c) => c.id !== id);
    try {
      window.localStorage.setItem(CHARACTERS_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore
    }
    return loadAllKarinCharacters();
  }

  const nextList = loadCustomCharacters().filter((c) => c.id !== id);
  try {
    window.localStorage.setItem(CHARACTERS_STORAGE_KEY, JSON.stringify(nextList));
    if (getActiveKarinCharacterId() === id) {
      window.localStorage.setItem(ACTIVE_CHARACTER_ID_KEY, PRESET_CHARACTER_CONFIGS[0].id);
      saveWorldProfile('karin', PRESET_CHARACTER_CONFIGS[0].nameAr);
    }
  } catch {
    // Ignore
  }
  void deleteOfflineModelBinary(id);
  return loadAllKarinCharacters();
}

export function createNewCustomCharacterTemplate(
  base?: KarinCharacterConfig,
): KarinCharacterConfig {
  const source = base ?? PRESET_CHARACTER_CONFIGS[0];
  const uniqueSuffix = Math.random().toString(36).slice(2, 7);
  return {
    ...source,
    id: `custom_${Date.now()}_${uniqueSuffix}`,
    nameAr: `${source.nameAr} مخصّص`,
    roleAr: source.roleAr,
    description: 'شخصية مخصصة مصممة داخل محرر كارينز.',
    basePresetId: source.basePresetId,
    isCustom: true,
    customModelId: undefined,
    customModelName: undefined,
    updatedAt: Date.now(),
  };
}

// --- Offline IndexedDB storage for local imported .vrm / .glb binaries ---

const IDB_NAME = 'karins_offline_models_v1';
const IDB_STORE = 'models';

function openModelsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open error'));
  });
}

export async function saveOfflineModelBinary(
  modelId: string,
  buffer: ArrayBuffer,
): Promise<void> {
  try {
    const db = await openModelsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(buffer, modelId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage failures silently
  }
}

export async function loadOfflineModelBinary(
  modelId: string,
): Promise<ArrayBuffer | null> {
  try {
    const db = await openModelsDb();
    const result = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(modelId);
      req.onsuccess = () =>
        resolve(req.result instanceof ArrayBuffer ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deleteOfflineModelBinary(modelId: string): Promise<void> {
  try {
    const db = await openModelsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(modelId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
