/**
 * Live Cloned Miniature 3D Studio Viewport
 * Renders the user's real Karin character (with live loose garments & Verlet cloth physics)
 * inside a miniature clone of the CharacterStudio-main viewport (obsidian floor,
 * glowing emerald pedestal ring, 3-point lighting, soft contact shadow).
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { KarinCharacterConfig } from '../data/characterSystem';
import { CharacterAnimator } from '../engine/characterAnimator';
import {
  buildStylizedAnimeCharacter,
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
  const lastXRef = useRef(0);
  const manualYawRef = useRef(0.18);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let timerId = 0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071015');

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 300);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 40);
    camera.position.set(0, 1.0, 3.8);
    camera.lookAt(0, 0.88, 0);

    const studio = createStudioRenderer(container, scene, { maxPixelRatio: 2 });
    const { renderer, isSoftwareGl } = studio;
    renderer.toneMappingExposure = 0.96;

    // Cloned CharacterStudio 3-point lighting
    scene.add(new THREE.HemisphereLight('#c4f5e4', '#0d1b22', 0.78));

    const key = new THREE.DirectionalLight('#fff8ed', 1.55);
    key.position.set(2.2, 3.6, 2.8);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(512, 512);
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#08eaa0', 0.88);
    rim.position.set(-2.4, 2.0, -2.6);
    scene.add(rim);

    const fill = new THREE.DirectionalLight('#9ec5fe', 0.45);
    fill.position.set(-2.0, 1.2, 2.0);
    scene.add(fill);

    // Cloned Studio Pedestal + glowing emerald rings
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
      opacity: active ? 0.85 : 0.48,
      side: THREE.DoubleSide,
    });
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

    // Build character + live world-space cloth group inside cloned Studio
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const asset: LoadedCharacterAsset = buildStylizedAnimeCharacter(character);
    stageGroup.add(asset.root);
    if (asset.clothWorldGroup) {
      scene.add(asset.clothWorldGroup);
    }
    if (asset.clothSim) {
      asset.clothSim.windStrength = 0.35;
    }

    const animator = new CharacterAnimator(asset);
    animator.setState('idle');

    // Warm-up cloth frames cleanly so garments drape immediately on first paint
    for (let i = 0; i < 6; i++) {
      animator.update(0.016);
    }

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
        manualYawRef.current += dt * (active ? 0.28 : 0.14);
      }
      stageGroup.rotation.y = manualYawRef.current;

      animator.update(dt);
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
      asset.clothSim?.dispose();
      if (asset.clothWorldGroup) {
        scene.remove(asset.clothWorldGroup);
      }
      disposeObject3D(stageGroup);
      floorGeo.dispose();
      floorMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      studio.dispose();
    };
  }, [character, active]);

  return (
    <div
      ref={mountRef}
      className={`relative h-full w-full overflow-hidden bg-[#071015] ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #0e2426 0%, #071015 62%, #04090c 100%)',
      }}
      onPointerDown={(e) => {
        if (!interactive) return;
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!interactive || !draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        manualYawRef.current += dx * 0.014;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
    />
  );
}
