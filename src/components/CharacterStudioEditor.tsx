import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Eye,
  FileJson,
  Home,
  Maximize2,
  Minimize2,
  PackagePlus,
  Palette,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Scissors,
  Shirt,
  Sliders,
  Smile,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  createNewCustomCharacterTemplate,
  deriveClothingPartsFromOutfit,
  loadAllKarinCharacters,
  resolveCharacterConfig,
  sanitizeCharacterConfig,
  saveOfflineModelBinary,
  type AccessoryStyle,
  type BodyBuild,
  type BottomStyle,
  type EyebrowStyle,
  type EyeStyle,
  type EyewearStyle,
  type FaceShape,
  type FootwearStyle,
  type HairStyle,
  type HeadwearStyle,
  type KarinCharacterConfig,
  type MaterialRenderMode,
  type MouthStyle,
  type NoseStyle,
  type OuterwearStyle,
  type OutfitStyle,
  type TopStyle,
  type WaistAccessoryStyle,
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
import {
  applyVrmMaterialTint,
  CHARACTER_STUDIO_PRESETS,
  fetchCharacterStudioSampleVrm,
  type CharacterStudioPresetManifest,
  type VrmEmotionKey,
  type VrmMaterialInfo,
} from '../engine/vrmStudioManager';
import {
  CharacterPortraitAvatar,
  StudioOptionThumbnail,
} from './StudioOptionThumbnails';

export type EditorTab =
  | 'character'
  | 'body'
  | 'face'
  | 'hair'
  | 'clothing'
  | 'accessories'
  | 'colors'
  | 'animations'
  | 'identity'
  | 'appearance'
  | 'gear'
  | 'assets';

type StudioSection =
  | 'character'
  | 'clothing'
  | 'hair'
  | 'face'
  | 'accessories'
  | 'colors'
  | 'body'
  | 'animations';

type CameraViewPreset = 'front' | 'side' | 'back' | 'face' | 'full';
type ClothingSubTab = 'sets' | 'tops' | 'bottoms' | 'outerwear' | 'footwear';

interface CharacterStudioEditorProps {
  initialCharacter: KarinCharacterConfig;
  initialTab?: EditorTab;
  onSaveAndActivate: (character: KarinCharacterConfig) => void;
  onEnterWorldWithCharacter: (character: KarinCharacterConfig) => void;
  onAssetPackInstalled?: () => void;
  onDeleteCharacter?: (id: string) => void;
  onBack: () => void;
}

function mapInitialTab(tab?: EditorTab): {
  section: StudioSection;
  showCatalog: boolean;
} {
  if (tab === 'assets') return { section: 'character', showCatalog: true };
  if (tab === 'identity') return { section: 'character', showCatalog: false };
  if (tab === 'appearance') return { section: 'face', showCatalog: false };
  if (tab === 'gear') return { section: 'clothing', showCatalog: false };
  if (
    tab === 'character' ||
    tab === 'body' ||
    tab === 'face' ||
    tab === 'hair' ||
    tab === 'clothing' ||
    tab === 'accessories' ||
    tab === 'colors' ||
    tab === 'animations'
  ) {
    return { section: tab, showCatalog: false };
  }
  return { section: 'character', showCatalog: false };
}

const SKIN_SWATCHES = ['#f5ceb6', '#ebc0a4', '#dfb392', '#c8926e', '#9e6b4a', '#6f4833'];
const HAIR_SWATCHES = ['#1b2234', '#3a2b22', '#d4af37', '#e4e9f5', '#56ccf2', '#7c3aed', '#9b2236'];
const EYE_SWATCHES = ['#f5c443', '#56ccf2', '#58e2a7', '#ff6b6b', '#b88cff', '#ffffff'];
const OUTFIT_SWATCHES = ['#191f2e', '#eef2fb', '#485468', '#1a3833', '#3b1c2e', '#281d4f'];
const ACCENT_SWATCHES = ['#f5c542', '#f5d77f', '#60d6ff', '#a855f7', '#e85d75', '#6ee7b7'];

const HAIR_OPTIONS: Array<[HairStyle, string]> = [
  ['spiky', 'شائك'],
  ['flowing', 'منسدل'],
  ['ponytail', 'ذيل حصان'],
  ['bob', 'قصير'],
  ['crowned', 'متوّج'],
  ['twin_tails', 'ذيلان'],
  ['samurai_knot', 'ساموراي'],
  ['wolf_cut', 'ذئبي'],
  ['royal_braid', 'ضفيرة'],
];

const OUTFIT_OPTIONS: Array<[OutfitStyle, string]> = [
  ['shadow_hunter', 'صياد الظل'],
  ['royal_gown', 'فستان ملكي'],
  ['aura_mage', 'ساحر الهالة'],
  ['fortress_knight', 'فارس الحصن'],
  ['rune_ranger', 'قناص الرونية'],
  ['cyber_ronin', 'رونين سايبر'],
  ['celestial_valkyrie', 'فالكيري'],
  ['crimson_shogun', 'شوغون'],
  ['astral_scholar', 'فلكي'],
];

const TOP_OPTIONS: Array<[TopStyle, string]> = [
  ['tunic', 'سترة صياد'],
  ['shirt', 'قميص كلاسيكي'],
  ['combat_vest', 'صدرية قتالية'],
  ['mage_bodice', 'كورسيه ملكي'],
  ['cyber_inner', 'قميص سايبر'],
  ['kimono_top', 'كيمونو محارب'],
];

const BOTTOM_OPTIONS: Array<[BottomStyle, string]> = [
  ['trousers', 'سروال مفصّل'],
  ['cargo_pants', 'سروال تكتيكي'],
  ['royal_dress', 'فستان متعدد الطبقات'],
  ['pleated_skirt', 'تنورة بطيات'],
  ['scholar_skirt', 'تنورة طويلة'],
  ['armored_greaves', 'سروال مدرّع'],
];

const OUTERWEAR_OPTIONS: Array<[OuterwearStyle, string]> = [
  ['none', 'بدون غطاء'],
  ['tactical_coat', 'معطف تكتيكي'],
  ['long_coat', 'معطف طويل'],
  ['cropped_jacket', 'هودي / سترة قصيرة'],
  ['shogun_haori', 'معطف شوغون'],
  ['shoulder_cape', 'عباءة كتف'],
];

const FOOTWEAR_OPTIONS: Array<[FootwearStyle, string]> = [
  ['combat_boots', 'حذاء قتالي'],
  ['armored_boots', 'حذاء مدرّع'],
  ['tech_sneakers', 'حذاء رياضي'],
  ['tall_boots', 'حذاء طويل'],
];

const EYEWEAR_OPTIONS: Array<[EyewearStyle, string]> = [
  ['none', 'بدون'],
  ['round_glasses', 'نظارة دائرية'],
  ['tactical_glasses', 'نظارة تكتيكية'],
  ['visor_mask', 'قناع طيفي'],
];

const HEADWEAR_OPTIONS: Array<[HeadwearStyle, string]> = [
  ['none', 'بدون'],
  ['beret_hat', 'قبعة بيريه'],
  ['hunter_cap', 'قبعة صياد'],
  ['wizard_hat', 'قبعة الساحر'],
  ['royal_tiara', 'تاج ملكي'],
  ['halo_crown', 'هالة ضوئية'],
  ['oni_horns', 'قرون أسطورية'],
];

const WAIST_OPTIONS: Array<[WaistAccessoryStyle, string]> = [
  ['belt_pouches', 'حزام وجيوب'],
  ['ornate_obi', 'وشاح وفيونكة'],
  ['knight_tassets', 'دروع خصر'],
  ['none', 'بدون'],
];

const BACK_ACCESSORY_OPTIONS: Array<[AccessoryStyle, string]> = [
  ['dark_scarf', 'وشاح عنق'],
  ['hunter_cloak', 'عباءة صيد'],
  ['explorer_pack', 'حقيبة مستكشف'],
  ['pauldrons', 'دروع أكتاف'],
  ['energy_wings', 'أجنحة طاقة'],
  ['floating_orbs', 'كرات أثيرية'],
  ['none', 'بدون'],
];

const WEAPON_OPTIONS: Array<[WeaponStyle, string]> = [
  ['dual_daggers', 'خناجر'],
  ['aura_staff', 'عصا هالة'],
  ['golden_spear', 'رمح ذهبي'],
  ['rune_bow', 'قوس الرونية'],
  ['katana_blade', 'سيف كاتانا'],
  ['twin_chakrams', 'شاكرام'],
  ['greatsword', 'سيف عظيم'],
  ['none', 'بدون سلاح'],
];

