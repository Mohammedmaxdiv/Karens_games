import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  loadOfflineModelBinary,
  resolveCharacterConfig,
  type KarinCharacterConfig,
} from '../data/characterSystem';
import {
  DEFAULT_KARIN_WARDROBE,
  type KarinWardrobeSelection,
} from '../data/karinWardrobeCatalog';
import {
  buildSculptedAnimeBody,
  buildSculptedAnimeHead,
} from './animeMeshSculptor';
import {
  ClothSimulationManager,
  type ClothBodyCollider,
} from './clothSimulation';
import { createCharacterMaterialSet } from './proceduralTextures';
import {
  createHumanoidSkeleton,
  type HumanoidSkeletonRig,
} from './skeletonBuilder';
import {
  buildKarinAccessories,
  buildKarinHair,
  buildKarinHat,
  buildKarinShoes,
} from './wardrobeHeadFootAcc';
import {
  buildKarinBottom,
  buildKarinTop,
  computeGarmentCoverage,
} from './wardrobeTopsBottoms';
import {
  buildVrmBaseAvatar,
  preloadKarinVrmAvatars,
  type LoadedKarinVrmAvatar,
} from './vrmBaseAvatar';
import {
  configureCompressedGltfLoader,
  waitForMeshoptReady,
} from './assetLoaders';

export { preloadKarinVrmAvatars };

export interface CharacterJointRig {
  hips: THREE.Object3D;
  spine?: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  leftShoulder?: THREE.Object3D;
  leftArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  leftHand?: THREE.Object3D;
  leftFingers?: THREE.Object3D[][];
  rightShoulder?: THREE.Object3D;
  rightArm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  rightHand?: THREE.Object3D;
  rightFingers?: THREE.Object3D[][];
  leftLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  leftFoot?: THREE.Object3D;
  leftToe?: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightShin: THREE.Object3D;
  rightFoot?: THREE.Object3D;
  rightToe?: THREE.Object3D;
  capeOrScarf?: THREE.Object3D;
  hairBack?: THREE.Object3D;
  auraRing?: THREE.Object3D;
  skirtFront?: THREE.Object3D;
  skirtBack?: THREE.Object3D;
  skirtLeft?: THREE.Object3D;
  skirtRight?: THREE.Object3D;
  leftEyelid?: THREE.Object3D;
  rightEyelid?: THREE.Object3D;
  heldHandbag?: THREE.Object3D;
  necklacePendants?: THREE.Object3D[];
  skeleton?: THREE.Skeleton;
}

export interface LoadedCharacterAsset {
  root: THREE.Group;
  rig: Partial<CharacterJointRig>;
  clips: THREE.AnimationClip[];
  isExternalModel: boolean;
  baseHeight: number;
  hipRestY: number;
  hasWeapon: boolean;
  clothSim?: ClothSimulationManager;
  clothWorldGroup?: THREE.Group;
  vrmAvatar?: LoadedKarinVrmAvatar;
  mouthStyle?: string;
}

function mapHumanoidRigFromSkeleton(
  skRig: HumanoidSkeletonRig,
): CharacterJointRig {
  return {
    hips: skRig.hips,
    spine: skRig.spine,
    torso: skRig.chest,
    head: skRig.head,
    leftShoulder: skRig.leftShoulder,
    leftArm: skRig.leftUpperArm,
    leftForearm: skRig.leftLowerArm,
    leftHand: skRig.leftHand,
    leftFingers: skRig.leftFingers,
    rightShoulder: skRig.rightShoulder,
    rightArm: skRig.rightUpperArm,
    rightForearm: skRig.rightLowerArm,
    rightHand: skRig.rightHand,
    rightFingers: skRig.rightFingers,
    leftLeg: skRig.leftUpperLeg,
    leftShin: skRig.leftLowerLeg,
    leftFoot: skRig.leftFoot,
    leftToe: skRig.leftToe,
    rightLeg: skRig.rightUpperLeg,
    rightShin: skRig.rightLowerLeg,
    rightFoot: skRig.rightFoot,
    rightToe: skRig.rightToe,
    hairBack: skRig.hairBackRoot,
    skirtFront: skRig.skirtFront,
    skirtBack: skRig.skirtBack,
    skirtLeft: skRig.skirtLeft,
    skirtRight: skRig.skirtRight,
    skeleton: skRig.skeleton,
  };
}

