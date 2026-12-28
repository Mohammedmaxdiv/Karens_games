import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Enable Three.js in-memory cache globally so decoded assets are never re-parsed per session
THREE.Cache.enabled = true;

let sharedKtx2Loader: KTX2Loader | null = null;
let ktx2SupportDetected = false;

/**
 * Configures a shared KTX2Loader (GPU-compressed Basis Universal textures) that keeps
 * textures compressed in VRAM with zero CPU decompression when KTX2 assets are supplied.
 * Safe no-op fallback if transcoder WASM assets are not yet present in public/basis.
 */
export function getSharedKtx2Loader(renderer?: THREE.WebGLRenderer): KTX2Loader {
  if (!sharedKtx2Loader) {
    sharedKtx2Loader = new KTX2Loader();
    sharedKtx2Loader.setTranscoderPath('/basis/');
  }
  if (renderer && !ktx2SupportDetected) {
    try {
      sharedKtx2Loader.detectSupport(renderer);
      ktx2SupportDetected = true;
    } catch {
      // Safe fallback when renderer is unavailable or headless probe fails
    }
  }
  return sharedKtx2Loader;
}

/**
 * Configures any GLTFLoader with MeshoptDecoder (one-time CPU decode -> cached in IndexedDB)
 * and KTX2Loader (direct GPU compressed texture reading).
 * Works cleanly with both standard .glb/.vrm and Meshopt/KTX2 compressed assets.
 */
export function configureCompressedGltfLoader(
  loader: GLTFLoader,
  renderer?: THREE.WebGLRenderer,
): GLTFLoader {
  try {
    loader.setMeshoptDecoder(MeshoptDecoder);
  } catch {
    // Non-fatal fallback if Meshopt WASM is blocked
  }
  if (renderer) {
    try {
      loader.setKTX2Loader(getSharedKtx2Loader(renderer));
    } catch {
      // Non-fatal fallback if KTX2 transcoder path is absent
    }
  }
  return loader;
}

export async function waitForMeshoptReady(): Promise<void> {
  try {
    await MeshoptDecoder.ready;
  } catch {
    // Continue safely without failing model load
  }
}

export function disposeSharedAssetLoaders(): void {
  if (sharedKtx2Loader) {
    sharedKtx2Loader.dispose();
    sharedKtx2Loader = null;
    ktx2SupportDetected = false;
  }
}
