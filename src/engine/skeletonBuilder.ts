import * as THREE from 'three';
import type { ResolvedCharacterConfig } from '../data/characterSystem';

export interface HumanoidSkeletonRig {
  skeleton: THREE.Skeleton;
  bones: THREE.Bone[];
  boneIndex: Record<string, number>;
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  neck: THREE.Bone;
  head: THREE.Bone;
  hairBackRoot: THREE.Bone;
  leftShoulder: THREE.Bone;
  leftUpperArm: THREE.Bone;
  leftLowerArm: THREE.Bone;
  leftHand: THREE.Bone;
  leftFingers: THREE.Bone[][];
  rightShoulder: THREE.Bone;
  rightUpperArm: THREE.Bone;
  rightLowerArm: THREE.Bone;
  rightHand: THREE.Bone;
  rightFingers: THREE.Bone[][];
  leftUpperLeg: THREE.Bone;
  leftLowerLeg: THREE.Bone;
  leftFoot: THREE.Bone;
  leftToe: THREE.Bone;
  rightUpperLeg: THREE.Bone;
  rightLowerLeg: THREE.Bone;
  rightFoot: THREE.Bone;
  rightToe: THREE.Bone;
  capeRoot: THREE.Bone;
  capeMid: THREE.Bone;
  skirtFront: THREE.Bone;
  skirtBack: THREE.Bone;
  skirtLeft: THREE.Bone;
  skirtRight: THREE.Bone;
  hipRestY: number;
  shoulderX: number;
  upperArmX: number;
  hipJointX: number;
}

export function createHumanoidSkeleton(
  root: THREE.Group,
  config: ResolvedCharacterConfig,
): HumanoidSkeletonRig {
  const bones: THREE.Bone[] = [];
  const boneIndex: Record<string, number> = {};

  const makeBone = (
    name: string,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
  ): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    boneIndex[name] = bones.length;
    bones.push(b);
    return b;
  };

  const hipRestY = 0.89;
  const shoulderW = config.shoulderWidth;
  const hipW = config.hipWidth;

  const hips = makeBone('Hips', root, 0, hipRestY, 0);
  const spine = makeBone('Spine', hips, 0, 0.11, 0);
  const chest = makeBone('Chest', spine, 0, 0.18, 0);
  const neck = makeBone('Neck', chest, 0, 0.21, 0);
  const head = makeBone('Head', neck, 0, 0.085, 0);
  const hairBackRoot = makeBone('HairBackRoot', head, 0, 0.09, -0.07);

  // Arms (+X is character's left, -X is character's right facing +Z)
  const shoulderX = 0.068 * shoulderW;
  const upperArmX = 0.118 * shoulderW;

  const buildArmChain = (side: 1 | -1, prefix: 'Left' | 'Right') => {
    const shoulder = makeBone(`${prefix}Shoulder`, chest, side * shoulderX, 0.165, 0);
    const upperArm = makeBone(`${prefix}UpperArm`, shoulder, side * upperArmX, -0.015, 0);
    const lowerArm = makeBone(`${prefix}LowerArm`, upperArm, 0, -0.245, 0);
    const hand = makeBone(`${prefix}Hand`, lowerArm, 0, -0.225, 0);

    // 5 articulated fingers per hand (Thumb, Index, Middle, Ring, Pinky)
    const fingerSpecs: Array<{ name: string; x: number; y: number; z: number; segLen: number }> = [
      { name: 'Thumb', x: -side * 0.008, y: -0.024, z: 0.028, segLen: 0.024 },
      { name: 'Index', x: -side * 0.004, y: -0.074, z: 0.024, segLen: 0.028 },
      { name: 'Middle', x: 0, y: -0.078, z: 0.008, segLen: 0.031 },
      { name: 'Ring', x: 0, y: -0.075, z: -0.009, segLen: 0.028 },
      { name: 'Pinky', x: side * 0.003, y: -0.069, z: -0.024, segLen: 0.022 },
    ];

    const fingers: THREE.Bone[][] = fingerSpecs.map((f) => {
      const b1 = makeBone(`${prefix}Hand${f.name}1`, hand, f.x, f.y, f.z);
      const b2 = makeBone(`${prefix}Hand${f.name}2`, b1, 0, -f.segLen, 0);
      return [b1, b2];
    });

    return { shoulder, upperArm, lowerArm, hand, fingers };
  };

  const leftArmChain = buildArmChain(1, 'Left');
  const rightArmChain = buildArmChain(-1, 'Right');

  // Legs
  const hipJointX = 0.088 * hipW;
  const buildLegChain = (side: 1 | -1, prefix: 'Left' | 'Right') => {
    const upperLeg = makeBone(`${prefix}UpperLeg`, hips, side * hipJointX, -0.04, 0);
    const lowerLeg = makeBone(`${prefix}LowerLeg`, upperLeg, 0, -0.415, 0);
    const foot = makeBone(`${prefix}Foot`, lowerLeg, 0, -0.385, 0);
    const toe = makeBone(`${prefix}Toe`, foot, 0, -0.048, 0.088);
    return { upperLeg, lowerLeg, foot, toe };
  };

  const leftLegChain = buildLegChain(1, 'Left');
  const rightLegChain = buildLegChain(-1, 'Right');

  // Secondary cloth/cape/skirt deformation bones (prevent clipping on run/jump/sit)
  const capeRoot = makeBone('CapeRoot', chest, 0, 0.18, -0.105);
  const capeMid = makeBone('CapeMid', capeRoot, 0, -0.34, -0.02);

  const skirtFront = makeBone('SkirtFront', hips, 0, -0.01, 0.095);
  const skirtBack = makeBone('SkirtBack', hips, 0, -0.01, -0.095);
  const skirtLeft = makeBone('SkirtLeft', hips, 0.125 * hipW, -0.01, 0);
  const skirtRight = makeBone('SkirtRight', hips, -0.125 * hipW, -0.01, 0);

  // Capture clean bind pose matrices
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skeleton.calculateInverses();

  return {
    skeleton,
    bones,
    boneIndex,
    hips,
    spine,
    chest,
    neck,
    head,
    hairBackRoot,
    leftShoulder: leftArmChain.shoulder,
    leftUpperArm: leftArmChain.upperArm,
    leftLowerArm: leftArmChain.lowerArm,
    leftHand: leftArmChain.hand,
    leftFingers: leftArmChain.fingers,
    rightShoulder: rightArmChain.shoulder,
    rightUpperArm: rightArmChain.upperArm,
    rightLowerArm: rightArmChain.lowerArm,
    rightHand: rightArmChain.hand,
    rightFingers: rightArmChain.fingers,
    leftUpperLeg: leftLegChain.upperLeg,
    leftLowerLeg: leftLegChain.lowerLeg,
    leftFoot: leftLegChain.foot,
    leftToe: leftLegChain.toe,
    rightUpperLeg: rightLegChain.upperLeg,
    rightLowerLeg: rightLegChain.lowerLeg,
    rightFoot: rightLegChain.foot,
    rightToe: rightLegChain.toe,
    capeRoot,
    capeMid,
    skirtFront,
    skirtBack,
    skirtLeft,
    skirtRight,
    hipRestY,
    shoulderX,
    upperArmX,
    hipJointX,
  };
}

export function bindMeshToSkeleton(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  rig: HumanoidSkeletonRig,
  castShadow = true,
): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.bind(rig.skeleton);
  return mesh;
}
