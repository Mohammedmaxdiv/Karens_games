export type WardrobeCategory =
  | 'tops'
  | 'bottoms'
  | 'hats'
  | 'accessories'
  | 'shoes'
  | 'hairstyles';

export type FabricKind =
  | 'cotton'
  | 'denim'
  | 'leather'
  | 'fleece'
  | 'puffer'
  | 'silk'
  | 'wool'
  | 'metal'
  | 'plastic';

export interface WardrobeColorOption {
  id: string;
  labelAr: string;
  primary: string;
  secondary?: string;
  accent?: string;
  pattern?: 'solid' | 'striped' | 'plaid' | 'split_tip' | 'streaks';
}

export interface WardrobeItemSpec {
  id: string;
  category: WardrobeCategory;
  nameAr: string;
  fabric: FabricKind;
  hasCloth?: boolean;
  isDressOrFull?: boolean;
  colors: WardrobeColorOption[];
  descriptionAr: string;
}

export interface EquippedAccessoryEntry {
  itemId: string;
  colorId: string;
}

export type WardrobeFitKey = 'tops' | 'bottoms' | 'hats' | 'shoes' | 'scarf';

export const FIT_SCALE_LIMITS: Record<
  WardrobeFitKey,
  { min: number; max: number; default: number; labelAr: string }
> = {
  tops: { min: 0.92, max: 1.18, default: 1.0, labelAr: 'اتساع القميص' },
  bottoms: { min: 0.92, max: 1.22, default: 1.0, labelAr: 'اتساع البنطال' },
  hats: { min: 0.94, max: 1.12, default: 1.0, labelAr: 'اتساع القبعة' },
  shoes: { min: 0.96, max: 1.14, default: 1.0, labelAr: 'اتساع الحذاء' },
  scarf: { min: 0.92, max: 1.16, default: 1.0, labelAr: 'اتساع الوشاح' },
};

export function getWardrobeFitScale(
  wardrobe: KarinWardrobeSelection,
  key: WardrobeFitKey,
): number {
  const lim = FIT_SCALE_LIMITS[key];
  const raw = wardrobe.fitScales?.[key];
  if (typeof raw !== 'number' || Number.isNaN(raw)) return lim.default;
  return Math.min(lim.max, Math.max(lim.min, raw));
}

export interface KarinWardrobeSelection {
  topId: string;
  topColorId: string;
  bottomId: string;
  bottomColorId: string;
  hatId: string | null;
  hatColorId: string;
  shoeId: string;
  shoeColorId: string;
  hairId: string;
  hairColorId: string;
  accessories: EquippedAccessoryEntry[];
  fitScales?: Partial<Record<WardrobeFitKey, number>>;
}

export const WARDROBE_CATEGORY_META: Array<{
  id: WardrobeCategory;
  labelAr: string;
  shortAr: string;
  cameraTargetY: number;
  cameraDistance: number;
  cameraAzimuth?: number;
}> = [
  { id: 'tops', labelAr: 'القمصان والملابس العلوية', shortAr: 'القمصان', cameraTargetY: 1.06, cameraDistance: 2.55 },
  { id: 'bottoms', labelAr: 'البناطيل والشورتات', shortAr: 'البناطيل', cameraTargetY: 0.62, cameraDistance: 2.5 },
  { id: 'shoes', labelAr: 'الأحذية', shortAr: 'الأحذية', cameraTargetY: 0.16, cameraDistance: 1.85 },
  { id: 'hairstyles', labelAr: 'التسريحات', shortAr: 'التسريحات', cameraTargetY: 1.48, cameraDistance: 1.72 },
  { id: 'hats', labelAr: 'القبعات', shortAr: 'القبعات', cameraTargetY: 1.56, cameraDistance: 1.65 },
  { id: 'accessories', labelAr: 'الإكسسوارات', shortAr: 'إكسسوارات', cameraTargetY: 1.15, cameraDistance: 2.35 },
];

const c = (
  id: string,
  labelAr: string,
  primary: string,
  secondary?: string,
  accent?: string,
  pattern?: WardrobeColorOption['pattern'],
): WardrobeColorOption => ({ id, labelAr, primary, secondary, accent, pattern });

