import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudDownload,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Grid2x2,
  HardDrive,
  Info,
  Loader2,
  PackageCheck,
  Palette,
  Pause,
  Play,
  Rewind,
  FastForward,
  RotateCcw,
  RotateCw,
  Save,
  Shield,
  Shirt,
  Shuffle,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sword,
  Upload,
  User,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
  Check,
  Crown,
  Footprints,
  Hand,
  Gem,
} from 'lucide-react';
import type { VRM } from '@pixiv/three-vrm';
import {
  saveOfflineModelBinary,
  type KarinCharacterConfig,
} from '../data/characterSystem';
import {
  CHARACTER_STUDIO_FULL_CATALOG,
  CS_CATALOG_STATS,
  CS_TRAIT_LABELS_AR,
  CS_TRAIT_ORDER,
  getCatalogItemsFor,
  getDefaultEquippedKeys,
  type CsCatalogItem,
  type CsCollectionId,
  type CsTraitCategory,
} from '../data/characterStudioCatalog';
import {
  applyVrmMaterialTint,
  buildEquippedVrmBundle,
  disposeVrmResources,
  listCachedTraitKeys,
  parseVrmBinary,
  resolveAndLoadTraitBinary,
  VrmExpressionController,
  type VrmEmotionKey,
  type VrmMaterialInfo,
} from '../engine/vrmStudioManager';
import {
  loadRetargetedMixamoClip,
  STUDIO_ANIMATIONS,
} from '../engine/vrmFbxAnimator';
import {
  loadSavedStudioState,
  saveStudioState,
} from '../engine/vrmStudioState';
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
  CsEmeraldLine,
  CsPanelTitle,
  CsTokenBox,
} from './CharacterStudioFrame';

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

type ToolId = 'info' | 'emotions' | 'materials' | 'export' | null;
type SourceFilter = 'all' | 'bundled' | 'cached' | 'remote';

interface CharacterStudioEditorProps {
  initialCharacter: KarinCharacterConfig;
  initialTab?: EditorTab;
  onSaveAndActivate: (character: KarinCharacterConfig) => void;
  onEnterWorldWithCharacter: (character: KarinCharacterConfig) => void;
  onAssetPackInstalled?: () => void;
  onDeleteCharacter?: (id: string) => void;
  onBack: () => void;
}

const COLLECTION_OPTIONS: Array<{
  id: CsCollectionId;
  label: string;
  shortLabel: string;
  count: number;
}> = [
  { id: 'anata_female', label: 'أناتا (فتاة)', shortLabel: 'فتاة', count: 96 },
  { id: 'anata_male', label: 'أناتا (شاب)', shortLabel: 'شاب', count: 93 },
  { id: 'on1force', label: 'أوني فورس', shortLabel: 'أوني', count: 106 },
];

const TRAIT_CAMERA_TARGETS: Record<
  CsTraitCategory,
  { targetY: number; distance: number; azimuth?: number }
> = {
  Body: { targetY: 0.74, distance: 3.95, azimuth: 0 },
  Head: { targetY: 1.48, distance: 1.95, azimuth: 0 },
  Chest: { targetY: 1.04, distance: 2.65, azimuth: 0 },
  Hands: { targetY: 0.88, distance: 2.6, azimuth: 0 },
  Waist: { targetY: 0.78, distance: 2.55, azimuth: 0 },
  Shoes: { targetY: 0.16, distance: 2.35, azimuth: 0 },
  Neck: { targetY: 1.28, distance: 2.05, azimuth: 0 },
  Weapon: { targetY: 0.92, distance: 2.95, azimuth: 0.45 },
};

const TRAIT_ICON_IMG: Partial<Record<CsTraitCategory, string>> = {
  Body: '/character-studio/runtime/ui/traits/body.png',
  Head: '/character-studio/runtime/ui/traits/head.png',
  Chest: '/character-studio/runtime/ui/traits/torso.png',
  Waist: '/character-studio/runtime/ui/traits/legs.png',
  Shoes: '/character-studio/runtime/ui/traits/shoes.png',
  Neck: '/character-studio/runtime/ui/traits/accessories.png',
};

const TRAIT_FALLBACK_ICON: Record<CsTraitCategory, typeof User> = {
  Body: User,
  Head: Crown,
  Chest: Shirt,
  Hands: Hand,
  Waist: Shield,
  Shoes: Footprints,
  Neck: Gem,
  Weapon: Sword,
};

const EMOTION_LABELS_AR: Record<VrmEmotionKey, string> = {
  neutral: 'محايد',
  happy: 'سعيد',
  angry: 'غاضب',
  sad: 'حزين',
  relaxed: 'مسترخٍ',
  surprised: 'متفاجئ',
};

const QUICK_COLOR_SWATCHES = [
  '#ffffff',
  '#1e293b',
  '#08eaa0',
  '#38bdf8',
  '#ffb65d',
  '#f43f5e',
  '#a78bfa',
  '#8b5cf6',
  '#e2c290',
  '#475569',
];

function mapInitialTrait(tab?: EditorTab): CsTraitCategory | null {
  if (!tab) return 'Chest';
  if (tab === 'hair' || tab === 'face') return 'Head';
  if (tab === 'clothing' || tab === 'gear') return 'Chest';
  if (tab === 'accessories') return 'Neck';
  if (tab === 'body') return 'Body';
  if (tab === 'assets') return 'Chest';
  return 'Chest';
}

function mapInitialTool(tab?: EditorTab): ToolId {
  if (tab === 'colors') return 'materials';
  if (tab === 'face') return 'emotions';
  return null;
}

