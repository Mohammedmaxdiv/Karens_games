import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  Eye,
  RotateCcw,
  UserCog,
} from 'lucide-react';
import type { KarinCharacterConfig } from '../data/characterSystem';
import {
  loadCharacterModel,
  type LoadedCharacterAsset,
} from '../engine/characterBuilder';
import {
  ANIM_LABELS,
  CharacterAnimator,
  type CharacterAnimState,
} from '../engine/characterAnimator';
import { buildOpenTestArena, type ArenaLootItem } from '../engine/characterTestArena';
import {
  buildOpenWorldTerrain,
  type ChunkInfo,
  type ChunkMaterialMode,
  type OpenWorldTerrain,
} from '../engine/openWorldTerrain';
import { MovementVfxSystem } from '../engine/movementVfx';
import {
  applySelectiveEnvMap,
  createStudioRenderer,
  disposeObject3D,
  scheduleAfterDraw,
} from '../engine/rendererUtils';
import {
  attachWeaponToRig,
  WEAPON_MODE_LABELS,
  type WeaponMode,
} from '../engine/weaponModels';
import {
  computeWardrobeFingerprint,
  optimizeCharacterForPlay,
  type CharacterOptimizerStats,
} from '../engine/characterOptimizer';
import {
  computeCharacterCacheKey,
  saveBakedCharacterSummary,
} from '../engine/characterAssetCache';
import { getCombatBvhStats } from '../engine/combatBvhRegistry';
import { createCannonSapWorld } from '../engine/physicsWorld';
import { createCharacterNameplate } from '../engine/characterNameplate';
import { PageLoadingProgress } from './PageProgressBar';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBrakePedal,
  IconCarEnter,
  IconCarExit,
  IconClose,
  IconCrouch,
  IconDoorOpen,
  IconFlip,
  IconFistAttack,
  IconGasPedal,
  IconHorn,
  IconInteractHand,
  IconInventoryBag,
  IconJump,
  IconPickupLoot,
  IconPlungeAttack,
  IconProne,
  IconRoll,
  IconRun,
  IconShieldBlock,
  IconSit,
  IconSlide,
  IconSpeedGauge,
  IconSprint,
  IconSteeringWheel,
  IconSword,
  IconWalk,
  IconWallJump,
} from './HudIcons';
import {
  playAttackSound,
  playCarHornSound,
  playDoorSound,
  playJumpSound,
  playPickupSound,
  playPlungeImpactSound,
  playPlungeLaunchSound,
} from '../utils/audioManager';
import { pushAppNotification } from '../services/notificationService';

interface CharacterTestArenaViewProps {
  character: KarinCharacterConfig;
  mode?: 'test_arena' | 'open_world';
  onOpenCustomize: () => void;
  onExitArena: () => void;
}

type InteractKind = 'chair' | 'stand' | 'door' | 'car_enter' | 'car_exit';
type HudContext = 'explore' | 'driving' | 'swimming' | 'climbing' | 'sitting';
type SpeedControlMode = 'integrated' | 'walk' | 'run' | 'sprint';
type SpeedZone = 'idle' | 'walk' | 'run' | 'sprint';

const SPEED_MODE_ORDER: SpeedControlMode[] = ['integrated', 'walk', 'run', 'sprint'];
const SPEED_MODE_LABELS: Record<SpeedControlMode, string> = {
  integrated: 'مدمج',
  walk: 'مشي',
  run: 'جري',
  sprint: 'عدو سريع',
};
const WEAPON_MODE_ORDER: WeaponMode[] = ['dual', 'blue', 'red', 'none'];

interface NearbyLootSnap {
  id: string;
  nameAr: string;
  categoryAr: string;
  rarity: ArenaLootItem['rarity'];
}

interface InventoryEntry extends NearbyLootSnap {
  count: number;
}

const _camFocus = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();

const INTERACT_LABELS: Record<InteractKind, string> = {
  chair: 'جلوس',
  stand: 'القيام',
  door: 'فتح الباب',
  car_enter: 'ركوب السيارة',
  car_exit: 'خروج',
};

const RARITY_STYLES: Record<ArenaLootItem['rarity'], string> = {
  gold: 'border-[#f5d77f]/75 text-[#f5d77f] bg-[#f5d77f]/12',
  cyan: 'border-[#38bdf8]/75 text-[#7dd3fc] bg-[#38bdf8]/12',
  emerald: 'border-[#08eaa0]/75 text-[#08eaa0] bg-[#08eaa0]/12',
  violet: 'border-[#c084fc]/75 text-[#e9d5ff] bg-[#c084fc]/12',
};

