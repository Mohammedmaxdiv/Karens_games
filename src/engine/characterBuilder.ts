import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  loadOfflineModelBinary,
  type KarinCharacterConfig,
} from '../data/characterSystem';

export interface CharacterJointRig {
  hips: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  rightArm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightShin: THREE.Object3D;
  capeOrScarf?: THREE.Object3D;
  hairBack?: THREE.Object3D;
  auraRing?: THREE.Object3D;
}

export interface LoadedCharacterAsset {
  root: THREE.Group;
  rig: Partial<CharacterJointRig>;
  clips: THREE.AnimationClip[];
  isExternalModel: boolean;
  baseHeight: number;
  hipRestY: number;
}

function createAnimeFaceTexture(config: KarinCharacterConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Skin base
    ctx.fillStyle = config.skinColor;
    ctx.fillRect(0, 0, 512, 512);

    // Soft cheek blush
    const drawBlush = (cx: number, cy: number) => {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
      grad.addColorStop(0, 'rgba(240, 120, 120, 0.28)');
      grad.addColorStop(1, 'rgba(240, 120, 120, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBlush(168, 294);
    drawBlush(344, 294);

    // Draw anime eyes
    const drawEye = (cx: number, isLeft: boolean) => {
      const cy = 246;
      const eyeH =
        config.eyeStyle === 'gentle'
          ? 44
          : config.eyeStyle === 'sharp'
            ? 32
            : 38;
      const eyeW = config.eyeStyle === 'sharp' ? 38 : 34;

      // Sclera
      ctx.fillStyle = '#fdfefe';
      ctx.beginPath();
      ctx.ellipse(cx, cy, eyeW, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris
      const irisGrad = ctx.createLinearGradient(cx, cy - eyeH * 0.7, cx, cy + eyeH * 0.7);
      irisGrad.addColorStop(0, '#0f1626');
      irisGrad.addColorStop(0.45, config.eyeColor);
      irisGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, eyeW * 0.62, eyeH * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#090c14';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, eyeW * 0.27, eyeH * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specular anime catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 10, cy - 12, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 9, cy + 12, 4, 0, Math.PI * 2);
      ctx.fill();

      // Upper eyelash arc
      ctx.strokeStyle = '#101420';
      ctx.lineWidth = config.eyeStyle === 'mystic' ? 8 : 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const tilt = config.eyeStyle === 'sharp' ? (isLeft ? 6 : -6) : 0;
      ctx.moveTo(cx - eyeW - 4, cy - 8 - tilt);
      ctx.quadraticCurveTo(cx, cy - eyeH - 8, cx + eyeW + 4, cy - 8 + tilt);
      ctx.stroke();

      // Eyebrow
      ctx.strokeStyle = config.hairColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      const browTilt =
        config.expression === 'serious' || config.eyeStyle === 'determined'
          ? isLeft
            ? 8
            : -8
          : 0;
      ctx.moveTo(cx - 32, cy - eyeH - 22 - browTilt);
      ctx.quadraticCurveTo(cx, cy - eyeH - 32, cx + 32, cy - eyeH - 22 + browTilt);
      ctx.stroke();
    };

    drawEye(188, true);
    drawEye(324, false);

    // Subtle anime nose shadow
    ctx.strokeStyle = 'rgba(110, 68, 52, 0.38)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 272);
    ctx.lineTo(253, 294);
    ctx.stroke();

    // Mouth based on expression
    ctx.strokeStyle = '#7c433a';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    if (config.expression === 'smile') {
      ctx.moveTo(234, 332);
      ctx.quadraticCurveTo(256, 352, 278, 332);
    } else if (config.expression === 'confident') {
      ctx.moveTo(236, 336);
      ctx.quadraticCurveTo(260, 344, 280, 329);
    } else {
      ctx.moveTo(238, 338);
      ctx.lineTo(274, 336);
    }
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function makeFabricMaterial(color: string, roughness = 0.72, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
  });
}

function makeMetalMaterial(color: string, roughness = 0.26, metalness = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
  });
}

function makeEmissiveMaterial(color: string, intensity = 1.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.3,
  });
}

