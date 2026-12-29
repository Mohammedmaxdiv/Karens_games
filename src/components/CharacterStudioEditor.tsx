/**
 * Authentic M3-org/CharacterStudio UI powered by the Karin World Wardrobe
 * Features loose/folded procedural garments, real-time Verlet cloth physics with
 * wind gust/swirl control, modern chunky shoes, hairstyles, hats, and accessories.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ArrowRight,
  Check,
  Crown,
  Download,
  FileJson,
  Footprints,
  Gem,
  Grid2x2,
  Info,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  Scissors,
  Search,
  Shirt,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  User,
  Wind,
  X,
} from 'lucide-react';
import {
  DEFAULT_UNNAMED_CHARACTER,
  normalizeCharacterName,
  saveCharacterConfig,
  type EyebrowStyle,
  type EyeStyle,
  type FaceShape,
  type FacialHairStyle,
  type GenderFaceStyle,
  type KarinCharacterConfig,
  type MouthStyle,
  type NoseStyle,
} from '../data/characterSystem';
import {
  ALL_WARDROBE_ITEMS,
  DEFAULT_KARIN_WARDROBE,
  findWardrobeItem,
  FIT_SCALE_LIMITS,
  getWardrobeFitScale,
  resolveWardrobeColor,
  WARDROBE_CATEGORY_META,
  WARDROBE_COUNTS,
  type KarinWardrobeSelection,
  type WardrobeCategory,
  type WardrobeFitKey,
  type WardrobeItemSpec,
} from '../data/karinWardrobeCatalog';
import {
  CharacterAnimator,
  type CharacterAnimState,
} from '../engine/characterAnimator';
import {
  buildStylizedAnimeCharacterWithVrm,
  preloadKarinVrmAvatars,
  type LoadedCharacterAsset,
} from '../engine/characterBuilder';
import {
  createCharacterNameplate,
  type CharacterNameplateHandle,
} from '../engine/characterNameplate';
import {
  applySelectiveEnvMap,
  createStudioRenderer,
  disposeObject3D,
  scheduleAfterDraw,
} from '../engine/rendererUtils';
import {
  exportCharacterAsGlb,
  exportCharacterAsJson,
} from '../engine/studioExporter';
import { applyInstantWardrobeColors } from '../engine/wardrobeTextures';
import {
  CsEmeraldLine,
  CsPanelTitle,
  CsTokenBox,
} from './CharacterStudioFrame';
import { WardrobeItemThumbnail } from './WardrobeItemThumbnail';
import { pushAppNotification } from '../services/notificationService';
import { bakeAndCacheOptimizedCharacter } from '../engine/characterOptimizer';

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

type ToolId = 'info' | 'body' | 'wind' | 'export' | null;

interface CharacterStudioEditorProps {
  initialCharacter: KarinCharacterConfig;
  initialTab?: EditorTab;
  onSaveAndActivate: (character: KarinCharacterConfig) => void;
  onEnterWorldWithCharacter: (character: KarinCharacterConfig) => void;
  onAssetPackInstalled?: () => void;
  onDeleteCharacter?: (id: string) => void;
  onBack: () => void;
}

const SKIN_SWATCHES = ['#f6dccb', '#ecc3a8', '#d9a480', '#b9825c', '#8c5b3e', '#5e3c28'];
const EYE_SWATCHES = ['#08eaa0', '#38bdf8', '#a855f7', '#f59e0b', '#ec4899', '#ef4444', '#1f2937'];

const GENDER_FACE_OPTIONS: Array<{ id: GenderFaceStyle; label: string }> = [
  { id: 'feminine', label: 'أنثوي' },
  { id: 'neutral', label: 'محايد' },
  { id: 'masculine', label: 'ذكوري' },
];
const FACE_SHAPE_OPTIONS: Array<{ id: FaceShape; label: string }> = [
  { id: 'oval', label: 'بيضاوي' },
  { id: 'soft', label: 'ناعم' },
  { id: 'sharp', label: 'حاد' },
  { id: 'square', label: 'مربع' },
];
const EYE_STYLE_OPTIONS: Array<{ id: EyeStyle; label: string }> = [
  { id: 'determined', label: 'حازمة' },
  { id: 'gentle', label: 'لطيفة' },
  { id: 'mystic', label: 'غامضة' },
  { id: 'sharp', label: 'حادة' },
  { id: 'sharp_male', label: 'رجالية' },
];
const EYEBROW_OPTIONS: Array<{ id: EyebrowStyle; label: string }> = [
  { id: 'arched', label: 'مقوّسة' },
  { id: 'straight', label: 'مستقيمة' },
  { id: 'bold', label: 'كثيفة' },
  { id: 'gentle', label: 'لطيفة' },
];
const NOSE_OPTIONS: Array<{ id: NoseStyle; label: string }> = [
  { id: 'delicate', label: 'ناعم' },
  { id: 'defined', label: 'محدد' },
  { id: 'anime', label: 'أنمي' },
  { id: 'prominent', label: 'بارز' },
];
const MOUTH_OPTIONS: Array<{ id: MouthStyle; label: string }> = [
  { id: 'smile', label: 'ابتسامة' },
  { id: 'confident', label: 'واثق' },
  { id: 'calm', label: 'هادئ' },
  { id: 'serious', label: 'جاد' },
  { id: 'smirk', label: 'جانبية' },
];
const FACIAL_HAIR_OPTIONS: Array<{ id: FacialHairStyle; label: string }> = [
  { id: 'none', label: 'بدون' },
  { id: 'stubble', label: 'خفيفة' },
  { id: 'mustache', label: 'شارب' },
  { id: 'short_beard', label: 'قصيرة' },
  { id: 'full_beard', label: 'كاملة' },
];

const ANIM_OPTIONS: Array<{ id: CharacterAnimState; label: string }> = [
  { id: 'idle', label: 'وقوف' },
  { id: 'walk', label: 'مشي' },
  { id: 'run', label: 'جري' },
  { id: 'jump', label: 'قفز' },
  { id: 'wave', label: 'تلويح' },
  { id: 'sit', label: 'جلوس' },
];

const CATEGORY_ICONS: Record<WardrobeCategory, typeof Shirt> = {
  tops: Shirt,
  bottoms: SlidersHorizontal,
  shoes: Footprints,
  hairstyles: Scissors,
  hats: Crown,
  accessories: Gem,
};

function mapInitialTabToCategory(tab?: EditorTab): WardrobeCategory {
  if (tab === 'hair') return 'hairstyles';
  if (tab === 'accessories') return 'accessories';
  if (tab === 'gear') return 'shoes';
  return 'tops';
}

export function CharacterStudioEditor({
  initialCharacter,
  initialTab,
  onSaveAndActivate,
  onEnterWorldWithCharacter,
  onDeleteCharacter,
  onBack,
}: CharacterStudioEditorProps) {
  const [character, setCharacter] = useState<KarinCharacterConfig>(() => ({
    ...initialCharacter,
    wardrobe: initialCharacter.wardrobe
      ? {
          ...initialCharacter.wardrobe,
          accessories: [...initialCharacter.wardrobe.accessories],
        }
      : {
          ...DEFAULT_KARIN_WARDROBE,
          accessories: [...DEFAULT_KARIN_WARDROBE.accessories],
        },
  }));

  const wardrobe: KarinWardrobeSelection =
    character.wardrobe ?? DEFAULT_KARIN_WARDROBE;

  const [activeCategory, setActiveCategory] = useState<WardrobeCategory>(() =>
    mapInitialTabToCategory(initialTab),
  );
  const [wardrobePopupOpen, setWardrobePopupOpen] = useState<boolean>(
    () =>
      initialTab === 'hair' ||
      initialTab === 'clothing' ||
      initialTab === 'accessories' ||
      initialTab === 'gear',
  );
  const [activeTool, setActiveTool] = useState<ToolId>(() =>
    initialTab === 'identity'
      ? 'info'
      : initialTab === 'body' || initialTab === 'face'
        ? 'body'
        : null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedAccId, setFocusedAccId] = useState<string>('multi_joint_scarf');

  const [animState, setAnimState] = useState<CharacterAnimState>('idle');
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [windStrength, setWindStrength] = useState(0.55);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [modelLoadProgress, setModelLoadProgress] = useState(18);
  const [isLandscapeMobile, setIsLandscapeMobile] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(orientation: landscape) and (max-height: 540px)').matches
      : false,
  );
  const [isDesktopMd, setIsDesktopMd] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  );
  const [autoSavedFlash, setAutoSavedFlash] = useState(false);
  const [isExportingGlb, setIsExportingGlb] = useState(false);
  const [isSavingAndBaking, setIsSavingAndBaking] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const envTextureRef = useRef<THREE.Texture | null>(null);
  const stageGroupRef = useRef<THREE.Group | null>(null);
  const studioChairRef = useRef<THREE.Group | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const assetRef = useRef<LoadedCharacterAsset | null>(null);
  const nameplateRef = useRef<CharacterNameplateHandle | null>(null);
  const loadedGenderRef = useRef<string | null>(null);
  const loadedStructuralKeyRef = useRef<string | null>(null);
  const latestWardrobeRef = useRef<KarinWardrobeSelection>(wardrobe);
  const latestCharacterForBuildRef = useRef<KarinCharacterConfig>(character);
  const animatorRef = useRef<CharacterAnimator | null>(null);
  const animStateRef = useRef<CharacterAnimState>(animState);
  const isPlayingRef = useRef(isPlaying);
  const autoRotateRef = useRef(autoRotate);
  const windRef = useRef(windStrength);
  const wireframeRef = useRef(wireframe);
  const latestCharacterRef = useRef<KarinCharacterConfig>(character);
  const hasEditedRef = useRef(false);
  const isDeletedRef = useRef(false);
  const isLandscapeMobileRef = useRef(isLandscapeMobile);
  const leftPopupOpenRef = useRef(false);
  const portraitSheetOpenRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const autoSaveFlashTimerRef = useRef<number | null>(null);

  latestWardrobeRef.current = wardrobe;
  latestCharacterForBuildRef.current = character;

  animStateRef.current = animState;
  isPlayingRef.current = isPlaying;
  autoRotateRef.current = autoRotate;
  windRef.current = windStrength;
  wireframeRef.current = wireframe;
  latestCharacterRef.current = character;
  isLandscapeMobileRef.current = isLandscapeMobile;
  leftPopupOpenRef.current = isLandscapeMobile && (wardrobePopupOpen || Boolean(activeTool));
  portraitSheetOpenRef.current =
    !isLandscapeMobile && !isDesktopMd && (wardrobePopupOpen || Boolean(activeTool));

  const showToast = useCallback((msg: string) => {
    setStatusNote(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setStatusNote((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    if (!isModelLoading) {
      setModelLoadProgress(100);
      return;
    }
    setModelLoadProgress(22);
    const id = window.setInterval(() => {
      setModelLoadProgress((p) => (p >= 90 ? p : Math.min(90, p + (p < 55 ? 14 : 6))));
    }, 90);
    return () => window.clearInterval(id);
  }, [isModelLoading]);

  useEffect(() => {
    nameplateRef.current?.setName(
      normalizeCharacterName(character.nameAr),
    );
  }, [character.nameAr]);

  // Close active floating popup on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWardrobePopupOpen(false);
        setActiveTool(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Track phone landscape & desktop breakpoints reactively
  useEffect(() => {
    const mqLand = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
    const mqMd = window.matchMedia('(min-width: 768px)');
    const onChange = () => {
      setIsLandscapeMobile(mqLand.matches);
      setIsDesktopMd(mqMd.matches);
    };
    onChange();
    mqLand.addEventListener('change', onChange);
    mqMd.addEventListener('change', onChange);
    return () => {
      mqLand.removeEventListener('change', onChange);
      mqMd.removeEventListener('change', onChange);
    };
  }, []);

  // Debounced auto-save for every edit + flush on unmount (skip if deleted!)
  useEffect(() => {
    if (!hasEditedRef.current) {
      hasEditedRef.current = true;
      return;
    }
    if (isDeletedRef.current) return;
    const timer = window.setTimeout(() => {
      if (isDeletedRef.current) return;
      saveCharacterConfig(latestCharacterRef.current);
      setAutoSavedFlash(true);
      if (autoSaveFlashTimerRef.current !== null) {
        window.clearTimeout(autoSaveFlashTimerRef.current);
      }
      autoSaveFlashTimerRef.current = window.setTimeout(() => {
        setAutoSavedFlash(false);
        autoSaveFlashTimerRef.current = null;
      }, 1200);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [character]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (autoSaveFlashTimerRef.current !== null) {
        window.clearTimeout(autoSaveFlashTimerRef.current);
      }
      if (!isDeletedRef.current) {
        saveCharacterConfig(latestCharacterRef.current);
      }
    };
  }, []);

  const applyCameraFramingOffset = useCallback((cam: THREE.PerspectiveCamera, cw: number, ch: number) => {
    if (isLandscapeMobileRef.current && leftPopupOpenRef.current && cw > 480) {
      const popupW = Math.min(264, cw * 0.34) + 8;
      const railW = 62;
      const centerShiftPx = Math.round((popupW - railW) * 0.5);
      cam.setViewOffset(cw, ch, -centerShiftPx, 0, cw, ch);
    } else if (portraitSheetOpenRef.current && ch > 420) {
      // Shift view upward so legs & shoes stay visible above the portrait bottom sheet
      const shiftY = Math.round(Math.min(340, ch * 0.46) * 0.42);
      cam.setViewOffset(cw, ch, 0, shiftY, cw, ch);
    } else {
      cam.clearViewOffset();
    }
    cam.updateProjectionMatrix();
  }, []);

  const getResponsiveDistance = useCallback((baseDistance: number): { dist: number; targetYOffset: number } => {
    const container = viewportRef.current;
    const cw = container?.clientWidth || window.innerWidth || 1024;
    const ch = container?.clientHeight || window.innerHeight || 720;
    const aspect = cw / Math.max(ch, 1);
    if (aspect < 0.78) {
      return { dist: baseDistance * 1.48, targetYOffset: -0.02 };
    }
    if (isLandscapeMobileRef.current) {
      return { dist: baseDistance * 1.02, targetYOffset: -0.02 };
    }
    return { dist: baseDistance * 1.06, targetYOffset: 0 };
  }, []);

  const updateWardrobe = useCallback(
    (updater: (prev: KarinWardrobeSelection) => KarinWardrobeSelection) => {
      setCharacter((prev) => {
        const nextW = updater(prev.wardrobe ?? DEFAULT_KARIN_WARDROBE);
        return { ...prev, wardrobe: nextW, updatedAt: Date.now() };
      });
    },
    [],
  );

  // Move camera smoothly to focus the active wardrobe section
  const focusCameraForCategory = useCallback(
    (cat: WardrobeCategory) => {
      const meta = WARDROBE_CATEGORY_META.find((m) => m.id === cat);
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!meta || !cam || !ctrl) return;
      const { dist, targetYOffset } = getResponsiveDistance(meta.cameraDistance);
      const targetY = meta.cameraTargetY + targetYOffset;
      ctrl.target.set(0, targetY, 0);
      cam.position.set(0, targetY + 0.14, dist);
      ctrl.update();
    },
    [getResponsiveDistance],
  );

  // Initialize Three.js CharacterStudio scene once
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let timerId = 0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050b0e');
    sceneRef.current = scene;

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 320);

    const aspect = w / h;
    const initDist = aspect < 0.78 ? 4.55 : h < 540 ? 3.55 : 3.75;
    const initTargetY = aspect < 0.78 ? 0.86 : 0.9;
    const camera = new THREE.PerspectiveCamera(32, aspect, 0.1, 60);
    camera.position.set(0, initTargetY + 0.16, initDist);
    cameraRef.current = camera;

    const studio = createStudioRenderer(container, scene, {
      maxPixelRatio: 2,
      selectiveEnvMap: true,
    });
    const { renderer, isSoftwareGl, envTexture } = studio;
    rendererRef.current = renderer;
    envTextureRef.current = envTexture;
    renderer.toneMappingExposure = 1.02;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, initTargetY, 0);
    controls.minDistance = 0.85;
    controls.maxDistance = 6.5;
    controls.maxPolarAngle = Math.PI * 0.51;
    controls.update();
    controlsRef.current = controls;

    preloadKarinVrmAvatars();

    // Balanced 3-point studio lighting so skin contours, eyes, nose & lips stay crisp
    scene.add(new THREE.HemisphereLight('#f5f7fc', '#3d4756', 0.84));

    const key = new THREE.DirectionalLight('#fff5ea', 1.52);
    key.position.set(2.5, 4.0, 3.2);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#3ef5b8', 0.52);
    rim.position.set(-2.4, 2.5, -3.8);
    scene.add(rim);

    const fill = new THREE.DirectionalLight('#ffeadd', 0.56);
    fill.position.set(-2.4, 1.4, 2.4);
    scene.add(fill);

    // Authentic Studio Pedestal + glowing emerald rings
    const floorGeo = new THREE.CircleGeometry(1.5, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0b161b',
      roughness: 0.72,
      metalness: 0.22,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(6, 18, '#0f3f33', '#091a1d');
    grid.position.y = 0.001;
    scene.add(grid);

    const ringOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.79, 64),
      new THREE.MeshBasicMaterial({
        color: '#08eaa0',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      }),
    );
    ringOuter.rotation.x = -Math.PI / 2;
    ringOuter.position.y = 0.004;
    scene.add(ringOuter);

    const ringInner = new THREE.Mesh(
      new THREE.RingGeometry(0.54, 0.556, 64),
      new THREE.MeshBasicMaterial({
        color: '#34d399',
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      }),
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.y = 0.003;
    scene.add(ringInner);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    stageGroupRef.current = stageGroup;

    const nameplate = createCharacterNameplate(
      normalizeCharacterName(latestCharacterRef.current.nameAr),
    );
    scene.add(nameplate.sprite);
    nameplateRef.current = nameplate;

    // Composite Studio Chair (visible only during the 'sit' preview animation)
    const studioChair = new THREE.Group();
    const chairWoodMat = new THREE.MeshStandardMaterial({
      color: '#1b2830',
      roughness: 0.45,
      metalness: 0.35,
    });
    const chairCushionMat = new THREE.MeshStandardMaterial({
      color: '#0e332b',
      roughness: 0.72,
      metalness: 0.08,
    });
    const chairTrimMat = new THREE.MeshStandardMaterial({
      color: '#08eaa0',
      emissive: '#04553b',
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.75,
    });
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.055, 0.48), chairWoodMat);
    seatBase.position.set(0, 0.42, -0.08);
    seatBase.castShadow = !isSoftwareGl;
    seatBase.receiveShadow = true;
    studioChair.add(seatBase);

    const seatPad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.44), chairCushionMat);
    seatPad.position.set(0, 0.46, -0.08);
    seatPad.castShadow = !isSoftwareGl;
    studioChair.add(seatPad);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.05), chairWoodMat);
    backrest.position.set(0, 0.74, -0.31);
    backrest.rotation.x = -0.08;
    backrest.castShadow = !isSoftwareGl;
    studioChair.add(backrest);

    const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.03), chairCushionMat);
    backPad.position.set(0, 0.75, -0.275);
    backPad.rotation.x = -0.08;
    studioChair.add(backPad);

    const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.016, 0.016), chairTrimMat);
    trimStrip.position.set(0, 0.42, 0.165);
    studioChair.add(trimStrip);

    const legPositions: Array<[number, number]> = [
      [-0.21, -0.28],
      [0.21, -0.28],
      [-0.21, 0.12],
      [0.21, 0.12],
    ];
    for (const [lx, lz] of legPositions) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.41, 12), chairWoodMat);
      leg.position.set(lx, 0.205, lz);
      leg.castShadow = !isSoftwareGl;
      studioChair.add(leg);
    }
    studioChair.visible = animStateRef.current === 'sit';
    scene.add(studioChair);
    studioChairRef.current = studioChair;

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const cw = Math.max(container.clientWidth, 160);
      const ch = Math.max(container.clientHeight, 160);
      camera.aspect = cw / ch;
      applyCameraFramingOffset(camera, cw, ch);
      renderer.setSize(cw, ch, false);
    });
    resizeObserver.observe(container);

    let lastTime = performance.now();

    const stepFrame = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 2.0;
      controls.update();

      const asset = assetRef.current;
      const animator = animatorRef.current;
      if (asset?.clothSim) {
        asset.clothSim.windStrength = windRef.current;
      }
      if (studioChairRef.current) {
        studioChairRef.current.visible = animStateRef.current === 'sit';
      }
      if (animator && isPlayingRef.current) {
        animator.setState(animStateRef.current);
        animator.update(dt);
      }

      if (nameplateRef.current) {
        const camDist = camera.position.distanceTo(controls.target);
        nameplateRef.current.sprite.visible = Boolean(asset) && camDist >= 1.85;
        if (nameplateRef.current.sprite.visible) {
          nameplateRef.current.updatePosition(asset, stageGroup);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, stepFrame, (id) => {
          timerId = id;
        });
      } else {
        rafId = requestAnimationFrame(stepFrame);
      }
    };
    stepFrame();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      assetRef.current?.clothSim?.dispose();
      if (assetRef.current?.clothWorldGroup) {
        scene.remove(assetRef.current.clothWorldGroup);
      }
      disposeObject3D(stageGroup);
      if (studioChairRef.current) {
        disposeObject3D(studioChairRef.current);
        studioChairRef.current = null;
      }
      floorGeo.dispose();
      floorMat.dispose();
      if (nameplateRef.current) {
        scene.remove(nameplateRef.current.sprite);
        nameplateRef.current.dispose();
        nameplateRef.current = null;
      }
      controls.dispose();
      studio.dispose();
      rendererRef.current = null;
      envTextureRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  // Compute structural key excluding pure swatch color IDs so color clicks update instantly without reloading VRM
  const hairItemForKey = findWardrobeItem('hairstyles', wardrobe.hairId);
  const hairColorPattern = hairItemForKey
    ? resolveWardrobeColor(hairItemForKey, wardrobe.hairColorId).pattern ?? 'solid'
    : 'solid';
  const structuralKey = JSON.stringify({
    genderStyle: character.genderStyle,
    bodyBuild: character.bodyBuild,
    heightScale: character.heightScale,
    shoulderWidth: character.shoulderWidth,
    waistWidth: character.waistWidth,
    hipWidth: character.hipWidth,
    shoulderSlope: character.shoulderSlope,
    skinColor: character.skinColor,
    eyeColor: character.eyeColor,
    eyeStyle: character.eyeStyle,
    eyebrowStyle: character.eyebrowStyle,
    noseStyle: character.noseStyle,
    mouthStyle: character.mouthStyle,
    faceShape: character.faceShape,
    facialHair: character.facialHair,
    customModelId: character.customModelId,
    topId: wardrobe.topId,
    bottomId: wardrobe.bottomId,
    shoeId: wardrobe.shoeId,
    hatId: wardrobe.hatId,
    hairId: wardrobe.hairId,
    hairColorPattern,
    accessories: wardrobe.accessories,
    fitScales: wardrobe.fitScales,
  });

  // Fast path: swap colors & baked fabric maps directly in-place (< 2ms, zero VRM reload)
  useEffect(() => {
    const asset = assetRef.current;
    if (!asset || loadedStructuralKeyRef.current !== structuralKey) return;
    applyInstantWardrobeColors(asset.root, asset.clothWorldGroup, wardrobe);
  }, [
    structuralKey,
    wardrobe.topColorId,
    wardrobe.bottomColorId,
    wardrobe.shoeColorId,
    wardrobe.hatColorId,
    wardrobe.hairColorId,
  ]);

  // Rebuild 3D character only when geometry/structure/VRM/fit changes (debounced lightly for smooth slider drags)
  useEffect(() => {
    const stage = stageGroupRef.current;
    if (!stage) return;

    let cancelled = false;

    const clearCurrentAsset = () => {
      if (assetRef.current) {
        assetRef.current.clothSim?.dispose();
        if (assetRef.current.clothWorldGroup) {
          sceneRef.current?.remove(assetRef.current.clothWorldGroup);
        }
        disposeObject3D(stage);
        assetRef.current = null;
        animatorRef.current = null;
      }
    };

    const nextCharacter = latestCharacterForBuildRef.current;
    const nextWardrobe = latestWardrobeRef.current;
    const nextGender = nextCharacter.genderStyle ?? null;
    const showSpinner =
      !assetRef.current || loadedGenderRef.current !== nextGender;
    if (showSpinner) {
      setIsModelLoading(true);
    }

    const delayMs = showSpinner ? 0 : 95;
    const buildTimer = window.setTimeout(() => {
      if (cancelled) return;
      const charNow = latestCharacterForBuildRef.current;
      const wardNow = latestWardrobeRef.current;

      void buildStylizedAnimeCharacterWithVrm(
        charNow,
        wardNow,
        rendererRef.current ?? undefined,
      )
        .then((asset) => {
          if (cancelled) {
            asset.clothSim?.dispose();
            disposeObject3D(asset.root);
            return;
          }

          clearCurrentAsset();

          if (wireframeRef.current) {
            asset.root.traverse((obj) => {
              if (obj instanceof THREE.Mesh) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                  if ('wireframe' in m) {
                    (m as THREE.MeshStandardMaterial).wireframe = true;
                  }
                });
              }
            });
            asset.clothWorldGroup?.traverse((obj) => {
              if (obj instanceof THREE.Mesh) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                  if ('wireframe' in m) {
                    (m as THREE.MeshStandardMaterial).wireframe = true;
                  }
                });
              }
            });
          }

          // Re-apply latest color swatches in case user clicked a color while VRM was building
          applyInstantWardrobeColors(asset.root, asset.clothWorldGroup, latestWardrobeRef.current);

          if (envTextureRef.current) {
            applySelectiveEnvMap(asset.root, envTextureRef.current);
            if (asset.clothWorldGroup) {
              applySelectiveEnvMap(asset.clothWorldGroup, envTextureRef.current);
            }
          }
          stage.add(asset.root);
          if (asset.clothWorldGroup) {
            sceneRef.current?.add(asset.clothWorldGroup);
          }
          if (asset.clothSim) {
            asset.clothSim.windStrength = windRef.current;
          }

          const animator = new CharacterAnimator(asset);
          animator.setState(animStateRef.current);
          // Warm up cloth drape gently
          for (let i = 0; i < 6; i++) {
            animator.update(0.016);
          }

          assetRef.current = asset;
          loadedGenderRef.current = charNow.genderStyle ?? null;
          loadedStructuralKeyRef.current = structuralKey;
          animatorRef.current = animator;
          setModelLoadProgress(100);
          requestAnimationFrame(() => {
            if (!cancelled) {
              setIsModelLoading(false);
            }
          });
        })
        .catch(() => {
          if (!cancelled) {
            setIsModelLoading(false);
          }
        });
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(buildTimer);
    };
  }, [structuralKey]);

  // Recenter 3D character inside open area when floating panels toggle
  useEffect(() => {
    const cam = cameraRef.current;
    const container = viewportRef.current;
    if (!cam || !container) return;
    const cw = Math.max(container.clientWidth, 160);
    const ch = Math.max(container.clientHeight, 160);
    applyCameraFramingOffset(cam, cw, ch);
  }, [isLandscapeMobile, isDesktopMd, wardrobePopupOpen, activeTool, applyCameraFramingOffset]);

  // Live toggle wireframe without full rebuild
  useEffect(() => {
    const asset = assetRef.current;
    if (!asset) return;
    const apply = (group?: THREE.Object3D) => {
      group?.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if ('wireframe' in m) {
              (m as THREE.MeshStandardMaterial).wireframe = wireframe;
            }
          });
        }
      });
    };
    apply(asset.root);
    apply(asset.clothWorldGroup);
  }, [wireframe]);

  const activeCategoryItems = useMemo(() => {
    const list = ALL_WARDROBE_ITEMS[activeCategory];
    const q = searchQuery.trim();
    if (!q) return list;
    return list.filter(
      (i) => i.nameAr.includes(q) || i.descriptionAr.includes(q) || i.id.includes(q),
    );
  }, [activeCategory, searchQuery]);

  // Currently active item & selected color option for the color swatch strip
  const selectedItemForColors: WardrobeItemSpec | undefined = useMemo(() => {
    if (activeCategory === 'tops') return findWardrobeItem('tops', wardrobe.topId);
    if (activeCategory === 'bottoms') return findWardrobeItem('bottoms', wardrobe.bottomId);
    if (activeCategory === 'shoes') return findWardrobeItem('shoes', wardrobe.shoeId);
    if (activeCategory === 'hairstyles') return findWardrobeItem('hairstyles', wardrobe.hairId);
    if (activeCategory === 'hats') {
      return wardrobe.hatId ? findWardrobeItem('hats', wardrobe.hatId) : undefined;
    }
    return findWardrobeItem('accessories', focusedAccId);
  }, [activeCategory, wardrobe, focusedAccId]);

  const selectedColorId = useMemo(() => {
    if (!selectedItemForColors) return '';
    if (activeCategory === 'tops') return wardrobe.topColorId;
    if (activeCategory === 'bottoms') return wardrobe.bottomColorId;
    if (activeCategory === 'shoes') return wardrobe.shoeColorId;
    if (activeCategory === 'hairstyles') return wardrobe.hairColorId;
    if (activeCategory === 'hats') return wardrobe.hatColorId;
    const found = wardrobe.accessories.find((a) => a.itemId === selectedItemForColors.id);
    return found?.colorId ?? selectedItemForColors.colors[0]?.id ?? '';
  }, [activeCategory, selectedItemForColors, wardrobe]);

  const handleEquipItem = (item: WardrobeItemSpec) => {
    const defaultCol = item.colors[0]?.id ?? 'default';
    if (activeCategory === 'tops') {
      updateWardrobe((w) => ({ ...w, topId: item.id, topColorId: defaultCol }));
    } else if (activeCategory === 'bottoms') {
      updateWardrobe((w) => ({ ...w, bottomId: item.id, bottomColorId: defaultCol }));
    } else if (activeCategory === 'shoes') {
      updateWardrobe((w) => ({ ...w, shoeId: item.id, shoeColorId: defaultCol }));
    } else if (activeCategory === 'hairstyles') {
      updateWardrobe((w) => ({ ...w, hairId: item.id, hairColorId: defaultCol }));
    } else if (activeCategory === 'hats') {
      updateWardrobe((w) =>
        w.hatId === item.id
          ? { ...w, hatId: null }
          : { ...w, hatId: item.id, hatColorId: defaultCol },
      );
    } else {
      setFocusedAccId(item.id);
      updateWardrobe((w) => {
        const exists = w.accessories.some((a) => a.itemId === item.id);
        return {
          ...w,
          accessories: exists
            ? w.accessories.filter((a) => a.itemId !== item.id)
            : [...w.accessories, { itemId: item.id, colorId: defaultCol }],
        };
      });
    }
  };

  const handleSelectColor = (colorId: string) => {
    if (!selectedItemForColors) return;
    if (activeCategory === 'tops') {
      updateWardrobe((w) => ({ ...w, topColorId: colorId }));
    } else if (activeCategory === 'bottoms') {
      updateWardrobe((w) => ({ ...w, bottomColorId: colorId }));
    } else if (activeCategory === 'shoes') {
      updateWardrobe((w) => ({ ...w, shoeColorId: colorId }));
    } else if (activeCategory === 'hairstyles') {
      updateWardrobe((w) => ({ ...w, hairColorId: colorId }));
    } else if (activeCategory === 'hats') {
      updateWardrobe((w) => ({ ...w, hatColorId: colorId }));
    } else {
      updateWardrobe((w) => {
        const exists = w.accessories.some((a) => a.itemId === selectedItemForColors.id);
        return {
          ...w,
          accessories: exists
            ? w.accessories.map((a) =>
                a.itemId === selectedItemForColors.id ? { ...a, colorId } : a,
              )
            : [...w.accessories, { itemId: selectedItemForColors.id, colorId }],
        };
      });
    }
  };

  const isItemEquipped = (item: WardrobeItemSpec): boolean => {
    if (activeCategory === 'tops') return wardrobe.topId === item.id;
    if (activeCategory === 'bottoms') return wardrobe.bottomId === item.id;
    if (activeCategory === 'shoes') return wardrobe.shoeId === item.id;
    if (activeCategory === 'hairstyles') return wardrobe.hairId === item.id;
    if (activeCategory === 'hats') return wardrobe.hatId === item.id;
    return wardrobe.accessories.some((a) => a.itemId === item.id);
  };

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const top = pick(ALL_WARDROBE_ITEMS.tops);
    const bot = pick(ALL_WARDROBE_ITEMS.bottoms);
    const shoe = pick(ALL_WARDROBE_ITEMS.shoes);
    const hair = pick(ALL_WARDROBE_ITEMS.hairstyles);
    const hat = Math.random() > 0.35 ? pick(ALL_WARDROBE_ITEMS.hats) : null;
    const acc1 = pick(ALL_WARDROBE_ITEMS.accessories);
    const acc2 = pick(ALL_WARDROBE_ITEMS.accessories);
    const accs =
      acc1.id === acc2.id
        ? [{ itemId: acc1.id, colorId: pick(acc1.colors).id }]
        : [
            { itemId: acc1.id, colorId: pick(acc1.colors).id },
            { itemId: acc2.id, colorId: pick(acc2.colors).id },
          ];

    updateWardrobe((prev) => ({
      topId: top.id,
      topColorId: pick(top.colors).id,
      bottomId: bot.id,
      bottomColorId: pick(bot.colors).id,
      hatId: hat ? hat.id : null,
      hatColorId: hat ? pick(hat.colors).id : 'black',
      shoeId: shoe.id,
      shoeColorId: pick(shoe.colors).id,
      hairId: hair.id,
      hairColorId: pick(hair.colors).id,
      accessories: accs,
      fitScales: prev.fitScales,
    }));
    showToast('تم تنسيق إطلالة عشوائية جديدة!');
  };

  const handleSelectGender = (style: GenderFaceStyle) => {
    const FEMININE_ONLY_HAIRS = new Set([
      'long_center_part',
      'long_wavy_shoulders',
      'high_ponytail',
      'low_ponytail',
      'side_ponytail',
      'twin_short_chest_braids',
      'twin_long_waist_braids',
      'high_twintails',
      'low_twintails',
      'single_french_braid',
      'twin_french_braids',
      'blonde_long_straight',
      'pink_long_wavy',
      'long_short_bangs',
      'long_side_bangs',
      'long_front_bangs',
      'long_straight_with_bangs',
      'big_bow_hair',
    ]);
    const MASC_DEFAULT_HAIRS = new Set([
      'very_short_with_bangs',
      'short_straight_neck',
    ]);

    if (style === 'masculine') {
      if (FEMININE_ONLY_HAIRS.has(wardrobe.hairId)) {
        updateWardrobe((prev) => ({
          ...prev,
          hairId: 'very_short_with_bangs',
        }));
      }
      setCharacter((prev) => ({
        ...prev,
        genderStyle: 'masculine',
        bodyBuild: 'balanced',
        heightScale: 1.04,
        shoulderWidth: 1.12,
        waistWidth: 1.02,
        hipWidth: 0.97,
        shoulderSlope: 0.012,
        faceShape: 'square',
        eyeStyle: 'sharp_male',
        eyebrowStyle: 'bold',
        noseStyle: 'prominent',
        mouthStyle: prev.mouthStyle === 'smile' ? 'confident' : (prev.mouthStyle ?? 'confident'),
        facialHair: 'none',
      }));
    } else if (style === 'feminine') {
      if (MASC_DEFAULT_HAIRS.has(wardrobe.hairId)) {
        updateWardrobe((prev) => ({
          ...prev,
          hairId: 'long_center_part',
        }));
      }
      setCharacter((prev) => ({
        ...prev,
        genderStyle: 'feminine',
        bodyBuild: 'agile',
        heightScale: 0.96,
        shoulderWidth: 0.9,
        waistWidth: 0.84,
        hipWidth: 1.08,
        shoulderSlope: -0.024,
        faceShape: 'oval',
        eyeStyle: 'determined',
        eyebrowStyle: 'arched',
        noseStyle: 'delicate',
        mouthStyle: prev.mouthStyle ?? 'smile',
        facialHair: 'none',
      }));
    } else {
      setCharacter((prev) => ({
        ...prev,
        genderStyle: 'neutral',
        bodyBuild: 'balanced',
        heightScale: 1.0,
        shoulderWidth: 1.0,
        waistWidth: 0.96,
        hipWidth: 1.0,
        shoulderSlope: -0.008,
        faceShape: 'oval',
        eyeStyle: 'determined',
        eyebrowStyle: 'straight',
        noseStyle: 'defined',
        facialHair: 'none',
      }));
    }
  };

  const activeFitKey: WardrobeFitKey | null = useMemo(() => {
    if (activeCategory === 'tops') return 'tops';
    if (activeCategory === 'bottoms') return 'bottoms';
    if (activeCategory === 'hats') return wardrobe.hatId ? 'hats' : null;
    if (activeCategory === 'shoes') return 'shoes';
    if (
      activeCategory === 'accessories' &&
      focusedAccId === 'multi_joint_scarf' &&
      wardrobe.accessories.some((a) => a.itemId === 'multi_joint_scarf')
    ) {
      return 'scarf';
    }
    return null;
  }, [activeCategory, focusedAccId, wardrobe.accessories, wardrobe.hatId]);

  const handleChangeFit = (key: WardrobeFitKey, value: number) => {
    const lim = FIT_SCALE_LIMITS[key];
    const clamped = Math.min(lim.max, Math.max(lim.min, Math.round(value * 100) / 100));
    updateWardrobe((w) => ({
      ...w,
      fitScales: { ...(w.fitScales ?? {}), [key]: clamped },
    }));
  };

  const handleSave = async () => {
    if (isSavingAndBaking) return;
    setIsSavingAndBaking(true);
    try {
      const normalized = {
        ...latestCharacterRef.current,
        nameAr: normalizeCharacterName(latestCharacterRef.current.nameAr),
      };
      latestCharacterRef.current = normalized;
      setCharacter(normalized);
      saveCharacterConfig(normalized);

      // Bake safe per-bone merged snapshot into zero-permission IndexedDB (idb-keyval).
      // Live customization viewport stays completely unmerged & responsive.
      const baked = await bakeAndCacheOptimizedCharacter(normalized);

      onSaveAndActivate(normalized);
      const optNote =
        baked && baked.originalDrawCalls > baked.mergedDrawCalls
          ? ` (تقليل Draw Calls من ${baked.originalDrawCalls} إلى ${baked.mergedDrawCalls})`
          : '';
      showToast(`تم حفظ وتجهيز الشخصية للعب${optNote}`);
      void pushAppNotification({
        kind: 'success',
        titleAr: 'تم حفظ الشخصية',
        bodyAr: `تم حفظ وتجهيز "${normalized.nameAr}" للعب بدون أي أذونات${optNote}.`,
        titleEn: 'Character Saved',
        bodyEn: `${normalized.nameAr} saved and prepared for play.`,
        route: 'studio',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ بيانات الشخصية.';
      showToast(msg);
      void pushAppNotification({
        kind: 'error',
        titleAr: 'فشل حفظ الشخصية',
        bodyAr: msg,
        titleEn: 'Save Failed',
        bodyEn: msg,
        route: 'studio',
      });
    } finally {
      setIsSavingAndBaking(false);
    }
  };

  const handleBack = () => {
    if (!isDeletedRef.current) {
      saveCharacterConfig(latestCharacterRef.current);
    }
    onBack();
  };

  const handleResetCamera = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const { dist, targetYOffset } = getResponsiveDistance(3.25);
    const targetY = 0.9 + targetYOffset;
    ctrl.target.set(0, targetY, 0);
    cam.position.set(0, targetY + 0.16, dist);
    ctrl.update();
  };

  const renderWardrobeContent = () => (
    <div
      className={`flex min-h-0 flex-1 flex-col ${
        isLandscapeMobile
          ? 'gap-2 overflow-y-auto overscroll-contain touch-pan-y p-2 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]'
          : 'gap-2.5 overflow-hidden p-2.5'
      }`}
      style={isLandscapeMobile ? { WebkitOverflowScrolling: 'touch' } : undefined}
      onWheel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Search input */}
      <div className="relative shrink-0">
        <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`ابحث في ${WARDROBE_CATEGORY_META.find((m) => m.id === activeCategory)?.shortAr ?? ''}...`}
          className="w-full rounded-[4px] border border-[#2c3b42] bg-[#091318] py-1.5 pr-8 pl-2.5 text-xs text-white placeholder-white/40 focus:border-[#08eaa0] focus:outline-none"
        />
      </div>

      {/* Selected item color palette strip */}
      {selectedItemForColors && (
        <div className="shrink-0 rounded-[4px] border border-[#08eaa0]/30 bg-[#081519] p-2">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-bold text-white">
              {selectedItemForColors.nameAr}
            </span>
            <span className="shrink-0 text-[10px] text-[#08eaa0]">
              {resolveWardrobeColor(selectedItemForColors, selectedColorId).labelAr}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedItemForColors.colors.map((col) => {
              const active = col.id === selectedColorId;
              return (
                <button
                  key={col.id}
                  type="button"
                  title={col.labelAr}
                  aria-label={`لون ${col.labelAr}`}
                  onClick={() => handleSelectColor(col.id)}
                  className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                    active
                      ? 'scale-110 border-[#08eaa0] shadow-[0_0_8px_rgba(8,234,160,0.65)]'
                      : 'border-white/30'
                  }`}
                  style={{
                    background:
                      col.secondary && col.pattern
                        ? `linear-gradient(135deg, ${col.primary} 50%, ${col.secondary} 50%)`
                        : col.primary,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Safe-bounded Fit / Looseness ("الاتساع") slider for current category or scarf */}
      {activeFitKey && (() => {
        const lim = FIT_SCALE_LIMITS[activeFitKey];
        const val = getWardrobeFitScale(wardrobe, activeFitKey);
        return (
          <div className="shrink-0 rounded-[4px] border border-[#08eaa0]/30 bg-[#081519] px-2.5 py-2">
            <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-white/90">{lim.labelAr}</span>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[#08eaa0]">{Math.round(val * 100)}%</span>
                {Math.abs(val - lim.default) > 0.005 && (
                  <button
                    type="button"
                    onClick={() => handleChangeFit(activeFitKey, lim.default)}
                    className="rounded-[3px] border border-[#08eaa0]/35 px-1.5 py-0.5 text-[9px] font-bold text-white/75 hover:border-[#08eaa0] hover:text-[#08eaa0]"
                  >
                    إعادة
                  </button>
                )}
              </div>
            </div>
            <input
              type="range"
              aria-label={lim.labelAr}
              min={lim.min}
              max={lim.max}
              step={0.01}
              value={val}
              onChange={(e) => handleChangeFit(activeFitKey, Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[#08eaa0]"
            />
            <div className="mt-0.5 flex justify-between text-[9px] text-white/40">
              <span>ضيق</span>
              <span>عادي</span>
              <span>واسع</span>
            </div>
          </div>
        );
      })()}

      {/* Clear buttons for Hat / Accessories */}
      {activeCategory === 'hats' && wardrobe.hatId && (
        <button
          type="button"
          onClick={() => updateWardrobe((w) => ({ ...w, hatId: null }))}
          className="shrink-0 rounded-[4px] border border-red-400/40 bg-red-950/35 py-1 text-[11px] font-bold text-red-200 hover:bg-red-900/45"
        >
          إزالة القبعة الحالية
        </button>
      )}
      {activeCategory === 'accessories' && wardrobe.accessories.length > 0 && (
        <button
          type="button"
          onClick={() => updateWardrobe((w) => ({ ...w, accessories: [] }))}
          className="shrink-0 rounded-[4px] border border-red-400/40 bg-red-950/35 py-1 text-[11px] font-bold text-red-200 hover:bg-red-900/45"
        >
          إزالة جميع الإكسسوارات ({wardrobe.accessories.length})
        </button>
      )}

      {/* Dedicated scroll container wrapping grid (unified scroll on phone landscape, pinned controls on desktop/portrait) */}
      <div
        className={
          isLandscapeMobile
            ? 'shrink-0'
            : 'min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pl-1 pr-0.5 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]'
        }
        style={isLandscapeMobile ? undefined : { WebkitOverflowScrolling: 'touch' }}
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="grid grid-cols-2 gap-1.5 pb-6 content-start">
          {activeCategoryItems.map((item) => {
            const equipped = isItemEquipped(item);
            const colInfo = equipped
              ? resolveWardrobeColor(
                  item,
                  activeCategory === 'tops'
                    ? wardrobe.topColorId
                    : activeCategory === 'bottoms'
                      ? wardrobe.bottomColorId
                      : activeCategory === 'shoes'
                        ? wardrobe.shoeColorId
                        : activeCategory === 'hairstyles'
                          ? wardrobe.hairColorId
                          : activeCategory === 'hats'
                            ? wardrobe.hatColorId
                            : wardrobe.accessories.find((a) => a.itemId === item.id)?.colorId,
                )
              : item.colors[0];

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleEquipItem(item)}
                className={`group flex flex-col justify-between gap-1 rounded-[4px] border p-2 text-right transition-all ${
                  equipped
                    ? 'border-[#08eaa0] bg-[#0a231c] shadow-[0_0_10px_rgba(8,234,160,0.22)]'
                    : 'border-[#25363d] bg-[#091216] hover:border-[#08eaa0]/65'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-1.5">
                  <WardrobeItemThumbnail
                    category={activeCategory}
                    itemId={item.id}
                    primary={colInfo?.primary ?? '#ffffff'}
                    secondary={colInfo?.secondary}
                    accent={colInfo?.secondary ?? '#08eaa0'}
                  />
                  <div className="flex flex-col items-end gap-1">
                    {item.hasCloth && (
                      <span className="rounded bg-[#08eaa0]/15 px-1 text-[9px] font-bold text-[#08eaa0]">
                        قماش
                      </span>
                    )}
                    {equipped && (
                      <Check className="h-3.5 w-3.5 text-[#08eaa0]" aria-hidden="true" />
                    )}
                  </div>
                </div>
                <span className="line-clamp-2 text-[11px] font-bold leading-snug text-white group-hover:text-[#08eaa0]">
                  {item.nameAr}
                </span>
                <span className="text-[9px] text-white/45">
                  {item.colors.length === 1
                    ? 'لون واحد'
                    : item.colors.length === 2
                      ? 'لونان'
                      : item.colors.length <= 10
                        ? `${item.colors.length} ألوان`
                        : `${item.colors.length} لوناً`}
                </span>
              </button>
            );
          })}
          {activeCategoryItems.length === 0 && (
            <p className="col-span-2 py-8 text-center text-xs text-white/50">
              لا توجد عناصر مطابقة للبحث
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const renderToolContent = () => {
    if (activeTool === 'info') {
      return (
        <div className="space-y-3 p-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#5eb086]">اسم الشخصية</label>
            <input
              type="text"
              value={character.nameAr}
              placeholder={DEFAULT_UNNAMED_CHARACTER}
              maxLength={40}
              onChange={(e) =>
                setCharacter((prev) => ({ ...prev, nameAr: e.target.value }))
              }
              onBlur={(e) => {
                const next = normalizeCharacterName(e.target.value);
                if (e.target.value !== next) {
                  setCharacter((prev) => ({ ...prev, nameAr: next }));
                }
              }}
              className="w-full rounded-[4px] border border-[#2c3b42] bg-[#081317] px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-[#08eaa0] focus:outline-none"
            />
            <p className="text-[10px] text-white/50">
              إذا تُرك الاسم فارغاً فسيُحفظ تلقائياً باسم «{DEFAULT_UNNAMED_CHARACTER}».
            </p>
          </div>
          <div className="rounded-[4px] border border-[#08eaa0]/25 bg-[#071518] p-2.5 text-[11px] leading-relaxed text-white/75">
            إجمالي خزانة كارين: <strong className="text-[#08eaa0]">{WARDROBE_COUNTS.total}</strong> قطعة
            ({WARDROBE_COUNTS.tops} قميص/فستان، {WARDROBE_COUNTS.bottoms} بنطال/شورت،{' '}
            {WARDROBE_COUNTS.shoes} حذاء حديث، {WARDROBE_COUNTS.hairstyles} تسريحة،{' '}
            {WARDROBE_COUNTS.hats} قبعة، {WARDROBE_COUNTS.accessories} إكسسوار).
          </div>
          {onDeleteCharacter && character.id !== 'karin_main' && (
            <button
              type="button"
              onClick={() => {
                isDeletedRef.current = true;
                onDeleteCharacter(character.id);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-red-400/50 bg-red-950/35 py-2 text-xs font-bold text-red-200 hover:bg-red-900/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>حذف هذه الشخصية</span>
            </button>
          )}
        </div>
      );
    }

    if (activeTool === 'body') {
      const activeGender = character.genderStyle ?? 'neutral';
      const activeShape = character.faceShape ?? 'oval';
      const activeEye = character.eyeStyle ?? 'determined';
      const activeBrow = character.eyebrowStyle ?? 'straight';
      const activeNose = character.noseStyle ?? 'defined';
      const activeMouth = character.mouthStyle ?? 'confident';
      const activeBeard = character.facialHair ?? 'none';

      const focusFaceCamera = () => {
        const cam = cameraRef.current;
        const ctrl = controlsRef.current;
        if (!cam || !ctrl) return;
        ctrl.target.set(0, 1.54, 0);
        cam.position.set(0, 1.56, 1.05);
        ctrl.update();
      };

      const renderChipGroup = <T extends string>(
        title: string,
        options: Array<{ id: T; label: string }>,
        selected: T,
        onSelect: (id: T) => void,
      ) => (
        <div>
          <p className="mb-1 text-[11px] font-bold text-[#5eb086]">{title}</p>
          <div className="flex flex-wrap gap-1">
            {options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt.id)}
                className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                  selected === opt.id
                    ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                    : 'border-[#25363d] bg-[#091216] text-white/75 hover:border-[#08eaa0]/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      );

      return (
        <div className="space-y-3 p-3 text-xs">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={focusFaceCamera}
              className="flex-1 rounded-[4px] border border-[#08eaa0]/45 bg-[#081b18] py-1 text-[10px] font-bold text-[#08eaa0] hover:bg-[#0f3429]"
            >
              تقريب الوجه
            </button>
            <button
              type="button"
              onClick={handleResetCamera}
              className="flex-1 rounded-[4px] border border-[#2c3b42] bg-[#091318] py-1 text-[10px] font-bold text-white/80 hover:border-[#08eaa0]"
            >
              عرض كامل
            </button>
          </div>

          {renderChipGroup('نوع الملامح', GENDER_FACE_OPTIONS, activeGender, handleSelectGender)}
          {renderChipGroup('شكل الوجه', FACE_SHAPE_OPTIONS, activeShape, (faceShape) =>
            setCharacter((prev) => ({ ...prev, faceShape })),
          )}
          {renderChipGroup('شكل العيون', EYE_STYLE_OPTIONS, activeEye, (eyeStyle) =>
            setCharacter((prev) => ({ ...prev, eyeStyle })),
          )}
          {renderChipGroup('الحواجب', EYEBROW_OPTIONS, activeBrow, (eyebrowStyle) =>
            setCharacter((prev) => ({ ...prev, eyebrowStyle })),
          )}
          {renderChipGroup('الأنف', NOSE_OPTIONS, activeNose, (noseStyle) =>
            setCharacter((prev) => ({ ...prev, noseStyle })),
          )}
          {renderChipGroup('الفم والتعبير', MOUTH_OPTIONS, activeMouth, (mouthStyle) =>
            setCharacter((prev) => ({ ...prev, mouthStyle })),
          )}
          {renderChipGroup('الذقن / اللحية', FACIAL_HAIR_OPTIONS, activeBeard, (facialHair) =>
            setCharacter((prev) => ({ ...prev, facialHair })),
          )}

          <div>
            <p className="mb-1.5 text-[11px] font-bold text-[#5eb086]">لون البشرة</p>
            <div className="flex flex-wrap gap-1.5">
              {SKIN_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCharacter((prev) => ({ ...prev, skinColor: hex }))}
                  className={`h-6 w-6 rounded-full border-2 ${character.skinColor === hex ? 'border-[#08eaa0]' : 'border-white/25'}`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-bold text-[#5eb086]">لون العينين</p>
            <div className="flex flex-wrap gap-1.5">
              {EYE_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCharacter((prev) => ({ ...prev, eyeColor: hex }))}
                  className={`h-6 w-6 rounded-full border-2 ${character.eyeColor === hex ? 'border-[#08eaa0]' : 'border-white/25'}`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="border-t border-white/10 pt-2 space-y-2.5">
            {(
              [
                ['heightScale', 'الطول', 0.88, 1.12, 1.0, 'أقصر', 'أطول'],
                ['headScale', 'حجم الرأس', 0.9, 1.1, 1.0, 'أصغر', 'أكبر'],
                ['shoulderWidth', 'عرض الأكتاف', 0.88, 1.16, 1.0, 'أضيق', 'أعرض'],
                ['waistWidth', 'عرض الخصر', 0.84, 1.12, 0.96, 'أضيق', 'أعرض'],
                ['hipWidth', 'عرض الورك', 0.88, 1.14, 1.0, 'أضيق', 'أعرض'],
              ] as const
            ).map(([key, label, min, max, fallback, minLabel, maxLabel]) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-[11px] text-white/80">
                  <span>{label}</span>
                  <span className="text-[#08eaa0]" dir="ltr">
                    {Math.round(((character[key] as number | undefined) ?? fallback) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  aria-label={label}
                  min={min}
                  max={max}
                  step={0.01}
                  value={(character[key] as number | undefined) ?? fallback}
                  onChange={(e) =>
                    setCharacter((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full accent-[#08eaa0]"
                />
                <div className="flex justify-between text-[9.5px] text-white/45">
                  <span>{maxLabel}</span>
                  <span>متوازن</span>
                  <span>{minLabel}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activeTool === 'wind') {
      return (
        <div className="space-y-3 p-3 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-white/85">
              <span>قوة الرياح (محاكاة Verlet)</span>
              <span className="text-[#08eaa0]">{Math.round(windStrength * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.8}
              step={0.05}
              value={windStrength}
              onChange={(e) => setWindStrength(Number(e.target.value))}
              className="w-full accent-[#08eaa0]"
            />
          </div>
          <p className="text-[11px] leading-relaxed text-white/60">
            الرياح تحرّك الملابس الفضفاضة، الوشاح، الرداء، الفساتين، التنانير والشعر الطويل مع تصادم الجسم والأرض.
          </p>
          <button
            type="button"
            onClick={() => setWireframe((v) => !v)}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border py-2 text-xs font-bold ${
              wireframe
                ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                : 'border-[#2c3b42] bg-[#091318] text-white'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            <span>{wireframe ? 'إيقاف الشبكة السلكية' : 'عرض الشبكة السلكية'}</span>
          </button>
        </div>
      );
    }

    if (activeTool === 'export') {
      const handleExportGlb = () => {
        if (isExportingGlb) return;
        setIsExportingGlb(true);
        void exportCharacterAsGlb(latestCharacterRef.current)
          .then(({ filename, byteLength }) => {
            const mb = (byteLength / (1024 * 1024)).toFixed(2);
            showToast(`تم تنزيل ${filename} (${mb} MB)`);
            void pushAppNotification({
              kind: 'success',
              titleAr: 'تم تنزيل GLB بنجاح',
              bodyAr: `تم تصدير وتنزيل الملف "${filename}" بحجم ${mb} ميجابايت مع تضمين جميع الخامات.`,
              titleEn: 'GLB Downloaded',
              bodyEn: `Exported ${filename} (${mb} MB) with embedded textures.`,
              route: 'studio',
            });
          })
          .catch((err) => {
            const reason =
              err instanceof Error ? err.message : 'تعذر تصدير ملف GLB، حاول مرة أخرى.';
            showToast(`فشل تصدير GLB: ${reason}`);
            void pushAppNotification({
              kind: 'error',
              titleAr: 'فشل تنزيل GLB',
              bodyAr: reason,
              titleEn: 'GLB Export Failed',
              bodyEn: reason,
              route: 'studio',
            });
          })
          .finally(() => {
            setIsExportingGlb(false);
          });
      };

      return (
        <div className="space-y-2 p-3">
          <button
            type="button"
            disabled={isSavingAndBaking}
            onClick={() => void handleSave()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] bg-[#08eaa0] py-2 text-xs font-extrabold text-[#04100d] disabled:opacity-65"
          >
            {isSavingAndBaking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>
              {isSavingAndBaking ? 'جارٍ حفظ وتجهيز الشخصية...' : 'حفظ وتفعيل الشخصية'}
            </span>
          </button>
          <button
            type="button"
            disabled={isExportingGlb}
            onClick={handleExportGlb}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#08eaa0]/45 bg-[#081b18] py-2 text-xs font-bold text-[#08eaa0] disabled:opacity-60"
          >
            {isExportingGlb ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{isExportingGlb ? 'جارٍ تجهيز وتصدير GLB...' : 'تصدير ملف GLB'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                const { filename } = exportCharacterAsJson(latestCharacterRef.current);
                showToast(`تم تصدير ${filename}`);
                void pushAppNotification({
                  kind: 'success',
                  titleAr: 'تم تنزيل JSON',
                  bodyAr: `تم حفظ إعدادات الشخصية في الملف "${filename}".`,
                  titleEn: 'JSON Exported',
                  bodyEn: `Saved character preset to ${filename}.`,
                  route: 'studio',
                });
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'فشل تصدير ملف JSON.';
                showToast(msg);
                void pushAppNotification({
                  kind: 'error',
                  titleAr: 'فشل تصدير JSON',
                  bodyAr: msg,
                  titleEn: 'JSON Export Failed',
                  bodyEn: msg,
                  route: 'studio',
                });
              }
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#2c3b42] bg-[#091318] py-2 text-xs font-bold text-white"
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>تصدير ملف JSON</span>
          </button>
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#050b0e] text-white"
      dir="rtl"
    >
      {/* Top Studio Header Bar (ultra-compact on phone landscape & portrait, single clean row) */}
      <header
        className={`relative z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[#08eaa0]/25 bg-[#050b0e]/95 ${
          isLandscapeMobile ? 'h-10 px-2' : 'h-12 px-2.5 sm:px-4'
        }`}
      >
        <CsEmeraldLine position="bottom" />
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={handleBack}
            aria-label="رجوع"
            title="رجوع إلى الشخصيات المصممة"
            className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-[4px] border border-[#2c3b42] bg-[#0a1418] text-xs font-bold text-white hover:border-[#08eaa0] hover:text-[#08eaa0] ${
              isLandscapeMobile ? 'h-7 px-2 text-[10.5px]' : 'px-2 py-1 sm:px-2.5'
            }`}
          >
            <ArrowRight className="h-3.5 w-3.5 text-[#08eaa0]" />
            <span>رجوع</span>
          </button>
          <span
            className={`truncate font-extrabold tracking-wide text-[#08eaa0] ${
              isLandscapeMobile ? 'text-[11px]' : 'hidden text-xs sm:inline sm:text-sm'
            }`}
          >
            استوديو كارين
          </span>
          {!isLandscapeMobile && (
            <span className="hidden text-[11px] text-white/50 md:inline">
              · {WARDROBE_COUNTS.total} قطعة ملابس وتسريحات وإكسسوارات
            </span>
          )}
          {autoSavedFlash && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#08eaa0]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#08eaa0]">
              <Check className="h-3 w-3" aria-hidden="true" />
              <span className={isLandscapeMobile ? 'hidden' : 'hidden sm:inline'}>محفوظ</span>
            </span>
          )}
        </div>

        <div
          className="flex shrink-0 items-center gap-1 rounded-[4px] border border-[#2c3b42] bg-[#081317] p-0.5"
          role="group"
          aria-label="اختيار الجنس"
        >
          {(
            [
              { id: 'feminine', label: 'أنثوي' },
              { id: 'masculine', label: 'ذكوري' },
            ] as const
          ).map((g) => {
            const isSelected =
              g.id === 'masculine'
                ? character.genderStyle === 'masculine'
                : character.genderStyle !== 'masculine';
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handleSelectGender(g.id)}
                className={`rounded-[3px] font-bold transition-colors ${
                  isLandscapeMobile ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11px]'
                } ${
                  isSelected
                    ? 'bg-[#08eaa0] text-[#04100d]'
                    : 'text-white/75 hover:bg-[#0f2429] hover:text-white'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {statusNote && !isLandscapeMobile && (
            <span className="hidden rounded bg-[#08eaa0]/15 px-2 py-0.5 text-[11px] font-bold text-[#08eaa0] lg:inline">
              {statusNote}
            </span>
          )}
          <button
            type="button"
            onClick={handleRandomize}
            title="تنسيق عشوائي"
            aria-label="تنسيق عشوائي"
            className={`inline-flex items-center justify-center gap-1 rounded-[4px] border border-[#2c3b42] bg-[#0a1418] text-xs font-bold text-white hover:border-[#08eaa0] hover:text-[#08eaa0] ${
              isLandscapeMobile ? 'h-7 w-7 p-0' : 'px-2 py-1 sm:px-2.5'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            {!isLandscapeMobile && <span className="hidden sm:inline">عشوائي</span>}
          </button>
          <button
            type="button"
            onClick={handleSave}
            title="حفظ"
            aria-label="حفظ"
            className={`inline-flex items-center justify-center gap-1 rounded-[4px] border border-[#08eaa0]/65 bg-[#0a231c] text-xs font-bold text-[#08eaa0] hover:bg-[#0f3429] ${
              isLandscapeMobile ? 'h-7 w-7 p-0' : 'px-2 py-1 sm:px-2.5'
            }`}
          >
            <Save className="h-3.5 w-3.5" />
            {!isLandscapeMobile && <span className="hidden sm:inline">حفظ</span>}
          </button>
          <button
            type="button"
            onClick={() => {
              const normalized = {
                ...latestCharacterRef.current,
                nameAr: normalizeCharacterName(latestCharacterRef.current.nameAr),
              };
              latestCharacterRef.current = normalized;
              saveCharacterConfig(normalized);
              onEnterWorldWithCharacter(normalized);
            }}
            className={`inline-flex items-center gap-1 rounded-[4px] bg-[#08eaa0] font-extrabold text-[#04100d] hover:brightness-110 ${
              isLandscapeMobile ? 'h-7 px-2 text-[11px]' : 'px-2.5 py-1 text-xs'
            }`}
          >
            <Play className="h-3 w-3 fill-current" />
            <span>تجربة</span>
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Live 3D Studio Canvas */}
        <div
          ref={viewportRef}
          className="absolute inset-0 h-full w-full"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, #0e2426 0%, #050b0e 65%, #030709 100%)',
          }}
        />
        {isModelLoading && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#050b0e]/60 px-6"
          >
            <div className="w-60 space-y-2 rounded-xl border border-[#08eaa0]/45 bg-[#050b0e]/95 px-4 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between text-xs font-bold text-[#08eaa0]">
                <span>جارٍ تحميل الشخصية...</span>
                <span className="font-mono tabular-nums text-white/85">
                  {modelLoadProgress}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="جارٍ تحميل الشخصية"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={modelLoadProgress}
                className="h-2 w-full overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#059669] via-[#08eaa0] to-[#6ee7b7] transition-[width] duration-150 ease-out"
                  style={{ width: `${modelLoadProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* RIGHT VERTICAL RAIL: Wardrobe Category Icons (Phone Landscape & Desktop) */}
        <aside
          className={`relative z-20 h-full shrink-0 ${
            isLandscapeMobile ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div
            className={`flex h-full min-h-0 flex-col border-l border-[#08eaa0]/25 bg-[#050b0e] ${
              isLandscapeMobile ? 'w-[62px]' : 'w-[76px]'
            }`}
          >
            {!isLandscapeMobile && <CsPanelTitle title="الأقسام" compact />}
            <div
              className={`flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-contain touch-pan-y [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin] ${
                isLandscapeMobile ? 'gap-1 py-1.5' : 'gap-2 py-2'
              }`}
              style={{ WebkitOverflowScrolling: 'touch' }}
              onWheel={(e) => e.stopPropagation()}
            >
              {WARDROBE_CATEGORY_META.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                const active = wardrobePopupOpen && activeCategory === cat.id;
                return (
                  <CsTokenBox
                    key={cat.id}
                    active={active}
                    rarity={active ? 'emerald' : 'none'}
                    size={isLandscapeMobile ? 'xs' : 'md'}
                    title={cat.labelAr}
                    onClick={() => {
                      if (wardrobePopupOpen && activeCategory === cat.id) {
                        setWardrobePopupOpen(false);
                      } else {
                        setActiveCategory(cat.id);
                        setSearchQuery('');
                        setWardrobePopupOpen(true);
                        setActiveTool(null);
                        focusCameraForCategory(cat.id);
                      }
                    }}
                  >
                    <div className="flex flex-col items-center justify-center gap-0.5 text-center">
                      <Icon
                        className={`${isLandscapeMobile ? 'h-3 w-3' : 'h-4 w-4'} ${
                          active ? 'text-[#08eaa0]' : 'text-white/75'
                        }`}
                      />
                      <span
                        className={`font-bold leading-none text-white/90 ${
                          isLandscapeMobile ? 'text-[7.5px]' : 'text-[9px]'
                        }`}
                      >
                        {cat.shortAr}
                      </span>
                      {!isLandscapeMobile && (
                        <span className="text-[8px] text-[#08eaa0]/80">
                          {WARDROBE_COUNTS[cat.id]}
                        </span>
                      )}
                    </div>
                  </CsTokenBox>
                );
              })}

              {isLandscapeMobile && (
                <CsTokenBox
                  active={Boolean(activeTool)}
                  rarity={activeTool ? 'emerald' : 'none'}
                  size="xs"
                  title="أدوات الاستوديو"
                  onClick={() => {
                    if (activeTool) {
                      setActiveTool(null);
                    } else {
                      setActiveTool('body');
                      setWardrobePopupOpen(false);
                    }
                  }}
                >
                  <div className="flex flex-col items-center justify-center gap-0.5 text-center">
                    <SlidersHorizontal
                      className={`h-3 w-3 ${activeTool ? 'text-[#08eaa0]' : 'text-white/75'}`}
                    />
                    <span className="text-[7.5px] font-bold leading-none text-white/90">
                      أدوات
                    </span>
                  </div>
                </CsTokenBox>
              )}
            </div>
          </div>
        </aside>

        {/* FLOATING WARDROBE POPUP WINDOW
            - Phone Landscape: pinned to user's physical LEFT side, leaving character clear in CENTER
            - Phone Portrait: compact bottom sheet
            - Desktop: floating right-side drawer */}
        {wardrobePopupOpen && (
          <div
            role="dialog"
            aria-label={
              WARDROBE_CATEGORY_META.find((m) => m.id === activeCategory)?.labelAr ??
              'خزانة كارين'
            }
            onWheel={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className={
              isLandscapeMobile
                ? 'absolute top-2 bottom-2 left-2 z-30 flex w-[min(264px,34vw)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e]/95 shadow-[0_18px_48px_rgba(0,0,0,0.85)]'
                : 'absolute inset-x-2.5 bottom-2.5 z-30 flex h-[min(340px,46vh)] max-h-[calc(100%-20px)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e] shadow-[0_20px_54px_rgba(0,0,0,0.82)] md:inset-x-auto md:top-3.5 md:right-[88px] md:bottom-auto md:h-[min(600px,calc(100%-28px))] md:w-[300px]'
            }
          >
            <div className="relative flex shrink-0 items-center justify-between bg-[#081317] px-3 py-1.5 text-xs font-bold text-[#08eaa0]">
              <CsEmeraldLine position="top" />
              <span className="truncate">
                {WARDROBE_CATEGORY_META.find((m) => m.id === activeCategory)?.labelAr ?? ''} (
                {WARDROBE_COUNTS[activeCategory]})
              </span>
              <button
                type="button"
                onClick={() => setWardrobePopupOpen(false)}
                className="rounded-[4px] border border-[#08eaa0]/35 p-1 text-white/75 hover:border-[#08eaa0] hover:text-white"
                aria-label="إغلاق النافذة"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <CsEmeraldLine position="bottom" />
            </div>
            {renderWardrobeContent()}
          </div>
        )}

        {/* FLOATING TOOL POPUP WINDOW (mutually exclusive with wardrobe popup) */}
        {activeTool && (
          <div
            role="dialog"
            aria-label="أدوات الاستوديو"
            onWheel={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className={
              isLandscapeMobile
                ? 'absolute top-2 bottom-2 left-2 z-30 flex w-[min(264px,34vw)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e]/95 shadow-[0_18px_48px_rgba(0,0,0,0.85)]'
                : 'absolute inset-x-2.5 bottom-2.5 z-30 flex max-h-[min(360px,50vh)] min-h-0 flex-col overflow-hidden rounded-[6px] border border-[#08eaa0]/55 bg-[#050b0e] shadow-[0_20px_54px_rgba(0,0,0,0.82)] md:inset-x-auto md:top-3.5 md:left-[76px] md:bottom-auto md:w-[272px] md:max-h-[calc(100%-28px)]'
            }
          >
            <div className="relative flex shrink-0 items-center justify-between bg-[#081317] px-3 py-1.5 text-xs font-bold text-[#5eb086]">
              <CsEmeraldLine position="top" />
              <span>
                {activeTool === 'info'
                  ? 'بيانات الشخصية'
                  : activeTool === 'body'
                    ? 'الوجه والجسم'
                    : activeTool === 'wind'
                      ? 'الرياح والقماش'
                      : 'الحفظ والتصدير'}
              </span>
              <button
                type="button"
                onClick={() => setActiveTool(null)}
                className="rounded-[4px] border border-[#08eaa0]/35 p-1 text-white/75 hover:border-[#08eaa0] hover:text-white"
                aria-label="إغلاق النافذة"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <CsEmeraldLine position="bottom" />
            </div>

            {/* Mobile & Phone Landscape tool switcher tabs (rendered only when desktop rail is hidden) */}
            {(isLandscapeMobile || !isDesktopMd) && (
              <div className="flex shrink-0 gap-1 border-b border-white/10 p-1.5">
                {(
                  [
                    ['info', 'بيانات'],
                    ['body', 'الوجه'],
                    ['wind', 'الرياح'],
                    ['export', 'تصدير'],
                  ] as const
                ).map(([tid, lbl]) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => setActiveTool(tid)}
                    className={`flex-1 rounded-[4px] border py-1 text-[10.5px] font-bold ${
                      activeTool === tid
                        ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                        : 'border-white/15 bg-[#091216] text-white/70'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            <div
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pb-2 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]"
              style={{ WebkitOverflowScrolling: 'touch' }}
              onWheel={(e) => e.stopPropagation()}
            >
              {renderToolContent()}
            </div>
          </div>
        )}

        {/* Spacer over center canvas */}
        <div className="pointer-events-none flex-1" />

        {/* DESKTOP LEFT RAIL: Studio Tool Icons (mounted only on desktop to prevent duplicate DOM) */}
        {!isLandscapeMobile && isDesktopMd && (
          <aside className="relative z-20 flex h-full shrink-0">
            <div className="flex h-full min-h-0 w-[64px] flex-col border-r border-[#08eaa0]/25 bg-[#050b0e]">
              <CsPanelTitle title="أدوات" compact />
              <div
                className="flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto overscroll-contain touch-pan-y py-2 [scrollbar-color:#08eaa0_#081519] [scrollbar-width:thin]"
                style={{ WebkitOverflowScrolling: 'touch' }}
                onWheel={(e) => e.stopPropagation()}
              >
                {(
                  [
                    { id: 'info', label: 'بيانات', Icon: Info },
                    { id: 'body', label: 'الوجه', Icon: User },
                    { id: 'wind', label: 'الرياح', Icon: Wind },
                    { id: 'export', label: 'تصدير', Icon: Download },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <CsTokenBox
                    key={id}
                    active={activeTool === id}
                    size="sm"
                    title={label}
                    onClick={() => {
                      setActiveTool((cur) => (cur === id ? null : id));
                      setWardrobePopupOpen(false);
                    }}
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <Icon
                        className={`h-3.5 w-3.5 ${activeTool === id ? 'text-[#08eaa0]' : 'text-white/75'}`}
                      />
                      <span className="text-[8px] font-bold text-white/80">{label}</span>
                    </div>
                  </CsTokenBox>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Transport / Category Dock */}
      <footer className="relative z-20 flex shrink-0 flex-col border-t border-[#08eaa0]/25 bg-[#050b0e]">
        <CsEmeraldLine position="top" />

        {/* Portrait Mobile Category Quick Tabs (hidden on phone landscape where right vertical rail is used) */}
        {!isLandscapeMobile && (
          <div className="flex items-center justify-between gap-1 overflow-x-auto border-b border-white/10 px-1.5 py-1.5 [scrollbar-width:none] md:hidden">
            {WARDROBE_CATEGORY_META.map((cat) => {
              const active = wardrobePopupOpen && activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    if (active) {
                      setWardrobePopupOpen(false);
                    } else {
                      setActiveCategory(cat.id);
                      setSearchQuery('');
                      setWardrobePopupOpen(true);
                      setActiveTool(null);
                      focusCameraForCategory(cat.id);
                    }
                  }}
                  className={`shrink-0 rounded-[4px] border px-1.5 py-1 text-[9.5px] font-bold ${
                    active
                      ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                      : 'border-[#25363d] bg-[#091216] text-white/80'
                  }`}
                >
                  {cat.shortAr}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                if (activeTool) {
                  setActiveTool(null);
                } else {
                  setActiveTool('body');
                  setWardrobePopupOpen(false);
                }
              }}
              className={`shrink-0 rounded-[4px] border px-1.5 py-1 text-[9.5px] font-bold ${
                activeTool
                  ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                  : 'border-[#25363d] bg-[#091216] text-white/80'
              }`}
            >
              أدوات
            </button>
          </div>
        )}

        {/* Compact Animation & Control Bar (Desktop + Phone Landscape) */}
        <div
          className={`items-center justify-between gap-2 overflow-x-auto [scrollbar-width:none] ${
            isLandscapeMobile ? 'flex h-9 px-2' : 'hidden h-11 px-4 md:flex'
          }`}
        >
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className={`inline-flex items-center justify-center rounded-[4px] border border-[#08eaa0]/45 bg-[#0a231c] text-[#08eaa0] ${
                isLandscapeMobile ? 'h-6 w-6' : 'h-7 w-7'
              }`}
              title={isPlaying ? 'إيقاف الحركة' : 'تشغيل الحركة'}
              aria-label={isPlaying ? 'إيقاف الحركة' : 'تشغيل الحركة'}
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            {ANIM_OPTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAnimState(a.id)}
                className={`shrink-0 rounded-[4px] border font-bold ${
                  isLandscapeMobile ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
                } ${
                  animState === a.id
                    ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                    : 'border-[#25363d] bg-[#091216] text-white/75 hover:border-[#08eaa0]/60'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWindStrength((w) => (w > 0.1 ? 0 : 0.75))}
              title={windStrength > 0.1 ? 'الرياح: فعّالة' : 'الرياح: متوقفة'}
              aria-label={windStrength > 0.1 ? 'الرياح: فعّالة' : 'الرياح: متوقفة'}
              className={`inline-flex items-center gap-1 rounded-[4px] border font-bold ${
                isLandscapeMobile ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
              } ${
                windStrength > 0.1
                  ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                  : 'border-[#25363d] bg-[#091216] text-white/70'
              }`}
            >
              <Wind className="h-3 w-3" />
              {!isLandscapeMobile && (
                <span>{windStrength > 0.1 ? 'الرياح: فعّالة' : 'الرياح: متوقفة'}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              title="دوران"
              aria-label="دوران"
              className={`inline-flex items-center gap-1 rounded-[4px] border font-bold ${
                isLandscapeMobile ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
              } ${
                autoRotate
                  ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                  : 'border-[#25363d] bg-[#091216] text-white/70'
              }`}
            >
              <RotateCw className="h-3 w-3" />
              {!isLandscapeMobile && <span>دوران</span>}
            </button>
            <button
              type="button"
              onClick={handleResetCamera}
              title="إعادة الكاميرا"
              aria-label="إعادة الكاميرا"
              className={`inline-flex items-center gap-1 rounded-[4px] border border-[#25363d] bg-[#091216] font-bold text-white/75 hover:border-[#08eaa0] ${
                isLandscapeMobile ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
              }`}
            >
              <RotateCcw className="h-3 w-3" />
              {!isLandscapeMobile && <span>إعادة الكاميرا</span>}
            </button>
          </div>
        </div>
      </footer>

      {isSavingAndBaking && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#04090c]/75 backdrop-blur-xs"
        >
          <div className="flex flex-col items-center gap-2.5 rounded-[8px] border border-[#08eaa0]/60 bg-[#061116] px-6 py-4 shadow-[0_18px_48px_rgba(0,0,0,0.85)]">
            <Loader2 className="h-6 w-6 animate-spin text-[#08eaa0]" />
            <p className="text-sm font-extrabold text-white">
              جارٍ حفظ وتجهيز الشخصية للعب...
            </p>
            <p className="text-[11px] text-[#8ab7ad]">
              يتم دمج الأجزاء الثابتة بأمان وحفظها محلياً بدون أي أذونات
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
