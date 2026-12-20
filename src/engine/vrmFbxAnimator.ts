/**
 * Real Mixamo FBX Animation Loader & Retargeter for @pixiv/three-vrm v3.x
 * Ported from M3-org/CharacterStudio `src/library/loadMixamoAnimation.js` & `VRMRigMapMixamo.js`.
 */
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';

export interface StudioAnimationItem {
  id: string;
  labelAr: string;
  labelEn: string;
  url: string | null;
}

export const STUDIO_ANIMATIONS: StudioAnimationItem[] = [
  {
    id: 'tpose',
    labelAr: 'وقفة قياسية',
    labelEn: 'T-Pose',
    url: '/character-studio/loot-assets/animations/1_T-Pose.fbx',
  },
  {
    id: 'idle',
    labelAr: 'وقوف طبيعي',
    labelEn: 'Idle',
    url: '/character-studio/loot-assets/animations/2_Idle.fbx',
  },
  {
    id: 'walking',
    labelAr: 'مشي',
    labelEn: 'Walking',
    url: '/character-studio/loot-assets/animations/3_Walking.fbx',
  },
  {
    id: 'waving',
    labelAr: 'تلويح',
    labelEn: 'Waving',
    url: '/character-studio/loot-assets/animations/4_Waving.fbx',
  },
];

const MIXAMO_VRM_RIG_MAP: Record<string, VRMHumanBoneName> = {
  mixamorigHips: 'hips',
  mixamorigSpine: 'spine',
  mixamorigSpine1: 'chest',
  mixamorigSpine2: 'upperChest',
  mixamorigNeck: 'neck',
  mixamorigHead: 'head',
  mixamorigLeftShoulder: 'leftShoulder',
  mixamorigLeftArm: 'leftUpperArm',
  mixamorigLeftForeArm: 'leftLowerArm',
  mixamorigLeftHand: 'leftHand',
  mixamorigLeftHandThumb1: 'leftThumbMetacarpal',
  mixamorigLeftHandThumb2: 'leftThumbProximal',
  mixamorigLeftHandThumb3: 'leftThumbDistal',
  mixamorigLeftHandIndex1: 'leftIndexProximal',
  mixamorigLeftHandIndex2: 'leftIndexIntermediate',
  mixamorigLeftHandIndex3: 'leftIndexDistal',
  mixamorigLeftHandMiddle1: 'leftMiddleProximal',
  mixamorigLeftHandMiddle2: 'leftMiddleIntermediate',
  mixamorigLeftHandMiddle3: 'leftMiddleDistal',
  mixamorigLeftHandRing1: 'leftRingProximal',
  mixamorigLeftHandRing2: 'leftRingIntermediate',
  mixamorigLeftHandRing3: 'leftRingDistal',
  mixamorigLeftHandPinky1: 'leftLittleProximal',
  mixamorigLeftHandPinky2: 'leftLittleIntermediate',
  mixamorigLeftHandPinky3: 'leftLittleDistal',
  mixamorigRightShoulder: 'rightShoulder',
  mixamorigRightArm: 'rightUpperArm',
  mixamorigRightForeArm: 'rightLowerArm',
  mixamorigRightHand: 'rightHand',
  mixamorigRightHandPinky1: 'rightLittleProximal',
  mixamorigRightHandPinky2: 'rightLittleIntermediate',
  mixamorigRightHandPinky3: 'rightLittleDistal',
  mixamorigRightHandRing1: 'rightRingProximal',
  mixamorigRightHandRing2: 'rightRingIntermediate',
  mixamorigRightHandRing3: 'rightRingDistal',
  mixamorigRightHandMiddle1: 'rightMiddleProximal',
  mixamorigRightHandMiddle2: 'rightMiddleIntermediate',
  mixamorigRightHandMiddle3: 'rightMiddleDistal',
  mixamorigRightHandIndex1: 'rightIndexProximal',
  mixamorigRightHandIndex2: 'rightIndexIntermediate',
  mixamorigRightHandIndex3: 'rightIndexDistal',
  mixamorigRightHandThumb1: 'rightThumbMetacarpal',
  mixamorigRightHandThumb2: 'rightThumbProximal',
  mixamorigRightHandThumb3: 'rightThumbDistal',
  mixamorigLeftUpLeg: 'leftUpperLeg',
  mixamorigLeftLeg: 'leftLowerLeg',
  mixamorigLeftFoot: 'leftFoot',
  mixamorigLeftToeBase: 'leftToes',
  mixamorigRightUpLeg: 'rightUpperLeg',
  mixamorigRightLeg: 'rightLowerLeg',
  mixamorigRightFoot: 'rightFoot',
  mixamorigRightToeBase: 'rightToes',
};