function buildBodyColliders(skRig: HumanoidSkeletonRig): ClothBodyCollider[] {
  return [
    // Torso core capsule (follows spine/chest tilt seamlessly)
    {
      type: 'capsule',
      anchor: skRig.chest,
      localOffset: new THREE.Vector3(0, -0.18, 0),
      endOffset: new THREE.Vector3(0, 0.12, 0),
      radius: 0.158,
    },
    // Front & back chest pads keep scarves and loose layers clear of garments
    {
      type: 'sphere',
      anchor: skRig.chest,
      localOffset: new THREE.Vector3(0, 0.03, 0.056),
      radius: 0.138,
    },
    {
      type: 'sphere',
      anchor: skRig.chest,
      localOffset: new THREE.Vector3(0, 0.03, -0.054),
      radius: 0.134,
    },
    // Neck & head clearance
    {
      type: 'sphere',
      anchor: skRig.neck,
      localOffset: new THREE.Vector3(0, 0.025, 0),
      radius: 0.072,
    },
    {
      type: 'sphere',
      anchor: skRig.head,
      localOffset: new THREE.Vector3(0, 0.085, 0.008),
      radius: 0.12,
    },
    // Hips / pelvis collider
    {
      type: 'capsule',
      anchor: skRig.hips,
      localOffset: new THREE.Vector3(0, -0.06, 0),
      endOffset: new THREE.Vector3(0, 0.11, 0),
      radius: 0.156,
    },
    // Shoulders
    {
      type: 'sphere',
      anchor: skRig.leftUpperArm,
      localOffset: new THREE.Vector3(0, 0, 0),
      radius: 0.078,
    },
    {
      type: 'sphere',
      anchor: skRig.rightUpperArm,
      localOffset: new THREE.Vector3(0, 0, 0),
      radius: 0.078,
    },
    // Upper arms (3D capsule follows arm swing at any angle)
    {
      type: 'capsule',
      anchor: skRig.leftUpperArm,
      localOffset: new THREE.Vector3(0, 0, 0),
      endOffset: new THREE.Vector3(0, -0.24, 0),
      radius: 0.072,
    },
    {
      type: 'capsule',
      anchor: skRig.rightUpperArm,
      localOffset: new THREE.Vector3(0, 0, 0),
      endOffset: new THREE.Vector3(0, -0.24, 0),
      radius: 0.072,
    },
    // Forearms (3D capsule follows elbow bend)
    {
      type: 'capsule',
      anchor: skRig.leftLowerArm,
      localOffset: new THREE.Vector3(0, 0, 0),
      endOffset: new THREE.Vector3(0, -0.23, 0),
      radius: 0.064,
    },
    {
      type: 'capsule',
      anchor: skRig.rightLowerArm,
      localOffset: new THREE.Vector3(0, 0, 0),
      endOffset: new THREE.Vector3(0, -0.23, 0),
      radius: 0.064,
    },
    // Hands
    {
      type: 'sphere',
      anchor: skRig.leftHand,
      localOffset: new THREE.Vector3(0, -0.045, 0),
      radius: 0.06,
    },
    {
      type: 'sphere',
      anchor: skRig.rightHand,
      localOffset: new THREE.Vector3(0, -0.045, 0),
      radius: 0.06,
    },
    // Upper thighs (3D capsule works even when sitting/running/jumping)
    {
      type: 'capsule',
      anchor: skRig.leftUpperLeg,
      localOffset: new THREE.Vector3(0, -0.02, 0),
      endOffset: new THREE.Vector3(0, -0.43, 0),
      radius: 0.09,
    },
    {
      type: 'capsule',
      anchor: skRig.rightUpperLeg,
      localOffset: new THREE.Vector3(0, -0.02, 0),
      endOffset: new THREE.Vector3(0, -0.43, 0),
      radius: 0.09,
    },
    // Lower calves
    {
      type: 'capsule',
      anchor: skRig.leftLowerLeg,
      localOffset: new THREE.Vector3(0, -0.02, 0),
      endOffset: new THREE.Vector3(0, -0.4, 0),
      radius: 0.074,
    },
    {
      type: 'capsule',
      anchor: skRig.rightLowerLeg,
      localOffset: new THREE.Vector3(0, -0.02, 0),
      endOffset: new THREE.Vector3(0, -0.4, 0),
      radius: 0.074,
    },
  ];
}