// ==================== 1. القمصان والملابس العلوية (28) ====================
export const TOP_ITEMS: WardrobeItemSpec[] = [
  {
    id: 'void_wolf_tee',
    category: 'tops',
    nameAr: 'تيشيرت VOID 04 الذئب',
    fabric: 'cotton',
    hasCloth: true,
    descriptionAr: 'تيشيرت أوفر سايز بطباعة الذئب والهلال الأرجواني وياقة محاكة وشعار 04 على الكم',
    colors: [
      c('white_void', 'أبيض بنفسجي', '#f4f6fb', '#7c3aed', '#ec4899'),
      c('black_void', 'أسود بنفسجي', '#141822', '#8b5cf6', '#38bdf8'),
      c('ice_cyan', 'ثلجي سماوي', '#eaf4ff', '#0284c7', '#6366f1'),
      c('crimson_dark', 'فحمي قرمزي', '#1e2028', '#e11d48', '#f59e0b'),
    ],
  },
  {
    id: 'denim_crest_jacket',
    category: 'tops',
    nameAr: 'جاكيت دينيم بشارة وجيوب',
    fabric: 'denim',
    descriptionAr: 'جاكيت دينيم مفتوح فوق تيشيرت أبيض وسلسلة فضية، ياقة مثنية وأربع جيوب بخياطة مزدوجة',
    colors: [
      c('classic_indigo', 'أزرق دينيم', '#255299', '#f4f6fa', '#8b5cf6'),
      c('dark_indigo', 'كحلي غامق', '#172e59', '#f4f6fa', '#38bdf8'),
      c('sky_wash', 'أزرق ثلجي', '#5e8cc4', '#f8fafc', '#a855f7'),
      c('charcoal_denim', 'دينيم أسود', '#232833', '#f4f6fa', '#d4af37'),
    ],
  },
  {
    id: 'purple_zip_hoodie',
    category: 'tops',
    nameAr: 'هودي سحّاب أسود وبنفسجي',
    fabric: 'fleece',
    descriptionAr: 'هودي سحّاب ببطانة قبعة بنفسجية وأربطة مجدولة وسحّاب معدني وحواف مخططة وجيوب مائلة',
    colors: [
      c('black_purple', 'أسود بنفسجي', '#161822', '#7e22ce', '#f8fafc'),
      c('navy_cyan', 'كحلي سماوي', '#151f36', '#0284c7', '#f8fafc'),
      c('slate_emerald', 'فحمي زمردي', '#1d2429', '#059669', '#f8fafc'),
      c('obsidian_gold', 'أسود ذهبي', '#14161d', '#d4af37', '#f8fafc'),
    ],
  },
  {
    id: 'crimson_striker_jacket',
    category: 'tops',
    nameAr: 'جاكيت سحّاب قرمزي بشعار V',
    fabric: 'cotton',
    descriptionAr: 'جاكيت قرمزي بقبعة مبطنة أسود وسحّاب فضي وألواح صدر حادة وخطوط برق ورموز على الأكمام',
    colors: [
      c('crimson_black', 'قرمزي أسود', '#b91c28', '#141720', '#f8fafc'),
      c('cobalt_black', 'أزرق ملكي', '#1d4ed8', '#121620', '#f8fafc'),
      c('emerald_black', 'أخضر رياضي', '#0f766e', '#11161f', '#f8fafc'),
      c('charcoal_gold', 'رمادي ذهبي', '#2a2f3c', '#12141c', '#facc15'),
    ],
  },
  {
    id: 'white_button_shirt',
    category: 'tops',
    nameAr: 'قميص أبيض بأزرار',
    fabric: 'cotton',
    descriptionAr: 'واسع، أكمام طويلة وفضفاضة، ياقة مفتوحة وطيات مائلة',
    colors: [
      c('white', 'أبيض', '#f4f6fa', '#e2e8f0'),
      c('black', 'أسود', '#1a1d24', '#2d3340'),
      c('beige', 'بيج', '#e2d2b5', '#c9b390'),
      c('sky', 'سماوي فاتح', '#b9e2fb', '#8fd0f5'),
      c('pink', 'وردي فاتح', '#fbd0df', '#f5aac6'),
      c('gray', 'رمادي فاتح', '#cdd3dc', '#aeb6c2'),
      c('navy', 'كحلي', '#1f3256', '#15223d'),
    ],
  },
  {
    id: 'winter_hood_sweater',
    category: 'tops',
    nameAr: 'سويتر شتوي بقبعة متصلة',
    fabric: 'fleece',
    descriptionAr: 'سويتر سميك واسع مع كبوت متصل من الخلف وفراغ فوق الشعر',
    colors: [
      c('black', 'أسود', '#1c1f26', '#2a2f3a'),
      c('dark_gray', 'رمادي غامق', '#3d4450', '#2b303a'),
      c('navy', 'كحلي', '#1c2d4a', '#131e33'),
      c('dark_purple', 'بنفسجي غامق', '#3e2554', '#2b183d'),
      c('olive', 'أخضر زيتوني', '#526142', '#3c4830'),
      c('beige', 'بيج', '#d8c5a3', '#bda781'),
      c('dark_pink', 'وردي غامق', '#a94868', '#83334e'),
    ],
  },
  {
    id: 'sleeveless_jacket',
    category: 'tops',
    nameAr: 'جاكيت بدون أكمام',
    fabric: 'cotton',
    hasCloth: true,
    descriptionAr: 'مفتوح من الكتفين ونازل تحت الخصر مع حافة ترفرف بالـ Verlet',
    colors: [
      c('black', 'أسود', '#1b1e24', '#313744'),
      c('brown', 'بني', '#6a4632', '#4c3020'),
      c('beige', 'بيج', '#d5c09b', '#b9a27b'),
      c('olive', 'أخضر زيتوني', '#556444', '#3e4a31'),
      c('navy', 'كحلي', '#1d3054', '#13213b'),
      c('gray', 'رمادي', '#6b7280', '#4b5563'),
    ],
  },
  {
    id: 'winter_pocket_sweater',
    category: 'tops',
    nameAr: 'سويتر شتوي بجيوب أمامية',
    fabric: 'fleece',
    descriptionAr: 'سويتر واسع بجيبين كبيرين مائلين ومفتوحين وطيات عند البطن',
    colors: [
      c('gray', 'رمادي', '#858d99', '#676f7a'),
      c('black', 'أسود', '#1d2026', '#2e333e'),
      c('beige', 'بيج', '#dcc9a9', '#c1ab86'),
      c('pink', 'وردي', '#f1a7bd', '#dc87a2'),
      c('sky', 'سماوي', '#9bd4f5', '#76bce8'),
      c('lavender', 'بنفسجي فاتح', '#c9b3ef', '#aa90d9'),
      c('pale_yellow', 'أصفر باهت', '#f5e8a6', '#dfd086'),
    ],
  },
  {
    id: 'long_wrinkled_shirt',
    category: 'tops',
    nameAr: 'قميص طويل مجعد جداً',
    fabric: 'cotton',
    hasCloth: true,
    descriptionAr: 'نازل تحت الركبة بمحاكاة قماش كاملة وتجاعيد كثيفة',
    colors: [
      c('white', 'أبيض', '#f4f6fa', '#dbe2ec'),
      c('beige', 'بيج', '#e3d1b3', '#cbb593'),
      c('light_pink', 'وردي فاتح', '#fbd2e0', '#f0aec6'),
      c('sky', 'سماوي', '#b4e1fb', '#8ecdf3'),
      c('light_yellow', 'أصفر فاتح', '#f9efb3', '#e8db90'),
      c('mint', 'أخضر نعناعي', '#b8edd3', '#8edab6'),
      c('lavender', 'بنفسجي فاتح', '#d4c3f4', '#b69ee6'),
    ],
  },
  {
    id: 'oversized_tshirt',
    category: 'tops',
    nameAr: 'تيشيرت أوفر سايز واسع',
    fabric: 'cotton',
    hasCloth: true,
    descriptionAr: 'أكبر من الجسم بـ 30% بأكمام لحد الكوع وحافة متحركة',
    colors: [
      c('white', 'أبيض', '#f4f6f9', '#d9e0ea'),
      c('black', 'أسود', '#1c1f26', '#2e333e'),
      c('pink', 'وردي', '#f48fb1', '#df6b93'),
      c('sky', 'سماوي', '#6ec6f5', '#4baee6'),
      c('yellow', 'أصفر', '#f7d85e', '#e3c03e'),
      c('mint', 'أخضر نعناعي', '#82e2b8', '#5ecfa0'),
      c('purple', 'بنفسجي', '#9d76df', '#7d56c4'),
      c('red', 'أحمر', '#dc4c4c', '#b73232'),
      c('orange', 'برتقالي', '#f28c45', '#d76f26'),
    ],
  },
  {
    id: 'short_sleeve_wide_tee',
    category: 'tops',
    nameAr: 'تيشيرت نص كم واسع',
    fabric: 'cotton',
    descriptionAr: 'جسم واسع وأكمام قصيرة فضفاضة مع طيات بالـ Noise',
    colors: [
      c('white', 'أبيض', '#f3f5f8', '#dce2ea'),
      c('black', 'أسود', '#1e2128', '#303640'),
      c('gray', 'رمادي', '#8c95a3', '#6b7280'),
      c('pink', 'وردي', '#f3a4be', '#de81a0'),
      c('sky', 'سماوي', '#89ccf5', '#64b2e4'),
      c('green', 'أخضر', '#59b578', '#41945d'),
      c('yellow', 'أصفر', '#f4d966', '#dcbf47'),
    ],
  },
  {
    id: 'long_sleeve_wide_tee',
    category: 'tops',
    nameAr: 'تيشيرت كم طويل واسع',
    fabric: 'cotton',
    descriptionAr: 'أكمام طويلة واسعة نازلة على اليد وطيات عند الكوع والمعصم',
    colors: [
      c('white', 'أبيض', '#f3f5f8', '#d9e0ea'),
      c('black', 'أسود', '#1d2027', '#2f343f'),
      c('beige', 'بيج', '#dcc9a8', '#c0aa85'),
      c('pink', 'وردي', '#f2a4be', '#db82a0'),
      c('navy', 'كحلي', '#1e3156', '#14223d'),
      c('purple', 'بنفسجي', '#7d5cc2', '#6141a4'),
    ],
  },
  {
    id: 'oversized_hoodie',
    category: 'tops',
    nameAr: 'هودي أوفر سايز بكبوت كبير',
    fabric: 'fleece',
    hasCloth: true,
    descriptionAr: 'هودي واسع جداً مع كبوت كبير نازل على الظهر ومتحرك',
    colors: [
      c('black', 'أسود', '#1c1f26', '#2c313b'),
      c('pink', 'وردي', '#f4a2be', '#dc7ea0'),
      c('purple', 'بنفسجي', '#8f69d4', '#6f4bb3'),
      c('sky', 'سماوي', '#82ccf7', '#5db0e2'),
      c('gray', 'رمادي', '#858d9a', '#666e7b'),
      c('white', 'أبيض', '#f2f4f8', '#d7dde7'),
      c('yellow', 'أصفر', '#f6da6b', '#dfc14e'),
      c('mint', 'أخضر نعناعي', '#8ce0ba', '#66c99e'),
    ],
  },
  {
    id: 'cropped_wide_hoodie',
    category: 'tops',
    nameAr: 'هودي قصير واسع',
    fabric: 'fleece',
    descriptionAr: 'هودي قصير لحد الخصر واسع بطيات عند الحافة والأكمام',
    colors: [
      c('pink', 'وردي', '#f5a5c1', '#dd80a2'),
      c('white', 'أبيض', '#f3f5f8', '#dae0e9'),
      c('black', 'أسود', '#1e2128', '#313641'),
      c('sky', 'سماوي', '#85cef8', '#5eb1e2'),
      c('yellow', 'أصفر', '#f7dc70', '#e0c250'),
    ],
  },
  {
    id: 'wide_denim_jacket',
    category: 'tops',
    nameAr: 'جاكيت جينز واسع',
    fabric: 'denim',
    descriptionAr: 'خامة جينز ثقيلة وخشنة بأكمام طويلة واسعة وياقة مثنية',
    colors: [
      c('light_denim', 'أزرق جينز فاتح', '#6a97c7', '#4e77a3'),
      c('dark_denim', 'أزرق غامق', '#2c466e', '#1f3252'),
      c('black', 'أسود', '#23272f', '#15181e'),
      c('white', 'أبيض', '#eceef2', '#d2d6de'),
    ],
  },
  {
    id: 'cropped_leather_jacket',
    category: 'tops',
    nameAr: 'جاكيت جلد قصير واسع',
    fabric: 'leather',
    descriptionAr: 'جلد بلمعة خفيفة وطيات حادة قليلة عند الكوع والكتف',
    colors: [
      c('black', 'أسود', '#181b21', '#2c303a'),
      c('dark_brown', 'بني غامق', '#4c2f21', '#362015'),
      c('burgundy', 'عنابي', '#5d1d2d', '#42121f'),
    ],
  },
  {
    id: 'puffer_jacket',
    category: 'tops',
    nameAr: 'جاكيت بامبر منفوخ',
    fabric: 'puffer',
    descriptionAr: 'حلقات عرضية منفوخة وطيات صغيرة بين الخطوط',
    colors: [
      c('black', 'أسود', '#1c1f26', '#2a2f39'),
      c('pink', 'وردي', '#f08db1', '#d66d94'),
      c('yellow', 'أصفر', '#f2cf4e', '#d6b234'),
      c('green', 'أخضر', '#3e8c63', '#2d6d4b'),
      c('purple', 'بنفسجي', '#7c58be', '#5e3f9c'),
      c('white', 'أبيض', '#f2f4f8', '#d5dce5'),
    ],
  },
  {
    id: 'oversized_long_blazer',
    category: 'tops',
    nameAr: 'بليزر واسع طويل',
    fabric: 'wool',
    descriptionAr: 'بليزر مفتوح من الأمام بأكمام طويلة وياقة عريضة',
    colors: [
      c('black', 'أسود', '#1c2028', '#2f3542'),
      c('navy', 'كحلي', '#1e3054', '#14223d'),
      c('gray', 'رمادي', '#697280', '#4d5561'),
      c('beige', 'بيج', '#d6c19e', '#bda57e'),
      c('burgundy', 'عنابي', '#682133', '#4b1623'),
    ],
  },
  {
    id: 'striped_wide_shirt',
    category: 'tops',
    nameAr: 'قميص مخطط واسع',
    fabric: 'cotton',
    descriptionAr: 'قميص فضفاض بأكمام طويلة مع نقشة خطوط واضحة',
    colors: [
      c('white_blue', 'أبيض بخطوط زرقاء', '#f4f6fa', '#2f6ec4', undefined, 'striped'),
      c('white_black', 'أبيض بخطوط سوداء', '#f4f6fa', '#1e222b', undefined, 'striped'),
      c('white_pink', 'أبيض بخطوط وردية', '#f4f6fa', '#ea7ca4', undefined, 'striped'),
      c('sky_white', 'سماوي بخطوط بيضاء', '#7bc4f2', '#f7fafd', undefined, 'striped'),
    ],
  },
  {
    id: 'plaid_wide_shirt',
    category: 'tops',
    nameAr: 'قميص كاروهات واسع',
    fabric: 'cotton',
    descriptionAr: 'قميص فضفاض بنقشة كاروهات كلاسيكية وطيات عند الكوع',
    colors: [
      c('red_black', 'أحمر وأسود', '#b93232', '#1b1f27', '#e5e7eb', 'plaid'),
      c('blue_white', 'أزرق وأبيض', '#3b6db8', '#f2f5fa', '#1d3763', 'plaid'),
      c('pink_white', 'وردي وأبيض', '#e98cae', '#faf4f7', '#b5567c', 'plaid'),
      c('green_black', 'أخضر وأسود', '#2f7250', '#1a1f24', '#cde0d4', 'plaid'),
    ],
  },
  {
    id: 'wide_crop_top',
    category: 'tops',
    nameAr: 'كروب توب واسع فضفاض',
    fabric: 'cotton',
    descriptionAr: 'قصير فوق البطن وواسع غير ملتصق مع طيات عند الحافة',
    colors: [
      c('white', 'أبيض', '#f4f6fa', '#dae1ec'),
      c('black', 'أسود', '#1d2027', '#303540'),
      c('pink', 'وردي', '#f5a1be', '#de7fa1'),
      c('yellow', 'أصفر', '#f7db6e', '#e1c24f'),
      c('sky', 'سماوي', '#89cef7', '#63b2e3'),
      c('purple', 'بنفسجي', '#a682e3', '#8761c8'),
    ],
  },
  {
    id: 'strap_top_layered',
    category: 'tops',
    nameAr: 'توب بحمالات واسع فوق قميص',
    fabric: 'cotton',
    descriptionAr: 'توب بحمالات واسع ملبوس فوق قميص أبيض بمسافة واضحة',
    colors: [
      c('black', 'أسود', '#1f232b', '#f2f4f8'),
      c('white', 'أبيض', '#eceff5', '#cfd6e2'),
      c('pink', 'وردي', '#ed8db0', '#f5f6fa'),
      c('gray', 'رمادي', '#6f7785', '#f3f5f8'),
    ],
  },
  {
    id: 'short_puffy_dress',
    category: 'tops',
    nameAr: 'فستان قصير واسع',
    fabric: 'silk',
    hasCloth: true,
    isDressOrFull: true,
    descriptionAr: 'فستان منفوش فوق الركبة بمحاكاة حركة تنورة كاملة',
    colors: [
      c('pink', 'وردي', '#f6a2c1', '#dd7ea2'),
      c('red', 'أحمر', '#d33f49', '#a92a33'),
      c('sky', 'سماوي', '#89cff8', '#63b4e6'),
      c('yellow', 'أصفر', '#f8dc71', '#e0c04e'),
      c('purple', 'بنفسجي', '#a784e5', '#8761cb'),
      c('white', 'أبيض', '#f4f6fa', '#dbe1eb'),
      c('black', 'أسود', '#1d2027', '#323742'),
    ],
  },
  {
    id: 'long_flowing_dress',
    category: 'tops',
    nameAr: 'فستان طويل واسع',
    fabric: 'silk',
    hasCloth: true,
    isDressOrFull: true,
    descriptionAr: 'طويل لحد الكعب بطيات كثيرة ومحاكاة قماش مع تصادم الأرض',
    colors: [
      c('pink', 'وردي', '#f3a6c3', '#db82a5'),
      c('sky', 'سماوي', '#8bcdf6', '#67b3e4'),
      c('purple', 'بنفسجي', '#9f7ee0', '#7e5cc4'),
      c('white', 'أبيض', '#f5f6fa', '#dbe2ec'),
      c('black', 'أسود', '#1b1e25', '#2f343f'),
      c('dark_red', 'أحمر غامق', '#7c1e2e', '#591320'),
    ],
  },
  {
    id: 'short_pleated_skirt',
    category: 'tops',
    nameAr: 'تنورة قصيرة واسعة',
    fabric: 'cotton',
    hasCloth: true,
    descriptionAr: 'تنورة قصيرة منفوشة مع توب بسيط وطيات كثيفة بالـ Cloth',
    colors: [
      c('black', 'أسود', '#1c2028', '#f0f2f6'),
      c('pink', 'وردي', '#f49ebc', '#f7f4f6'),
      c('white', 'أبيض', '#f4f6fa', '#1e222b'),
      c('navy', 'كحلي', '#1f3258', '#f2f5fa'),
      c('red', 'أحمر', '#c93842', '#f7f5f5'),
    ],
  },
  {
    id: 'long_wide_skirt',
    category: 'tops',
    nameAr: 'تنورة طويلة واسعة',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'تنورة طويلة لحد الكعب بطيات من الخصر لتحت مع توب متناسق',
    colors: [
      c('black', 'أسود', '#1c2027', '#e9edf3'),
      c('beige', 'بيج', '#decab0', '#f5f5f5'),
      c('pink', 'وردي', '#f3a4c1', '#f7f5f7'),
      c('sky', 'سماوي', '#88cdf6', '#f2f6fa'),
      c('purple', 'بنفسجي', '#9e7ce0', '#f2eff8'),
    ],
  },
  {
    id: 'wide_denim_overalls',
    category: 'tops',
    nameAr: 'أوفرول جينز واسع',
    fabric: 'denim',
    isDressOrFull: true,
    descriptionAr: 'أوفرول جينز طويل واسع بصدر مفتوح وحمالات عريضة',
    colors: [
      c('light_blue', 'أزرق فاتح', '#739fd0', '#f4f6fa'),
      c('dark_blue', 'أزرق غامق', '#2e4a76', '#f0f3f8'),
      c('black', 'أسود', '#23272f', '#e5e9f0'),
    ],
  },
  {
    id: 'short_wide_overalls',
    category: 'tops',
    nameAr: 'أوفرول قصير واسع',
    fabric: 'denim',
    isDressOrFull: true,
    descriptionAr: 'أوفرول واسع قصير لحد الركبة مع حمالات وجيب أمامي',
    colors: [
      c('light_blue', 'أزرق فاتح', '#76a4d6', '#f4f6fa'),
      c('pink', 'وردي', '#f3a5c2', '#faf6f8'),
      c('beige', 'بيج', '#dfc8a5', '#f7f4ef'),
    ],
  },
];

