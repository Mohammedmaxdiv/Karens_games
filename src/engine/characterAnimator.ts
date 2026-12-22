import * as THREE from 'three';
import type { LoadedCharacterAsset } from './characterBuilder';
import { syncKarinVrmPose } from './vrmBaseAvatar';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'land'
  | 'sit'
  | 'crouch'
  | 'wave';

interface ClipMap {
  idle?: THREE.AnimationAction;
  walk?: THREE.AnimationAction;
  run?: THREE.AnimationAction;
  jump?: THREE.AnimationAction;
  land?: THREE.AnimationAction;
  sit?: THREE.AnimationAction;
  crouch?: THREE.AnimationAction;
  wave?: THREE.AnimationAction;
}

export class CharacterAnimator {
  private readonly asset: LoadedCharacterAsset;
  private readonly mixer: THREE.AnimationMixer | null = null;
  private readonly clipMap: ClipMap = {};
  private currentAction: THREE.AnimationAction | null = null;
  private hasClipAnimation = false;

  private state: CharacterAnimState = 'idle';
  private phase = 0;
  private landTimer = 0;

  // Smoothed joint angles for Skeleton / Procedural rig
  private curHipY = 0;
  private curSpineX = 0;
  private curTorsoX = 0;
  private curTorsoY = 0;
  private curHeadX = 0;
  private curHeadY = 0;
  private curLeftArmX = 0;
  private curLeftArmZ = 0.12;
  private curLeftForeX = -0.22;
  private curRightArmX = 0;
  private curRightArmZ = -0.12;
  private curRightForeX = -0.22;
  private curLeftLegX = 0;
  private curLeftShinX = 0;
  private curLeftFootX = 0;
  private curRightLegX = 0;
  private curRightShinX = 0;
  private curRightFootX = 0;
  private curCapeX = 0.1;
  private curLeftFingerCurl = 0.22;
  private curRightFingerCurl = 0.28;
  private blinkWait = 2.8;
  private blinkProgress = -1;

  // Anti-clipping cloth flare angles
  private curSkirtFrontX = -0.04;
  private curSkirtBackX = 0.04;
  private curSkirtSideZ = 0.03;

  constructor(asset: LoadedCharacterAsset) {
    this.asset = asset;
    this.curHipY = asset.hipRestY;

    if (asset.clips.length > 0) {
      this.mixer = new THREE.AnimationMixer(asset.root);
      const findClip = (patterns: RegExp[]): THREE.AnimationClip | undefined => {
        for (const p of patterns) {
          const hit = asset.clips.find((c) => p.test(c.name));
          if (hit) return hit;
        }
        return undefined;
      };

      const idleClip = findClip([/idle/i, /stand/i, /breath/i]) ?? asset.clips[0];
      const walkClip = findClip([/walk/i, /move/i]);
      const runClip = findClip([/run/i, /sprint/i, /dash/i]);
      const jumpClip = findClip([/jump/i, /air/i, /leap/i]);
      const landClip = findClip([/land/i, /fall/i]);
      const sitClip = findClip([/sit/i, /chair/i]);
      const crouchClip = findClip([/crouch/i, /sneak/i, /duck/i]);

      if (idleClip) {
        this.clipMap.idle = this.mixer.clipAction(idleClip);
        this.hasClipAnimation = true;
      }
      this.clipMap.walk = walkClip
        ? this.mixer.clipAction(walkClip)
        : this.clipMap.idle;
      this.clipMap.run = runClip
        ? this.mixer.clipAction(runClip)
        : walkClip
          ? this.mixer.clipAction(walkClip)
          : this.clipMap.idle;
      if (jumpClip) {
        this.clipMap.jump = this.mixer.clipAction(jumpClip);
        this.clipMap.jump.setLoop(THREE.LoopOnce, 1);
        this.clipMap.jump.clampWhenFinished = true;
      }
      if (landClip) {
        this.clipMap.land = this.mixer.clipAction(landClip);
        this.clipMap.land.setLoop(THREE.LoopOnce, 1);
        this.clipMap.land.clampWhenFinished = true;
      }
      if (sitClip) {
        this.clipMap.sit = this.mixer.clipAction(sitClip);
      }
      if (crouchClip) {
        this.clipMap.crouch = this.mixer.clipAction(crouchClip);
      }

      if (this.clipMap.idle) {
        this.clipMap.idle.play();
        this.currentAction = this.clipMap.idle;
      }
    }
  }