export function buildStylizedAnimeCharacter(
  rawConfig: KarinCharacterConfig,
  wardrobeOverride?: KarinWardrobeSelection,
): LoadedCharacterAsset {
  const config = resolveCharacterConfig(rawConfig);
  const wardrobe: KarinWardrobeSelection =
    wardrobeOverride ?? config.wardrobe ?? DEFAULT_KARIN_WARDROBE;

  const root = new THREE.Group();
  root.name = `karin_char_${config.id}`;

  const materials = createCharacterMaterialSet(config);
  const skRig = createHumanoidSkeleton(root, config);

  const coverage = computeGarmentCoverage(wardrobe);
  buildSculptedAnimeBody(root, skRig, config, materials, coverage);
  const { headHolder, leftEyelid, rightEyelid } = buildSculptedAnimeHead(
    skRig,
    config,
    materials,
  );

  const clothSim = new ClothSimulationManager();
  const colliders = buildBodyColliders(skRig);

  buildKarinHair(headHolder, skRig, wardrobe, clothSim, colliders);
  buildKarinHat(headHolder, wardrobe, clothSim);
  buildKarinTop(skRig, config, wardrobe, clothSim, colliders);
  buildKarinBottom(skRig, config, wardrobe, clothSim, colliders);
  buildKarinShoes(skRig, wardrobe);
  buildKarinAccessories(skRig, headHolder, config, wardrobe, clothSim, colliders);

  root.scale.setScalar(config.heightScale);
  root.updateMatrixWorld(true);

  const clothWorldGroup = new THREE.Group();
  clothWorldGroup.name = `karin_cloth_${config.id}`;
  clothSim.attachAll(clothWorldGroup);

  const jointRig = mapHumanoidRigFromSkeleton(skRig);
  jointRig.leftEyelid = leftEyelid;
  jointRig.rightEyelid = rightEyelid;
  jointRig.heldHandbag = skRig.rightHand.getObjectByName('HeldHandbagPivot') ?? undefined;
  const pendantsA: THREE.Object3D[] = [];
  skRig.chest.traverse((o) => {
    if (o.name === 'NecklacePendantPivot') pendantsA.push(o);
  });
  skRig.neck.traverse((o) => {
    if (o.name === 'NecklacePendantPivot') pendantsA.push(o);
  });
  jointRig.necklacePendants = pendantsA;

  return {
    root,
    rig: jointRig,
    clips: [],
    isExternalModel: false,
    baseHeight: 1.72 * config.heightScale,
    hipRestY: skRig.hipRestY,
    hasWeapon: false,
    clothSim,
    clothWorldGroup,
    mouthStyle: config.mouthStyle,
  };
}

export async function buildStylizedAnimeCharacterWithVrm(
  rawConfig: KarinCharacterConfig,
  wardrobeOverride?: KarinWardrobeSelection,
  renderer?: THREE.WebGLRenderer,
): Promise<LoadedCharacterAsset> {
  const config = resolveCharacterConfig(rawConfig);
  const wardrobe: KarinWardrobeSelection =
    wardrobeOverride ?? config.wardrobe ?? DEFAULT_KARIN_WARDROBE;

  const root = new THREE.Group();
  root.name = `karin_char_${config.id}`;

  const skRig = createHumanoidSkeleton(root, config);
  const coverage = computeGarmentCoverage(wardrobe);

  const vrmAvatar = await buildVrmBaseAvatar(config, coverage, root, renderer);

  let headHolder: THREE.Group;
  let leftEyelid: THREE.Object3D | undefined;
  let rightEyelid: THREE.Object3D | undefined;

  if (vrmAvatar) {
    headHolder = new THREE.Group();
    headHolder.name = 'KarinVrmHeadHolder';
    headHolder.position.set(0, -0.014, 0.004);
    headHolder.scale.setScalar(config.headScale * 1.06);
    skRig.head.add(headHolder);
  } else {
    const materials = createCharacterMaterialSet(config);
    buildSculptedAnimeBody(root, skRig, config, materials, coverage);
    const sculptedHead = buildSculptedAnimeHead(skRig, config, materials);
    headHolder = sculptedHead.headHolder;
    leftEyelid = sculptedHead.leftEyelid;
    rightEyelid = sculptedHead.rightEyelid;
  }

  const clothSim = new ClothSimulationManager();
  const colliders = buildBodyColliders(skRig);

  buildKarinHair(headHolder, skRig, wardrobe, clothSim, colliders);
  buildKarinHat(headHolder, wardrobe, clothSim);
  buildKarinTop(skRig, config, wardrobe, clothSim, colliders);
  buildKarinBottom(skRig, config, wardrobe, clothSim, colliders);
  buildKarinShoes(skRig, wardrobe);
  buildKarinAccessories(skRig, headHolder, config, wardrobe, clothSim, colliders);

  root.scale.setScalar(config.heightScale);
  root.updateMatrixWorld(true);

  if (vrmAvatar) {
    const vrmRawHead = vrmAvatar.vrm.humanoid?.getRawBoneNode('head');
    if (vrmRawHead) {
      const anchor = new THREE.Object3D();
      anchor.name = 'KarinVrmHeadAnchor';
      const headWorldPos = new THREE.Vector3();
      const headWorldQuat = new THREE.Quaternion();
      const parentWorldQuat = new THREE.Quaternion();
      skRig.head.getWorldPosition(headWorldPos);
      skRig.head.getWorldQuaternion(headWorldQuat);
      vrmRawHead.worldToLocal(headWorldPos);
      vrmRawHead.getWorldQuaternion(parentWorldQuat).invert();
      anchor.position.copy(headWorldPos);
      anchor.quaternion.copy(parentWorldQuat).multiply(headWorldQuat);
      vrmRawHead.add(anchor);
      vrmAvatar.headAnchor = anchor;
      vrmAvatar.skHead = skRig.head;
    }
  }

  const clothWorldGroup = new THREE.Group();
  clothWorldGroup.name = `karin_cloth_${config.id}`;
  clothSim.attachAll(clothWorldGroup);

  const jointRig = mapHumanoidRigFromSkeleton(skRig);
  jointRig.leftEyelid = leftEyelid;
  jointRig.rightEyelid = rightEyelid;
  jointRig.heldHandbag = skRig.rightHand.getObjectByName('HeldHandbagPivot') ?? undefined;
  const pendantsB: THREE.Object3D[] = [];
  skRig.chest.traverse((o) => {
    if (o.name === 'NecklacePendantPivot') pendantsB.push(o);
  });
  skRig.neck.traverse((o) => {
    if (o.name === 'NecklacePendantPivot') pendantsB.push(o);
  });
  jointRig.necklacePendants = pendantsB;

  return {
    root,
    rig: jointRig,
    clips: [],
    isExternalModel: false,
    baseHeight: 1.72 * config.heightScale,
    hipRestY: skRig.hipRestY,
    hasWeapon: false,
    clothSim,
    clothWorldGroup,
    vrmAvatar: vrmAvatar ?? undefined,
    mouthStyle: config.mouthStyle,
  };
}

