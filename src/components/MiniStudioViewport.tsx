/**
 * Live Cloned Miniature 3D Studio Viewport
 * Renders the user's real Karin character (with live loose garments & Verlet cloth physics)
 * inside a miniature clone of the CharacterStudio-main viewport (obsidian floor,
 * glowing emerald pedestal ring, 3-point lighting, soft contact shadow).
 */
import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import * as THREE from 'three';
import type { KarinCharacterConfig } from '../data/characterSystem';
import { CharacterAnimator } from '../engine/characterAnimator';
import {
  buildStylizedAnimeCharacterWithVrm,
  preloadKarinVrmAvatars,
  type LoadedCharacterAsset,
} from '../engine/characterBuilder';
import {
  createStudioRenderer,
  disposeObject3D,
  scheduleAfterDraw,
} from '../engine/rendererUtils';

interface MiniStudioViewportProps {
  character: KarinCharacterConfig;
  active?: boolean;
  interactive?: boolean;
  className?: string;
}

export function MiniStudioViewport({
  character,
  active = false,
  interactive = true,
  className = '',
}: MiniStudioViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragDistRef = useRef(0);
  const suppressClickRef = useRef(false);
  const lastXRef = useRef(0);
  const manualYawRef = useRef(0.18);
  const activeRef = useRef(active);
  const characterRef = useRef(character);
  characterRef.current = character;
  const outerRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const characterFingerprint = JSON.stringify({
    id: character.id,
    genderStyle: character.genderStyle,
    skinColor: character.skinColor,
    eyeColor: character.eyeColor,
    hairColor: character.hairColor,
    outfitPrimaryColor: character.outfitPrimaryColor,
    outfitSecondaryColor: character.outfitSecondaryColor,
    footwearColor: character.footwearColor,
    accentColor: character.accentColor,
    hairStyle: character.hairStyle,
    mouthStyle: character.mouthStyle,
    customModelId: character.customModelId,
    heightScale: character.heightScale,
    bodyBuild: character.bodyBuild,
    wardrobe: character.wardrobe,
  });

  useEffect(() => {
    activeRef.current = active;
    if (outerRingMatRef.current) {
      outerRingMatRef.current.opacity = active ? 0.85 : 0.48;
    }
  }, [active]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    preloadKarinVrmAvatars();

    let disposed = false;
    let rafId = 0;
    let timerId = 0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071015');

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 300);

    const camera = new THREE.PerspectiveCamera(33, width / height, 0.1, 40);
    camera.position.set(0, 0.96, 3.05);
    camera.lookAt(0, 0.86, 0);

    const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
    const { renderer, isSoftwareGl } = studio;
    renderer.toneMappingExposure = 0.96;

    scene.add(new THREE.HemisphereLight('#faf6f0', '#181412', 0.88));

    const key = new THREE.DirectionalLight('#fff8ee', 1.5);
    key.position.set(2.2, 3.6, 2.8);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(512, 512);
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#08eaa0', 0.54);
    rim.position.set(-2.2, 2.2, -3.6);
    scene.add(rim);

    const fill = new THREE.DirectionalLight('#ffede2', 0.52);
    fill.position.set(-2.0, 1.2, 2.2);
    scene.add(fill);

    const floorGeo = new THREE.CircleGeometry(1.15, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0b161b',
      roughness: 0.72,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const outerRingGeo = new THREE.RingGeometry(0.66, 0.695, 56);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: '#08eaa0',
      transparent: true,
      opacity: activeRef.current ? 0.85 : 0.48,
      side: THREE.DoubleSide,
    });
    outerRingMatRef.current = outerRingMat;
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.003;
    scene.add(outerRing);

    const innerRingGeo = new THREE.RingGeometry(0.46, 0.476, 48);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.002;
    scene.add(innerRing);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    let asset: LoadedCharacterAsset | null = null;
    let animator: CharacterAnimator | null = null;

    setIsLoading(true);
    void buildStylizedAnimeCharacterWithVrm(characterRef.current)
      .then((built) => {
        if (disposed) {
          built.clothSim?.dispose();
          disposeObject3D(built.root);
          return;
        }
        asset = built;
        stageGroup.add(built.root);
        if (built.clothWorldGroup) {
          scene.add(built.clothWorldGroup);
        }
        if (built.clothSim) {
          built.clothSim.windStrength = 0.35;
        }

        const anim = new CharacterAnimator(built);
        anim.setState('idle');
        for (let i = 0; i < 6; i++) {
          anim.update(0.016);
        }
        animator = anim;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!disposed) setIsLoading(false);
          });
        });
      })
      .catch(() => {
        if (!disposed) setIsLoading(false);
      });

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, 120);
      const h = Math.max(container.clientHeight, 120);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    let lastTime = performance.now();

    const stepFrame = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;

      if (!draggingRef.current) {
        manualYawRef.current += dt * (activeRef.current ? 0.28 : 0.14);
      }
      stageGroup.rotation.y = manualYawRef.current;

      animator?.update(dt);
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
      asset?.clothSim?.dispose();
      if (asset?.clothWorldGroup) {
        scene.remove(asset.clothWorldGroup);
      }
      disposeObject3D(stageGroup);
      floorGeo.dispose();
      floorMat.dispose();
      outerRingMatRef.current = null;
      outerRingGeo.dispose();
      outerRingMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      studio.dispose();
    };
  }, [characterFingerprint]);

  const finishDrag = () => {
    if (dragDistRef.current > 6) {
      suppressClickRef.current = true;
    }
    draggingRef.current = false;
  };

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#071015] ${interactive ? 'cursor-grab touch-none active:cursor-grabbing' : ''} ${className}`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #0e2426 0%, #071015 62%, #04090c 100%)',
      }}
      onClickCapture={(e) => {
        if (suppressClickRef.current) {
          e.stopPropagation();
          e.preventDefault();
          suppressClickRef.current = false;
        }
      }}
      onPointerDown={(e) => {
        if (!interactive) return;
        draggingRef.current = true;
        dragStartXRef.current = e.clientX;
        dragDistRef.current = 0;
        suppressClickRef.current = false;
        lastXRef.current = e.clientX;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic/unsupported pointer capture errors
        }
      }}
      onPointerMove={(e) => {
        if (!interactive || !draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        dragDistRef.current = Math.max(
          dragDistRef.current,
          Math.abs(e.clientX - dragStartXRef.current),
        );
        manualYawRef.current += dx * 0.014;
      }}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onPointerLeave={() => {
        if (!draggingRef.current) return;
        finishDrag();
      }}
    >
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <div className="flex items-center gap-1.5 rounded-full border border-[#08eaa0]/40 bg-[#050b0e]/95 px-3 py-1 text-[11px] font-bold text-[#08eaa0]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>تحميل...</span>
          </div>
        </div>
      )}
    </div>
  );
}