  public getState(): CharacterAnimState {
    return this.state;
  }

  public triggerLanding(): void {
    this.landTimer = 0.22;
    this.setState('land');
  }

  public setState(next: CharacterAnimState): void {
    if (next === this.state) return;
    this.state = next;

    if (this.hasClipAnimation && this.mixer) {
      const targetAction = this.clipMap[next] ?? this.clipMap.idle ?? null;
      if (targetAction) {
        if (next === 'run' && targetAction === this.clipMap.walk) {
          targetAction.timeScale = 1.45;
        } else {
          targetAction.timeScale = 1;
        }

        if (targetAction !== this.currentAction) {
          targetAction.reset().fadeIn(0.16).play();
          if (this.currentAction) {
            this.currentAction.fadeOut(0.16);
          }
          this.currentAction = targetAction;
        }
      }
    }
  }

  public update(dt: number, horizontalSpeed = 0, verticalVelocity = 0): void {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    if (this.landTimer > 0) {
      this.landTimer = Math.max(0, this.landTimer - safeDt);
      if (this.landTimer === 0 && this.state === 'land') {
        this.setState(
          horizontalSpeed > 4.2 ? 'run' : horizontalSpeed > 0.25 ? 'walk' : 'idle',
        );
      }
    }

    if (this.asset.rig.auraRing) {
      this.asset.rig.auraRing.rotation.z += safeDt * 1.35;
      this.asset.rig.auraRing.rotation.y += safeDt * 0.65;
    }

    if (this.hasClipAnimation && this.mixer) {
      this.mixer.update(safeDt);
      if (this.state === 'land' && !this.clipMap.land) {
        this.asset.root.scale.y = THREE.MathUtils.damp(
          this.asset.root.scale.y,
          0.92 * (this.asset.baseHeight / 1.72),
          18,
          safeDt,
        );
      } else {
        const targetY = this.asset.baseHeight / 1.72;
        this.asset.root.scale.y = THREE.MathUtils.damp(
          this.asset.root.scale.y,
          targetY,
          14,
          safeDt,
        );
      }
      return;
    }

    const { rig, hipRestY, isExternalModel, hasWeapon } = this.asset;
    const speedFactor =
      this.state === 'run'
        ? 15.8
        : this.state === 'walk'
          ? 7.2
          : this.state === 'crouch'
            ? 2.2
            : 2.0;
    this.phase += safeDt * speedFactor;

    let tgtSpineX = 0;
    let tgtTorsoX = 0;
    let tgtTorsoY = 0;
    let tgtHeadX = 0;
    let tgtHeadY = 0;
    let tgtLeftArmX = 0;
    let tgtLeftArmZ = 0.12;
    let tgtLeftForeX = -0.22;
    let tgtRightArmX = 0;
    let tgtRightArmZ = -0.12;
    let tgtRightForeX = -0.22;
    let tgtLeftLegX = 0;
    let tgtLeftShinX = 0;
    let tgtRightLegX = 0;
    let tgtRightShinX = 0;
    let tgtCapeX = 0.1;
    let tgtLeftFingerCurl = hasWeapon ? 0.72 : 0.22;
    let tgtRightFingerCurl = hasWeapon ? 0.72 : 0.25;
    let overrideHipY: number | null = null;

    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);

