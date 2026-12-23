import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { KarinCharacterConfig } from '../data/characterSystem';
import { loadCharacterModel } from './characterBuilder';
import { disposeObject3D } from './rendererUtils';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeFileSlug(name: string, fallback: string): string {
  const clean = name
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '');
  return clean || fallback;
}

/**
 * Exports a built-in or customized KARINS 3D character (including its hairstyle,
 * outfit, weapons, and accessories) as a standard binary .glb file.
 */
export async function exportCharacterAsGlb(
  config: KarinCharacterConfig,
  customFilename?: string,
): Promise<void> {
  const asset = await loadCharacterModel(config);
  const exporter = new GLTFExporter();

  try {
    const glbBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        asset.root,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(result);
          } else {
            const jsonText = JSON.stringify(result);
            resolve(new TextEncoder().encode(jsonText).buffer);
          }
        },
        (err) => reject(err instanceof Error ? err : new Error(String(err))),
        { binary: true },
      );
    });

    const slug = customFilename ?? safeFileSlug(config.nameAr, config.id);
    triggerBlobDownload(
      new Blob([glbBuffer], { type: 'model/gltf-binary' }),
      `${slug}.glb`,
    );
  } finally {
    asset.clothSim?.dispose();
    disposeObject3D(asset.root);
  }
}

/**
 * Exports a character configuration preset (hair, face, colors, outfit, weapons, accessories)
 * as an offline-shareable .karin.json file.
 */
export function exportCharacterAsJson(config: KarinCharacterConfig): void {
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
  const slug = safeFileSlug(config.nameAr, config.id);
  triggerBlobDownload(
    new Blob([payload], { type: 'application/json' }),
    `${slug}.karin.json`,
  );
}
