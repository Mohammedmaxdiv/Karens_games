import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ArrowRight,
  Check,
  Download,
  FileJson,
  PackagePlus,
  Palette,
  Play,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  createNewCustomCharacterTemplate,
  PRESET_CHARACTER_CONFIGS,
  sanitizeCharacterConfig,
  saveOfflineModelBinary,
  type AccessoryStyle,
  type BodyBuild,
  type ExpressionStyle,
  type EyeStyle,
  type HairStyle,
  type KarinCharacterConfig,
  type OutfitStyle,
  type WeaponStyle,
} from '../data/characterSystem';
import {
  installAllStudioAssets,
  installStudioAsset,
  isAccessoryInstalled,
  isHairInstalled,
  isOutfitInstalled,
  isWeaponInstalled,
  loadInstalledStudioAssetIds,
  STUDIO_ASSET_CATALOG,
  type StudioAssetCategory,
  type StudioAssetPackItem,
} from '../data/studioAssetCatalog';
import { loadCharacterModel } from '../engine/characterBuilder';
import { CharacterAnimator, type CharacterAnimState } from '../engine/characterAnimator';
import {
  createStudioRenderer,
  disposeObject3D,
  scheduleAfterDraw,
} from '../engine/rendererUtils';
import {
  exportCharacterAsGlb,
  exportCharacterAsJson,
} from '../engine/studioExporter';

interface CharacterStudioEditorProps {
  initialCharacter: KarinCharacterConfig;
  initialTab?: EditorTab;
  onSaveAndActivate: (character: KarinCharacterConfig) => void;
  onEnterWorldWithCharacter: (character: KarinCharacterConfig) => void;
  onAssetPackInstalled?: () => void;
  onDeleteCharacter?: (id: string) => void;
  onBack: () => void;
}

export type EditorTab = 'identity' | 'appearance' | 'gear' | 'assets';

const SKIN_SWATCHES = ['#fae0ce', '#f3cfb6', '#e7be9f', '#d29e78', '#a87453', '#6f4833'];
const HAIR_SWATCHES = ['#1b2234', '#e4e9f5', '#3a2b22', '#173832', '#7a1f2e', '#d4af37', '#4e397a'];
const EYE_SWATCHES = ['#f5c443', '#56ccf2', '#58e2a7', '#ff6b6b', '#b88cff', '#ffffff'];
const OUTFIT_SWATCHES = ['#191f2e', '#eef2fb', '#485468', '#1a3833', '#3b1c2e', '#21263a'];
const ACCENT_SWATCHES = ['#d4af37', '#f5d77f', '#60d6ff', '#e85d75', '#6ee7b7', '#c0c6d4'];

const ALL_HAIR_OPTIONS: Array<[HairStyle, string]> = [
  ['spiky', 'شائك'],
  ['flowing', 'منسدل'],
  ['ponytail', 'ذيل'],
  ['bob', 'قصير'],
  ['crowned', 'متوّج'],
  ['twin_tails', 'ذيلان'],
  ['samurai_knot', 'ساموراي'],
  ['wolf_cut', 'ذئبي'],
  ['royal_braid', 'ضفيرة'],
];

const ALL_OUTFIT_OPTIONS: Array<[OutfitStyle, string]> = [
  ['shadow_hunter', 'صياد الظل'],
  ['aura_mage', 'ساحر الهالة'],
  ['fortress_knight', 'فارس الحصن'],
  ['rune_ranger', 'قناص الرونية'],
  ['cyber_ronin', 'رونين سايبر'],
  ['celestial_valkyrie', 'درع فالكيري'],
  ['crimson_shogun', 'درع الشوغون'],
  ['astral_scholar', 'معطف فلكي'],
];