function addHairMeshes(
  head: THREE.Group,
  config: KarinCharacterConfig,
): THREE.Group {
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.56,
    metalness: 0.1,
  });
  const hairBackGroup = new THREE.Group();
  hairBackGroup.position.set(0, 0.08, -0.08);
  head.add(hairBackGroup);

  // Base hair cap covering top & back of skull
  const capGeo = new THREE.SphereGeometry(0.188, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.025, -0.015);
  cap.rotation.x = -0.22;
  cap.castShadow = true;
  head.add(cap);

  // Front bangs shared across styles
  const bangGeo = new THREE.ConeGeometry(0.042, 0.14, 6);
  const bangAngles = [-0.46, -0.22, 0, 0.22, 0.46];
  bangAngles.forEach((ang, idx) => {
    const bang = new THREE.Mesh(bangGeo, hairMat);
    const offset = idx % 2 === 0 ? 0.01 : -0.01;
    bang.position.set(Math.sin(ang) * 0.135, 0.105 + offset, Math.cos(ang) * 0.145);
    bang.rotation.x = Math.PI * 0.88;
    bang.rotation.z = -ang * 0.45;
    bang.castShadow = true;
    head.add(bang);
  });

  // Side locks framing anime face
  [-1, 1].forEach((side) => {
    const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.2, 6), hairMat);
    sideLock.position.set(side * 0.155, -0.01, 0.055);
    sideLock.rotation.x = Math.PI * 0.96;
    sideLock.rotation.z = side * 0.12;
    head.add(sideLock);
  });

  if (config.hairStyle === 'spiky') {
    const spikeGeo = new THREE.ConeGeometry(0.058, 0.2, 6);
    const spikes: Array<[number, number, number, number, number]> = [
      [0, 0.21, -0.03, -0.35, 0],
      [-0.1, 0.18, -0.05, -0.45, 0.4],
      [0.1, 0.18, -0.05, -0.45, -0.4],
      [-0.13, 0.11, -0.1, -0.85, 0.5],
      [0.13, 0.11, -0.1, -0.85, -0.5],
      [0, 0.14, -0.13, -1.0, 0],
    ];
    spikes.forEach(([x, y, z, rx, rz]) => {
      const s = new THREE.Mesh(spikeGeo, hairMat);
      s.position.set(x, y, z);
      s.rotation.set(rx, 0, rz);
      s.castShadow = true;
      head.add(s);
    });
  } else if (config.hairStyle === 'flowing') {
    const backCurtain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 0.44, 12, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      hairMat,
    );
    backCurtain.position.set(0, -0.19, -0.04);
    backCurtain.castShadow = true;
    hairBackGroup.add(backCurtain);
  } else if (config.hairStyle === 'ponytail') {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), hairMat);
    knot.position.set(0, 0.09, -0.11);
    hairBackGroup.add(knot);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.4, 8), hairMat);
    tail.position.set(0, -0.09, -0.16);
    tail.rotation.x = Math.PI * 0.85;
    tail.castShadow = true;
    hairBackGroup.add(tail);
  } else if (config.hairStyle === 'bob') {
    const bobBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.195, 0.22, 14, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      hairMat,
    );
    bobBack.position.set(0, -0.08, -0.02);
    hairBackGroup.add(bobBack);
  } else if (config.hairStyle === 'crowned') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.175, 0.018, 8, 24),
      makeMetalMaterial(config.accentColor, 0.22, 0.9),
    );
    band.rotation.x = Math.PI / 2 - 0.14;
    band.position.set(0, 0.08, 0.01);
    head.add(band);

    const swept = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), hairMat);
    swept.position.set(0, 0.08, -0.13);
    swept.rotation.x = -1.1;
    hairBackGroup.add(swept);
  } else if (config.hairStyle === 'twin_tails') {
    [-1, 1].forEach((side) => {
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.036, 0.01, 6, 14),
        makeMetalMaterial(config.accentColor, 0.25, 0.85),
      );
      tie.position.set(side * 0.16, 0.09, -0.04);
      tie.rotation.y = side * 0.5;
      hairBackGroup.add(tie);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.42, 8), hairMat);
      tail.position.set(side * 0.21, -0.1, -0.07);
      tail.rotation.x = Math.PI * 0.92;
      tail.rotation.z = side * 0.22;
      tail.castShadow = true;
      hairBackGroup.add(tail);
    });
  } else if (config.hairStyle === 'samurai_knot') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.04, 12),
      makeMetalMaterial(config.accentColor, 0.25, 0.88),
    );
    band.position.set(0, 0.21, -0.04);
    head.add(band);

    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 8), hairMat);
    knot.position.set(0, 0.28, -0.08);
    knot.rotation.x = -0.65;
    knot.castShadow = true;
    head.add(knot);
  } else if (config.hairStyle === 'wolf_cut') {
    const layer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.21, 0.28, 12, 1, false, Math.PI * 0.5, Math.PI),
      hairMat,
    );
    layer.position.set(0, -0.11, -0.03);
    hairBackGroup.add(layer);

    [-1, 0, 1].forEach((s) => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 6), hairMat);
      tuft.position.set(s * 0.11, -0.22, -0.06);
      tuft.rotation.x = Math.PI * 0.82;
      hairBackGroup.add(tuft);
    });
  } else if (config.hairStyle === 'royal_braid') {
    for (let seg = 0; seg < 5; seg++) {
      const r = 0.055 - seg * 0.007;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), hairMat);
      bead.position.set(0, 0.02 - seg * 0.085, -0.12 - seg * 0.012);
      bead.castShadow = true;
      hairBackGroup.add(bead);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 6), hairMat);
    tip.position.set(0, -0.39, -0.17);
    tip.rotation.x = Math.PI;
    hairBackGroup.add(tip);
  }

  return hairBackGroup;
}

