import {
  DEFAULT_KARIN_WARDROBE,
  findWardrobeItem,
  FIT_SCALE_LIMITS,
  resolveWardrobeColor,
  type KarinWardrobeSelection,
  type WardrobeFitKey,
} from './karinWardrobeCatalog';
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

export type EyeStyle = 'determined' | 'gentle' | 'mystic' | 'sharp' | 'sharp_male';
export type ExpressionStyle = 'confident' | 'smile' | 'serious';
export type FaceShape = 'oval' | 'soft' | 'sharp' | 'square';
export type EyebrowStyle = 'arched' | 'straight' | 'bold' | 'gentle';
export type NoseStyle = 'delicate' | 'defined' | 'anime' | 'prominent';
export type MouthStyle = 'confident' | 'smile' | 'serious' | 'calm' | 'smirk';
export type GenderFaceStyle = 'feminine' | 'neutral' | 'masculine';
export type FacialHairStyle = 'none' | 'stubble' | 'mustache' | 'short_beard' | 'full_beard';

export type OutfitStyle =
  | 'shadow_hunter'
  | 'aura_mage'
  | 'fortress_knight'
  | 'rune_ranger'
  | 'cyber_ronin'
  | 'celestial_valkyrie'
  | 'crimson_shogun'
  | 'astral_scholar'
  | 'royal_gown';

export type TopStyle =
  | 'tunic'
  | 'shirt'
  | 'combat_vest'
  | 'mage_bodice'
  | 'cyber_inner'
  | 'kimono_top';

export type BottomStyle =
  | 'trousers'
  | 'cargo_pants'
  | 'pleated_skirt'
  | 'armored_greaves'
  | 'scholar_skirt'
  | 'royal_dress';

export type OuterwearStyle =
  | 'none'
  | 'tactical_coat'
  | 'long_coat'
  | 'shoulder_cape'
  | 'shogun_haori'
  | 'cropped_jacket';

export type FootwearStyle =
  | 'combat_boots'
  | 'armored_boots'
  | 'tech_sneakers'
  | 'tall_boots';

export type HeadwearStyle =
  | 'none'
  | 'beret_hat'
  | 'hunter_cap'
  | 'wizard_hat'
  | 'halo_crown'
  | 'oni_horns'
  | 'royal_tiara';

export type EyewearStyle =
  | 'none'
  | 'round_glasses'
  | 'tactical_glasses'
  | 'visor_mask';

export type WaistAccessoryStyle =
  | 'belt_pouches'
  | 'ornate_obi'
  | 'knight_tassets'
  | 'none';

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
  | 'explorer_pack'
  | 'energy_wings'
  | 'oni_horns'
  | 'floating_orbs'
  | 'visor_mask'
  | 'none';

export type BodyBuild = 'agile' | 'balanced' | 'armored';
export type MaterialRenderMode = 'anime_pbr' | 'cel_toon';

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
  hairHighlightColor?: string;
  eyeStyle: EyeStyle;
  eyeColor: string;
  expression: ExpressionStyle;
  faceShape?: FaceShape;
  eyebrowStyle?: EyebrowStyle;
  noseStyle?: NoseStyle;
  mouthStyle?: MouthStyle;
  genderStyle?: GenderFaceStyle;
  facialHair?: FacialHairStyle;
  outfitStyle: OutfitStyle;
  topStyle?: TopStyle;
  bottomStyle?: BottomStyle;
  outerwearStyle?: OuterwearStyle;
  footwearStyle?: FootwearStyle;
  outfitPrimaryColor: string;
  outfitSecondaryColor: string;
  footwearColor?: string;
  accentColor: string;
  weaponStyle: WeaponStyle;
  accessory: AccessoryStyle;
  headwear?: HeadwearStyle;
  eyewear?: EyewearStyle;
  waistAccessory?: WaistAccessoryStyle;
  bodyBuild: BodyBuild;
  heightScale: number;
  headScale?: number;
  shoulderWidth?: number;
  waistWidth?: number;
  hipWidth?: number;
  skirtFlare?: number;
  skirtLength?: number;
  cuffTightness?: number;
  shoulderSlope?: number;
  materialMode?: MaterialRenderMode;
  customModelId?: string;
  customModelName?: string;
  wardrobe?: KarinWardrobeSelection;
  updatedAt: number;
}