// ==================== 2. البناطيل والشورتات (19) ====================
export const BOTTOM_ITEMS: WardrobeItemSpec[] = [
  {
    id: 'balloon_cuff_pants',
    category: 'bottoms',
    nameAr: 'بنطال طويل بانتفاخ عند الكاحل',
    fabric: 'cotton',
    descriptionAr: 'طويل وواسع مع انتفاخ واضح عند الكعب وطيات للركبة',
    colors: [
      c('black', 'أسود', '#1b1f27'),
      c('gray', 'رمادي', '#6b7280'),
      c('beige', 'بيج', '#d8c5a5'),
      c('navy', 'كحلي', '#1e3054'),
      c('brown', 'بني', '#6b4733'),
    ],
  },
  {
    id: 'wide_knee_shorts',
    category: 'bottoms',
    nameAr: 'بنطال قصير فضفاض',
    fabric: 'cotton',
    hasCloth: true,
    descriptionAr: 'قصير لحد الركبة بحافة واسعة مفتوحة تتحرك مع الريح',
    colors: [
      c('black', 'أسود', '#1c2028'),
      c('beige', 'بيج', '#dac6a6'),
      c('pink', 'وردي', '#f2a2bf'),
      c('sky', 'سماوي', '#89cdf6'),
    ],
  },
  {
    id: 'below_knee_relaxed',
    category: 'bottoms',
    nameAr: 'بنطال تحت الركبة بفضفضة خفيفة',
    fabric: 'cotton',
    descriptionAr: 'نازل تحت الركبة بمسافة قليلة وفضفضة خفيفة مريحة',
    colors: [
      c('black', 'أسود', '#1c2028'),
      c('navy', 'كحلي', '#1d3053'),
      c('gray', 'رمادي', '#717987'),
      c('beige', 'بيج', '#d8c6a6'),
    ],
  },
  {
    id: 'classic_wide_pants',
    category: 'bottoms',
    nameAr: 'بنطال عادي طويل',
    fabric: 'cotton',
    descriptionAr: 'بنطال واسع طويل مع حزام خصر وطيات عند الركبة والكعب',
    colors: [
      c('black', 'أسود', '#1b1e26'),
      c('navy', 'كحلي', '#1d3054'),
      c('gray', 'رمادي', '#6e7684'),
      c('beige', 'بيج', '#d8c4a2'),
      c('brown', 'بني', '#684430'),
    ],
  },
  {
    id: 'luxury_black_jeans',
    category: 'bottoms',
    nameAr: 'بنطال جينز أسود طويل وفخم',
    fabric: 'denim',
    descriptionAr: 'جينز أسود ثقيل بطيات محددة وخشونة عالية',
    colors: [
      c('pure_black', 'أسود صافي', '#14171c', '#252932'),
      c('charcoal_black', 'أسود رمادي', '#2a2e36', '#3d434f'),
    ],
  },
  {
    id: 'cropped_wide_jeans',
    category: 'bottoms',
    nameAr: 'بنطال جينز قصير قليلاً',
    fabric: 'denim',
    descriptionAr: 'فوق الكعب مباشرة بحافة سميكة مثنية',
    colors: [
      c('light_blue', 'أزرق فاتح', '#6a97c8', '#89b1dc'),
      c('dark_blue', 'أزرق غامق', '#2b456d', '#3e5e8e'),
      c('black', 'أسود', '#20242c', '#343a46'),
    ],
  },
  {
    id: 'cargo_wide_pants',
    category: 'bottoms',
    nameAr: 'بنطال كارغو واسع بجيوب جانبية كثيرة',
    fabric: 'cotton',
    descriptionAr: 'واسع بـ 4 جيوب جانبية بارزة وطيات حول الجيوب',
    colors: [
      c('olive', 'أخضر زيتوني', '#556444'),
      c('beige', 'بيج', '#d5c19e'),
      c('black', 'أسود', '#1c1f26'),
      c('gray', 'رمادي', '#6c7482'),
      c('navy', 'كحلي', '#1f3154'),
    ],
  },
  {
    id: 'cargo_short_pants',
    category: 'bottoms',
    nameAr: 'بنطال كارغو قصير واسع',
    fabric: 'cotton',
    descriptionAr: 'كارغو قصير لحد الركبة مع جيوب جانبية بارزة',
    colors: [
      c('olive', 'أخضر زيتوني', '#536243'),
      c('beige', 'بيج', '#d4bf9b'),
      c('black', 'أسود', '#1d2027'),
    ],
  },
  {
    id: 'super_wide_leg_pants',
    category: 'bottoms',
    nameAr: 'بنطال وايد ليق واسع جداً',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'واسع جداً من الفخذ حتى الحافة مع تموجات خفيفة',
    colors: [
      c('white', 'أبيض', '#f2f4f8'),
      c('black', 'أسود', '#1a1d24'),
      c('beige', 'بيج', '#dcc9a9'),
      c('pink', 'وردي', '#f3a4c1'),
      c('sky', 'سماوي', '#89cef7'),
    ],
  },
  {
    id: 'striped_track_pants',
    category: 'bottoms',
    nameAr: 'بنطال رياضي واسع بخط جانبي',
    fabric: 'cotton',
    descriptionAr: 'بنطال رياضي واسع مع شريط جانبي أبيض واضح',
    colors: [
      c('black_w', 'أسود بخط أبيض', '#1c1f26', '#f4f6fa'),
      c('gray_w', 'رمادي بخط أبيض', '#6f7785', '#f4f6fa'),
      c('navy_w', 'كحلي بخط أبيض', '#1d3054', '#f4f6fa'),
      c('pink_w', 'وردي بخط أبيض', '#ef8fb2', '#f4f6fa'),
    ],
  },
  {
    id: 'track_short_pants',
    category: 'bottoms',
    nameAr: 'بنطال رياضي قصير واسع',
    fabric: 'cotton',
    descriptionAr: 'قصير لحد الركبة بخامة خفيفة ومريحة',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('gray', 'رمادي', '#79818f'),
      c('pink', 'وردي', '#f29dbb'),
      c('sky', 'سماوي', '#83c9f5'),
    ],
  },
  {
    id: 'wide_long_jeans',
    category: 'bottoms',
    nameAr: 'بنطال جينز واسع طويل',
    fabric: 'denim',
    descriptionAr: 'جينز واسع بخامة نسيج واضحة وحافة واسعة',
    colors: [
      c('light_blue', 'أزرق فاتح', '#6f9cce'),
      c('dark_blue', 'أزرق غامق', '#2c466f'),
      c('black', 'أسود', '#1f232b'),
    ],
  },
  {
    id: 'ripped_knee_wide_jeans',
    category: 'bottoms',
    nameAr: 'بنطال جينز ممزق من الركبة واسع',
    fabric: 'denim',
    descriptionAr: 'جينز واسع مع فتحات تمزيق واضحة عند الركبة',
    colors: [
      c('light_blue', 'أزرق فاتح', '#6d99cb', '#f2f4f8'),
      c('dark_blue', 'أزرق غامق', '#2d4770', '#dce2ea'),
    ],
  },
  {
    id: 'light_fabric_wide_pants',
    category: 'bottoms',
    nameAr: 'بنطال قماش واسع طويل',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'قماش خفيف جداً بطيات منسدلة من الأعلى للأسفل',
    colors: [
      c('beige', 'بيج', '#e0ccb0'),
      c('black', 'أسود', '#1c2028'),
      c('white', 'أبيض', '#f3f5f8'),
      c('gray', 'رمادي', '#858d9a'),
    ],
  },
  {
    id: 'wide_denim_shorts',
    category: 'bottoms',
    nameAr: 'شورت جينز واسع',
    fabric: 'denim',
    descriptionAr: 'شورت جينز واسع لحد الركبة بحافة سميكة',
    colors: [
      c('light_blue', 'أزرق فاتح', '#709dce'),
      c('dark_blue', 'أزرق غامق', '#2e4974'),
    ],
  },
  {
    id: 'wide_sport_shorts',
    category: 'bottoms',
    nameAr: 'شورت رياضي واسع',
    fabric: 'cotton',
    descriptionAr: 'شورت رياضي قصير واسع بخامة خفيفة',
    colors: [
      c('black', 'أسود', '#1c1f26'),
      c('pink', 'وردي', '#f49cba'),
      c('sky', 'سماوي', '#84cbf7'),
      c('yellow', 'أصفر', '#f6da6c'),
    ],
  },
  {
    id: 'loose_leggings',
    category: 'bottoms',
    nameAr: 'ليقنز واسع فضفاض',
    fabric: 'cotton',
    descriptionAr: 'أكبر من الرجل بـ 20% غير ملتصق مع طيات عند الركبة والكعب',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('gray', 'رمادي', '#6f7785'),
      c('pink', 'وردي', '#ec9ab8'),
      c('purple', 'بنفسجي', '#8f6fd4'),
    ],
  },
  {
    id: 'wide_below_knee_pants',
    category: 'bottoms',
    nameAr: 'بنطال تحت الركبة واسع',
    fabric: 'cotton',
    descriptionAr: 'نازل تحت الركبة واسع بطيات خفيفة',
    colors: [
      c('black', 'أسود', '#1b1f26'),
      c('navy', 'كحلي', '#1f3256'),
      c('beige', 'بيج', '#d8c5a6'),
    ],
  },
  {
    id: 'high_waist_wide_pants',
    category: 'bottoms',
    nameAr: 'بنطال بخصر عالي واسع',
    fabric: 'cotton',
    descriptionAr: 'خصر عالي بارز وواسع من فوق لتحت',
    colors: [
      c('black', 'أسود', '#1b1f27'),
      c('white', 'أبيض', '#f2f4f8'),
      c('beige', 'بيج', '#dbc6a6'),
      c('pink', 'وردي', '#f2a2bf'),
    ],
  },
  {
    id: 'cyber_cargo_zip_pants',
    category: 'bottoms',
    nameAr: 'بنطال كارجو تكتيكي مستقبلي بسحابات',
    fabric: 'cotton',
    descriptionAr: 'بنطال مستقبلي فخم بأربع جيوب 3D منحنية وسحابات معدنية وأحزمة كاحل',
    colors: [
      c('obsidian_cyan', 'أسود سيان', '#141822', '#22d3ee', '#e2e8f0'),
      c('graphite_gold', 'جرافيت ذهبي', '#2b303c', '#f59e0b', '#cbd5e1'),
      c('arctic_slate', 'رمادي ثلجي', '#d8dee9', '#38bdf8', '#1e293b'),
    ],
  },
  {
    id: 'neo_tech_tactical_joggers',
    category: 'bottoms',
    nameAr: 'بنطال نيو-تيك تكتيكي بأحزمة وسحابات مائلة',
    fabric: 'cotton',
    descriptionAr: 'بنطال تكتيكي مزموم الكاحل بسحابات مائلة وأحزمة فخذ وحماية ركبة مفصلية',
    colors: [
      c('stealth_violet', 'أسود بنفسجي', '#151722', '#8b5cf6', '#e2e8f0'),
      c('olive_steel', 'زيتوني معدني', '#3b4838', '#38bdf8', '#f1f5f9'),
      c('titanium_white', 'أبيض تيتانيوم', '#e4e8f0', '#0ea5e9', '#1e293b'),
    ],
  },
  {
    id: 'exo_carbon_street_pants',
    category: 'bottoms',
    nameAr: 'بنطال إكسو كاربون مستقبلي بحماية ركبة',
    fabric: 'leather',
    descriptionAr: 'نسيج ألياف كربون بألواح ركبة مرنة ثلاثية الأبعاد وسحابات كاحل وخطوط نيون',
    colors: [
      c('carbon_crimson', 'كربون قرمزي', '#13151b', '#ef4444', '#f8fafc'),
      c('carbon_emerald', 'كربون زمردي', '#14191e', '#10b981', '#e2e8f0'),
      c('carbon_silver', 'كربون فضي', '#232834', '#94a3b8', '#38bdf8'),
    ],
  },
  {
    id: 'chrome_circuit_wide_pants',
    category: 'bottoms',
    nameAr: 'بنطال سايبر واسع بدوائر فضية',
    fabric: 'cotton',
    descriptionAr: 'بنطال باراشوت واسع برسمات دوائر إلكترونية فضية وجيوب بسحاب وأشرطة متدلية',
    colors: [
      c('midnight_chrome', 'كحلي فضي', '#131a2e', '#38bdf8', '#e2e8f0'),
      c('void_violet', 'أسود نيون', '#12131c', '#c084fc', '#f1f5f9'),
      c('frost_titanium', 'فضي جليدي', '#d5dce8', '#6366f1', '#111827'),
    ],
  },
  {
    id: 'orbital_zip_denim',
    category: 'bottoms',
    nameAr: 'جينز مستقبلي بسحابات ركبة مزدوجة',
    fabric: 'denim',
    descriptionAr: 'جينز مغسول فخم بسحابات ركبة معدنية مزدوجة وحزام وسلسلة خصر فضية',
    colors: [
      c('indigo_amber', 'نيلي غامق', '#253b64', '#f59e0b', '#e2e8f0'),
      c('cyber_black_denim', 'أسود مغسول', '#1b1f29', '#38bdf8', '#f1f5f9'),
      c('ice_indigo', 'أزرق ثلجي', '#5e84b4', '#e2e8f0', '#0ea5e9'),
    ],
  },
  {
    id: 'aether_stripe_track_pants',
    category: 'bottoms',
    nameAr: 'بنطال سباق مستقبلي بشريط مضيء وسحاب كاحل',
    fabric: 'silk',
    descriptionAr: 'بنطال رياضي مستقبلي بشريط شيفرون جانبي وسحابات كاحل معدنية',
    colors: [
      c('obsidian_ice', 'أسود جليدي', '#141720', '#38bdf8', '#f8fafc'),
      c('crimson_black', 'أسود قرمزي', '#181920', '#f43f5e', '#e2e8f0'),
      c('pearl_cobalt', 'لؤلؤي أزرق', '#eef2f8', '#2563eb', '#0f172a'),
    ],
  },
  {
    id: 'stealth_kevlar_utility_pants',
    category: 'bottoms',
    nameAr: 'بنطال كفلر ستيلث بجيوب معيارية',
    fabric: 'cotton',
    descriptionAr: 'قماش كفلر سداسي بجيوب جانبية معيارية وأبازيم تكتيكية وحماية ركبة',
    colors: [
      c('tactical_shadow', 'رمادي ظلي', '#222630', '#eab308', '#cbd5e1'),
      c('night_teal', 'أخضر ليلي', '#1b2c2e', '#14b8a6', '#e2e8f0'),
      c('sand_armor', 'رملي عسكري', '#c9b595', '#ea580c', '#1e293b'),
    ],
  },
  {
    id: 'quantum_pleat_wide_pants',
    category: 'bottoms',
    nameAr: 'بنطال كوانتم واسع بطيات وحزام معدني',
    fabric: 'silk',
    descriptionAr: 'بنطال مستقبلي فاخر بطيات أمامية وحزام مغناطيسي معدني وجيوب سحاب مخفية',
    colors: [
      c('charcoal_prism', 'فحمي لامع', '#1c202a', '#a78bfa', '#e2e8f0'),
      c('ivory_chrome', 'عاجي كروم', '#e8ecf2', '#0ea5e9', '#1e293b'),
      c('midnight_emerald', 'أزرق زمردي', '#142032', '#34d399', '#e2e8f0'),
    ],
  },
  {
    id: 'prism_mecha_shorts',
    category: 'bottoms',
    nameAr: 'شورت ميكا مستقبلي طويل بسحابات وجيوب',
    fabric: 'cotton',
    descriptionAr: 'شورت مستقبلي طويل لتحت الركبة بجيوب كارجو مائلة وسحابات وحزام متدلي',
    colors: [
      c('onyx_amber', 'أونيكس برتقالي', '#161922', '#fb923c', '#f1f5f9'),
      c('cyber_cobalt', 'كوبالت سايبر', '#1f2e4d', '#22d3ee', '#e2e8f0'),
      c('snow_mecha', 'أبيض ميكا', '#e6ebf3', '#7c3aed', '#0f172a'),
    ],
  },
];