function addWeaponToHands(
  leftForearm: THREE.Group,
  rightForearm: THREE.Group,
  config: KarinCharacterConfig,
): THREE.Object3D | undefined {
  const metalMat = makeMetalMaterial(config.accentColor, 0.22, 0.88);
  const darkGripMat = makeFabricMaterial('#171a22', 0.65, 0.2);
  const glowMat = makeEmissiveMaterial(config.eyeColor, 1.5);
  let auraRing: THREE.Object3D | undefined;

  if (config.weaponStyle === 'dual_daggers') {
    [leftForearm, rightForearm].forEach((handParent) => {
      const dagger = new THREE.Group();
      dagger.position.set(0, -0.25, 0.06);
      dagger.rotation.x = Math.PI * 0.42;

      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8), darkGripMat);
      dagger.add(hilt);

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.028), metalMat);
      guard.position.y = 0.07;
      dagger.add(guard);

      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.34, 4), glowMat);
      blade.position.y = 0.24;
      dagger.add(blade);

      handParent.add(dagger);
    });
  } else if (config.weaponStyle === 'aura_staff') {
    const staff = new THREE.Group();
    staff.position.set(0, -0.24, 0.05);
    staff.rotation.x = Math.PI * 0.46;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 1.45, 10), metalMat);
    pole.position.y = 0.22;
    pole.castShadow = true;
    staff.add(pole);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), glowMat);
    crystal.position.y = 1.02;
    staff.add(crystal);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 24), metalMat);
    ring.position.y = 1.02;
    staff.add(ring);
    auraRing = ring;

    rightForearm.add(staff);
  } else if (config.weaponStyle === 'golden_spear') {
    const spear = new THREE.Group();
    spear.position.set(0, -0.24, 0.04);
    spear.rotation.x = Math.PI * 0.45;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.75, 10), darkGripMat);
    shaft.position.y = 0.25;
    shaft.castShadow = true;
    spear.add(shaft);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.1, 8), metalMat);
    collar.position.y = 1.12;
    spear.add(collar);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 4), glowMat);
    tip.position.y = 1.32;
    spear.add(tip);

    rightForearm.add(spear);
  } else if (config.weaponStyle === 'rune_bow') {
    const bow = new THREE.Group();
    bow.position.set(0, -0.24, 0.08);
    bow.rotation.x = Math.PI * 0.15;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.45, -0.1),
      new THREE.Vector3(0, -0.22, 0.08),
      new THREE.Vector3(0, 0, 0.13),
      new THREE.Vector3(0, 0.22, 0.08),
      new THREE.Vector3(0, 0.45, -0.1),
    ]);
    const bowFrame = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.018, 8, false), metalMat);
    bowFrame.castShadow = true;
    bow.add(bowFrame);

    const bowString = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.9, 6),
      glowMat,
    );
    bowString.position.z = -0.1;
    bow.add(bowString);

    leftForearm.add(bow);
  } else if (config.weaponStyle === 'katana_blade') {
    const katana = new THREE.Group();
    katana.position.set(0, -0.24, 0.05);
    katana.rotation.x = Math.PI * 0.44;

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), darkGripMat);
    hilt.position.y = -0.02;
    katana.add(hilt);

    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.016, 14), metalMat);
    tsuba.position.y = 0.1;
    katana.add(tsuba);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.96, 0.036), glowMat);
    blade.position.y = 0.59;
    blade.castShadow = true;
    katana.add(blade);

    rightForearm.add(katana);
  } else if (config.weaponStyle === 'twin_chakrams') {
    [leftForearm, rightForearm].forEach((handParent) => {
      const chakram = new THREE.Group();
      chakram.position.set(0, -0.24, 0.08);
      chakram.rotation.y = Math.PI / 2;

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 24), metalMat);
      chakram.add(rim);

      const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.009, 8, 24), glowMat);
      chakram.add(innerGlow);

      handParent.add(chakram);
    });
  } else if (config.weaponStyle === 'greatsword') {
    const gs = new THREE.Group();
    gs.position.set(0, -0.24, 0.06);
    gs.rotation.x = Math.PI * 0.44;

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.3, 10), darkGripMat);
    gs.add(grip);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.055), metalMat);
    cross.position.y = 0.16;
    gs.add(cross);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.18, 0.024), metalMat);
    blade.position.y = 0.76;
    blade.castShadow = true;
    gs.add(blade);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.98, 0.032), glowMat);
    core.position.y = 0.72;
    gs.add(core);

    rightForearm.add(gs);
  }

  return auraRing;
}

