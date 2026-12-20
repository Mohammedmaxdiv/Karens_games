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
} from './wardrobeTopsBottoms';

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
    // Torso cylinder (2cm+ clearance)
    {
      type: 'cylinder',
      anchor: skRig.chest,
      localOffset: new THREE.Vector3(0, -0.04, 0),
      radius: 0.145,
      halfHeight: 0.24,
    },
    // Hips / pelvis collider
    {
      type: 'cylinder',
      anchor: skRig.hips,
      localOffset: new THREE.Vector3(0, 0.02, 0),
      radius: 0.148,
      halfHeight: 0.14,
    },
    // Upper thighs
    {
      type: 'cylinder',
      anchor: skRig.leftUpperLeg,
      localOffset: new THREE.Vector3(0, -0.22, 0),
      radius: 0.088,
      halfHeight: 0.24,
    },
    {
      type: 'cylinder',
      anchor: skRig.rightUpperLeg,
      localOffset: new THREE.Vector3(0, -0.22, 0),
      radius: 0.088,
      halfHeight: 0.24,
    },
    // Lower calves
    {
      type: 'cylinder',
      anchor: skRig.leftLowerLeg,
      localOffset: new THREE.Vector3(0, -0.2, 0),
      radius: 0.072,
      halfHeight: 0.22,
    },
    {
      type: 'cylinder',
      anchor: skRig.rightLowerLeg,
      localOffset: new THREE.Vector3(0, -0.2, 0),
      radius: 0.072,
      halfHeight: 0.22,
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

  buildSculptedAnimeBody(root, skRig, config, materials);
  const headHolder = buildSculptedAnimeHead(skRig, config, materials);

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
): Promise<LoadedCharacterAsset> {
  if (config.customModelId) {
    try {
      const binary = await loadOfflineModelBinary(config.customModelId);
      if (binary) {
        const targetHeight = 1.72 * config.heightScale;
        const loader = new GLTFLoader();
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

  return buildStylizedAnimeCharacter(config);
}