export interface DerivedClothingParts {
  topStyle: TopStyle;
  bottomStyle: BottomStyle;
  outerwearStyle: OuterwearStyle;
  footwearStyle: FootwearStyle;
  waistAccessory: WaistAccessoryStyle;
}

export function deriveClothingPartsFromOutfit(
  outfitStyle: OutfitStyle,
): DerivedClothingParts {
  switch (outfitStyle) {
    case 'aura_mage':
      return {
        topStyle: 'mage_bodice',
        bottomStyle: 'scholar_skirt',
        outerwearStyle: 'long_coat',
        footwearStyle: 'tall_boots',
        waistAccessory: 'ornate_obi',
      };
    case 'fortress_knight':
      return {
        topStyle: 'combat_vest',
        bottomStyle: 'armored_greaves',
        outerwearStyle: 'shoulder_cape',
        footwearStyle: 'armored_boots',
        waistAccessory: 'knight_tassets',
      };
    case 'rune_ranger':
      return {
        topStyle: 'shirt',
        bottomStyle: 'cargo_pants',
        outerwearStyle: 'cropped_jacket',
        footwearStyle: 'combat_boots',
        waistAccessory: 'belt_pouches',
      };
    case 'cyber_ronin':
      return {
        topStyle: 'cyber_inner',
        bottomStyle: 'cargo_pants',
        outerwearStyle: 'cropped_jacket',
        footwearStyle: 'tech_sneakers',
        waistAccessory: 'belt_pouches',
      };
    case 'celestial_valkyrie':
      return {
        topStyle: 'mage_bodice',
        bottomStyle: 'pleated_skirt',
        outerwearStyle: 'shoulder_cape',
        footwearStyle: 'tall_boots',
        waistAccessory: 'knight_tassets',
      };
    case 'crimson_shogun':
      return {
        topStyle: 'kimono_top',
        bottomStyle: 'armored_greaves',
        outerwearStyle: 'shogun_haori',
        footwearStyle: 'armored_boots',
        waistAccessory: 'ornate_obi',
      };
    case 'astral_scholar':
      return {
        topStyle: 'shirt',
        bottomStyle: 'pleated_skirt',
        outerwearStyle: 'long_coat',
        footwearStyle: 'tall_boots',
        waistAccessory: 'belt_pouches',
      };
    case 'royal_gown':
      return {
        topStyle: 'mage_bodice',
        bottomStyle: 'royal_dress',
        outerwearStyle: 'none',
        footwearStyle: 'tall_boots',
        waistAccessory: 'ornate_obi',
      };
    case 'shadow_hunter':
    default:
      return {
        topStyle: 'tunic',
        bottomStyle: 'trousers',
        outerwearStyle: 'tactical_coat',
        footwearStyle: 'combat_boots',
        waistAccessory: 'belt_pouches',
      };
  }
}

export interface ResolvedCharacterConfig extends KarinCharacterConfig {
  hairHighlightColor: string;
  faceShape: FaceShape;
  eyebrowStyle: EyebrowStyle;
  noseStyle: NoseStyle;
  mouthStyle: MouthStyle;
  genderStyle: GenderFaceStyle;
  facialHair: FacialHairStyle;
  topStyle: TopStyle;
  bottomStyle: BottomStyle;
  outerwearStyle: OuterwearStyle;
  footwearStyle: FootwearStyle;
  footwearColor: string;
  headwear: HeadwearStyle;
  eyewear: EyewearStyle;
  waistAccessory: WaistAccessoryStyle;
  headScale: number;
  shoulderWidth: number;
  waistWidth: number;
  hipWidth: number;
  skirtFlare: number;
  skirtLength: number;
  cuffTightness: number;
  shoulderSlope: number;
  materialMode: MaterialRenderMode;
}

