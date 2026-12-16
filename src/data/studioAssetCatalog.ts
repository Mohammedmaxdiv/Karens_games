import {
  saveCharacterConfig,
  type AccessoryStyle,
  type HairStyle,
  type KarinCharacterConfig,
  type OutfitStyle,
  type WeaponStyle,
} from './characterSystem';

export type StudioAssetCategory =
  | 'character'
  | 'hair'
  | 'outfit'
  | 'weapon'
  | 'accessory';

export interface StudioAssetPackItem {
  id: string;
  category: StudioAssetCategory;
  nameAr: string;
  descriptionAr: string;
  badgeColor: string;
  hairStyle?: HairStyle;
  outfitStyle?: OutfitStyle;
  weaponStyle?: WeaponStyle;
  accessory?: AccessoryStyle;
  characterPreset?: KarinCharacterConfig;
}

export const STUDIO_ASSET_CATALOG: StudioAssetPackItem[] = [
  // --- Studio Downloadable Characters ---
  {
    id: 'char_celine',
    category: 'character',
    nameAr: 'سيلين — فالكيري السماء',
    descriptionAr: 'شخصية مقاتلة بأجنحة طاقة سماوية ودرع أبيض مذهب وسيف عظيم.',
    badgeColor: '#56ccf2',
    characterPreset: {
      id: 'studio_celine',
      nameAr: 'سيلين',
      roleAr: 'فالكيري السماء',
      description: 'فالكيري السماء من أصول الاستوديو المدمج.',
      basePresetId: 'lyra',
      isCustom: true,
      skinColor: '#fae0ce',
      hairStyle: 'royal_braid',
      hairColor: '#eef2ff',
      eyeStyle: 'mystic',
      eyeColor: '#56ccf2',
      expression: 'confident',
      outfitStyle: 'celestial_valkyrie',
      outfitPrimaryColor: '#eef2fb',
      outfitSecondaryColor: '#1b2c52',
      accentColor: '#f5d77f',
      weaponStyle: 'greatsword',
      accessory: 'energy_wings',
      bodyBuild: 'balanced',
      heightScale: 1.0,
      updatedAt: 1,
    },
  },
  {
    id: 'char_raiden',
    category: 'character',
    nameAr: 'رايدن — رونين السايبر',
    descriptionAr: 'ساموراي مستقبلي بعقدة شعر تقليدية وقناع طيفي وسيف كاتانا متوهج.',
    badgeColor: '#e85d75',
    characterPreset: {
      id: 'studio_raiden',
      nameAr: 'رايدن',
      roleAr: 'رونين الظل',
      description: 'ساموراي مستقبلي من أصول الاستوديو المدمج.',
      basePresetId: 'kyle',
      isCustom: true,
      skinColor: '#e7be9f',
      hairStyle: 'samurai_knot',
      hairColor: '#141926',
      eyeStyle: 'sharp',
      eyeColor: '#e85d75',
      expression: 'serious',
      outfitStyle: 'cyber_ronin',
      outfitPrimaryColor: '#151b2b',
      outfitSecondaryColor: '#3b1c2e',
      accentColor: '#e85d75',
      weaponStyle: 'katana_blade',
      accessory: 'visor_mask',
      bodyBuild: 'agile',
      heightScale: 1.03,
      updatedAt: 1,
    },
  },
  {
    id: 'char_kazuma',
    category: 'character',
    nameAr: 'كازوما — شوغون الجمر',
    descriptionAr: 'محارب بقرون أثيرية ودرع الشوغون القرمزي وحلقات شاكرام مزدوجة.',
    badgeColor: '#ff8a4c',
    characterPreset: {
      id: 'studio_kazuma',
      nameAr: 'كازوما',
      roleAr: 'شوغون الجمر',
      description: 'محارب الشوغون من أصول الاستوديو المدمج.',
      basePresetId: 'zain',
      isCustom: true,
      skinColor: '#f1ccb3',
      hairStyle: 'wolf_cut',
      hairColor: '#7a1f2e',
      eyeStyle: 'determined',
      eyeColor: '#ff9f43',
      expression: 'confident',
      outfitStyle: 'crimson_shogun',
      outfitPrimaryColor: '#3b1c2e',
      outfitSecondaryColor: '#191f2e',
      accentColor: '#d4af37',
      weaponStyle: 'twin_chakrams',
      accessory: 'oni_horns',
      bodyBuild: 'armored',
      heightScale: 1.05,
      updatedAt: 1,
    },
  },
  {
    id: 'char_iris',
    category: 'character',
    nameAr: 'آيريس — باحثة النجوم',
    descriptionAr: 'ساحرة بذيلين جانبيين وكرات طاقة عائمة ومعطف الباحث الفلكي.',
    badgeColor: '#6ee7b7',
    characterPreset: {
      id: 'studio_iris',
      nameAr: 'آيريس',
      roleAr: 'باحثة النجوم',
      description: 'باحثة فلكية من أصول الاستوديو المدمج.',
      basePresetId: 'akira',
      isCustom: true,
      skinColor: '#f7d8c4',
      hairStyle: 'twin_tails',
      hairColor: '#4e397a',
      eyeStyle: 'gentle',
      eyeColor: '#6ee7b7',
      expression: 'smile',
      outfitStyle: 'astral_scholar',
      outfitPrimaryColor: '#21263a',
      outfitSecondaryColor: '#1a3833',
      accentColor: '#6ee7b7',
      weaponStyle: 'aura_staff',
      accessory: 'floating_orbs',
      bodyBuild: 'agile',
      heightScale: 0.95,
      updatedAt: 1,
    },
  },

  // --- Studio Hairstyles ---
  {
    id: 'hair_twin_tails',
    category: 'hair',
    nameAr: 'تسريحة ذيلان جانبيان',
    descriptionAr: 'تسريحة أنمي ثنائية متدلية تتحرك بانسيابية مع الجري والقفز.',
    badgeColor: '#b88cff',
    hairStyle: 'twin_tails',
  },
  {
    id: 'hair_samurai_knot',
    category: 'hair',
    nameAr: 'عقدة الساموراي',
    descriptionAr: 'تسريحة محارب مرفوعة مع ربطة ذهبية وخصلات جانبية حادة.',
    badgeColor: '#f5d77f',
    hairStyle: 'samurai_knot',
  },
  {
    id: 'hair_wolf_cut',
    category: 'hair',
    nameAr: 'قصة الذئب المتدرجة',
    descriptionAr: 'تسريحة أنمي عصرية بخصلات أمامية وخلفية متداخلة.',
    badgeColor: '#ff9f43',
    hairStyle: 'wolf_cut',
  },
  {
    id: 'hair_royal_braid',
    category: 'hair',
    nameAr: 'الضفيرة الملكية',
    descriptionAr: 'ضفيرة طويلة منسدلة خلف الظهر مع تاج شعر خفيف.',
    badgeColor: '#60d6ff',
    hairStyle: 'royal_braid',
  },

  // --- Studio Outfits ---
  {
    id: 'outfit_cyber_ronin',
    category: 'outfit',
    nameAr: 'درع الرونين المستقبلي',
    descriptionAr: 'سترة تكتيكية مزدوجة الطبقات بخطوط طاقة متوهجة.',
    badgeColor: '#e85d75',
    outfitStyle: 'cyber_ronin',
  },
  {
    id: 'outfit_celestial_valkyrie',
    category: 'outfit',
    nameAr: 'درع فالكيري السماوي',
    descriptionAr: 'درع صدري منحوت مع تنورة قتالية وشارات ذهبية.',
    badgeColor: '#56ccf2',
    outfitStyle: 'celestial_valkyrie',
  },
  {
    id: 'outfit_crimson_shogun',
    category: 'outfit',
    nameAr: 'رداء الشوغون القرمزي',
    descriptionAr: 'درع ساموراي عريض الألواح وحزام عريض مزخرف.',
    badgeColor: '#d4af37',
    outfitStyle: 'crimson_shogun',
  },
  {
    id: 'outfit_astral_scholar',
    category: 'outfit',
    nameAr: 'معطف الباحث الفلكي',
    descriptionAr: 'معطف أنيق طويل مزوّد بوشاح كتف ورموز فلكية.',
    badgeColor: '#6ee7b7',
    outfitStyle: 'astral_scholar',
  },

  // --- Studio Weapons ---
  {
    id: 'weapon_katana_blade',
    category: 'weapon',
    nameAr: 'سيف الكاتانا المتوهج',
    descriptionAr: 'نصل رفيع طويل بقبضة يابانية ومقبض ذهبي.',
    badgeColor: '#e85d75',
    weaponStyle: 'katana_blade',
  },
  {
    id: 'weapon_twin_chakrams',
    category: 'weapon',
    nameAr: 'حلقات الشاكرام المزدوجة',
    descriptionAr: 'حلقتا طاقة دائريتان متوهجتان في كلتا اليدين.',
    badgeColor: '#ff9f43',
    weaponStyle: 'twin_chakrams',
  },
  {
    id: 'weapon_greatsword',
    category: 'weapon',
    nameAr: 'السيف العظيم المذهب',
    descriptionAr: 'سيف عريض مهيب بنواة بلورية متوهجة.',
    badgeColor: '#f5d77f',
    weaponStyle: 'greatsword',
  },

  // --- Studio Accessories ---
  {
    id: 'acc_energy_wings',
    category: 'accessory',
    nameAr: 'أجنحة الطاقة الأثيرية',
    descriptionAr: 'جناحان أثيريان مضيئان يرتفعان خلف الظهر.',
    badgeColor: '#56ccf2',
    accessory: 'energy_wings',
  },
  {
    id: 'acc_oni_horns',
    category: 'accessory',
    nameAr: 'قرون الأوني الذهبية',
    descriptionAr: 'قرنان منحنيان على الجبهة بطابع محاربي الأساطير.',
    badgeColor: '#ff9f43',
    accessory: 'oni_horns',
  },
  {
    id: 'acc_floating_orbs',
    category: 'accessory',
    nameAr: 'كرات الطاقة العائمة',
    descriptionAr: 'أربع كرات طاقة تحيط بالكتفين والظهر وتدور باستمرار.',
    badgeColor: '#6ee7b7',
    accessory: 'floating_orbs',
  },
  {
    id: 'acc_visor_mask',
    category: 'accessory',
    nameAr: 'القناع الطيفي التكتيكي',
    descriptionAr: 'واقي عيون ضوئي عصري على الوجه.',
    badgeColor: '#e85d75',
    accessory: 'visor_mask',
  },
];