// ==================== 3. القبعات وإكسسوارات الرأس (18) ====================
export const HAT_ITEMS: WardrobeItemSpec[] = [
  {
    id: 'cap_classic',
    category: 'hats',
    nameAr: 'كاب',
    fabric: 'cotton',
    descriptionAr: 'كاب واسع فوق الشعر بمسافة 2 سم وحافة أمامية',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('white', 'أبيض', '#f2f4f8'),
      c('pink', 'وردي', '#f398b8'),
      c('sky', 'سماوي', '#75c4f4'),
      c('yellow', 'أصفر', '#f6d85f'),
      c('red', 'أحمر', '#d23b45'),
      c('purple', 'بنفسجي', '#8d66d8'),
    ],
  },
  {
    id: 'full_head_wrap_hat',
    category: 'hats',
    nameAr: 'طاقية تغطي الرأس بالكامل',
    fabric: 'wool',
    descriptionAr: 'تغطي الرأس حتى الرقبة بفتحة أمامية للوجه وطيات ناعمة',
    colors: [
      c('black', 'أسود', '#1c1f26'),
      c('gray', 'رمادي', '#6b7280'),
      c('beige', 'بيج', '#d8c5a5'),
      c('pink', 'وردي', '#efa2be'),
      c('brown', 'بني', '#66432f'),
    ],
  },
  {
    id: 'cap_front',
    category: 'hats',
    nameAr: 'كاب أمامي',
    fabric: 'cotton',
    descriptionAr: 'حافته للأمام فقط بمساحة مريحة فوق الشعر',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('white', 'أبيض', '#f3f5f8'),
      c('red', 'أحمر', '#cf3742'),
      c('blue', 'أزرق', '#2f6ec4'),
    ],
  },
  {
    id: 'cap_back',
    category: 'hats',
    nameAr: 'كاب خلفي',
    fabric: 'cotton',
    descriptionAr: 'كاب مقلوب بحافة متجهة للخلف',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('white', 'أبيض', '#f3f5f8'),
      c('gray', 'رمادي', '#767f8d'),
    ],
  },
  {
    id: 'cap_right',
    category: 'hats',
    nameAr: 'كاب باليمين',
    fabric: 'cotton',
    descriptionAr: 'حافته مائلة لجهة اليمين',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('pink', 'وردي', '#f29bbb'),
      c('sky', 'سماوي', '#7ec6f3'),
    ],
  },
  {
    id: 'cap_left',
    category: 'hats',
    nameAr: 'كاب باليسار',
    fabric: 'cotton',
    descriptionAr: 'حافته مائلة لجهة اليسار',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('pink', 'وردي', '#f29bbb'),
      c('sky', 'سماوي', '#7ec6f3'),
    ],
  },
  {
    id: 'bucket_hat',
    category: 'hats',
    nameAr: 'باكت هات واسع',
    fabric: 'cotton',
    descriptionAr: 'قبعة صياد عصرية واسعة بحافة مائلة للأسفل',
    colors: [
      c('beige', 'بيج', '#d9c6a6'),
      c('black', 'أسود', '#1d2027'),
      c('pink', 'وردي', '#f2a1be'),
      c('green', 'أخضر', '#4c7d59'),
    ],
  },
  {
    id: 'short_beanie',
    category: 'hats',
    nameAr: 'بيني / طاقية صوف قصيرة',
    fabric: 'wool',
    descriptionAr: 'طاقية صوف محبوكة بطيات صغيرة دافئة',
    colors: [
      c('black', 'أسود', '#1e2128'),
      c('gray', 'رمادي', '#737b89'),
      c('pink', 'وردي', '#f29dbb'),
      c('purple', 'بنفسجي', '#8d66d4'),
      c('yellow', 'أصفر', '#f4d662'),
    ],
  },
  {
    id: 'long_slouch_beanie',
    category: 'hats',
    nameAr: 'بيني طويل نازل ورا',
    fabric: 'wool',
    hasCloth: true,
    descriptionAr: 'بيني طويل متدلي خلف الرقبة يتحرك بنعومة',
    colors: [
      c('black', 'أسود', '#1c1f26'),
      c('gray', 'رمادي', '#6f7886'),
      c('pink', 'وردي', '#efa0bc'),
    ],
  },
  {
    id: 'wide_angler_hat',
    category: 'hats',
    nameAr: 'قبعة صياد واسعة',
    fabric: 'cotton',
    descriptionAr: 'قبعة بحواف عريضة جداً واقية من الشمس',
    colors: [
      c('beige', 'بيج', '#d6c19e'),
      c('brown', 'بني', '#6a4632'),
      c('green', 'أخضر', '#4a6b48'),
    ],
  },
  {
    id: 'sport_bow_cap',
    category: 'hats',
    nameAr: 'قبعة رياضية بفيونكة',
    fabric: 'cotton',
    descriptionAr: 'كاب رياضي تعلوه فيونكة قماشية واضحة',
    colors: [
      c('pink_w', 'وردي بفيونكة بيضاء', '#f398b8', '#f8fafc'),
      c('black_p', 'أسود بفيونكة وردية', '#1d2027', '#f398b8'),
      c('sky_w', 'سماوي بفيونكة بيضاء', '#7fc8f6', '#f8fafc'),
    ],
  },
  {
    id: 'wide_hairband',
    category: 'hats',
    nameAr: 'طوق شعر واسع',
    fabric: 'silk',
    descriptionAr: 'طوق عريض ناعم يحيط بالشعر',
    colors: [
      c('pink', 'وردي', '#f398b8'),
      c('black', 'أسود', '#1d2027'),
      c('gold', 'ذهبي', '#e4b94c'),
      c('silver', 'فضي', '#d2d7e0'),
      c('red', 'أحمر', '#d13a44'),
    ],
  },
  {
    id: 'wide_brim_sun_hat',
    category: 'hats',
    nameAr: 'قبعة بحواف واسعة',
    fabric: 'cotton',
    descriptionAr: 'قبعة أنيقة بحافة دائرية واسعة من جميع الجهات',
    colors: [
      c('beige', 'بيج', '#decab0'),
      c('white', 'أبيض', '#f4f6fa'),
      c('black', 'أسود', '#1d2027'),
      c('pink', 'وردي', '#f3a4c1'),
    ],
  },
  {
    id: 'headband_hat',
    category: 'hats',
    nameAr: 'قبعة بعصابة رأس',
    fabric: 'wool',
    descriptionAr: 'قبعة دائرية يحيط بها شريط عصابة بلون متباين',
    colors: [
      c('black_p', 'أسود بعصابة وردية', '#1d2027', '#f293b5'),
      c('white_b', 'أبيض بعصابة سوداء', '#f3f5f8', '#1d2027'),
    ],
  },
  {
    id: 'mesh_trucker_cap',
    category: 'hats',
    nameAr: 'كاب بشبك خلفي',
    fabric: 'cotton',
    descriptionAr: 'مقدمة قماشية سميكة وخلفية شبكية مهوّاة',
    colors: [
      c('black', 'أسود', '#1d2027', '#4b5563'),
      c('white', 'أبيض', '#f3f5f8', '#9ca3af'),
      c('red', 'أحمر', '#cc353f', '#272b33'),
    ],
  },
  {
    id: 'festive_cone_hat',
    category: 'hats',
    nameAr: 'قبعة ميلادية واسعة',
    fabric: 'wool',
    descriptionAr: 'قبعة طويلة مائلة لجنب مع حافة فرو ناعمة',
    colors: [
      c('red', 'أحمر', '#c82f39', '#f7f8fa'),
      c('green', 'أخضر', '#2d7a4f', '#f7f8fa'),
    ],
  },
  {
    id: 'cat_ears_band',
    category: 'hats',
    nameAr: 'إكسسوار أذن قطة فوق الرأس',
    fabric: 'cotton',
    descriptionAr: 'طوق تعلوه أذنا قطة مدببتان بباطن وردي',
    colors: [
      c('black', 'أسود', '#1c1f26', '#f29ab8'),
      c('pink', 'وردي', '#f398b8', '#fde4ed'),
      c('white', 'أبيض', '#f4f6fa', '#f3a4c1'),
    ],
  },
  {
    id: 'bunny_ears_band',
    category: 'hats',
    nameAr: 'إكسسوار أذن أرنب فوق الرأس',
    fabric: 'cotton',
    descriptionAr: 'أذنا أرنب طويلتان مرنتان فوق الرأس',
    colors: [
      c('white', 'أبيض', '#f4f6fa', '#f4adc5'),
      c('pink', 'وردي', '#f49ebc', '#fde4ed'),
      c('black', 'أسود', '#1c1f26', '#e68ead'),
    ],
  },
];