export function resolveCharacterConfig(
  config: KarinCharacterConfig,
): ResolvedCharacterConfig {
  const derivedParts = deriveClothingPartsFromOutfit(config.outfitStyle);
  const defaultShoulder =
    config.bodyBuild === 'armored' ? 1.1 : config.bodyBuild === 'agile' ? 0.94 : 1.0;
  const defaultHip =
    config.bodyBuild === 'armored' ? 1.06 : config.bodyBuild === 'agile' ? 0.98 : 1.0;

  let fallbackHeadwear: HeadwearStyle = 'none';
  if (config.accessory === 'halo_crown') fallbackHeadwear = 'halo_crown';
  else if (config.accessory === 'oni_horns') fallbackHeadwear = 'oni_horns';

  let fallbackEyewear: EyewearStyle = 'none';
  if (config.accessory === 'visor_mask') fallbackEyewear = 'visor_mask';

  return {
    ...config,
    hairHighlightColor: config.hairHighlightColor ?? config.accentColor,
    faceShape: config.faceShape ?? (config.bodyBuild === 'armored' ? 'sharp' : 'oval'),
    eyebrowStyle:
      config.eyebrowStyle ??
      (config.eyeStyle === 'gentle'
        ? 'gentle'
        : config.eyeStyle === 'sharp'
          ? 'bold'
          : 'arched'),
    noseStyle: config.noseStyle ?? 'delicate',
    mouthStyle: config.mouthStyle ?? config.expression,
    genderStyle: config.genderStyle ?? 'neutral',
    facialHair: config.facialHair ?? 'none',
    topStyle: config.topStyle ?? derivedParts.topStyle,
    bottomStyle: config.bottomStyle ?? derivedParts.bottomStyle,
    outerwearStyle: config.outerwearStyle ?? derivedParts.outerwearStyle,
    footwearStyle: config.footwearStyle ?? derivedParts.footwearStyle,
    footwearColor: config.footwearColor ?? '#151924',
    headwear: config.headwear ?? fallbackHeadwear,
    eyewear: config.eyewear ?? fallbackEyewear,
    waistAccessory: config.waistAccessory ?? derivedParts.waistAccessory,
    headScale: config.headScale ?? 1.0,
    shoulderWidth: config.shoulderWidth ?? defaultShoulder,
    waistWidth: config.waistWidth ?? 1.0,
    hipWidth: config.hipWidth ?? defaultHip,
    skirtFlare: config.skirtFlare ?? 1.0,
    skirtLength: config.skirtLength ?? 1.0,
    cuffTightness: config.cuffTightness ?? 1.0,
    shoulderSlope: config.shoulderSlope ?? 0,
    materialMode: config.materialMode ?? 'anime_pbr',
    wardrobe: config.wardrobe ?? { ...DEFAULT_KARIN_WARDROBE, accessories: [...DEFAULT_KARIN_WARDROBE.accessories] },
  };
}

// No pre-made preset characters — only a single clean editable starter character
// customized inside the Studio with the Karin Wardrobe catalog.
export const PRESET_CHARACTER_CONFIGS: KarinCharacterConfig[] = [
  {
    id: 'karin_main',
    nameAr: 'شخصية كارين',
    roleAr: 'مخصّص في الاستوديو',
    description: 'شخصيتك الأساسية القابلة للتخصيص الكامل داخل استوديو كارين.',
    basePresetId: 'karin_main',
    isCustom: true,
    skinColor: '#ecc3a8',
    hairStyle: 'flowing',
    hairColor: '#1a1d24',
    hairHighlightColor: '#384152',
    eyeStyle: 'determined',
    eyeColor: '#08eaa0',
    expression: 'smile',
    faceShape: 'oval',
    eyebrowStyle: 'straight',
    noseStyle: 'defined',
    mouthStyle: 'smile',
    genderStyle: 'neutral',
    facialHair: 'none',
    outfitStyle: 'shadow_hunter',
    topStyle: 'tunic',
    bottomStyle: 'trousers',
    outerwearStyle: 'none',
    footwearStyle: 'tech_sneakers',
    outfitPrimaryColor: '#1c1f26',
    outfitSecondaryColor: '#2c313b',
    footwearColor: '#f5f7fa',
    accentColor: '#08eaa0',
    weaponStyle: 'none',
    accessory: 'none',
    headwear: 'none',
    eyewear: 'none',
    waistAccessory: 'none',
    bodyBuild: 'balanced',
    heightScale: 1.0,
    headScale: 1.0,
    shoulderWidth: 1.0,
    waistWidth: 0.96,
    hipWidth: 1.0,
    materialMode: 'anime_pbr',
    wardrobe: {
      ...DEFAULT_KARIN_WARDROBE,
      accessories: [...DEFAULT_KARIN_WARDROBE.accessories],
    },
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

function clampRange(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(max, Math.max(min, value));
  }
  return fallback;
}

function pickEnum<T extends string>(
  val: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  const s = String(val);
  return (allowed as readonly string[]).includes(s) ? (s as T) : fallback;
}

export const DEFAULT_UNNAMED_CHARACTER = 'بدون اسم';

export function normalizeCharacterName(name?: string | null): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed || DEFAULT_UNNAMED_CHARACTER;
}

