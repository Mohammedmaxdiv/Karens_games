import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  RotateCcw,
  Sparkles,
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
  MOVEMENT_SHOWCASE_GROUPS,
  type CharacterAnimState,
} from '../engine/characterAnimator';
import { buildOpenTestArena } from '../engine/characterTestArena';
import { MovementVfxSystem } from '../engine/movementVfx';
import {
  createStudioRenderer,
  disposeObject3D,
  scheduleAfterDraw,
} from '../engine/rendererUtils';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCarEnter,
  IconCarExit,
  IconClimb,
  IconClose,
  IconCrouch,
  IconDive,
  IconDodgeDash,
  IconDoorOpen,
  IconFistAttack,
  IconHorn,
  IconInteractHand,
  IconJump,
  IconPedal,
  IconProne,
  IconRoll,
  IconRun,
  IconShieldBlock,
  IconSit,
  IconSprint,
  IconSteeringWheel,
  IconSwim,
  IconWalk,
  IconWallJump,
  getMovementPoseIcon,
} from './HudIcons';

interface CharacterTestArenaViewProps {
  character: KarinCharacterConfig;
  onOpenCustomize: () => void;
  onExitArena: () => void;
}

type GaitMode = 'walk' | 'run' | 'sprint';
type InteractKind = 'chair' | 'stand' | 'door' | 'chest' | 'car_enter' | 'car_exit';
type HudContext = 'explore' | 'combat' | 'driving' | 'swimming' | 'climbing' | 'sitting';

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
  chest: 'فتح الصندوق',
  car_enter: 'ركوب السيارة',
  car_exit: 'خروج',
};

function shortestAngleDiff(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** Synthesizes a brief dual-tone car horn beep via Web Audio without network requests */
function playCarHornTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    gain.connect(ctx.destination);

    [392, 494].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.29);
    });
    window.setTimeout(() => {
      void ctx.close();
    }, 360);
  } catch {
    // Audio playback blocked before user gesture or unsupported
  }
}