// ==================== 4. الإكسسوارات (30) ====================
export const ACCESSORY_ITEMS: WardrobeItemSpec[] = [
  {
    id: 'moto_goggles',
    category: 'accessories',
    nameAr: 'نظارات الدراجات النارية',
    fabric: 'metal',
    descriptionAr: 'كبيرة بإطار سميك وعدسات داكنة عالية الانعكاس',
    colors: [
      c('black', 'أسود بعدسات سوداء', '#181b21', '#0f1217'),
      c('silver_blue', 'فضي بعدسات زرقاء', '#d4d9e2', '#266cd4'),
      c('gold_brown', 'ذهبي بعدسات بنية', '#dfb649', '#6e4726'),
    ],
  },
  {
    id: 'multi_joint_scarf',
    category: 'accessories',
    nameAr: 'وشاح طويل كثير المفاصل',
    fabric: 'wool',
    hasCloth: true,
    descriptionAr: 'ملفوف حول الرقبة وينسدل بتحريك Cloth كامل مع هبات الرياح',
    colors: [
      c('red', 'أحمر', '#c8343e'),
      c('black', 'أسود', '#1c2028'),
      c('pink', 'وردي', '#f29ab9'),
      c('beige', 'بيج', '#dcc8a8'),
      c('navy', 'كحلي', '#1d3054'),
      c('red_white', 'مخطط أحمر وأبيض', '#c8343e', '#f5f6fa', undefined, 'striped'),
    ],
  },
  {
    id: 'gold_buckle_belt',
    category: 'accessories',
    nameAr: 'حزام خصر بقطعة ذهبية',
    fabric: 'leather',
    descriptionAr: 'حزام واسع فوق البنطال مع إبزيم معدني كبير أمامي',
    colors: [
      c('black_g', 'أسود بقطعة ذهبية', '#1b1e25', '#e4b846'),
      c('brown_g', 'بني بقطعة ذهبية', '#67402a', '#e4b846'),
      c('white_s', 'أبيض بقطعة فضية', '#f2f4f8', '#d2d7e0'),
    ],
  },
  {
    id: 'metal_bracelets',
    category: 'accessories',
    nameAr: 'أسورة ذهبية وأسورة فضية',
    fabric: 'metal',
    descriptionAr: 'سواران واسعان لامعان حول المعصمين',
    colors: [
      c('gold', 'ذهبي صافي', '#e6b843'),
      c('silver', 'فضي صافي', '#d7dce6'),
    ],
  },
  {
    id: 'multi_rings',
    category: 'accessories',
    nameAr: 'خواتم بكل الأصابع',
    fabric: 'metal',
    descriptionAr: 'خواتم صغيرة ملونة موزعة على الأصابع',
    colors: [
      c('gold', 'ذهبي', '#e6b945'),
      c('silver', 'فضي', '#d7dce6'),
      c('red', 'أحمر', '#d83f4a'),
      c('blue', 'أزرق', '#3b82f6'),
      c('green', 'أخضر', '#22c55e'),
      c('pink', 'وردي', '#f472b6'),
      c('purple', 'بنفسجي', '#a855f7'),
      c('black', 'أسود', '#1f2430'),
    ],
  },
  {
    id: 'flowing_hair_ribbon',
    category: 'accessories',
    nameAr: 'رباط شعر منسدل',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'رباط صغير حول الشعر ينسدل منه شريط متحرك',
    colors: [
      c('pink', 'وردي', '#f398b8'),
      c('red', 'أحمر', '#d23a44'),
      c('black', 'أسود', '#1d2027'),
      c('white', 'أبيض', '#f4f6fa'),
      c('sky', 'سماوي', '#7fc8f6'),
    ],
  },
  {
    id: 'long_flowing_cloak',
    category: 'accessories',
    nameAr: 'رداء طويل واسع بطيات',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'رداء طويل لحد الكعب بطيات واسعة ومحاكاة Cloth',
    colors: [
      c('black', 'أسود', '#191d25'),
      c('white', 'أبيض', '#f1f4f9'),
      c('purple', 'بنفسجي', '#5b398f'),
      c('navy', 'كحلي', '#1b2c4f'),
      c('burgundy', 'عنابي', '#681d2f'),
    ],
  },
  {
    id: 'big_gold_necklace',
    category: 'accessories',
    nameAr: 'قلادة ذهبية كبيرة',
    fabric: 'metal',
    descriptionAr: 'سلسلة ذهبية كبيرة تتدلى على الصدر',
    colors: [c('gold', 'ذهبي', '#e7ba45')],
  },
  {
    id: 'silver_gem_necklace',
    category: 'accessories',
    nameAr: 'قلادة فضية بحجر ملون',
    fabric: 'metal',
    descriptionAr: 'قلادة فضية أنيقة يتوسطها حجر كريم لامع',
    colors: [
      c('silver_blue', 'فضي بحجر أزرق', '#d6dce6', '#2589f5'),
      c('silver_pink', 'فضي بحجر وردي', '#d6dce6', '#f26ca7'),
      c('silver_green', 'فضي بحجر أخضر', '#d6dce6', '#25c685'),
    ],
  },
  {
    id: 'neck_choker',
    category: 'accessories',
    nameAr: 'تشوكر حول الرقبة',
    fabric: 'leather',
    descriptionAr: 'طوق ناعم مريح حول الرقبة بمسافة 1 سم',
    colors: [
      c('black', 'أسود', '#1b1e25', '#d5dae3'),
      c('red', 'أحمر', '#c8343e', '#e5b94c'),
      c('pink', 'وردي', '#f295b5', '#f2f4f8'),
      c('purple', 'بنفسجي', '#7f5bc4', '#d8dee8'),
    ],
  },
  {
    id: 'big_gold_earrings',
    category: 'accessories',
    nameAr: 'أقراط ذهبية كبيرة',
    fabric: 'metal',
    hasCloth: true,
    descriptionAr: 'حلقات ذهبية كبيرة متدلية وتتحرك مع الحركة',
    colors: [c('gold', 'ذهبي', '#e8ba45')],
  },
  {
    id: 'silver_dangle_earrings',
    category: 'accessories',
    nameAr: 'أقراط فضية متدلية',
    fabric: 'metal',
    hasCloth: true,
    descriptionAr: 'أقراط فضية طويلة متدلية من الأذنين',
    colors: [c('silver', 'فضي', '#d9dee7')],
  },
  {
    id: 'small_color_earrings',
    category: 'accessories',
    nameAr: 'أقراط ملونة صغيرة',
    fabric: 'metal',
    descriptionAr: 'أقراط دائرية صغيرة وألوان زاهية',
    colors: [
      c('pink', 'وردي', '#f472b6'),
      c('blue', 'أزرق', '#3b82f6'),
      c('yellow', 'أصفر', '#facc15'),
      c('green', 'أخضر', '#22c55e'),
    ],
  },
  {
    id: 'small_shoulder_bag',
    category: 'accessories',
    nameAr: 'حقيبة كتف صغيرة',
    fabric: 'leather',
    descriptionAr: 'حقيبة كتف جانبية بحزام طويل عابر',
    colors: [
      c('black', 'أسود', '#1c1f26'),
      c('brown', 'بني', '#6b422b'),
      c('pink', 'وردي', '#f29ab9'),
      c('beige', 'بيج', '#dac4a0'),
    ],
  },
  {
    id: 'large_backpack',
    category: 'accessories',
    nameAr: 'حقيبة ظهر كبيرة',
    fabric: 'cotton',
    descriptionAr: 'حقيبة ظهر واسعة بحزامين على الكتفين',
    colors: [
      c('black', 'أسود', '#1c1f26', '#333946'),
      c('gray', 'رمادي', '#6b7280', '#4b5563'),
      c('navy', 'كحلي', '#1e3156', '#13203b'),
      c('pink', 'وردي', '#f095b6', '#d47498'),
    ],
  },
  {
    id: 'waist_pouch_bag',
    category: 'accessories',
    nameAr: 'حقيبة خصر صغيرة',
    fabric: 'leather',
    descriptionAr: 'حقيبة خصر عملية مربوطة بحزام حول الوسط',
    colors: [
      c('black', 'أسود', '#1d2027'),
      c('white', 'أبيض', '#f2f4f8'),
      c('pink', 'وردي', '#f398b8'),
    ],
  },
  {
    id: 'large_handbag',
    category: 'accessories',
    nameAr: 'شنطة يد كبيرة',
    fabric: 'leather',
    descriptionAr: 'حقيبة يد واسعة محمولة بمقبض علوي',
    colors: [
      c('brown', 'بني', '#6e432b'),
      c('black', 'أسود', '#1c1f26'),
      c('beige', 'بيج', '#dbc5a2'),
      c('red', 'أحمر', '#b9313b'),
    ],
  },
  {
    id: 'short_wide_gloves',
    category: 'accessories',
    nameAr: 'قفازات قصيرة واسعة',
    fabric: 'cotton',
    descriptionAr: 'قفازات واسعة مريحة حول اليدين',
    colors: [
      c('black', 'أسود', '#1c1f26'),
      c('white', 'أبيض', '#f2f4f8'),
      c('pink', 'وردي', '#f3a1bf'),
      c('brown', 'بني', '#684430'),
    ],
  },
  {
    id: 'long_wide_gloves',
    category: 'accessories',
    nameAr: 'قفازات طويلة واسعة',
    fabric: 'silk',
    descriptionAr: 'قفازات طويلة تصل لحد الكوع وواسعة',
    colors: [
      c('black', 'أسود', '#1c1f26'),
      c('white', 'أبيض', '#f2f4f8'),
      c('red', 'أحمر', '#c8343e'),
    ],
  },
  {
    id: 'fabric_wristband',
    category: 'accessories',
    nameAr: 'ربطة معصم قماشية',
    fabric: 'cotton',
    descriptionAr: 'ربطة ناعمة واسعة حول المعصم',
    colors: [
      c('red', 'أحمر', '#c8343e'),
      c('black', 'أسود', '#1c1f26'),
      c('pink', 'وردي', '#f298b8'),
      c('blue', 'أزرق', '#2f6ec4'),
    ],
  },
  {
    id: 'gold_waist_chain',
    category: 'accessories',
    nameAr: 'سلسلة خصر ذهبية',
    fabric: 'metal',
    descriptionAr: 'سلسلة ذهبية متدلية بأناقة حول الخصر',
    colors: [c('gold', 'ذهبي', '#e6b843')],
  },
  {
    id: 'chest_medal',
    category: 'accessories',
    nameAr: 'ميدالية على الصدر',
    fabric: 'metal',
    descriptionAr: 'ميدالية بارزة معلقة بشريط على الصدر',
    colors: [
      c('gold', 'ذهبي', '#e6b843', '#c8343e'),
      c('silver', 'فضي', '#d6dce6', '#2c5ba8'),
    ],
  },
  {
    id: 'round_sunglasses',
    category: 'accessories',
    nameAr: 'نظارات شمسية دائرية',
    fabric: 'plastic',
    descriptionAr: 'عدسات دائرية كبيرة وإطار أنيق',
    colors: [
      c('black', 'أسود', '#181b21'),
      c('brown', 'بني', '#6b442a'),
      c('pink', 'وردي', '#eb7ba4'),
    ],
  },
  {
    id: 'square_sunglasses',
    category: 'accessories',
    nameAr: 'نظارات شمسية مربعة',
    fabric: 'plastic',
    descriptionAr: 'إطار مربع عصري كبير بعدسات داكنة',
    colors: [
      c('black', 'أسود', '#181b21'),
      c('white', 'أبيض', '#f2f4f8'),
    ],
  },
  {
    id: 'clear_frame_glasses',
    category: 'accessories',
    nameAr: 'نظارات طبية بإطار كبير',
    fabric: 'plastic',
    descriptionAr: 'إطار كبير شفاف بعدسات نقية',
    colors: [
      c('clear_black', 'أسود شفاف', '#2e3440'),
      c('clear_pink', 'وردي شفاف', '#f2a1be'),
      c('clear_blue', 'أزرق شفاف', '#7cb8f0'),
    ],
  },
  {
    id: 'over_ear_headphones',
    category: 'accessories',
    nameAr: 'سماعات رأس كبيرة',
    fabric: 'plastic',
    descriptionAr: 'سماعات عريضة حول الأذنين بقوس علوي مبطّن',
    colors: [
      c('black', 'أسود', '#1d2027', '#08eaa0'),
      c('pink', 'وردي', '#f398b8', '#f8fafc'),
      c('white', 'أبيض', '#f2f4f8', '#cbd5e1'),
      c('purple', 'بنفسجي', '#8f68d6', '#e9d5ff'),
    ],
  },
  {
    id: 'single_earbud',
    category: 'accessories',
    nameAr: 'سماعة أذن واحدة',
    fabric: 'plastic',
    descriptionAr: 'سماعة صغيرة في أذن واحدة مع سلك ناعم',
    colors: [
      c('white', 'أبيض', '#f3f5f8'),
      c('black', 'أسود', '#1d2027'),
    ],
  },
  {
    id: 'arm_tattoo',
    category: 'accessories',
    nameAr: 'وشم مؤقت على الذراع',
    fabric: 'plastic',
    descriptionAr: 'رسمة فنية واضحة على الذراع',
    colors: [
      c('black', 'أسود', '#14171d'),
      c('red', 'أحمر', '#c8343e'),
      c('blue', 'أزرق', '#2f6ec4'),
      c('colorful', 'ملون', '#f43f5e', '#38bdf8', '#facc15'),
    ],
  },
  {
    id: 'neck_tattoo',
    category: 'accessories',
    nameAr: 'وشم مؤقت على الرقبة',
    fabric: 'plastic',
    descriptionAr: 'رمز صغير أنيق على جانب الرقبة',
    colors: [
      c('black', 'أسود', '#14171d'),
      c('red', 'أحمر', '#c8343e'),
    ],
  },
  {
    id: 'face_sticker',
    category: 'accessories',
    nameAr: 'لاصق وجه ملون',
    fabric: 'plastic',
    descriptionAr: 'لاصقات نجمية وقلوب ملونة على الخد',
    colors: [
      c('pink', 'وردي', '#f472b6'),
      c('yellow', 'أصفر', '#facc15'),
      c('blue', 'أزرق', '#38bdf8'),
      c('green', 'أخضر', '#22c55e'),
    ],
  },
];