const ALL_WEAPON_OPTIONS: Array<[WeaponStyle, string]> = [
  ['dual_daggers', 'خناجر'],
  ['aura_staff', 'عصا هالة'],
  ['golden_spear', 'رمح'],
  ['rune_bow', 'قوس'],
  ['katana_blade', 'كاتانا'],
  ['twin_chakrams', 'شاكرام'],
  ['greatsword', 'سيف عظيم'],
  ['none', 'بدون'],
];

const ALL_ACCESSORY_OPTIONS: Array<[AccessoryStyle, string]> = [
  ['dark_scarf', 'وشاح'],
  ['halo_crown', 'هالة'],
  ['pauldrons', 'أكتاف'],
  ['hunter_cloak', 'عباءة'],
  ['energy_wings', 'أجنحة'],
  ['oni_horns', 'قرون'],
  ['floating_orbs', 'كرات طاقة'],
  ['visor_mask', 'قناع طيفي'],
  ['none', 'بدون'],
];

export function CharacterStudioEditor({
  initialCharacter,
  initialTab = 'appearance',
  onSaveAndActivate,
  onEnterWorldWithCharacter,
  onAssetPackInstalled,
  onDeleteCharacter,
  onBack,
}: CharacterStudioEditorProps) {
  const [draft, setDraft] = useState<KarinCharacterConfig>(() => ({ ...initialCharacter }));
  const [activeTab, setActiveTab] = useState<EditorTab>(initialTab);
  const [assetFilter, setAssetFilter] = useState<StudioAssetCategory | 'all'>('all');
  const [installedIds, setInstalledIds] = useState<string[]>(() =>
    loadInstalledStudioAssetIds(),
  );
  const [isExporting, setIsExporting] = useState(false);
  const [previewAnim, setPreviewAnim] = useState<CharacterAnimState>('idle');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isLoadingModel, setIsLoadingModel] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const animatorRef = useRef<CharacterAnimator | null>(null);
  const characterHolderRef = useRef<THREE.Group | null>(null);
  const previewAnimRef = useRef<CharacterAnimState>('idle');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  previewAnimRef.current = previewAnim;

  // Initialize Three.js Studio scene once
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070b15');
    scene.fog = new THREE.FogExp2('#070b15', 0.045);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    camera.position.set(0.4, 1.48, 3.6);

    const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
    const { renderer, isSoftwareGl } = studio;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.95, 0);
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.update();

    // 3-Point Studio Lighting + Hemisphere fill
    const hemi = new THREE.HemisphereLight('#8cb8ff', '#1b1d2e', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 2.2);
    keyLight.position.set(3.2, 5.2, 4.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.4;
    keyLight.shadow.camera.right = 2.4;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60b8ff', 1.15);
    rimLight.position.set(-3.4, 3.0, -3.2);
    scene.add(rimLight);

    // Golden Hunter Pedestal
    const pedestalGroup = new THREE.Group();
    const baseStone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.14, 36),
      new THREE.MeshStandardMaterial({ color: '#111829', roughness: 0.65, metalness: 0.25 }),
    );
    baseStone.position.y = -0.07;
    baseStone.receiveShadow = true;
    pedestalGroup.add(baseStone);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.025, 10, 48),
      new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.25, metalness: 0.9 }),
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.01;
    pedestalGroup.add(goldRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.74, 0.78, 40),
      new THREE.MeshBasicMaterial({
        color: '#f5d77f',
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
      }),
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.008;
    pedestalGroup.add(innerRing);

    scene.add(pedestalGroup);

    const charHolder = new THREE.Group();
    scene.add(charHolder);
    characterHolderRef.current = charHolder;

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObs?.observe(container);

    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      controls.update();
      innerRing.rotation.z += dt * 0.35;
      if (animatorRef.current) {
        const anim = previewAnimRef.current;
        const speed = anim === 'run' ? 6 : anim === 'walk' ? 2.5 : 0;
        animatorRef.current.update(dt, speed, anim === 'jump' ? 2.5 : 0);
      }
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      window.removeEventListener('resize', handleResize);
      resizeObs?.disconnect();
      controls.dispose();
      disposeObject3D(scene);
      studio.dispose();
      characterHolderRef.current = null;
      animatorRef.current = null;
    };
  }, []);

  // Rebuild 3D character mesh whenever draft customization changes
  useEffect(() => {
    let cancelled = false;
    setIsLoadingModel(true);

    void loadCharacterModel(draft).then((asset) => {
      if (cancelled || !characterHolderRef.current) {
        disposeObject3D(asset.root);
        return;
      }
      const holder = characterHolderRef.current;
      while (holder.children.length > 0) {
        const old = holder.children[0];
        holder.remove(old);
        disposeObject3D(old);
      }
      holder.add(asset.root);
      const animator = new CharacterAnimator(asset);
      animator.setState(previewAnimRef.current);
      animatorRef.current = animator;
      setIsLoadingModel(false);
    });

    return () => {
      cancelled = true;
    };
  }, [draft]);

  useEffect(() => {
    if (animatorRef.current) {
      if (previewAnim === 'land') {
        animatorRef.current.triggerLanding();
      } else {
        animatorRef.current.setState(previewAnim);
      }
    }
  }, [previewAnim]);

  const updateField = <K extends keyof KarinCharacterConfig>(
    key: K,
    value: KarinCharacterConfig[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setStatusNotice(null);
  };

  const handleImportModelFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.name.toLowerCase().endsWith('.json')) {
        const text = await file.text();
        const parsed: unknown = JSON.parse(text);
        const candidate =
          typeof parsed === 'object' && parsed !== null && 'character' in parsed
            ? (parsed as { character: unknown }).character
            : parsed;
        const clean = sanitizeCharacterConfig(candidate);
        if (!clean) {
          setStatusNotice('ملف JSON لا يحتوي على بيانات شخصية صالحة.');
          return;
        }
        const imported: KarinCharacterConfig = {
          ...clean,
          id: `imported_${Date.now()}`,
          isCustom: true,
        };
        setDraft(imported);
        onSaveAndActivate(imported);
        onAssetPackInstalled?.();
        setStatusNotice(`تم استيراد الشخصية "${imported.nameAr}" بنجاح.`);
        return;
      }

      const buffer = await file.arrayBuffer();
      const modelId = `model_${draft.id}_${Date.now()}`;
      await saveOfflineModelBinary(modelId, buffer);
      setDraft((prev) => ({
        ...prev,
        customModelId: modelId,
        customModelName: file.name,
      }));
      setStatusNotice(`تم استيراد النموذج محلياً: ${file.name}`);
    } catch {
      setStatusNotice('تعذر قراءة الملف. تأكد من أنه ملف VRM أو GLB أو JSON صالح.');
    } finally {
      e.target.value = '';
    }
  };

  const applyStudioItemToDraft = (item: StudioAssetPackItem) => {
    if (item.characterPreset) {
      setDraft({ ...item.characterPreset });
      setStatusNotice(`تم تطبيق الشخصية "${item.characterPreset.nameAr}" على المعاينة.`);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      hairStyle: item.hairStyle ?? prev.hairStyle,
      outfitStyle: item.outfitStyle ?? prev.outfitStyle,
      weaponStyle: item.weaponStyle ?? prev.weaponStyle,
      accessory: item.accessory ?? prev.accessory,
    }));
    setStatusNotice(`تم تطبيق "${item.nameAr}" على شخصيتك.`);
  };

  const handleInstallAndApplyAsset = (item: StudioAssetPackItem) => {
    const nextIds = installStudioAsset(item.id);
    setInstalledIds(nextIds);
    applyStudioItemToDraft(item);
    onAssetPackInstalled?.();
  };

  const handleInstallAllAssets = () => {
    const nextIds = installAllStudioAssets();
    setInstalledIds(nextIds);
    onAssetPackInstalled?.();
    setStatusNotice('تم تنزيل وتثبيت جميع شخصيات وتسريحات وملابس وإضافات الاستوديو بنجاح.');
  };

  const handleDownloadAssetGlb = async (item?: StudioAssetPackItem) => {
    setIsExporting(true);
    try {
      if (!item) {
        await exportCharacterAsGlb(draft);
        setStatusNotice(`تم تنزيل ملف 3D (${draft.nameAr}.glb) إلى جهازك.`);
      } else {
        const tempConfig: KarinCharacterConfig = item.characterPreset
          ? item.characterPreset
          : {
              ...draft,
              nameAr: item.nameAr,
              hairStyle: item.hairStyle ?? draft.hairStyle,
              outfitStyle: item.outfitStyle ?? draft.outfitStyle,
              weaponStyle: item.weaponStyle ?? draft.weaponStyle,
              accessory: item.accessory ?? draft.accessory,
            };
        await exportCharacterAsGlb(tempConfig, item.id);
        setStatusNotice(`تم تنزيل ملف 3D (${item.id}.glb) من أصول الاستوديو.`);
      }
    } catch {
      setStatusNotice('تعذر تصدير ملف GLB حالياً.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCharacterJson = () => {
    exportCharacterAsJson(draft);
    setStatusNotice(`تم تنزيل ملف إعدادات الشخصية (${draft.nameAr}.karin.json).`);
  };

  const handleSaveCurrent = () => {
    const cleanName = draft.nameAr.trim() || 'صياد كارين';
    const next: KarinCharacterConfig = { ...draft, nameAr: cleanName };
    setDraft(next);
    onSaveAndActivate(next);
    setStatusNotice(`تم حفظ واعتماد الشخصية "${cleanName}" بنجاح.`);
  };

  const handleSaveAsNew = () => {
    const cleanName = draft.nameAr.trim() || 'صياد مخصّص';
    const created: KarinCharacterConfig = {
      ...createNewCustomCharacterTemplate(draft),
      ...draft,
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nameAr: cleanName,
      isCustom: true,
    };
    setDraft(created);
    onSaveAndActivate(created);
    setStatusNotice(`تم إنشاء وحفظ الشخصية الجديدة "${cleanName}".`);
  };

  const handleEnterWorld = () => {
    const cleanName = draft.nameAr.trim() || 'صياد كارين';
    const next: KarinCharacterConfig = { ...draft, nameAr: cleanName };
    onEnterWorldWithCharacter(next);
  };

  return (
    <section className="my-auto flex flex-col gap-4 py-1">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d4af37]/25 pb-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#d4af37]">
            <span>استوديو الشخصيات ثلاثي الأبعاد</span>
            <span aria-hidden="true">·</span>
            <span className="font-display-karins tracking-[0.14em]">KARIN STUDIO</span>
          </div>
          <h2 className="text-lg font-bold text-white sm:text-xl">
            تخصيص شخصية: <span className="text-[#f5d77f]">{draft.nameAr || 'بدون اسم'}</span>
          </h2>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-[#d4af37]/45 bg-[#070912]/85 px-4 py-2 text-sm font-medium text-white transition-colors hover:border-[#f5d77f] hover:text-[#f5d77f]"
        >
          <ArrowRight className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
          <span>رجوع لاختيار الشخصيات</span>
        </button>
      </div>

      {/* Main Split: 3D Preview Viewport + Customization Controls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 3D Viewport Column */}
        <div className="flex flex-col gap-3 lg:col-span-6">
          <div className="relative h-[340px] w-full overflow-hidden rounded-xl border border-[#d4af37]/40 bg-[#070b15] sm:h-[430px]">
            <div ref={viewportRef} className="h-full w-full" />

            {/* Top-right simple name badge (solid rgba, no backdrop-blur) */}
            <div className="pointer-events-none absolute top-3 right-3 rounded-md border border-[#d4af37]/35 bg-[#05070d]/90 px-3 py-1.5 text-xs">
              <span className="font-bold text-[#f5d77f]">{draft.nameAr}</span>
              <span className="mx-1.5 text-white/40">·</span>
              <span className="text-white/80">{draft.roleAr}</span>
            </div>

            {isLoadingModel && (
              <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-[#05070d]/90 px-2.5 py-1 text-xs text-[#f5d77f]">
                جاري تجهيز المجسم...
              </div>
            )}
          </div>

          {/* Animation State Preview Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d4af37]/25 bg-[#070912]/90 px-3 py-2.5">
            <span className="text-xs font-medium text-white/75">معاينة الحركة:</span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['idle', 'سكون'],
                  ['walk', 'مشي'],
                  ['run', 'جري'],
                  ['jump', 'قفز'],
                ] as Array<[CharacterAnimState, string]>
              ).map(([animKey, label]) => (
                <button
                  key={animKey}
                  type="button"
                  onClick={() => setPreviewAnim(animKey)}
                  className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                    previewAnim === animKey
                      ? 'bg-[#d4af37] text-[#05070d]'
                      : 'border border-white/15 bg-[#0e1322] text-white/80 hover:border-[#d4af37]/60'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Controls Panel Column */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#d4af37]/30 bg-[#070912]/92 p-4 lg:col-span-6">
          <div className="space-y-4">
            {/* Tabs */}
            <div className="grid grid-cols-2 gap-2 border-b border-white/10 pb-3 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => setActiveTab('identity')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  activeTab === 'identity'
                    ? 'bg-[#d4af37] text-[#05070d]'
                    : 'bg-[#0e1322] text-white/80 hover:text-white'
                }`}
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>الهوية</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('appearance')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  activeTab === 'appearance'
                    ? 'bg-[#d4af37] text-[#05070d]'
                    : 'bg-[#0e1322] text-white/80 hover:text-white'
                }`}
              >
                <Palette className="h-4 w-4" aria-hidden="true" />
                <span>الوجه والشعر</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('gear')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  activeTab === 'gear'
                    ? 'bg-[#d4af37] text-[#05070d]'
                    : 'bg-[#0e1322] text-white/80 hover:text-white'
                }`}
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                <span>الزي والسلاح</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('assets')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  activeTab === 'assets'
                    ? 'bg-[#d4af37] text-[#05070d]'
                    : 'bg-[#0e1322] text-[#f5d77f] hover:text-white'
                }`}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>أصول الاستوديو</span>
              </button>
            </div>

            {/* Tab 1: Identity & Body */}
            {activeTab === 'identity' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="block text-white/75">اسم الشخصية</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={draft.nameAr}
                      onChange={(e) => updateField('nameAr', e.target.value)}
                      className="w-full rounded-lg border border-[#d4af37]/35 bg-[#0b101d] px-3 py-2 text-sm text-white focus:border-[#f5d77f] focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="block text-white/75">اللقب / الفئة</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={draft.roleAr}
                      onChange={(e) => updateField('roleAr', e.target.value)}
                      className="w-full rounded-lg border border-[#d4af37]/35 bg-[#0b101d] px-3 py-2 text-sm text-white focus:border-[#f5d77f] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-white/75">قالب أساسي سريع</span>
                  <div className="grid grid-cols-4 gap-2">
                    {PRESET_CHARACTER_CONFIGS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...p,
                            id: prev.id,
                            isCustom: prev.isCustom,
                            nameAr: prev.isCustom ? prev.nameAr : p.nameAr,
                          }))
                        }
                        className="rounded-lg border border-white/15 bg-[#0d1220] px-2 py-1.5 text-xs font-bold text-white/85 hover:border-[#d4af37]"
                      >
                        {p.nameAr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">بنية الجسم</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['agile', 'رشيق'],
                          ['balanced', 'متوازن'],
                          ['armored', 'ضخم'],
                        ] as Array<[BodyBuild, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateField('bodyBuild', val)}
                          className={`rounded-md py-1.5 text-xs font-bold ${
                            draft.bodyBuild === val
                              ? 'bg-[#d4af37] text-[#05070d]'
                              : 'bg-[#0e1322] text-white/75'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-white/75">
                      <span>الطول</span>
                      <span className="text-[#f5d77f]">
                        {Math.round(draft.heightScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.9}
                      max={1.12}
                      step={0.01}
                      value={draft.heightScale}
                      onChange={(e) =>
                        updateField('heightScale', Number(e.target.value))
                      }
                      className="w-full accent-[#d4af37]"
                    />
                  </label>
                </div>

                {/* Offline VRM / GLB local file importer */}
                <div className="rounded-lg border border-[#d4af37]/25 bg-[#0b101d] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs">
                      <p className="font-bold text-white">استيراد نموذج محلي (اختياري)</p>
                      <p className="text-white/60">
                        {draft.customModelName
                          ? `النموذج المرفق: ${draft.customModelName}`
                          : 'يمكنك رفع ملف VRM أو GLB من جهازك للعب به أوفلاين.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".vrm,.glb,.gltf,.json"
                        onChange={handleImportModelFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#d4af37]/50 px-3 py-1.5 text-xs font-bold text-[#f5d77f] hover:bg-[#d4af37]/10"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>رفع ملف</span>
                      </button>
                      {draft.customModelId && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              customModelId: undefined,
                              customModelName: undefined,
                            }))
                          }
                          className="rounded-md border border-red-400/40 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Face, Hair & Colors */}
            {activeTab === 'appearance' && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-white/75">تسريحة الشعر</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAssetFilter('hair');
                        setActiveTab('assets');
                      }}
                      className="text-[11px] font-bold text-[#f5d77f] hover:underline"
                    >
                      + تنزيل تسريحات
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                    {ALL_HAIR_OPTIONS.filter(([style]) =>
                      isHairInstalled(style, installedIds),
                    ).map(([style, label]) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateField('hairStyle', style)}
                        className={`rounded-md py-1.5 text-xs font-bold ${
                          draft.hairStyle === style
                            ? 'bg-[#d4af37] text-[#05070d]'
                            : 'bg-[#0e1322] text-white/80'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">لون الشعر</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {HAIR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`لون شعر ${hex}`}
                          onClick={() => updateField('hairColor', hex)}
                          className={`h-6 w-6 rounded-full border-2 ${
                            draft.hairColor === hex
                              ? 'border-[#f5d77f] scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={draft.hairColor}
                        onChange={(e) => updateField('hairColor', e.target.value)}
                        className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">لون البشرة</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {SKIN_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`لون بشرة ${hex}`}
                          onClick={() => updateField('skinColor', hex)}
                          className={`h-6 w-6 rounded-full border-2 ${
                            draft.skinColor === hex
                              ? 'border-[#f5d77f] scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">شكل العيون</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['determined', 'حازمة'],
                          ['gentle', 'ناعمة'],
                          ['mystic', 'سحرية'],
                          ['sharp', 'حادة'],
                        ] as Array<[EyeStyle, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateField('eyeStyle', val)}
                          className={`rounded-md py-1.5 text-xs font-bold ${
                            draft.eyeStyle === val
                              ? 'bg-[#d4af37] text-[#05070d]'
                              : 'bg-[#0e1322] text-white/80'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">تعبير الوجه</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['confident', 'واثق'],
                          ['smile', 'مبتسم'],
                          ['serious', 'جاد'],
                        ] as Array<[ExpressionStyle, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateField('expression', val)}
                          className={`rounded-md py-1.5 text-xs font-bold ${
                            draft.expression === val
                              ? 'bg-[#d4af37] text-[#05070d]'
                              : 'bg-[#0e1322] text-white/80'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-white/75">لون العيون والطاقة</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {EYE_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`لون عيون ${hex}`}
                        onClick={() => updateField('eyeColor', hex)}
                        className={`h-6 w-6 rounded-full border-2 ${
                          draft.eyeColor === hex
                            ? 'border-[#f5d77f] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={draft.eyeColor}
                      onChange={(e) => updateField('eyeColor', e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Outfit, Weapons & Accessories */}
            {activeTab === 'gear' && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-white/75">طراز الزي</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAssetFilter('outfit');
                        setActiveTab('assets');
                      }}
                      className="text-[11px] font-bold text-[#f5d77f] hover:underline"
                    >
                      + تنزيل ملابس
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {ALL_OUTFIT_OPTIONS.filter(([val]) =>
                      isOutfitInstalled(val, installedIds),
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField('outfitStyle', val)}
                        className={`rounded-md py-1.5 text-xs font-bold ${
                          draft.outfitStyle === val
                            ? 'bg-[#d4af37] text-[#05070d]'
                            : 'bg-[#0e1322] text-white/80'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">اللون الأساسي</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {OUTFIT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateField('outfitPrimaryColor', hex)}
                          className={`h-5 w-5 rounded-full border-2 ${
                            draft.outfitPrimaryColor === hex
                              ? 'border-[#f5d77f] scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={draft.outfitPrimaryColor}
                        onChange={(e) => updateField('outfitPrimaryColor', e.target.value)}
                        className="h-5 w-6 cursor-pointer rounded bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">اللون الثانوي</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {OUTFIT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateField('outfitSecondaryColor', hex)}
                          className={`h-5 w-5 rounded-full border-2 ${
                            draft.outfitSecondaryColor === hex
                              ? 'border-[#f5d77f] scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={draft.outfitSecondaryColor}
                        onChange={(e) =>
                          updateField('outfitSecondaryColor', e.target.value)
                        }
                        className="h-5 w-6 cursor-pointer rounded bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs text-white/75">لون الزخرفة</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateField('accentColor', hex)}
                          className={`h-5 w-5 rounded-full border-2 ${
                            draft.accentColor === hex
                              ? 'border-[#f5d77f] scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={draft.accentColor}
                        onChange={(e) => updateField('accentColor', e.target.value)}
                        className="h-5 w-6 cursor-pointer rounded bg-transparent"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-white/75">السلاح</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAssetFilter('weapon');
                        setActiveTab('assets');
                      }}
                      className="text-[11px] font-bold text-[#f5d77f] hover:underline"
                    >
                      + تنزيل أسلحة
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {ALL_WEAPON_OPTIONS.filter(([val]) =>
                      isWeaponInstalled(val, installedIds),
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField('weaponStyle', val)}
                        className={`rounded-md py-1.5 text-xs font-bold ${
                          draft.weaponStyle === val
                            ? 'bg-[#d4af37] text-[#05070d]'
                            : 'bg-[#0e1322] text-white/80'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-white/75">الإكسسوارات</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAssetFilter('accessory');
                        setActiveTab('assets');
                      }}
                      className="text-[11px] font-bold text-[#f5d77f] hover:underline"
                    >
                      + تنزيل إضافات
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {ALL_ACCESSORY_OPTIONS.filter(([val]) =>
                      isAccessoryInstalled(val, installedIds),
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField('accessory', val)}
                        className={`rounded-md py-1.5 text-xs font-bold ${
                          draft.accessory === val
                            ? 'bg-[#d4af37] text-[#05070d]'
                            : 'bg-[#0e1322] text-white/80'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Built-in Studio Assets Download & 3D Export */}
            {activeTab === 'assets' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['all', 'الكل'],
                        ['character', 'شخصيات'],
                        ['hair', 'تسريحات'],
                        ['outfit', 'ملابس'],
                        ['weapon', 'أسلحة'],
                        ['accessory', 'إضافات'],
                      ] as Array<[StudioAssetCategory | 'all', string]>
                    ).map(([cat, label]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setAssetFilter(cat)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                          assetFilter === cat
                            ? 'bg-[#d4af37] text-[#05070d]'
                            : 'bg-[#0e1322] text-white/75 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleInstallAllAssets}
                    className="inline-flex items-center gap-1 rounded-md border border-[#d4af37]/60 bg-[#12182b] px-2.5 py-1 text-[11px] font-bold text-[#f5d77f] hover:bg-[#19223d]"
                  >
                    <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تنزيل كل الأصول</span>
                  </button>
                </div>

                {/* Scrollable catalog list */}
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {STUDIO_ASSET_CATALOG.filter(
                    (item) => assetFilter === 'all' || item.category === assetFilter,
                  ).map((item) => {
                    const installed = installedIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b101d] p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: item.badgeColor }}
                            />
                            <span className="truncate text-xs font-bold text-white">
                              {item.nameAr}
                            </span>
                            {installed && (
                              <span className="rounded bg-[#d4af37]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#f5d77f]">
                                مثبّت
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-white/60">
                            {item.descriptionAr}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleInstallAndApplyAsset(item)}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold ${
                              installed
                                ? 'border border-[#d4af37]/50 bg-[#12192e] text-[#f5d77f]'
                                : 'bg-[#d4af37] text-[#05070d]'
                            }`}
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            <span>{installed ? 'تطبيق' : 'تنزيل وتطبيق'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isExporting}
                            onClick={() => void handleDownloadAssetGlb(item)}
                            title="تصدير ملف ثلاثي الأبعاد GLB"
                            className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#0e1424] px-2 py-1 text-[11px] font-bold text-white/85 hover:border-[#d4af37] disabled:opacity-50"
                          >
                            <span>GLB</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Export current character to device (.glb / .karin.json) & Import */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d4af37]/25 bg-[#0b101d] p-2.5">
                  <span className="text-[11px] font-bold text-white/80">
                    تصدير / استيراد ملفات جهازك:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => void handleDownloadAssetGlb()}
                      className="inline-flex items-center gap-1 rounded-md border border-[#d4af37]/55 bg-[#12192e] px-2.5 py-1 text-[11px] font-bold text-[#f5d77f] hover:bg-[#192340] disabled:opacity-50"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>تنزيل الشخصية GLB</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadCharacterJson}
                      className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#101627] px-2.5 py-1 text-[11px] font-bold text-white/85 hover:border-[#d4af37]"
                    >
                      <FileJson className="h-3 w-3 text-[#d4af37]" aria-hidden="true" />
                      <span>تنزيل JSON</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#101627] px-2.5 py-1 text-[11px] font-bold text-white/85 hover:border-[#d4af37]"
                    >
                      <Upload className="h-3 w-3 text-[#d4af37]" aria-hidden="true" />
                      <span>استيراد</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Save & Enter World Footer */}
          <div className="space-y-3 border-t border-white/10 pt-3">
            {statusNotice && (
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#f5d77f]">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#d4af37]" aria-hidden="true" />
                <span>{statusNotice}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/60 bg-[#0d1220] px-3.5 py-2 text-xs font-bold text-white hover:border-[#f5d77f] hover:text-[#f5d77f]"
                >
                  <Check className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
                  <span>حفظ التعديلات</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveAsNew}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#0d1220] px-3 py-2 text-xs font-bold text-white/85 hover:border-[#d4af37]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
                  <span>حفظ كشخصية جديدة</span>
                </button>

                {draft.isCustom && onDeleteCharacter && (
                  <button
                    type="button"
                    onClick={() => onDeleteCharacter(draft.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-400/35 px-2.5 py-2 text-xs font-bold text-red-300 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>حذف</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleEnterWorld}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-[#f5d77f] to-[#c99b26] px-4 py-2 text-xs font-extrabold text-[#05070d] shadow-[0_0_18px_rgba(212,175,55,0.28)] hover:scale-[1.02] sm:text-sm"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>حفظ وتجربة الشخصية</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