    if (this.state === 'idle') {
      const breath = Math.sin(this.phase * 0.85);
      tgtSpineX = 0.015;
      tgtTorsoX = 0.015 + breath * 0.014;
      tgtTorsoY = 0.05 + breath * 0.015;
      tgtHeadX = -0.02 - breath * 0.01;
      tgtHeadY = -0.04 + Math.sin(this.phase * 0.42) * 0.075;
      // Right arm slightly away from body with bent elbow & relaxed fingers
      tgtRightArmZ = (rig.heldHandbag ? -0.34 : -0.32) - breath * 0.014;
      tgtRightArmX = -0.1 + breath * 0.016;
      tgtRightForeX = (rig.heldHandbag ? -0.46 : -0.62) + breath * 0.03;
      tgtRightFingerCurl = hasWeapon || rig.heldHandbag ? 0.78 : 0.28;
      // Left arm very slightly away from body with LESS bent elbow & relaxed fingers
      tgtLeftArmZ = 0.16 + breath * 0.012;
      tgtLeftArmX = 0.02 - breath * 0.014;
      tgtLeftForeX = -0.2 + breath * 0.02;
      tgtLeftFingerCurl = hasWeapon ? 0.76 : 0.22;
      // Left leg slightly forward, right leg relaxed behind
      tgtLeftLegX = -0.19;
      tgtLeftShinX = 0.21;
      tgtRightLegX = 0.08;
      tgtRightShinX = 0.04;
      tgtCapeX = 0.085 + breath * 0.035;
    } else if (this.state === 'walk') {
      const stride = 0.54;
      tgtSpineX = 0.04;
      tgtTorsoX = 0.05;
      tgtTorsoY = -s * 0.08;
      tgtHeadX = -0.06;
      tgtLeftLegX = s * stride;
      tgtRightLegX = -s * stride;
      tgtLeftShinX = Math.max(0.05, -c * 0.56);
      tgtRightShinX = Math.max(0.05, c * 0.56);
      tgtLeftArmX = -s * 0.42;
      tgtRightArmX = s * 0.42;
      tgtLeftForeX = -0.32 - Math.max(0, -s) * 0.18;
      tgtRightForeX = -0.32 - Math.max(0, s) * 0.18;
      tgtLeftArmZ = 0.13;
      tgtRightArmZ = -0.13;
      tgtCapeX = 0.26 + Math.sin(this.phase * 2) * 0.05;
      tgtLeftFingerCurl = hasWeapon ? 0.8 : 0.36;
      tgtRightFingerCurl = hasWeapon ? 0.8 : 0.36;
    } else if (this.state === 'run') {
      // Athletic sprint cycle: high knee drive, brisk heel kick, flight bounce & fast arm pump
      const sL = s;
      const cL = c;
      const sR = -s;
      const cR = -c;

      const stride = 1.04;
      tgtSpineX = 0.16;
      tgtTorsoX = 0.19;
      tgtTorsoY = -s * 0.22;
      tgtHeadX = -0.22;
      tgtHeadY = s * 0.1;

      // Thighs drive forward strongly (-X) and push far back (+X)
      tgtLeftLegX = -0.06 + sL * stride;
      tgtRightLegX = -0.06 + sR * stride;

      // Asymmetric knee flexion: deep heel-kick tuck on forward swing (-c), firm extension at strike
      const leftSwing = Math.max(0, -cL);
      const leftPush = Math.max(0, sL);
      const rightSwing = Math.max(0, -cR);
      const rightPush = Math.max(0, sR);
      tgtLeftShinX = Math.min(1.48, 0.12 + Math.pow(leftSwing, 0.85) * 1.28 + leftPush * 0.26);
      tgtRightShinX = Math.min(1.48, 0.12 + Math.pow(rightSwing, 0.85) * 1.28 + rightPush * 0.26);

      // Faster, higher-amplitude opposite arm pump with dynamic ~90° elbow curl
      tgtLeftArmX = -0.08 - s * 1.18;
      tgtRightArmX = -0.08 + s * 1.18;
      tgtLeftForeX = -1.32 - Math.max(0, s) * 0.42 + Math.max(0, -s) * 0.2;
      tgtRightForeX = -1.32 - Math.max(0, -s) * 0.42 + Math.max(0, s) * 0.2;
      tgtLeftArmZ = 0.22;
      tgtRightArmZ = -0.22;
      tgtCapeX = 0.72 + Math.sin(this.phase * 2) * 0.14;
      tgtLeftFingerCurl = hasWeapon ? 0.88 : 0.78;
      tgtRightFingerCurl = hasWeapon ? 0.88 : 0.78;
    } else if (this.state === 'jump') {
      const rising = verticalVelocity >= 0;
      overrideHipY = hipRestY + 0.05;
      tgtSpineX = rising ? -0.04 : 0.08;
      tgtTorsoX = rising ? -0.04 : 0.1;
      tgtHeadX = rising ? -0.08 : 0.06;
      tgtLeftLegX = rising ? -0.52 : -0.28;
      tgtLeftShinX = rising ? 0.78 : 0.44;
      tgtRightLegX = rising ? 0.22 : -0.14;
      tgtRightShinX = rising ? 0.36 : 0.26;
      tgtLeftArmX = rising ? -1.05 : -0.5;
      tgtRightArmX = rising ? -1.05 : -0.5;
      tgtLeftArmZ = 0.44;
      tgtRightArmZ = -0.44;
      tgtLeftForeX = -0.35;
      tgtRightForeX = -0.35;
      tgtCapeX = rising ? 0.18 : 0.72;
      tgtLeftFingerCurl = hasWeapon ? 0.75 : 0.12;
      tgtRightFingerCurl = hasWeapon ? 0.75 : 0.12;
    } else if (this.state === 'land') {
      tgtSpineX = 0.14;
      tgtTorsoX = 0.16;
      tgtHeadX = -0.18;
      tgtLeftLegX = -0.48;
      tgtLeftShinX = 0.86;
      tgtRightLegX = -0.42;
      tgtRightShinX = 0.78;
      tgtLeftArmX = 0.2;
      tgtRightArmX = 0.2;
      tgtLeftArmZ = 0.36;
      tgtRightArmZ = -0.36;
      tgtLeftForeX = -0.48;
      tgtRightForeX = -0.48;
      tgtCapeX = 0.36;
      tgtLeftFingerCurl = hasWeapon ? 0.82 : 0.42;
      tgtRightFingerCurl = hasWeapon ? 0.82 : 0.42;
    } else if (this.state === 'crouch') {
      const breath = Math.sin(this.phase * 0.9);
      tgtSpineX = 0.14;
      tgtTorsoX = 0.14 + breath * 0.02;
      tgtHeadX = -0.22;
      tgtLeftLegX = -0.82;
      tgtLeftShinX = 1.38;
      tgtRightLegX = -0.76;
      tgtRightShinX = 1.28;
      tgtLeftArmX = -0.38;
      tgtRightArmX = -0.38;
      tgtLeftArmZ = 0.18;
      tgtRightArmZ = -0.18;
      tgtLeftForeX = -0.62;
      tgtRightForeX = -0.62;
      tgtCapeX = 0.28 + breath * 0.04;
      tgtLeftFingerCurl = hasWeapon ? 0.8 : 0.4;
      tgtRightFingerCurl = hasWeapon ? 0.8 : 0.4;
    } else if (this.state === 'sit') {
      const breath = Math.sin(this.phase * 0.8);
      overrideHipY = 0.48;
      tgtSpineX = 0.03;
      tgtTorsoX = 0.02 + breath * 0.02;
      tgtHeadX = -0.02;
      tgtHeadY = Math.sin(this.phase * 0.4) * 0.08;
      tgtLeftLegX = -1.42;
      tgtLeftShinX = 1.42;
      tgtRightLegX = -1.42;
      tgtRightShinX = 1.42;
      tgtLeftArmX = -0.32;
      tgtRightArmX = -0.32;
      tgtLeftArmZ = 0.14;
      tgtRightArmZ = -0.14;
      tgtLeftForeX = -0.45;
      tgtRightForeX = -0.45;
      tgtCapeX = 0.25;
      tgtLeftFingerCurl = hasWeapon ? 0.72 : 0.3;
      tgtRightFingerCurl = hasWeapon ? 0.72 : 0.3;
    } else if (this.state === 'wave') {
      const waveSwing = Math.sin(this.phase * 2.2);
      tgtSpineX = 0.01;
      tgtTorsoX = 0.01;
      tgtTorsoY = -0.08;
      tgtHeadX = -0.04;
      tgtHeadY = 0.1 + Math.sin(this.phase * 0.8) * 0.05;
      tgtRightArmX = -0.2;
      tgtRightArmZ = -2.42 + waveSwing * 0.22;
      tgtRightForeX = -0.35 + waveSwing * 0.15;
      tgtLeftArmX = 0.06;
      tgtLeftArmZ = 0.16;
      tgtLeftForeX = -0.22;
      tgtLeftFingerCurl = 0.22;
      tgtRightFingerCurl = 0.08;
    }