// ==================== 5. الأحذية الحديثة (18) ====================
export const SHOE_ITEMS: WardrobeItemSpec[] = [
  {
    id: 'tall_lace_and_plain_boots',
    category: 'shoes',
    nameAr: 'حذاء طويل بأربطة (ومتناسق)',
    fabric: 'leather',
    descriptionAr: 'طويل لحد الركبة بنعل أبيض سميك حديث وأربطة متقاطعة واضحة',
    colors: [
      c('black_w', 'أسود بأربطة بيضاء', '#1b1f27', '#f5f7fa', '#f8fafc'),
      c('white_b', 'أبيض بأربطة سوداء', '#f3f5f8', '#f8fafc', '#1a1e26'),
      c('brown', 'بني', '#6a422c', '#ede8df', '#3d2518'),
    ],
  },
  {
    id: 'short_modern_shoe',
    category: 'shoes',
    nameAr: 'حذاء قصير',
    fabric: 'leather',
    descriptionAr: 'قصير لحد الكعب بنعل أبيض سميك وعصري',
    colors: [
      c('white', 'أبيض', '#f4f6fa', '#ffffff'),
      c('black', 'أسود', '#1c2028', '#f4f6fa'),
      c('pink', 'وردي', '#f49ebc', '#ffffff'),
      c('sky', 'سماوي', '#84cbf7', '#ffffff'),
    ],
  },
  {
    id: 'knee_laced_boots',
    category: 'shoes',
    nameAr: 'جزمة طويلة ذات أربطة',
    fabric: 'leather',
    descriptionAr: 'طويلة لحد الركبة بجلد لامع خفيف وأربطة كاملة من الأسفل للأعلى',
    colors: [
      c('black', 'أسود', '#191d24', '#2c313c', '#e5e7eb'),
      c('brown', 'بني', '#673e28', '#422618', '#e7d9c6'),
      c('burgundy', 'عنابي', '#631d2e', '#3e111d', '#e5cfd5'),
    ],
  },
  {
    id: 'tall_slip_on_smooth',
    category: 'shoes',
    nameAr: 'حذاء طويل بدون أربطة',
    fabric: 'leather',
    descriptionAr: 'أملس وحديث لحد الركبة بنعل أبيض سميك بارز',
    colors: [
      c('black', 'أسود', '#1b1e26', '#f4f6fa'),
      c('white', 'أبيض', '#f2f4f8', '#ffffff'),
      c('gray', 'رمادي', '#767f8e', '#f4f6fa'),
    ],
  },
  {
    id: 'chunky_oversized_sneakers',
    category: 'shoes',
    nameAr: 'سنيكرز أوفر سايز Chunky أبيض',
    fabric: 'leather',
    descriptionAr: 'كبير وعريض بنعل سميك جداً أبيض وأربطة واضحة',
    colors: [
      c('white', 'أبيض', '#f5f7fa', '#ffffff', '#dce2ec'),
      c('white_pink', 'أبيض وردي', '#f5f7fa', '#ffffff', '#f398b8'),
      c('white_sky', 'أبيض سماوي', '#f5f7fa', '#ffffff', '#7bc4f2'),
    ],
  },
  {
    id: 'wide_colored_sneakers',
    category: 'shoes',
    nameAr: 'سنيكرز ملون واسع',
    fabric: 'cotton',
    descriptionAr: 'واسع وعصري بنعل سميك ملون واضح',
    colors: [
      c('pink', 'وردي', '#f394b5', '#ffd7e5'),
      c('yellow', 'أصفر', '#f5d44c', '#fff3b8'),
      c('green', 'أخضر', '#42b87a', '#c9f3dc'),
      c('purple', 'بنفسجي', '#956fe0', '#e3d7fb'),
      c('red', 'أحمر', '#d83e48', '#f9cdd0'),
    ],
  },
  {
    id: 'tall_sport_boots',
    category: 'shoes',
    nameAr: 'حذاء رياضي طويل',
    fabric: 'cotton',
    descriptionAr: 'رياضي لحد الركبة بأربطة واضحة ونعل مرن',
    colors: [
      c('black', 'أسود', '#1b1f27', '#f3f5f8', '#e5e7eb'),
      c('white', 'أبيض', '#f3f5f8', '#e2e8f0', '#1d2027'),
      c('red', 'أحمر', '#d23b45', '#f5f7fa', '#ffffff'),
    ],
  },
  {
    id: 'short_sport_sneakers',
    category: 'shoes',
    nameAr: 'حذاء رياضي قصير',
    fabric: 'cotton',
    descriptionAr: 'قصير لحد الكعب بنعل سميك ومريح',
    colors: [
      c('white', 'أبيض', '#f4f6fa', '#e5e9f0'),
      c('black', 'أسود', '#1d2027', '#f4f6fa'),
      c('pink', 'وردي', '#f398b8', '#f8fafc'),
    ],
  },
  {
    id: 'high_platform_shoes',
    category: 'shoes',
    nameAr: 'حذاء منصة Platform عالي',
    fabric: 'leather',
    descriptionAr: 'نعل مرتفع جداً عريض بمظهر حديث وجريء',
    colors: [
      c('black', 'أسود', '#1a1d24', '#111318'),
      c('white', 'أبيض', '#f3f5f8', '#e2e7ef'),
      c('pink', 'وردي', '#f398b8', '#f8d2e1'),
    ],
  },
  {
    id: 'wide_low_heel',
    category: 'shoes',
    nameAr: 'حذاء كعب قصير واسع',
    fabric: 'leather',
    descriptionAr: 'كعب عريض قصير غير حاد بمقدمة مريحة',
    colors: [
      c('black', 'أسود', '#1b1e25', '#111318'),
      c('red', 'أحمر', '#c8343e', '#8e1e26'),
      c('beige', 'بيج', '#dbc5a2', '#b89f79'),
    ],
  },
  {
    id: 'wide_strap_sandals',
    category: 'shoes',
    nameAr: 'صندل واسع برباط',
    fabric: 'leather',
    descriptionAr: 'نعل مريح مع أشرطة واسعة واضحة',
    colors: [
      c('brown', 'بني', '#71482f', '#3d2518'),
      c('black', 'أسود', '#1c1f26', '#101216'),
      c('white', 'أبيض', '#f3f5f8', '#d7dde6'),
    ],
  },
  {
    id: 'wide_house_slippers',
    category: 'shoes',
    nameAr: 'شبشب منزلي واسع',
    fabric: 'fleece',
    descriptionAr: 'واسع ومريح وناعم بنعل سميك مبطّن',
    colors: [
      c('pink', 'وردي', '#f4a2be', '#fde4ed'),
      c('blue', 'أزرق', '#7dc3f4', '#dff1fe'),
      c('yellow', 'أصفر', '#f7dc70', '#fef6cf'),
    ],
  },
  {
    id: 'short_chelsea_boot',
    category: 'shoes',
    nameAr: 'جزمة قصيرة بدون رباط',
    fabric: 'leather',
    descriptionAr: 'أنكل بوت حديث بدون أربطة مع نعل واضح',
    colors: [
      c('black', 'أسود', '#1a1d24', '#101216'),
      c('brown', 'بني', '#66402a', '#3b2416'),
    ],
  },
  {
    id: 'tall_smooth_boot',
    category: 'shoes',
    nameAr: 'جزمة طويلة بدون رباط',
    fabric: 'leather',
    descriptionAr: 'جزمة طويلة ملساء بدون أربطة حتى الركبة',
    colors: [
      c('black', 'أسود', '#1a1d24', '#101216'),
      c('brown', 'بني', '#68412b', '#3a2316'),
    ],
  },
  {
    id: 'wide_chunky_loafers',
    category: 'shoes',
    nameAr: 'حذاء لوفر واسع',
    fabric: 'leather',
    descriptionAr: 'لوفر حديث بدون أربطة بنعل سميك عريض',
    colors: [
      c('brown', 'بني', '#6d432c', '#2a1810'),
      c('black', 'أسود', '#1b1f27', '#0f1216'),
      c('beige', 'بيج', '#d8c29e', '#8e7757'),
    ],
  },
  {
    id: 'ballet_ribbon_shoes',
    category: 'shoes',
    nameAr: 'حذاء باليه واسع برباط',
    fabric: 'silk',
    descriptionAr: 'حذاء باليه حديث بشريط ملفوف حول الكاحل',
    colors: [
      c('pink', 'وردي', '#f4a2be', '#e57aa1'),
      c('black', 'أسود', '#1d2027', '#111318'),
      c('red', 'أحمر', '#cc353f', '#9c2029'),
    ],
  },
  {
    id: 'high_top_sneakers',
    category: 'shoes',
    nameAr: 'حذاء برقبة عالية',
    fabric: 'leather',
    descriptionAr: 'هاي توب عصري برقبة عالية فوق الكاحل ونعل سميك',
    colors: [
      c('black', 'أسود', '#1b1f27', '#f4f6fa'),
      c('white', 'أبيض', '#f4f6fa', '#e5e9f0'),
      c('pink', 'وردي', '#f398b8', '#f8fafc'),
    ],
  },
  {
    id: 'colored_chunky_sole_shoes',
    category: 'shoes',
    nameAr: 'حذاء بنعل سميك ملون',
    fabric: 'leather',
    descriptionAr: 'نعل بارز جداً بلون جريء متباين',
    colors: [
      c('white_pink', 'أبيض بنعل وردي', '#f4f6fa', '#f37ba7'),
      c('black_yellow', 'أسود بنعل أصفر', '#1c2028', '#f6d43c'),
    ],
  },
];