export function buildStylizedAnimeCharacter(
  config: KarinCharacterConfig,
): LoadedCharacterAsset {
  const root = new THREE.Group();
  root.name = `karin_char_${config.id}`;

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinColor,
    roughness: 0.64,
    metalness: 0.02,
  });
  const primaryMat = makeFabricMaterial(config.outfitPrimaryColor, 0.72, 0.08);
  const secondaryMat = makeFabricMaterial(config.outfitSecondaryColor, 0.58, 0.16);
  const accentMat = makeMetalMaterial(config.accentColor, 0.24, 0.86);
  const bootMat = makeFabricMaterial('#12151f', 0.45, 0.28);
  const glowMat = makeEmissiveMaterial(config.eyeColor, 1.35);

  const widthFactor =
    config.bodyBuild === 'armored' ? 1.12 : config.bodyBuild === 'agile' ? 0.92 : 1.0;

  // Hips root (bottom of character feet sits at y = 0)
  const hipRestY = 0.88;
  const hips = new THREE.Group();
  hips.position.set(0, hipRestY, 0);
  root.add(hips);

  const pelvis = new THREE.Mesh(
    new THREE.BoxGeometry(0.28 * widthFactor, 0.15, 0.19),
    secondaryMat,
  );
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Belt & golden buckle
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(0.31 * widthFactor, 0.055, 0.215),
    accentMat,
  );
  belt.position.y = 0.055;
  hips.add(belt);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.175 * widthFactor,
      0.142 * widthFactor,
      0.44,
      12,
    ),
    primaryMat,
  );
  chestMesh.scale.set(1.0, 1.0, 0.68);
  chestMesh.position.y = 0.22;
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Outfit-specific silhouette pieces
  if (config.outfitStyle === 'shadow_hunter') {
    const coatTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.27, 0.42, 12, 1, true, Math.PI * 0.45, Math.PI * 1.1),
      secondaryMat,
    );
    coatTail.material.side = THREE.DoubleSide;
    coatTail.position.set(0, -0.18, -0.02);
    hips.add(coatTail);

    const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.22), accentMat);
    chestTrim.position.set(0, 0.23, 0.02);
    torso.add(chestTrim);
  } else if (config.outfitStyle === 'aura_mage') {
    const robeSkirt = new THREE.Mesh(
      new THREE.ConeGeometry(0.31, 0.56, 14, 1, true),
      primaryMat,
    );
    robeSkirt.material.side = THREE.DoubleSide;
    robeSkirt.position.set(0, -0.22, 0);
    hips.add(robeSkirt);

    const stole = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.46, 0.24),
      secondaryMat,
    );
    stole.position.set(0, 0.22, 0.01);
    torso.add(stole);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), glowMat);
    gem.position.set(0, 0.34, 0.13);
    torso.add(gem);
  } else if (config.outfitStyle === 'fortress_knight') {
    const cuirass = new THREE.Mesh(
      new THREE.BoxGeometry(0.36 * widthFactor, 0.32, 0.25),
      accentMat,
    );
    cuirass.position.set(0, 0.26, 0.01);
    cuirass.castShadow = true;
    torso.add(cuirass);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glowMat);
    core.position.set(0, 0.28, 0.14);
    torso.add(core);
  } else if (config.outfitStyle === 'rune_ranger') {
    const sash = new THREE.Mesh(
      new THREE.BoxGeometry(0.34 * widthFactor, 0.07, 0.24),
      accentMat,
    );
    sash.position.set(0, 0.24, 0);
    sash.rotation.z = 0.42;
    torso.add(sash);
  } else if (config.outfitStyle === 'cyber_ronin') {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19 * widthFactor, 0.17 * widthFactor, 0.14, 12, 1, true),
      secondaryMat,
    );
    collar.material.side = THREE.DoubleSide;
    collar.position.set(0, 0.41, 0);
    torso.add(collar);

    const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.22), glowMat);
    neonStrip.position.set(0, 0.23, 0.02);
    torso.add(neonStrip);
  } else if (config.outfitStyle === 'celestial_valkyrie') {
    const chestPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.33 * widthFactor, 0.28, 0.23),
      accentMat,
    );
    chestPlate.position.set(0, 0.27, 0.01);
    torso.add(chestPlate);

    const battleSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.3, 0.42, 12, 1, true, Math.PI * 0.25, Math.PI * 1.5),
      secondaryMat,
    );
    battleSkirt.material.side = THREE.DoubleSide;
    battleSkirt.position.set(0, -0.16, -0.01);
    hips.add(battleSkirt);
  } else if (config.outfitStyle === 'crimson_shogun') {
    const armorPlates = new THREE.Mesh(
      new THREE.BoxGeometry(0.37 * widthFactor, 0.34, 0.26),
      secondaryMat,
    );
    armorPlates.position.set(0, 0.25, 0);
    torso.add(armorPlates);

    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), accentMat);
    crest.position.set(0, 0.34, 0.14);
    torso.add(crest);
  } else if (config.outfitStyle === 'astral_scholar') {
    const longCoat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.29, 0.56, 12, 1, true, Math.PI * 0.35, Math.PI * 1.3),
      primaryMat,
    );
    longCoat.material.side = THREE.DoubleSide;
    longCoat.position.set(0, -0.22, -0.02);
    hips.add(longCoat);

    const astroRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 22), accentMat);
    astroRing.position.set(0, 0.26, 0.13);
    torso.add(astroRing);
  }

  // Cape / Scarf / Pauldrons / Wings / Orbs / Horns / Visor accessory
  let capeOrScarf: THREE.Object3D | undefined;
  let extraAuraRing: THREE.Object3D | undefined;
  if (config.accessory === 'dark_scarf' || config.accessory === 'hunter_cloak') {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.042, 8, 18),
      secondaryMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.43, 0);
    torso.add(collar);

    const capePivot = new THREE.Group();
    capePivot.position.set(0, 0.41, -0.11);
    const capeLen = config.accessory === 'hunter_cloak' ? 0.84 : 0.64;
    const capeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(config.accessory === 'hunter_cloak' ? 0.44 : 0.2, capeLen, 0.022),
      secondaryMat,
    );
    capeMesh.position.set(0, -capeLen * 0.48, -0.02);
    capeMesh.rotation.x = 0.12;
    capeMesh.castShadow = true;
    capePivot.add(capeMesh);
    torso.add(capePivot);
    capeOrScarf = capePivot;
  } else if (config.accessory === 'pauldrons') {
    [-1, 1].forEach((side) => {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        accentMat,
      );
      pauldron.position.set(side * 0.23 * widthFactor, 0.41, 0);
      pauldron.rotation.z = -side * 0.32;
      pauldron.castShadow = true;
      torso.add(pauldron);
    });
  } else if (config.accessory === 'energy_wings') {
    const wingsPivot = new THREE.Group();
    wingsPivot.position.set(0, 0.36, -0.14);
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.22, 0.018),
        glowMat,
      );
      wing.position.set(side * 0.32, 0.14, -0.06);
      wing.rotation.z = side * 0.42;
      wing.rotation.y = -side * 0.28;
      wingsPivot.add(wing);

      const lowerWing = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.14, 0.016),
        accentMat,
      );
      lowerWing.position.set(side * 0.24, -0.06, -0.05);
      lowerWing.rotation.z = side * 0.18;
      lowerWing.rotation.y = -side * 0.28;
      wingsPivot.add(lowerWing);
    });
    torso.add(wingsPivot);
    capeOrScarf = wingsPivot;
  } else if (config.accessory === 'floating_orbs') {
    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 0.36, -0.04);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), glowMat);
      orb.position.set(Math.cos(a) * 0.38, Math.sin(a) * 0.22, -0.12);
      orbGroup.add(orb);
    }
    torso.add(orbGroup);
    extraAuraRing = orbGroup;
  }

  // Neck & Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.1, 10), skinMat);
  neck.position.set(0, 0.47, 0);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  torso.add(head);

  const faceTex = createAnimeFaceTexture(config);
  const headBaseMat = new THREE.MeshStandardMaterial({
    color: config.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const faceFrontMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.58,
    metalness: 0.02,
  });

  // Head sphere + curved front face mask for crisp UV alignment
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.175, 22, 18), headBaseMat);
  skull.position.y = 0.15;
  skull.scale.set(0.96, 1.02, 0.96);
  skull.castShadow = true;
  head.add(skull);

  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.177, 20, 16, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.16, Math.PI * 0.68),
    faceFrontMat,
  );
  facePatch.position.y = 0.15;
  facePatch.scale.set(0.96, 1.02, 0.96);
  head.add(facePatch);

  if (config.accessory === 'halo_crown') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.012, 8, 28),
      glowMat,
    );
    halo.position.set(0, 0.36, -0.05);
    halo.rotation.x = Math.PI * 0.38;
    head.add(halo);
  } else if (config.accessory === 'oni_horns') {
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 8), accentMat);
      horn.position.set(side * 0.09, 0.28, 0.1);
      horn.rotation.set(0.32, 0, -side * 0.38);
      horn.castShadow = true;
      head.add(horn);
    });
  } else if (config.accessory === 'visor_mask') {
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.184, 0.072, 16, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      glowMat,
    );
    visor.position.set(0, 0.16, 0.01);
    head.add(visor);
  }

  const hairBack = addHairMeshes(head, config);

  // Arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.205 * widthFactor), 0.39, 0);
    torso.add(shoulder);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048 * widthFactor, 0.19, 4, 8),
      primaryMat,
    );
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.24, 0);
    shoulder.add(forearm);

    const lowerArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042 * widthFactor, 0.17, 4, 8),
      secondaryMat,
    );
    lowerArm.position.y = -0.11;
    lowerArm.castShadow = true;
    forearm.add(lowerArm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skinMat);
    hand.position.y = -0.23;
    forearm.add(hand);

    return { shoulder, forearm };
  };

  const left = buildArm(-1);
  const right = buildArm(1);
  const auraRing = addWeaponToHands(left.forearm, right.forearm, config);

  // Legs
  const buildLeg = (side: -1 | 1) => {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(side * 0.095, -0.04, 0);
    hips.add(hipJoint);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.062 * widthFactor, 0.28, 4, 8),
      secondaryMat,
    );
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    hipJoint.add(thigh);

    const shinJoint = new THREE.Group();
    shinJoint.position.set(0, -0.39, 0);
    hipJoint.add(shinJoint);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.052 * widthFactor, 0.27, 4, 8),
      bootMat,
    );
    shin.position.y = -0.18;
    shin.castShadow = true;
    shinJoint.add(shin);

    const kneeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.06, 0.11),
      accentMat,
    );
    kneeTrim.position.set(0, -0.02, 0.02);
    shinJoint.add(kneeTrim);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.2), bootMat);
    boot.position.set(0, -0.405, 0.04);
    boot.castShadow = true;
    shinJoint.add(boot);

    return { hipJoint, shinJoint };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  root.scale.setScalar(config.heightScale);

  return {
    root,
    rig: {
      hips,
      torso,
      head,
      leftArm: left.shoulder,
      leftForearm: left.forearm,
      rightArm: right.shoulder,
      rightForearm: right.forearm,
      leftLeg: leftLeg.hipJoint,
      leftShin: leftLeg.shinJoint,
      rightLeg: rightLeg.hipJoint,
      rightShin: rightLeg.shinJoint,
      capeOrScarf,
      hairBack,
      auraRing: auraRing ?? extraAuraRing,
    },
    clips: [],
    isExternalModel: false,
    baseHeight: 1.72 * config.heightScale,
    hipRestY,
  };
}

