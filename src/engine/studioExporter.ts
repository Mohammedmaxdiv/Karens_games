import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { KarinCharacterConfig } from '../data/characterSystem';
import { loadCharacterModel } from './characterBuilder';
import { disposeObject3D } from './rendererUtils';

export interface GlbExportResult {
  filename: string;
  byteLength: number;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function safeFileSlug(name: string, fallback: string): string {
  const asciiOrUnicode = name
    .trim()
    .replace(/[\s/\\:*?"<>|]+/g, '_')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '');
  if (!asciiOrUnicode) return fallback;
  return asciiOrUnicode;
}

function rasterizeTextureToCanvasTexture(
  source: THREE.Texture | null | undefined,
  createdTextures: THREE.Texture[],
): THREE.Texture | null {
  if (!source) return null;
  const img = source.image as
    | HTMLImageElement
    | HTMLCanvasElement
    | ImageBitmap
    | { width?: number; height?: number; data?: Uint8Array | Uint8ClampedArray }
    | null
    | undefined;
  if (!img) return null;

  // Already a canvas: GLTFExporter embeds it cleanly
  if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
    if (img.width > 0 && img.height > 0) return source;
    return null;
  }

  // Raw DataTexture: draw onto canvas so binary GLB embeds PNG cleanly
  if (
    source instanceof THREE.DataTexture &&
    img &&
    'data' in img &&
    img.data &&
    img.width &&
    img.height
  ) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      const rgba =
        img.data.length === img.width * img.height * 4
          ? new Uint8ClampedArray(img.data)
          : null;
      if (!rgba) return null;
      ctx.putImageData(new ImageData(rgba, img.width, img.height), 0, 0);
      const tex = new THREE.CanvasTexture(canvas);
      tex.flipY = source.flipY;
      tex.colorSpace = source.colorSpace;
      tex.wrapS = source.wrapS;
      tex.wrapT = source.wrapT;
      tex.needsUpdate = true;
      createdTextures.push(tex);
      return tex;
    } catch {
      return null;
    }
  }

  // HTMLImageElement or ImageBitmap
  const width =
    'naturalWidth' in img && typeof img.naturalWidth === 'number'
      ? img.naturalWidth
      : 'width' in img && typeof img.width === 'number'
        ? img.width
        : 0;
  const height =
    'naturalHeight' in img && typeof img.naturalHeight === 'number'
      ? img.naturalHeight
      : 'height' in img && typeof img.height === 'number'
        ? img.height
        : 0;

  if (width <= 0 || height <= 0) return null;

  if (
    typeof HTMLImageElement !== 'undefined' &&
    img instanceof HTMLImageElement &&
    !img.complete
  ) {
    return null;
  }

  try {
    const canvas = document.createElement('canvas');
    // Cap huge embedded textures to keep mobile GLB export reliable & fast
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img as CanvasImageSource, 0, 0, canvas.width, canvas.height);

    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = source.flipY;
    tex.colorSpace = source.colorSpace;
    tex.wrapS = source.wrapS;
    tex.wrapT = source.wrapT;
    tex.magFilter = source.magFilter;
    tex.minFilter = source.minFilter;
    tex.needsUpdate = true;
    createdTextures.push(tex);
    return tex;
  } catch {
    return null;
  }
}