// ==================== 6. التسريحات (36) ====================
const HAIR_COMMON_7 = [
  c('black', 'أسود', '#1a1d24', '#384152'),
  c('brown', 'بني', '#5b3a29', '#8a5d44'),
  c('blonde', 'أشقر', '#e4c275', '#f7e5b4'),
  c('pink', 'وردي', '#f08db4', '#fbcfe0'),
  c('purple', 'بنفسجي', '#7f59c4', '#bba2ea'),
  c('red', 'أحمر', '#b8323c', '#e66c75'),
  c('blue', 'أزرق', '#2f6ec4', '#7ab5f5'),
];

export const HAIRSTYLE_ITEMS: WardrobeItemSpec[] = [
  {
    id: 'long_center_part',
    category: 'hairstyles',
    nameAr: 'شعر طويل منسدل مع فرق من النص',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'نازل على الكتفين بأطراف مموجة وحركة Cloth',
    colors: HAIR_COMMON_7,
  },
  {
    id: 'long_wavy_shoulders',
    category: 'hairstyles',
    nameAr: 'شعر طويل مموج على الكتفين',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'خصلات طويلة متموجة بالـ Sine تنسدل فوق الكتفين',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('light_pink', 'وردي فاتح', '#f8b5cd', '#fde0eb'),
      c('sky', 'سماوي', '#7cc7f4', '#c5e8fd'),
    ],
  },
  {
    id: 'high_ponytail',
    category: 'hairstyles',
    nameAr: 'ذيل حصان عالي مربوط برباط',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'مربوط أعلى الرأس ونازل للخلف بحركة Verlet',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('red', 'أحمر', '#b8323c', '#e66c75'),
      c('blue', 'أزرق', '#2f6ec4', '#7ab5f5'),
    ],
  },
  {
    id: 'low_ponytail',
    category: 'hairstyles',
    nameAr: 'ذيل حصان منخفض',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'مربوط خلف الرقبة ومنسدل على الظهر',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'side_single_braid',
    category: 'hairstyles',
    nameAr: 'ضفيرة جانبية واحدة على الكتف',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ضفيرة كاملة تنسدل على الكتف الأيمن برباط أنيق',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'twin_short_chest_braids',
    category: 'hairstyles',
    nameAr: 'ضفيرتين قصيرتين على الصدر',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ضفيرتان قصيرتان متناظرتان على جانبي الصدر',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('sky', 'سماوي', '#7cc7f4', '#c5e8fd'),
    ],
  },
  {
    id: 'twin_long_waist_braids',
    category: 'hairstyles',
    nameAr: 'ضفيرتين طويلتين لحد الخصر',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ضفيرتان طويلتان تتحركان مع المشي والجري',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
      c('purple', 'بنفسجي', '#7f59c4', '#bba2ea'),
    ],
  },
  {
    id: 'short_wavy_neck',
    category: 'hairstyles',
    nameAr: 'شعر قصير مموج لحد الرقبة',
    fabric: 'silk',
    descriptionAr: 'مموج بخفة وأطرافه داخلة حول الرقبة',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('blue', 'أزرق', '#2f6ec4', '#7ab5f5'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'short_straight_neck',
    category: 'hairstyles',
    nameAr: 'شعر قصير مستقيم لحد الرقبة',
    fabric: 'silk',
    descriptionAr: 'قصة قصيرة مستقيمة ونظيفة حتى الرقبة',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('red', 'أحمر', '#b8323c', '#e66c75'),
    ],
  },
  {
    id: 'low_bun_strands',
    category: 'hairstyles',
    nameAr: 'كعكة شعر منخفضة ورا الرقبة',
    fabric: 'silk',
    descriptionAr: 'كعكة خلفية منخفضة مع خصلتين ناعمتين على الوجه',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
    ],
  },
  {
    id: 'high_top_bun',
    category: 'hairstyles',
    nameAr: 'كعكة شعر عالية فوق الرأس',
    fabric: 'silk',
    descriptionAr: 'كعكة كبيرة عالية مربوطة بشريط أنيق',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
      c('blue', 'أزرق', '#2f6ec4', '#7ab5f5'),
    ],
  },
  {
    id: 'under_cap_hair',
    category: 'hairstyles',
    nameAr: 'شعر تحت الكاب نازل على الجوانب',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'خصلات تنسدل من تحت القبعات على الجوانب والخلف',
    colors: HAIR_COMMON_7,
  },
  {
    id: 'scarf_wrapped_hair',
    category: 'hairstyles',
    nameAr: 'شعر مربوط بوشاح ونازل من الخلف',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'مغطى جزئياً بوشاح أحمر وأبيض وباقي الشعر منسدل',
    colors: [
      c('black', 'أسود', '#1a1d24', '#c8343e', '#f5f6fa'),
      c('brown', 'بني', '#5c3b29', '#c8343e', '#f5f6fa'),
      c('pink', 'وردي', '#f08db4', '#c8343e', '#f5f6fa'),
    ],
  },
  {
    id: 'tied_with_face_strands',
    category: 'hairstyles',
    nameAr: 'مربوط مع خصلتين على الجوانب',
    fabric: 'silk',
    descriptionAr: 'مربوط خلف الرأس وخصلتين طويلتين تؤطران الوجه',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
    ],
  },
  {
    id: 'curly_afro_fluffy',
    category: 'hairstyles',
    nameAr: 'شعر مجعد كامل ومنفوش',
    fabric: 'silk',
    descriptionAr: 'منفوش وكثيف بتجعيدات واضحة حول الرأس',
    colors: [
      c('black', 'أسود', '#1a1d24', '#333b4a'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'long_short_bangs',
    category: 'hairstyles',
    nameAr: 'شعر طويل بغرة أمامية قصيرة',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'طويل منسدل مع غرة أمامية قصيرة واضحة',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'high_twintails',
    category: 'hairstyles',
    nameAr: 'توين تيل / ذيلين عاليين',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ذيلان جانبيان طويلان عاليان بحركة Verlet',
    colors: [
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
      c('sky', 'سماوي', '#75c4f4', '#c5e8fd'),
      c('purple', 'بنفسجي', '#8d66d8', '#c8b3f0'),
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
    ],
  },
  {
    id: 'low_twintails',
    category: 'hairstyles',
    nameAr: 'توين تيل منخفضين',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ذيلان قصيران منخفضان على جانبي الرأس',
    colors: [
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
    ],
  },
  {
    id: 'side_ponytail',
    category: 'hairstyles',
    nameAr: 'ذيل حصان جانبي',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ذيل واحد مربوط على جانب الرأس',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
    ],
  },
  {
    id: 'single_french_braid',
    category: 'hairstyles',
    nameAr: 'ضفيرة فرنسية واحدة',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ضفيرة خلفية ممتدة من أعلى الرأس للأسفل',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
    ],
  },
  {
    id: 'twin_french_braids',
    category: 'hairstyles',
    nameAr: 'ضفيرتين فرنسيتين',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'ضفيرتان فرنسيتان متناظرتان على الجانبين',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'straight_short_bob',
    category: 'hairstyles',
    nameAr: 'شعر بوب قصير مستقيم',
    fabric: 'silk',
    descriptionAr: 'قصة بوب مستقيمة أنيقة لحد الذقن',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
      c('blue', 'أزرق', '#2f6ec4', '#7ab5f5'),
    ],
  },
  {
    id: 'wavy_short_bob',
    category: 'hairstyles',
    nameAr: 'شعر بوب مموج',
    fabric: 'silk',
    descriptionAr: 'بوب لحد الذقن بأطراف متموجة بالـ Sine',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'blonde_long_straight',
    category: 'hairstyles',
    nameAr: 'شعر أشقر طويل مستقيم',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'طويل ناعم ومستقيم بدرجات الأشقر',
    colors: [
      c('light_blonde', 'أشقر فاتح', '#f2d98d', '#fff0c2'),
      c('dark_blonde', 'أشقر غامق', '#c9a252', '#e8ca7e'),
    ],
  },
  {
    id: 'pink_long_wavy',
    category: 'hairstyles',
    nameAr: 'شعر وردي طويل مموج',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'طويل ومموج بدرجات الوردي',
    colors: [
      c('light_pink', 'وردي فاتح', '#f9b3cd', '#fde0eb'),
      c('dark_pink', 'وردي غامق', '#cf5c88', '#f092b6'),
    ],
  },
  {
    id: 'blue_short_wavy',
    category: 'hairstyles',
    nameAr: 'شعر أزرق قصير مموج',
    fabric: 'silk',
    descriptionAr: 'قصير ومموج بدرجات الأزرق',
    colors: [
      c('sky_blue', 'أزرق سماوي', '#5fb7f2', '#b3dffc'),
      c('dark_blue', 'أزرق غامق', '#204584', '#5080c9'),
    ],
  },
  {
    id: 'colored_front_streaks',
    category: 'hairstyles',
    nameAr: 'شعر بخصلتين ملونتين قدام',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'شعر أساسي مع خصلتين أماميتين بلون متباين',
    colors: [
      c('black_pink', 'أسود بخصلتين وردي', '#1a1d24', '#f37ba7', undefined, 'streaks'),
      c('brown_blue', 'بني بخصلتين أزرق', '#5c3b29', '#3b82f6', undefined, 'streaks'),
      c('blonde_purple', 'أشقر بخصلتين بنفسجي', '#e3c071', '#9b6ae6', undefined, 'streaks'),
    ],
  },
  {
    id: 'colored_dip_tips',
    category: 'hairstyles',
    nameAr: 'شعر بطرف ملون',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'أطراف الشعر مصبوغة بلون متباين عن الأصل',
    colors: [
      c('black_pink_tip', 'أسود بطرف وردي', '#1a1d24', '#f37ba7', undefined, 'split_tip'),
      c('brown_blue_tip', 'بني بطرف أزرق', '#5c3b29', '#3b82f6', undefined, 'split_tip'),
    ],
  },
  {
    id: 'long_side_bangs',
    category: 'hairstyles',
    nameAr: 'شعر بغرة جانبية طويلة',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'شعر منسدل مع غرة طويلة مائلة على جانب الوجه',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'long_front_bangs',
    category: 'hairstyles',
    nameAr: 'شعر بغرة أمامية طويلة',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'غرة أمامية طويلة تغطي الجبهة بنعومة',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
    ],
  },
  {
    id: 'half_bun_down',
    category: 'hairstyles',
    nameAr: 'شعر مربوط بنصف كعكة',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'نصفه مربوط كعكة علوية والباقي منسدل',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
  {
    id: 'big_bow_hair',
    category: 'hairstyles',
    nameAr: 'شعر بفيونكة كبيرة فوق',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'فيونكة قماشية كبيرة واضحة أعلى التسريحة',
    colors: [
      c('black_pbow', 'أسود بفيونكة وردية', '#1a1d24', '#f382ab'),
      c('brown_rbow', 'بني بفيونكة حمراء', '#5c3b29', '#d23b45'),
    ],
  },
  {
    id: 'colorful_clips_hair',
    category: 'hairstyles',
    nameAr: 'شعر بمشابك ملونة كثيرة',
    fabric: 'silk',
    descriptionAr: 'مشابك صغيرة ملونة موزعة على جانبي الغرة',
    colors: [
      c('pink_clips', 'مشابك وردي', '#1d212a', '#f472b6'),
      c('yellow_clips', 'مشابك أصفر', '#1d212a', '#facc15'),
      c('blue_clips', 'مشابك أزرق', '#1d212a', '#38bdf8'),
      c('green_clips', 'مشابك أخضر', '#1d212a', '#22c55e'),
    ],
  },
  {
    id: 'star_hairpins',
    category: 'hairstyles',
    nameAr: 'شعر بدبابيس على شكل نجوم',
    fabric: 'silk',
    descriptionAr: 'دبابيس نجوم معدنية لامعة تزيّن الشعر',
    colors: [
      c('gold_stars', 'دبابيس ذهبية', '#1c2028', '#f0c44d'),
      c('silver_stars', 'دبابيس فضية', '#1c2028', '#dfe5ef'),
    ],
  },
  {
    id: 'very_short_with_bangs',
    category: 'hairstyles',
    nameAr: 'شعر قصير جداً مع غرة',
    fabric: 'silk',
    descriptionAr: 'قصة قصيرة عصرية جداً مع غرة أمامية خفيفة',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blue', 'أزرق', '#2f6ec4', '#7ab5f5'),
    ],
  },
  {
    id: 'long_straight_with_bangs',
    category: 'hairstyles',
    nameAr: 'شعر طويل مستقيم مع غرة',
    fabric: 'silk',
    hasCloth: true,
    descriptionAr: 'شعر طويل ناعم مستقيم مع غرة أمامية مرتبة',
    colors: [
      c('black', 'أسود', '#1a1d24', '#374151'),
      c('brown', 'بني', '#5c3b29', '#8b5e46'),
      c('blonde', 'أشقر', '#e3c071', '#f6e4b2'),
      c('pink', 'وردي', '#f08db4', '#fbcfe0'),
    ],
  },
];

