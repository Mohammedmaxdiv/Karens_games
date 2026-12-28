import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

/**
 * Opt-in high-quality outdoor lighting rig combining Three.js built-in Sky shader
 * and Cascaded Shadow Maps (CSM) for capable desktop GPUs.
 *
 * Mobile and software WebGL keep the lightweight single-shadow / hemisphere rig
 * to stay comfortably within the 16 ms mobile frame budget.
 */

export interface WorldLightingRigOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  enableCsm?: boolean;
  enableSky?: boolean;
  sunElevationDeg?: number;
  sunAzimuthDeg?: number;
  csmShadowMapSize?: number;
  csmCascades?: number;
  csmMaxFar?: number;
}

export interface WorldLightingRigHandle {
  sky: Sky | null;
  csm: CSM | null;
  sunDirection: THREE.Vector3;
  setSunAngles: (elevationDeg: number, azimuthDeg: number) => void;
  update: () => void;
  dispose: () => void;
}

export function createOptionalWorldLightingRig(
  options: WorldLightingRigOptions,
): WorldLightingRigHandle {
  const { scene, camera } = options;
  const sunDirection = new THREE.Vector3(0.4, 0.72, 0.55).normalize();

  let sky: Sky | null = null;
  if (options.enableSky) {
    sky = new Sky();
    sky.scale.setScalar(1200);
    const uniforms = sky.material.uniforms;
    uniforms.turbidity.value = 4.2;
    uniforms.rayleigh.value = 1.15;
    uniforms.mieCoefficient.value = 0.004;
    uniforms.mieDirectionalG.value = 0.78;
    sky.name = 'KarinDynamicSky';
    scene.add(sky);
  }

  let csm: CSM | null = null;
  if (options.enableCsm) {
    csm = new CSM({
      maxFar: options.csmMaxFar ?? 140,
      cascades: options.csmCascades ?? 3,
      mode: 'practical',
      parent: scene,
      shadowMapSize: options.csmShadowMapSize ?? 1024,
      lightDirection: sunDirection.clone().negate(),
      camera,
      lightIntensity: 1.55,
    });
    const sunColor = new THREE.Color('#fff7eb');
    for (const light of csm.lights) {
      light.color.copy(sunColor);
    }
    csm.fade = true;
  }

  const setSunAngles = (elevationDeg: number, azimuthDeg: number) => {
    const phi = THREE.MathUtils.degToRad(90 - THREE.MathUtils.clamp(elevationDeg, -10, 88));
    const theta = THREE.MathUtils.degToRad(azimuthDeg);
    sunDirection.setFromSphericalCoords(1, phi, theta);

    if (sky) {
      sky.material.uniforms.sunPosition.value.copy(sunDirection);
      // Smoothly tint atmosphere for golden hour / twilight
      const dayFactor = THREE.MathUtils.clamp((elevationDeg + 4) / 28, 0, 1);
      sky.material.uniforms.rayleigh.value = THREE.MathUtils.lerp(2.4, 1.05, dayFactor);
      sky.material.uniforms.turbidity.value = THREE.MathUtils.lerp(8.5, 3.6, dayFactor);
    }

    if (csm) {
      csm.lightDirection.copy(sunDirection).negate();
      const dayFactor = THREE.MathUtils.clamp((elevationDeg + 4) / 28, 0, 1);
      for (const light of csm.lights) {
        light.intensity = THREE.MathUtils.lerp(0.25, 1.55, dayFactor);
      }
    }
  };

  setSunAngles(options.sunElevationDeg ?? 46, options.sunAzimuthDeg ?? 32);

  return {
    sky,
    csm,
    sunDirection,
    setSunAngles,
    update: () => {
      csm?.update();
    },
    dispose: () => {
      if (sky) {
        scene.remove(sky);
        sky.geometry.dispose();
        sky.material.dispose();
      }
      if (csm) {
        csm.dispose();
      }
    },
  };
}