function convertMaterialForGlb(
  mat: THREE.Material,
  createdMaterials: THREE.Material[],
  createdTextures: THREE.Texture[],
): THREE.Material {
  const anyMat = mat as THREE.Material & {
    color?: THREE.Color;
    map?: THREE.Texture | null;
    normalMap?: THREE.Texture | null;
    emissive?: THREE.Color;
    emissiveMap?: THREE.Texture | null;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    roughnessMap?: THREE.Texture | null;
    metalnessMap?: THREE.Texture | null;
    opacity?: number;
    transparent?: boolean;
    alphaTest?: number;
    side?: THREE.Side;
    vertexColors?: boolean;
    isMeshStandardMaterial?: boolean;
    isMeshPhysicalMaterial?: boolean;
    isShaderMaterial?: boolean;
    isMToonMaterial?: boolean;
    uniforms?: Record<string, { value?: unknown }>;
  };

  const mapRaw =
    anyMat.map ??
    (anyMat.uniforms?.map?.value instanceof THREE.Texture
      ? anyMat.uniforms.map.value
      : null);
  const normalRaw =
    anyMat.normalMap ??
    (anyMat.uniforms?.normalMap?.value instanceof THREE.Texture
      ? anyMat.uniforms.normalMap.value
      : null);
  const emissiveRaw =
    anyMat.emissiveMap ??
    (anyMat.uniforms?.emissiveMap?.value instanceof THREE.Texture
      ? anyMat.uniforms.emissiveMap.value
      : null);

  const safeMap = rasterizeTextureToCanvasTexture(mapRaw, createdTextures);
  const safeNormal = rasterizeTextureToCanvasTexture(normalRaw, createdTextures);
  const safeEmissiveMap = rasterizeTextureToCanvasTexture(emissiveRaw, createdTextures);

  const needsConversion =
    !anyMat.isMeshStandardMaterial && !anyMat.isMeshPhysicalMaterial;

  if (!needsConversion && !anyMat.isMToonMaterial && !anyMat.isShaderMaterial) {
    // Clone MeshStandardMaterial so original shared textures aren't mutated
    const cloned = (mat as THREE.MeshStandardMaterial).clone();
    cloned.map = safeMap;
    cloned.normalMap = safeNormal;
    cloned.emissiveMap = safeEmissiveMap;
    if (cloned.roughnessMap) {
      cloned.roughnessMap = rasterizeTextureToCanvasTexture(
        cloned.roughnessMap,
        createdTextures,
      );
    }
    if (cloned.metalnessMap) {
      cloned.metalnessMap = rasterizeTextureToCanvasTexture(
        cloned.metalnessMap,
        createdTextures,
      );
    }
    createdMaterials.push(cloned);
    return cloned;
  }

  // Convert MToonMaterial / ShaderMaterial / Basic / Phong / Lambert into clean glTF-compatible PBR
  const baseColor = anyMat.color
    ? anyMat.color.clone()
    : anyMat.uniforms?.litFactor?.value instanceof THREE.Color
      ? anyMat.uniforms.litFactor.value.clone()
      : new THREE.Color('#ffffff');

  const emissiveColor = anyMat.emissive
    ? anyMat.emissive.clone()
    : new THREE.Color('#000000');

  const alphaTest = typeof anyMat.alphaTest === 'number' ? anyMat.alphaTest : 0;
  const opacity = typeof anyMat.opacity === 'number' ? anyMat.opacity : 1;
  const isTransparent = Boolean(anyMat.transparent && opacity < 0.999);

  const std = new THREE.MeshStandardMaterial({
    name: mat.name || 'karin_mat',
    color: baseColor,
    map: safeMap,
    normalMap: safeNormal,
    emissive: emissiveColor,
    emissiveMap: safeEmissiveMap,
    emissiveIntensity:
      typeof anyMat.emissiveIntensity === 'number' ? anyMat.emissiveIntensity : 0,
    roughness: typeof anyMat.roughness === 'number' ? anyMat.roughness : 0.72,
    metalness: typeof anyMat.metalness === 'number' ? anyMat.metalness : 0.05,
    opacity,
    transparent: isTransparent,
    alphaTest,
    side: anyMat.side ?? THREE.FrontSide,
    vertexColors: Boolean(anyMat.vertexColors),
  });

  createdMaterials.push(std);
  return std;
}

function validateGlbMagicHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength <= 100) return false;
  const view = new DataView(buffer);
  // glTF 2.0 binary magic: 0x46546C67 ('glTF' little-endian)
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);
  return magic === 0x46546c67 && version === 2 && declaredLength <= buffer.byteLength;
}

function hasUnnormalizedNormals(geom: THREE.BufferGeometry): boolean {
  const norm = geom.getAttribute('normal');
  if (!norm) return false;
  for (let i = 0; i < norm.count; i++) {
    const x = norm.getX(i);
    const y = norm.getY(i);
    const z = norm.getZ(i);
    const lenSq = x * x + y * y + z * z;
    if (lenSq > 0 && Math.abs(lenSq - 1) > 1e-3) {
      return true;
    }
  }
  return false;
}