const ANIMATION_OPTIONS: Array<{ id: CharacterAnimState; label: string; desc: string }> = [
  { id: 'idle', label: 'الوقوف (Idle)', desc: 'وقفة متوازنة وتنفس طبيعي' },
  { id: 'walk', label: 'المشي (Walk)', desc: 'خطوة متزنة مع تأرجح الذراعين والملابس' },
  { id: 'run', label: 'الجري (Run)', desc: 'اندفاع سريع وتمايل الشعر والعباءة' },
  { id: 'jump', label: 'القفز (Jump)', desc: 'وضعية الانطلاق في الهواء' },
  { id: 'land', label: 'الهبوط (Land)', desc: 'امتصاص الصدمة وثبات القدمين' },
  { id: 'sit', label: 'الجلوس (Sit)', desc: 'اختبار ثني الركبتين دون اختراق الملابس' },
  { id: 'crouch', label: 'الانحناء (Crouch)', desc: 'وضعية التسلل مع ثبات القدمين على الأرض' },
];

// Matches Image 2 left-rail section order + Body section
const SECTION_ITEMS: Array<{
  id: StudioSection;
  label: string;
  icon: typeof User;
}> = [
  { id: 'character', label: 'الشخصية', icon: User },
  { id: 'clothing', label: 'الملابس', icon: Shirt },
  { id: 'hair', label: 'الشعر', icon: Scissors },
  { id: 'face', label: 'الوجه', icon: Smile },
  { id: 'accessories', label: 'الإكسسوارات', icon: Sparkles },
  { id: 'colors', label: 'الألوان', icon: Palette },
  { id: 'body', label: 'الجسم', icon: Sliders },
  { id: 'animations', label: 'الحركات', icon: Play },
];