function findBoneByAliases(
  root: THREE.Object3D,
  aliases: string[],
): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (found) return;
    const name = obj.name.toLowerCase().replace(/[^a-z0-9_]/g, '');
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
  renderer?: THREE.WebGLRenderer,
): Promise<LoadedCharacterAsset> {
  if (config.customModelId) {
    try {
      const binary = await loadOfflineModelBinary(config.customModelId);
      if (binary) {
        await waitForMeshoptReady();
        const targetHeight = 1.72 * config.heightScale;
        const loader = new GLTFLoader();
        configureCompressedGltfLoader(loader, renderer);
        const gltf = await loader.parseAsync(binary, '');
        const modelRoot = new THREE.Group();
        const importedScene = gltf.scene;

        const box = new THREE.Box3().setFromObject(importedScene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const rawHeight = size.y > 0.05 ? size.y : 1.7;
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
          hips: findBoneByAliases(importedScene, ['hips', 'pelvis', 'mixamorighips']),
          spine: findBoneByAliases(importedScene, ['spine', 'mixamorigspine']),
          torso: findBoneByAliases(importedScene, ['chest', 'spine2', 'mixamorigspine2']),
          head: findBoneByAliases(importedScene, ['head', 'mixamorighead']),
          leftArm: findBoneByAliases(importedScene, ['leftupperarm', 'leftarm', 'mixamorigleftarm']),
          leftForearm: findBoneByAliases(importedScene, ['leftlowerarm', 'leftforearm', 'mixamorigleftforearm']),
          leftHand: findBoneByAliases(importedScene, ['lefthand', 'mixamoriglefthand']),
          rightArm: findBoneByAliases(importedScene, ['rightupperarm', 'rightarm', 'mixamorigrightarm']),
          rightForearm: findBoneByAliases(importedScene, ['rightlowerarm', 'rightforearm', 'mixamorigrightforearm']),
          rightHand: findBoneByAliases(importedScene, ['righthand', 'mixamorigrighthand']),
          leftLeg: findBoneByAliases(importedScene, ['leftupperleg', 'leftupleg', 'mixamorigleftupleg']),
          leftShin: findBoneByAliases(importedScene, ['leftlowerleg', 'leftleg', 'mixamorigleftleg']),
          leftFoot: findBoneByAliases(importedScene, ['leftfoot', 'mixamorigleftfoot']),
          rightLeg: findBoneByAliases(importedScene, ['rightupperleg', 'rightupleg', 'mixamorigrightupleg']),
          rightShin: findBoneByAliases(importedScene, ['rightlowerleg', 'rightleg', 'mixamorigrightleg']),
          rightFoot: findBoneByAliases(importedScene, ['rightfoot', 'mixamorigrightfoot']),
        };

        return {
          root: modelRoot,
          rig,
          clips: gltf.animations ?? [],
          isExternalModel: true,
          baseHeight: targetHeight,
          hipRestY: rig.hips ? rig.hips.position.y : 0,
          hasWeapon: false,
        };
      }
    } catch {
      // Fall back cleanly to our Karin procedural character builder
    }
  }

  return buildStylizedAnimeCharacterWithVrm(config, undefined, renderer);
}