    // Analytical foot grounding so planted feet always touch y = 0 smoothly without sinking
    let tgtHipY = hipRestY;
    if (overrideHipY !== null) {
      tgtHipY = overrideHipY;
    } else {
      const upperLen = 0.435;
      const lowerLen = 0.41;
      const footHeight = 0.046 + 0.049;
      const leftDrop =
        upperLen * Math.cos(tgtLeftLegX) +
        lowerLen * Math.cos(tgtLeftLegX + tgtLeftShinX) +
        footHeight;
      const rightDrop =
        upperLen * Math.cos(tgtRightLegX) +
        lowerLen * Math.cos(tgtRightLegX + tgtRightShinX) +
        footHeight;
      tgtHipY = Math.max(0.45, Math.max(leftDrop, rightDrop));
      if (this.state === 'run') {
        // Subtle airborne flight bounce at mid-stride peaks
        tgtHipY += Math.pow(Math.abs(s), 1.35) * 0.058;
      }
    }

    // Ankle rotation compensation keeps shoe soles flat when grounded & adds toe-off/strike on run
    const tgtLeftFootX =
      this.state === 'jump'
        ? 0.28
        : this.state === 'run'
          ? THREE.MathUtils.clamp(-(tgtLeftLegX + tgtLeftShinX) + s * 0.28, -0.7, 0.72)
          : THREE.MathUtils.clamp(-(tgtLeftLegX + tgtLeftShinX), -0.65, 0.55);
    const tgtRightFootX =
      this.state === 'jump'
        ? 0.22
        : this.state === 'run'
          ? THREE.MathUtils.clamp(-(tgtRightLegX + tgtRightShinX) - s * 0.28, -0.7, 0.72)
          : THREE.MathUtils.clamp(-(tgtRightLegX + tgtRightShinX), -0.65, 0.55);