export function CharacterStudioEditor({
  initialCharacter,
  initialTab,
  onSaveAndActivate,
  onEnterWorldWithCharacter,
  onAssetPackInstalled,
  onDeleteCharacter,
  onBack,
}: CharacterStudioEditorProps) {
  const initialMapped = mapInitialTab(initialTab);
  const [draft, setDraft] = useState<KarinCharacterConfig>(() =>
    resolveCharacterConfig(initialCharacter),
  );
  const [rosterCharacters, setRosterCharacters] = useState<KarinCharacterConfig[]>(() =>
    loadAllKarinCharacters(),
  );
  const [activeSection, setActiveSection] = useState<StudioSection>(initialMapped.section);
  const [showAssetCatalog, setShowAssetCatalog] = useState<boolean>(
    initialMapped.showCatalog,
  );
  const [clothingSubTab, setClothingSubTab] = useState<ClothingSubTab>('sets');
  const [assetFilter, setAssetFilter] = useState<StudioAssetCategory | 'all'>('all');
  const [installedIds, setInstalledIds] = useState<string[]>(() =>
    loadInstalledStudioAssetIds(),
  );
  const [previewAnim, setPreviewAnim] = useState<CharacterAnimState>('idle');
  const [motionBarOpen, setMotionBarOpen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(true);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraViewPreset>('front');
  const [isExporting, setIsExporting] = useState(false);
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isFetchingVrmSample, setIsFetchingVrmSample] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [activeVrmMeta, setActiveVrmMeta] = useState<{
    name: string;
    availableEmotions: VrmEmotionKey[];
    activeEmotion: VrmEmotionKey;
    materials: VrmMaterialInfo[];
  } | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const inspectorScrollRef = useRef<HTMLDivElement | null>(null);
  const animatorRef = useRef<CharacterAnimator | null>(null);
  const activeVrmAssetRef = useRef<{
    setEmotion: (e: VrmEmotionKey) => void;
  } | null>(null);
  const characterHolderRef = useRef<THREE.Group | null>(null);
  const previewAnimRef = useRef<CharacterAnimState>('idle');
  const autoRotateRef = useRef(false);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  previewAnimRef.current = previewAnim;
  autoRotateRef.current = autoRotate;

  // Always reset inspector scroll to top when switching sections so active content is immediately visible
  useEffect(() => {
    if (inspectorScrollRef.current) {
      inspectorScrollRef.current.scrollTop = 0;
    }
  }, [activeSection, showAssetCatalog]);

  const resolved = resolveCharacterConfig(draft);

  // 1. Mount Studio WebGL Stage with Royal Indigo Backdrop & Glowing Violet/Cyan Pedestal
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#13102b');
    scene.fog = new THREE.FogExp2('#13102b', 0.035);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    camera.position.set(0.0, 1.02, 4.18);
    cameraRef.current = camera;

    const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
    const { renderer, isSoftwareGl } = studio;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.94, 0);
    controls.enablePan = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.autoRotateSpeed = 1.65;
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Calibrated Anime Studio 3-Point Lighting (rich skin volume + soft violet bounce + cyan rim)
    const hemi = new THREE.HemisphereLight('#c4c9ff', '#1c153c', 0.52);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2de', 1.18);
    keyLight.position.set(2.8, 4.4, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#a5b4fc', 0.36);
    fillLight.position.set(-3.2, 2.2, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.88);
    rimLight.position.set(-2.2, 3.2, -3.5);
    scene.add(rimLight);

    // Seamless radial-fade stage floor + Glowing Dual-Ring Neon Pedestal
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 256;
    floorCanvas.height = 256;
    const fCtx = floorCanvas.getContext('2d');
    if (fCtx) {
      const fGrad = fCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
      fGrad.addColorStop(0, '#241b4e');
      fGrad.addColorStop(0.32, '#1a143a');
      fGrad.addColorStop(0.72, '#14102d');
      fGrad.addColorStop(1, '#13102b');
      fCtx.fillStyle = fGrad;
      fCtx.fillRect(0, 0, 256, 256);
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.colorSpace = THREE.SRGBColorSpace;

    const pedestalGroup = new THREE.Group();
    const studioFloor = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 48),
      new THREE.MeshBasicMaterial({
        map: floorTex,
      }),
    );
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = -0.11;
    pedestalGroup.add(studioFloor);

    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.16, 1.32, 0.11, 56),
      new THREE.MeshStandardMaterial({
        color: '#19143a',
        roughness: 0.32,
        metalness: 0.55,
      }),
    );
    baseDisc.position.y = -0.055;
    baseDisc.receiveShadow = true;
    pedestalGroup.add(baseDisc);

    // Outer neon violet ring
    const outerNeonRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.022, 12, 72),
      new THREE.MeshStandardMaterial({
        color: '#8b5cf6',
        emissive: '#7c3aed',
        emissiveIntensity: 1.9,
        roughness: 0.2,
      }),
    );
    outerNeonRing.rotation.x = Math.PI / 2;
    outerNeonRing.position.y = 0.008;
    pedestalGroup.add(outerNeonRing);

    // Inner bright cyan-blue neon ring
    const innerNeonRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.015, 10, 64),
      new THREE.MeshStandardMaterial({
        color: '#60a5fa',
        emissive: '#38bdf8',
        emissiveIntensity: 1.7,
        roughness: 0.2,
      }),
    );
    innerNeonRing.rotation.x = Math.PI / 2;
    innerNeonRing.position.y = 0.006;
    pedestalGroup.add(innerNeonRing);

    // Soft glowing center disc aura
    const centerAura = new THREE.Mesh(
      new THREE.CircleGeometry(0.82, 48),
      new THREE.MeshBasicMaterial({
        color: '#4c1d95',
        transparent: true,
        opacity: 0.24,
      }),
    );
    centerAura.rotation.x = -Math.PI / 2;
    centerAura.position.y = 0.004;
    pedestalGroup.add(centerAura);

    // Subtle vertical stage halo behind character
    const stageHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.012, 8, 64),
      new THREE.MeshBasicMaterial({
        color: '#6d5dfc',
        transparent: true,
        opacity: 0.26,
      }),
    );
    stageHalo.position.set(0, 1.05, -1.75);
    pedestalGroup.add(stageHalo);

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

      controls.autoRotate = autoRotateRef.current && !isSoftwareGl;

      const goal = cameraGoalRef.current;
      if (goal) {
        if (isSoftwareGl) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          cameraGoalRef.current = null;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 14, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 14, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 14, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 14, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 14, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 14, dt);

          if (
            camera.position.distanceToSquared(goal.pos) < 0.0008 &&
            controls.target.distanceToSquared(goal.target) < 0.0008
          ) {
            cameraGoalRef.current = null;
          }
        }
      }

      controls.update();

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
      controls.removeEventListener('start', onControlStart);
      window.removeEventListener('resize', handleResize);
      resizeObs?.disconnect();
      controls.dispose();
      disposeObject3D(scene);
      studio.dispose();
      characterHolderRef.current = null;
      animatorRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  // 2. Live rebuild of SkinnedMesh character whenever draft updates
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
      animator.update(0.016, 0, 0);
      animatorRef.current = animator;
      if (asset.vrm && asset.vrmExpression) {
        const expr = asset.vrmExpression;
        activeVrmAssetRef.current = {
          setEmotion: (e) => expr.setEmotion(e),
        };
        setActiveVrmMeta({
          name: asset.vrmMetaName || draft.customModelName || 'VRM Avatar',
          availableEmotions: expr.getAvailableEmotions(),
          activeEmotion: expr.getEmotion(),
          materials: asset.vrmMaterials ?? [],
        });
      } else {
        activeVrmAssetRef.current = null;
        setActiveVrmMeta(null);
      }
      setIsLoadingModel(false);
    });

    return () => {
      cancelled = true;
    };
  }, [draft]);

  // 3. Sync animation pose immediately
  useEffect(() => {
    if (animatorRef.current) {
      if (previewAnim === 'land') {
        animatorRef.current.triggerLanding();
      } else {
        animatorRef.current.setState(previewAnim);
      }
    }
  }, [previewAnim]);

  const setCameraPreset = (preset: CameraViewPreset) => {
    setActiveCameraPreset(preset);
    const scaleH = resolved.heightScale;
    const midY = 0.91 * scaleH;
    const faceY = 1.62 * scaleH;

    if (preset === 'front' || preset === 'full') {
      cameraGoalRef.current = {
        pos: new THREE.Vector3(0, midY + 0.08, 4.18 * scaleH),
        target: new THREE.Vector3(0, midY, 0),
      };
    } else if (preset === 'side') {
      cameraGoalRef.current = {
        pos: new THREE.Vector3(4.1 * scaleH, midY + 0.08, 0.2),
        target: new THREE.Vector3(0, midY, 0),
      };
    } else if (preset === 'back') {
      cameraGoalRef.current = {
        pos: new THREE.Vector3(0, midY + 0.1, -4.18 * scaleH),
        target: new THREE.Vector3(0, midY, 0),
      };
    } else if (preset === 'face') {
      cameraGoalRef.current = {
        pos: new THREE.Vector3(0.06, faceY + 0.02, 1.48),
        target: new THREE.Vector3(0, faceY, 0),
      };
    }
  };

  // Left/Right orbit arrows around character like Image 2
  const handleTurnStep = (angleDelta: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const offset = cam.position.clone().sub(ctrl.target);
    const cos = Math.cos(angleDelta);
    const sin = Math.sin(angleDelta);
    const nextX = offset.x * cos - offset.z * sin;
    const nextZ = offset.x * sin + offset.z * cos;
    offset.x = nextX;
    offset.z = nextZ;
    cameraGoalRef.current = {
      pos: ctrl.target.clone().add(offset),
      target: ctrl.target.clone(),
    };
  };

  const handleZoomStep = (delta: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const offset = cam.position.clone().sub(ctrl.target);
    const dist = THREE.MathUtils.clamp(offset.length() + delta, 1.4, 6.2);
    offset.setLength(dist);
    cameraGoalRef.current = {
      pos: ctrl.target.clone().add(offset),
      target: ctrl.target.clone(),
    };
  };

  const updateField = <K extends keyof KarinCharacterConfig>(
    key: K,
    value: KarinCharacterConfig[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setStatusNotice(null);
  };

  const applyFullOutfitPreset = (style: OutfitStyle) => {
    const parts = deriveClothingPartsFromOutfit(style);
    setDraft((prev) => ({
      ...prev,
      outfitStyle: style,
      topStyle: parts.topStyle,
      bottomStyle: parts.bottomStyle,
      outerwearStyle: parts.outerwearStyle,
      footwearStyle: parts.footwearStyle,
      waistAccessory: parts.waistAccessory,
    }));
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
        setRosterCharacters(loadAllKarinCharacters());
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

  const handleLoadCharacterStudioPreset = async (
    preset: CharacterStudioPresetManifest,
  ) => {
    setIsFetchingVrmSample(preset.id);
    setStatusNotice(`جاري تحميل نموذج ${preset.nameAr} من مستودع M3-org/CharacterStudio...`);
    try {
      const { buffer, fileName } = await fetchCharacterStudioSampleVrm(preset);
      const modelId = `vrm_cs_${preset.id}_${Date.now()}`;
      await saveOfflineModelBinary(modelId, buffer);
      setDraft((prev) => ({
        ...prev,
        customModelId: modelId,
        customModelName: fileName,
      }));
      setStatusNotice(`تم تحميل نموذج VRM الحقيقي: ${preset.nameAr}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
      setStatusNotice(`تعذر تحميل النموذج من GitHub: ${msg}`);
    } finally {
      setIsFetchingVrmSample(null);
    }
  };

  const handleSetVrmEmotion = (emotion: VrmEmotionKey) => {
    if (!activeVrmAssetRef.current) return;
    activeVrmAssetRef.current.setEmotion(emotion);
    setActiveVrmMeta((prev) => (prev ? { ...prev, activeEmotion: emotion } : null));
  };

  const handleClearCustomModel = () => {
    setDraft((prev) => ({
      ...prev,
      customModelId: undefined,
      customModelName: undefined,
    }));
    setStatusNotice('تمت العودة إلى مجسم KARINS القابل للتخصيص الكامل.');
  };

  const applyStudioItemToDraft = (item: StudioAssetPackItem) => {
    if (item.characterPreset) {
      setDraft(resolveCharacterConfig(item.characterPreset));
      setStatusNotice(`تم تطبيق الشخصية "${item.characterPreset.nameAr}" على المعاينة.`);
      return;
    }
    if (item.outfitStyle) {
      const parts = deriveClothingPartsFromOutfit(item.outfitStyle);
      setDraft((prev) => ({
        ...prev,
        outfitStyle: item.outfitStyle ?? prev.outfitStyle,
        topStyle: parts.topStyle,
        bottomStyle: parts.bottomStyle,
        outerwearStyle: parts.outerwearStyle,
        footwearStyle: parts.footwearStyle,
      }));
    } else {
      setDraft((prev) => ({
        ...prev,
        hairStyle: item.hairStyle ?? prev.hairStyle,
        weaponStyle: item.weaponStyle ?? prev.weaponStyle,
        accessory: item.accessory ?? prev.accessory,
      }));
    }
    setStatusNotice(`تم تطبيق "${item.nameAr}" على شخصيتك.`);
  };

  const handleInstallAndApplyAsset = (item: StudioAssetPackItem) => {
    const nextIds = installStudioAsset(item.id);
    setInstalledIds(nextIds);
    applyStudioItemToDraft(item);
    setRosterCharacters(loadAllKarinCharacters());
    onAssetPackInstalled?.();
  };

  const handleInstallAllAssets = () => {
    const nextIds = installAllStudioAssets();
    setInstalledIds(nextIds);
    setRosterCharacters(loadAllKarinCharacters());
    onAssetPackInstalled?.();
    setStatusNotice('تم تثبيت جميع شخصيات وتسريحات وملابس وإضافات الاستوديو.');
  };

  const handleDownloadAssetGlb = async (item?: StudioAssetPackItem) => {
    setIsExporting(true);
    try {
      if (!item) {
        await exportCharacterAsGlb(draft);
        setStatusNotice(`تم تنزيل ملف 3D (${draft.nameAr}.glb) بنجاح.`);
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
        setStatusNotice(`تم تنزيل ملف 3D (${item.id}.glb).`);
      }
    } catch {
      setStatusNotice('تعذر تصدير ملف GLB حالياً.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveCurrent = () => {
    const cleanName = draft.nameAr.trim() || 'صياد كارين';
    const next: KarinCharacterConfig = { ...draft, nameAr: cleanName };
    setDraft(next);
    onSaveAndActivate(next);
    setRosterCharacters(loadAllKarinCharacters());
    setStatusNotice(`تم حفظ التغييرات للشخصية "${cleanName}" بنجاح.`);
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
    setRosterCharacters(loadAllKarinCharacters());
    setStatusNotice(`تم إنشاء وحفظ الشخصية "${cleanName}".`);
  };

  const handleResetDraft = () => {
    setDraft(resolveCharacterConfig(initialCharacter));
    setPreviewAnim('idle');
    setCameraPreset('front');
    setStatusNotice('تمت إعادة ضبط التعديلات إلى الحالة المحفوظة.');
  };

  const handleEnterWorld = () => {
    const cleanName = draft.nameAr.trim() || 'صياد كارين';
    onEnterWorldWithCharacter({ ...draft, nameAr: cleanName });
  };

  const handleToggleMotionPreview = () => {
    setMotionBarOpen((open) => !open);
    if (previewAnim === 'idle') {
      setPreviewAnim('walk');
    }
  };

  // Visual option thumbnail tile (matches Image 1 checkmark tiles + Image 2 gold active highlight)
  const renderThumbCard = (
    key: string,
    label: string,
    selected: boolean,
    thumbKind: string,
    onClick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`relative flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5c542] ${
        selected
          ? 'border-[#f5c542] bg-[#241c4f] text-[#fce38a] shadow-[0_0_16px_rgba(245,197,66,0.22)]'
          : 'border-[#6d5dfc]/25 bg-[#171336] text-[#e2ddff]/85 hover:border-[#8b5cf6]/65 hover:bg-[#1e1846] hover:text-white'
      }`}
    >
      {selected && (
        <span className="absolute top-1 left-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#f5c542] text-[#090818]">
          <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
        </span>
      )}
      <StudioOptionThumbnail
        kind={thumbKind}
        accent={resolved.accentColor}
        secondary={resolved.eyeColor}
      />
      <span className="w-full truncate text-[11px] font-bold">{label}</span>
    </button>
  );

  // VRoid-style Parametric Slider row (Image 1 precision sliders)
  const renderParamSlider = (
    key: string,
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    displayText: string,
    onChange: (nextVal: number) => void,
  ) => (
    <label key={key} className="block space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[#e5e1ff]/90">{label}</span>
        <span className="rounded bg-[#0d0a20] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#fce38a]">
          {displayText}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-[#f5c542]"
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#271d59_0%,#14102f_58%,#090818_100%)] text-white">
      {/* Studio Top Bar matching KARIN STUDIO header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#6d5dfc]/25 bg-[#0d0b22]/95 px-3 py-2 sm:px-5">
        {/* Brand Emblem */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#f5c542]/50 bg-gradient-to-br from-[#f5c542]/25 to-[#7c3aed]/25 text-[#f5c542]">
              <Star className="h-4 w-4 fill-current" aria-hidden="true" />
            </span>
            <span className="font-display-karins text-base font-extrabold tracking-[0.14em] text-[#fce38a] sm:text-lg">
              KARIN STUDIO
            </span>
          </div>
          <span className="hidden text-xs text-white/30 sm:inline">|</span>
          <span className="hidden rounded-lg border border-[#6d5dfc]/35 bg-[#171336] px-2.5 py-1 text-xs font-bold text-[#e5e1ff] sm:inline-block">
            {draft.nameAr || 'بدون اسم'}
          </span>
        </div>

        {/* Utility & Navigation Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSection('character');
              setShowAssetCatalog((s) => !s);
            }}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              showAssetCatalog
                ? 'border-[#f5c542] bg-[#f5c542] text-[#0b0918]'
                : 'border-[#6d5dfc]/35 bg-[#171336] text-[#e5e1ff] hover:border-[#f5c542]/65'
            }`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">أصول الاستوديو</span>
          </button>

          <button
            type="button"
            onClick={handleResetDraft}
            title="إعادة ضبط التعديلات"
            className="inline-flex items-center gap-1 rounded-xl border border-[#6d5dfc]/35 bg-[#171336] px-2.5 py-1.5 text-xs font-bold text-[#e5e1ff] hover:border-[#f5c542] hover:text-[#fce38a] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">إعادة ضبط</span>
          </button>

          <button
            type="button"
            onClick={() => setPreviewMode((m) => !m)}
            aria-pressed={previewMode}
            title="وضع المعاينة الكاملة"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              previewMode
                ? 'border-[#f5c542] bg-[#f5c542] text-[#0b0918]'
                : 'border-[#6d5dfc]/35 bg-[#171336] text-[#e5e1ff] hover:border-[#f5c542]/65'
            }`}
          >
            {previewMode ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">معاينة</span>
          </button>

          <button
            type="button"
            onClick={handleEnterWorld}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#8b5cf6] to-[#6d28d9] px-3 py-1.5 text-xs font-extrabold text-white shadow-[0_0_16px_rgba(124,58,237,0.4)] hover:brightness-110 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span className="hidden sm:inline">تجربة حرة</span>
            <span className="sm:hidden">تجربة</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            title="العودة لاختيار الشخصيات"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#6d5dfc]/40 bg-[#171336] px-2.5 py-1.5 text-xs font-bold text-[#fce38a] hover:border-[#f5c542] whitespace-nowrap shrink-0"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span className="hidden xl:inline">الشخصيات</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column KARIN Studio Workspace */}
      <div className="relative flex min-h-0 flex-1 flex-col gap-3 p-2 sm:p-3 lg:flex-row">
        {/* COLUMN 1: Left/Start Category Navigation Rail (Matches Image 2 Sidebar) */}
        {!previewMode && (
          <nav
            aria-label="أقسام التخصيص"
            className="order-2 hidden w-44 shrink-0 flex-col gap-1.5 overflow-y-auto rounded-2xl border border-[#6d5dfc]/35 bg-[#12102c]/95 p-2 shadow-[0_12px_36px_rgba(4,3,15,0.65)] lg:order-1 lg:flex xl:w-48"
          >
            {SECTION_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveSection(id);
                    setShowAssetCatalog(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5c542] ${
                    active
                      ? 'border-[#f5c542] bg-gradient-to-l from-[#f5c542]/28 to-[#d4af37]/8 text-[#fce38a] shadow-[0_0_14px_rgba(245,197,66,0.2)]'
                      : 'border-transparent bg-transparent text-[#d5d0ff]/80 hover:border-[#6d5dfc]/35 hover:bg-[#1a1640] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-[#f5c542]' : 'text-[#9d96e8]'}`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold">{label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* COLUMN 2: Center 3D Character Stage (Neon Pedestal + < > Turn Arrows + عرض من Bar) */}
        <main className="relative order-1 min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#6d5dfc]/30 bg-[#13102b] lg:order-2">
          <div ref={viewportRef} className="h-full w-full" />

          {/* Top-Left Zoom & Auto-Rotate Mini Pill */}
          <div className="absolute top-3 left-3 flex items-center gap-1 rounded-xl border border-[#6d5dfc]/35 bg-[#12102c]/90 p-1">
            <button
              type="button"
              aria-label="تقريب الكاميرا"
              onClick={() => handleZoomStep(-0.65)}
              className="rounded-lg p-1.5 text-[#d5d0ff] hover:bg-[#1f1a48] hover:text-[#fce38a]"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="تبعيد الكاميرا"
              onClick={() => handleZoomStep(0.65)}
              className="rounded-lg p-1.5 text-[#d5d0ff] hover:bg-[#1f1a48] hover:text-[#fce38a]"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="تدوير العرض تلقائياً"
              aria-pressed={autoRotate}
              onClick={() => setAutoRotate((r) => !r)}
              className={`rounded-lg p-1.5 transition-colors ${
                autoRotate
                  ? 'bg-[#f5c542] text-[#0b0918]'
                  : 'text-[#d5d0ff] hover:bg-[#1f1a48] hover:text-[#fce38a]'
              }`}
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="إظهار الجسم كاملاً"
              onClick={() => setCameraPreset('full')}
              className="rounded-lg p-1.5 text-[#d5d0ff] hover:bg-[#1f1a48] hover:text-[#fce38a]"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {isLoadingModel && (
            <div className="pointer-events-none absolute top-3 right-3 rounded-xl border border-[#f5c542]/45 bg-[#12102c]/95 px-3 py-1.5 text-xs font-bold text-[#fce38a]">
              جاري تجهيز المجسم...
            </div>
          )}

          {/* Flanking < and > 3D Rotation Arrows like Image 2 */}
          <button
            type="button"
            aria-label="تدوير لليسار"
            onClick={() => handleTurnStep(-Math.PI / 4)}
            className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full border border-[#6d5dfc]/40 bg-[#151233]/90 p-2 text-[#e5e1ff] hover:border-[#f5c542] hover:text-[#fce38a]"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="تدوير لليمين"
            onClick={() => handleTurnStep(Math.PI / 4)}
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full border border-[#6d5dfc]/40 bg-[#151233]/90 p-2 text-[#e5e1ff] hover:border-[#f5c542] hover:text-[#fce38a]"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>

          {statusNotice && (
            <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 rounded-xl border border-[#f5c542]/55 bg-[#12102c]/95 px-4 py-1.5 text-xs font-bold text-[#fce38a] shadow-lg">
              {statusNotice}
            </div>
          )}

          {/* Optional Floating Motion Strip toggled by "معاينة الحركة ▶" */}
          {motionBarOpen && (
            <div className="absolute inset-x-0 bottom-16 flex justify-center px-3">
              <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-[#8b5cf6]/45 bg-[#12102c]/95 p-1.5 shadow-lg">
                {(
                  [
                    ['idle', 'سكون'],
                    ['walk', 'مشي'],
                    ['run', 'جري'],
                    ['jump', 'قفز'],
                    ['sit', 'جلوس'],
                    ['crouch', 'انحناء'],
                  ] as Array<[CharacterAnimState, string]>
                ).map(([animKey, label]) => (
                  <button
                    key={animKey}
                    type="button"
                    onClick={() => setPreviewAnim(animKey)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      previewAnim === animKey
                        ? 'bg-[#8b5cf6] text-white'
                        : 'text-[#d5d0ff] hover:bg-[#1f1a48]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bottom "عرض من:" Camera View Selector Card matching Image 2 */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex items-center justify-center px-2 sm:px-3">
            <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-[#6d5dfc]/40 bg-[#12102c]/95 px-2.5 py-1.5 shadow-[0_8px_24px_rgba(4,3,15,0.6)] sm:gap-1.5 sm:px-3">
              <span className="hidden pl-1 text-[11px] font-bold text-[#c7c0ff] sm:inline whitespace-nowrap">
                عرض من:
              </span>
              {(
                [
                  ['front', 'أمام'],
                  ['side', 'جانب'],
                  ['back', 'خلف'],
                  ['face', 'الوجه'],
                  ['full', 'كامل'],
                ] as Array<[CameraViewPreset, string]>
              ).map(([camKey, label]) => (
                <button
                  key={camKey}
                  type="button"
                  onClick={() => setCameraPreset(camKey)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition-all whitespace-nowrap shrink-0 sm:px-3 sm:text-xs ${
                    activeCameraPreset === camKey
                      ? 'bg-gradient-to-b from-[#fcd34d] to-[#d99b1e] text-[#090818] shadow-[0_0_12px_rgba(245,197,66,0.35)]'
                      : 'border border-[#6d5dfc]/30 bg-[#19153c] text-[#e5e1ff]/85 hover:border-[#f5c542]/60 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </main>

        {/* COLUMN 3: Right/End Inspector Stack (Presets + Customize + Dual CTA Row) */}
        {!previewMode && (
          <aside
            aria-label="لوحة التعديل والخصائص"
            className={`order-3 flex shrink-0 flex-col gap-2.5 lg:w-[390px] xl:w-[425px] ${
              mobilePanelOpen ? 'h-[47vh] lg:h-full' : 'h-12 lg:h-full'
            }`}
          >
            {/* Mobile Drawer Collapse Header + Quick Mobile Section Pills */}
            <div className="flex shrink-0 flex-col rounded-xl border border-[#6d5dfc]/35 bg-[#12102c] lg:hidden">
              <button
                type="button"
                onClick={() => setMobilePanelOpen((o) => !o)}
                className="flex h-11 items-center justify-between px-3.5 text-xs font-bold text-[#fce38a]"
              >
                <span>
                  تعديل الشكل · {SECTION_ITEMS.find((s) => s.id === activeSection)?.label}
                </span>
                {mobilePanelOpen ? (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              {mobilePanelOpen && (
                <div className="flex gap-1 overflow-x-auto border-t border-[#6d5dfc]/20 px-2 py-1.5">
                  {SECTION_ITEMS.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveSection(id);
                        setShowAssetCatalog(false);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 ${
                        activeSection === id
                          ? 'bg-[#f5c542] text-[#090818]'
                          : 'bg-[#1a1640] text-[#d5d0ff]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div
              className={`min-h-0 flex-1 flex-col gap-2.5 ${
                mobilePanelOpen ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {/* CLEAN SINGLE-SECTION PANEL: Only the active section renders; others vanish completely */}
              <div
                ref={inspectorScrollRef}
                className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-[#6d5dfc]/35 bg-[#12102c]/95 p-3.5 shadow-[0_10px_30px_rgba(4,3,15,0.55)]"
              >
                {/* 1. CHARACTER, PRESETS, STUDIO ASSETS & REAL M3-ORG CHARACTERSTUDIO VRM */}
                {activeSection === 'character' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[#6d5dfc]/25 pb-2">
                      <h3 className="text-sm font-extrabold text-[#fce38a]">
                        {showAssetCatalog ? 'أصول الاستوديو القابلة للتنزيل' : 'الشخصية ونماذج VRM'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAssetCatalog((s) => !s)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          showAssetCatalog
                            ? 'bg-[#f5c542] text-[#090818]'
                            : 'border border-[#6d5dfc]/45 bg-[#1a1640] text-[#fce38a]'
                        }`}
                      >
                        {showAssetCatalog ? 'العودة للشخصية' : 'متجر الأصول'}
                      </button>
                    </div>

                    {showAssetCatalog ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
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
                                className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                                  assetFilter === cat
                                    ? 'bg-[#f5c542] text-[#090818]'
                                    : 'bg-[#171336] text-[#d5d0ff]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={handleInstallAllAssets}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#f5c542]/50 bg-[#1a1640] px-2 py-1 text-[11px] font-bold text-[#fce38a]"
                          >
                            <PackagePlus className="h-3 w-3" aria-hidden="true" />
                            <span>تثبيت الكل</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          {STUDIO_ASSET_CATALOG.filter(
                            (item) => assetFilter === 'all' || item.category === assetFilter,
                          ).map((item) => {
                            const installed = installedIds.includes(item.id);
                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#6d5dfc]/25 bg-[#171336] p-2.5"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                                      style={{ backgroundColor: item.badgeColor }}
                                    />
                                    <span className="truncate text-xs font-bold text-white">
                                      {item.nameAr}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[#c4bfff]/65">
                                    {item.descriptionAr}
                                  </p>
                                </div>
                                <div className="flex shrink-0 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleInstallAndApplyAsset(item)}
                                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                      installed
                                        ? 'border border-[#f5c542]/45 bg-[#241c50] text-[#fce38a]'
                                        : 'bg-[#f5c542] text-[#090818]'
                                    }`}
                                  >
                                    {installed ? 'تطبيق' : 'تنزيل'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isExporting}
                                    onClick={() => void handleDownloadAssetGlb(item)}
                                    className="rounded-lg border border-[#6d5dfc]/35 px-2 py-1 text-[11px] font-bold text-[#d5d0ff] hover:border-[#f5c542]"
                                  >
                                    GLB
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Preset Character Roster lives ONLY inside the Character tab */}
                        <div className="space-y-2">
                          <span className="block text-xs font-bold text-[#d5d0ff]">
                            الشخصيات الجاهزة
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            {rosterCharacters.slice(0, 6).map((c) => {
                              const isCurrent = draft.id === c.id && !draft.customModelId;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setDraft(resolveCharacterConfig(c))}
                                  className={`group flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-all ${
                                    isCurrent
                                      ? 'border-[#f5c542] bg-[#241c50] shadow-[0_0_16px_rgba(245,197,66,0.28)]'
                                      : 'border-[#6d5dfc]/30 bg-[#171336] hover:border-[#8b5cf6]'
                                  }`}
                                >
                                  <CharacterPortraitAvatar
                                    character={c}
                                    sizeClass="h-14 w-full rounded-lg"
                                  />
                                  <span
                                    className={`w-full truncate text-center text-[11px] font-bold ${
                                      isCurrent ? 'text-[#fce38a]' : 'text-[#d5d0ff]'
                                    }`}
                                  >
                                    {c.nameAr}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Real M3-org/CharacterStudio (@pixiv/three-vrm) Integration Panel */}
                        <div className="space-y-2.5 rounded-xl border border-[#8b5cf6]/40 bg-[#16113a] p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-[#fce38a]">
                              محرك VRM (M3-org/CharacterStudio)
                            </span>
                            {draft.customModelId && (
                              <button
                                type="button"
                                onClick={handleClearCustomModel}
                                className="rounded-md bg-[#2a1d4f] px-2 py-0.5 text-[10px] font-bold text-[#fca5a5] hover:bg-[#3a2568]"
                              >
                                إزالة النموذج
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] leading-relaxed text-[#c4bfff]/80">
                            النماذج الثلاثة الكاملة بالملابس مدمجة محلياً داخل التطبيق وتعمل بدون إنترنت، مع دعم التعبيرات والرمش وتلوين الخامات أو استيراد ملف .vrm/.glb خاص بك.
                          </p>
                          <div className="grid grid-cols-1 gap-1.5">
                            {CHARACTER_STUDIO_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                disabled={isFetchingVrmSample !== null}
                                onClick={() => void handleLoadCharacterStudioPreset(preset)}
                                className="flex items-center justify-between rounded-lg border border-[#6d5dfc]/35 bg-[#1b1544] px-2.5 py-2 text-right transition-colors hover:border-[#f5c542]"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white">{preset.nameAr}</div>
                                  <div className="truncate text-[10px] text-[#b4aef0]">
                                    {preset.nameEn} · VRM
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-md bg-[#f5c542] px-2 py-1 text-[10px] font-extrabold text-[#090818]">
                                  {isFetchingVrmSample === preset.id ? 'جاري التحميل...' : 'تحميل'}
                                </span>
                              </button>
                            ))}
                          </div>

                          {/* Active VRM Expression & Material Controls */}
                          {activeVrmMeta && (
                            <div className="space-y-2.5 border-t border-[#6d5dfc]/25 pt-2.5">
                              <div className="text-[11px] font-bold text-[#6ee7b7]">
                                النشط: {activeVrmMeta.name}
                              </div>
                              {activeVrmMeta.availableEmotions.length > 1 && (
                                <div className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#d5d0ff]">
                                    تعبيرات الوجه (VRM Expressions)
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {activeVrmMeta.availableEmotions.map((em) => (
                                      <button
                                        key={em}
                                        type="button"
                                        onClick={() => handleSetVrmEmotion(em)}
                                        className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                                          activeVrmMeta.activeEmotion === em
                                            ? 'bg-[#f5c542] text-[#090818]'
                                            : 'bg-[#221b52] text-[#e5e1ff]'
                                        }`}
                                      >
                                        {em}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {activeVrmMeta.materials.length > 0 && (
                                <div className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#d5d0ff]">
                                    خامات النموذج ({activeVrmMeta.materials.length})
                                  </span>
                                  <div className="max-h-28 space-y-1 overflow-y-auto pl-1">
                                    {activeVrmMeta.materials.slice(0, 10).map((matInfo) => (
                                      <label
                                        key={matInfo.id}
                                        className="flex items-center justify-between gap-2 rounded-lg bg-[#120e2e] px-2 py-1 text-[10px]"
                                      >
                                        <span className="truncate text-[#e5e1ff]">{matInfo.name}</span>
                                        <input
                                          type="color"
                                          defaultValue={matInfo.color}
                                          onChange={(ev) =>
                                            applyVrmMaterialTint(matInfo.material, ev.target.value)
                                          }
                                          className="h-5 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                                        />
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Name, Role, Saved Characters & VRM/GLB Import-Export */}
                        <div className="grid grid-cols-2 gap-2 border-t border-[#6d5dfc]/20 pt-3">
                          <label className="space-y-1 text-xs">
                            <span className="block text-[#c4bfff]">الاسم</span>
                            <input
                              type="text"
                              maxLength={24}
                              value={draft.nameAr}
                              onChange={(e) => updateField('nameAr', e.target.value)}
                              className="w-full rounded-xl border border-[#6d5dfc]/35 bg-[#171336] px-2.5 py-1.5 text-xs text-white focus:border-[#f5c542] focus:outline-none"
                            />
                          </label>
                          <label className="space-y-1 text-xs">
                            <span className="block text-[#c4bfff]">الفئة / اللقب</span>
                            <input
                              type="text"
                              maxLength={24}
                              value={draft.roleAr}
                              onChange={(e) => updateField('roleAr', e.target.value)}
                              className="w-full rounded-xl border border-[#6d5dfc]/35 bg-[#171336] px-2.5 py-1.5 text-xs text-white focus:border-[#f5c542] focus:outline-none"
                            />
                          </label>
                        </div>

                        {rosterCharacters.length > 6 && (
                          <div className="space-y-1.5">
                            <span className="block text-xs text-[#c4bfff]">
                              باقي الشخصيات المحفوظة
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              {rosterCharacters.slice(6).map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setDraft(resolveCharacterConfig(c))}
                                  className={`flex items-center gap-2 rounded-xl border p-1.5 text-right ${
                                    draft.id === c.id
                                      ? 'border-[#f5c542] bg-[#241c50] text-[#fce38a]'
                                      : 'border-[#6d5dfc]/25 bg-[#171336] text-[#d5d0ff]'
                                  }`}
                                >
                                  <CharacterPortraitAvatar
                                    character={c}
                                    sizeClass="h-9 w-8 rounded-md shrink-0"
                                  />
                                  <span className="min-w-0 flex-1 truncate text-xs font-bold">
                                    {c.nameAr}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2 border-t border-[#6d5dfc]/20 pt-3">
                          <span className="block text-xs text-[#c4bfff]">
                            استيراد وتصدير النماذج (VRM / GLB / JSON)
                          </span>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".vrm,.glb,.gltf,.json"
                            onChange={handleImportModelFile}
                            className="hidden"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#f5c542]/45 bg-[#171336] px-2.5 py-1.5 text-[11px] font-bold text-[#fce38a]"
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>استيراد ملف</span>
                            </button>
                            <button
                              type="button"
                              disabled={isExporting}
                              onClick={() => void handleDownloadAssetGlb()}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#6d5dfc]/35 bg-[#171336] px-2.5 py-1.5 text-[11px] font-bold text-[#e5e1ff] hover:border-[#f5c542]"
                            >
                              <Download className="h-3.5 w-3.5 text-[#f5c542]" aria-hidden="true" />
                              <span>تصدير GLB</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => exportCharacterAsJson(draft)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#6d5dfc]/35 bg-[#171336] px-2.5 py-1.5 text-[11px] font-bold text-[#e5e1ff] hover:border-[#f5c542]"
                            >
                              <FileJson className="h-3.5 w-3.5 text-[#f5c542]" aria-hidden="true" />
                              <span>JSON</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveAsNew}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#6d5dfc]/35 bg-[#171336] px-2.5 py-1.5 text-[11px] font-bold text-[#e5e1ff] hover:border-[#f5c542]"
                            >
                              <Plus className="h-3.5 w-3.5 text-[#f5c542]" aria-hidden="true" />
                              <span>نسخة جديدة</span>
                            </button>
                            {draft.customModelId && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((p) => ({
                                    ...p,
                                    customModelId: undefined,
                                    customModelName: undefined,
                                  }))
                                }
                                className="rounded-xl border border-red-400/40 px-2 py-1.5 text-[11px] text-red-300"
                              >
                                إزالة النموذج المرفق
                              </button>
                            )}
                            {draft.isCustom && onDeleteCharacter && (
                              <button
                                type="button"
                                onClick={() => onDeleteCharacter(draft.id)}
                                className="inline-flex items-center gap-1 rounded-xl border border-red-400/40 px-2.5 py-1.5 text-[11px] font-bold text-red-300"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>حذف</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* 2. CLOTHING SECTION (Layered Modular Garments + VRoid Garment Parameters) */}
                {activeSection === 'clothing' && (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between border-b border-[#6d5dfc]/25 pb-2">
                      <h3 className="text-sm font-extrabold text-[#fce38a]">الملابس والفساتين</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setAssetFilter('outfit');
                          setShowAssetCatalog(true);
                          setActiveSection('character');
                        }}
                        className="text-[11px] font-bold text-[#a78bfa] hover:text-[#fce38a]"
                      >
                        + تنزيل أزياء
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1 rounded-xl bg-[#171336] p-1">
                      {(
                        [
                          ['sets', 'أطقم'],
                          ['tops', 'قمصان'],
                          ['bottoms', 'فساتين وتنانير'],
                          ['outerwear', 'معاطف'],
                          ['footwear', 'أحذية'],
                        ] as Array<[ClothingSubTab, string]>
                      ).map(([subKey, label]) => (
                        <button
                          key={subKey}
                          type="button"
                          onClick={() => setClothingSubTab(subKey)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                            clothingSubTab === subKey
                              ? 'bg-[#f5c542] text-[#090818]'
                              : 'text-[#d5d0ff]/80 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {clothingSubTab === 'sets' && (
                      <div className="grid grid-cols-3 gap-2">
                        {OUTFIT_OPTIONS.filter(([val]) =>
                          isOutfitInstalled(val, installedIds),
                        ).map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            draft.outfitStyle === val,
                            val === 'royal_gown'
                              ? 'bottom_royal_dress'
                              : `outer_${deriveClothingPartsFromOutfit(val).outerwearStyle}`,
                            () => applyFullOutfitPreset(val),
                          ),
                        )}
                      </div>
                    )}

                    {clothingSubTab === 'tops' && (
                      <div className="grid grid-cols-3 gap-2">
                        {TOP_OPTIONS.map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.topStyle === val,
                            `top_${val}`,
                            () => updateField('topStyle', val),
                          ),
                        )}
                      </div>
                    )}

                    {clothingSubTab === 'bottoms' && (
                      <div className="grid grid-cols-3 gap-2">
                        {BOTTOM_OPTIONS.map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.bottomStyle === val,
                            `bottom_${val}`,
                            () => updateField('bottomStyle', val),
                          ),
                        )}
                      </div>
                    )}

                    {clothingSubTab === 'outerwear' && (
                      <div className="grid grid-cols-3 gap-2">
                        {OUTERWEAR_OPTIONS.map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.outerwearStyle === val,
                            `outer_${val}`,
                            () => updateField('outerwearStyle', val),
                          ),
                        )}
                      </div>
                    )}

                    {clothingSubTab === 'footwear' && (
                      <div className="grid grid-cols-2 gap-2">
                        {FOOTWEAR_OPTIONS.map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.footwearStyle === val,
                            `shoe_${val}`,
                            () => updateField('footwearStyle', val),
                          ),
                        )}
                      </div>
                    )}

                    {/* VRoid-style Garment Parameters (Image 1 right-panel sliders!) */}
                    <div className="space-y-2.5 border-t border-[#6d5dfc]/25 pt-3">
                      <span className="block text-xs font-extrabold text-[#fce38a]">
                        معايير الملابس الدقيقة (Parameters)
                      </span>
                      {renderParamSlider(
                        'skirtFlare',
                        'اتساع التنورة / الحاشية (Skirt Flare)',
                        resolved.skirtFlare,
                        0.72,
                        1.45,
                        0.01,
                        resolved.skirtFlare.toFixed(2),
                        (v) => updateField('skirtFlare', v),
                      )}
                      {renderParamSlider(
                        'skirtLength',
                        'طول التنورة / المعطف (Skirt Length)',
                        resolved.skirtLength,
                        0.75,
                        1.35,
                        0.01,
                        resolved.skirtLength.toFixed(2),
                        (v) => updateField('skirtLength', v),
                      )}
                      {renderParamSlider(
                        'cuffTightness',
                        'اتساع الأكمام (Cuff Tightness)',
                        resolved.cuffTightness,
                        0.8,
                        1.25,
                        0.01,
                        resolved.cuffTightness.toFixed(2),
                        (v) => updateField('cuffTightness', v),
                      )}
                    </div>
                  </div>
                )}

                {/* 3. HAIR SECTION */}
                {activeSection === 'hair' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[#6d5dfc]/25 pb-2">
                      <h3 className="text-sm font-extrabold text-[#fce38a]">تسريحات الشعر والألوان</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setAssetFilter('hair');
                          setShowAssetCatalog(true);
                          setActiveSection('character');
                        }}
                        className="text-[11px] font-bold text-[#a78bfa] hover:text-[#fce38a]"
                      >
                        + تنزيل تسريحات
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {HAIR_OPTIONS.filter(([style]) =>
                        isHairInstalled(style, installedIds),
                      ).map(([style, label]) =>
                        renderThumbCard(
                          style,
                          label,
                          draft.hairStyle === style,
                          `hair_${style}`,
                          () => updateField('hairStyle', style),
                        ),
                      )}
                    </div>

                    <div className="space-y-3 border-t border-[#6d5dfc]/25 pt-3">
                      <div className="space-y-1.5">
                        <span className="block text-xs font-bold text-[#d5d0ff]">لون الشعر</span>
                        <div className="flex flex-wrap items-center gap-2">
                          {HAIR_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`لون شعر ${hex}`}
                              onClick={() => updateField('hairColor', hex)}
                              className={`h-7 w-7 rounded-lg border-2 ${
                                draft.hairColor === hex
                                  ? 'scale-110 border-[#f5c542]'
                                  : 'border-white/25'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <input
                            type="color"
                            value={draft.hairColor}
                            onChange={(e) => updateField('hairColor', e.target.value)}
                            className="h-7 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-bold text-[#d5d0ff]">خصلات الإضاءة</span>
                        <div className="flex flex-wrap items-center gap-2">
                          {EYE_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`لون خصلات ${hex}`}
                              onClick={() => updateField('hairHighlightColor', hex)}
                              className={`h-6 w-6 rounded-lg border-2 ${
                                resolved.hairHighlightColor === hex
                                  ? 'scale-110 border-[#f5c542]'
                                  : 'border-white/25'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <input
                            type="color"
                            value={resolved.hairHighlightColor}
                            onChange={(e) => updateField('hairHighlightColor', e.target.value)}
                            className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. FACE SECTION */}
                {activeSection === 'face' && (
                  <div className="space-y-4">
                    <h3 className="border-b border-[#6d5dfc]/25 pb-2 text-sm font-extrabold text-[#fce38a]">
                      ملامح الوجه الأنمي
                    </h3>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">شكل الوجه والفك</span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ['oval', 'بيضاوي'],
                            ['soft', 'ناعم'],
                            ['sharp', 'حاد'],
                          ] as Array<[FaceShape, string]>
                        ).map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.faceShape === val,
                            `face_${val}`,
                            () => updateField('faceShape', val),
                          ),
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">العينان</span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            ['determined', 'حازمة'],
                            ['gentle', 'ناعمة'],
                            ['mystic', 'سحرية'],
                            ['sharp', 'حادة'],
                          ] as Array<[EyeStyle, string]>
                        ).map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            draft.eyeStyle === val,
                            `eye_${val}`,
                            () => updateField('eyeStyle', val),
                          ),
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">الحواجب</span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            ['arched', 'مقوّسة'],
                            ['straight', 'مستقيمة'],
                            ['bold', 'عريضة'],
                            ['gentle', 'لطيفة'],
                          ] as Array<[EyebrowStyle, string]>
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => updateField('eyebrowStyle', val)}
                            className={`rounded-xl border py-2 text-xs font-bold ${
                              resolved.eyebrowStyle === val
                                ? 'border-[#f5c542] bg-[#241c50] text-[#fce38a]'
                                : 'border-[#6d5dfc]/25 bg-[#171336] text-[#d5d0ff]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <span className="block text-xs font-bold text-[#d5d0ff]">الأنف</span>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              ['delicate', 'رقيق'],
                              ['defined', 'محدّد'],
                              ['anime', 'بسيط'],
                            ] as Array<[NoseStyle, string]>
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => updateField('noseStyle', val)}
                              className={`rounded-lg border py-1.5 text-[11px] font-bold ${
                                resolved.noseStyle === val
                                  ? 'border-[#f5c542] bg-[#241c50] text-[#fce38a]'
                                  : 'border-[#6d5dfc]/25 bg-[#171336] text-[#d5d0ff]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-bold text-[#d5d0ff]">الفم والتعبير</span>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              ['confident', 'واثق'],
                              ['smile', 'مبتسم'],
                              ['serious', 'جاد'],
                              ['calm', 'هادئ'],
                              ['smirk', 'ساخر'],
                            ] as Array<[MouthStyle, string]>
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                setDraft((p) => ({
                                  ...p,
                                  mouthStyle: val,
                                  expression:
                                    val === 'smile'
                                      ? 'smile'
                                      : val === 'serious'
                                        ? 'serious'
                                        : 'confident',
                                }))
                              }
                              className={`rounded-lg border py-1.5 text-[11px] font-bold ${
                                resolved.mouthStyle === val
                                  ? 'border-[#f5c542] bg-[#241c50] text-[#fce38a]'
                                  : 'border-[#6d5dfc]/25 bg-[#171336] text-[#d5d0ff]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. ACCESSORIES SECTION */}
                {activeSection === 'accessories' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[#6d5dfc]/25 pb-2">
                      <h3 className="text-sm font-extrabold text-[#fce38a]">
                        الإكسسوارات والأسلحة
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setAssetFilter('accessory');
                          setShowAssetCatalog(true);
                          setActiveSection('character');
                        }}
                        className="text-[11px] font-bold text-[#a78bfa] hover:text-[#fce38a]"
                      >
                        + تنزيل إضافات
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">النظارات والأقنعة</span>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {EYEWEAR_OPTIONS.map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.eyewear === val,
                            val === 'none' ? 'outer_none' : `eye_acc_${val}`,
                            () => updateField('eyewear', val),
                          ),
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">القبعات والتيجان والقرون</span>
                      <div className="grid grid-cols-3 gap-2">
                        {HEADWEAR_OPTIONS.map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.headwear === val,
                            val === 'none' ? 'outer_none' : `hat_${val}`,
                            () => updateField('headwear', val),
                          ),
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">الأحزمة والخصر</span>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {WAIST_OPTIONS.map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            resolved.waistAccessory === val,
                            val === 'none' ? 'outer_none' : `waist_${val}`,
                            () => updateField('waistAccessory', val),
                          ),
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">إضافات الظهر والأكتاف</span>
                      <div className="grid grid-cols-3 gap-2">
                        {BACK_ACCESSORY_OPTIONS.filter(([val]) =>
                          isAccessoryInstalled(val, installedIds),
                        ).map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            draft.accessory === val,
                            val === 'none' ? 'outer_none' : 'default',
                            () => updateField('accessory', val),
                          ),
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">الأسلحة المحمولة</span>
                      <div className="grid grid-cols-3 gap-2">
                        {WEAPON_OPTIONS.filter(([val]) =>
                          isWeaponInstalled(val, installedIds),
                        ).map(([val, label]) =>
                          renderThumbCard(
                            val,
                            label,
                            draft.weaponStyle === val,
                            val === 'none' ? 'outer_none' : 'default',
                            () => updateField('weaponStyle', val),
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. COLORS & MATERIALS SECTION */}
                {activeSection === 'colors' && (
                  <div className="space-y-4">
                    <h3 className="border-b border-[#6d5dfc]/25 pb-2 text-sm font-extrabold text-[#fce38a]">
                      الألوان والخامات والإضاءة
                    </h3>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#d5d0ff]">أسلوب التظليل والخامات</span>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ['anime_pbr', 'أنمي PBR واقعي'],
                            ['cel_toon', 'تظليل أنمي كرتوني'],
                          ] as Array<[MaterialRenderMode, string]>
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => updateField('materialMode', mode)}
                            className={`rounded-xl border p-2.5 text-center text-xs font-bold transition-colors ${
                              resolved.materialMode === mode
                                ? 'border-[#f5c542] bg-[#241c50] text-[#fce38a]'
                                : 'border-[#6d5dfc]/25 bg-[#171336] text-[#d5d0ff]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {(
                      [
                        ['skinColor', 'لون البشرة', SKIN_SWATCHES, draft.skinColor],
                        ['eyeColor', 'لون العيون والطاقة', EYE_SWATCHES, draft.eyeColor],
                        ['outfitPrimaryColor', 'لون القميص / الزي الأساسي', OUTFIT_SWATCHES, draft.outfitPrimaryColor],
                        ['outfitSecondaryColor', 'لون السروال / المعطف / الفستان', OUTFIT_SWATCHES, draft.outfitSecondaryColor],
                        ['footwearColor', 'لون الأحذية', OUTFIT_SWATCHES, resolved.footwearColor],
                        ['accentColor', 'لون الزخارف الذهبية والمعادن', ACCENT_SWATCHES, draft.accentColor],
                      ] as const
                    ).map(([fieldKey, label, swatches, currentVal]) => (
                      <div key={fieldKey} className="space-y-1.5">
                        <span className="block text-xs font-bold text-[#d5d0ff]">{label}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          {swatches.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`${label} ${hex}`}
                              onClick={() => updateField(fieldKey, hex)}
                              className={`h-6 w-6 rounded-lg border-2 ${
                                currentVal === hex
                                  ? 'scale-110 border-[#f5c542]'
                                  : 'border-white/25'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <input
                            type="color"
                            value={currentVal}
                            onChange={(e) => updateField(fieldKey, e.target.value)}
                            className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 7. BODY & PROPORTIONS SECTION */}
                {activeSection === 'body' && (
                  <div className="space-y-4">
                    <h3 className="border-b border-[#6d5dfc]/25 pb-2 text-sm font-extrabold text-[#fce38a]">
                      بنية الجسم والنسب
                    </h3>

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['agile', 'رشيق'],
                          ['balanced', 'متوازن'],
                          ['armored', 'عريض / قوي'],
                        ] as Array<[BodyBuild, string]>
                      ).map(([val, label]) =>
                        renderThumbCard(val, label, draft.bodyBuild === val, 'anim_idle', () =>
                          setDraft((prev) => ({
                            ...prev,
                            bodyBuild: val,
                            shoulderWidth:
                              val === 'armored' ? 1.12 : val === 'agile' ? 0.93 : 1.0,
                            hipWidth:
                              val === 'armored' ? 1.05 : val === 'agile' ? 0.97 : 1.0,
                          })),
                        ),
                      )}
                    </div>

                    <div className="space-y-3 border-t border-[#6d5dfc]/25 pt-3">
                      {renderParamSlider(
                        'headScale',
                        'حجم الرأس (Head Scale)',
                        resolved.headScale,
                        0.88,
                        1.14,
                        0.01,
                        `${Math.round(resolved.headScale * 100)}%`,
                        (v) => updateField('headScale', v),
                      )}
                      {renderParamSlider(
                        'heightScale',
                        'الطول العام (Height)',
                        resolved.heightScale,
                        0.88,
                        1.14,
                        0.01,
                        `${Math.round(resolved.heightScale * 100)}%`,
                        (v) => updateField('heightScale', v),
                      )}
                      {renderParamSlider(
                        'shoulderWidth',
                        'عرض الكتفين (Shoulder Width)',
                        resolved.shoulderWidth,
                        0.86,
                        1.18,
                        0.01,
                        `${Math.round(resolved.shoulderWidth * 100)}%`,
                        (v) => updateField('shoulderWidth', v),
                      )}
                      {renderParamSlider(
                        'shoulderSlope',
                        'ميل الأكتاف (Shoulder Slope)',
                        resolved.shoulderSlope,
                        -0.025,
                        0.025,
                        0.002,
                        resolved.shoulderSlope.toFixed(3),
                        (v) => updateField('shoulderSlope', v),
                      )}
                      {renderParamSlider(
                        'waistWidth',
                        'نحافة الخصر (Waist Width)',
                        resolved.waistWidth,
                        0.82,
                        1.16,
                        0.01,
                        `${Math.round(resolved.waistWidth * 100)}%`,
                        (v) => updateField('waistWidth', v),
                      )}
                      {renderParamSlider(
                        'hipWidth',
                        'عرض الحوض (Hip Width)',
                        resolved.hipWidth,
                        0.86,
                        1.18,
                        0.01,
                        `${Math.round(resolved.hipWidth * 100)}%`,
                        (v) => updateField('hipWidth', v),
                      )}
                    </div>
                  </div>
                )}

                {/* 8. ANIMATIONS SECTION */}
                {activeSection === 'animations' && (
                  <div className="space-y-3">
                    <h3 className="border-b border-[#6d5dfc]/25 pb-2 text-sm font-extrabold text-[#fce38a]">
                      معاينة الحركات واختبار الملابس
                    </h3>
                    <div className="grid grid-cols-1 gap-2">
                      {ANIMATION_OPTIONS.map((anim) => {
                        const active = previewAnim === anim.id;
                        return (
                          <button
                            key={anim.id}
                            type="button"
                            onClick={() => setPreviewAnim(anim.id)}
                            className={`flex items-center gap-3 rounded-xl border p-2.5 text-right transition-colors ${
                              active
                                ? 'border-[#f5c542] bg-[#241c50] text-[#fce38a]'
                                : 'border-[#6d5dfc]/25 bg-[#171336] text-[#e5e1ff] hover:border-[#8b5cf6]'
                            }`}
                          >
                            <StudioOptionThumbnail
                              kind={`anim_${anim.id}`}
                              accent={resolved.accentColor}
                              secondary={resolved.eyeColor}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold">{anim.label}</div>
                              <div className="text-[11px] text-[#c4bfff]/65">{anim.desc}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* BOTTOM DUAL CTA BUTTONS (Exact Image 2 Purple "معاينة الحركة ▶" + Gold "حفظ التغييرات 💾") */}
              <div className="grid shrink-0 grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleMotionPreview}
                  aria-pressed={motionBarOpen}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#a78bfa]/50 bg-gradient-to-b from-[#7c3aed] to-[#5b21b6] px-3 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_20px_rgba(109,40,217,0.45)] hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>معاينة الحركة</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#d99b1e] px-3 py-2.5 text-xs font-extrabold text-[#090818] shadow-[0_6px_20px_rgba(245,197,66,0.35)] hover:brightness-105"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>حفظ التغييرات</span>
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