export function sanitizeCharacterConfig(raw: unknown): KarinCharacterConfig | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : null;
  if (!id) return null;
  const nameAr = normalizeCharacterName(typeof r.nameAr === 'string' ? r.nameAr : null);

  const base =
    PRESET_CHARACTER_CONFIGS.find((p) => p.id === r.basePresetId) ??
    PRESET_CHARACTER_CONFIGS[0];

  const outfitStyle = pickEnum<OutfitStyle>(
    r.outfitStyle,
    [
      'shadow_hunter',
      'aura_mage',
      'fortress_knight',
      'rune_ranger',
      'cyber_ronin',
      'celestial_valkyrie',
      'crimson_shogun',
      'astral_scholar',
      'royal_gown',
    ],
    base.outfitStyle,
  );
  const derivedParts = deriveClothingPartsFromOutfit(outfitStyle);
  const expression = pickEnum<ExpressionStyle>(
    r.expression,
    ['confident', 'smile', 'serious'],
    base.expression,
  );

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
    hairStyle: pickEnum<HairStyle>(
      r.hairStyle,
      [
        'spiky',
        'flowing',
        'ponytail',
        'bob',
        'crowned',
        'twin_tails',
        'samurai_knot',
        'wolf_cut',
        'royal_braid',
      ],
      base.hairStyle,
    ),
    hairColor: isValidHexColor(r.hairColor, base.hairColor),
    hairHighlightColor: isValidHexColor(
      r.hairHighlightColor,
      base.hairHighlightColor ?? base.accentColor,
    ),
    eyeStyle: pickEnum<EyeStyle>(
      r.eyeStyle,
      ['determined', 'gentle', 'mystic', 'sharp', 'sharp_male'],
      base.eyeStyle,
    ),
    eyeColor: isValidHexColor(r.eyeColor, base.eyeColor),
    expression,
    faceShape: pickEnum<FaceShape>(
      r.faceShape,
      ['oval', 'soft', 'sharp', 'square'],
      base.faceShape ?? 'oval',
    ),
    eyebrowStyle: pickEnum<EyebrowStyle>(
      r.eyebrowStyle,
      ['arched', 'straight', 'bold', 'gentle'],
      base.eyebrowStyle ?? 'arched',
    ),
    noseStyle: pickEnum<NoseStyle>(
      r.noseStyle,
      ['delicate', 'defined', 'anime', 'prominent'],
      base.noseStyle ?? 'delicate',
    ),
    mouthStyle: pickEnum<MouthStyle>(
      r.mouthStyle,
      ['confident', 'smile', 'serious', 'calm', 'smirk'],
      base.mouthStyle ?? expression,
    ),
    genderStyle: pickEnum<GenderFaceStyle>(
      r.genderStyle,
      ['feminine', 'neutral', 'masculine'],
      base.genderStyle ?? 'neutral',
    ),
    facialHair: pickEnum<FacialHairStyle>(
      r.facialHair,
      ['none', 'stubble', 'mustache', 'short_beard', 'full_beard'],
      base.facialHair ?? 'none',
    ),
    outfitStyle,
    topStyle: pickEnum<TopStyle>(
      r.topStyle,
      ['tunic', 'shirt', 'combat_vest', 'mage_bodice', 'cyber_inner', 'kimono_top'],
      derivedParts.topStyle,
    ),
    bottomStyle: pickEnum<BottomStyle>(
      r.bottomStyle,
      [
        'trousers',
        'cargo_pants',
        'pleated_skirt',
        'armored_greaves',
        'scholar_skirt',
        'royal_dress',
      ],
      derivedParts.bottomStyle,
    ),
    outerwearStyle: pickEnum<OuterwearStyle>(
      r.outerwearStyle,
      ['none', 'tactical_coat', 'long_coat', 'shoulder_cape', 'shogun_haori', 'cropped_jacket'],
      derivedParts.outerwearStyle,
    ),
    footwearStyle: pickEnum<FootwearStyle>(
      r.footwearStyle,
      ['combat_boots', 'armored_boots', 'tech_sneakers', 'tall_boots'],
      derivedParts.footwearStyle,
    ),
    outfitPrimaryColor: isValidHexColor(r.outfitPrimaryColor, base.outfitPrimaryColor),
    outfitSecondaryColor: isValidHexColor(
      r.outfitSecondaryColor,
      base.outfitSecondaryColor,
    ),
    footwearColor: isValidHexColor(r.footwearColor, base.footwearColor ?? '#151924'),
    accentColor: isValidHexColor(r.accentColor, base.accentColor),
    weaponStyle: pickEnum<WeaponStyle>(
      r.weaponStyle,
      [
        'dual_daggers',
        'aura_staff',
        'golden_spear',
        'rune_bow',
        'katana_blade',
        'twin_chakrams',
        'greatsword',
        'none',
      ],
      base.weaponStyle,
    ),
    accessory: pickEnum<AccessoryStyle>(
      r.accessory,
      [
        'dark_scarf',
        'halo_crown',
        'pauldrons',
        'hunter_cloak',
        'explorer_pack',
        'energy_wings',
        'oni_horns',
        'floating_orbs',
        'visor_mask',
        'none',
      ],
      base.accessory,
    ),
    headwear: pickEnum<HeadwearStyle>(
      r.headwear,
      [
        'none',
        'beret_hat',
        'hunter_cap',
        'wizard_hat',
        'halo_crown',
        'oni_horns',
        'royal_tiara',
      ],
      base.headwear ?? 'none',
    ),
    eyewear: pickEnum<EyewearStyle>(
      r.eyewear,
      ['none', 'round_glasses', 'tactical_glasses', 'visor_mask'],
      base.eyewear ?? 'none',
    ),
    waistAccessory: pickEnum<WaistAccessoryStyle>(
      r.waistAccessory,
      ['belt_pouches', 'ornate_obi', 'knight_tassets', 'none'],
      derivedParts.waistAccessory,
    ),
    bodyBuild: pickEnum<BodyBuild>(
      r.bodyBuild,
      ['agile', 'balanced', 'armored'],
      base.bodyBuild,
    ),
    heightScale: clampRange(r.heightScale, 0.88, 1.14, base.heightScale),
    headScale: clampRange(r.headScale, 0.88, 1.14, base.headScale ?? 1.0),
    shoulderWidth: clampRange(r.shoulderWidth, 0.86, 1.18, base.shoulderWidth ?? 1.0),
    waistWidth: clampRange(r.waistWidth, 0.82, 1.16, base.waistWidth ?? 1.0),
    hipWidth: clampRange(r.hipWidth, 0.86, 1.18, base.hipWidth ?? 1.0),
    skirtFlare: clampRange(r.skirtFlare, 0.72, 1.45, base.skirtFlare ?? 1.0),
    skirtLength: clampRange(r.skirtLength, 0.75, 1.35, base.skirtLength ?? 1.0),
    cuffTightness: clampRange(r.cuffTightness, 0.8, 1.25, base.cuffTightness ?? 1.0),
    shoulderSlope: clampRange(r.shoulderSlope, -0.025, 0.025, base.shoulderSlope ?? 0),
    materialMode: pickEnum<MaterialRenderMode>(
      r.materialMode,
      ['anime_pbr', 'cel_toon'],
      base.materialMode ?? 'anime_pbr',
    ),
    customModelId: typeof r.customModelId === 'string' ? r.customModelId : undefined,
    customModelName:
      typeof r.customModelName === 'string' ? r.customModelName : undefined,
    wardrobe: (() => {
      const rw = r.wardrobe as Partial<KarinWardrobeSelection> | undefined;
      if (!rw || typeof rw !== 'object') {
        return {
          ...DEFAULT_KARIN_WARDROBE,
          accessories: [...DEFAULT_KARIN_WARDROBE.accessories],
        };
      }
      const top = findWardrobeItem('tops', rw.topId);
      const bottom = findWardrobeItem('bottoms', rw.bottomId);
      const hat = rw.hatId ? findWardrobeItem('hats', rw.hatId) ?? null : null;
      const shoe = findWardrobeItem('shoes', rw.shoeId);
      const hair = findWardrobeItem('hairstyles', rw.hairId);
      const accs = Array.isArray(rw.accessories)
        ? rw.accessories.filter((a) => a && typeof a.itemId === 'string' && findWardrobeItem('accessories', a.itemId))
        : DEFAULT_KARIN_WARDROBE.accessories;
      const rawFits = rw.fitScales as Partial<Record<WardrobeFitKey, unknown>> | undefined;
      let fitScales: Partial<Record<WardrobeFitKey, number>> | undefined;
      if (rawFits && typeof rawFits === 'object') {
        const cleaned: Partial<Record<WardrobeFitKey, number>> = {};
        (Object.keys(FIT_SCALE_LIMITS) as WardrobeFitKey[]).forEach((k) => {
          const v = rawFits[k];
          if (typeof v === 'number' && Number.isFinite(v)) {
            const lim = FIT_SCALE_LIMITS[k];
            cleaned[k] = Math.min(lim.max, Math.max(lim.min, Math.round(v * 100) / 100));
          }
        });
        if (Object.keys(cleaned).length > 0) fitScales = cleaned;
      }
      return {
        topId: top?.id ?? DEFAULT_KARIN_WARDROBE.topId,
        topColorId: resolveWardrobeColor(top, rw.topColorId).id,
        bottomId: bottom?.id ?? DEFAULT_KARIN_WARDROBE.bottomId,
        bottomColorId: resolveWardrobeColor(bottom, rw.bottomColorId).id,
        hatId: hat ? hat.id : null,
        hatColorId: hat ? resolveWardrobeColor(hat, rw.hatColorId).id : 'black',
        shoeId: shoe?.id ?? DEFAULT_KARIN_WARDROBE.shoeId,
        shoeColorId: resolveWardrobeColor(shoe, rw.shoeColorId).id,
        hairId: hair?.id ?? DEFAULT_KARIN_WARDROBE.hairId,
        hairColorId: resolveWardrobeColor(hair, rw.hairColorId).id,
        accessories: accs,
        ...(fitScales ? { fitScales } : {}),
      };
    })(),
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
  if (customList.length === 0) {
    return PRESET_CHARACTER_CONFIGS;
  }
  return customList;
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
  const normalizedName = normalizeCharacterName(config.nameAr);
  const existing = loadCustomCharacters().filter((c) => c.id !== config.id);
  const nextEntry: KarinCharacterConfig = {
    ...config,
    nameAr: normalizedName,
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
  const normalizedConfig: KarinCharacterConfig = {
    ...config,
    nameAr: normalizeCharacterName(config.nameAr),
  };
  const all = saveCharacterConfig(normalizedConfig);
  try {
    window.localStorage.setItem(ACTIVE_CHARACTER_ID_KEY, normalizedConfig.id);
  } catch {
    // Ignore storage error
  }
  saveWorldProfile('karin', normalizedConfig.nameAr);
  return { all, active: normalizedConfig };
}