    // Cloth/Skirt anti-clipping solver: legs swinging forward push SkirtFront (-X),
    // swinging backward push SkirtBack (+X), and crouch/sit flares sides outward.
    const maxForwardLeg = Math.max(0, -tgtLeftLegX, -tgtRightLegX);
    const maxBackLeg = Math.max(0, tgtLeftLegX, tgtRightLegX);
    const tgtSkirtFrontX = -0.04 - maxForwardLeg * 0.92;
    const tgtSkirtBackX = 0.04 + maxBackLeg * 0.85;
    const tgtSkirtSideZ =
      this.state === 'sit' || this.state === 'crouch'
        ? 0.24
        : 0.04 + maxForwardLeg * 0.14;

    const dampRate = this.state === 'land' ? 24 : this.state === 'run' ? 20 : 14;
    this.curHipY = THREE.MathUtils.damp(this.curHipY, tgtHipY, dampRate, safeDt);
    this.curSpineX = THREE.MathUtils.damp(this.curSpineX, tgtSpineX, dampRate, safeDt);
    this.curTorsoX = THREE.MathUtils.damp(this.curTorsoX, tgtTorsoX, dampRate, safeDt);
    this.curTorsoY = THREE.MathUtils.damp(this.curTorsoY, tgtTorsoY, dampRate, safeDt);
    this.curHeadX = THREE.MathUtils.damp(this.curHeadX, tgtHeadX, dampRate, safeDt);
    this.curHeadY = THREE.MathUtils.damp(this.curHeadY, tgtHeadY, dampRate, safeDt);
    this.curLeftArmX = THREE.MathUtils.damp(this.curLeftArmX, tgtLeftArmX, dampRate, safeDt);
    this.curLeftArmZ = THREE.MathUtils.damp(this.curLeftArmZ, tgtLeftArmZ, dampRate, safeDt);
    this.curLeftForeX = THREE.MathUtils.damp(this.curLeftForeX, tgtLeftForeX, dampRate, safeDt);
    this.curRightArmX = THREE.MathUtils.damp(this.curRightArmX, tgtRightArmX, dampRate, safeDt);
    this.curRightArmZ = THREE.MathUtils.damp(this.curRightArmZ, tgtRightArmZ, dampRate, safeDt);
    this.curRightForeX = THREE.MathUtils.damp(this.curRightForeX, tgtRightForeX, dampRate, safeDt);
    this.curLeftLegX = THREE.MathUtils.damp(this.curLeftLegX, tgtLeftLegX, dampRate, safeDt);
    this.curLeftShinX = THREE.MathUtils.damp(this.curLeftShinX, tgtLeftShinX, dampRate, safeDt);
    this.curLeftFootX = THREE.MathUtils.damp(this.curLeftFootX, tgtLeftFootX, dampRate, safeDt);
    this.curRightLegX = THREE.MathUtils.damp(this.curRightLegX, tgtRightLegX, dampRate, safeDt);
    this.curRightShinX = THREE.MathUtils.damp(this.curRightShinX, tgtRightShinX, dampRate, safeDt);
    this.curRightFootX = THREE.MathUtils.damp(this.curRightFootX, tgtRightFootX, dampRate, safeDt);
    this.curCapeX = THREE.MathUtils.damp(this.curCapeX, tgtCapeX, dampRate, safeDt);
    this.curLeftFingerCurl = THREE.MathUtils.damp(this.curLeftFingerCurl, tgtLeftFingerCurl, dampRate, safeDt);
    this.curRightFingerCurl = THREE.MathUtils.damp(this.curRightFingerCurl, tgtRightFingerCurl, dampRate, safeDt);
    this.curSkirtFrontX = THREE.MathUtils.damp(this.curSkirtFrontX, tgtSkirtFrontX, dampRate + 4, safeDt);
    this.curSkirtBackX = THREE.MathUtils.damp(this.curSkirtBackX, tgtSkirtBackX, dampRate + 4, safeDt);
    this.curSkirtSideZ = THREE.MathUtils.damp(this.curSkirtSideZ, tgtSkirtSideZ, dampRate + 4, safeDt);

