import * as THREE from 'three';
import type { LoadedCharacterAsset } from './characterBuilder';

export type CharacterAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'land';

interface ClipMap {
  idle?: THREE.AnimationAction;
  walk?: THREE.AnimationAction;
  run?: THREE.AnimationAction;
  jump?: THREE.AnimationAction;
  land?: THREE.AnimationAction;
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

  // Smoothed joint angles for procedural rig (works for KARINS rigs & un-animated VRM/GLBs)
  private curHipY = 0;
  private curTorsoX = 0;
  private curTorsoY = 0;
  private curHeadX = 0;
  private curLeftArmX = 0;
  private curLeftArmZ = 0.14;
  private curLeftForeX = -0.22;
  private curRightArmX = 0;
  private curRightArmZ = -0.14;
  private curRightForeX = -0.22;
  private curLeftLegX = 0;
  private curLeftShinX = 0;
  private curRightLegX = 0;
  private curRightShinX = 0;
  private curCapeX = 0.12;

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

      if (idleClip) {
        this.clipMap.idle = this.mixer.clipAction(idleClip);
        this.hasClipAnimation = true;
      }
      if (walkClip) {
        this.clipMap.walk = this.mixer.clipAction(walkClip);
      } else if (this.clipMap.idle) {
        this.clipMap.walk = this.clipMap.idle;
      }
      if (runClip) {
        this.clipMap.run = this.mixer.clipAction(runClip);
      } else if (walkClip) {
        this.clipMap.run = this.mixer.clipAction(walkClip);
      } else if (this.clipMap.idle) {
        this.clipMap.run = this.clipMap.idle;
      }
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
      let targetAction = this.clipMap[next] ?? this.clipMap.idle ?? null;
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
        this.setState(horizontalSpeed > 4.2 ? 'run' : horizontalSpeed > 0.25 ? 'walk' : 'idle');
      }
    }

    // Rotate decorative aura ring continuously if present
    if (this.asset.rig.auraRing) {
      this.asset.rig.auraRing.rotation.z += safeDt * 1.4;
      this.asset.rig.auraRing.rotation.y += safeDt * 0.6;
    }

    if (this.hasClipAnimation && this.mixer) {
      this.mixer.update(safeDt);
      // Add subtle safe landing squash even when external VRM lacks a land clip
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

    // Procedural anime rig animation
    const { rig, hipRestY, isExternalModel } = this.asset;
    const speedFactor =
      this.state === 'run' ? 11.5 : this.state === 'walk' ? 7.2 : 2.1;
    this.phase += safeDt * speedFactor;

    let tgtHipY = hipRestY;
    let tgtTorsoX = 0;
    let tgtTorsoY = 0;
    let tgtHeadX = 0;
    let tgtLeftArmX = 0;
    let tgtLeftArmZ = 0.14;
    let tgtLeftForeX = -0.2;
    let tgtRightArmX = 0;
    let tgtRightArmZ = -0.14;
    let tgtRightForeX = -0.2;
    let tgtLeftLegX = 0;
    let tgtLeftShinX = 0;
    let tgtRightLegX = 0;
    let tgtRightShinX = 0;
    let tgtCapeX = 0.12;

    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);

    if (this.state === 'idle') {
      const breath = Math.sin(this.phase * 0.85);
      tgtHipY = hipRestY + breath * 0.012;
      tgtTorsoX = 0.02 + breath * 0.015;
      tgtHeadX = -0.02 - breath * 0.012;
      tgtLeftArmX = breath * 0.04;
      tgtRightArmX = -breath * 0.04;
      tgtLeftArmZ = 0.14 + breath * 0.02;
      tgtRightArmZ = -0.14 - breath * 0.02;
      tgtLeftForeX = -0.24;
      tgtRightForeX = -0.24;
      tgtCapeX = 0.1 + breath * 0.04;
    } else if (this.state === 'walk') {
      const stride = 0.56;
      tgtHipY = hipRestY + Math.abs(s) * 0.042;
      tgtTorsoX = 0.07;
      tgtTorsoY = -s * 0.08;
      tgtHeadX = -0.05;
      tgtLeftLegX = s * stride;
      tgtRightLegX = -s * stride;
      tgtLeftShinX = Math.max(0, -c * 0.58);
      tgtRightShinX = Math.max(0, c * 0.58);
      tgtLeftArmX = -s * 0.45;
      tgtRightArmX = s * 0.45;
      tgtLeftForeX = -0.35;
      tgtRightForeX = -0.35;
      tgtCapeX = 0.28 + Math.sin(this.phase * 2) * 0.06;
    } else if (this.state === 'run') {
      const stride = 0.92;
      tgtHipY = hipRestY + Math.abs(s) * 0.075 - 0.035;
      tgtTorsoX = 0.24;
      tgtTorsoY = -s * 0.14;
      tgtHeadX = -0.18;
      tgtLeftLegX = s * stride;
      tgtRightLegX = -s * stride;
      tgtLeftShinX = Math.max(0.08, -c * 0.95);
      tgtRightShinX = Math.max(0.08, c * 0.95);
      tgtLeftArmX = -s * 0.85;
      tgtRightArmX = s * 0.85;
      tgtLeftForeX = -0.85;
      tgtRightForeX = -0.85;
      tgtLeftArmZ = 0.2;
      tgtRightArmZ = -0.2;
      tgtCapeX = 0.62 + Math.sin(this.phase * 2) * 0.12;
    } else if (this.state === 'jump') {
      const rising = verticalVelocity >= 0;
      tgtHipY = hipRestY + 0.03;
      tgtTorsoX = rising ? -0.06 : 0.14;
      tgtHeadX = rising ? -0.08 : 0.06;
      tgtLeftLegX = rising ? -0.45 : -0.25;
      tgtLeftShinX = rising ? 0.72 : 0.42;
      tgtRightLegX = rising ? 0.22 : -0.12;
      tgtRightShinX = rising ? 0.35 : 0.25;
      tgtLeftArmX = rising ? -1.1 : -0.55;
      tgtRightArmX = rising ? -1.1 : -0.55;
      tgtLeftArmZ = 0.48;
      tgtRightArmZ = -0.48;
      tgtLeftForeX = -0.35;
      tgtRightForeX = -0.35;
      tgtCapeX = rising ? 0.15 : 0.78;
    } else if (this.state === 'land') {
      tgtHipY = hipRestY - 0.14;
      tgtTorsoX = 0.26;
      tgtHeadX = -0.16;
      tgtLeftLegX = -0.42;
      tgtLeftShinX = 0.78;
      tgtRightLegX = -0.35;
      tgtRightShinX = 0.72;
      tgtLeftArmX = 0.25;
      tgtRightArmX = 0.25;
      tgtLeftArmZ = 0.42;
      tgtRightArmZ = -0.42;
      tgtCapeX = 0.38;
    }

    const dampRate = this.state === 'land' ? 24 : 14;
    this.curHipY = THREE.MathUtils.damp(this.curHipY, tgtHipY, dampRate, safeDt);
    this.curTorsoX = THREE.MathUtils.damp(this.curTorsoX, tgtTorsoX, dampRate, safeDt);
    this.curTorsoY = THREE.MathUtils.damp(this.curTorsoY, tgtTorsoY, dampRate, safeDt);
    this.curHeadX = THREE.MathUtils.damp(this.curHeadX, tgtHeadX, dampRate, safeDt);
    this.curLeftArmX = THREE.MathUtils.damp(this.curLeftArmX, tgtLeftArmX, dampRate, safeDt);
    this.curLeftArmZ = THREE.MathUtils.damp(this.curLeftArmZ, tgtLeftArmZ, dampRate, safeDt);
    this.curLeftForeX = THREE.MathUtils.damp(this.curLeftForeX, tgtLeftForeX, dampRate, safeDt);
    this.curRightArmX = THREE.MathUtils.damp(this.curRightArmX, tgtRightArmX, dampRate, safeDt);
    this.curRightArmZ = THREE.MathUtils.damp(this.curRightArmZ, tgtRightArmZ, dampRate, safeDt);
    this.curRightForeX = THREE.MathUtils.damp(this.curRightForeX, tgtRightForeX, dampRate, safeDt);
    this.curLeftLegX = THREE.MathUtils.damp(this.curLeftLegX, tgtLeftLegX, dampRate, safeDt);
    this.curLeftShinX = THREE.MathUtils.damp(this.curLeftShinX, tgtLeftShinX, dampRate, safeDt);
    this.curRightLegX = THREE.MathUtils.damp(this.curRightLegX, tgtRightLegX, dampRate, safeDt);
    this.curRightShinX = THREE.MathUtils.damp(this.curRightShinX, tgtRightShinX, dampRate, safeDt);
    this.curCapeX = THREE.MathUtils.damp(this.curCapeX, tgtCapeX, dampRate, safeDt);

    if (rig.hips && !isExternalModel) {
      rig.hips.position.y = this.curHipY;
    } else if (isExternalModel && !rig.hips) {
      // Ultimate safe fallback for non-standard external models with no recognized bones
      const bob = this.curHipY - hipRestY;
      this.asset.root.position.y = Math.max(0, bob * 0.5);
    }

    if (rig.torso) {
      rig.torso.rotation.x = this.curTorsoX;
      rig.torso.rotation.y = this.curTorsoY;
    }
    if (rig.head) {
      rig.head.rotation.x = this.curHeadX;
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
    if (rig.rightLeg) {
      rig.rightLeg.rotation.x = this.curRightLegX;
    }
    if (rig.rightShin) {
      rig.rightShin.rotation.x = this.curRightShinX;
    }
    if (rig.capeOrScarf) {
      rig.capeOrScarf.rotation.x = this.curCapeX;
    }
    if (rig.hairBack) {
      rig.hairBack.rotation.x = this.curCapeX * 0.45;
    }
  }
}