export function renameKarinCharacter(
  id: string,
  rawName: string,
): { all: KarinCharacterConfig[]; updated: KarinCharacterConfig | null } {
  const nextName = normalizeCharacterName(rawName);
  const allBefore = loadAllKarinCharacters();
  const target = allBefore.find((c) => c.id === id);
  if (!target) {
    return { all: allBefore, updated: null };
  }
  const updated: KarinCharacterConfig = {
    ...target,
    nameAr: nextName,
    updatedAt: Date.now(),
  };
  const all = saveCharacterConfig(updated);
  if (getActiveKarinCharacterId() === id) {
    saveWorldProfile('karin', nextName);
  }
  return { all, updated };
}

export function deleteCustomCharacter(id: string): KarinCharacterConfig[] {
  const existing = loadCustomCharacters();
  const target = existing.find((c) => c.id === id);
  const nextList = existing.filter((c) => c.id !== id);
  try {
    window.localStorage.setItem(CHARACTERS_STORAGE_KEY, JSON.stringify(nextList));
    if (!PRESET_CHARACTER_CONFIGS.some((p) => p.id === id) && getActiveKarinCharacterId() === id) {
      window.localStorage.setItem(ACTIVE_CHARACTER_ID_KEY, PRESET_CHARACTER_CONFIGS[0].id);
      saveWorldProfile('karin', PRESET_CHARACTER_CONFIGS[0].nameAr);
    }
  } catch {
    // Ignore
  }
  if (target?.customModelId) {
    void deleteOfflineModelBinary(target.customModelId);
  }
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
    nameAr: '',
    roleAr: source.roleAr,
    description: 'شخصية مخصصة مصممة داخل استوديو كارينز.',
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