    if (rig.hips && !isExternalModel) {
      rig.hips.position.y = this.curHipY;
    } else if (isExternalModel && !rig.hips) {
      const bob = this.curHipY - hipRestY;
      this.asset.root.position.y = Math.max(0, bob * 0.5);
    }

    if (rig.spine) {
      rig.spine.rotation.x = this.curSpineX;
    }
    if (rig.torso) {
      rig.torso.rotation.x = this.curTorsoX;
      rig.torso.rotation.y = this.curTorsoY;
    }
    if (rig.head) {
      rig.head.rotation.x = this.curHeadX;
      rig.head.rotation.y = this.curHeadY;
    }
    if (rig.leftArm) {
      rig.leftArm.rotation.x = this.curLeftArmX;
      rig.leftArm.rotation.z = this.curLeftArmZ;
    }
    if (rig.leftForearm) {
      rig.leftForearm.rotation.x = this.curLeftForeX;
    }
    if (rig.rightArm) {
      rig.rightArm.rotation.x = this.curRightArmX;
      rig.rightArm.rotation.z = this.curRightArmZ;
    }
    if (rig.rightForearm) {
      rig.rightForearm.rotation.x = this.curRightForeX;
    }
    if (rig.leftLeg) {
      rig.leftLeg.rotation.x = this.curLeftLegX;
    }
    if (rig.leftShin) {
      rig.leftShin.rotation.x = this.curLeftShinX;
    }
    if (rig.leftFoot) {
      rig.leftFoot.rotation.x = this.curLeftFootX;
    }
    if (rig.rightLeg) {
      rig.rightLeg.rotation.x = this.curRightLegX;
    }
    if (rig.rightShin) {
      rig.rightShin.rotation.x = this.curRightShinX;
    }
    if (rig.rightFoot) {
      rig.rightFoot.rotation.x = this.curRightFootX;
    }
    if (rig.capeOrScarf) {
      rig.capeOrScarf.rotation.x = this.curCapeX;
    }
    if (rig.hairBack) {
      if (this.state === 'idle') {
        rig.hairBack.rotation.x = 0.038 + Math.sin(this.phase * 1.15) * 0.022;
        rig.hairBack.rotation.z = Math.sin(this.phase * 0.72) * 0.02;
      } else {
        rig.hairBack.rotation.x = Math.max(0.02, this.curCapeX * 0.45);
        rig.hairBack.rotation.z = THREE.MathUtils.damp(rig.hairBack.rotation.z, 0, 8, safeDt);
      }
    }

    // Natural periodic eyelid blinking (~every 3.0–5.0s, crisp 0.15s close/open curve)
    if (this.blinkProgress >= 0) {
      this.blinkProgress += safeDt / 0.15;
      if (this.blinkProgress >= 1) {
        this.blinkProgress = -1;
        this.blinkWait = 3.0 + Math.random() * 2.0;
      }
    } else {
      this.blinkWait -= safeDt;
      if (this.blinkWait <= 0) {
        this.blinkProgress = 0;
      }
    }
    const blinkAmt =
      this.blinkProgress >= 0
        ? Math.sin(Math.min(1, this.blinkProgress) * Math.PI)
        : 0;
    const applyEyelid = (lid: THREE.Object3D | undefined) => {
      if (!lid) return;
      if (blinkAmt > 0.03) {
        lid.visible = true;
        lid.scale.y = Math.min(1.0, Math.pow(blinkAmt, 0.75) * 1.05);
      } else {
        lid.visible = false;
        lid.scale.y = 0.001;
      }
    };
    applyEyelid(rig.leftEyelid);
    applyEyelid(rig.rightEyelid);

