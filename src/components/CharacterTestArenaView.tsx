import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  Compass,
  Eye,
  Footprints,
  RotateCcw,
  UserCog,
} from 'lucide-react';
import type { KarinCharacterConfig } from '../data/characterSystem';
import {
  loadCharacterModel,
  type LoadedCharacterAsset,
} from '../engine/characterBuilder';
import {
  CharacterAnimator,
  type CharacterAnimState,
} from '../engine/characterAnimator';
import { buildOpenTestArena } from '../engine/characterTestArena';
import {
  createStudioRenderer,
  disposeObject3D,
  scheduleAfterDraw,
} from '../engine/rendererUtils';

interface CharacterTestArenaViewProps {
  character: KarinCharacterConfig;
  onOpenCustomize: () => void;
  onExitArena: () => void;
}

const _camFocus = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveVec = new THREE.Vector3();

const ANIM_LABELS: Record<CharacterAnimState, string> = {
  idle: 'سكون',
  walk: 'مشي',
  run: 'جري',
  jump: 'قفز',
  land: 'هبوط',
  sit: 'جلوس',
  crouch: 'انحناء',
  wave: 'تلويح',
};

function shortestAngleDiff(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function CharacterTestArenaView({
  character,
  onOpenCustomize,
  onExitArena,
}: CharacterTestArenaViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sprintToggle, setSprintToggle] = useState(false);
  const [camPreset, setCamPreset] = useState<'near' | 'mid' | 'far'>('mid');
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [animLabel, setAnimLabel] = useState<CharacterAnimState>('idle');

  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sprintToggleRef = useRef(false);
  const jumpQueuedRef = useRef(false);
  const camDistanceRef = useRef(5.2);
  const camYawRef = useRef(0);
  const camPitchRef = useRef(0.3);
  const keysRef = useRef<Record<string, boolean>>({});
  const resetPlayerTriggerRef = useRef(false);

  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  sprintToggleRef.current = sprintToggle;

  useEffect(() => {
    camDistanceRef.current =
      camPreset === 'near' ? 3.6 : camPreset === 'far' ? 7.4 : 5.2;
  }, [camPreset]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Space') {
        jumpQueuedRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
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
      250,
    );

    const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
    const { renderer, isSoftwareGl } = studio;

    const arena = buildOpenTestArena(scene, renderer, isSoftwareGl);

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
    let currentSpeed = 0;
    let lastReportedState: CharacterAnimState = 'idle';
    const smoothedCamPos = new THREE.Vector3(0, 2.7, 5.2);
    const smoothedFocus = new THREE.Vector3(0, 1.35, 0);

    void loadCharacterModel(character)
      .then((asset) => {
        if (disposed) {
          asset.clothSim?.dispose();
          disposeObject3D(asset.root);
          return;
        }
        loadedAsset = asset;
        playerHolder.add(asset.root);
        if (asset.clothWorldGroup) {
          scene.add(asset.clothWorldGroup);
        }
        playerHolder.rotation.y = playerYaw;
        animator = new CharacterAnimator(asset);
        animator.setState('idle');
        animator.update(0.016, 0, 0);
        camera.position.copy(smoothedCamPos);
        camera.lookAt(smoothedFocus);
        arena.update(playerPos);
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
        3.0,
        9.0,
      );
    };
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });

    let frameId = 0;
    let timerId = 0;
    let lastTimeMs = performance.now();

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(Math.max((nowMs - lastTimeMs) * 0.001, 0), 0.05);
      lastTimeMs = nowMs;

      if (resetPlayerTriggerRef.current) {
        resetPlayerTriggerRef.current = false;
        playerPos.set(0, 0, 0);
        verticalVel = 0;
        isGrounded = true;
        camYawRef.current = 0;
        camPitchRef.current = 0.3;
      }

      // 1. Movement Input (Keyboard + Touch Joystick)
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

      const isSprinting =
        sprintToggleRef.current ||
        Boolean(keys['ShiftLeft'] || keys['ShiftRight']);

      const maxMoveSpeed = isSprinting ? 10.8 : 3.9;
      const targetSpeed = inputLen > 0.08 ? maxMoveSpeed * Math.min(inputLen, 1) : 0;
      currentSpeed = THREE.MathUtils.damp(currentSpeed, targetSpeed, 14, dt);

      // 2. Camera-relative horizontal movement
      const camYaw = camYawRef.current;
      _forward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
      _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));

      _moveVec.set(0, 0, 0);
      if (inputLen > 0.08) {
        _moveVec
          .addScaledVector(_forward, inputY)
          .addScaledVector(_right, inputX)
          .normalize();

        const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
        playerYaw += shortestAngleDiff(playerYaw, targetYaw) * Math.min(1, dt * 12);
        playerHolder.rotation.y = playerYaw;
      }

      playerPos.x += _moveVec.x * currentSpeed * dt;
      playerPos.z += _moveVec.z * currentSpeed * dt;

      // Collide horizontally with solid blocks taller than automatic step-up height
      arena.resolveHorizontalCollision(playerPos, 0.38);

      // Soft open boundary so player stays within the floor plane
      const r = Math.hypot(playerPos.x, playerPos.z);
      if (r > arena.arenaRadius) {
        const s = arena.arenaRadius / r;
        playerPos.x *= s;
        playerPos.z *= s;
      }

      // 3. Jump & Gravity against dynamic arena platforms/ramps/stairs
      if (isGrounded) {
        coyoteTimer = 0.12;
      } else {
        coyoteTimer = Math.max(0, coyoteTimer - dt);
      }

      if (jumpQueuedRef.current) {
        jumpQueuedRef.current = false;
        if (coyoteTimer > 0) {
          verticalVel = 8.9;
          isGrounded = false;
          coyoteTimer = 0;
          animator?.setState('jump');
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
        if (!wasGrounded && impactVel < -3.0) {
          animator?.triggerLanding();
        }
      } else if (wasGrounded && playerPos.y - groundY <= 0.22 && verticalVel <= 0) {
        // Snap smoothly while walking down stairs/ramps
        playerPos.y = groundY;
        verticalVel = 0;
        isGrounded = true;
      } else if (playerPos.y - groundY > 0.08) {
        isGrounded = false;
      }

      playerHolder.position.copy(playerPos);

      const heightAboveGround = Math.max(0, playerPos.y - groundY);
      const shadowScale = THREE.MathUtils.clamp(1 - heightAboveGround * 0.18, 0.45, 1);
      contactShadow.position.set(playerPos.x, groundY + 0.02, playerPos.z);
      contactShadow.scale.setScalar(shadowScale);

      // 4. Animation state sync
      if (animator) {
        if (!isGrounded) {
          animator.setState('jump');
        } else if (animator.getState() !== 'land') {
          if (isSprinting && currentSpeed > 4.2) {
            animator.setState('run');
          } else if (currentSpeed > 0.35) {
            animator.setState('walk');
          } else {
            animator.setState('idle');
          }
        }
        animator.update(dt, currentSpeed, verticalVel);

        const curState = animator.getState();
        if (curState !== lastReportedState) {
          lastReportedState = curState;
          setAnimLabel(curState);
        }
      }

      // 5. Smooth 3rd-Person Camera clamped above flat floor
      const pitch = camPitchRef.current;
      const dist = camDistanceRef.current;

      _camFocus.set(playerPos.x, playerPos.y + 1.38, playerPos.z);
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

      arena.update(playerPos);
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
      renderer.domElement.removeEventListener('wheel', handleWheel);
      resizeObs?.disconnect();
      loadedAsset?.clothSim?.dispose();
      if (loadedAsset?.clothWorldGroup) {
        scene.remove(loadedAsset.clothWorldGroup);
      }
      disposeObject3D(scene);
      studio.dispose();
    };
  }, [character]);

  // Camera orbit touch/mouse handlers
  const handleLookPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== null) return;
    lookPointerIdRef.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - lookLastRef.current.x;
    const dy = e.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: e.clientX, y: e.clientY };

    camYawRef.current -= dx * 0.0065;
    camPitchRef.current = THREE.MathUtils.clamp(
      camPitchRef.current + dy * 0.0052,
      -0.14,
      0.98,
    );
  };

  const handleLookPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Virtual thumbstick handlers
  const JOY_MAX_RADIUS = 38;

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOY_MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    setKnobOffset({ x: kx, y: ky });
    joystickVecRef.current = {
      x: kx / JOY_MAX_RADIUS,
      y: -ky / JOY_MAX_RADIUS,
    };
  };

  const handleJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerIdRef.current = e.pointerId;
    joyOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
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

  const cycleCamPreset = () => {
    setCamPreset((prev) =>
      prev === 'mid' ? 'far' : prev === 'far' ? 'near' : 'mid',
    );
  };

  return (
    <div className="fixed inset-0 z-50 select-none overflow-hidden bg-[#05070d] text-white">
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
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#05070d]/95">
          <div className="font-display-karins karins-title-glow text-4xl font-extrabold tracking-[0.2em]">
            KARINS
          </div>
          <p className="text-sm font-medium text-[#f5d77f]">
            جاري تجهيز مساحة تجربة الشخصية ({character.nameAr})...
          </p>
        </div>
      )}

      {/* Top HUD Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#d4af37]/40 bg-[#05070d]/90 px-3.5 py-2">
          <Compass className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
          <div className="text-right">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <span>{character.nameAr}</span>
              <span className="text-white/40">·</span>
              <span className="text-[#f5d77f]">{character.roleAr}</span>
            </div>
            <div className="text-[11px] text-white/65">
              مساحة تجربة الشخصية · الحالة:{' '}
              <span className="font-bold text-[#f5d77f]">
                {ANIM_LABELS[animLabel]}
              </span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={cycleCamPreset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/40 bg-[#05070d]/90 px-3 py-2 text-xs font-bold text-white hover:border-[#f5d77f] hover:text-[#f5d77f]"
          >
            <Eye className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
            <span>
              كاميرا:{' '}
              {camPreset === 'near'
                ? 'قريب'
                : camPreset === 'far'
                  ? 'بعيد'
                  : 'متوسط'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetPlayerTriggerRef.current = true;
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#05070d]/90 px-3 py-2 text-xs font-bold text-white/90 hover:border-[#d4af37]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
            <span className="hidden sm:inline">نقطة البداية</span>
          </button>

          <button
            type="button"
            onClick={onOpenCustomize}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/50 bg-[#05070d]/90 px-3 py-2 text-xs font-bold text-[#f5d77f] hover:bg-[#11172a]"
          >
            <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تخصيص</span>
          </button>

          <button
            type="button"
            onClick={onExitArena}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/50 bg-[#05070d]/90 px-3 py-2 text-xs font-bold text-white hover:border-[#f5d77f] hover:text-[#f5d77f]"
          >
            <ArrowRight className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
            <span>رجوع</span>
          </button>
        </div>
      </header>

      {/* Bottom Touch & Keyboard Controls */}
      <div
        dir="ltr"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 sm:p-6"
      >
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          <div
            role="application"
            aria-label="عصا التحكم في الحركة"
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className="relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-[#d4af37]/55 bg-[#070b15]/80 sm:h-32 sm:w-32"
          >
            <div className="pointer-events-none h-14 w-14 rounded-full border border-white/15" />
            <div
              className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-[#f5d77f] bg-[#d4af37]/85 shadow-[0_0_16px_rgba(212,175,55,0.45)]"
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>
          <span className="hidden text-[11px] text-white/65 sm:block">
            WASD / أسهم للحركة · اسحب الشاشة للكاميرا
          </span>
        </div>

        <div className="pointer-events-auto flex items-end gap-3">
          <button
            type="button"
            onClick={() => setSprintToggle((s) => !s)}
            aria-pressed={sprintToggle}
            aria-label={sprintToggle ? 'إيقاف الجري والعودة للمشي' : 'تفعيل الجري'}
            className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-xs font-bold transition-transform active:scale-95 ${
              sprintToggle
                ? 'border-[#f5d77f] bg-[#d4af37] text-[#05070d] shadow-[0_0_18px_rgba(212,175,55,0.45)]'
                : 'border-[#d4af37]/55 bg-[#070b15]/85 text-white'
            }`}
          >
            <Footprints className="h-4 w-4" aria-hidden="true" />
            <span className="mt-0.5 text-[10px]">
              {sprintToggle ? 'جري' : 'مشي'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              jumpQueuedRef.current = true;
            }}
            onClick={() => {
              jumpQueuedRef.current = true;
            }}
            className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#f5d77f] bg-gradient-to-b from-[#f5d77f] to-[#c99b26] text-sm font-extrabold text-[#05070d] shadow-[0_0_24px_rgba(212,175,55,0.35)] active:scale-95"
          >
            قفز
          </button>
        </div>
      </div>
    </div>
  );
}