export function CharacterStudioEditor({
  initialCharacter,
  initialTab,
  onSaveAndActivate,
  onEnterWorldWithCharacter,
  onBack,
}: CharacterStudioEditorProps) {
  const initialState = useMemo(() => loadSavedStudioState(), []);

  const [collectionId, setCollectionId] = useState<CsCollectionId>(
    initialState.collectionId,
  );
  const [equippedByCol, setEquippedByCol] = useState<
    Record<CsCollectionId, Partial<Record<CsTraitCategory, string>>>
  >(initialState.equippedByCol);

  const [selectedTraitGroup, setSelectedTraitGroup] =
    useState<CsTraitCategory | null>(() => {
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        return null;
      }
      return mapInitialTrait(initialTab);
    });
  const [activeTool, setActiveTool] = useState<ToolId>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return null;
    }
    return mapInitialTool(initialTab);
  });
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [isPickingColor, setIsPickingColor] = useState(false);
  const [pickedColor, setPickedColor] = useState('#08eaa0');
  const [cachedKeys, setCachedKeys] = useState<Set<string>>(() => new Set());
  const [thumbErrors, setThumbErrors] = useState<Record<string, boolean>>({});
  const [iconErrors, setIconErrors] = useState<Record<string, boolean>>({});

  // Bottom display menu controls (exact CharacterStudio-main BottomDisplayMenu parity)
  const [animIndex, setAnimIndex] = useState<number>(
    Math.min(
      Math.max(initialState.lastAnimationIndex, 0),
      STUDIO_ANIMATIONS.length - 1,
    ),
  );
  const [isPlaying, setIsPlaying] = useState(true);
  const [animSpeed, setAnimSpeed] = useState(1);
  const [mouseLookEnabled, setMouseLookEnabled] = useState(true);
  const [wireframeMode, setWireframeMode] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);

  // Emotions state
  const [availableEmotions, setAvailableEmotions] = useState<VrmEmotionKey[]>([
    'neutral',
  ]);
  const [activeEmotion, setActiveEmotion] = useState<VrmEmotionKey>('neutral');
  const [emotionIntensity, setEmotionIntensity] = useState(1);
  const [constantEmotion, setConstantEmotion] = useState(false);

  // Avatar & loading metadata
  const [isLoadingModel, setIsLoadingModel] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [vrmMaterials, setVrmMaterials] = useState<VrmMaterialInfo[]>([]);
  const [vrmInfo, setVrmInfo] = useState<{
    name: string;
    version: string;
    meshCount: number;
    loadedParts: number;
  }>({
    name: initialCharacter.nameAr || 'KARINS Avatar',
    version: 'VRM 0.x',
    meshCount: 0,
    loadedParts: 0,
  });

  // WebGL & runtime refs
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const charHolderRef = useRef<THREE.Group | null>(null);
  const activeVrmRef = useRef<VRM | null>(null);
  const exprCtrlRef = useRef<VrmExpressionController | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } | null>(null);
  const currentBundleRef = useRef<ArrayBuffer | null>(null);
  const pointerNdcRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Keep latest reactive flags accessible inside tick loop without restarting WebGL
  const isPlayingRef = useRef(isPlaying);
  const animSpeedRef = useRef(animSpeed);
  const mouseLookRef = useRef(mouseLookEnabled);
  const autoRotateRef = useRef(autoRotate);
  const emotionIntensityRef = useRef(emotionIntensity);
  const constantEmotionRef = useRef(constantEmotion);

  isPlayingRef.current = isPlaying;
  animSpeedRef.current = animSpeed;
  mouseLookRef.current = mouseLookEnabled;
  autoRotateRef.current = autoRotate;
  emotionIntensityRef.current = emotionIntensity;
  constantEmotionRef.current = constantEmotion;

  const showNotice = useCallback((msg: string, durationMs = 3600) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  }, []);

  // Load IndexedDB cache index on mount
  useEffect(() => {
    void listCachedTraitKeys().then((keys) => {
      setCachedKeys(new Set(keys));
    });
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      if (emotionTimerRef.current !== null) {
        window.clearTimeout(emotionTimerRef.current);
      }
    };
  }, []);

  // Persist loadout state in localStorage whenever selection changes
  useEffect(() => {
    saveStudioState({
      collectionId,
      equippedByCol,
      tintByTrait: {},
      lastAnimationIndex: animIndex,
    });
  }, [collectionId, equippedByCol, animIndex]);

  // Keep drawers mutually exclusive when viewport shrinks to mobile width
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768) {
        setActiveTool((prevTool) => (selectedTraitGroup ? null : prevTool));
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [selectedTraitGroup]);

  const currentEquipped = useMemo(
    () => equippedByCol[collectionId] ?? getDefaultEquippedKeys(collectionId),
    [equippedByCol, collectionId],
  );

  const activeItems = useMemo(() => {
    if (!selectedTraitGroup) return [];
    const raw = getCatalogItemsFor(collectionId, selectedTraitGroup);
    return raw.filter((item) => {
      if (sourceFilter === 'all') return true;
      if (sourceFilter === 'bundled') return item.isBundledOffline;
      if (sourceFilter === 'cached') {
        return !item.isBundledOffline && cachedKeys.has(item.key);
      }
      return !item.isBundledOffline && !cachedKeys.has(item.key);
    });
  }, [collectionId, selectedTraitGroup, sourceFilter, cachedKeys]);

  // Smooth camera transition helper matching CharacterStudio-main moveCamera({ targetY, distance })
  const moveCameraTo = useCallback(
    (targetY: number, distance: number, azimuth = 0, targetX = 0) => {
      const target = new THREE.Vector3(targetX, targetY, 0);
      const pos = new THREE.Vector3(
        targetX + Math.sin(azimuth) * distance,
        targetY + 0.08,
        Math.cos(azimuth) * distance,
      );
      cameraGoalRef.current = { pos, target };
    },
    [],
  );

  const applyAnimationToVrm = useCallback(
    async (index: number, vrm: VRM | null) => {
      if (!vrm) return;
      const spec = STUDIO_ANIMATIONS[index];
      if (!spec?.url) return;
      const clip = await loadRetargetedMixamoClip(
        spec.url,
        vrm,
        mouseLookRef.current,
      );
      if (!clip || activeVrmRef.current !== vrm) return;

      if (!mixerRef.current) {
        mixerRef.current = new THREE.AnimationMixer(vrm.scene);
      }
      const nextAction = mixerRef.current.clipAction(clip);
      nextAction.reset();
      nextAction.timeScale = animSpeedRef.current;
      nextAction.setEffectiveWeight(1);
      nextAction.play();

      if (activeActionRef.current && activeActionRef.current !== nextAction) {
        activeActionRef.current.crossFadeTo(nextAction, 0.25, false);
      }
      activeActionRef.current = nextAction;
    },
    [],
  );

  const applyWireframeToScene = useCallback((enabled: boolean) => {
    const vrm = activeVrmRef.current;
    if (!vrm) return;
    vrm.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat) return;
        const m = mat as THREE.Material & { wireframe?: boolean };
        if ('wireframe' in m) {
          m.wireframe = enabled;
          m.needsUpdate = true;
        }
      });
    });
  }, []);

  // Re-apply wireframe when toggled
  useEffect(() => {
    applyWireframeToScene(wireframeMode);
  }, [wireframeMode, applyWireframeToScene]);

  // Re-apply animation clip when animIndex changes
  useEffect(() => {
    void applyAnimationToVrm(animIndex, activeVrmRef.current);
  }, [animIndex, applyAnimationToVrm]);

  // Keep action playback speed synced
  useEffect(() => {
    if (activeActionRef.current) {
      activeActionRef.current.timeScale = isPlaying ? animSpeed : 0;
    }
  }, [isPlaying, animSpeed]);

  // Load a VRM binary (or KCSB multi-trait bundle) into the live Three.js stage
  const mountVrmBinary = useCallback(
    async (buffer: ArrayBuffer, loadedParts: number, label: string) => {
      const holder = charHolderRef.current;
      if (!holder) return;

      const parsed = await parseVrmBinary(buffer, 1.72);
      currentBundleRef.current = buffer;

      // Cleanly dispose previous VRM avatar & animation mixer
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
        activeActionRef.current = null;
      }
      if (activeVrmRef.current) {
        disposeVrmResources(activeVrmRef.current);
        activeVrmRef.current = null;
      }
      while (holder.children.length > 0) {
        const old = holder.children[0];
        holder.remove(old);
        disposeObject3D(old);
      }

      holder.add(parsed.root);
      activeVrmRef.current = parsed.vrm;
      const exprCtrl = new VrmExpressionController(parsed.vrm);
      exprCtrlRef.current = exprCtrl;

      let meshCount = 0;
      parsed.vrm.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshCount += 1;
      });

      setVrmMaterials(parsed.materials);
      setAvailableEmotions(exprCtrl.getAvailableEmotions());
      setActiveEmotion('neutral');
      setVrmInfo({
        name: label || parsed.metaName,
        version: parsed.isVrm0 ? 'VRM 0.x' : 'VRM 1.0',
        meshCount,
        loadedParts,
      });

      if (wireframeMode) {
        applyWireframeToScene(true);
      }
      await applyAnimationToVrm(animIndex, parsed.vrm);
    },
    [animIndex, applyAnimationToVrm, applyWireframeToScene, wireframeMode],
  );

  // Build & load equipped loadout for a collection (prefers local offline + IndexedDB cache)
  const loadCollectionLoadout = useCallback(
    async (
      targetCol: CsCollectionId,
      equippedMap: Partial<Record<CsTraitCategory, string>>,
      quiet = false,
    ) => {
      setIsLoadingModel(true);
      try {
        const { buffer, loadedCount } = await buildEquippedVrmBundle(
          targetCol,
          equippedMap,
          (msg) => showNotice(msg, 4000),
        );
        const colMeta = COLLECTION_OPTIONS.find((c) => c.id === targetCol);
        await mountVrmBinary(
          buffer,
          loadedCount,
          colMeta ? `${colMeta.label} · VRM` : targetCol,
        );
        if (!quiet) {
          showNotice(
            `تم تحميل ${colMeta?.label ?? targetCol} (${loadedCount} قطع مترابطة).`,
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر تحميل النموذج';
        showNotice(`خطأ في التحميل: ${msg}`, 5000);
      } finally {
        setIsLoadingModel(false);
      }
    },
    [mountVrmBinary, showNotice],
  );

  // 1. Initialize authentic CharacterStudio-main WebGL Stage once
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1318');
    scene.fog = new THREE.FogExp2('#0b1318', 0.045);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.08, 60);
    camera.position.set(0, 0.92, 3.95);
    cameraRef.current = camera;

    const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
    const { renderer, isSoftwareGl } = studio;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      showNotice('تم فقدان سياق الرسوميات مؤقتاً، جاري الاستعادة...');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.74, 0);
    controls.enablePan = false;
    controls.minDistance = 1.0;
    controls.maxDistance = 6.5;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.autoRotateSpeed = 1.6;
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Three-point studio rig calibrated for MToon / PBR VRM avatars (prevents blown-out whites)
    const hemi = new THREE.HemisphereLight('#cce8df', '#122026', 0.48);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2df', 0.85);
    keyLight.position.set(2.4, 4.0, 3.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -1.0;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.3);
    fillLight.position.set(-3.0, 2.0, 2.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#08eaa0', 0.65);
    rimLight.position.set(-1.8, 2.8, -3.4);
    scene.add(rimLight);

    // CharacterStudio obsidian radial stage floor + emerald ring pedestal
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 256;
    floorCanvas.height = 256;
    const fCtx = floorCanvas.getContext('2d');
    if (fCtx) {
      const grad = fCtx.createRadialGradient(128, 128, 14, 128, 128, 126);
      grad.addColorStop(0, '#16292d');
      grad.addColorStop(0.36, '#0f1c22');
      grad.addColorStop(0.75, '#0b1318');
      grad.addColorStop(1, '#0b1318');
      fCtx.fillStyle = grad;
      fCtx.fillRect(0, 0, 256, 256);
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.colorSpace = THREE.SRGBColorSpace;

    const stageGroup = new THREE.Group();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(10, 48),
      new THREE.MeshBasicMaterial({ map: floorTex }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    stageGroup.add(floor);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.12, 0.05, 56),
      new THREE.MeshStandardMaterial({
        color: '#0e191e',
        roughness: 0.38,
        metalness: 0.45,
      }),
    );
    pedestal.position.y = -0.025;
    pedestal.receiveShadow = true;
    stageGroup.add(pedestal);

    const emeraldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.01, 0.012, 10, 72),
      new THREE.MeshStandardMaterial({
        color: '#08eaa0',
        emissive: '#08eaa0',
        emissiveIntensity: 1.5,
        roughness: 0.25,
      }),
    );
    emeraldRing.rotation.x = Math.PI / 2;
    emeraldRing.position.y = 0.002;
    stageGroup.add(emeraldRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.006, 8, 64),
      new THREE.MeshBasicMaterial({
        color: '#5eb086',
        transparent: true,
        opacity: 0.45,
      }),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.001;
    stageGroup.add(innerRing);

    // Subtle radial contact shadow plane beneath avatar feet
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const sg = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
      sg.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
      sg.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = sg;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(shadowCanvas),
        transparent: true,
        depthWrite: false,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.003;
    stageGroup.add(contactShadow);

    scene.add(stageGroup);

    const charHolder = new THREE.Group();
    scene.add(charHolder);
    charHolderRef.current = charHolder;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdcRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdcRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    window.addEventListener('pointermove', handlePointerMove);

    const handleResize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleResize)
        : null;
    resizeObs?.observe(container);

    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    let lastTime = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      controls.autoRotate = autoRotateRef.current && !isSoftwareGl;

      const goal = cameraGoalRef.current;
      if (goal) {
        if (isSoftwareGl) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          cameraGoalRef.current = null;
        } else {
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            goal.pos.x,
            10,
            dt,
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            goal.pos.y,
            10,
            dt,
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            goal.pos.z,
            10,
            dt,
          );
          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            goal.target.x,
            10,
            dt,
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            goal.target.y,
            10,
            dt,
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            goal.target.z,
            10,
            dt,
          );
          if (
            camera.position.distanceToSquared(goal.pos) < 0.0005 &&
            controls.target.distanceToSquared(goal.target) < 0.0005
          ) {
            cameraGoalRef.current = null;
          }
        }
      }

      controls.update();

      // Update Mixamo animation mixer
      if (mixerRef.current && isPlayingRef.current) {
        mixerRef.current.update(dt);
      }

      // Gentle cursor head look-at when Mouse Look is active
      const vrm = activeVrmRef.current;
      if (vrm && mouseLookRef.current) {
        const headBone = vrm.humanoid?.getNormalizedBoneNode('head');
        if (headBone) {
          const tgtY = THREE.MathUtils.clamp(
            pointerNdcRef.current.x * 0.35,
            -0.4,
            0.4,
          );
          const tgtX = THREE.MathUtils.clamp(
            -pointerNdcRef.current.y * 0.22,
            -0.25,
            0.25,
          );
          headBone.rotation.y = THREE.MathUtils.damp(
            headBone.rotation.y,
            tgtY,
            8,
            dt,
          );
          headBone.rotation.x = THREE.MathUtils.damp(
            headBone.rotation.x,
            tgtX,
            8,
            dt,
          );
        }
      }

      // Update auto-blink + VRM expressions + spring bones
      if (exprCtrlRef.current) {
        exprCtrlRef.current.setIntensity(emotionIntensityRef.current);
        exprCtrlRef.current.update(dt);
      }
      if (vrm) {
        vrm.update(dt);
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

    // Immediately load initial CharacterStudio VRM avatar (offline bundled!)
    const startState = loadSavedStudioState();
    void loadCollectionLoadout(
      startState.collectionId,
      startState.equippedByCol[startState.collectionId],
      true,
    );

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
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );
      resizeObs?.disconnect();
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      if (activeVrmRef.current) {
        disposeVrmResources(activeVrmRef.current);
        activeVrmRef.current = null;
      }
      controls.dispose();
      disposeObject3D(scene);
      studio.dispose();
      charHolderRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Handlers matching CharacterStudio-main ---

  const handleSelectTraitGroup = (trait: CsTraitCategory) => {
    setIsPickingColor(false);
    const isDesktop =
      typeof window !== 'undefined' && window.innerWidth >= 1024;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const offsetX = isDesktop ? 0.28 : 0;
    if (selectedTraitGroup === trait) {
      setSelectedTraitGroup(null);
      moveCameraTo(0.74, 3.95, 0, 0);
    } else {
      if (isMobile) setActiveTool(null);
      setSelectedTraitGroup(trait);
      const target = TRAIT_CAMERA_TARGETS[trait];
      moveCameraTo(
        target.targetY,
        target.distance,
        target.azimuth ?? 0,
        offsetX,
      );
    }
  };

  const handleSelectTool = (tool: Exclude<ToolId, null>) => {
    const isDesktop =
      typeof window !== 'undefined' && window.innerWidth >= 1024;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const offsetX = isDesktop && selectedTraitGroup ? 0.22 : 0;
    if (activeTool === tool) {
      setActiveTool(null);
      if (tool === 'emotions') moveCameraTo(0.74, 3.95, 0, offsetX);
    } else {
      if (isMobile) setSelectedTraitGroup(null);
      setActiveTool(tool);
      if (tool === 'emotions') {
        moveCameraTo(1.48, 1.95, 0, offsetX);
      }
    }
  };

  const handleSwitchCollection = async (nextCol: CsCollectionId) => {
    if (nextCol === collectionId || busyKey !== null || isLoadingModel) return;
    setCollectionId(nextCol);
    const equipped = equippedByCol[nextCol] ?? getDefaultEquippedKeys(nextCol);
    await loadCollectionLoadout(nextCol, equipped);
  };

  const handleEquipOrDownloadItem = async (item: CsCatalogItem) => {
    if (busyKey !== null || isLoadingModel) return;
    setBusyKey(item.key);
    try {
      const { source } = await resolveAndLoadTraitBinary(item, (msg) =>
        showNotice(msg, 4500),
      );
      if (source === 'downloaded') {
        setCachedKeys((prev) => {
          const next = new Set(prev);
          next.add(item.key);
          return next;
        });
      }
      const nextEquipped: Partial<Record<CsTraitCategory, string>> = {
        ...currentEquipped,
        [item.trait]: item.key,
      };
      setEquippedByCol((prev) => ({
        ...prev,
        [collectionId]: nextEquipped,
      }));
      await loadCollectionLoadout(collectionId, nextEquipped, true);
      const srcLabel =
        source === 'bundled'
          ? 'مدمج محلياً'
          : source === 'cached'
            ? 'من ذاكرة الجهاز'
            : 'تم تنزيله وحفظه';
      showNotice(`تم تجهيز "${item.name}" (${srcLabel}).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل الاتصال بالرابط';
      showNotice(`تعذر تحميل "${item.name}": ${msg}`, 5000);
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveTrait = async (trait: CsTraitCategory) => {
    if (trait === 'Body' || busyKey !== null || isLoadingModel) return;
    setBusyKey(`remove:${trait}`);
    try {
      const nextEquipped = { ...currentEquipped };
      delete nextEquipped[trait];
      setEquippedByCol((prev) => ({
        ...prev,
        [collectionId]: nextEquipped,
      }));
      await loadCollectionLoadout(collectionId, nextEquipped, true);
      showNotice(`تمت إزالة قطعة ${CS_TRAIT_LABELS_AR[trait]}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleRandomizeTrait = async (trait: CsTraitCategory) => {
    const candidates = getCatalogItemsFor(collectionId, trait).filter(
      (it) => it.isBundledOffline || cachedKeys.has(it.key),
    );
    if (candidates.length === 0) {
      showNotice('لا توجد قطع محلية إضافية في هذا القسم حالياً.');
      return;
    }
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    await handleEquipOrDownloadItem(picked);
  };

  const handleRandomizeAvatar = async () => {
    if (busyKey !== null || isLoadingModel) return;
    const nextEquipped: Partial<Record<CsTraitCategory, string>> = {
      ...currentEquipped,
    };
    for (const trait of CS_TRAIT_ORDER) {
      const localPool = getCatalogItemsFor(collectionId, trait).filter(
        (it) => it.isBundledOffline || cachedKeys.has(it.key),
      );
      if (localPool.length > 0) {
        if (trait === 'Body' || Math.random() > 0.25) {
          nextEquipped[trait] =
            localPool[Math.floor(Math.random() * localPool.length)].key;
        }
      }
    }
    setEquippedByCol((prev) => ({
      ...prev,
      [collectionId]: nextEquipped,
    }));
    await loadCollectionLoadout(collectionId, nextEquipped, true);
    showNotice('تم اختيار مظهر عشوائي من الأصول المحلية والمحفوظة.');
  };

  const handleApplyColorToAllOrSelected = (hex: string) => {
    setPickedColor(hex);
    if (vrmMaterials.length === 0) return;
    const traitHint = (selectedTraitGroup ?? '').toLowerCase();
    const matched = vrmMaterials.filter((m) =>
      traitHint ? m.name.toLowerCase().includes(traitHint) : false,
    );
    const targets = matched.length > 0 ? matched : vrmMaterials.slice(0, 1);
    targets.forEach((m) => applyVrmMaterialTint(m.material, hex));
    setVrmMaterials((prev) =>
      prev.map((m) =>
        targets.some((t) => t.id === m.id) ? { ...m, color: hex } : m,
      ),
    );
  };

  const handleMaterialColorChange = (matId: string, hex: string) => {
    const found = vrmMaterials.find((m) => m.id === matId);
    if (!found) return;
    applyVrmMaterialTint(found.material, hex);
    setVrmMaterials((prev) =>
      prev.map((m) => (m.id === matId ? { ...m, color: hex } : m)),
    );
  };

  const emotionTimerRef = useRef<number | null>(null);

  const handleSetEmotion = (emotion: VrmEmotionKey) => {
    setActiveEmotion(emotion);
    exprCtrlRef.current?.setEmotion(emotion);
    if (emotionTimerRef.current !== null) {
      window.clearTimeout(emotionTimerRef.current);
      emotionTimerRef.current = null;
    }
    if (!constantEmotionRef.current && emotion !== 'neutral') {
      emotionTimerRef.current = window.setTimeout(() => {
        setActiveEmotion('neutral');
        exprCtrlRef.current?.setEmotion('neutral');
        emotionTimerRef.current = null;
      }, 2600);
    }
  };

  const handleUploadLocalVrm = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.vrm')) {
      showNotice('اختر ملف VRM صالح للرفع.');
      return;
    }
    setIsLoadingModel(true);
    try {
      const buffer = await file.arrayBuffer();
      await mountVrmBinary(buffer, 1, file.name);
      showNotice(`تم تحميل الملف المخصّص: ${file.name}`);
    } catch {
      showNotice('تعذر قراءة ملف VRM المرفق.');
    } finally {
      setIsLoadingModel(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleUploadLocalVrm(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleUploadLocalVrm(file);
    }
  };

  const handleZoom = (delta: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const offset = cam.position.clone().sub(ctrl.target);
    const dist = THREE.MathUtils.clamp(offset.length() + delta, 1.0, 6.5);
    offset.setLength(dist);
    cameraGoalRef.current = {
      pos: ctrl.target.clone().add(offset),
      target: ctrl.target.clone(),
    };
  };

  const persistCurrentAvatarConfig = async (): Promise<KarinCharacterConfig> => {
    const bundle = currentBundleRef.current;
    if (bundle) {
      const modelId = `vrm_cs_${initialCharacter.id}_${Date.now()}`;
      await saveOfflineModelBinary(modelId, bundle);
      return {
        ...initialCharacter,
        customModelId: modelId,
        customModelName: `${collectionId}_custom.vrm`,
      };
    }
    return { ...initialCharacter };
  };

  const handleSaveAndActivate = async () => {
    setIsExporting(true);
    try {
      const next = await persistCurrentAvatarConfig();
      onSaveAndActivate(next);
      showNotice('تم حفظ الشخصية وتفعيلها بنجاح.');
    } catch {
      showNotice('تعذر حفظ الشخصية حالياً.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleEnterArena = async () => {
    setIsExporting(true);
    try {
      const next = await persistCurrentAvatarConfig();
      onEnterWorldWithCharacter(next);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportGlb = async () => {
    setIsExporting(true);
    try {
      const next = await persistCurrentAvatarConfig();
      await exportCharacterAsGlb(next, `${collectionId}_avatar`);
      showNotice('تم تصدير ملف GLB بنجاح.');
    } catch {
      showNotice('تعذر تصدير ملف GLB حالياً.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJson = () => {
    exportCharacterAsJson({
      ...initialCharacter,
      customModelName: `${collectionId}_custom.vrm`,
    });
    showNotice('تم تصدير ملف البيانات JSON.');
  };

  const handleResetToStarter = async () => {
    const starter = getDefaultEquippedKeys(collectionId);
    setEquippedByCol((prev) => ({
      ...prev,
      [collectionId]: starter,
    }));
    await loadCollectionLoadout(collectionId, starter);
    moveCameraTo(0.74, 3.95, 0);
  };

  const cachedCount = cachedKeys.size;
  const remoteRemaining = Math.max(
    0,
    CS_CATALOG_STATS.remoteDownloadable - cachedCount,
  );
  const currentAnim = STUDIO_ANIMATIONS[animIndex] ?? STUDIO_ANIMATIONS[0];

  return (
    <div
      dir="rtl"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDrop}
      className="fixed inset-0 z-40 overflow-hidden bg-[#0b1318] text-white select-none"
    >
      {/* FULL-SCREEN 3D VRM STAGE (100% Unobstructed Center) */}
      <div ref={viewportRef} className="absolute inset-0 h-full w-full" />

      {/* Drag & Drop .vrm overlay */}
      {isDraggingFile && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center border-2 border-dashed border-[#08eaa0] bg-[#050b0e]/80">
          <div className="space-y-2 text-center">
            <Upload className="mx-auto h-10 w-10 text-[#08eaa0]" />
            <p className="text-base font-bold text-[#08eaa0]">
              أفلت ملف VRM لتحميله مباشرة
            </p>
          </div>
        </div>
      )}

      {/* Subtle Loading Overlay */}
      {isLoadingModel && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#050b0e]/45">
          <div className="flex items-center gap-2.5 border border-[#08eaa0]/60 bg-[#050b0e]/95 px-5 py-2.5 text-sm font-bold text-[#08eaa0]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>جاري تحميل الشخصية...</span>
          </div>
        </div>
      )}

      {/* Hidden VRM File Upload Input */}
      <input
        ref={uploadInputRef}
        type="file"
        accept=".vrm"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* TOP BAR (Minimal Single-Row 3-Zone CharacterStudio Header) */}
      <header className="absolute top-0 inset-x-0 z-30 flex h-12 flex-nowrap items-center justify-between gap-2 bg-[#050b0e]/95 px-2.5 sm:px-5">
        <CsEmeraldLine position="bottom" />

        {/* Zone 1: Brand + Collection Switcher */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span
            dir="ltr"
            className="hidden text-sm font-extrabold tracking-[0.16em] text-[#08eaa0] whitespace-nowrap shrink-0 md:inline"
          >
            CHARACTER STUDIO
          </span>
          <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto border border-[#2c3b42] bg-[#0b1418] p-0.5">
            {COLLECTION_OPTIONS.map((col) => {
              const active = collectionId === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  disabled={isLoadingModel || busyKey !== null}
                  onClick={() => void handleSwitchCollection(col.id)}
                  className={`px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#08eaa0] text-[#050b0e]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">{col.shortLabel}</span>
                  <span className="hidden sm:inline">{col.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Zone 2: Quiet Unboxed Catalog Metadata */}
        <div className="hidden items-center gap-2 text-xs text-white/70 tabular-nums lg:flex">
          {remoteRemaining === 0 ? (
            <span className="text-[#08eaa0] font-bold">
              {CS_CATALOG_STATS.bundledOffline} أصل مدمج محلياً
            </span>
          ) : (
            <>
              <span className="text-[#08eaa0] font-bold">
                {CS_CATALOG_STATS.bundledOffline} مدمج
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#7dd3fc]">{cachedCount} محفوظ</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#ffb65d]">{remoteRemaining} للتحميل</span>
            </>
          )}
        </div>

        {/* Zone 3: Primary Actions */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setHudHidden((h) => !h)}
            title={hudHidden ? 'إظهار القوائم' : 'إخفاء القوائم'}
            className="inline-flex h-8 items-center gap-1 border border-[#2c3b42] bg-[#0b1418] px-2 text-xs font-bold text-white/85 hover:border-[#08eaa0] hover:text-[#08eaa0] whitespace-nowrap shrink-0 sm:h-9 sm:px-2.5"
          >
            {hudHidden ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {hudHidden ? 'إظهار' : 'معاينة'}
            </span>
          </button>

          <button
            type="button"
            disabled={isExporting || isLoadingModel}
            onClick={() => void handleSaveAndActivate()}
            className="inline-flex h-8 items-center gap-1 bg-[#08eaa0] px-2.5 text-[11px] font-extrabold text-[#050b0e] hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0 sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ</span>
          </button>

          <button
            type="button"
            disabled={isExporting || isLoadingModel}
            onClick={() => void handleEnterArena()}
            className="inline-flex h-8 items-center gap-1 border border-[#08eaa0]/60 bg-[#0b231d] px-2 text-xs font-bold text-[#08eaa0] hover:bg-[#11352b] disabled:opacity-50 whitespace-nowrap shrink-0 sm:h-9 sm:gap-1.5 sm:px-3"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span className="hidden sm:inline">تجربة حرة</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-8 items-center gap-1 border border-[#2c3b42] bg-[#0b1418] px-2 text-xs font-bold text-white/85 hover:border-[#08eaa0] whitespace-nowrap shrink-0 sm:h-9 sm:px-2.5"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span className="hidden md:inline">رجوع</span>
          </button>
        </div>
      </header>

      {/* Live Status Toast */}
      {statusNotice && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-40 -translate-x-1/2 border border-[#08eaa0]/70 bg-[#050b0e]/95 px-4 py-1.5 text-xs font-bold text-[#08eaa0]">
          {statusNotice}
        </div>
      )}

      {/* RIGHT FLOATING "Appearance" RAIL (Exact CharacterStudio-main sideMenu) */}
      {!hudHidden && (
        <aside
          className={`absolute top-14 right-2 z-20 flex w-[60px] flex-col overflow-hidden border border-[#1d2e35] bg-[#050b0e]/90 md:top-16 md:right-3 md:bottom-28 md:max-h-none md:w-[172px] ${
            selectedTraitGroup || activeTool
              ? 'max-h-[calc(100dvh-40vh-172px)]'
              : 'max-h-[calc(100dvh-168px)]'
          }`}
        >
          <CsPanelTitle title="المظهر" compact />
          <div className="flex-1 overflow-y-auto p-1 space-y-1 md:p-1.5">
            {CS_TRAIT_ORDER.map((trait) => {
              const active = selectedTraitGroup === trait;
              const hasEquipped = Boolean(currentEquipped[trait]);
              const iconImg = TRAIT_ICON_IMG[trait];
              const FallbackIcon = TRAIT_FALLBACK_ICON[trait];

              return (
                <button
                  key={trait}
                  type="button"
                  onClick={() => handleSelectTraitGroup(trait)}
                  className={`flex w-full items-center justify-center gap-2 p-1 text-right transition-colors md:justify-start ${
                    active
                      ? 'bg-[#0a231c] text-[#08eaa0]'
                      : 'text-white/80 hover:bg-[#0d1a20] hover:text-white'
                  }`}
                >
                  <CsTokenBox
                    asDiv
                    active={active}
                    rarity={hasEquipped && !active ? 'emerald' : 'none'}
                    size="sm"
                    title={CS_TRAIT_LABELS_AR[trait]}
                  >
                    {iconImg && !iconErrors[trait] ? (
                      <img
                        src={iconImg}
                        alt={CS_TRAIT_LABELS_AR[trait]}
                        onError={() =>
                          setIconErrors((prev) => ({ ...prev, [trait]: true }))
                        }
                        className="h-6 w-6 object-contain opacity-90"
                      />
                    ) : (
                      <FallbackIcon className="h-5 w-5 opacity-90" />
                    )}
                  </CsTokenBox>
                  <div className="hidden min-w-0 flex-1 md:block">
                    <div className="truncate text-xs font-bold">
                      {CS_TRAIT_LABELS_AR[trait]}
                    </div>
                    <div className="truncate text-[10px] text-white/45 tabular-nums">
                      {getCatalogItemsFor(collectionId, trait).length} قطعة
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <CsEmeraldLine position="bottom" />
        </aside>
      )}

      {/* ADJACENT TRAIT SELECTOR DRAWER (Bottom sheet on mobile, side drawer on md+) */}
      {!hudHidden && selectedTraitGroup && (
        <section className="absolute inset-x-2 bottom-[108px] z-30 flex h-[40vh] max-h-[360px] flex-col border border-[#1d2e35] bg-[#050b0e]/95 md:inset-x-auto md:top-16 md:right-[192px] md:bottom-28 md:z-20 md:h-auto md:max-h-none md:w-[260px]">
          <div className="flex items-center justify-between border-b border-[#1d2e35] bg-[#050b0e] px-2.5 py-1.5 md:block md:border-b-0 md:p-0">
            <CsPanelTitle
              title={CS_TRAIT_LABELS_AR[selectedTraitGroup]}
              className="border-b-0 px-0 py-0 md:border-b md:px-2.5 md:py-1.5"
            />
            <div className="flex items-center gap-1 md:hidden">
              <button
                type="button"
                onClick={() => setIsPickingColor((c) => !c)}
                aria-label="تلوين القطعة"
                className={`flex h-7 w-7 items-center justify-center border ${
                  isPickingColor
                    ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                    : 'border-[#1d2e35] bg-[#0b1418] text-white/80'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTraitGroup(null);
                  setIsPickingColor(false);
                  moveCameraTo(0.74, 3.95, 0);
                }}
                aria-label="إغلاق القائمة"
                className="flex h-7 w-7 items-center justify-center border border-[#1d2e35] bg-[#0b1418] text-white/80 hover:border-[#08eaa0] hover:text-[#08eaa0]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Close & Color Picker Side Tabs (Desktop md+) */}
          <div className="absolute top-1 -left-9 hidden flex-col gap-1 md:flex">
            <button
              type="button"
              onClick={() => {
                setSelectedTraitGroup(null);
                setIsPickingColor(false);
                moveCameraTo(0.74, 3.95, 0);
              }}
              aria-label="إغلاق القائمة"
              title="إغلاق القائمة"
              className="flex h-8 w-8 items-center justify-center border border-[#1d2e35] bg-[#050b0e]/95 text-white/80 hover:border-[#08eaa0] hover:text-[#08eaa0]"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsPickingColor((c) => !c)}
              aria-label="تلوين القطعة"
              title="تلوين القطعة"
              className={`flex h-8 w-8 items-center justify-center border ${
                isPickingColor
                  ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                  : 'border-[#1d2e35] bg-[#050b0e]/95 text-white/80 hover:border-[#08eaa0]'
              }`}
            >
              <Palette className="h-4 w-4" />
            </button>
          </div>

          {/* Inline Color Swatch Strip */}
          {isPickingColor && (
            <div className="border-b border-[#1d2e35] bg-[#081216] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-white/75">
                <span>لون الخامة</span>
                <input
                  type="color"
                  value={pickedColor}
                  onChange={(e) =>
                    handleApplyColorToAllOrSelected(e.target.value)
                  }
                  className="h-5 w-8 cursor-pointer bg-transparent"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {QUICK_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => handleApplyColorToAllOrSelected(hex)}
                    style={{ backgroundColor: hex }}
                    aria-label={hex}
                    className={`h-5 w-5 border ${
                      pickedColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-[#08eaa0] scale-110'
                        : 'border-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Source Filter Bar (or clean offline count when all items are local) */}
          <div className="flex items-center justify-between gap-1 border-b border-[#1d2e35] px-2 py-1.5">
            {CS_CATALOG_STATS.remoteDownloadable === 0 ? (
              <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#08eaa0] tabular-nums">
                <PackageCheck className="h-3 w-3" />
                <span>{activeItems.length} قطعة مدمجة بالكامل</span>
              </span>
            ) : (
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'الكل'],
                    ['bundled', 'مدمج'],
                    ['cached', 'محفوظ'],
                    ['remote', 'تحميل'],
                  ] as Array<[SourceFilter, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSourceFilter(id)}
                    className={`px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                      sourceFilter === id
                        ? 'bg-[#08eaa0] text-[#050b0e]'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* TokenBox Grid: Randomize + None + All Real Items */}
          <div className="flex-1 overflow-y-auto p-2">
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-3">
              {/* Randomize Trait Tile */}
              <button
                type="button"
                disabled={busyKey !== null || isLoadingModel}
                onClick={() => void handleRandomizeTrait(selectedTraitGroup)}
                className="flex flex-col items-center gap-1 text-center"
              >
                <div className="flex h-16 w-full items-center justify-center border border-[#2c3b42] bg-[#0b1418] text-[#08eaa0] hover:border-[#08eaa0]">
                  <Shuffle className="h-5 w-5" />
                </div>
                <span className="w-full truncate text-[9px] text-white/75">
                  عشوائي
                </span>
              </button>

              {/* Remove / None Tile (Optional Traits Only) */}
              {selectedTraitGroup !== 'Body' && (
                <button
                  type="button"
                  disabled={busyKey !== null || isLoadingModel}
                  onClick={() => void handleRemoveTrait(selectedTraitGroup)}
                  className="flex flex-col items-center gap-1 text-center"
                >
                  <div
                    className={`flex h-16 w-full items-center justify-center border bg-[#0b1418] ${
                      !currentEquipped[selectedTraitGroup]
                        ? 'border-[#08eaa0] text-[#08eaa0]'
                        : 'border-[#2c3b42] text-white/70 hover:border-[#08eaa0]'
                    }`}
                  >
                    <X className="h-5 w-5" />
                  </div>
                  <span className="w-full truncate text-[9px] text-white/75">
                    بدون
                  </span>
                </button>
              )}

              {/* All Real CharacterStudio VRM Items */}
              {activeItems.map((item) => {
                const isEquipped = currentEquipped[item.trait] === item.key;
                const isCached = cachedKeys.has(item.key);
                const isBusy = busyKey === item.key;
                const showThumb =
                  Boolean(item.thumbnailUrl) && !thumbErrors[item.key];
                const sizeMb = (item.sizeKB / 1024).toFixed(1);

                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={busyKey !== null || isLoadingModel}
                    onClick={() => void handleEquipOrDownloadItem(item)}
                    className="flex flex-col items-stretch gap-1 text-right"
                  >
                    <div
                      className={`relative flex h-16 w-full items-center justify-center overflow-hidden border bg-[#081014] transition-colors ${
                        isEquipped
                          ? 'border-[#08eaa0] bg-[#0a231c]'
                          : 'border-[#2c3b42] hover:border-[#08eaa0]/80'
                      }`}
                    >
                      {showThumb ? (
                        <img
                          src={item.thumbnailUrl!}
                          alt={item.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setThumbErrors((prev) => ({
                              ...prev,
                              [item.key]: true,
                            }))
                          }
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Sparkles className="h-5 w-5 text-[#5eb086]/60" />
                      )}

                      {/* Status indicator corner */}
                      <span
                        title={
                          item.isBundledOffline
                            ? 'مدمج محلياً'
                            : isCached
                              ? 'محفوظ بالجهاز'
                              : `تحميل (${sizeMb}MB)`
                        }
                        className={`absolute top-0.5 left-0.5 flex items-center gap-0.5 px-1 py-0.5 text-[8px] font-bold ${
                          item.isBundledOffline
                            ? 'bg-[#082d23]/95 text-[#08eaa0]'
                            : isCached
                              ? 'bg-[#0b2740]/95 text-[#7dd3fc]'
                              : 'bg-[#2a1f0a]/95 text-[#ffb65d]'
                        }`}
                      >
                        {item.isBundledOffline ? (
                          <PackageCheck className="h-2.5 w-2.5" />
                        ) : isCached ? (
                          <HardDrive className="h-2.5 w-2.5" />
                        ) : (
                          <CloudDownload className="h-2.5 w-2.5" />
                        )}
                      </span>

                      {isEquipped && (
                        <span className="absolute top-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center bg-[#08eaa0] text-[#050b0e]">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}

                      {isBusy && (
                        <div className="absolute inset-0 flex items-center justify-center bg-[#050b0e]/80 text-[#08eaa0]">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="truncate text-[9px] font-semibold text-white/90">
                        {item.name}
                      </div>
                      <div className="text-[8px] text-white/45 tabular-nums">
                        {item.isBundledOffline
                          ? 'مدمج'
                          : isCached
                            ? 'محفوظ'
                            : `${sizeMb} MB`}
                      </div>
                    </div>
                  </button>
                );
              })}

              {activeItems.length === 0 && (
                <div className="col-span-2 sm:col-span-3 py-6 text-center text-[11px] text-white/50">
                  لا توجد عناصر في هذا الفلتر.
                </div>
              )}
            </div>
          </div>

          {/* Upload Custom VRM Footer (Exact CharacterStudio-main Upload button) */}
          <div className="border-t border-[#1d2e35] p-2">
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-1.5 border border-[#3b4d55] bg-[#101c22] py-1.5 text-[11px] font-bold text-[#d1d7df] hover:border-[#08eaa0] hover:text-[#08eaa0]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>رفع ملف VRM</span>
            </button>
          </div>
          <CsEmeraldLine position="bottom" />
        </section>
      )}

      {/* LEFT FLOATING "Tools" RAIL (Exact CharacterStudio-main RightPanel) */}
      {!hudHidden && (
        <aside
          className={`absolute top-14 left-2 z-20 flex flex-col gap-1 overflow-y-auto border border-[#1d2e35] bg-[#050b0e]/90 p-1 md:top-16 md:left-3 md:gap-1.5 md:p-1.5 ${
            selectedTraitGroup || activeTool
              ? 'max-h-[calc(100dvh-40vh-172px)] md:max-h-none'
              : 'max-h-[calc(100dvh-168px)] md:max-h-none'
          }`}
        >
          <CsPanelTitle
            title="أدوات"
            compact
            className="-mx-1 -mt-1 mb-0.5 md:-mx-1.5 md:-mt-1.5 md:mb-1"
          />
          <CsTokenBox
            active={activeTool === 'info'}
            size="sm"
            title="معلومات الشخصية"
            onClick={() => handleSelectTool('info')}
          >
            <Info className="h-4 w-4 text-[#d1f5e6]" />
          </CsTokenBox>
          <CsTokenBox
            active={activeTool === 'emotions'}
            size="sm"
            title="تعابير الوجه"
            onClick={() => handleSelectTool('emotions')}
          >
            <Smile className="h-4 w-4 text-[#d1f5e6]" />
          </CsTokenBox>
          <CsTokenBox
            active={activeTool === 'materials'}
            size="sm"
            title="ألوان الخامات"
            onClick={() => handleSelectTool('materials')}
          >
            <Palette className="h-4 w-4 text-[#d1f5e6]" />
          </CsTokenBox>
          <CsTokenBox
            active={activeTool === 'export'}
            size="sm"
            title="تصدير وحفظ"
            onClick={() => handleSelectTool('export')}
          >
            <Download className="h-4 w-4 text-[#d1f5e6]" />
          </CsTokenBox>

          <div className="my-1 h-px bg-[#1d2e35]" />

          <CsTokenBox
            size="sm"
            title="تقريب"
            onClick={() => handleZoom(-0.55)}
          >
            <ZoomIn className="h-4 w-4 text-white/80" />
          </CsTokenBox>
          <CsTokenBox
            size="sm"
            title="تبعيد"
            onClick={() => handleZoom(0.55)}
          >
            <ZoomOut className="h-4 w-4 text-white/80" />
          </CsTokenBox>
          <CsEmeraldLine position="bottom" />
        </aside>
      )}

      {/* TOOL DRAWER (Bottom sheet on mobile, side drawer on md+) */}
      {!hudHidden && activeTool && (
        <section className="absolute inset-x-2 bottom-[108px] z-30 flex max-h-[38vh] flex-col border border-[#1d2e35] bg-[#050b0e]/95 md:inset-x-auto md:top-16 md:left-[72px] md:bottom-auto md:z-20 md:max-h-[calc(100vh-190px)] md:w-64">
          <div className="flex items-center justify-between border-b border-[#1d2e35] bg-[#050b0e] px-3 py-2">
            <span className="text-xs font-bold text-[#08eaa0]">
              {activeTool === 'info'
                ? 'معلومات النموذج'
                : activeTool === 'emotions'
                  ? 'تعابير الوجه'
                  : activeTool === 'materials'
                    ? 'ألوان الخامات'
                    : 'تصدير وحفظ'}
            </span>
            <button
              type="button"
              onClick={() => setActiveTool(null)}
              aria-label="إغلاق الأداة"
              className="text-white/60 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 text-xs space-y-3">
            {activeTool === 'info' && (
              <div className="space-y-2.5">
                <div className="space-y-1 border-b border-[#1d2e35] pb-2 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-white/55">الاسم:</span>
                    <span className="font-bold text-white">{vrmInfo.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/55">الإصدار:</span>
                    <span className="text-[#08eaa0]">{vrmInfo.version}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/55">القطع المركّبة:</span>
                    <span>{vrmInfo.loadedParts}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/55">المجسمات:</span>
                    <span>{vrmInfo.meshCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/55">الخامات:</span>
                    <span>{vrmMaterials.length}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[#5eb086]">
                    القطع المفعّلة حالياً
                  </div>
                  {CS_TRAIT_ORDER.map((trait) => {
                    const key = currentEquipped[trait];
                    const item = key
                      ? CHARACTER_STUDIO_FULL_CATALOG.find(
                          (it) => it.key === key,
                        )
                      : null;
                    return (
                      <div
                        key={trait}
                        className="flex justify-between gap-2 text-[11px]"
                      >
                        <span className="text-white/50">
                          {CS_TRAIT_LABELS_AR[trait]}
                        </span>
                        <span className="truncate text-white/90">
                          {item ? item.name : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTool === 'emotions' && (
              <div className="space-y-3">
                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-white/85">
                  <input
                    type="checkbox"
                    checked={constantEmotion}
                    onChange={(e) => setConstantEmotion(e.target.checked)}
                    className="accent-[#08eaa0]"
                  />
                  <span>تثبيت التعبير (Constant)</span>
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] tabular-nums">
                    <span className="text-white/70">الشدة</span>
                    <span className="text-[#08eaa0]">
                      {emotionIntensity.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={emotionIntensity}
                    onChange={(e) =>
                      setEmotionIntensity(Number(e.target.value))
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#08eaa0]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5">
                  {availableEmotions.map((emotion) => (
                    <button
                      key={emotion}
                      type="button"
                      onClick={() => handleSetEmotion(emotion)}
                      className={`border py-2 text-[11px] font-bold transition-colors ${
                        activeEmotion === emotion
                          ? 'border-[#08eaa0] bg-[#0a231c] text-[#08eaa0]'
                          : 'border-[#2c3b42] bg-[#0b1418] text-white/80 hover:border-[#08eaa0]/70'
                      }`}
                    >
                      {EMOTION_LABELS_AR[emotion]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTool === 'materials' && (
              <div className="space-y-2">
                {vrmMaterials.length === 0 ? (
                  <p className="text-white/55">لا توجد خامات قابلة للتعديل.</p>
                ) : (
                  vrmMaterials.slice(0, 14).map((mat) => (
                    <label
                      key={mat.id}
                      className="flex items-center justify-between gap-2 border-b border-[#1d2e35] pb-1.5"
                    >
                      <span className="truncate text-[11px] text-white/85">
                        {mat.name}
                      </span>
                      <input
                        type="color"
                        value={mat.color}
                        onChange={(e) =>
                          handleMaterialColorChange(mat.id, e.target.value)
                        }
                        className="h-6 w-9 shrink-0 cursor-pointer bg-transparent"
                      />
                    </label>
                  ))
                )}
              </div>
            )}

            {activeTool === 'export' && (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleSaveAndActivate()}
                  className="flex w-full items-center justify-center gap-2 bg-[#08eaa0] py-2 text-xs font-extrabold text-[#050b0e] hover:brightness-110"
                >
                  <Save className="h-4 w-4" />
                  <span>حفظ وتفعيل الشخصية</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExportGlb()}
                  className="flex w-full items-center justify-center gap-2 border border-[#2c3b42] bg-[#0b1418] py-2 text-xs font-bold text-white hover:border-[#08eaa0] hover:text-[#08eaa0]"
                >
                  <Download className="h-4 w-4" />
                  <span>تنزيل GLB</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex w-full items-center justify-center gap-2 border border-[#2c3b42] bg-[#0b1418] py-2 text-xs font-bold text-white hover:border-[#08eaa0] hover:text-[#08eaa0]"
                >
                  <FileJson className="h-4 w-4" />
                  <span>تصدير JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleResetToStarter()}
                  className="flex w-full items-center justify-center gap-2 border border-[#4a2b2b] bg-[#1a0d0d] py-2 text-xs font-bold text-[#fca5a5] hover:border-[#f87171]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>إعادة ضبط الطقم</span>
                </button>
              </div>
            )}
          </div>
          <CsEmeraldLine position="bottom" />
        </section>
      )}

      {/* BOTTOM DISPLAY & ANIMATION DOCK (Exact CharacterStudio-main BottomDisplayMenu) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5 px-3">
        {/* Collapse Toggle Handle */}
        <button
          type="button"
          onClick={() => setHudHidden((h) => !h)}
          aria-label={hudHidden ? 'إظهار شريط التحكم' : 'إخفاء شريط التحكم'}
          className="pointer-events-auto inline-flex items-center gap-1 border border-[#1d2e35] bg-[#050b0e]/92 px-3 py-0.5 text-[10px] font-bold text-white/75 hover:border-[#08eaa0] hover:text-[#08eaa0]"
        >
          {hudHidden ? (
            <>
              <ChevronUp className="h-3 w-3" />
              <span>إظهار الأدوات</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" />
              <span>إخفاء الأدوات</span>
            </>
          )}
        </button>

        {!hudHidden && (
          <div className="pointer-events-auto relative flex w-full max-w-[330px] flex-col items-center border border-[#1d2e35] bg-[#050b0e]/92">
            <CsEmeraldLine position="top" />

            {/* Compact Transport + Animation Selector */}
            <div className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5">
              <button
                type="button"
                aria-label="الحركة السابقة"
                onClick={() =>
                  setAnimIndex(
                    (i) =>
                      (i - 1 + STUDIO_ANIMATIONS.length) %
                      STUDIO_ANIMATIONS.length,
                  )
                }
                className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#2c3b42] bg-[#0d1920] text-white/85 hover:border-[#08eaa0] hover:text-[#08eaa0]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="min-w-0 flex-1 text-center">
                <div className="truncate text-xs font-bold text-white leading-tight">
                  {currentAnim.labelAr}{' '}
                  <span className="text-[10px] font-normal text-[#5eb086]">
                    {currentAnim.labelEn}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="تشغيل عكسي"
                    onClick={() => {
                      setIsPlaying(true);
                      setAnimSpeed(-1);
                    }}
                    className={
                      isPlaying && animSpeed < 0
                        ? 'text-[#08eaa0]'
                        : 'text-white/65 hover:text-white'
                    }
                  >
                    <Rewind className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="إيقاف مؤقت"
                    onClick={() => setIsPlaying(false)}
                    className={
                      !isPlaying
                        ? 'text-[#08eaa0]'
                        : 'text-white/65 hover:text-white'
                    }
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="تشغيل"
                    onClick={() => {
                      setIsPlaying(true);
                      setAnimSpeed(1);
                    }}
                    className={
                      isPlaying && animSpeed === 1
                        ? 'text-[#08eaa0]'
                        : 'text-white/65 hover:text-white'
                    }
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="تسريع"
                    onClick={() => {
                      setIsPlaying(true);
                      setAnimSpeed(2);
                    }}
                    className={
                      isPlaying && animSpeed > 1
                        ? 'text-[#08eaa0]'
                        : 'text-white/65 hover:text-white'
                    }
                  >
                    <FastForward className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                aria-label="الحركة التالية"
                onClick={() =>
                  setAnimIndex((i) => (i + 1) % STUDIO_ANIMATIONS.length)
                }
                className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#2c3b42] bg-[#0d1920] text-white/85 hover:border-[#08eaa0] hover:text-[#08eaa0]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>

            {/* Action Icon Row: Randomize / Mouse Look / Wireframe / Auto-Rotate / Reset Cam */}
            <div className="flex w-full items-center justify-center gap-4 border-t border-[#1d2e35] py-1">
              <button
                type="button"
                title="مظهر عشوائي"
                aria-label="مظهر عشوائي"
                disabled={busyKey !== null || isLoadingModel}
                onClick={() => void handleRandomizeAvatar()}
                className="text-white/75 hover:text-[#08eaa0] disabled:opacity-40"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                title="تتبع النظر للمؤشر"
                aria-label="تتبع النظر للمؤشر"
                aria-pressed={mouseLookEnabled}
                onClick={() => setMouseLookEnabled((v) => !v)}
                className={
                  mouseLookEnabled
                    ? 'text-[#08eaa0]'
                    : 'text-white/45 hover:text-white'
                }
              >
                <Eye className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                title="عرض شبكي (Wireframe)"
                aria-label="عرض شبكي"
                aria-pressed={wireframeMode}
                onClick={() => setWireframeMode((w) => !w)}
                className={
                  wireframeMode
                    ? 'text-[#08eaa0]'
                    : 'text-white/45 hover:text-white'
                }
              >
                <Grid2x2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                title="تدوير تلقائي"
                aria-label="تدوير تلقائي"
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate((r) => !r)}
                className={
                  autoRotate
                    ? 'text-[#08eaa0]'
                    : 'text-white/45 hover:text-white'
                }
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                title="إعادة ضبط الكاميرا"
                aria-label="إعادة ضبط الكاميرا"
                onClick={() => moveCameraTo(0.74, 3.95, 0)}
                className="text-white/75 hover:text-[#08eaa0]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                title="أدوات الاستوديو"
                aria-label="أدوات الاستوديو"
                onClick={() => handleSelectTool('info')}
                className={
                  activeTool === 'info'
                    ? 'text-[#08eaa0]'
                    : 'text-white/75 hover:text-white'
                }
              >
                <Wrench className="h-3.5 w-3.5" />
              </button>
            </div>
            <CsEmeraldLine position="bottom" />
          </div>
        )}
      </div>
    </div>
  );
}
