import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { VRM } from '@pixiv/three-vrm';
import {
  loadOfflineModelBinary,
  resolveCharacterConfig,
  type KarinCharacterConfig,
} from '../data/characterSystem';
import {
  buildLayeredAnimeHair,
  buildSculptedAnimeBody,
  buildSculptedAnimeHead,
} from './animeMeshSculptor';
import { buildModularOutfitAndGear } from './modularClothingBuilder';
import { createCharacterMaterialSet } from './proceduralTextures';
import {
  createHumanoidSkeleton,
  type HumanoidSkeletonRig,
} from './skeletonBuilder';
import {
  parseVrmBinary,
  VrmExpressionController,
  type VrmMaterialInfo,
} from './vrmStudioManager';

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
  vrm?: VRM;
  vrmExpression?: VrmExpressionController;
  vrmMaterials?: VrmMaterialInfo[];
  vrmMetaName?: string;
}

function mapHumanoidRigFromSkeleton(
  skRig: HumanoidSkeletonRig,
  capeOrScarf?: THREE.Object3D,
  auraRing?: THREE.Object3D,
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
    capeOrScarf,
    hairBack: skRig.hairBackRoot,
    auraRing,
    skirtFront: skRig.skirtFront,
    skirtBack: skRig.skirtBack,
    skirtLeft: skRig.skirtLeft,
    skirtRight: skRig.skirtRight,
    skeleton: skRig.skeleton,
  };
}

export function buildStylizedAnimeCharacter(
  rawConfig: KarinCharacterConfig,
): LoadedCharacterAsset {
  const config = resolveCharacterConfig(rawConfig);
  const root = new THREE.Group();
  root.name = `karin_char_${config.id}`;

  const materials = createCharacterMaterialSet(config);
  const skRig = createHumanoidSkeleton(root, config);

  buildSculptedAnimeBody(root, skRig, config, materials);
  const headHolder = buildSculptedAnimeHead(skRig, config, materials);
  buildLayeredAnimeHair(headHolder, skRig, config, materials);
  const gearRefs = buildModularOutfitAndGear(root, skRig, headHolder, config, materials);

  root.scale.setScalar(config.heightScale);

  const jointRig = mapHumanoidRigFromSkeleton(
    skRig,
    gearRefs.capeOrScarf,
    gearRefs.auraRing,
  );

  return {
    root,
    rig: jointRig,
    clips: [],
    isExternalModel: false,
    baseHeight: 1.72 * config.heightScale,
    hipRestY: skRig.hipRestY,
    hasWeapon: config.weaponStyle !== 'none',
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

        // First try real @pixiv/three-vrm parser (CharacterStudio pipeline)
        try {
          const vrmLoaded = await parseVrmBinary(binary.slice(0), targetHeight);
          const hum = vrmLoaded.vrm.humanoid;
          const getBone = (name: Parameters<NonNullable<typeof hum>['getNormalizedBoneNode']>[0]) =>
            hum?.getNormalizedBoneNode(name) ?? undefined;

          const rig: Partial<CharacterJointRig> = {
            hips: getBone('hips'),
            spine: getBone('spine'),
            torso: getBone('chest') ?? getBone('upperChest'),
            head: getBone('head'),
            leftShoulder: getBone('leftShoulder'),
            leftArm: getBone('leftUpperArm'),
            leftForearm: getBone('leftLowerArm'),
            leftHand: getBone('leftHand'),
            rightShoulder: getBone('rightShoulder'),
            rightArm: getBone('rightUpperArm'),
            rightForearm: getBone('rightLowerArm'),
            rightHand: getBone('rightHand'),
            leftLeg: getBone('leftUpperLeg'),
            leftShin: getBone('leftLowerLeg'),
            leftFoot: getBone('leftFoot'),
            rightLeg: getBone('rightUpperLeg'),
            rightShin: getBone('rightLowerLeg'),
            rightFoot: getBone('rightFoot'),
          };

          const vrmExpression = new VrmExpressionController(vrmLoaded.vrm);
          return {
            root: vrmLoaded.root,
            rig,
            clips: [],
            isExternalModel: true,
            baseHeight: targetHeight,
            hipRestY: rig.hips ? rig.hips.position.y : 0,
            hasWeapon: false,
            vrm: vrmLoaded.vrm,
            vrmExpression,
            vrmMaterials: vrmLoaded.materials,
            vrmMetaName: vrmLoaded.metaName,
          };
        } catch {
          // Not a VRM file — fall through to standard GLB/GLTF loader
        }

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
          hips: findBoneByAliases(importedScene, ['hips', 'jbipchips', 'pelvis', 'mixamorig:hips', 'mixamorighips']),
          spine: findBoneByAliases(importedScene, ['spine', 'jbipcspine', 'mixamorigspine']),
          torso: findBoneByAliases(importedScene, ['chest', 'spine2', 'jbipcchest', 'mixamorigspine2']),
          head: findBoneByAliases(importedScene, ['head', 'jbipchead', 'mixamorighead']),
          leftArm: findBoneByAliases(importedScene, ['leftupperarm', 'leftarm', 'jbip_l_upperarm', 'jbiplupperarm', 'mixamorigleftarm']),
          leftForearm: findBoneByAliases(importedScene, ['leftlowerarm', 'leftforearm', 'jbipllowerarm', 'mixamorigleftforearm']),
          leftHand: findBoneByAliases(importedScene, ['lefthand', 'jbiplhand', 'mixamoriglefthand']),
          rightArm: findBoneByAliases(importedScene, ['rightupperarm', 'rightarm', 'jbiprupperarm', 'mixamorigrightarm']),
          rightForearm: findBoneByAliases(importedScene, ['rightlowerarm', 'rightforearm', 'jbiprlowerarm', 'mixamorigrightforearm']),
          rightHand: findBoneByAliases(importedScene, ['righthand', 'jbiprhand', 'mixamorigrighthand']),
          leftLeg: findBoneByAliases(importedScene, ['leftupperleg', 'leftupleg', 'jbiplupperleg', 'mixamorigleftupleg']),
          leftShin: findBoneByAliases(importedScene, ['leftlowerleg', 'leftleg', 'jbipllowerleg', 'mixamorigleftleg']),
          leftFoot: findBoneByAliases(importedScene, ['leftfoot', 'jbiplfoot', 'mixamorigleftfoot']),
          rightLeg: findBoneByAliases(importedScene, ['rightupperleg', 'rightupleg', 'jbiprupperleg', 'mixamorigrightupleg']),
          rightShin: findBoneByAliases(importedScene, ['rightlowerleg', 'rightleg', 'jbiprlowerleg', 'mixamorigrightleg']),
          rightFoot: findBoneByAliases(importedScene, ['rightfoot', 'jbiprfoot', 'mixamorigrightfoot']),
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
      // Fall back gracefully to stylized KARINS character rig
    }
  }

  return buildStylizedAnimeCharacter(config);
}