export const ALL_WARDROBE_ITEMS: Record<WardrobeCategory, WardrobeItemSpec[]> = {
  tops: TOP_ITEMS,
  bottoms: BOTTOM_ITEMS,
  hats: HAT_ITEMS,
  accessories: ACCESSORY_ITEMS,
  shoes: SHOE_ITEMS,
  hairstyles: HAIRSTYLE_ITEMS,
};

export const WARDROBE_COUNTS = {
  tops: TOP_ITEMS.length,
  bottoms: BOTTOM_ITEMS.length,
  hats: HAT_ITEMS.length,
  accessories: ACCESSORY_ITEMS.length,
  shoes: SHOE_ITEMS.length,
  hairstyles: HAIRSTYLE_ITEMS.length,
  total:
    TOP_ITEMS.length +
    BOTTOM_ITEMS.length +
    HAT_ITEMS.length +
    ACCESSORY_ITEMS.length +
    SHOE_ITEMS.length +
    HAIRSTYLE_ITEMS.length,
};

export const DEFAULT_KARIN_WARDROBE: KarinWardrobeSelection = {
  topId: 'oversized_hoodie',
  topColorId: 'black',
  bottomId: 'cargo_wide_pants',
  bottomColorId: 'black',
  hatId: null,
  hatColorId: 'black',
  shoeId: 'chunky_oversized_sneakers',
  shoeColorId: 'white',
  hairId: 'long_center_part',
  hairColorId: 'black',
  accessories: [{ itemId: 'multi_joint_scarf', colorId: 'red' }],
};

export function findWardrobeItem(
  category: WardrobeCategory,
  id: string | null | undefined,
): WardrobeItemSpec | undefined {
  if (!id) return undefined;
  return ALL_WARDROBE_ITEMS[category].find((item) => item.id === id);
}

export function resolveWardrobeColor(
  item: WardrobeItemSpec | undefined,
  colorId: string | undefined,
): WardrobeColorOption {
  if (!item || item.colors.length === 0) {
    return { id: 'default', labelAr: 'افتراضي', primary: '#e5e7eb' };
  }
  return item.colors.find((col) => col.id === colorId) ?? item.colors[0];
}

const WARDROBE_STORAGE_KEY = 'karins_wardrobe_v1';

export function loadSavedWardrobe(): KarinWardrobeSelection {
  try {
    const raw = window.localStorage.getItem(WARDROBE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KARIN_WARDROBE };
    const p = JSON.parse(raw) as Partial<KarinWardrobeSelection>;
    const top = findWardrobeItem('tops', p.topId) ?? TOP_ITEMS[0];
    const bottom = findWardrobeItem('bottoms', p.bottomId) ?? BOTTOM_ITEMS[0];
    const hat = p.hatId ? findWardrobeItem('hats', p.hatId) ?? null : null;
    const shoe = findWardrobeItem('shoes', p.shoeId) ?? SHOE_ITEMS[0];
    const hair = findWardrobeItem('hairstyles', p.hairId) ?? HAIRSTYLE_ITEMS[0];
    const accessories = Array.isArray(p.accessories)
      ? p.accessories.filter((a) => findWardrobeItem('accessories', a.itemId))
      : [];
    return {
      topId: top.id,
      topColorId: resolveWardrobeColor(top, p.topColorId).id,
      bottomId: bottom.id,
      bottomColorId: resolveWardrobeColor(bottom, p.bottomColorId).id,
      hatId: hat ? hat.id : null,
      hatColorId: hat ? resolveWardrobeColor(hat, p.hatColorId).id : 'black',
      shoeId: shoe.id,
      shoeColorId: resolveWardrobeColor(shoe, p.shoeColorId).id,
      hairId: hair.id,
      hairColorId: resolveWardrobeColor(hair, p.hairColorId).id,
      accessories,
    };
  } catch {
    return { ...DEFAULT_KARIN_WARDROBE };
  }
}

export function saveWardrobe(selection: KarinWardrobeSelection): void {
  try {
    window.localStorage.setItem(WARDROBE_STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Ignore storage quota
  }
}