    // Apply anti-clipping directional flare on skirt & coat hems
    if (rig.skirtFront) rig.skirtFront.rotation.x = this.curSkirtFrontX;
    if (rig.skirtBack) rig.skirtBack.rotation.x = this.curSkirtBackX;
    if (rig.skirtLeft) rig.skirtLeft.rotation.z = this.curSkirtSideZ;
    if (rig.skirtRight) rig.skirtRight.rotation.z = -this.curSkirtSideZ;

    // Apply natural articulated finger curl across all 10 fingers (independent left & right curl)
    const applyHandFingers = (
      fingers: THREE.Object3D[][] | undefined,
      side: 1 | -1,
      curl: number,
    ) => {
      if (!fingers) return;
      fingers.forEach((chain, fIdx) => {
        const [b1, b2] = chain;
        if (!b1 || !b2) return;
        const spreadBias = 1 + fIdx * 0.12;
        if (fIdx === 0) {
          b1.rotation.z = side * (curl * 0.48);
          b2.rotation.z = side * (curl * 0.42);
        } else {
          b1.rotation.z = side * -(curl * 0.72 * spreadBias);
          b2.rotation.z = side * -(curl * 0.88 * spreadBias);
        }
      });
    };
    applyHandFingers(rig.leftFingers, 1, this.curLeftFingerCurl);
    applyHandFingers(rig.rightFingers, -1, this.curRightFingerCurl);

    // Keep held handbag hanging vertically under gravity with subtle natural pendulum sway
    if (rig.heldHandbag) {
      const sway =
        this.state === 'run'
          ? Math.sin(this.phase - 0.5) * 0.22
          : this.state === 'walk'
            ? Math.sin(this.phase - 0.4) * 0.1
            : Math.sin(this.phase * 0.9) * 0.03;
      rig.heldHandbag.rotation.set(
        -(this.curSpineX + this.curTorsoX + this.curRightArmX + this.curRightForeX) + sway,
        0,
        -this.curRightArmZ,
      );
    }

    // Keep articulated necklace pendants hanging vertically with natural inertia sway
    if (rig.necklacePendants && rig.necklacePendants.length > 0) {
      const pitchSway =
        this.state === 'run'
          ? 0.18 + Math.sin(this.phase * 2 - 0.6) * 0.18
          : this.state === 'walk'
            ? 0.08 + Math.sin(this.phase * 2 - 0.4) * 0.08
            : Math.sin(this.phase * 1.1) * 0.025;
      const rollSway =
        this.state === 'run'
          ? Math.sin(this.phase - 0.3) * 0.16
          : this.state === 'walk'
            ? Math.sin(this.phase - 0.2) * 0.07
            : Math.sin(this.phase * 0.8) * 0.02;
      const counterX = -(this.curSpineX + this.curTorsoX);
      for (const p of rig.necklacePendants) {
        p.rotation.set(counterX + pitchSway, 0, rollSway);
      }
    }

    if (this.asset.vrmAvatar) {
      syncKarinVrmPose(
        this.asset.vrmAvatar,
        {
          hipY: this.curHipY,
          hipRestY,
          spineX: this.curSpineX,
          torsoX: this.curTorsoX,
          torsoY: this.curTorsoY,
          headX: this.curHeadX,
          headY: this.curHeadY,
          leftArmX: this.curLeftArmX,
          leftArmZ: this.curLeftArmZ,
          leftForeX: this.curLeftForeX,
          rightArmX: this.curRightArmX,
          rightArmZ: this.curRightArmZ,
          rightForeX: this.curRightForeX,
          leftLegX: this.curLeftLegX,
          leftShinX: this.curLeftShinX,
          leftFootX: this.curLeftFootX,
          rightLegX: this.curRightLegX,
          rightShinX: this.curRightShinX,
          rightFootX: this.curRightFootX,
          leftFingerCurl: this.curLeftFingerCurl,
          rightFingerCurl: this.curRightFingerCurl,
          blinkAmt,
          mouthStyle: this.asset.mouthStyle,
        },
        safeDt,
      );
    }

    if (this.asset.clothSim) {
      this.asset.root.updateMatrixWorld(true);
      this.asset.clothSim.update(safeDt);
    }
  }
}