function findBoneByAliases(
  root: THREE.Object3D,
  aliases: string[],
): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (found) return;
    const name = obj.name.toLowerCase();
    for (const alias of aliases) {
      if (name === alias || name.includes(alias)) {
        found = obj;
        return;
      }
    }
  });
  return found;
}

export async function loadCharacterModel(
  config: KarinCharacterConfig,
): Promise<LoadedCharacterAsset> {
  if (config.customModelId) {
    try {
      const binary = await loadOfflineModelBinary(config.customModelId);
      if (binary) {
        const loader = new GLTFLoader();
        const gltf = await loader.parseAsync(binary, '');
        const modelRoot = new THREE.Group();
        const importedScene = gltf.scene;

        // Normalize height and ground alignment safely
        const box = new THREE.Box3().setFromObject(importedScene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const rawHeight = size.y > 0.05 ? size.y : 1.7;
        const targetHeight = 1.72 * config.heightScale;
        const normScale = targetHeight / rawHeight;

        importedScene.scale.multiplyScalar(normScale);
        importedScene.position.set(
          -center.x * normScale,
          -box.min.y * normScale,
          -center.z * normScale,
        );

        importedScene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        modelRoot.add(importedScene);

        const rig: Partial<CharacterJointRig> = {
          hips: findBoneByAliases(importedScene, ['hips', 'j_bip_c_hips', 'pelvis']),
          torso: findBoneByAliases(importedScene, ['spine', 'chest', 'j_bip_c_chest']),
          head: findBoneByAliases(importedScene, ['head', 'j_bip_c_head']),
          leftArm: findBoneByAliases(importedScene, ['leftupperarm', 'leftarm', 'j_bip_l_upperarm']),
          leftForearm: findBoneByAliases(importedScene, ['leftlowerarm', 'leftforearm', 'j_bip_l_lowerarm']),
          rightArm: findBoneByAliases(importedScene, ['rightupperarm', 'rightarm', 'j_bip_r_upperarm']),
          rightForearm: findBoneByAliases(importedScene, ['rightlowerarm', 'rightforearm', 'j_bip_r_lowerarm']),
          leftLeg: findBoneByAliases(importedScene, ['leftupperleg', 'leftupleg', 'j_bip_l_upperleg']),
          leftShin: findBoneByAliases(importedScene, ['leftlowerleg', 'leftleg', 'j_bip_l_lowerleg']),
          rightLeg: findBoneByAliases(importedScene, ['rightupperleg', 'rightupleg', 'j_bip_r_upperleg']),
          rightShin: findBoneByAliases(importedScene, ['rightlowerleg', 'rightleg', 'j_bip_r_lowerleg']),
        };

        return {
          root: modelRoot,
          rig,
          clips: gltf.animations ?? [],
          isExternalModel: true,
          baseHeight: targetHeight,
          hipRestY: rig.hips ? rig.hips.position.y : 0,
        };
      }
    } catch {
      // Fall back gracefully to stylized KARINS character rig
    }
  }

  return buildStylizedAnimeCharacter(config);
}