function prepareSceneForGlbExport(
  root: THREE.Object3D,
  createdMaterials: THREE.Material[],
  createdTextures: THREE.Texture[],
): number {
  root.updateMatrixWorld(true);
  let validMeshCount = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!obj.visible) return;

    const geom = obj.geometry;
    const pos = geom?.getAttribute('position');
    if (!geom || !pos || pos.count === 0) {
      obj.visible = false;
      return;
    }

    if (hasUnnormalizedNormals(geom)) {
      const clonedGeom = geom.clone();
      clonedGeom.normalizeNormals();
      obj.geometry = clonedGeom;
    }

    // Strip non-standard attributes that GLTFExporter warns/fails on
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) =>
        m ? convertMaterialForGlb(m, createdMaterials, createdTextures) : m,
      );
    } else if (obj.material) {
      obj.material = convertMaterialForGlb(
        obj.material,
        createdMaterials,
        createdTextures,
      );
    }

    validMeshCount += 1;
  });

  return validMeshCount;
}

/**
 * Exports a built-in or customized KARINS 3D character (including its hairstyle,
 * outfit, weapons, and accessories) as a validated binary .glb file with embedded textures.
 */
export async function exportCharacterAsGlb(
  config: KarinCharacterConfig,
  customFilename?: string,
): Promise<GlbExportResult> {
  if (!config) {
    throw new Error('بيانات الشخصية غير متوفرة للتصدير.');
  }

  let asset: Awaited<ReturnType<typeof loadCharacterModel>> | null = null;
  const createdMaterials: THREE.Material[] = [];
  const createdTextures: THREE.Texture[] = [];

  try {
    asset = await loadCharacterModel(config);
    if (!asset || !asset.root) {
      throw new Error('تعذر تحميل النموذج ثلاثي الأبعاد للشخصية.');
    }

    const meshCount = prepareSceneForGlbExport(
      asset.root,
      createdMaterials,
      createdTextures,
    );
    if (meshCount === 0) {
      throw new Error('النموذج لا يحتوي على أي مجسمات جاهزة للتصدير.');
    }

    const exporter = new GLTFExporter();
    const glbBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        asset!.root,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(result);
          } else {
            reject(new Error('أرجع المصدّر صيغة غير ثنائية بدلاً من GLB.'));
          }
        },
        (err) => {
          const message =
            err instanceof Error
              ? err.message
              : typeof err === 'string'
                ? err
                : 'خطأ غير معروف أثناء بناء ملف GLB.';
          reject(new Error(message));
        },
        {
          binary: true,
          embedImages: true,
          onlyVisible: true,
          trs: true,
        },
      );
    });

    if (!validateGlbMagicHeader(glbBuffer)) {
      throw new Error('ملف GLB الناتج غير مكتمل أو تالف.');
    }

    const baseSlug = customFilename
      ? safeFileSlug(customFilename.replace(/\.glb$/i, ''), 'Karin_Character')
      : safeFileSlug(config.nameAr || config.id || 'Karin_Character', 'Karin_Character');
    const filename = `${baseSlug}.glb`;

    triggerBlobDownload(
      new Blob([glbBuffer], { type: 'model/gltf-binary' }),
      filename,
    );

    return {
      filename,
      byteLength: glbBuffer.byteLength,
    };
  } catch (err) {
    const reason =
      err instanceof Error
        ? err.message
        : 'حدث خطأ غير متوقع أثناء تصدير الشخصية.';
    throw new Error(reason);
  } finally {
    for (const mat of createdMaterials) {
      mat.dispose();
    }
    for (const tex of createdTextures) {
      tex.dispose();
    }
    if (asset) {
      asset.clothSim?.dispose();
      disposeObject3D(asset.root);
    }
  }
}

/**
 * Exports a character configuration preset (hair, face, colors, outfit, weapons, accessories)
 * as an offline-shareable .karin.json file.
 */
export function exportCharacterAsJson(config: KarinCharacterConfig): { filename: string } {
  const payload = JSON.stringify(
    {
      format: 'karins-character-v1',
      exportedAt: new Date().toISOString(),
      character: {
        ...config,
        customModelId: undefined,
        customModelName: undefined,
      },
    },
    null,
    2,
  );
  const slug = safeFileSlug(config.nameAr || config.id, 'Karin_Character');
  const filename = `${slug}.karin.json`;
  triggerBlobDownload(
    new Blob([payload], { type: 'application/json' }),
    filename,
  );
  return { filename };
}