export function CharacterTestArenaView({
  character,
  onOpenCustomize,
  onExitArena,
}: CharacterTestArenaViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [gaitMode, setGaitMode] = useState<GaitMode>('walk');
  const [camPreset, setCamPreset] = useState<'near' | 'mid' | 'far'>('mid');
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [animLabel, setAnimLabel] = useState<CharacterAnimState>('idle');
  const [hudContext, setHudContext] = useState<HudContext>('explore');
  const [interactPrompt, setInteractPrompt] = useState<InteractKind | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [previewLocked, setPreviewLocked] = useState<CharacterAnimState | null>(null);
  const [carSpeedKmh, setCarSpeedKmh] = useState(0);
  const [isCrouchUi, setIsCrouchUi] = useState(false);
  const [isProneUi, setIsProneUi] = useState(false);
  const [isBlockUi, setIsBlockUi] = useState(false);
  const [swimBoost, setSwimBoost] = useState(false);
  const [hornActive, setHornActive] = useState(false);

  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const gaitModeRef = useRef<GaitMode>('walk');
  const swimBoostRef = useRef(false);
  const camDistanceRef = useRef(5.6);
  const camYawRef = useRef(0);
  const camPitchRef = useRef(0.32);
  const keysRef = useRef<Record<string, boolean>>({});

  // Context touch control refs (Driving / Climbing / Swimming / Combat)
  const carSteerRef = useRef<number>(0);
  const carThrottleRef = useRef<number>(0);
  const climbUpHeldRef = useRef<boolean>(false);
  const releaseClimbQueuedRef = useRef<boolean>(false);
  const swimDiveQueuedRef = useRef<boolean>(false);
  const hornFlashTimerRef = useRef<number>(0);
  const combatTimerRef = useRef<number>(0);
  const manualCombatRef = useRef<boolean>(false);

  // Action queues written by keyboard / touch buttons and consumed inside tick()
  const jumpQueuedRef = useRef(false);
  const rollQueuedRef = useRef(false);
  const crouchOrSlideQueuedRef = useRef(false);
  const proneQueuedRef = useRef(false);
  const dodgeQueuedRef = useRef(false);
  const attackQueuedRef = useRef(false);
  const blockHeldRef = useRef(false);
  const interactQueuedRef = useRef(false);
  const flipQueuedRef = useRef<'front_flip' | 'backflip' | 'side_flip' | null>(null);
  const previewStateRef = useRef<CharacterAnimState | null>(null);
  const resetPlayerTriggerRef = useRef(false);

  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  gaitModeRef.current = gaitMode;
  swimBoostRef.current = swimBoost;

  useEffect(() => {
    camDistanceRef.current =
      camPreset === 'near' ? 3.8 : camPreset === 'far' ? 8.4 : 5.6;
  }, [camPreset]);

  const cancelPreview = () => {
    if (previewStateRef.current !== null) {
      previewStateRef.current = null;
      setPreviewLocked(null);
    }
  };

  const triggerHorn = () => {
    hornFlashTimerRef.current = 0.45;
    setHornActive(true);
    playCarHornTone();
    window.setTimeout(() => setHornActive(false), 320);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.repeat &&
        ['Space', 'KeyC', 'KeyE', 'KeyZ', 'KeyJ', 'KeyH', 'Digit1', 'Digit2', 'Digit3'].includes(
          e.code,
        )
      ) {
        return;
      }
      keysRef.current[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
        cancelPreview();
        jumpQueuedRef.current = true;
      } else if (e.code === 'KeyC') {
        cancelPreview();
        rollQueuedRef.current = true;
        combatTimerRef.current = 5.0;
      } else if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
        cancelPreview();
        crouchOrSlideQueuedRef.current = true;
      } else if (e.code === 'KeyZ') {
        cancelPreview();
        proneQueuedRef.current = true;
      } else if (e.code === 'AltLeft' || e.code === 'AltRight') {
        e.preventDefault();
        cancelPreview();
        dodgeQueuedRef.current = true;
        combatTimerRef.current = 5.0;
      } else if (e.code === 'KeyJ') {
        cancelPreview();
        attackQueuedRef.current = true;
        combatTimerRef.current = 5.0;
      } else if (e.code === 'KeyK') {
        cancelPreview();
        blockHeldRef.current = true;
        combatTimerRef.current = 5.0;
      } else if (e.code === 'KeyE') {
        cancelPreview();
        interactQueuedRef.current = true;
      } else if (e.code === 'KeyH') {
        triggerHorn();
      } else if (e.code === 'Digit1') {
        cancelPreview();
        flipQueuedRef.current = 'front_flip';
      } else if (e.code === 'Digit2') {
        cancelPreview();
        flipQueuedRef.current = 'backflip';
      } else if (e.code === 'Digit3') {
        cancelPreview();
        flipQueuedRef.current = 'side_flip';
      } else if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code,
        )
      ) {
        cancelPreview();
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

    const scene = new THREE.Scene();
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(
      width < height ? 56 : 50,
      width / height,
      0.1,
      260,
    );

    const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
    const { renderer, isSoftwareGl } = studio;

    const arena = buildOpenTestArena(scene, renderer, isSoftwareGl);
    const vfx = new MovementVfxSystem(scene);

    const playerHolder = new THREE.Group();
    const playerPos = new THREE.Vector3(0, 0, 0);
    playerHolder.position.copy(playerPos);
    scene.add(playerHolder);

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
    contactShadow.position.set(0, 0.02, 0);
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
    let lastPreviewApplied: CharacterAnimState | null = null;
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
    let activeClimbWallIdx = -1;
    let wasInWater = false;

    // Timed one-shot action state
    let actionState: CharacterAnimState | null = null;
    let actionTimer = 0;
    const actionDir = new THREE.Vector3(0, 0, 1);
    let actionSpeed = 0;
    let attackCombo: 0 | 1 | 2 = 0;
    let attackResetTimer = 0;
    let swimRippleTimer = 0;
    let slideDustTimer = 0;
    let radarAccum = 0;
    let timeSec = 0;

    const smoothedCamPos = new THREE.Vector3(0, 2.9, 5.6);
    const smoothedFocus = new THREE.Vector3(0, 1.38, 0);

    const drawMiniRadar = () => {
      const cvs = radarCanvasRef.current;
      if (!cvs) return;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      const w = cvs.width;
      const h = cvs.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const radarRange = 22; // world meters mapped to radar radius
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

    void loadCharacterModel(character)
      .then((asset) => {
        if (disposed) {
          asset.clothSim?.dispose();
          disposeObject3D(asset.root);
          return;
        }
        loadedAsset = asset;
        playerHolder.add(asset.root);
        if (asset.clothWorldGroup) scene.add(asset.clothWorldGroup);
        playerHolder.rotation.y = playerYaw;
        animator = new CharacterAnimator(asset);
        animator.setState('idle');
        animator.update(0.016, 0, 0);
        camera.position.copy(smoothedCamPos);
        camera.lookAt(smoothedFocus);
        arena.update(playerPos, 0.016, 0);
        drawMiniRadar();
        renderer.render(scene, camera);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!disposed) setIsLoading(false);
          });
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

    const startOneShot = (
      state: CharacterAnimState,
      duration: number,
      dirX: number,
      dirZ: number,
      speed: number,
    ) => {
      actionState = state;
      actionTimer = duration;
      actionDir.set(dirX, 0, dirZ);
      if (actionDir.lengthSq() > 0.001) actionDir.normalize();
      else actionDir.set(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      actionSpeed = speed;
      animator?.setState(state);
      animator?.resetActionTime();
    };

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(Math.max((nowMs - lastTimeMs) * 0.001, 0), 0.05);
      lastTimeMs = nowMs;
      timeSec += dt;

      if (combatTimerRef.current > 0) {
        combatTimerRef.current = Math.max(0, combatTimerRef.current - dt);
      }
      if (hornFlashTimerRef.current > 0) {
        hornFlashTimerRef.current = Math.max(0, hornFlashTimerRef.current - dt);
      }

      if (resetPlayerTriggerRef.current) {
        resetPlayerTriggerRef.current = false;
        playerPos.set(0, 0, 0);
        playerYaw = Math.PI;
        playerHolder.rotation.y = playerYaw;
        verticalVel = 0;
        isGrounded = true;
        isCrouching = false;
        isProne = false;
        isSitting = false;
        isDriving = false;
        isClimbing = false;
        isHanging = false;
        isSwimming = false;
        manualCombatRef.current = false;
        combatTimerRef.current = 0;
        actionState = null;
        actionTimer = 0;
        camYawRef.current = 0;
        camPitchRef.current = 0.32;
        arena.resetProps();
        cancelPreview();
      }

      const keys = keysRef.current;
      let inputX = joystickVecRef.current.x;
      let inputY = joystickVecRef.current.y;
      if (keys['KeyW'] || keys['ArrowUp']) inputY += 1;
      if (keys['KeyS'] || keys['ArrowDown']) inputY -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;
      const inputLen = Math.hypot(inputX, inputY);
      if (inputLen > 1) {
        inputX /= inputLen;
        inputY /= inputLen;
      }

      const camYaw = camYawRef.current;
      _forward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
      _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
      _moveVec.set(0, 0, 0);
      if (inputLen > 0.08) {
        _moveVec.addScaledVector(_forward, inputY).addScaledVector(_right, inputX).normalize();
      }

      // Check Showcase Preview Mode (lets user inspect ANY of the 24 movements on demand!)
      const preview = previewStateRef.current;
      if (preview !== null) {
        if (preview !== lastPreviewApplied) {
          lastPreviewApplied = preview;
          animator?.setState(preview);
          animator?.resetActionTime();
          if (preview === 'double_jump') vfx.spawnDoubleJump(playerPos);
          else if (preview === 'attack') {
            attackCombo = ((attackCombo + 1) % 3) as 0 | 1 | 2;
            animator?.setAttackComboStep(attackCombo);
            vfx.spawnSlash(playerPos, playerYaw, attackCombo);
          } else if (preview === 'pickup_loot') {
            vfx.spawnLootBurst(playerPos);
          } else if (preview === 'dive') {
            vfx.spawnWaterSplash(playerPos, playerPos.y);
          } else if (preview === 'slide' || preview === 'roll') {
            vfx.spawnDustPuff(playerPos);
          }
        }
        playerHolder.position.copy(playerPos);
        playerHolder.rotation.y = playerYaw;
        vfx.setShieldActive(preview === 'block');
        animator?.setMovingInStance(true);
        animator?.update(
          dt,
          preview === 'sprint' ? 12 : preview === 'run' ? 8 : preview === 'walk' ? 3.5 : 0,
          0,
        );
        if (preview === 'attack' && (timeSec % 0.72) < dt) {
          attackCombo = ((attackCombo + 1) % 3) as 0 | 1 | 2;
          animator?.setAttackComboStep(attackCombo);
          animator?.resetActionTime();
          vfx.spawnSlash(playerPos, playerYaw, attackCombo);
        }
        if (preview === 'double_jump' && (timeSec % 1.15) < dt) {
          vfx.spawnDoubleJump(playerPos);
        }
        contactShadow.position.set(playerPos.x, playerPos.y + 0.02, playerPos.z);
        vfx.update(
          dt,
          playerPos,
          playerYaw,
          preview === 'sprint' || preview === 'dodge' || preview === 'slide',
        );

        const curState = animator?.getState() ?? 'idle';
        if (curState !== lastReportedState) {
          lastReportedState = curState;
          setAnimLabel(curState);
        }

        const pitch = camPitchRef.current;
        const dist = camDistanceRef.current;
        _camFocus.set(playerPos.x, playerPos.y + 1.25, playerPos.z);
        smoothedFocus.lerp(_camFocus, 1 - Math.exp(-14 * dt));
        _desiredCamPos.set(
          smoothedFocus.x + Math.sin(camYaw) * Math.cos(pitch) * dist,
          Math.max(0.55, smoothedFocus.y + Math.sin(pitch) * dist),
          smoothedFocus.z + Math.cos(camYaw) * Math.cos(pitch) * dist,
        );
        smoothedCamPos.lerp(_desiredCamPos, 1 - Math.exp(-15 * dt));
        camera.position.copy(smoothedCamPos);
        camera.lookAt(smoothedFocus);

        arena.update(playerPos, dt, timeSec);
        renderer.render(scene, camera);
        if (isSoftwareGl) scheduleAfterDraw(renderer, tick, (id) => { timerId = id; });
        else frameId = requestAnimationFrame(tick);
        return;
      } else {
        lastPreviewApplied = null;
      }

      // Compute nearest context-sensitive interactive prop
      let nearPrompt: InteractKind | null = null;
      if (isDriving) {
        nearPrompt = 'car_exit';
      } else if (isSitting) {
        nearPrompt = 'stand';
      } else if (!isClimbing && !isHanging && !isSwimming) {
        const dCar = playerPos.distanceTo(arena.car.position);
        const dChair = playerPos.distanceTo(arena.chair.interactPos);
        const dDoor = playerPos.distanceTo(arena.door.interactPos);
        const dChest = playerPos.distanceTo(arena.chest.interactPos);
        if (dCar < 3.0) nearPrompt = 'car_enter';
        else if (dChair < 2.0) nearPrompt = 'chair';
        else if (dDoor < 2.5) nearPrompt = 'door';
        else if (dChest < 2.15) nearPrompt = 'chest';
      }
      if (nearPrompt !== lastPrompt) {
        lastPrompt = nearPrompt;
        setInteractPrompt(nearPrompt);
      }

      // Handle Interact [E] / Touch prompt
      if (interactQueuedRef.current) {
        interactQueuedRef.current = false;
        if (nearPrompt === 'car_exit') {
          isDriving = false;
          arena.car.occupied = false;
          arena.car.speed = 0;
          carSteerRef.current = 0;
          carThrottleRef.current = 0;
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
          manualCombatRef.current = false;
          combatTimerRef.current = 0;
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
          manualCombatRef.current = false;
          combatTimerRef.current = 0;
          playerPos.copy(arena.chair.seatPos);
          playerYaw = arena.chair.facingYaw;
          playerHolder.rotation.y = playerYaw;
          currentSpeed = 0;
        } else if (nearPrompt === 'door') {
          arena.door.toggle();
          const dx = arena.door.interactPos.x - playerPos.x;
          const dz = arena.door.interactPos.z - playerPos.z;
          playerYaw = Math.atan2(dx, dz);
          playerHolder.rotation.y = playerYaw;
          startOneShot('open_door', 0.75, 0, 0, 0);
        } else if (nearPrompt === 'chest') {
          const dx = arena.chest.interactPos.x - playerPos.x;
          const dz = arena.chest.interactPos.z - playerPos.z;
          playerYaw = Math.atan2(dx, dz);
          playerHolder.rotation.y = playerYaw;
          const newly = arena.chest.open();
          if (newly) {
            vfx.spawnLootBurst(arena.chest.interactPos);
          } else {
            arena.chest.reset();
          }
          startOneShot('pickup_loot', 0.9, 0, 0, 0);
        }
      }

      if (attackResetTimer > 0) {
        attackResetTimer = Math.max(0, attackResetTimer - dt);
        if (attackResetTimer === 0) attackCombo = 0;
      }

      // === DRIVING CAR MODE ===
      if (isDriving) {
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
        const carMax =
          keys['ShiftLeft'] || keys['ShiftRight'] || gaitModeRef.current === 'sprint'
            ? 18.5
            : 13.5;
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
          0.42,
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

        if (isSitting && inputLen > 0.25) {
          isSitting = false;
          playerPos.set(
            arena.chair.seatPos.x + Math.sin(arena.chair.facingYaw) * 0.72,
            0,
            arena.chair.seatPos.z + Math.cos(arena.chair.facingYaw) * 0.72,
          );
        }

        const shiftHeld = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
        const effGait: GaitMode = shiftHeld ? 'sprint' : gaitModeRef.current;

        if (flipQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          const flip = flipQueuedRef.current;
          flipQueuedRef.current = null;
          isCrouching = false;
          isProne = false;
          if (isGrounded) {
            verticalVel = 9.4;
            isGrounded = false;
          }
          startOneShot(
            flip,
            flip === 'backflip' ? 0.64 : flip === 'side_flip' ? 0.62 : 0.58,
            _moveVec.x,
            _moveVec.z,
            inputLen > 0.1 ? 5.2 : 1.4,
          );
          vfx.spawnDoubleJump(playerPos);
        }

        if (rollQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming && actionState === null) {
          rollQueuedRef.current = false;
          isProne = false;
          combatTimerRef.current = 5.0;
          startOneShot('roll', 0.52, _moveVec.x, _moveVec.z, 8.8);
          vfx.spawnDustPuff(playerPos);
        } else {
          rollQueuedRef.current = false;
        }

        if (crouchOrSlideQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          crouchOrSlideQueuedRef.current = false;
          if (currentSpeed > 5.0 && isGrounded && actionState === null) {
            startOneShot('slide', 0.58, _moveVec.x, _moveVec.z, 10.6);
            vfx.spawnDustPuff(playerPos);
          } else {
            isProne = false;
            isCrouching = !isCrouching;
          }
        } else {
          crouchOrSlideQueuedRef.current = false;
        }

        if (proneQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming && isGrounded) {
          proneQueuedRef.current = false;
          isCrouching = false;
          isProne = !isProne;
        } else {
          proneQueuedRef.current = false;
        }

        if (dodgeQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          dodgeQueuedRef.current = false;
          isProne = false;
          combatTimerRef.current = 5.0;
          startOneShot('dodge', 0.32, _moveVec.x, _moveVec.z, 14.5);
          vfx.spawnDustPuff(playerPos);
        } else {
          dodgeQueuedRef.current = false;
        }

        if (attackQueuedRef.current && !isSitting && !isClimbing && !isHanging && !isSwimming) {
          attackQueuedRef.current = false;
          isProne = false;
          isCrouching = false;
          combatTimerRef.current = 5.0;
          if (inputLen > 0.1) {
            playerYaw = Math.atan2(_moveVec.x, _moveVec.z);
            playerHolder.rotation.y = playerYaw;
          }
          animator?.setAttackComboStep(attackCombo);
          vfx.spawnSlash(playerPos, playerYaw, attackCombo);
          startOneShot('attack', 0.38, Math.sin(playerYaw), Math.cos(playerYaw), 3.4);
          attackCombo = ((attackCombo + 1) % 3) as 0 | 1 | 2;
          attackResetTimer = 1.1;
        } else {
          attackQueuedRef.current = false;
        }

        const isBlocking =
          blockHeldRef.current &&
          !isSitting &&
          !isClimbing &&
          !isHanging &&
          !isSwimming &&
          actionState === null;
        if (isBlocking) {
          combatTimerRef.current = 5.0;
        }
        vfx.setShieldActive(isBlocking);

        // Water pool check
        const wp = arena.waterPool;
        const insidePoolXZ =
          playerPos.x >= wp.minX + 0.18 &&
          playerPos.x <= wp.maxX - 0.18 &&
          playerPos.z >= wp.minZ + 0.18 &&
          playerPos.z <= wp.maxZ - 0.18;

        if (insidePoolXZ && playerPos.y <= wp.surfaceY + 0.05 && !isSitting) {
          if (!wasInWater) {
            vfx.spawnWaterSplash(playerPos, wp.surfaceY);
            actionState = null;
            actionTimer = 0;
          }
          isSwimming = true;
          wasInWater = true;
          isGrounded = false;
          jumpsRemaining = 2;
          isCrouching = false;
          isProne = false;
        } else if (!insidePoolXZ) {
          isSwimming = false;
          wasInWater = false;
        }

        // Climbable wall attachment check
        if (!isClimbing && !isHanging && !isSwimming && !isSitting && activeClimbWallIdx === -1) {
          for (let i = 0; i < arena.climbWalls.length; i++) {
            const w = arena.climbWalls[i];
            const nearFace = Math.abs(playerPos.x - (w.faceX + 0.38)) < 0.32;
            const inZ = playerPos.z >= w.minZ && playerPos.z <= w.maxZ;
            const pushingIn = _moveVec.x < -0.35;
            if (nearFace && inZ && playerPos.y < w.topY - 0.6 && pushingIn) {
              isClimbing = true;
              activeClimbWallIdx = i;
              isGrounded = false;
              verticalVel = 0;
              isCrouching = false;
              isProne = false;
              actionState = null;
              playerPos.x = w.faceX + 0.38;
              playerYaw = -Math.PI / 2;
              playerHolder.rotation.y = playerYaw;
              break;
            }
          }
        } else if (!isClimbing && !isHanging) {
          activeClimbWallIdx = -1;
        }

        // === CLIMB / HANG LOGIC ===
        if (isClimbing || isHanging) {
          const w = arena.climbWalls[Math.max(0, activeClimbWallIdx)];
          playerPos.x = w.faceX + 0.38;
          playerYaw = -Math.PI / 2;
          playerHolder.rotation.y = playerYaw;
          const upInput =
            (keys['KeyW'] || keys['ArrowUp'] || climbUpHeldRef.current ? 1 : 0) -
            (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
            joystickVecRef.current.y;
          const sideInput =
            (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
            (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
            joystickVecRef.current.x;

          if (releaseClimbQueuedRef.current) {
            releaseClimbQueuedRef.current = false;
            isClimbing = false;
            isHanging = false;
            activeClimbWallIdx = -1;
            isGrounded = false;
            verticalVel = -1.5;
          } else if (isHanging) {
            playerPos.y = w.topY - 1.45;
            if (upInput > 0.35 || climbUpHeldRef.current) {
              isHanging = false;
              isClimbing = false;
              activeClimbWallIdx = -1;
              playerPos.x = w.ledgeX;
              playerPos.y = w.topY;
              isGrounded = true;
              verticalVel = 0;
            } else if (upInput < -0.35) {
              isHanging = false;
              isClimbing = true;
            }
          } else {
            playerPos.y += upInput * 2.8 * dt;
            playerPos.z = THREE.MathUtils.clamp(playerPos.z - sideInput * 2.0 * dt, w.minZ, w.maxZ);
            if (playerPos.y >= w.topY - 1.45) {
              playerPos.y = w.topY - 1.45;
              isClimbing = false;
              isHanging = true;
            } else if (playerPos.y <= 0 && upInput < -0.1) {
              playerPos.y = 0;
              isClimbing = false;
              activeClimbWallIdx = -1;
              isGrounded = true;
            }
          }

          if (jumpQueuedRef.current) {
            jumpQueuedRef.current = false;
            isClimbing = false;
            isHanging = false;
            activeClimbWallIdx = -1;
            playerYaw = Math.PI / 2;
            playerHolder.rotation.y = playerYaw;
            verticalVel = 9.0;
            isGrounded = false;
            jumpsRemaining = 1;
            startOneShot('wall_jump', 0.34, 1, 0, 7.2);
            vfx.spawnDustPuff(playerPos);
          }

          playerHolder.position.copy(playerPos);
          playerHolder.rotation.y = playerYaw;
          animator?.setMovingInStance(Math.abs(upInput) > 0.12 || Math.abs(sideInput) > 0.12);
          animator?.setState(isHanging ? 'hang_edge' : 'climb_wall');
          animator?.update(dt, 0, 0);
        } else if (isSwimming) {
          // === SWIMMING LOGIC ===
          const swimSpeed =
            effGait === 'sprint' || swimBoostRef.current ? 5.6 : 3.4;
          if (inputLen > 0.08) {
            const tgtYaw = Math.atan2(_moveVec.x, _moveVec.z);
            playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 8);
            playerHolder.rotation.y = playerYaw;
          }
          playerPos.x += _moveVec.x * swimSpeed * dt;
          playerPos.z += _moveVec.z * swimSpeed * dt;

          if (swimDiveQueuedRef.current) {
            swimDiveQueuedRef.current = false;
            playerPos.y = Math.max(wp.floorY + 0.25, wp.surfaceY - 0.95);
            vfx.spawnWaterSplash(playerPos, wp.surfaceY);
            startOneShot('dive', 0.65, Math.sin(playerYaw), Math.cos(playerYaw), 4.6);
          } else {
            playerPos.y = THREE.MathUtils.damp(playerPos.y, wp.surfaceY - 0.56, 8, dt);
          }

          swimRippleTimer -= dt;
          if (swimRippleTimer <= 0 && (inputLen > 0.1 || swimBoostRef.current)) {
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
            verticalVel = 8.4;
            playerPos.y = wp.surfaceY + 0.1;
            vfx.spawnWaterSplash(playerPos, wp.surfaceY);
            animator?.setState('jump');
          } else {
            animator?.setMovingInStance(inputLen > 0.08 || swimBoostRef.current);
            animator?.setState(actionState === 'dive' ? 'dive' : 'swim');
            if (actionState === 'dive') {
              actionTimer -= dt;
              if (actionTimer <= 0) actionState = null;
            }
          }
          playerHolder.position.copy(playerPos);
          playerHolder.rotation.y = playerYaw;
          animator?.update(dt, inputLen * swimSpeed, 0);
        } else if (!isSitting) {
          // === NORMAL / ACTION / AIR MOVEMENT ===
          if (actionState !== null) {
            actionTimer -= dt;
            if (actionState === 'slide') {
              actionSpeed = THREE.MathUtils.damp(actionSpeed, 1.5, 2.2, dt);
              slideDustTimer -= dt;
              if (slideDustTimer <= 0) {
                slideDustTimer = 0.14;
                vfx.spawnDustPuff(playerPos);
              }
            }
            playerPos.x += actionDir.x * actionSpeed * dt;
            playerPos.z += actionDir.z * actionSpeed * dt;
            if (actionDir.lengthSq() > 0.01 && actionState !== 'open_door' && actionState !== 'pickup_loot') {
              const tgtYaw = Math.atan2(actionDir.x, actionDir.z);
              playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 16);
              playerHolder.rotation.y = playerYaw;
            }
            if (actionTimer <= 0) {
              actionState = null;
              actionTimer = 0;
            }
          } else {
            const maxMoveSpeed = isProne
              ? 1.55
              : isCrouching
                ? 2.25
                : isBlocking
                  ? 2.0
                  : effGait === 'sprint'
                    ? 12.2
                    : effGait === 'run'
                      ? 7.8
                      : 3.9;
            const tgtSpeed = inputLen > 0.08 ? maxMoveSpeed * Math.min(inputLen, 1) : 0;
            currentSpeed = THREE.MathUtils.damp(currentSpeed, tgtSpeed, 14, dt);

            if (inputLen > 0.08) {
              const tgtYaw = Math.atan2(_moveVec.x, _moveVec.z);
              playerYaw += shortestAngleDiff(playerYaw, tgtYaw) * Math.min(1, dt * 12);
              playerHolder.rotation.y = playerYaw;
            }

            playerPos.x += _moveVec.x * currentSpeed * dt;
            playerPos.z += _moveVec.z * currentSpeed * dt;
          }

          arena.resolveHorizontalCollision(playerPos, 0.38);

          const r = Math.hypot(playerPos.x, playerPos.z);
          if (r > arena.arenaRadius) {
            const s = arena.arenaRadius / r;
            playerPos.x *= s;
            playerPos.z *= s;
          }

          if (isGrounded) {
            coyoteTimer = 0.12;
            jumpsRemaining = 2;
          } else {
            coyoteTimer = Math.max(0, coyoteTimer - dt);
          }

          if (jumpQueuedRef.current) {
            jumpQueuedRef.current = false;
            const db = arena.divingBoard;
            const onDivingBoard =
              playerPos.x >= db.minX &&
              playerPos.x <= db.maxX &&
              playerPos.z >= db.minZ &&
              playerPos.z <= db.maxZ &&
              Math.abs(playerPos.y - db.topY) < 0.25;

            if (coyoteTimer > 0 && onDivingBoard) {
              verticalVel = 5.4;
              isGrounded = false;
              coyoteTimer = 0;
              jumpsRemaining = 0;
              startOneShot('dive', 0.85, -1, 0, 5.2);
            } else if (coyoteTimer > 0) {
              verticalVel = 8.9;
              isGrounded = false;
              coyoteTimer = 0;
              jumpsRemaining = 1;
              isCrouching = false;
              isProne = false;
              animator?.setState('jump');
            } else if (jumpsRemaining > 0) {
              verticalVel = 9.2;
              jumpsRemaining -= 1;
              vfx.spawnDoubleJump(playerPos);
              startOneShot('double_jump', 0.45, _moveVec.x, _moveVec.z, Math.max(currentSpeed, 3.2));
            }
          }

          const wasGrounded = isGrounded;
          const groundY = arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y);
          verticalVel -= 23.5 * dt;
          playerPos.y += verticalVel * dt;

          if (playerPos.y <= groundY) {
            const impactVel = verticalVel;
            playerPos.y = groundY;
            verticalVel = 0;
            isGrounded = true;
            if (!wasGrounded && impactVel < -3.0 && actionState === null) {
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
            if (actionState !== null) {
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
              if (effGait === 'sprint' && currentSpeed > 8.6) {
                animator.setState('sprint');
              } else if (currentSpeed > 4.8) {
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
        const groundBelow = arena.getGroundHeight(playerPos.x, playerPos.z, playerPos.y);
        const hAbove = Math.max(0, playerPos.y - groundBelow);
        contactShadow.position.set(playerPos.x, groundBelow + 0.02, playerPos.z);
        contactShadow.scale.setScalar(THREE.MathUtils.clamp(1 - hAbove * 0.16, 0.42, 1));

        const showStreaks =
          actionState === 'dodge' ||
          actionState === 'slide' ||
          (effGait === 'sprint' && currentSpeed > 8.8 && !isClimbing && !isSwimming);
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
              : combatTimerRef.current > 0 || manualCombatRef.current || curState === 'block'
                ? 'combat'
                : 'explore';

      if (nextContext !== lastReportedContext) {
        lastReportedContext = nextContext;
        setHudContext(nextContext);
      }

      if (isDriving) {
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

      // Smooth 3rd-person camera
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
      smoothedCamPos.lerp(_desiredCamPos, 1 - Math.exp(-15 * dt));
      camera.position.copy(smoothedCamPos);
      camera.lookAt(smoothedFocus);

      arena.update(_tmpVec.copy(playerPos), dt, timeSec);
      if (hornFlashTimerRef.current > 0) {
        arena.car.headlightGlow.color.set('#f5d77f');
      }

      radarAccum += dt;
      if (radarAccum >= 0.08) {
        radarAccum = 0;
        drawMiniRadar();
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

    if (isSoftwareGl) tick();
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      resizeObs?.disconnect();
      vfx.dispose();
      loadedAsset?.clothSim?.dispose();
      if (loadedAsset?.clothWorldGroup) scene.remove(loadedAsset.clothWorldGroup);
      disposeObject3D(scene);
      studio.dispose();
    };
  }, [character]);

  // Camera orbit handlers (plus LMB attack tap detection if user clicks quickly without dragging)
  const downPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const handleLookPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== null) return;
    lookPointerIdRef.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    downPosRef.current = { x: e.clientX, y: e.clientY };
    if (e.button === 2) {
      cancelPreview();
      blockHeldRef.current = true;
      combatTimerRef.current = 5.0;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handleLookPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - lookLastRef.current.x;
    const dy = e.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    camYawRef.current -= dx * 0.0065;
    camPitchRef.current = THREE.MathUtils.clamp(camPitchRef.current + dy * 0.0052, -0.14, 0.98);
  };
  const handleLookPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
    if (e.button === 2) {
      blockHeldRef.current = false;
    } else if (e.button === 0 && e.pointerType === 'mouse') {
      const dx = e.clientX - downPosRef.current.x;
      const dy = e.clientY - downPosRef.current.y;
      if (dx * dx + dy * dy < 36) {
        cancelPreview();
        attackQueuedRef.current = true;
        combatTimerRef.current = 5.0;
      }
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Virtual thumbstick handlers
  const JOY_MAX_RADIUS = 34;
  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOY_MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnobOffset({ x: kx, y: ky });
    if (dist > 6) cancelPreview();
    joystickVecRef.current = { x: kx / JOY_MAX_RADIUS, y: -ky / JOY_MAX_RADIUS };
  };
  const handleJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerIdRef.current = e.pointerId;
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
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
    joyPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    joystickVecRef.current = { x: 0, y: 0 };
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const cycleGait = () => {
    setGaitMode((prev) => (prev === 'walk' ? 'run' : prev === 'run' ? 'sprint' : 'walk'));
  };

  const cycleCamPreset = () => {
    setCamPreset((prev) => (prev === 'mid' ? 'far' : prev === 'far' ? 'near' : 'mid'));
  };

  const triggerPreview = (id: CharacterAnimState) => {
    if (previewLocked === id) {
      cancelPreview();
    } else {
      previewStateRef.current = id;
      setPreviewLocked(id);
    }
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
        onPointerCancel={handleLookPointerEnd}
      >
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {/* Loading Curtain */}
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#05070d]">
          <div className="font-display-karins karins-title-glow text-4xl font-extrabold tracking-[0.2em]">
            KARINS
          </div>
          <p className="text-sm font-medium text-[#f5d77f]">
            جاري تجهيز الساحة ({character.nameAr})...
          </p>
        </div>
      )}

      {/* Top Smart HUD Bar + Functional Mini Arena Radar (Safe Area Aware) */}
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
              aria-label="خريطة الساحة المصغرة"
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
            {previewLocked ? (
              <button
                type="button"
                onClick={cancelPreview}
                className="mt-0.5 rounded bg-[#38bdf8]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#7dd3fc] hover:bg-[#38bdf8]/35"
              >
                إنهاء العرض
              </button>
            ) : (
              <div className="text-[9px] text-white/60 sm:text-[10px]">
                {hudContext === 'driving'
                  ? 'وضع القيادة'
                  : hudContext === 'swimming'
                    ? 'في الماء'
                    : hudContext === 'climbing'
                      ? 'وضع التسلق'
                      : hudContext === 'combat'
                        ? 'وضع القتال'
                        : hudContext === 'sitting'
                          ? 'جلوس'
                          : 'التجول الحر'}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Compact Utility Circles/Pills */}
        <div dir="rtl" className="pointer-events-auto flex items-center gap-1.5">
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

      {/* Contextual Floating Prompt (appears ONLY near valid interactable; never during driving!) */}
      {interactPrompt && hudContext !== 'driving' && !previewLocked && (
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
        <div className="pointer-events-none absolute top-16 right-4 z-20 flex items-center gap-2 rounded-full border border-[#d4af37]/65 bg-[#05070d]/90 px-3 py-1.5 shadow-[0_0_16px_rgba(212,175,55,0.22)] transition-all duration-200 sm:top-20 sm:right-6">
          <IconSteeringWheel className="h-4 w-4 text-[#d4af37]" />
          <span className="font-mono text-sm font-extrabold tabular-nums text-white">
            {carSpeedKmh}
          </span>
          <span className="text-[10px] font-bold text-[#f5d77f]">KM/H</span>
        </div>
      )}

      {/* Scrollable Movements Drawer ("قائمة الحركات" with Pose Icons + X close button) */}
      <div className="safe-hud-padding pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center">
        {drawerOpen && (
          <div className="pointer-events-auto mb-2 w-full max-w-[430px] overflow-y-auto rounded-2xl border border-[#d4af37]/75 bg-[#05070d]/96 p-2 text-right shadow-2xl max-h-[42vh] md:max-w-[540px] md:p-2.5 lg:max-w-2xl">
            <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#f5d77f]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>قائمة الحركات (24)</span>
              </div>
              <div className="flex items-center gap-2">
                {previewLocked && (
                  <button
                    type="button"
                    onClick={cancelPreview}
                    className="rounded-full border border-[#38bdf8]/60 bg-[#0284c7]/25 px-2.5 py-0.5 text-[10px] font-bold text-white"
                  >
                    إيقاف المعاينة
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="إغلاق قائمة الحركات"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#f5d77f]/70 bg-[#11172a] text-[#f5d77f] hover:bg-[#d4af37] hover:text-[#05070d]"
                >
                  <IconClose className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {MOVEMENT_SHOWCASE_GROUPS.map((grp) => (
                <div key={grp.id} className="rounded-xl border border-white/10 bg-[#0b1120] p-1.5">
                  <div className="mb-1 text-[10px] font-bold text-[#d4af37]">{grp.labelAr}</div>
                  <div className="grid grid-cols-3 gap-1">
                    {grp.items.map((item) => {
                      const active = previewLocked === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => triggerPreview(item.id)}
                          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-center transition-colors ${
                            active
                              ? 'border-[#38bdf8] bg-[#0284c7]/35 text-white'
                              : 'border-white/10 bg-[#05070d] text-white/90 hover:border-[#d4af37]/70'
                          }`}
                        >
                          <span className={active ? 'text-[#38bdf8]' : 'text-white'}>
                            {getMovementPoseIcon(item.id, 'h-4 w-4')}
                          </span>
                          <span className="line-clamp-1 text-[9px] font-semibold">
                            {item.labelAr}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/65 bg-[#05070d]/92 px-3 py-1 text-[11px] font-bold text-[#f5d77f] transition-colors hover:border-[#38bdf8] hover:text-white"
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>قائمة الحركات</span>
          {drawerOpen ? (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Bottom Smart Context-Aware Controls (Safe Area, zero overlap, smooth transitions) */}
      <div
        dir="ltr"
        className="safe-hud-padding pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between"
      >
        {/* BOTTOM-LEFT: Steering Left/Right in Driving Mode, OR Virtual Thumbstick */}
        {hudContext === 'driving' ? (
          <div className="pointer-events-auto flex items-center gap-3 transition-all duration-200">
            <button
              type="button"
              aria-label="اتجاه يسار"
              onPointerDown={(e) => {
                e.stopPropagation();
                carSteerRef.current = 1;
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                carSteerRef.current = 0;
              }}
              onPointerLeave={() => {
                carSteerRef.current = 0;
              }}
              onPointerCancel={() => {
                carSteerRef.current = 0;
              }}
              className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d4af37]/80 bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95 active:border-[#38bdf8]"
            >
              <IconArrowLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="اتجاه يمين"
              onPointerDown={(e) => {
                e.stopPropagation();
                carSteerRef.current = -1;
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                carSteerRef.current = 0;
              }}
              onPointerLeave={() => {
                carSteerRef.current = 0;
              }}
              onPointerCancel={() => {
                carSteerRef.current = 0;
              }}
              className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d4af37]/80 bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95 active:border-[#38bdf8]"
            >
              <IconArrowRight className="h-6 w-6" />
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-col items-center gap-1 transition-all duration-200">
            <div
              role="application"
              aria-label="عصا الحركة"
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyEnd}
              onPointerCancel={handleJoyEnd}
              className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-[#d4af37]/75 bg-[#05070d]/72 shadow-[0_0_20px_rgba(5,7,13,0.65)] sm:h-28 sm:w-28"
            >
              <div className="pointer-events-none h-14 w-14 rounded-full border border-white/25" />
              <div
                className="pointer-events-none absolute h-10 w-10 rounded-full border-2 border-white/85 bg-gradient-to-b from-[#f5d77f] to-[#b58a24] shadow-[0_0_14px_rgba(212,175,55,0.45)] sm:h-11 sm:w-11"
                style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
              />
            </div>
          </div>
        )}

        {/* BOTTOM-RIGHT: Mutually Exclusive Context Action Cluster */}
        {hudContext === 'driving' && (
          <div className="pointer-events-auto flex flex-col items-end gap-2 transition-all duration-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="بوري السيارة"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  triggerHorn();
                }}
                className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-all active:scale-95 ${
                  hornActive
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#38bdf8]/70 bg-[#05070d]/90 text-[#7dd3fc]'
                }`}
              >
                <IconHorn className="h-4 w-4" />
                <span className="text-[8px] font-bold">بوري</span>
              </button>

              <button
                type="button"
                aria-label="النزول من السيارة"
                onClick={() => {
                  interactQueuedRef.current = true;
                }}
                className="flex h-11 w-11 flex-col items-center justify-center rounded-full border border-[#f5d77f]/80 bg-[#05070d]/90 text-white transition-colors hover:border-white active:scale-95"
              >
                <IconCarExit className="h-4 w-4 text-[#f5d77f]" />
                <span className="text-[8px] font-bold">خروج</span>
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label="فرامل أو رجوع"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  carThrottleRef.current = -1;
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  carThrottleRef.current = 0;
                }}
                onPointerLeave={() => {
                  carThrottleRef.current = 0;
                }}
                onPointerCancel={() => {
                  carThrottleRef.current = 0;
                }}
                className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#d4af37]/75 bg-[#05070d]/90 text-white active:scale-95"
              >
                <IconPedal className="h-4 w-4 text-white/90" />
                <span className="text-[8px] font-bold">فرامل</span>
              </button>

              <button
                type="button"
                aria-label="انطلاق السيارة"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  carThrottleRef.current = 1;
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  carThrottleRef.current = 0;
                }}
                onPointerLeave={() => {
                  carThrottleRef.current = 0;
                }}
                onPointerCancel={() => {
                  carThrottleRef.current = 0;
                }}
                className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.3)] active:scale-95 active:bg-[#d4af37] active:text-[#05070d] sm:h-16 sm:w-16"
              >
                <IconPedal className="h-5 w-5 text-[#f5d77f]" />
                <span className="text-[9px] font-extrabold">قيادة</span>
              </button>
            </div>
          </div>
        )}

        {hudContext === 'swimming' && (
          <div className="pointer-events-auto flex flex-col items-end gap-2 transition-all duration-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="غوص"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  swimDiveQueuedRef.current = true;
                }}
                className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#38bdf8]/80 bg-[#05070d]/90 text-[#7dd3fc] active:scale-95"
              >
                <IconDive className="h-4 w-4" />
                <span className="text-[8px] font-bold">غوص</span>
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label="سباحة سريعة"
                onClick={() => setSwimBoost((v) => !v)}
                className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 transition-colors active:scale-95 ${
                  swimBoost
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#38bdf8]/75 bg-[#05070d]/90 text-[#7dd3fc]'
                }`}
              >
                <IconSwim className="h-5 w-5" />
                <span className="text-[8px] font-bold">
                  {swimBoost ? 'سريع' : 'سباحة'}
                </span>
              </button>

              <button
                type="button"
                aria-label="قفز من المسبح"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  jumpQueuedRef.current = true;
                }}
                className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.28)] active:scale-95 sm:h-16 sm:w-16"
              >
                <IconJump className="h-5 w-5 text-[#f5d77f]" />
                <span className="text-[9px] font-extrabold">قفز</span>
              </button>
            </div>
          </div>
        )}

        {hudContext === 'climbing' && (
          <div className="pointer-events-auto flex flex-col items-end gap-2 transition-all duration-200">
            <button
              type="button"
              aria-label="إفلات الجدار"
              onClick={() => {
                releaseClimbQueuedRef.current = true;
              }}
              className="flex h-11 w-11 flex-col items-center justify-center rounded-full border border-white/35 bg-[#05070d]/90 text-white active:scale-95"
            >
              <IconClose className="h-4 w-4 text-white/80" />
              <span className="text-[8px] font-bold">إفلات</span>
            </button>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label="تسلق للأعلى"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  climbUpHeldRef.current = true;
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  climbUpHeldRef.current = false;
                }}
                onPointerLeave={() => {
                  climbUpHeldRef.current = false;
                }}
                onPointerCancel={() => {
                  climbUpHeldRef.current = false;
                }}
                className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-[#38bdf8]/80 bg-[#05070d]/90 text-[#7dd3fc] active:scale-95 active:bg-[#0284c7] active:text-white"
              >
                <IconClimb className="h-5 w-5" />
                <span className="text-[8px] font-bold">تسلق</span>
              </button>

              <button
                type="button"
                aria-label="قفز من الجدار"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  jumpQueuedRef.current = true;
                }}
                className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.28)] active:scale-95 sm:h-16 sm:w-16"
              >
                <IconWallJump className="h-5 w-5 text-[#f5d77f]" />
                <span className="text-[9px] font-extrabold">قفز</span>
              </button>
            </div>
          </div>
        )}

        {hudContext === 'sitting' && (
          <div className="pointer-events-auto flex items-end transition-all duration-200">
            <button
              type="button"
              aria-label="القيام"
              onClick={() => {
                interactQueuedRef.current = true;
              }}
              className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_18px_rgba(212,175,55,0.28)] active:scale-95"
            >
              <IconInteractHand className="h-5 w-5 text-[#f5d77f]" />
              <span className="text-[9px] font-bold">قيام</span>
            </button>
          </div>
        )}

        {hudContext === 'combat' && (
          <div className="pointer-events-auto flex flex-col items-end gap-2 transition-all duration-200">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="العودة للتجول"
                onClick={() => {
                  manualCombatRef.current = false;
                  combatTimerRef.current = 0;
                  blockHeldRef.current = false;
                  setHudContext('explore');
                }}
                className="h-8 rounded-full border border-white/25 bg-[#05070d]/90 px-2.5 text-[10px] font-bold text-white/80 hover:border-[#d4af37]"
              >
                تبديل
              </button>

              <button
                type="button"
                aria-label="دحرجة"
                onClick={() => {
                  cancelPreview();
                  combatTimerRef.current = 5.0;
                  rollQueuedRef.current = true;
                }}
                className="flex h-11 w-11 flex-col items-center justify-center rounded-full border border-white/35 bg-[#05070d]/90 text-white hover:border-[#d4af37] active:scale-95"
              >
                <IconRoll className="h-4 w-4 text-white" />
                <span className="text-[8px] font-bold">دحرجة</span>
              </button>

              <button
                type="button"
                aria-label="مراوغة"
                onClick={() => {
                  cancelPreview();
                  combatTimerRef.current = 5.0;
                  dodgeQueuedRef.current = true;
                }}
                className="flex h-11 w-11 flex-col items-center justify-center rounded-full border border-[#f5d77f]/65 bg-[#05070d]/90 text-white hover:border-[#f5d77f] active:scale-95"
              >
                <IconDodgeDash className="h-4 w-4 text-[#f5d77f]" />
                <span className="text-[8px] font-bold">مراوغة</span>
              </button>

              <button
                type="button"
                aria-label="دفاع"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  cancelPreview();
                  combatTimerRef.current = 5.0;
                  blockHeldRef.current = true;
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  blockHeldRef.current = false;
                }}
                onPointerLeave={() => {
                  blockHeldRef.current = false;
                }}
                onPointerCancel={() => {
                  blockHeldRef.current = false;
                }}
                className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-colors active:scale-95 ${
                  isBlockUi
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#38bdf8]/80 bg-[#05070d]/90 text-[#7dd3fc]'
                }`}
              >
                <IconShieldBlock className="h-4 w-4" />
                <span className="text-[8px] font-bold">دفاع</span>
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-label="قفز"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  cancelPreview();
                  jumpQueuedRef.current = true;
                }}
                className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#d4af37]/75 bg-[#05070d]/90 text-white active:scale-95"
              >
                <IconJump className="h-5 w-5" />
                <span className="text-[8px] font-bold">قفز</span>
              </button>

              <button
                type="button"
                aria-label="هجوم"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  cancelPreview();
                  combatTimerRef.current = 5.0;
                  attackQueuedRef.current = true;
                }}
                className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_22px_rgba(212,175,55,0.34)] active:scale-95 sm:h-17 sm:w-17"
              >
                <IconFistAttack className="h-6 w-6 text-[#f5d77f]" />
                <span className="text-[9px] font-extrabold">هجوم</span>
              </button>
            </div>
          </div>
        )}

        {hudContext === 'explore' && (
          <div className="pointer-events-auto flex flex-col items-end gap-2 transition-all duration-200">
            {/* Upper row: Crouch/Slide & Prone */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="انبطاح"
                onClick={() => {
                  cancelPreview();
                  proneQueuedRef.current = true;
                }}
                className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-colors active:scale-95 ${
                  isProneUi
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#d4af37]/55 bg-[#05070d]/90 text-white hover:border-[#f5d77f]'
                }`}
              >
                <IconProne className="h-4 w-4" />
                <span className="text-[8px] font-bold">انبطاح</span>
              </button>

              <button
                type="button"
                aria-label="انحناء أو انزلاق"
                onClick={() => {
                  cancelPreview();
                  crouchOrSlideQueuedRef.current = true;
                }}
                className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border transition-colors active:scale-95 ${
                  isCrouchUi
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#d4af37]/55 bg-[#05070d]/90 text-white hover:border-[#f5d77f]'
                }`}
              >
                <IconCrouch className="h-4 w-4" />
                <span className="text-[8px] font-bold">انحناء</span>
              </button>
            </div>

            {/* Bottom row: Run gait toggle, Jump, and Primary Fist Attack (also enters Combat HUD) */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={cycleGait}
                aria-label="سرعة الحركة"
                className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border transition-colors active:scale-95 ${
                  gaitMode === 'sprint'
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : gaitMode === 'run'
                      ? 'border-[#f5d77f] bg-[#d4af37] text-[#05070d]'
                      : 'border-[#d4af37]/65 bg-[#05070d]/90 text-white'
                }`}
              >
                {gaitMode === 'sprint' ? (
                  <IconSprint className="h-4 w-4" />
                ) : gaitMode === 'run' ? (
                  <IconRun className="h-4 w-4" />
                ) : (
                  <IconWalk className="h-4 w-4" />
                )}
                <span className="text-[8px] font-bold">
                  {gaitMode === 'sprint' ? 'عدو' : gaitMode === 'run' ? 'جري' : 'مشي'}
                </span>
              </button>

              <button
                type="button"
                aria-label="قفز"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  cancelPreview();
                  jumpQueuedRef.current = true;
                }}
                className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/90 text-white shadow-[0_0_16px_rgba(212,175,55,0.22)] active:scale-95"
              >
                <IconJump className="h-5 w-5 text-white" />
                <span className="text-[9px] font-extrabold">قفز</span>
              </button>

              <button
                type="button"
                aria-label="هجوم ودخول القتال"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  cancelPreview();
                  manualCombatRef.current = true;
                  combatTimerRef.current = 5.0;
                  attackQueuedRef.current = true;
                }}
                className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-[#f5d77f] bg-[#05070d]/92 text-white shadow-[0_0_20px_rgba(212,175,55,0.3)] active:scale-95 sm:h-16 sm:w-16"
              >
                <IconFistAttack className="h-6 w-6 text-[#f5d77f]" />
                <span className="text-[9px] font-extrabold">هجوم</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