const INSTALLED_ASSETS_KEY = 'karins_installed_studio_assets_v1';

export function loadInstalledStudioAssetIds(): string[] {
  try {
    const raw = window.localStorage.getItem(INSTALLED_ASSETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return [];
  }
}

export function installStudioAsset(assetId: string): string[] {
  const item = STUDIO_ASSET_CATALOG.find((a) => a.id === assetId);
  if (!item) return loadInstalledStudioAssetIds();

  const current = new Set(loadInstalledStudioAssetIds());
  current.add(assetId);
  const next = Array.from(current);
  try {
    window.localStorage.setItem(INSTALLED_ASSETS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }

  // If this pack item is a downloadable character, register it in saved characters
  if (item.characterPreset) {
    saveCharacterConfig(item.characterPreset);
    // Also auto-unlock its hair/outfit/weapon/accessory items if present in catalog
    const relatedIds = STUDIO_ASSET_CATALOG.filter(
      (a) =>
        (a.hairStyle && a.hairStyle === item.characterPreset?.hairStyle) ||
        (a.outfitStyle && a.outfitStyle === item.characterPreset?.outfitStyle) ||
        (a.weaponStyle && a.weaponStyle === item.characterPreset?.weaponStyle) ||
        (a.accessory && a.accessory === item.characterPreset?.accessory),
    ).map((a) => a.id);
    if (relatedIds.length > 0) {
      relatedIds.forEach((id) => current.add(id));
      const merged = Array.from(current);
      try {
        window.localStorage.setItem(INSTALLED_ASSETS_KEY, JSON.stringify(merged));
      } catch {
        // Ignore
      }
      return merged;
    }
  }

  return next;
}

export function installAllStudioAssets(): string[] {
  const allIds = STUDIO_ASSET_CATALOG.map((a) => a.id);
  try {
    window.localStorage.setItem(INSTALLED_ASSETS_KEY, JSON.stringify(allIds));
  } catch {
    // Ignore
  }
  for (const item of STUDIO_ASSET_CATALOG) {
    if (item.characterPreset) {
      saveCharacterConfig(item.characterPreset);
    }
  }
  return allIds;
}

export function isHairInstalled(style: HairStyle, installedIds: string[]): boolean {
  const base: HairStyle[] = ['spiky', 'flowing', 'ponytail', 'bob', 'crowned'];
  if (base.includes(style)) return true;
  return STUDIO_ASSET_CATALOG.some(
    (a) => a.hairStyle === style && installedIds.includes(a.id),
  );
}

export function isOutfitInstalled(style: OutfitStyle, installedIds: string[]): boolean {
  const base: OutfitStyle[] = [
    'shadow_hunter',
    'aura_mage',
    'fortress_knight',
    'rune_ranger',
  ];
  if (base.includes(style)) return true;
  return STUDIO_ASSET_CATALOG.some(
    (a) => a.outfitStyle === style && installedIds.includes(a.id),
  );
}

export function isWeaponInstalled(style: WeaponStyle, installedIds: string[]): boolean {
  const base: WeaponStyle[] = [
    'dual_daggers',
    'aura_staff',
    'golden_spear',
    'rune_bow',
    'none',
  ];
  if (base.includes(style)) return true;
  return STUDIO_ASSET_CATALOG.some(
    (a) => a.weaponStyle === style && installedIds.includes(a.id),
  );
}

export function isAccessoryInstalled(
  style: AccessoryStyle,
  installedIds: string[],
): boolean {
  const base: AccessoryStyle[] = [
    'dark_scarf',
    'halo_crown',
    'pauldrons',
    'hunter_cloak',
    'none',
  ];
  if (base.includes(style)) return true;
  return STUDIO_ASSET_CATALOG.some(
    (a) => a.accessory === style && installedIds.includes(a.id),
  );
}