function shortestAngleDiff(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function safeSetPointerCapture(el: HTMLElement, pointerId: number): void {
  try {
    if (!el.hasPointerCapture(pointerId)) {
      el.setPointerCapture(pointerId);
    }
  } catch {
    // Pointer may already be released or synthetic (e.g., cancelled touch/desktop automation)
  }
}

function safeReleasePointerCapture(el: HTMLElement, pointerId: number): void {
  try {
    if (el.hasPointerCapture(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
  } catch {
    // Safe no-op if pointer capture was lost
  }
}

export function CharacterTestArenaView({
  character,
  mode = 'test_arena',
  onOpenCustomize,
  onExitArena,
}: CharacterTestArenaViewProps) {
  const isOpenWorld = mode === 'open_world';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(18);
  const [loadStageText, setLoadStageText] = useState(() =>
    isOpenWorld
      ? `جاري تجهيز عالم كارين المفتوح (${character.nameAr})...`
      : `جاري تجهيز الساحة (${character.nameAr})...`,
  );
  const [camPreset, setCamPreset] = useState<'near' | 'mid' | 'far'>('mid');
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const envTextureRef = useRef<THREE.Texture | null>(null);
  const [animLabel, setAnimLabel] = useState<CharacterAnimState>('idle');
  const [hudContext, setHudContext] = useState<HudContext>('explore');
  const [interactPrompt, setInteractPrompt] = useState<InteractKind | null>(null);
  const [carSpeedKmh, setCarSpeedKmh] = useState(0);
  const [isCrouchUi, setIsCrouchUi] = useState(false);
  const [isProneUi, setIsProneUi] = useState(false);
  const [isBlockUi, setIsBlockUi] = useState(false);
  const [hornActive, setHornActive] = useState(false);
  const [nearbyLootUi, setNearbyLootUi] = useState<NearbyLootSnap[]>([]);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryItems, setInventoryItems] = useState<InventoryEntry[]>([]);
  const [lootNotice, setLootNotice] = useState<string | null>(null);
  const [activeBuffLabel, setActiveBuffLabel] = useState<string | null>(null);
  const [weaponMode, setWeaponMode] = useState<WeaponMode>('dual');
  const [speedMode, setSpeedMode] = useState<SpeedControlMode>('integrated');
  const [joyZone, setJoyZone] = useState<SpeedZone>('idle');
  const [isAirborneUi, setIsAirborneUi] = useState(false);
  const [chunkPanelOpen, setChunkPanelOpen] = useState(false);
  const [currentChunkUi, setCurrentChunkUi] = useState<ChunkInfo | null>(null);
  const [loadedChunksCount, setLoadedChunksCount] = useState(0);
  const [activeCityNameUi, setActiveCityNameUi] = useState('مدينة كارين المركزية');
  const openWorldRef = useRef<OpenWorldTerrain | null>(null);

  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joystickActiveRef = useRef(false);
  const weaponModeRef = useRef<WeaponMode>('dual');
  const speedModeRef = useRef<SpeedControlMode>('integrated');
  const loadedAssetRef = useRef<LoadedCharacterAsset | null>(null);
  const camDistanceRef = useRef(5.6);
  const camYawRef = useRef(0);
  const camPitchRef = useRef(0.32);
  const keysRef = useRef<Record<string, boolean>>({});

  // Gesture double-tap tracking for Dodge (no dodge button!)
  const lastDirTapRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const lastJoyFlickRef = useRef<{ x: number; y: number; time: number; armed: boolean }>({
    x: 0,
    y: 0,
    time: 0,
    armed: false,
  });

  // Context touch control refs (Driving & Defense multi-touch sets)
  const carSteerRef = useRef<number>(0);
  const carThrottleRef = useRef<number>(0);
  const steerLeftPtrsRef = useRef<Set<number>>(new Set());
  const steerRightPtrsRef = useRef<Set<number>>(new Set());
  const gasPtrsRef = useRef<Set<number>>(new Set());
  const brakePtrsRef = useRef<Set<number>>(new Set());
  const blockPtrsRef = useRef<Set<number>>(new Set());
  const hornFlashTimerRef = useRef<number>(0);

  // Gameplay buff timers (seconds remaining)
  const speedBuffTimerRef = useRef<number>(0);
  const jumpBuffTimerRef = useRef<number>(0);
  const shieldBuffTimerRef = useRef<number>(0);

  // UI cleanup timer refs
  const noticeTimerRef = useRef<number | null>(null);
  const hornTimerRef = useRef<number | null>(null);
  const buffLabelTimerRef = useRef<number | null>(null);

  const syncCarSteer = () => {
    carSteerRef.current =
      (steerLeftPtrsRef.current.size > 0 ? 1 : 0) -
      (steerRightPtrsRef.current.size > 0 ? 1 : 0);
  };
  const syncCarThrottle = () => {
    carThrottleRef.current =
      (gasPtrsRef.current.size > 0 ? 1 : 0) -
      (brakePtrsRef.current.size > 0 ? 1 : 0);
  };
  const clearAllControlPointers = () => {
    steerLeftPtrsRef.current.clear();
    steerRightPtrsRef.current.clear();
    gasPtrsRef.current.clear();
    brakePtrsRef.current.clear();
    blockPtrsRef.current.clear();
    carSteerRef.current = 0;
    carThrottleRef.current = 0;
    blockHeldRef.current = false;
  };

  // Action queues written by keyboard / multi-touch buttons and consumed inside tick()
  const jumpQueuedRef = useRef(false);
  const rollQueuedRef = useRef(false);
  const slideQueuedRef = useRef(false);
  const crouchToggleQueuedRef = useRef(false);
  const crouchOrSlideKeyRef = useRef(false);
  const proneQueuedRef = useRef(false);
  const dodgeQueuedRef = useRef(false);
  const dodgeVecRef = useRef<{ x: number; y: number }>({ x: 0, y: -1 });
  const attackQueuedRef = useRef(false);
  const blockHeldRef = useRef(false);
  const interactQueuedRef = useRef(false);
  const flipQueuedRef = useRef<'front_flip' | 'backflip' | null>(null);
  const bufferedActionRef = useRef<{
    kind: 'roll' | 'slide' | 'dodge' | 'attack';
    until: number;
  } | null>(null);
  const pickLootIdRef = useRef<string | null>(null);
  const resetPlayerTriggerRef = useRef(false);

  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyMaxRadiusRef = useRef(52);
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    camDistanceRef.current =
      camPreset === 'near' ? 3.8 : camPreset === 'far' ? 8.4 : 5.6;
  }, [camPreset]);

  useEffect(() => {
    weaponModeRef.current = weaponMode;
    if (loadedAssetRef.current) {
      attachWeaponToRig(loadedAssetRef.current, weaponMode);
      if (envTextureRef.current) {
        applySelectiveEnvMap(loadedAssetRef.current.root, envTextureRef.current);
      }
    }
  }, [weaponMode]);

  useEffect(() => {
    speedModeRef.current = speedMode;
  }, [speedMode]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (hornTimerRef.current !== null) window.clearTimeout(hornTimerRef.current);
      if (buffLabelTimerRef.current !== null) window.clearTimeout(buffLabelTimerRef.current);
    };
  }, []);

  const showNotice = (msg: string) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setLootNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setLootNotice((prev) => (prev === msg ? null : prev));
      noticeTimerRef.current = null;
    }, 1800);
  };

  const showBuffToast = (label: string, ms: number) => {
    if (buffLabelTimerRef.current !== null) window.clearTimeout(buffLabelTimerRef.current);
    setActiveBuffLabel(label);
    buffLabelTimerRef.current = window.setTimeout(() => {
      setActiveBuffLabel(null);
      buffLabelTimerRef.current = null;
    }, ms);
  };

  const triggerHorn = () => {
    hornFlashTimerRef.current = 0.45;
    setHornActive(true);
    playCarHornSound();
    if (hornTimerRef.current !== null) window.clearTimeout(hornTimerRef.current);
    hornTimerRef.current = window.setTimeout(() => {
      setHornActive(false);
      hornTimerRef.current = null;
    }, 320);
  };

  useEffect(() => {
    const DIR_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.repeat &&
        [
          'Space',
          'KeyC',
          'KeyE',
          'KeyZ',
          'KeyJ',
          'KeyH',
          'KeyV',
          'ControlLeft',
          'ControlRight',
          'Digit1',
          'Digit2',
          ...DIR_CODES,
        ].includes(e.code)
      ) {
        return;
      }
      keysRef.current[e.code] = true;

      // Movement double-tap directional dodge gesture
      if (DIR_CODES.includes(e.code)) {
        const now = performance.now();
        if (lastDirTapRef.current.code === e.code && now - lastDirTapRef.current.time < 270) {
          const dx = e.code === 'KeyD' || e.code === 'ArrowRight' ? 1 : e.code === 'KeyA' || e.code === 'ArrowLeft' ? -1 : 0;
          const dy = e.code === 'KeyW' || e.code === 'ArrowUp' ? 1 : e.code === 'KeyS' || e.code === 'ArrowDown' ? -1 : 0;
          dodgeVecRef.current = { x: dx, y: dy };
          dodgeQueuedRef.current = true;
          lastDirTapRef.current.time = 0;
        } else {
          lastDirTapRef.current = { code: e.code, time: now };
        }
      }

      if (e.code === 'Space') {
        e.preventDefault();
        // Quick back+jump gesture while blocking or pulling sharp back performs backward dodge
        if (blockHeldRef.current && (keysRef.current['KeyS'] || keysRef.current['ArrowDown'])) {
          dodgeVecRef.current = { x: 0, y: -1 };
          dodgeQueuedRef.current = true;
        } else {
          jumpQueuedRef.current = true;
        }
      } else if (e.code === 'KeyC') {
        rollQueuedRef.current = true;
      } else if (e.code === 'KeyV') {
        slideQueuedRef.current = true;
      } else if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
        crouchOrSlideKeyRef.current = true;
      } else if (e.code === 'KeyZ') {
        proneQueuedRef.current = true;
      } else if (e.code === 'KeyJ') {
        attackQueuedRef.current = true;
      } else if (e.code === 'KeyK') {
        blockHeldRef.current = true;
      } else if (e.code === 'KeyE') {
        interactQueuedRef.current = true;
      } else if (e.code === 'KeyH') {
        triggerHorn();
      } else if (e.code === 'Digit1') {
        flipQueuedRef.current = 'front_flip';
      } else if (e.code === 'Digit2') {
        flipQueuedRef.current = 'backflip';
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
      if (e.code === 'KeyK') {
        blockHeldRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    setIsLoading(true);
    setLoadProgress(18);
    setLoadStageText(
      isOpenWorld
        ? `جاري تجهيز أرض عالم كارين (${character.nameAr})...`
        : `جاري تجهيز الساحة (${character.nameAr})...`,
    );

    const scene = new THREE.Scene();
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(
      width < height ? 56 : 50,
      width / height,
      0.15,
      isOpenWorld ? 520 : 260,
    );

    const studio = createStudioRenderer(container, scene, { selectiveEnvMap: true });
    const { renderer, isSoftwareGl, envTexture } = studio;
    envTextureRef.current = envTexture;

    const arena = isOpenWorld ? null : buildOpenTestArena(scene, renderer, isSoftwareGl);
    if (arena) {
      applySelectiveEnvMap(scene, envTexture);
    }
    const openWorld = isOpenWorld ? buildOpenWorldTerrain(scene, renderer, isSoftwareGl) : null;
    openWorldRef.current = openWorld;
    const vfx = new MovementVfxSystem(scene);
    setLoadProgress(36);
    setLoadStageText(`جاري تجهيز شخصية ${character.nameAr}...`);

    const spawnGroundY = openWorld ? openWorld.getGroundHeight(0, 0) : 0;
    const playerHolder = new THREE.Group();
    const playerPos = new THREE.Vector3(0, spawnGroundY, 0);
    playerHolder.position.copy(playerPos);
    scene.add(playerHolder);

    const nameplate = createCharacterNameplate(character.nameAr);
    nameplate.updatePosition(null, playerHolder);
    scene.add(nameplate.sprite);

    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 20),
      new THREE.MeshBasicMaterial({
        color: '#03050a',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, spawnGroundY + 0.02, 0);
    scene.add(contactShadow);

    let animator: CharacterAnimator | null = null;
    let loadedAsset: LoadedCharacterAsset | null = null;
    let playerYaw = Math.PI;
    let verticalVel = 0;
    let isGrounded = true;
    let coyoteTimer = 0;
    let jumpsRemaining = 2;
    let currentSpeed = 0;
    let lastReportedState: CharacterAnimState = 'idle';
    let lastReportedContext: HudContext = 'explore';
    let lastPrompt: InteractKind | null = null;
    let lastNearbyLootKey = '';
    let lastKmhReported = -1;
    let lastCrouchReported = false;
    let lastProneReported = false;
    let lastBlockReported = false;

    // Advanced movement states
    let isCrouching = false;
    let isProne = false;
    let isSitting = false;
    let isDriving = false;
    let isClimbing = false;
    let isHanging = false;
    let isSwimming = false;
    let isDiving = false;
    let activeClimbWallIdx = -1;
    let climbCooldown = 0;
    let hangEdgeCooldown = 0;
    let wasInWater = false;
    let waterDepthY = 0;

    // Timed one-shot action state
    let actionState: CharacterAnimState | null = null;
    let actionTimer = 0;
    let actionDuration = 0.5;
    let actionStartSpeed = 0;
    let actionEndSpeed = 0;
    let actionPreserveYaw = false;
    const actionDir = new THREE.Vector3(0, 0, 1);
    let actionSpeed = 0;
    let attackCombo: 0 | 1 | 2 = 0;
    let attackResetTimer = 0;
    let swimRippleTimer = 0;
    let slideDustTimer = 0;
    let radarAccum = 0;
    let timeSec = 0;

    // Aerial Plunge / Dive Attack state
    let isPlunging = false;
    let plungeTrailTimer = 0;
    const plungeHorizVel = new THREE.Vector3();
    let plungeHasTarget = false;
    let plungeGravity = 52.0;
    let cameraShakeTimer = 0;
    let lastAirborneReported = false;

    const smoothedCamPos = new THREE.Vector3(0, spawnGroundY + 2.9, 5.6);
    const smoothedFocus = new THREE.Vector3(0, spawnGroundY + 1.38, 0);

    let lastChunkKeyUi = '';
    const syncCurrentChunkInfo = (force = false) => {
      if (!openWorld) return;
      const { cx, cz } = openWorld.getChunkAtWorld(playerPos.x, playerPos.z);
      const info = openWorld.getChunkState(cx, cz);
      const stats = openWorld.getStats();
      const key = `${cx},${cz}:${info.elevationOffset}:${info.materialMode}:${stats.loadedChunks}:${stats.activeCityNameAr}`;
      if (force || key !== lastChunkKeyUi) {
        lastChunkKeyUi = key;
        setCurrentChunkUi(info);
        setLoadedChunksCount(stats.loadedChunks);
        setActiveCityNameUi(stats.activeCityNameAr);
      }
    };
    if (openWorld) {
      syncCurrentChunkInfo(true);
    }

    const drawMiniRadar = () => {
      const cvs = radarCanvasRef.current;
      if (!cvs) return;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      const w = cvs.width;
      const h = cvs.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const radarRange = arena ? 22 : 75; // world meters mapped to radar radius
      const scale = (w * 0.44) / radarRange;

      ctx.clearRect(0, 0, w, h);

      // Circular mask
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, w, h);

      // Subtle radar range rings
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, cx * 0.48, 0, Math.PI * 2);
      ctx.stroke();

      // Rotate relative to camera yaw so top of radar = camera forward
      const cYaw = camYawRef.current;
      const cosC = Math.cos(cYaw);
      const sinC = Math.sin(cYaw);
      const toRadar = (wx: number, wz: number): [number, number] => {
        const dx = wx - playerPos.x;
        const dz = wz - playerPos.z;
        const rx = dx * cosC - dz * sinC;
        const rz = dx * sinC + dz * cosC;
        return [cx + rx * scale, cy + rz * scale];
      };

      if (arena) {
        // Water pool marker (cyan rect)
        const [px1, pz1] = toRadar(
          (arena.waterPool.minX + arena.waterPool.maxX) * 0.5,
          (arena.waterPool.minZ + arena.waterPool.maxZ) * 0.5,
        );
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.fillRect(px1 - 6, pz1 - 5, 12, 10);

        // Climb wall marker (emerald)
        const cw = arena.climbWalls[0];
        if (cw) {
          const [wx, wz] = toRadar(cw.faceX, (cw.minZ + cw.maxZ) * 0.5);
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(wx, wz, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Chest / Door / Chair markers
        const [chx, chz] = toRadar(arena.chest.interactPos.x, arena.chest.interactPos.z);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(chx - 2, chz - 2, 4, 4);

        const [drx, drz] = toRadar(arena.door.interactPos.x, arena.door.interactPos.z);
        ctx.fillStyle = '#d4af37';
        ctx.fillRect(drx - 2, drz - 2, 4, 4);

        // Sports Car marker (bright amber)
        const [crx, crz] = toRadar(arena.car.position.x, arena.car.position.z);
        ctx.fillStyle = '#f5d77f';
        ctx.beginPath();
        ctx.arc(crx, crz, 3.6, 0, Math.PI * 2);
        ctx.fill();

        // Training Enemy target marker (crimson pulsing dot)
        if (arena.enemy.alive) {
          const [ex, ez] = toRadar(arena.enemy.position.x, arena.enemy.position.z);
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(ex, ez, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (openWorld) {
        // Subtle 50m urban block grid lines + origin beacon on compass radar
        const baseCx = openWorld.worldToChunkCoord(playerPos.x);
        const baseCz = openWorld.worldToChunkCoord(playerPos.z);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
        ctx.lineWidth = 0.8;
        for (let k = -2; k <= 3; k++) {
          const gx = (baseCx + k) * openWorld.chunkSize - openWorld.chunkSize * 0.5;
          const [ax, az] = toRadar(gx, playerPos.z - 120);
          const [bx, bz] = toRadar(gx, playerPos.z + 120);
          ctx.beginPath();
          ctx.moveTo(ax, az);
          ctx.lineTo(bx, bz);
          ctx.stroke();

          const gz = (baseCz + k) * openWorld.chunkSize - openWorld.chunkSize * 0.5;
          const [cx1, cz1] = toRadar(playerPos.x - 120, gz);
          const [cx2, cz2] = toRadar(playerPos.x + 120, gz);
          ctx.beginPath();
          ctx.moveTo(cx1, cz1);
          ctx.lineTo(cx2, cz2);
          ctx.stroke();
        }
        // Origin landmark diamond
        const [ox, oz] = toRadar(0, 0);
        ctx.fillStyle = '#08eaa0';
        ctx.fillRect(ox - 2.5, oz - 2.5, 5, 5);
      }

      // Player heading arrow at center
      const relYaw = playerYaw - cYaw;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-relYaw + Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -5.5);
      ctx.lineTo(3.8, 4.2);
      ctx.lineTo(0, 2.2);
      ctx.lineTo(-3.8, 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    const physicsWorld = openWorld ? createCannonSapWorld() : null;
    if (physicsWorld) {
      physicsWorld.addStaticGround(0);
    }
    let optimizerStats: CharacterOptimizerStats | null = null;

    void loadCharacterModel(character, renderer)
      .then((asset) => {
        if (disposed) {
          asset.clothSim?.dispose();
          disposeObject3D(asset.root);
          return;
        }
        setLoadProgress(68);
        setLoadStageText('جاري تجهيز الأسلحة والملابس...');
        loadedAsset = asset;
        loadedAssetRef.current = asset;
        attachWeaponToRig(asset, weaponModeRef.current);
        applySelectiveEnvMap(asset.root, envTexture);
        if (asset.clothWorldGroup) {
          applySelectiveEnvMap(asset.clothWorldGroup, envTexture);
        }
        // Safe per-bone merging ONLY in Open World play mode (never during customization)
        if (openWorld) {
          const { stats } = optimizeCharacterForPlay(asset, character, {
            collectBuffers: false,
          });
          optimizerStats = stats;
          // Re-apply selective envMap cleanly so merged chrome/metal/leather retain reflections
          applySelectiveEnvMap(asset.root, envTexture);
          // Cache lightweight baked summary in zero-permission IndexedDB (no raw GLB saved)
          const key =
            stats.cacheKey ??
            computeCharacterCacheKey(character.id, computeWardrobeFingerprint(character));
          void saveBakedCharacterSummary({
            key,
            characterId: character.id,
            savedAt: Date.now(),
            originalDrawCalls: stats.originalDrawCalls,
            mergedDrawCalls: stats.mergedDrawCalls,
            originalTriangles: stats.originalTriangles,
            mergedTriangles: stats.mergedTriangles,
            hiddenMicroShadows: stats.hiddenMicroShadows,
            mergedBoneGroups: stats.mergedBoneGroups,
            mergedMeshes: [],
          });
        }
        setLoadProgress(88);
        setLoadStageText('جاري تهيئة المشهد النهائي...');
        playerHolder.add(asset.root);
        if (asset.clothWorldGroup) scene.add(asset.clothWorldGroup);
        playerHolder.rotation.y = playerYaw;
        animator = new CharacterAnimator(asset);
        animator.setState('idle');
        animator.update(0.016, 0, 0);
        nameplate.updatePosition(asset, playerHolder);
        camera.position.copy(smoothedCamPos);
        camera.lookAt(smoothedFocus);
        (arena ?? openWorld)?.update(playerPos, 0.016, 0);
        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
        drawMiniRadar();
        renderer.render(scene, camera);
        setLoadProgress(100);
        requestAnimationFrame(() => {
          if (!disposed) setIsLoading(false);
        });
      })
      .catch(() => {
        if (!disposed) setIsLoading(false);
      });

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.fov = w < h ? 56 : 50;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObs?.observe(container);

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      camDistanceRef.current = THREE.MathUtils.clamp(
        camDistanceRef.current + e.deltaY * 0.004,
        2.8,
        11.0,
      );
    };
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });

    let frameId = 0;
    let timerId = 0;
    let lastTimeMs = performance.now();
    let lastRenderMs = 0;
    let avgRenderMs = 0;

    const startOneShot = (
      state: CharacterAnimState,
      duration: number,
      dirX: number,
      dirZ: number,
      speed: number,
      endSpeed = speed,
      preserveYaw = false,
    ) => {
      actionState = state;
      actionDuration = Math.max(duration, 0.05);
      actionTimer = duration;
      actionDir.set(dirX, 0, dirZ);
      if (actionDir.lengthSq() > 0.001) actionDir.normalize();
      else actionDir.set(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      actionStartSpeed = speed;
      actionEndSpeed = endSpeed;
      actionSpeed = speed;
      actionPreserveYaw = preserveYaw;
      animator?.setState(state);
      animator?.resetActionTime();
    };

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(Math.max((nowMs - lastTimeMs) * 0.001, 0), 0.05);
      lastTimeMs = nowMs;
      timeSec += dt;

      if (hornFlashTimerRef.current > 0) {
        hornFlashTimerRef.current = Math.max(0, hornFlashTimerRef.current - dt);
      }
      if (climbCooldown > 0) {
        climbCooldown = Math.max(0, climbCooldown - dt);
      }
      if (hangEdgeCooldown > 0) {
        hangEdgeCooldown = Math.max(0, hangEdgeCooldown - dt);
      }
      if (speedBuffTimerRef.current > 0) {
        speedBuffTimerRef.current = Math.max(0, speedBuffTimerRef.current - dt);
      }
      if (jumpBuffTimerRef.current > 0) {
        jumpBuffTimerRef.current = Math.max(0, jumpBuffTimerRef.current - dt);
      }
      if (shieldBuffTimerRef.current > 0) {
        shieldBuffTimerRef.current = Math.max(0, shieldBuffTimerRef.current - dt);
      }

      if (resetPlayerTriggerRef.current) {
        resetPlayerTriggerRef.current = false;
        const resetY = openWorld ? openWorld.getGroundHeight(0, 0) : 0;
        playerPos.set(0, resetY, 0);
        playerYaw = Math.PI;
        playerHolder.rotation.y = playerYaw;
        verticalVel = 0;
        currentSpeed = 0;
        jumpsRemaining = 2;
        coyoteTimer = 0;
        attackCombo = 0;
        attackResetTimer = 0;
        isGrounded = true;
        isCrouching = false;
        isProne = false;
        isSitting = false;
        isDriving = false;
        isClimbing = false;
        isHanging = false;
        isSwimming = false;
        isDiving = false;
        activeClimbWallIdx = -1;
        climbCooldown = 0;
        hangEdgeCooldown = 0;
        wasInWater = false;
        lastReportedContext = 'explore';
        setHudContext('explore');
        actionState = null;
        actionTimer = 0;
        isPlunging = false;
        plungeHasTarget = false;
        cameraShakeTimer = 0;
        bufferedActionRef.current = null;
        speedBuffTimerRef.current = 0;
        jumpBuffTimerRef.current = 0;
        shieldBuffTimerRef.current = 0;
        setActiveBuffLabel(null);
        clearAllControlPointers();
        joystickVecRef.current = { x: 0, y: 0 };
        joystickActiveRef.current = false;
        if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
        keysRef.current = {};
        camYawRef.current = 0;
        camPitchRef.current = 0.32;
        arena?.resetProps();
        setInventoryItems([]);
        setNearbyLootUi([]);
        lastNearbyLootKey = '';
        if (openWorld) {
          openWorld.snapToPlayer(playerPos);
          smoothedFocus.set(playerPos.x, playerPos.y + 1.38, playerPos.z);
          smoothedCamPos.set(playerPos.x, playerPos.y + 2.9, playerPos.z + 5.6);
          syncCurrentChunkInfo(true);
        }
        pushAppNotification({
          kind: 'info',
          titleAr: openWorld ? 'تمت العودة لنقطة البداية' : 'تمت إعادة ضبط الساحة',
          titleEn: openWorld ? 'Returned to World Spawn' : 'Arena Reset',
          bodyAr: openWorld
            ? 'تمت إعادة الشخصية إلى مركز الانطلاق في العالم المفتوح.'
            : 'تمت إعادة الشخصية والعناصر إلى نقطة البداية.',
          bodyEn: 'Character returned to spawn.',
          route: openWorld ? 'karin_characters' : 'character_test_arena',
        });
      }

      const keys = keysRef.current;
      let inputX = joystickVecRef.current.x;
      let inputY = joystickVecRef.current.y;
      if (keys['KeyW'] || keys['ArrowUp']) inputY += 1;
      if (keys['KeyS'] || keys['ArrowDown']) inputY -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;
      let inputLen = Math.hypot(inputX, inputY);
      if (inputLen > 1) {
        inputX /= inputLen;
        inputY /= inputLen;
        inputLen = 1;
      }

      const camYaw = camYawRef.current;
      _forward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
      _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
      _moveVec.set(0, 0, 0);
      if (inputLen > 0.08) {
        _moveVec.addScaledVector(_forward, inputY).addScaledVector(_right, inputX).normalize();
      }

      // Compute nearest context-sensitive interactive prop (only in Test Arena)
      let nearPrompt: InteractKind | null = null;
      if (arena) {
        if (isDriving) {
          nearPrompt = 'car_exit';
        } else if (isSitting) {
          nearPrompt = 'stand';
        } else if (!isClimbing && !isHanging && !isSwimming) {
          const dCar = playerPos.distanceTo(arena.car.position);
          const dChair = playerPos.distanceTo(arena.chair.interactPos);
          const dDoor = playerPos.distanceTo(arena.door.interactPos);
          if (dCar < 3.0) nearPrompt = 'car_enter';
          else if (dChair < 2.0) nearPrompt = 'chair';
          else if (dDoor < 2.5) nearPrompt = 'door';
        }
      }
      if (nearPrompt !== lastPrompt) {
        lastPrompt = nearPrompt;
        setInteractPrompt(nearPrompt);
      }

      // Handle tapping an item in side-screen Nearby Loot panel
      if (arena && pickLootIdRef.current) {
        const targetId = pickLootIdRef.current;
        pickLootIdRef.current = null;
        const found = arena.lootItems.find((li) => li.id === targetId && !li.collected);
        if (found) {
          found.collected = true;
          found.mesh.visible = false;
          if (targetId === 'loot_chest_core' && !arena.chest.isOpen) {
            arena.chest.open();
          }
          const dx = found.position.x - playerPos.x;
          const dz = found.position.z - playerPos.z;
          if (dx * dx + dz * dz > 0.01) {
            playerYaw = Math.atan2(dx, dz);
            playerHolder.rotation.y = playerYaw;
          }
          vfx.spawnLootBurst(found.position);
          playPickupSound();
          if (isGrounded && !isSwimming && !isClimbing && !isDriving) {
            startOneShot('pickup_loot', 0.45, 0, 0, 0, 0, true);
          }
          setInventoryItems((prev) => {
            const idx = prev.findIndex((p) => p.id === found.id);
            if (idx >= 0) {
              return prev.map((p, i) => (i === idx ? { ...p, count: p.count + 1 } : p));
            }
            return [
              ...prev,
              {
                id: found.id,
                nameAr: found.nameAr,
                categoryAr: found.categoryAr,
                rarity: found.rarity,
                count: 1,
              },
            ];
          });
          showNotice(`تمت إضافة "${found.nameAr}" إلى المخزون`);
        }
      } else {
        pickLootIdRef.current = null;
      }

      // Update Nearby Loot list when player moves close/away from arena loot
      if (arena) {
        const nearbyMatches: NearbyLootSnap[] = [];
        if (!isDriving) {
          for (const li of arena.lootItems) {
            if (li.collected) continue;
            if (playerPos.distanceTo(li.position) <= 3.4) {
              nearbyMatches.push({
                id: li.id,
                nameAr: li.nameAr,
                categoryAr: li.categoryAr,
                rarity: li.rarity,
              });
            }
          }
        }
        const nextLootKey = nearbyMatches.map((m) => m.id).join('|');
        if (nextLootKey !== lastNearbyLootKey) {
          lastNearbyLootKey = nextLootKey;
          setNearbyLootUi(nearbyMatches);
        }
      }

      // Handle Interact [E] / Touch prompt
      if (arena && interactQueuedRef.current) {
        interactQueuedRef.current = false;
        if (nearPrompt === 'car_exit') {
          isDriving = false;
          arena.car.occupied = false;
          arena.car.speed = 0;
          clearAllControlPointers();
          joystickVecRef.current = { x: 0, y: 0 };
          joystickActiveRef.current = false;
          if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
          keysRef.current = {};
          playerPos.set(
            arena.car.position.x + Math.cos(arena.car.yaw) * 1.9,
            0,
            arena.car.position.z - Math.sin(arena.car.yaw) * 1.9,
          );
          arena.resolveHorizontalCollision(playerPos, 0.38);
          isGrounded = true;
          verticalVel = 0;
        } else if (nearPrompt === 'car_enter') {
          isDriving = true;
          isSitting = false;
          isCrouching = false;
          isProne = false;
          isClimbing = false;
          isHanging = false;
          clearAllControlPointers();
          arena.car.occupied = true;
        } else if (nearPrompt === 'stand') {
          isSitting = false;
          playerPos.set(
            arena.chair.seatPos.x + Math.sin(arena.chair.facingYaw) * 0.72,
            0,
            arena.chair.seatPos.z + Math.cos(arena.chair.facingYaw) * 0.72,
          );
        } else if (nearPrompt === 'chair') {
          isSitting = true;
          isCrouching = false;
          isProne = false;
          playerPos.copy(arena.chair.seatPos);
          playerYaw = arena.chair.facingYaw;
          playerHolder.rotation.y = playerYaw;
          currentSpeed = 0;
        } else if (nearPrompt === 'door') {
          const opened = arena.door.toggle();
          playDoorSound(opened);
          const dx = arena.door.interactPos.x - playerPos.x;
          const dz = arena.door.interactPos.z - playerPos.z;
          playerYaw = Math.atan2(dx, dz);
          playerHolder.rotation.y = playerYaw;
          startOneShot('open_door', 0.68, 0, 0, 0, 0, true);
        }
      } else {
        interactQueuedRef.current = false;
      }

      if (attackResetTimer > 0) {
        attackResetTimer = Math.max(0, attackResetTimer - dt);
        if (attackResetTimer === 0) attackCombo = 0;
      }

      // === DRIVING CAR MODE (Test Arena Only) ===
      if (isDriving && arena) {
        const keyThrottle =
          (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
          (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
        const keySteer =
          (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) -
          (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
        const throttle = keyThrottle + joystickVecRef.current.y + carThrottleRef.current;
        const steer = keySteer - joystickVecRef.current.x + carSteerRef.current;
        const clampedThrottle = THREE.MathUtils.clamp(throttle, -1, 1);
        const clampedSteer = THREE.MathUtils.clamp(steer, -1, 1);
        const carMax = keys['ShiftLeft'] || keys['ShiftRight'] || Math.abs(clampedThrottle) > 0.9 ? 18.5 : 13.5;
        const tgtCarSpeed = clampedThrottle * (clampedThrottle >= 0 ? carMax : 7.0);
        arena.car.speed = THREE.MathUtils.damp(arena.car.speed, tgtCarSpeed, 4.5, dt);
        arena.car.steerAngle = THREE.MathUtils.damp(
          arena.car.steerAngle,
          clampedSteer * 0.45,
          9,
          dt,
        );
        if (Math.abs(arena.car.speed) > 0.2) {
          const turnDir = arena.car.speed >= 0 ? 1 : -1;
          arena.car.yaw += arena.car.steerAngle * 2.8 * turnDir * dt;
        }
        arena.car.position.x += Math.sin(arena.car.yaw) * arena.car.speed * dt;
        arena.car.position.z += Math.cos(arena.car.yaw) * arena.car.speed * dt;
        arena.resolveHorizontalCollision(arena.car.position, 1.35, false);

        const sx = -0.42;
        const sz = -0.05;
        const cosY = Math.cos(arena.car.yaw);
        const sinY = Math.sin(arena.car.yaw);
        playerPos.set(
          arena.car.position.x + sx * cosY + sz * sinY,
          0.30,
          arena.car.position.z - sx * sinY + sz * cosY,
        );
        playerYaw = arena.car.yaw;
        playerHolder.position.copy(playerPos);
        playerHolder.rotation.y = playerYaw;
        contactShadow.visible = false;
        animator?.setState('drive_car');
        animator?.update(dt, 0, 0);
        vfx.setShieldActive(false);
        vfx.update(dt, playerPos, playerYaw, Math.abs(arena.car.speed) > 13.5);
      } else {
        contactShadow.visible = true;

        if (arena && isSitting && inputLen > 0.25) {
          isSitting = false;
          playerPos.set(
            arena.chair.seatPos.x + Math.sin(arena.chair.facingYaw) * 0.72,
            0,
            arena.chair.seatPos.z + Math.cos(arena.chair.facingYaw) * 0.72,
          );
        }

        const shiftHeld = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
        const joyMag = joystickActiveRef.current ? inputLen : 0;
        const activeSpeedMode = speedModeRef.current;
        const joyAnalogSprint =
          activeSpeedMode === 'integrated' && joystickActiveRef.current && joyMag >= 0.74;
        const facingX = Math.sin(playerYaw);
        const facingZ = Math.cos(playerYaw);

        // Replay buffered rapid multi-button action once current action ends
        if (actionState === null && bufferedActionRef.current) {
          const buf = bufferedActionRef.current;
          bufferedActionRef.current = null;
          if (timeSec <= buf.until) {
            if (buf.kind === 'roll') rollQueuedRef.current = true;
            else if (buf.kind === 'slide') slideQueuedRef.current = true;
            else if (buf.kind === 'dodge') dodgeQueuedRef.current = true;
            else if (buf.kind === 'attack') attackQueuedRef.current = true;
          }
        }

        // Single Flip actions (Backflip travels BACKWARD in air while facing forward; Frontflip travels forward)
        if (flipQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          const flip = flipQueuedRef.current;
          flipQueuedRef.current = null;
          isCrouching = false;
          isProne = false;
          const canFlip = isGrounded || jumpsRemaining > 0;
          if (canFlip) {
            if (isGrounded) {
              verticalVel = jumpBuffTimerRef.current > 0 ? 11.4 : 9.6;
              isGrounded = false;
              jumpsRemaining = 1;
              playJumpSound(false);
            } else {
              verticalVel = Math.max(verticalVel, 8.8);
              jumpsRemaining -= 1;
              playJumpSound(true);
            }
            if (flip === 'backflip') {
              startOneShot('backflip', 0.48, -facingX, -facingZ, 4.9, 3.8, true);
            } else {
              const dirX = inputLen > 0.1 ? _moveVec.x : facingX;
              const dirZ = inputLen > 0.1 ? _moveVec.z : facingZ;
              startOneShot('front_flip', 0.48, dirX, dirZ, 5.4, 4.2, false);
            }
            vfx.spawnDoubleJump(playerPos);
          }
        } else {
          flipQueuedRef.current = null;
        }

        // Single Forward Roll (moves forward cleanly, stops after 1 revolution; buffers if pressed during action)
        if (rollQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          rollQueuedRef.current = false;
          if (actionState === null) {
            isProne = false;
            const dirX = inputLen > 0.1 ? _moveVec.x : facingX;
            const dirZ = inputLen > 0.1 ? _moveVec.z : facingZ;
            startOneShot('roll', 0.54, dirX, dirZ, 8.6, 2.4, false);
            vfx.spawnDustPuff(playerPos);
          } else {
            bufferedActionRef.current = { kind: 'roll', until: timeSec + 0.16 };
          }
        } else {
          rollQueuedRef.current = false;
        }

        // Single Forward Slide (dedicated button or Ctrl while running; buffers if pressed during action)
        if (
          (slideQueuedRef.current || (crouchOrSlideKeyRef.current && currentSpeed > 5.0)) &&
          !isSitting &&
          !isClimbing &&
          !isHanging &&
          !isSwimming
        ) {
          slideQueuedRef.current = false;
          crouchOrSlideKeyRef.current = false;
          if (actionState === null) {
            isProne = false;
            const dirX = inputLen > 0.1 ? _moveVec.x : facingX;
            const dirZ = inputLen > 0.1 ? _moveVec.z : facingZ;
            startOneShot('slide', 0.62, dirX, dirZ, 11.4, 1.6, false);
            vfx.spawnDustPuff(playerPos);
          } else {
            bufferedActionRef.current = { kind: 'slide', until: timeSec + 0.16 };
          }
        } else {
          slideQueuedRef.current = false;
        }

        // Crouch toggle button (or Ctrl when slower) — toggles dive while swimming
        if (
          (crouchToggleQueuedRef.current || crouchOrSlideKeyRef.current) &&
          !isSitting &&
          !isClimbing &&
          !isHanging
        ) {
          crouchToggleQueuedRef.current = false;
          crouchOrSlideKeyRef.current = false;
          if (isSwimming) {
            isDiving = !isDiving;
          } else {
            isProne = false;
            isCrouching = !isCrouching;
          }
        } else {
          crouchToggleQueuedRef.current = false;
          crouchOrSlideKeyRef.current = false;
        }

        if (proneQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming && isGrounded) {
          proneQueuedRef.current = false;
          isCrouching = false;
          isProne = !isProne;
        } else {
          proneQueuedRef.current = false;
        }

        // Gesture-triggered Dodge (double-tap direction / block+back-jump / stick edge flick)
        if (dodgeQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          dodgeQueuedRef.current = false;
          if (actionState === null || actionState === 'attack') {
            isProne = false;
            isCrouching = false;
            _tmpVec
              .set(0, 0, 0)
              .addScaledVector(_forward, dodgeVecRef.current.y)
              .addScaledVector(_right, dodgeVecRef.current.x);
            if (_tmpVec.lengthSq() < 0.01) _tmpVec.set(-facingX, 0, -facingZ);
            _tmpVec.normalize();
            startOneShot('dodge', 0.30, _tmpVec.x, _tmpVec.z, 13.8, 4.5, dodgeVecRef.current.y < -0.5);
            vfx.spawnDustPuff(playerPos);
          } else {
            bufferedActionRef.current = { kind: 'dodge', until: timeSec + 0.16 };
          }
        } else {
          dodgeQueuedRef.current = false;
        }

        if (attackQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          attackQueuedRef.current = false;
          const curGroundH = arena
            ? arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y)
            : openWorld!.getGroundHeight(playerPos.x, playerPos.z);

          // Aerial Plunge / Dive Attack when airborne!
          if (!isGrounded && !isPlunging && playerPos.y - curGroundH > 0.35) {
            isProne = false;
            isCrouching = false;
            isPlunging = true;
            actionState = null;
            actionTimer = 0;
            plungeTrailTimer = 0;
            const wm = weaponModeRef.current;
            const trailColor = wm === 'red' ? '#ef4444' : '#38bdf8';

            // Lock onto living enemy within 11m horizontally when in Test Arena
            const enemyRef = arena?.enemy;
            const dx = enemyRef ? enemyRef.position.x - playerPos.x : 0;
            const dz = enemyRef ? enemyRef.position.z - playerPos.z : 0;
            const distXZ = Math.hypot(dx, dz);
            if (enemyRef && enemyRef.alive && distXZ <= 11.0 && distXZ > 0.05) {
              plungeHasTarget = true;
              const targetYaw = Math.atan2(dx, dz);
              playerYaw = targetYaw;
              playerHolder.rotation.y = playerYaw;
              const flightT = THREE.MathUtils.clamp(distXZ / 16.5, 0.2, 0.34);
              plungeGravity = 24.0;
              const targetY = enemyRef.position.y + 0.35;
              plungeHorizVel.set(dx / flightT, 0, dz / flightT);
              verticalVel =
                (targetY - playerPos.y + 0.5 * plungeGravity * flightT * flightT) / flightT;
            } else {
              plungeHasTarget = false;
              plungeGravity = 52.0;
              const diveX = inputLen > 0.1 ? _moveVec.x : facingX;
              const diveZ = inputLen > 0.1 ? _moveVec.z : facingZ;
              playerYaw = Math.atan2(diveX, diveZ);
              playerHolder.rotation.y = playerYaw;
              plungeHorizVel.set(diveX * 6.4, 0, diveZ * 6.4);
              verticalVel = -18.5;
            }
            vfx.spawnPlungeTrail(playerPos, trailColor);
            playPlungeLaunchSound();
            animator?.setState('plunge_attack');
          } else if (isGrounded && (actionState === null || actionTimer < 0.11)) {
            isProne = false;
            isCrouching = false;
            if (inputLen > 0.1) {
              playerYaw = Math.atan2(_moveVec.x, _moveVec.z);
              playerHolder.rotation.y = playerYaw;
            }
            animator?.setAttackComboStep(attackCombo);
            const wm = weaponModeRef.current;
            const slashColor =
              wm === 'red'
                ? '#ef4444'
                : wm === 'blue'
                  ? '#38bdf8'
                  : wm === 'dual'
                    ? attackCombo % 2 === 0
                      ? '#38bdf8'
                      : '#ef4444'
                    : '#f5d77f';
            vfx.spawnSlash(playerPos, playerYaw, attackCombo, slashColor);
            playAttackSound(attackCombo);
            startOneShot('attack', 0.38, Math.sin(playerYaw), Math.cos(playerYaw), 3.4, 0.8);

            // Check grounded melee hit against Training Enemy (Test Arena)
            if (arena && arena.enemy.alive) {
              const distE = Math.hypot(
                arena.enemy.position.x - playerPos.x,
                arena.enemy.position.z - playerPos.z,
              );
              if (distE <= 2.9) {
                const dmg = attackCombo === 2 ? 28 : 20;
                const res = arena.enemy.hit(dmg, false);
                if (res.damaged) {
                  vfx.spawnRing(
                    new THREE.Vector3(arena.enemy.position.x, 1.25, arena.enemy.position.z),
                    slashColor,
                    0.35,
                    1.6,
                    0.32,
                    0.4,
                  );
                  showNotice(res.defeated ? 'تم القضاء على خصم التدريب!' : `ضربة سيف! -${dmg}`);
                  cameraShakeTimer = 0.08;
                }
              }
            }

            attackCombo = ((attackCombo + 1) % 3) as 0 | 1 | 2;
            attackResetTimer = 1.1;
          } else if (!isPlunging) {
            bufferedActionRef.current = { kind: 'attack', until: timeSec + 0.16 };
          }
        } else {
          attackQueuedRef.current = false;
        }

        const isBlocking =
          (blockHeldRef.current || shieldBuffTimerRef.current > 0) &&
          !isSitting &&
          !isClimbing &&
          !isHanging &&
          !isSwimming &&
          actionState === null;
        vfx.setShieldActive(isBlocking);

        // Water pool check (Test Arena only)
        if (arena) {
          const wp = arena.waterPool;
          const insidePoolXZ =
            playerPos.x >= wp.minX + 0.18 &&
            playerPos.x <= wp.maxX - 0.18 &&
            playerPos.z >= wp.minZ + 0.18 &&
            playerPos.z <= wp.maxZ - 0.18;

          if (insidePoolXZ && playerPos.y <= wp.surfaceY + 0.18 && !isSitting) {
            if (!wasInWater) {
              vfx.spawnWaterSplash(playerPos, wp.surfaceY);
              actionState = null;
              actionTimer = 0;
              isPlunging = false;
              plungeHasTarget = false;
              plungeHorizVel.set(0, 0, 0);
              waterDepthY = Math.min(playerPos.y, wp.surfaceY - 0.56);
            }
            isSwimming = true;
            wasInWater = true;
            isGrounded = false;
            jumpsRemaining = 2;
            isCrouching = false;
            isProne = false;
          } else if (!insidePoolXZ) {
            isSwimming = false;
            isDiving = false;
            wasInWater = false;
          }

          // Auto Wall Climb when walking/moving toward climb wall
          if (!isClimbing && !isHanging && !isSwimming && !isSitting && activeClimbWallIdx === -1 && climbCooldown <= 0) {
            for (let i = 0; i < arena.climbWalls.length; i++) {
              const w = arena.climbWalls[i];
              const nearFace = Math.abs(playerPos.x - (w.faceX + 0.4 * w.normalX)) < 0.46;
              const inZ = playerPos.z >= w.minZ && playerPos.z <= w.maxZ;
              const dotInto = _moveVec.x * -w.normalX + _moveVec.z * -w.normalZ;
              const movingIntoWall = dotInto > 0.16;
              if (nearFace && inZ && playerPos.y < w.topY - 0.6 && movingIntoWall) {
                isClimbing = true;
                activeClimbWallIdx = i;
                isGrounded = false;
                verticalVel = 0;
                isCrouching = false;
                isProne = false;
                actionState = null;
                playerPos.x = w.faceX + 0.4 * w.normalX;
                playerYaw = Math.atan2(-w.normalX, -w.normalZ);
                playerHolder.rotation.y = playerYaw;
                break;
              }
            }
          } else if (!isClimbing && !isHanging) {
            activeClimbWallIdx = -1;
          }
        }

        // === AUTOMATIC WALL CLIMB / LEDGE HANG / MANTLE ===
        if (arena && (isClimbing || isHanging)) {
          const w = arena.climbWalls[Math.max(0, activeClimbWallIdx)];
          playerPos.x = w.faceX + 0.4 * w.normalX;
          playerYaw = Math.atan2(-w.normalX, -w.normalZ);
          playerHolder.rotation.y = playerYaw;
          const upInput = THREE.MathUtils.clamp(
            (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
              (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
              joystickVecRef.current.y,
            -1,
            1,
          );
          const sideInput = THREE.MathUtils.clamp(
            (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
              (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
              joystickVecRef.current.x,
            -1,
            1,
          );

          if (isHanging) {
            playerPos.y = w.topY - 1.35;
            if (hangEdgeCooldown <= 0 && upInput > 0.25) {
              // Mantle onto roof top after brief ledge grab
              isHanging = false;
              isClimbing = false;
              activeClimbWallIdx = -1;
              climbCooldown = 0.55;
              playerPos.x = w.ledgeX;
              playerPos.y = w.topY;
              isGrounded = true;
              verticalVel = 0;
            } else if (upInput < -0.2) {
              isHanging = false;
              isClimbing = true;
            }
          } else {
            playerPos.y += upInput * 3.1 * dt;
            playerPos.z = THREE.MathUtils.clamp(playerPos.z - sideInput * 2.1 * dt, w.minZ, w.maxZ);
            if (playerPos.y >= w.topY - 1.35 && upInput > 0.1) {
              // Pause at reachable hang_edge pose before mantling
              playerPos.y = w.topY - 1.35;
              isClimbing = false;
              isHanging = true;
              hangEdgeCooldown = 0.26;
            } else if (playerPos.y <= 0 && upInput < -0.1) {
              playerPos.y = 0;
              isClimbing = false;
              activeClimbWallIdx = -1;
              climbCooldown = 0.45;
              isGrounded = true;
            }
          }

          if (jumpQueuedRef.current) {
            jumpQueuedRef.current = false;
            const wasHanging = isHanging;
            isClimbing = false;
            isHanging = false;
            activeClimbWallIdx = -1;
            if (wasHanging && hangEdgeCooldown <= 0) {
              // Jump while hanging mantles onto the ledge cleanly
              climbCooldown = 0.55;
              playerPos.x = w.ledgeX;
              playerPos.y = w.topY;
              isGrounded = true;
              verticalVel = 0;
              playJumpSound(false);
            } else {
              climbCooldown = 0.45;
              playerYaw = Math.atan2(w.normalX, w.normalZ);
              playerHolder.rotation.y = playerYaw;
              verticalVel = 10.6;
              isGrounded = false;
              jumpsRemaining = 1;
              playJumpSound(false);
              startOneShot('wall_jump', 0.34, w.normalX, w.normalZ, 7.6, 5.2);
              vfx.spawnDustPuff(playerPos);
            }
          }

          playerHolder.position.copy(playerPos);
          playerHolder.rotation.y = playerYaw;
          const movingClimb = Math.abs(upInput) > 0.12 || Math.abs(sideInput) > 0.12;
          animator?.setMovingInStance(movingClimb);
          animator?.setState(isHanging ? 'hang_edge' : 'climb_wall');
          animator?.update(dt, movingClimb ? 3.2 : 0, upInput);
        } else if (arena && isSwimming) {
          // === STICK-DRIVEN SWIMMING & DIVING ===
          const wp = arena.waterPool;
          const swimSpeed = shiftHeld || joyAnalogSprint ? 5.8 : 3.6;
          if (inputLen > 0.08) {
            const tgtYaw = Math.atan2(_moveVec.x, _moveVec.z);
            playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 8);
            playerHolder.rotation.y = playerYaw;
          }
          playerPos.x += _moveVec.x * swimSpeed * dt;
          playerPos.z += _moveVec.z * swimSpeed * dt;
          arena.resolveHorizontalCollision(playerPos, 0.38);

          // Stick down (< -0.68) or downward pitch while swimming forward dives cleanly underwater!
          const diveStick = joystickActiveRef.current && joystickVecRef.current.y < -0.68;
          const pitchDive = camPitchRef.current < -0.14 && inputLen > 0.2;
          const keyDive = Boolean(keys['ControlLeft'] || keys['ControlRight']);
          if (diveStick || pitchDive || keyDive) {
            isDiving = true;
            waterDepthY = Math.max(wp.floorY + 0.35, waterDepthY - 1.55 * dt);
          } else if (camPitchRef.current > 0.12 || joystickVecRef.current.y > 0.45) {
            waterDepthY = Math.min(wp.surfaceY - 0.56, waterDepthY + 1.35 * dt);
            if (waterDepthY >= wp.surfaceY - 0.68) isDiving = false;
          } else {
            // Gentle neutral buoyancy back toward surface when idle
            waterDepthY = THREE.MathUtils.damp(waterDepthY, wp.surfaceY - 0.56, 1.4, dt);
            if (waterDepthY >= wp.surfaceY - 0.68) isDiving = false;
          }
          playerPos.y = THREE.MathUtils.damp(playerPos.y, waterDepthY, 10, dt);

          swimRippleTimer -= dt;
          if (swimRippleTimer <= 0 && !isDiving && inputLen > 0.1) {
            swimRippleTimer = 0.42;
            vfx.spawnRing(
              new THREE.Vector3(playerPos.x, wp.surfaceY + 0.02, playerPos.z),
              '#bae6fd',
              0.25,
              1.35,
              0.55,
              0.02,
            );
          }

          if (jumpQueuedRef.current) {
            jumpQueuedRef.current = false;
            isSwimming = false;
            isDiving = false;
            verticalVel = 10.2;
            playerPos.y = wp.surfaceY + 0.12;
            vfx.spawnWaterSplash(playerPos, wp.surfaceY);
            animator?.setState('jump');
          } else {
            animator?.setMovingInStance(inputLen > 0.08 || isDiving);
            animator?.setState(isDiving ? 'dive' : 'swim');
          }
          playerHolder.position.copy(playerPos);
          playerHolder.rotation.y = playerYaw;
          animator?.update(dt, inputLen * swimSpeed, 0);
        } else if (!isSitting) {
          // === NORMAL / ACTION / PLUNGE / AIR MOVEMENT ===
          if (isPlunging) {
            playerPos.x += plungeHorizVel.x * dt;
            playerPos.z += plungeHorizVel.z * dt;
            // Keep exact ballistic dive velocity so targeted plunge always lands cleanly on enemy
            if (arena && plungeHasTarget && arena.enemy.alive) {
              const dx = arena.enemy.position.x - playerPos.x;
              const dz = arena.enemy.position.z - playerPos.z;
              const d = Math.hypot(dx, dz);
              if (d < 0.7) {
                plungeHorizVel.multiplyScalar(0.82);
              }
            }
            plungeTrailTimer -= dt;
            if (plungeTrailTimer <= 0) {
              plungeTrailTimer = 0.065;
              const wm = weaponModeRef.current;
              const c = wm === 'red' ? '#ef4444' : wm === 'blue' ? '#38bdf8' : '#7dd3fc';
              vfx.spawnPlungeTrail(playerPos, c);
            }
          } else if (actionState !== null) {
            actionTimer -= dt;
            const prog = THREE.MathUtils.clamp(1 - actionTimer / actionDuration, 0, 1);
            actionSpeed = THREE.MathUtils.lerp(actionStartSpeed, actionEndSpeed, prog);
            if (actionState === 'slide') {
              slideDustTimer -= dt;
              if (slideDustTimer <= 0) {
                slideDustTimer = 0.12;
                vfx.spawnDustPuff(playerPos);
              }
            }
            playerPos.x += actionDir.x * actionSpeed * dt;
            playerPos.z += actionDir.z * actionSpeed * dt;
            if (
              !actionPreserveYaw &&
              actionDir.lengthSq() > 0.01 &&
              actionState !== 'open_door' &&
              actionState !== 'pickup_loot'
            ) {
              const tgtYaw = Math.atan2(actionDir.x, actionDir.z);
              playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 16);
              playerHolder.rotation.y = playerYaw;
            }
            if (actionTimer <= 0) {
              actionState = null;
              actionTimer = 0;
              actionPreserveYaw = false;
            }
          } else {
            // 4-mode speed controller:
            // 'integrated' (مدمج): 3 radial joystick zones -> Walk (2.6) / Run (7.4) / Sprint (12.6)
            // 'walk' (مشي): fixed slow walk (2.6)
            // 'run' (جري): fixed run (7.4)
            // 'sprint' (عدو سريع): fixed sprint (12.6)
            const speedMult = speedBuffTimerRef.current > 0 ? 1.42 : 1.0;
            let maxMoveSpeed = 7.4 * speedMult;
            if (isProne) maxMoveSpeed = 1.6 * speedMult;
            else if (isCrouching) maxMoveSpeed = 2.2 * speedMult;
            else if (isBlocking) maxMoveSpeed = 2.1 * speedMult;
            else if (activeSpeedMode === 'walk') {
              maxMoveSpeed = 2.6 * speedMult;
            } else if (activeSpeedMode === 'run') {
              maxMoveSpeed = 7.4 * speedMult;
            } else if (activeSpeedMode === 'sprint') {
              maxMoveSpeed = 12.6 * speedMult;
            } else {
              // 'integrated' 3-zone speed control
              if (shiftHeld || joyAnalogSprint) {
                maxMoveSpeed = 12.6 * speedMult;
              } else if (joystickActiveRef.current && inputLen < 0.42) {
                maxMoveSpeed = 2.6 * speedMult;
              } else {
                maxMoveSpeed = 7.4 * speedMult;
              }
            }

            const tgtSpeed = inputLen > 0.08 ? maxMoveSpeed : 0;
            currentSpeed = THREE.MathUtils.damp(currentSpeed, tgtSpeed, 15, dt);

            if (inputLen > 0.08) {
              const tgtYaw = Math.atan2(_moveVec.x, _moveVec.z);
              playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 12);
              playerHolder.rotation.y = playerYaw;
            }

            playerPos.x += _moveVec.x * currentSpeed * dt;
            playerPos.z += _moveVec.z * currentSpeed * dt;
          }

          if (arena) {
            arena.resolveHorizontalCollision(playerPos, 0.38);
            const r = Math.hypot(playerPos.x, playerPos.z);
            if (r > arena.arenaRadius) {
              const s = arena.arenaRadius / r;
              playerPos.x *= s;
              playerPos.z *= s;
            }
          } else if (openWorld) {
            openWorld.resolveHorizontalCollision(playerPos, 0.38);
          }

          if (isGrounded) {
            coyoteTimer = 0.12;
            jumpsRemaining = 2;
          } else {
            coyoteTimer = Math.max(0, coyoteTimer - dt);
          }

          // Snappy fast jump + double-tap double jump exclusively on Jump button!
          if (jumpQueuedRef.current) {
            jumpQueuedRef.current = false;
            const db = arena?.divingBoard;
            const onDivingBoard =
              Boolean(db) &&
              playerPos.x >= db!.minX &&
              playerPos.x <= db!.maxX &&
              playerPos.z >= db!.minZ &&
              playerPos.z <= db!.maxZ &&
              Math.abs(playerPos.y - db!.topY) < 0.25;

            const jumpMult = jumpBuffTimerRef.current > 0 ? 1.28 : 1.0;
            if (coyoteTimer > 0 && onDivingBoard) {
              verticalVel = 6.2;
              isGrounded = false;
              coyoteTimer = 0;
              jumpsRemaining = 0;
              playJumpSound(false);
              startOneShot('dive', 0.78, -1, 0, 5.4, 5.0);
            } else if (coyoteTimer > 0) {
              verticalVel = 11.4 * jumpMult;
              isGrounded = false;
              coyoteTimer = 0;
              jumpsRemaining = 1;
              isCrouching = false;
              isProne = false;
              playJumpSound(false);
              animator?.setState('jump');
            } else if (jumpsRemaining > 0) {
              verticalVel = 11.2 * jumpMult;
              jumpsRemaining -= 1;
              playJumpSound(true);
              vfx.spawnDoubleJump(playerPos);
              startOneShot('double_jump', 0.4, _moveVec.x, _moveVec.z, Math.max(currentSpeed, 3.6), Math.max(currentSpeed, 3.0));
            }
          }

          const wasGrounded = isGrounded;
          const groundY = arena
            ? arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y)
            : openWorld!.getGroundHeight(playerPos.x, playerPos.z);
          verticalVel -= (isPlunging ? plungeGravity : 39.5) * dt;
          playerPos.y += verticalVel * dt;

          // Trigger plunge impact immediately upon hitting ground or slamming right on enemy!
          const enemyDistXZ = arena
            ? Math.hypot(
                arena.enemy.position.x - playerPos.x,
                arena.enemy.position.z - playerPos.z,
              )
            : Infinity;
          const hitEnemyMidAir =
            Boolean(arena) &&
            isPlunging &&
            arena!.enemy.alive &&
            enemyDistXZ < 1.35 &&
            playerPos.y <= groundY + 1.25;

          if (playerPos.y <= groundY || hitEnemyMidAir) {
            const impactVel = verticalVel;
            if (playerPos.y <= groundY) {
              playerPos.y = groundY;
              verticalVel = 0;
              isGrounded = true;
            }
            if (isPlunging) {
              isPlunging = false;
              plungeHasTarget = false;
              plungeHorizVel.set(0, 0, 0);
              const wm = weaponModeRef.current;
              const pColor = wm === 'red' ? '#ef4444' : '#38bdf8';
              const sColor = wm === 'blue' ? '#7dd3fc' : wm === 'red' ? '#fb923c' : '#ef4444';
              vfx.spawnPlungeImpact(playerPos, pColor, sColor);
              playPlungeImpactSound();
              cameraShakeTimer = 0.24;
              if (arena && arena.enemy.alive && enemyDistXZ <= 3.1) {
                const res = arena.enemy.hit(45, true);
                if (res.damaged) {
                  showNotice(
                    res.defeated
                      ? 'هجوم مندفع قاضٍ! تم القضاء على الخصم!'
                      : 'هجوم مندفع ساحق! -45',
                  );
                }
              } else {
                showNotice('هجوم مندفع!');
              }
              animator?.triggerLanding();
              if (!isGrounded) {
                verticalVel = -6.0;
              }
            } else if (!wasGrounded && impactVel < -4.2 && actionState === null) {
              vfx.spawnDustPuff(playerPos);
              animator?.triggerLanding();
            }
          } else if (wasGrounded && playerPos.y - groundY <= 0.24 && verticalVel <= 0) {
            playerPos.y = groundY;
            verticalVel = 0;
            isGrounded = true;
          } else if (playerPos.y - groundY > 0.08) {
            isGrounded = false;
          }

          playerHolder.position.copy(playerPos);
          playerHolder.rotation.y = playerYaw;

          if (animator) {
            animator.setMovingInStance(inputLen > 0.08);
            if (isPlunging) {
              animator.setState('plunge_attack');
            } else if (actionState !== null) {
              animator.setState(actionState);
            } else if (!isGrounded) {
              if (animator.getState() !== 'double_jump') {
                animator.setState('jump');
              }
            } else if (isBlocking) {
              animator.setState('block');
            } else if (isProne) {
              animator.setState('prone');
            } else if (isCrouching) {
              animator.setState('crouch');
            } else if (animator.getState() !== 'land') {
              if (currentSpeed > 9.4) {
                animator.setState('sprint');
              } else if (currentSpeed > 4.2) {
                animator.setState('run');
              } else if (currentSpeed > 0.35) {
                animator.setState('walk');
              } else {
                animator.setState('idle');
              }
            }
            animator.update(dt, currentSpeed, verticalVel);
          }
        } else {
          playerHolder.position.copy(playerPos);
          playerHolder.rotation.y = playerYaw;
          animator?.setState('sit');
          animator?.update(dt, 0, 0);
        }

        playerHolder.position.copy(playerPos);
        const groundBelow = arena
          ? arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y)
          : openWorld!.getGroundHeight(playerPos.x, playerPos.z);
        const hAbove = Math.max(0, playerPos.y - groundBelow);
        contactShadow.position.set(playerPos.x, groundBelow + 0.02, playerPos.z);
        contactShadow.scale.setScalar(THREE.MathUtils.clamp(1 - hAbove * 0.16, 0.42, 1));

        const showStreaks =
          actionState === 'dodge' ||
          actionState === 'slide' ||
          (currentSpeed > 9.5 && !isClimbing && !isSwimming);
        vfx.update(dt, playerPos, playerYaw, showStreaks);
      }

      // Emit light UI updates ONLY when discrete state changes
      const curState = animator?.getState() ?? 'idle';
      if (curState !== lastReportedState) {
        lastReportedState = curState;
        setAnimLabel(curState);
      }

      const nextContext: HudContext = isDriving
        ? 'driving'
        : isClimbing || isHanging
          ? 'climbing'
          : isSwimming
            ? 'swimming'
            : isSitting
              ? 'sitting'
              : 'explore';

      if (nextContext !== lastReportedContext) {
        lastReportedContext = nextContext;
        setHudContext(nextContext);
      }

      if (isDriving && arena) {
        const kmh = Math.round(Math.abs(arena.car.speed) * 7.2);
        if (kmh !== lastKmhReported) {
          lastKmhReported = kmh;
          setCarSpeedKmh(kmh);
        }
      } else if (lastKmhReported !== 0) {
        lastKmhReported = 0;
        setCarSpeedKmh(0);
      }

      if (isCrouching !== lastCrouchReported) {
        lastCrouchReported = isCrouching;
        setIsCrouchUi(isCrouching);
      }
      if (isProne !== lastProneReported) {
        lastProneReported = isProne;
        setIsProneUi(isProne);
      }
      const curBlocking = curState === 'block';
      if (curBlocking !== lastBlockReported) {
        lastBlockReported = curBlocking;
        setIsBlockUi(curBlocking);
      }

      const nowAirborne = !isGrounded && !isSwimming && !isClimbing && !isHanging && !isSitting;
      if (nowAirborne !== lastAirborneReported) {
        lastAirborneReported = nowAirborne;
        setIsAirborneUi(nowAirborne);
      }

      // Smooth 3rd-person camera + plunge impact shake punch
      const pitch = camPitchRef.current;
      const dist = isDriving ? Math.max(camDistanceRef.current, 8.6) : camDistanceRef.current;
      _camFocus.set(
        playerPos.x,
        playerPos.y + (isDriving ? 1.55 : isProne ? 0.65 : isCrouching || isSitting ? 1.0 : 1.38),
        playerPos.z,
      );
      smoothedFocus.lerp(_camFocus, 1 - Math.exp(-14 * dt));

      const horizDist = Math.cos(pitch) * dist;
      const vertDist = Math.sin(pitch) * dist;
      _desiredCamPos.set(
        smoothedFocus.x + Math.sin(camYaw) * horizDist,
        Math.max(0.55, smoothedFocus.y + vertDist),
        smoothedFocus.z + Math.cos(camYaw) * horizDist,
      );
      (arena ?? openWorld)!.clampCameraRay(smoothedFocus, _desiredCamPos, 0.28);
      smoothedCamPos.lerp(_desiredCamPos, 1 - Math.exp(-15 * dt));
      camera.position.copy(smoothedCamPos);
      if (cameraShakeTimer > 0) {
        cameraShakeTimer = Math.max(0, cameraShakeTimer - dt);
        const amp = cameraShakeTimer * 0.42;
        camera.position.x += (Math.random() - 0.5) * amp;
        camera.position.y += (Math.random() - 0.5) * amp;
      }
      camera.lookAt(smoothedFocus);

      if (arena) {
        arena.update(_tmpVec.copy(playerPos), dt, timeSec);
        if (hornFlashTimerRef.current > 0) {
          arena.car.headlightGlow.color.set('#f5d77f');
        }
      } else if (openWorld) {
        openWorld.update(_tmpVec.copy(playerPos), dt, timeSec);
      }
      nameplate.updatePosition(loadedAsset, playerHolder, isCrouching || isProne ? 0.08 : 0);

      radarAccum += dt;
      if (radarAccum >= 0.08) {
        radarAccum = 0;
        if (openWorld) syncCurrentChunkInfo();
        drawMiniRadar();
      }

      const renderStartMs = performance.now();
      renderer.render(scene, camera);
      lastRenderMs = performance.now() - renderStartMs;
      avgRenderMs = avgRenderMs === 0 ? lastRenderMs : avgRenderMs * 0.9 + lastRenderMs * 0.1;
      if (openWorld) {
        openWorld.citySystem.lodController.reportFrameMs(lastRenderMs);
        openWorld.citySystem.visibilityCuller.updateCamera(camera);
      }

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (openWorld && typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__karinsOpenWorld = {
        getStats: openWorld.getStats,
        getChunkAtWorld: openWorld.getChunkAtWorld,
        getChunkState: openWorld.getChunkState,
        setChunkElevation: (cx: number, cz: number, elev: number) => {
          const info = openWorld.setChunkElevation(cx, cz, elev);
          syncCurrentChunkInfo(true);
          return info;
        },
        setChunkMaterial: (cx: number, cz: number, mat: ChunkMaterialMode) => {
          const info = openWorld.setChunkMaterial(cx, cz, mat);
          syncCurrentChunkInfo(true);
          return info;
        },
        resetChunkOverride: (cx: number, cz: number) => {
          const info = openWorld.resetChunkOverride(cx, cz);
          syncCurrentChunkInfo(true);
          return info;
        },
        teleportTo: (x: number, z: number) => {
          const gy = openWorld.getGroundHeight(x, z);
          playerPos.set(x, gy, z);
          playerHolder.position.copy(playerPos);
          verticalVel = 0;
          isGrounded = true;
          openWorld.snapToPlayer(playerPos);
          const dist = camDistanceRef.current;
          const pitch = camPitchRef.current;
          const cYaw = camYawRef.current;
          smoothedFocus.set(x, gy + 1.38, z);
          smoothedCamPos.set(
            x + Math.sin(cYaw) * Math.cos(pitch) * dist,
            Math.max(gy + 0.55, smoothedFocus.y + Math.sin(pitch) * dist),
            z + Math.cos(cYaw) * Math.cos(pitch) * dist,
          );
          syncCurrentChunkInfo(true);
        },
        getPlayerState: () => ({
          x: Number(playerPos.x.toFixed(3)),
          y: Number(playerPos.y.toFixed(3)),
          z: Number(playerPos.z.toFixed(3)),
          groundY: Number(openWorld.getGroundHeight(playerPos.x, playerPos.z).toFixed(3)),
          isGrounded,
          speed: Number(currentSpeed.toFixed(2)),
        }),
        getPerf: () => ({
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          pixelRatio: renderer.getPixelRatio(),
          lastRenderMs: Number(lastRenderMs.toFixed(2)),
          avgRenderMs: Number(avgRenderMs.toFixed(2)),
          isSoftwareGl,
          loadedChunks: openWorld.getStats().loadedChunks,
          cityStats: openWorld.citySystem.getStats(),
          optimizerStats,
          combatBvhStats: getCombatBvhStats(),
          physicsStats: physicsWorld?.getStats() ?? null,
        }),
      };
    }

    if (isSoftwareGl) tick();
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      resizeObs?.disconnect();
      if (typeof window !== 'undefined') {
        delete (window as unknown as Record<string, unknown>).__karinsOpenWorld;
      }
      physicsWorld?.dispose();
      openWorldRef.current = null;
      openWorld?.dispose();
      vfx.dispose();
      scene.remove(nameplate.sprite);
      nameplate.dispose();
      loadedAsset?.clothSim?.dispose();
      if (loadedAsset?.clothWorldGroup) scene.remove(loadedAsset.clothWorldGroup);
      disposeObject3D(scene);
      studio.dispose();
    };
  }, [character, isOpenWorld]);

  // Camera orbit handlers (plus LMB attack tap detection if user clicks quickly without dragging)
  const downPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const handleLookPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== null) return;
    lookPointerIdRef.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    downPosRef.current = { x: e.clientX, y: e.clientY };
    if (e.button === 2) {
      blockHeldRef.current = true;
    }
    safeSetPointerCapture(e.currentTarget, e.pointerId);
  };
  const handleLookPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - lookLastRef.current.x;
    const dy = e.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    camYawRef.current -= dx * 0.0065;
    camPitchRef.current = THREE.MathUtils.clamp(camPitchRef.current + dy * 0.0052, -0.35, 0.98);
  };
  const handleLookPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
    if (e.button === 2) {
      blockHeldRef.current = blockPtrsRef.current.size > 0;
    } else if (e.button === 0 && e.pointerType === 'mouse') {
      const dx = e.clientX - downPosRef.current.x;
      const dy = e.clientY - downPosRef.current.y;
      if (dx * dx + dy * dy < 36) {
        attackQueuedRef.current = true;
      }
    }
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
  };
  const handleLookPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
    if (e.button === 2) {
      blockHeldRef.current = blockPtrsRef.current.size > 0;
    }
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
  };

  // Larger 3-Zone Speed Virtual Thumbstick (Walk < 0.42 | Run 0.42..0.74 | Sprint >= 0.74)
  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const maxR = joyMaxRadiusRef.current;
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate(${kx}px, ${ky}px)`;
    }
    const nx = kx / maxR;
    const ny = -ky / maxR;
    joystickVecRef.current = { x: nx, y: ny };

    const mag = Math.hypot(nx, ny);
    const nextZone: SpeedZone =
      mag <= 0.08
        ? 'idle'
        : mag < 0.42
          ? 'walk'
          : mag < 0.74
            ? 'run'
            : 'sprint';
    setJoyZone((prev) => (prev === nextZone ? prev : nextZone));

    // Tightened flick-dodge window so deliberately sliding into Sprint Zone 3 never misfires dodge
    const now = performance.now();
    if (mag > 0.92 && lastJoyFlickRef.current.armed && now - lastJoyFlickRef.current.time < 200) {
      const dot = nx * lastJoyFlickRef.current.x + ny * lastJoyFlickRef.current.y;
      if (dot > 0.65) {
        dodgeVecRef.current = { x: nx, y: ny };
        dodgeQueuedRef.current = true;
        lastJoyFlickRef.current.armed = false;
      }
    }
  };
  const handleJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerIdRef.current = e.pointerId;
    joystickActiveRef.current = true;
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joyMaxRadiusRef.current = Math.max(46, Math.round(rect.width * 0.5 - 24));
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    updateJoystickFromEvent(e.clientX, e.clientY);
  };
  const handleJoyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromEvent(e.clientX, e.clientY);
  };
  const handleJoyEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const lastVec = joystickVecRef.current;
    if (Math.hypot(lastVec.x, lastVec.y) > 0.78) {
      lastJoyFlickRef.current = {
        x: lastVec.x,
        y: lastVec.y,
        time: performance.now(),
        armed: true,
      };
    }
    joyPointerIdRef.current = null;
    joystickActiveRef.current = false;
    if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    setJoyZone('idle');
    joystickVecRef.current = { x: 0, y: 0 };
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
  };

  const cycleCamPreset = () => {
    setCamPreset((prev) => (prev === 'mid' ? 'far' : prev === 'far' ? 'near' : 'mid'));
  };

  const cycleSpeedMode = () => {
    setSpeedMode((prev) => {
      const idx = SPEED_MODE_ORDER.indexOf(prev);
      return SPEED_MODE_ORDER[(idx + 1) % SPEED_MODE_ORDER.length];
    });
  };

  const cycleWeaponMode = () => {
    setWeaponMode((prev) => {
      const idx = WEAPON_MODE_ORDER.indexOf(prev);
      return WEAPON_MODE_ORDER[(idx + 1) % WEAPON_MODE_ORDER.length];
    });
  };

  const interactIcon = (() => {
    switch (interactPrompt) {
      case 'car_enter':
        return <IconCarEnter className="h-4 w-4 text-[#f5d77f]" />;
      case 'car_exit':
        return <IconCarExit className="h-4 w-4 text-[#f5d77f]" />;
      case 'door':
        return <IconDoorOpen className="h-4 w-4 text-[#f5d77f]" />;
      case 'chair':
        return <IconSit className="h-4 w-4 text-[#f5d77f]" />;
      default:
        return <IconInteractHand className="h-4 w-4 text-[#f5d77f]" />;
    }
  })();

  const totalInvCount = inventoryItems.reduce((sum, item) => sum + item.count, 0);

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden bg-[#05070d] text-white"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* 3D Open Arena Canvas + Touch-Orbit Layer */}
      <div
        className="absolute inset-0 touch-none"
        onPointerDown={handleLookPointerDown}
        onPointerMove={handleLookPointerMove}
        onPointerUp={handleLookPointerEnd}
        onPointerCancel={handleLookPointerCancel}
      >
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {/* Loading Curtain with Real Progress Bar */}
      {isLoading && (
        <PageLoadingProgress
          fullScreen
          title="KARINS"
          progress={loadProgress}
          subtitle={loadStageText}
        />
      )}

      {/* Top Smart HUD Bar + Functional Mini Radar (Safe Area Aware) */}
      <header
        dir="ltr"
        className="safe-hud-padding pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2"
      >
        {/* Radar + Compact Character Status */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#d4af37]/75 bg-[#05070d]/90 shadow-[0_0_16px_rgba(212,175,55,0.2)] sm:h-14 sm:w-14">
            <canvas
              ref={radarCanvasRef}
              width={56}
              height={56}
              aria-label={isOpenWorld ? 'بوصلة العالم المصغرة' : 'خريطة الساحة المصغرة'}
              className="h-full w-full rounded-full"
            />
          </div>

          <div
            dir="rtl"
            className="rounded-xl border border-[#d4af37]/50 bg-[#05070d]/88 px-2.5 py-1.5 text-right sm:px-3"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-white sm:text-xs">
              <span>{character.nameAr}</span>
              <span className="text-white/35">·</span>
              <span className="text-[#f5d77f]">{ANIM_LABELS[animLabel]}</span>
            </div>
            <div className="text-[9px] text-white/60 sm:text-[10px]">
              {isOpenWorld
                ? currentChunkUi
                  ? `${activeCityNameUi} · مربع (${currentChunkUi.cx}, ${currentChunkUi.cz})`
                  : activeCityNameUi
                : hudContext === 'driving'
                  ? 'وضع القيادة'
                  : hudContext === 'swimming'
                    ? 'في الماء (العصا للغوص والسباحة)'
                    : hudContext === 'climbing'
                      ? 'تسلق تلقائي للجدار'
                      : hudContext === 'sitting'
                        ? 'جلوس'
                        : 'التجول والقتال'}
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Circles/Pills + Weapon Switch + Inventory / Chunk Control */}
        <div dir="rtl" className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleWeaponMode}
            aria-label="تبديل السلاح"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d4af37]/65 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-white transition-colors hover:border-[#f5d77f] sm:h-10 sm:px-3"
          >
            <IconSword className="h-3.5 w-3.5 text-[#f5d77f]" />
            <span className="flex items-center gap-1">
              {(weaponMode === 'dual' || weaponMode === 'blue') && (
                <span className="h-2 w-2 rounded-full bg-[#38bdf8] shadow-[0_0_6px_#38bdf8]" />
              )}
              {(weaponMode === 'dual' || weaponMode === 'red') && (
                <span className="h-2 w-2 rounded-full bg-[#ef4444] shadow-[0_0_6px_#ef4444]" />
              )}
            </span>
            <span className="hidden sm:inline">{WEAPON_MODE_LABELS[weaponMode]}</span>
          </button>

          {!isOpenWorld ? (
            <button
              type="button"
              onClick={() => setInventoryOpen((v) => !v)}
              aria-label="المخزون"
              className={`relative inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition-colors sm:h-10 sm:px-3 ${
                inventoryOpen
                  ? 'border-[#38bdf8] bg-[#0284c7]/30 text-white'
                  : 'border-[#d4af37]/60 bg-[#05070d]/88 text-[#f5d77f] hover:border-[#f5d77f]'
              }`}
            >
              <IconInventoryBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">المخزون</span>
              {totalInvCount > 0 && (
                <span className="rounded-full bg-[#08eaa0] px-1.5 text-[9px] font-extrabold text-[#04100d]">
                  {totalInvCount}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setChunkPanelOpen((v) => !v)}
              aria-label="تحكم المربع"
              className={`inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition-colors sm:h-10 sm:px-3 ${
                chunkPanelOpen
                  ? 'border-[#08eaa0] bg-[#052920] text-[#08eaa0]'
                  : 'border-[#d4af37]/60 bg-[#05070d]/88 text-[#08eaa0] hover:border-[#08eaa0]'
              }`}
            >
              <span className="text-[10px] font-extrabold">50×50</span>
              <span className="hidden sm:inline">مربع الأرض</span>
            </button>
          )}

          <button
            type="button"
            onClick={cycleCamPreset}
            aria-label="تغيير الكاميرا"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[#d4af37]/55 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-white transition-colors hover:border-[#f5d77f] hover:text-[#f5d77f] sm:h-10 sm:px-3"
          >
            <Eye className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
            <span className="hidden md:inline">
              {camPreset === 'near' ? 'قريب' : camPreset === 'far' ? 'بعيد' : 'متوسط'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetPlayerTriggerRef.current = true;
            }}
            aria-label="نقطة البداية"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#d4af37]/45 bg-[#05070d]/88 text-white/90 transition-colors hover:border-[#f5d77f] sm:h-10 sm:w-auto sm:gap-1 sm:px-3"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
            <span className="hidden text-[11px] font-bold lg:inline">نقطة البداية</span>
          </button>

          <button
            type="button"
            onClick={onOpenCustomize}
            aria-label="تخصيص الشخصية"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[#d4af37]/60 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-[#f5d77f] transition-colors hover:bg-[#11172a] sm:h-10 sm:px-3"
          >
            <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">تخصيص</span>
          </button>

          <button
            type="button"
            onClick={onExitArena}
            aria-label="رجوع"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[#d4af37]/60 bg-[#05070d]/88 px-2.5 text-[11px] font-bold text-white transition-colors hover:border-[#f5d77f] hover:text-[#f5d77f] sm:h-10 sm:px-3"
          >
            <ArrowRight className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
            <span>رجوع</span>
          </button>
        </div>
      </header>

      {/* Collapsible Per-Chunk Elevation & Material Panel (Open World Only) */}
      {isOpenWorld && chunkPanelOpen && currentChunkUi && (
        <div
          dir="rtl"
          role="dialog"
          aria-label="تحكم مربع الأرض الحالي"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute top-16 left-3 z-30 flex w-64 flex-col gap-2 rounded-2xl border border-[#08eaa0]/65 bg-[#05070d]/96 p-3 shadow-2xl sm:left-5 sm:w-72"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <div className="text-xs font-extrabold text-[#08eaa0]">
              مربع ({currentChunkUi.cx}, {currentChunkUi.cz}) · 50×50م
            </div>
            <button
              type="button"
              onClick={() => setChunkPanelOpen(false)}
              aria-label="إغلاق لوحة المربع"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 text-white/80 hover:border-[#08eaa0]"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-white/75">
            <span>المربعات المحمّلة: {loadedChunksCount} (3×3)</span>
            <span>مستوى التفصيل: LOD{currentChunkUi.lod}</span>
          </div>
          <div className="text-[10px] text-white/55">
            المنطقة: {activeCityNameUi}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b1320] px-2.5 py-1.5">
            <span className="text-[11px] font-bold text-white/90">
              الارتفاع: {currentChunkUi.elevationOffset >= 0 ? `+${currentChunkUi.elevationOffset}` : currentChunkUi.elevationOffset}م
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const ow = openWorldRef.current;
                  if (!ow) return;
                  const next = ow.setChunkElevation(
                    currentChunkUi.cx,
                    currentChunkUi.cz,
                    currentChunkUi.elevationOffset - 0.5,
                  );
                  setCurrentChunkUi(next);
                }}
                className="rounded border border-white/20 bg-[#152033] px-2 py-0.5 text-xs font-extrabold text-white hover:border-[#f5d77f]"
              >
                -0.5
              </button>
              <button
                type="button"
                onClick={() => {
                  const ow = openWorldRef.current;
                  if (!ow) return;
                  const next = ow.setChunkElevation(
                    currentChunkUi.cx,
                    currentChunkUi.cz,
                    currentChunkUi.elevationOffset + 0.5,
                  );
                  setCurrentChunkUi(next);
                }}
                className="rounded border border-[#08eaa0]/60 bg-[#082c23] px-2 py-0.5 text-xs font-extrabold text-[#08eaa0] hover:brightness-110"
              >
                +0.5
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
            {(
              [
                ['auto', 'تلقائي'],
                ['asphalt', 'أسفلت'],
                ['concrete', 'خرسانة'],
                ['stone_tile', 'بلاط حجري'],
              ] as Array<[ChunkMaterialMode, string]>
            ).map(([matKey, label]) => (
              <button
                key={matKey}
                type="button"
                onClick={() => {
                  const ow = openWorldRef.current;
                  if (!ow) return;
                  const next = ow.setChunkMaterial(currentChunkUi.cx, currentChunkUi.cz, matKey);
                  setCurrentChunkUi(next);
                }}
                className={`rounded-lg border px-2 py-1.5 transition-colors ${
                  currentChunkUi.materialMode === matKey
                    ? 'border-[#08eaa0] bg-[#08eaa0]/20 text-[#08eaa0]'
                    : 'border-white/15 bg-[#0b1320] text-white/80 hover:border-white/35'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const ow = openWorldRef.current;
              if (!ow) return;
              const next = ow.resetChunkOverride(currentChunkUi.cx, currentChunkUi.cz);
              setCurrentChunkUi(next);
            }}
            className="rounded-lg border border-white/20 bg-[#111928] py-1 text-[11px] font-bold text-white/85 hover:border-[#f5d77f]"
          >
            إعادة هذا المربع للافتراضي
          </button>
        </div>
      )}

      {/* Side-Screen Nearby Loot Strip (appears automatically ONLY beside dropped loot/chest items) */}
      {nearbyLootUi.length > 0 && hudContext !== 'driving' && (
        <aside
          dir="rtl"
          aria-label="غنائم قريبة"
          className="pointer-events-auto absolute top-20 right-3 z-20 flex w-48 flex-col gap-1.5 rounded-xl border border-[#d4af37]/65 bg-[#05070d]/95 p-2 shadow-[0_8px_28px_rgba(0,0,0,0.75)] sm:right-5 sm:w-56"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-1 text-[10px] font-extrabold text-[#f5d77f]">
            <span className="inline-flex items-center gap-1">
              <IconPickupLoot className="h-3.5 w-3.5" />
              <span>غنائم قريبة</span>
            </span>
            <span className="text-white/55">اضغط للأخذ</span>
          </div>
          {nearbyLootUi.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                pickLootIdRef.current = item.id;
              }}
              className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-right transition-transform active:scale-95 ${RARITY_STYLES[item.rarity]}`}
            >
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-white">{item.nameAr}</div>
                <div className="text-[9px] opacity-80">{item.categoryAr}</div>
              </div>
              <IconPickupLoot className="h-4 w-4 shrink-0" />
            </button>
          ))}
        </aside>
      )}

      {/* Inventory Drawer Modal ("المخزون") */}
      {inventoryOpen && (
        <div
          dir="rtl"
          role="dialog"
          aria-label="المخزون"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute top-16 left-3 z-30 flex max-h-[62vh] w-64 flex-col rounded-2xl border border-[#d4af37]/70 bg-[#05070d]/96 p-3 shadow-2xl sm:left-5 sm:w-72"
        >
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#f5d77f]">
              <IconInventoryBag className="h-4 w-4" />
              <span>المخزون ({totalInvCount})</span>
            </div>
            <button
              type="button"
              onClick={() => setInventoryOpen(false)}
              aria-label="إغلاق المخزون"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-[#d4af37]/50 text-white/80 hover:border-[#f5d77f]"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          </div>
          {inventoryItems.length === 0 ? (
            <p className="py-6 text-center text-[11px] leading-relaxed text-white/60">
              المخزون فارغ حالياً. اقترب من العناصر المتوهجة في الساحة واضغط عليها من القائمة الجانبية لالتقاطها!
            </p>
          ) : (
            <div className="flex flex-col gap-1.5 overflow-y-auto pr-0.5">
              {inventoryItems.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 ${RARITY_STYLES[entry.rarity]}`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-bold text-white">
                      {entry.nameAr}
                    </div>
                    <div className="text-[9px] opacity-80">
                      {entry.categoryAr} · ×{entry.count}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      let buffMsg = 'تأثير نشط';
                      if (entry.id === 'loot_turbo_chip' || entry.id === 'loot_aether_crystal') {
                        speedBuffTimerRef.current = 8;
                        buffMsg = 'تعزيز السرعة (+42% لـ 8ث)';
                      } else if (entry.id === 'loot_nano_medkit') {
                        jumpBuffTimerRef.current = 8;
                        buffMsg = 'تعزيز القفز (+28% لـ 8ث)';
                      } else {
                        shieldBuffTimerRef.current = 8;
                        speedBuffTimerRef.current = Math.max(speedBuffTimerRef.current, 6);
                        buffMsg = 'درع طاقة + سرعة (8ث)';
                      }
                      playPickupSound();
                      showBuffToast(buffMsg, 8000);
                      showNotice(`تم استخدام: ${entry.nameAr} — ${buffMsg}`);
                      setInventoryItems((prev) =>
                        prev
                          .map((p) => (p.id === entry.id ? { ...p, count: p.count - 1 } : p))
                          .filter((p) => p.count > 0),
                      );
                    }}
                    className="shrink-0 rounded-md border border-white/25 bg-[#05070d]/70 px-2 py-0.5 text-[10px] font-bold text-white hover:border-[#f5d77f]"
                  >
                    استخدام
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Brief Pickup / Item Notice Toast & Active Buff Pill */}
      {(lootNotice || activeBuffLabel) && (
        <div
          dir="rtl"
          className="pointer-events-none fixed top-16 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1"
        >
          {lootNotice && (
            <div className="rounded-full border border-[#08eaa0]/70 bg-[#05070d]/94 px-3.5 py-1 text-[11px] font-bold text-[#08eaa0] shadow-lg">
              {lootNotice}
            </div>
          )}
          {activeBuffLabel && (
            <div className="rounded-full border border-[#38bdf8]/75 bg-[#05070d]/94 px-3 py-0.5 text-[10px] font-bold text-[#7dd3fc] shadow-md">
              {activeBuffLabel}
            </div>
          )}
        </div>
      )}

      {/* Contextual Floating Prompt (Door / Chair / Car ONLY) */}
      {interactPrompt && hudContext !== 'driving' && (
        <div className="pointer-events-auto absolute bottom-20 left-1/2 z-20 -translate-x-1/2 transition-all duration-200 sm:bottom-24">
          <button
            type="button"
            onClick={() => {
              interactQueuedRef.current = true;
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[#f5d77f] bg-[#05070d]/95 px-4 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(212,175,55,0.3)] transition-transform active:scale-95"
          >
            {interactIcon}
            <span>{INTERACT_LABELS[interactPrompt]}</span>
            <kbd className="rounded border border-[#f5d77f]/45 bg-[#d4af37]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#f5d77f]">
              E
            </kbd>
          </button>
        </div>
      )}

      {/* Driving Digital Speedometer (only during driving mode) */}
      {hudContext === 'driving' && (
        <div
          dir="ltr"
          className="pointer-events-none absolute top-16 right-4 z-20 flex items-center gap-2 rounded-full border border-[#d4af37]/65 bg-[#05070d]/94 px-3 py-1.5 shadow-[0_0_16px_rgba(212,175,55,0.22)] transition-all duration-200 sm:top-20 sm:right-6"
        >
          <IconSteeringWheel className="h-4 w-4 text-[#d4af37]" />
          <span className="font-mono text-sm font-extrabold tabular-nums text-white">
            {carSpeedKmh}
          </span>
          <span className="text-[10px] font-bold text-[#f5d77f]">KM/H</span>
        </div>
      )}

      {/* Bottom Smart Context-Aware Multi-Touch Controls (No drawer, no walk/sprint/climb/swim/dive/dodge/pickup buttons!) */}
      <div
        dir="ltr"
        className="safe-hud-padding pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between"
      >
        {/* BOTTOM-LEFT: Steering Left/Right in Driving Mode, OR Analog Thumbstick */}
        {hudContext === 'driving' ? (
          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              aria-label="اتجاه يسار"
              onPointerDown={(e) => {
                e.stopPropagation();
                safeSetPointerCapture(e.currentTarget, e.pointerId);
                steerLeftPtrsRef.current.add(e.pointerId);
                syncCarSteer();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                steerLeftPtrsRef.current.delete(e.pointerId);
                syncCarSteer();
                safeReleasePointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerCancel={(e) => {
                steerLeftPtrsRef.current.delete(e.pointerId);
                syncCarSteer();
                safeReleasePointerCapture(e.currentTarget, e.pointerId);
              }}
              className="flex h-14 w-14 touch-none items-center justify-center rounded-full border border-[#d4af37]/80 bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95 active:border-[#38bdf8]"
            >
              <IconArrowLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="اتجاه يمين"
              onPointerDown={(e) => {
                e.stopPropagation();
                safeSetPointerCapture(e.currentTarget, e.pointerId);
                steerRightPtrsRef.current.add(e.pointerId);
                syncCarSteer();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                steerRightPtrsRef.current.delete(e.pointerId);
                syncCarSteer();
                safeReleasePointerCapture(e.currentTarget, e.pointerId);
              }}
              onPointerCancel={(e) => {
                steerRightPtrsRef.current.delete(e.pointerId);
                syncCarSteer();
                safeReleasePointerCapture(e.currentTarget, e.pointerId);
              }}
              className="flex h-14 w-14 touch-none items-center justify-center rounded-full border border-[#d4af37]/80 bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95 active:border-[#38bdf8]"
            >
              <IconArrowRight className="h-6 w-6" />
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            {/* Speed Mode Toggle Button: مدمج -> مشي -> جري -> عدو سريع */}
            <button
              type="button"
              onClick={cycleSpeedMode}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="تغيير نمط السرعة"
              dir="rtl"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold shadow-[0_4px_14px_rgba(0,0,0,0.55)] transition-colors active:scale-95 ${
                speedMode === 'integrated'
                  ? 'border-[#d4af37]/85 bg-[#05070d]/92 text-[#f5d77f]'
                  : speedMode === 'walk'
                    ? 'border-[#08eaa0]/85 bg-[#051a14]/92 text-[#08eaa0]'
                    : speedMode === 'run'
                      ? 'border-[#f5d77f]/90 bg-[#1f1907]/92 text-[#fde68a]'
                      : 'border-[#38bdf8]/90 bg-[#041a2b]/92 text-[#7dd3fc]'
              }`}
            >
              {speedMode === 'integrated' ? (
                <IconSpeedGauge className="h-3.5 w-3.5" />
              ) : speedMode === 'walk' ? (
                <IconWalk className="h-3.5 w-3.5" />
              ) : speedMode === 'run' ? (
                <IconRun className="h-3.5 w-3.5" />
              ) : (
                <IconSprint className="h-3.5 w-3.5" />
              )}
              <span>{SPEED_MODE_LABELS[speedMode]}</span>
              {speedMode === 'integrated' && joyZone !== 'idle' && (
                <span className="text-[10px] font-bold text-white/85">
                  · {joyZone === 'walk' ? 'مشي' : joyZone === 'run' ? 'جري' : 'عدو'}
                </span>
              )}
            </button>

            {/* Enlarged 3-Zone Speed Virtual Joystick */}
            {(() => {
              const effZone: SpeedZone =
                speedMode === 'integrated'
                  ? joyZone
                  : joyZone === 'idle'
                    ? 'idle'
                    : speedMode;
              const isIntegrated = speedMode === 'integrated';
              return (
                <div
                  role="application"
                  aria-label="عصا الحركة"
                  onPointerDown={handleJoyDown}
                  onPointerMove={handleJoyMove}
                  onPointerUp={handleJoyEnd}
                  onPointerCancel={handleJoyEnd}
                  className={`relative flex h-36 w-36 touch-none items-center justify-center rounded-full border-2 bg-[#05070d]/76 shadow-[0_0_24px_rgba(5,7,13,0.72)] transition-colors sm:h-40 sm:w-40 ${
                    effZone === 'sprint'
                      ? 'border-[#38bdf8] shadow-[0_0_22px_rgba(56,189,248,0.4)]'
                      : 'border-[#d4af37]/80'
                  }`}
                >
                  {/* Zone 3 outer subtle sprint band */}
                  {isIntegrated && (
                    <div
                      className={`pointer-events-none absolute inset-1 rounded-full border border-dashed transition-colors ${
                        effZone === 'sprint' ? 'border-[#38bdf8]/90 bg-[#38bdf8]/12' : 'border-[#38bdf8]/35'
                      }`}
                    />
                  )}
                  {/* Zone 2 middle run ring (~74% radius) */}
                  <div
                    className={`pointer-events-none absolute h-[72%] w-[72%] rounded-full border transition-colors ${
                      effZone === 'run'
                        ? 'border-[#f5d77f] bg-[#f5d77f]/14'
                        : isIntegrated
                          ? 'border-[#f5d77f]/45'
                          : 'border-white/18'
                    }`}
                  />
                  {/* Zone 1 inner slow walk ring (~42% radius) */}
                  <div
                    className={`pointer-events-none absolute h-[42%] w-[42%] rounded-full border transition-colors ${
                      effZone === 'walk'
                        ? 'border-[#08eaa0] bg-[#08eaa0]/18'
                        : isIntegrated
                          ? 'border-[#08eaa0]/50'
                          : 'border-white/15'
                    }`}
                  />
                  {/* Concentric zone labels placed cleanly inside each ring band */}
                  <span className="pointer-events-none absolute top-[5px] text-[8px] font-bold tracking-wide text-[#7dd3fc]/85">
                    {isIntegrated ? 'عدو' : SPEED_MODE_LABELS[speedMode]}
                  </span>
                  {isIntegrated && (
                    <>
                      <span className="pointer-events-none absolute bottom-[16%] text-[8px] font-bold text-[#f5d77f]/85">
                        جري
                      </span>
                      {joyZone === 'idle' && (
                        <span className="pointer-events-none absolute top-[24%] text-[8px] font-bold text-[#08eaa0]/90">
                          مشي
                        </span>
                      )}
                    </>
                  )}
                  {/* Thumbstick Knob */}
                  <div
                    ref={joyKnobRef}
                    className={`pointer-events-none absolute h-11 w-11 rounded-full border-2 border-white/90 shadow-[0_0_16px_rgba(212,175,55,0.5)] sm:h-12 sm:w-12 will-change-transform ${
                      effZone === 'sprint'
                        ? 'bg-gradient-to-b from-[#7dd3fc] to-[#0284c7]'
                        : effZone === 'walk'
                          ? 'bg-gradient-to-b from-[#6ee7b7] to-[#059669]'
                          : 'bg-gradient-to-b from-[#f5d77f] to-[#b58a24]'
                    }`}
                  />
                </div>
              );
            })()}
          </div>
        )}

        {/* BOTTOM-RIGHT: Context-Aware Multi-Touch Action Buttons */}
        {hudContext === 'driving' && (
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="بوري السيارة"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  triggerHorn();
                }}
                className={`flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border transition-all active:scale-95 ${
                  hornActive
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#38bdf8]/70 bg-[#05070d]/90 text-[#7dd3fc]'
                }`}
              >
                <IconHorn className="h-4 w-4" />
                <span className="text-[9px] font-bold">بوري</span>
              </button>

              <button
                type="button"
                aria-label="النزول من السيارة"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  interactQueuedRef.current = true;
                }}
                className="flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#f5d77f]/80 bg-[#05070d]/90 text-white active:scale-95"
              >
                <IconCarExit className="h-4 w-4 text-[#f5d77f]" />
                <span className="text-[9px] font-bold">خروج</span>
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label="فرامل أو رجوع"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(e.currentTarget, e.pointerId);
                  brakePtrsRef.current.add(e.pointerId);
                  syncCarThrottle();
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  brakePtrsRef.current.delete(e.pointerId);
                  syncCarThrottle();
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                }}
                onPointerCancel={(e) => {
                  brakePtrsRef.current.delete(e.pointerId);
                  syncCarThrottle();
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                }}
                className="flex h-12 w-12 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/75 bg-[#05070d]/90 text-white active:scale-95"
              >
                <IconBrakePedal className="h-4 w-4 text-white/90" />
                <span className="text-[9px] font-bold">فرامل</span>
              </button>

              <button
                type="button"
                aria-label="انطلاق السيارة"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(e.currentTarget, e.pointerId);
                  gasPtrsRef.current.add(e.pointerId);
                  syncCarThrottle();
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  gasPtrsRef.current.delete(e.pointerId);
                  syncCarThrottle();
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                }}
                onPointerCancel={(e) => {
                  gasPtrsRef.current.delete(e.pointerId);
                  syncCarThrottle();
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                }}
                className="flex h-15 w-15 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.3)] active:scale-95 active:bg-[#d4af37] active:text-[#05070d] sm:h-16 sm:w-16"
              >
                <IconGasPedal className="h-5 w-5 text-[#f5d77f]" />
                <span className="text-[9.5px] font-extrabold">قيادة</span>
              </button>
            </div>
          </div>
        )}

        {hudContext === 'swimming' && (
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              type="button"
              aria-label="قفز من المسبح"
              onPointerDown={(e) => {
                e.stopPropagation();
                jumpQueuedRef.current = true;
              }}
              className="flex h-15 w-15 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.28)] active:scale-95 sm:h-16 sm:w-16"
            >
              <IconJump className="h-5 w-5 text-[#f5d77f]" />
              <span className="text-[9px] font-extrabold">قفز</span>
            </button>
          </div>
        )}

        {hudContext === 'climbing' && (
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              type="button"
              aria-label="قفز من الجدار"
              onPointerDown={(e) => {
                e.stopPropagation();
                jumpQueuedRef.current = true;
              }}
              className="flex h-15 w-15 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.28)] active:scale-95 sm:h-16 sm:w-16"
            >
              <IconWallJump className="h-5 w-5 text-[#f5d77f]" />
              <span className="text-[9px] font-extrabold">قفز</span>
            </button>
          </div>
        )}

        {hudContext === 'sitting' && (
          <div className="pointer-events-auto flex items-end">
            <button
              type="button"
              aria-label="القيام"
              onPointerDown={(e) => {
                e.stopPropagation();
                interactQueuedRef.current = true;
              }}
              className="flex h-14 w-14 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_18px_rgba(212,175,55,0.28)] active:scale-95"
            >
              <IconInteractHand className="h-5 w-5 text-[#f5d77f]" />
              <span className="text-[9px] font-bold">قيام</span>
            </button>
          </div>
        )}

        {hudContext === 'explore' && (
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
            {/* Upper direct action row: Backflip, Slide, Roll, Prone, Crouch (no drawer!) */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                aria-label="شقلبة خلفية"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  flipQueuedRef.current = 'backflip';
                }}
                className="flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#05070d]/90 text-white active:scale-95 sm:h-12 sm:w-12"
              >
                <IconFlip className="h-3.5 w-3.5 text-[#f5d77f]" />
                <span className="text-[9px] font-bold leading-tight">شقلبة</span>
              </button>

              <button
                type="button"
                aria-label="انزلاق"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  slideQueuedRef.current = true;
                }}
                className="flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#05070d]/90 text-white active:scale-95 sm:h-12 sm:w-12"
              >
                <IconSlide className="h-3.5 w-3.5 text-white" />
                <span className="text-[9px] font-bold leading-tight">انزلاق</span>
              </button>

              <button
                type="button"
                aria-label="دحرجة"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  rollQueuedRef.current = true;
                }}
                className="flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#05070d]/90 text-white active:scale-95 sm:h-12 sm:w-12"
              >
                <IconRoll className="h-3.5 w-3.5 text-white" />
                <span className="text-[9px] font-bold leading-tight">دحرجة</span>
              </button>

              <button
                type="button"
                aria-label="انبطاح"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  proneQueuedRef.current = true;
                }}
                className={`flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border transition-colors active:scale-95 sm:h-12 sm:w-12 ${
                  isProneUi
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#d4af37]/60 bg-[#05070d]/90 text-white'
                }`}
              >
                <IconProne className="h-3.5 w-3.5" />
                <span className="text-[9px] font-bold leading-tight">انبطاح</span>
              </button>

              <button
                type="button"
                aria-label="انحناء"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  crouchToggleQueuedRef.current = true;
                }}
                className={`flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border transition-colors active:scale-95 sm:h-12 sm:w-12 ${
                  isCrouchUi
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#d4af37]/60 bg-[#05070d]/90 text-white'
                }`}
              >
                <IconCrouch className="h-3.5 w-3.5" />
                <span className="text-[9px] font-bold leading-tight">انحناء</span>
              </button>
            </div>

            {/* Bottom primary cluster: Defense (hold), Jump (x2 = Double Jump), Attack */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                aria-label="دفاع"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(e.currentTarget, e.pointerId);
                  blockPtrsRef.current.add(e.pointerId);
                  blockHeldRef.current = true;
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  blockPtrsRef.current.delete(e.pointerId);
                  blockHeldRef.current = blockPtrsRef.current.size > 0;
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                }}
                onPointerCancel={(e) => {
                  blockPtrsRef.current.delete(e.pointerId);
                  blockHeldRef.current = blockPtrsRef.current.size > 0;
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                }}
                className={`flex h-12 w-12 touch-none flex-col items-center justify-center rounded-full border transition-colors active:scale-95 ${
                  isBlockUi
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#38bdf8]/80 bg-[#05070d]/90 text-[#7dd3fc]'
                }`}
              >
                <IconShieldBlock className="h-4 w-4" />
                <span className="text-[9px] font-bold">دفاع</span>
              </button>

              <button
                type="button"
                aria-label="قفز"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  jumpQueuedRef.current = true;
                }}
                className="flex h-14 w-14 touch-none flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95"
              >
                <IconJump className="h-5 w-5 text-white" />
                <span className="text-[9.5px] font-extrabold">قفز</span>
              </button>

              <button
                type="button"
                aria-label={isAirborneUi ? 'هجوم مندفع' : 'هجوم'}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  attackQueuedRef.current = true;
                }}
                className={`flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 text-white transition-colors active:scale-95 ${
                  isAirborneUi
                    ? 'border-[#38bdf8] bg-[#082438]/95 shadow-[0_0_24px_rgba(56,189,248,0.55)]'
                    : 'border-[#f5d77f] bg-[#05070d]/92 shadow-[0_0_22px_rgba(212,175,55,0.34)]'
                }`}
              >
                {isAirborneUi ? (
                  <IconPlungeAttack className="h-6 w-6 text-[#7dd3fc]" />
                ) : weaponMode !== 'none' ? (
                  <IconSword className="h-6 w-6 text-[#f5d77f]" />
                ) : (
                  <IconFistAttack className="h-6 w-6 text-[#f5d77f]" />
                )}
                <span className="text-[9px] font-extrabold">
                  {isAirborneUi ? 'مندفع' : 'هجوم'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