const fbxCache = new Map<string, Promise<THREE.Group>>();
const fbxLoader = new FBXLoader();

function loadFbxAsset(url: string): Promise<THREE.Group> {
  let pending = fbxCache.get(url);
  if (!pending) {
    pending = fbxLoader.loadAsync(url);
    fbxCache.set(url, pending);
  }
  return pending;
}

const _restInv = new THREE.Quaternion();
const _parentRestWorld = new THREE.Quaternion();
const _quatA = new THREE.Quaternion();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

export async function loadRetargetedMixamoClip(
  url: string,
  vrm: VRM,
  excludeNeckAndSpine = false,
): Promise<THREE.AnimationClip | null> {
  try {
    const fbx = await loadFbxAsset(url);
    const clip =
      THREE.AnimationClip.findByName(fbx.animations, 'mixamo.com') ??
      fbx.animations[0];
    if (!clip) return null;

    const motionHipsNode = fbx.getObjectByName('mixamorigHips');
    const vrmHipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
    if (!motionHipsNode || !vrmHipsNode) return null;

    const motionHipsHeight = Math.abs(motionHipsNode.position.y) || 1;
    vrm.scene.updateMatrixWorld(true);
    const vrmHipsY = vrmHipsNode.getWorldPosition(_vecA).y;
    const vrmRootY = vrm.scene.getWorldPosition(_vecB).y;
    const vrmHipsHeight = Math.abs(vrmHipsY - vrmRootY) || 1;
    const hipsPositionScale = vrmHipsHeight / motionHipsHeight;
    const isVrm0 = vrm.meta?.metaVersion === '0';

    const tracks: THREE.KeyframeTrack[] = [];

    for (const origTrack of clip.tracks) {
      const [mixamoRigName, propertyName] = origTrack.name.split('.');
      const vrmBoneName = MIXAMO_VRM_RIG_MAP[mixamoRigName];
      if (!vrmBoneName) continue;

      if (excludeNeckAndSpine && (vrmBoneName === 'neck' || vrmBoneName === 'head')) {
        continue;
      }

      const vrmNode = vrm.humanoid?.getNormalizedBoneNode(vrmBoneName);
      const mixamoRigNode = fbx.getObjectByName(mixamoRigName);
      if (!vrmNode || !mixamoRigNode || !mixamoRigNode.parent) continue;

      const vrmNodeName = vrmNode.name;
      if (!vrmNodeName) continue;

      mixamoRigNode.getWorldQuaternion(_restInv).invert();
      mixamoRigNode.parent.getWorldQuaternion(_parentRestWorld);

      if (origTrack instanceof THREE.QuaternionKeyframeTrack) {
        const nextValues = new Float32Array(origTrack.values.length);
        for (let i = 0; i < origTrack.values.length; i += 4) {
          _quatA.fromArray(origTrack.values, i);
          _quatA.premultiply(_parentRestWorld).multiply(_restInv);
          if (isVrm0) {
            _quatA.x = -_quatA.x;
            _quatA.z = -_quatA.z;
          }
          nextValues[i] = _quatA.x;
          nextValues[i + 1] = _quatA.y;
          nextValues[i + 2] = _quatA.z;
          nextValues[i + 3] = _quatA.w;
        }
        tracks.push(
          new THREE.QuaternionKeyframeTrack(
            `${vrmNodeName}.${propertyName}`,
            origTrack.times.slice(),
            nextValues,
          ),
        );
      } else if (
        origTrack instanceof THREE.VectorKeyframeTrack &&
        vrmBoneName === 'hips'
      ) {
        // Keep hips anchored at normalized rest height; only apply relative Y breathing/step delta
        // so different Mixamo FBX rigs never sink or float the VRM avatar off the pedestal.
        const restPos = vrmHipsNode.position;
        const firstY = origTrack.values.length >= 2 ? origTrack.values[1] : 0;
        const nextValues = new Float32Array(origTrack.values.length);
        for (let i = 0; i < origTrack.values.length; i += 3) {
          const deltaY = THREE.MathUtils.clamp(
            (origTrack.values[i + 1] - firstY) * hipsPositionScale,
            -0.08,
            0.08,
          );
          nextValues[i] = restPos.x;
          nextValues[i + 1] = restPos.y + deltaY;
          nextValues[i + 2] = restPos.z;
        }
        tracks.push(
          new THREE.VectorKeyframeTrack(
            `${vrmNodeName}.${propertyName}`,
            origTrack.times.slice(),
            nextValues,
          ),
        );
      }
    }

    if (tracks.length === 0) return null;
    return new THREE.AnimationClip(clip.name || 'mixamoVrm', clip.duration, tracks);
  } catch {
    return null;
  }
}
