import * as THREE from 'three';
import type { LoadedCharacterAsset } from './characterBuilder';

export interface CharacterNameplateHandle {
  sprite: THREE.Sprite;
  setName: (name: string) => void;
  updatePosition: (
    asset: LoadedCharacterAsset | null,
    fallbackHolder?: THREE.Object3D | null,
    extraLift?: number,
  ) => void;
  dispose: () => void;
}

const _headWorldPos = new THREE.Vector3();

function drawNameplateCanvas(
  canvas: HTMLCanvasElement,
  name: string,
): { aspectWidth: number } {
  const displayName = (name || 'بدون اسم').trim() || 'بدون اسم';
  const ctx = canvas.getContext('2d');
  if (!ctx) return { aspectWidth: 1.1 };

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.font = '700 44px "Tajawal", system-ui, -apple-system, sans-serif';
  const measured = ctx.measureText(displayName).width;
  const padX = 52;
  const boxW = Math.min(w - 24, Math.max(210, measured + padX * 2));
  const boxH = 82;
  const x = (w - boxW) * 0.5;
  const y = (h - boxH) * 0.5;
  const radius = boxH * 0.5;

  // Obsidian translucent backdrop pill with subtle gold rim
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, radius);
  ctx.fillStyle = 'rgba(5, 7, 13, 0.84)';
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.88)';
  ctx.stroke();

  // Inner subtle sheen line
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, boxW - 8, boxH - 8, Math.max(8, radius - 4));
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(245, 215, 127, 0.25)';
  ctx.stroke();

  // Crisp readable character name text
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fff9eb';
  ctx.fillText(displayName, w * 0.5, h * 0.52, boxW - padX * 1.15);
  ctx.restore();

  return {
    aspectWidth: THREE.MathUtils.clamp((boxW / w) * 1.52, 0.82, 1.52),
  };
}

export function createCharacterNameplate(
  initialName: string,
): CharacterNameplateHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 128;

  const { aspectWidth } = drawNameplateCanvas(canvas, initialName);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.name = 'KarinCharacterNameplate';
  sprite.renderOrder = 40;
  sprite.scale.set(aspectWidth, 0.304, 1);

  let currentText = initialName;

  const setName = (nextName: string) => {
    const clean = (nextName || 'بدون اسم').trim() || 'بدون اسم';
    if (clean === currentText) return;
    currentText = clean;
    const { aspectWidth: nextW } = drawNameplateCanvas(canvas, clean);
    texture.needsUpdate = true;
    sprite.scale.set(nextW, 0.304, 1);
  };

  const updatePosition = (
    asset: LoadedCharacterAsset | null,
    fallbackHolder?: THREE.Object3D | null,
    extraLift = 0,
  ) => {
    if (asset?.rig?.head) {
      asset.rig.head.getWorldPosition(_headWorldPos);
      sprite.position.set(
        _headWorldPos.x,
        _headWorldPos.y + 0.39 + extraLift,
        _headWorldPos.z,
      );
      return;
    }
    if (fallbackHolder) {
      sprite.position.set(
        fallbackHolder.position.x,
        fallbackHolder.position.y + 1.94 + extraLift,
        fallbackHolder.position.z,
      );
    }
  };

  const dispose = () => {
    texture.dispose();
    material.dispose();
  };

  return { sprite, setName, updatePosition, dispose };
}
