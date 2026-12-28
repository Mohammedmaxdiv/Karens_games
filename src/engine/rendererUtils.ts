import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) via GPU renderer string.
 * Used strictly to scale rendering cost (pixelRatio, shadows, AA, frame pacing) without
 * altering scene objects, layout, or game logic.
 */
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = false;
  }
  return cachedSoftwareGl;
}

export interface StudioRendererHandle {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  envTexture: THREE.Texture;
  dispose: () => void;
}

export function createStudioRenderer(
  container: HTMLElement,
  scene: THREE.Scene,
  options?: { alpha?: boolean; maxPixelRatio?: number; selectiveEnvMap?: boolean },
): StudioRendererHandle {
  const isSoftwareGl = detectSoftwareWebGL();
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const requestedMaxDpr = options?.maxPixelRatio ?? (isMobile ? 1.5 : 2);
  const maxDpr = isMobile ? Math.min(requestedMaxDpr, 1.5) : Math.min(requestedMaxDpr, 2);

  const renderer = new THREE.WebGLRenderer({
    // Disable heavy MSAA on software WebGL & mobile GPUs to protect 60 FPS
    antialias: !isSoftwareGl && !isMobile,
    alpha: options?.alpha ?? false,
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  const envTexture = envTarget.texture;
  if (!options?.selectiveEnvMap) {
    scene.environment = envTexture;
  }
  roomEnv.dispose();
  pmremGenerator.dispose();

  return {
    renderer,
    isSoftwareGl,
    envTexture,
    dispose: () => {
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}

/**
 * Attaches the PMREM environment map strictly to reflective/metallic/glossy materials
 * so large matte surfaces (ground, walls, cotton/denim, skin) skip costly CubeUV IBL
 * fragment fetches without sacrificing chrome, weapon, leather, glass, or car reflections.
 */
export function applySelectiveEnvMap(
  root: THREE.Object3D,
  envTexture: THREE.Texture,
): void {
  const seen = new Set<THREE.Material>();
  const applyMat = (mat: THREE.Material) => {
    if (seen.has(mat)) return;
    seen.add(mat);
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    const phys = mat as THREE.MeshPhysicalMaterial;
    const isReflective =
      mat.metalness >= 0.25 ||
      (phys.isMeshPhysicalMaterial && (phys.clearcoat ?? 0) > 0.05) ||
      (mat.roughness <= 0.45 && (mat.envMapIntensity ?? 1) >= 0.5);
    if (isReflective && mat.envMap !== envTexture) {
      mat.envMap = envTexture;
      mat.needsUpdate = true;
    }
  };
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (Array.isArray(obj.material)) obj.material.forEach(applyMat);
    else if (obj.material) applyMat(obj.material);
  });
}

/**
 * Software-WebGL frame pacer: waits for GPU/CPU draw fence completion then pauses 80ms
 * so software rendering never starves the main thread or UI events.
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setTimer: (id: number) => void,
): void {
  const gl = renderer.getContext();
  if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        setTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        setTimer(window.setTimeout(cb, 80));
      }
    };
    setTimer(window.setTimeout(poll, 5));
  } else {
    setTimer(window.setTimeout(cb, 80));
  }
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => disposeMaterial(m));
      } else if (mat) {
        disposeMaterial(mat);
      }
    }
  });
  root.clear();
}

function disposeMaterial(material: THREE.Material): void {
  const rec = material as unknown as Record<string, unknown>;
  for (const key of [
    'map',
    'bumpMap',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'alphaMap',
    'aoMap',
    'gradientMap',
  ]) {
    const tex = rec[key];
    if (tex instanceof THREE.Texture && !tex.userData?.shared) {
      tex.dispose();
    }
  }
  material.dispose();
}
