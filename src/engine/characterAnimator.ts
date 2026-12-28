import * as THREE from 'three';
import type { LoadedCharacterAsset } from './characterBuilder';
import { syncKarinVrmPose } from './vrmBaseAvatar';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'double_jump'
  | 'front_flip'
  | 'backflip'
  | 'roll'
  | 'slide'
  | 'crouch'
  | 'prone'
  | 'climb_wall'
  | 'wall_jump'
  | 'hang_edge'
  | 'swim'
  | 'dive'
  | 'sit'
  | 'drive_car'
  | 'open_door'
  | 'pickup_loot'
  | 'attack'
  | 'plunge_attack'
  | 'block'
  | 'dodge'
  | 'land'
  | 'wave';

export const ANIM_LABELS: Record<CharacterAnimState, string> = {
  idle: 'وقوف',
  walk: 'مشي',
  run: 'جري',
  sprint: 'عدو سريع',
  jump: 'قفز',
  double_jump: 'قفز مزدوج',
  front_flip: 'شقلبة أمامية',
  backflip: 'شقلبة خلفية',
  roll: 'دحرجة',
  slide: 'انزلاق',
  crouch: 'انحناء',
  prone: 'انبطاح',
  climb_wall: 'تسلق الجدار',
  wall_jump: 'قفز من الجدار',
  hang_edge: 'التعلق بالحافة',
  swim: 'سباحة',
  dive: 'غوص',
  sit: 'جلوس',
  drive_car: 'قيادة سيارة',
  open_door: 'فتح باب',
  pickup_loot: 'التقاط غنائم',
  attack: 'هجوم',
  plunge_attack: 'هجوم مندفع',
  block: 'دفاع',
  dodge: 'مراوغة',
  land: 'هبوط',
  wave: 'تلويح',
};

// Pre-allocated scratch helpers (zero GC inside tick)
const _pivotEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _pivotVec = new THREE.Vector3();

function shortestRotDiff(cur: number, tgt: number): number {
  let d = ((tgt - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class CharacterAnimator {
  private readonly asset: LoadedCharacterAsset;
  private readonly mixer: THREE.AnimationMixer | null = null;
  private readonly clipActions = new Map<string, THREE.AnimationAction>();
  private currentAction: THREE.AnimationAction | null = null;
  private hasClipAnimation = false;

  private state: CharacterAnimState = 'idle';
  private phase = 0;
  private actionTime = 0;
  private landTimer = 0;
  private attackComboStep: 0 | 1 | 2 = 0;
  private isMovingInStance = false;

  // Smoothed joint angles for Skeleton / VRM rig
  private curHipY = 0;
  private curHipsRotX = 0;
  private curHipsRotY = 0;
  private curHipsRotZ = 0;
  private curSpineX = 0;
  private curTorsoX = 0;
  private curTorsoY = 0;
  private curTorsoZ = 0;
  private curHeadX = 0;
  private curHeadY = 0;
  private curLeftArmX = 0;
  private curLeftArmZ = 0.12;
  private curLeftArmY = 0;
  private curLeftForeX = -0.22;
  private curRightArmX = 0;
  private curRightArmZ = -0.12;
  private curRightArmY = 0;
  private curRightForeX = -0.22;
  private curLeftLegX = 0;
  private curLeftLegZ = 0;
  private curLeftShinX = 0;
  private curLeftFootX = 0;
  private curRightLegX = 0;
  private curRightLegZ = 0;
  private curRightShinX = 0;
  private curRightFootX = 0;
  private curCapeX = 0.1;
  private curLeftFingerCurl = 0.22;
  private curRightFingerCurl = 0.28;

  // Whole-body root orientation (for flips, roll, dive, swim, prone, slide)
  private curRootPitchX = 0;
  private curRootRollZ = 0;
  private curRootYawY = 0;
  private curRootDropY = 0;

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
        this.clipActions.set('idle', this.mixer.clipAction(idleClip));
        this.hasClipAnimation = true;
      }
      if (walkClip) this.clipActions.set('walk', this.mixer.clipAction(walkClip));
      if (runClip) {
        this.clipActions.set('run', this.mixer.clipAction(runClip));
        this.clipActions.set('sprint', this.mixer.clipAction(runClip));
      }
      if (jumpClip) {
        const a = this.mixer.clipAction(jumpClip);
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        this.clipActions.set('jump', a);
      }
      if (landClip) {
        const a = this.mixer.clipAction(landClip);
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        this.clipActions.set('land', a);
      }
      if (sitClip) this.clipActions.set('sit', this.mixer.clipAction(sitClip));
      if (crouchClip) this.clipActions.set('crouch', this.mixer.clipAction(crouchClip));

      const idleAct = this.clipActions.get('idle');
      if (idleAct) {
        idleAct.play();
        this.currentAction = idleAct;
      }
    }
  }

  public getState(): CharacterAnimState {
    return this.state;
  }

  public getAttackComboStep(): 0 | 1 | 2 {
    return this.attackComboStep;
  }

  public setAttackComboStep(step: 0 | 1 | 2): void {
    this.attackComboStep = step;
  }

  public setMovingInStance(moving: boolean): void {
    this.isMovingInStance = moving;
  }

  public resetActionTime(): void {
    this.actionTime = 0;
  }

  public triggerLanding(): void {
    this.landTimer = 0.22;
    this.setState('land');
  }

  public setState(next: CharacterAnimState): void {
    if (next === this.state) return;
    this.state = next;
    this.actionTime = 0;

    if (this.hasClipAnimation && this.mixer) {
      const targetAction =
        this.clipActions.get(next) ??
        this.clipActions.get(next === 'sprint' ? 'run' : 'idle') ??
        this.clipActions.get('idle') ??
        null;
      if (targetAction && targetAction !== this.currentAction) {
        targetAction.timeScale = next === 'sprint' ? 1.35 : 1;
        targetAction.reset().fadeIn(0.16).play();
        this.currentAction?.fadeOut(0.16);
        this.currentAction = targetAction;
      }
    }
  }

  public update(dt: number, horizontalSpeed = 0, verticalVelocity = 0): void {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    if (this.landTimer > 0) {
      this.landTimer = Math.max(0, this.landTimer - safeDt);
      if (this.landTimer === 0 && this.state === 'land') {
        this.setState(
          horizontalSpeed > 7.8
            ? 'sprint'
            : horizontalSpeed > 4.2
              ? 'run'
              : horizontalSpeed > 0.25
                ? 'walk'
                : 'idle',
        );
      }
    }

    if (this.asset.rig.auraRing) {
      this.asset.rig.auraRing.rotation.z += safeDt * 1.35;
      this.asset.rig.auraRing.rotation.y += safeDt * 0.65;
    }

    if (this.hasClipAnimation && this.mixer) {
      this.mixer.update(safeDt);
      const baseY = this.asset.baseHeight / 1.72;
      const targetY = this.state === 'land' ? 0.92 * baseY : baseY;
      this.asset.root.scale.y = THREE.MathUtils.damp(
        this.asset.root.scale.y,
        targetY,
        14,
        safeDt,
      );
      return;
    }

    const { rig, hipRestY, isExternalModel, hasWeapon } = this.asset;
    const moving = this.isMovingInStance || horizontalSpeed > 0.35;

    const speedFactor =
      this.state === 'sprint'
        ? 21.5
        : this.state === 'run'
          ? 16.0
          : this.state === 'walk'
            ? 7.6
            : this.state === 'swim'
              ? moving
                ? 8.5
                : 3.4
              : this.state === 'climb_wall'
                ? moving
                  ? 8.4
                  : 2.0
                : this.state === 'crouch' || this.state === 'prone'
                  ? moving
                    ? 6.2
                    : 2.0
                  : 2.2;

    this.phase += safeDt * speedFactor;
    this.actionTime += safeDt;

    let tgtHipsRotX = 0;
    let tgtHipsRotY = 0;
    let tgtHipsRotZ = 0;
    let tgtSpineX = 0;
    let tgtTorsoX = 0;
    let tgtTorsoY = 0;
    let tgtTorsoZ = 0;
    let tgtHeadX = 0;
    let tgtHeadY = 0;
    let tgtLeftArmX = 0;
    let tgtLeftArmZ = 0.12;
    let tgtLeftArmY = 0;
    let tgtLeftForeX = -0.22;
    let tgtRightArmX = 0;
    let tgtRightArmZ = -0.12;
    let tgtRightArmY = 0;
    let tgtRightForeX = -0.22;
    let tgtLeftLegX = 0;
    let tgtLeftLegZ = 0;
    let tgtLeftShinX = 0;
    let tgtRightLegX = 0;
    let tgtRightLegZ = 0;
    let tgtRightShinX = 0;
    let tgtCapeX = 0.1;
    let tgtLeftFingerCurl = hasWeapon ? 0.72 : 0.22;
    let tgtRightFingerCurl = hasWeapon ? 0.72 : 0.25;
    let overrideHipY: number | null = null;

    // Whole-body orientation & vertical offset (rotates character + clothes + VRM as one unit)
    let tgtRootPitchX = 0;
    let tgtRootRollZ = 0;
    let tgtRootYawY = 0;
    let tgtRootDropY = 0;
    let snapRootRot = false;

    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);

    switch (this.state) {
      case 'idle': {
        const breath = Math.sin(this.phase * 0.85);
        tgtSpineX = 0.015;
        tgtTorsoX = 0.015 + breath * 0.014;
        tgtTorsoY = 0.05 + breath * 0.015;
        tgtHeadX = -0.02 - breath * 0.01;
        tgtHeadY = -0.04 + Math.sin(this.phase * 0.42) * 0.075;
        tgtRightArmZ = (rig.heldHandbag ? -0.34 : -0.32) - breath * 0.014;
        tgtRightArmX = -0.1 + breath * 0.016;
        tgtRightForeX = (rig.heldHandbag ? -0.46 : -0.62) + breath * 0.03;
        tgtRightFingerCurl = hasWeapon || rig.heldHandbag ? 0.78 : 0.28;
        tgtLeftArmZ = 0.16 + breath * 0.012;
        tgtLeftArmX = 0.02 - breath * 0.014;
        tgtLeftForeX = -0.2 + breath * 0.02;
        tgtLeftFingerCurl = hasWeapon ? 0.76 : 0.22;
        tgtLeftLegX = -0.19;
        tgtLeftShinX = 0.21;
        tgtRightLegX = 0.08;
        tgtRightShinX = 0.04;
        tgtCapeX = 0.085 + breath * 0.035;
        break;
      }

      case 'walk': {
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
        break;
      }

      case 'run': {
        const stride = 1.02;
        tgtSpineX = 0.16;
        tgtTorsoX = 0.19;
        tgtTorsoY = -s * 0.22;
        tgtHeadX = -0.22;
        tgtHeadY = s * 0.1;
        tgtLeftLegX = -0.06 + s * stride;
        tgtRightLegX = -0.06 - s * stride;
        const leftSwing = Math.max(0, -c);
        const leftPush = Math.max(0, s);
        const rightSwing = Math.max(0, c);
        const rightPush = Math.max(0, -s);
        tgtLeftShinX = Math.min(1.48, 0.12 + Math.pow(leftSwing, 0.85) * 1.28 + leftPush * 0.26);
        tgtRightShinX = Math.min(1.48, 0.12 + Math.pow(rightSwing, 0.85) * 1.28 + rightPush * 0.26);
        tgtLeftArmX = -0.08 - s * 1.18;
        tgtRightArmX = -0.08 + s * 1.18;
        tgtLeftForeX = -1.32 - Math.max(0, s) * 0.42 + Math.max(0, -s) * 0.2;
        tgtRightForeX = -1.32 - Math.max(0, -s) * 0.42 + Math.max(0, s) * 0.2;
        tgtLeftArmZ = 0.22;
        tgtRightArmZ = -0.22;
        tgtCapeX = 0.72 + Math.sin(this.phase * 2) * 0.14;
        tgtLeftFingerCurl = hasWeapon ? 0.88 : 0.78;
        tgtRightFingerCurl = hasWeapon ? 0.88 : 0.78;
        break;
      }

      case 'sprint': {
        // High-speed anime hunter burst sprint: deep forward lean, explosive drive, sweeping arms
        const stride = 1.22;
        tgtRootPitchX = 0.28;
        tgtSpineX = 0.2;
        tgtTorsoX = 0.24;
        tgtTorsoY = -s * 0.28;
        tgtHeadX = -0.56;
        tgtHeadY = s * 0.08;
        tgtLeftLegX = -0.14 + s * stride;
        tgtRightLegX = -0.14 - s * stride;
        const leftSwing = Math.max(0, -c);
        const rightSwing = Math.max(0, c);
        tgtLeftShinX = Math.min(1.62, 0.16 + Math.pow(leftSwing, 0.78) * 1.48);
        tgtRightShinX = Math.min(1.62, 0.16 + Math.pow(rightSwing, 0.78) * 1.48);
        tgtLeftArmX = -0.2 - s * 1.38;
        tgtRightArmX = -0.2 + s * 1.38;
        tgtLeftForeX = -1.48;
        tgtRightForeX = -1.48;
        tgtLeftArmZ = 0.34;
        tgtRightArmZ = -0.34;
        tgtCapeX = 1.05 + Math.sin(this.phase * 2) * 0.18;
        tgtLeftFingerCurl = 0.92;
        tgtRightFingerCurl = 0.92;
        break;
      }

      case 'jump': {
        const rising = verticalVelocity >= 0;
        overrideHipY = hipRestY + 0.05;
        tgtSpineX = rising ? -0.04 : 0.08;
        tgtTorsoX = rising ? -0.04 : 0.1;
        tgtHeadX = rising ? -0.08 : 0.06;
        tgtLeftLegX = rising ? -0.68 : -0.28;
        tgtLeftShinX = rising ? 0.98 : 0.44;
        tgtRightLegX = rising ? 0.18 : -0.14;
        tgtRightShinX = rising ? 0.56 : 0.26;
        tgtLeftArmX = rising ? -1.08 : -0.45;
        tgtRightArmX = rising ? -1.08 : -0.45;
        tgtLeftArmZ = 0.48;
        tgtRightArmZ = -0.48;
        tgtLeftForeX = -0.35;
        tgtRightForeX = -0.35;
        tgtCapeX = rising ? 0.18 : 0.76;
        tgtLeftFingerCurl = 0.25;
        tgtRightFingerCurl = 0.25;
        break;
      }

      case 'double_jump': {
        // Dynamic mid-air tucked knee kick + spinning energy surge!
        overrideHipY = hipRestY + 0.08;
        const spinPhase = this.actionTime * 11.5;
        tgtRootPitchX = 0.18;
        tgtRootYawY = spinPhase % (Math.PI * 2);
        snapRootRot = true;
        tgtSpineX = 0.16;
        tgtTorsoX = 0.2;
        tgtHeadX = -0.24;
        tgtLeftLegX = -1.05;
        tgtLeftShinX = 1.48;
        tgtRightLegX = -0.35;
        tgtRightShinX = 1.1;
        tgtLeftArmX = -2.1;
        tgtRightArmX = 0.3;
        tgtLeftArmZ = 0.6;
        tgtRightArmZ = -0.9;
        tgtLeftForeX = -0.5;
        tgtRightForeX = -0.8;
        tgtCapeX = 0.95;
        tgtLeftFingerCurl = 0.85;
        tgtRightFingerCurl = 0.6;
        break;
      }

      case 'front_flip': {
        // Single crisp forward aerial somersault tuck (once-only 360°, zero endless loop)
        overrideHipY = hipRestY;
        const p = Math.min(1, this.actionTime / 0.48);
        const eased = 1 - Math.pow(1 - p, 1.35);
        tgtRootPitchX = eased * Math.PI * 2;
        snapRootRot = true;
        tgtRootDropY = Math.sin(p * Math.PI) * 0.08;
        tgtSpineX = 0.42;
        tgtTorsoX = 0.55;
        tgtHeadX = 0.35;
        tgtLeftLegX = -1.38;
        tgtLeftShinX = 1.75;
        tgtRightLegX = -1.32;
        tgtRightShinX = 1.72;
        tgtLeftArmX = -0.85;
        tgtRightArmX = -0.85;
        tgtLeftArmZ = 0.28;
        tgtRightArmZ = -0.28;
        tgtLeftForeX = -1.35;
        tgtRightForeX = -1.35;
        tgtCapeX = 1.05;
        tgtLeftFingerCurl = 0.9;
        tgtRightFingerCurl = 0.9;
        break;
      }

      case 'backflip': {
        // Single crisp backward aerial somersault (once-only 360° back arc, lands upright)
        overrideHipY = hipRestY;
        const p = Math.min(1, this.actionTime / 0.48);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) * 0.5;
        tgtRootPitchX = -(eased * Math.PI * 2);
        snapRootRot = true;
        tgtRootDropY = Math.sin(p * Math.PI) * 0.06;
        tgtSpineX = p < 0.45 ? -0.28 : 0.14;
        tgtTorsoX = p < 0.45 ? -0.32 : 0.16;
        tgtHeadX = -0.32;
        tgtLeftLegX = THREE.MathUtils.lerp(-0.92, -0.38, p);
        tgtLeftShinX = THREE.MathUtils.lerp(1.32, 0.56, p);
        tgtRightLegX = THREE.MathUtils.lerp(-0.78, -0.28, p);
        tgtRightShinX = THREE.MathUtils.lerp(1.16, 0.44, p);
        tgtLeftArmX = p < 0.35 ? -2.25 : -0.85;
        tgtRightArmX = p < 0.35 ? -2.25 : -0.85;
        tgtLeftArmZ = 0.38;
        tgtRightArmZ = -0.38;
        tgtLeftForeX = -0.48;
        tgtRightForeX = -0.48;
        tgtCapeX = 0.45;
        break;
      }

      case 'roll': {
        // Single forward tactical combat roll (once-only 360° around tucked shoulder, zero loop)
        overrideHipY = hipRestY;
        const p = Math.min(1, this.actionTime / 0.54);
        const eased = 1 - Math.pow(1 - p, 1.25);
        tgtRootPitchX = eased * Math.PI * 2;
        snapRootRot = true;
        const riseBlend = p > 0.78 ? 1 - (p - 0.78) / 0.22 : Math.min(1, p / 0.16);
        tgtRootDropY = -0.35 * riseBlend;
        tgtSpineX = 0.5;
        tgtTorsoX = 0.56;
        tgtTorsoY = 0.16;
        tgtHeadX = 0.42;
        tgtLeftLegX = -1.42;
        tgtLeftShinX = 1.82;
        tgtRightLegX = -1.32;
        tgtRightShinX = 1.72;
        tgtLeftArmX = -0.92;
        tgtRightArmX = -0.92;
        tgtLeftForeX = -1.42;
        tgtRightForeX = -1.42;
        tgtLeftArmZ = 0.22;
        tgtRightArmZ = -0.22;
        tgtCapeX = 0.88;
        tgtLeftFingerCurl = 0.92;
        tgtRightFingerCurl = 0.92;
        break;
      }

      case 'slide': {
        // Dynamic single forward tactical baseball/parkour slide tapering cleanly
        const p = Math.min(1, this.actionTime / 0.62);
        const settle = p > 0.78 ? (p - 0.78) / 0.22 : 0;
        overrideHipY = THREE.MathUtils.lerp(0.56, 0.66, settle);
        tgtRootPitchX = THREE.MathUtils.lerp(-0.72, -0.22, settle);
        tgtRootDropY = THREE.MathUtils.lerp(-0.22, -0.06, settle);
        tgtSpineX = 0.12;
        tgtTorsoX = 0.26;
        tgtTorsoY = -0.28 * (1 - settle * 0.5);
        tgtHeadX = 0.36 * (1 - settle * 0.5);
        tgtHeadY = 0.22;
        tgtRightLegX = -0.84;
        tgtRightShinX = 0.14;
        tgtLeftLegX = -0.58;
        tgtLeftLegZ = 0.36;
        tgtLeftShinX = 1.55;
        tgtRightArmX = -0.45;
        tgtRightArmZ = -0.82;
        tgtRightForeX = -0.32;
        tgtLeftArmX = 0.55;
        tgtLeftArmZ = 0.58;
        tgtLeftForeX = -0.42;
        tgtCapeX = 0.32;
        tgtLeftFingerCurl = 0.22;
        tgtRightFingerCurl = 0.55;
        break;
      }

      case 'crouch': {
        const breath = Math.sin(this.phase * 0.9);
        if (moving) {
          // Low stealth walk from crouch when moving
          const step = s * 0.34;
          overrideHipY = 0.63;
          tgtSpineX = 0.2;
          tgtTorsoX = 0.24 + breath * 0.02;
          tgtTorsoY = -step * 0.22;
          tgtHeadX = -0.38;
          tgtLeftLegX = -1.06 + step;
          tgtLeftShinX = 1.48 - Math.max(0, step) * 0.26;
          tgtRightLegX = -0.96 - step;
          tgtRightShinX = 1.42 + Math.min(0, step) * 0.26;
          tgtLeftArmX = -0.42 - step * 0.45;
          tgtRightArmX = -0.38 + step * 0.45;
          tgtLeftArmZ = 0.22;
          tgtRightArmZ = -0.22;
          tgtLeftForeX = -0.82;
          tgtRightForeX = -0.82;
        } else {
          // Tactical kneeling pose: Right knee resting cleanly on ground + right shin extending back,
          // Left foot sole planted flat forward with left thigh/knee level with torso!
          overrideHipY = 0.515;
          tgtHipsRotY = -0.06;
          tgtSpineX = 0.1;
          tgtTorsoX = 0.12 + breath * 0.015;
          tgtTorsoY = 0.06;
          tgtHeadX = -0.18;
          tgtHeadY = 0.02;
          // Left leg forward: thigh horizontal level forward, shin vertical down to flat sole on ground
          tgtLeftLegX = -1.52;
          tgtLeftLegZ = 0.07;
          tgtLeftShinX = 1.52;
          // Right leg kneeling: knee resting directly on ground, shin pointing straight back
          tgtRightLegX = 0.14;
          tgtRightLegZ = -0.05;
          tgtRightShinX = 1.48;
          // Arms poised low/ready
          tgtLeftArmX = -0.54;
          tgtLeftArmZ = 0.2;
          tgtLeftForeX = -0.88;
          tgtRightArmX = -0.34;
          tgtRightArmZ = -0.26;
          tgtRightForeX = -0.86;
        }
        tgtCapeX = 0.22 + breath * 0.03;
        tgtLeftFingerCurl = hasWeapon ? 0.85 : 0.45;
        tgtRightFingerCurl = hasWeapon ? 0.85 : 0.45;
        break;
      }

      case 'prone': {
        // Lying flat face-down on the ground; crawls smoothly when moving!
        overrideHipY = hipRestY;
        const crawl = moving ? s : 0;
        tgtRootPitchX = 1.5; // ~86 deg flat face down
        tgtRootDropY = -0.84;
        tgtSpineX = -0.04;
        tgtTorsoX = -0.1;
        tgtTorsoY = crawl * 0.1;
        tgtHeadX = -0.88; // look forward above ground
        tgtHeadY = moving ? -crawl * 0.1 : Math.sin(this.phase * 0.4) * 0.12;
        tgtLeftArmX = -2.05 + crawl * 0.42;
        tgtRightArmX = -2.05 - crawl * 0.42;
        tgtLeftArmZ = 0.42;
        tgtRightArmZ = -0.42;
        tgtLeftForeX = -0.82;
        tgtRightForeX = -0.82;
        tgtLeftLegX = -0.05 - Math.max(0, crawl) * 0.35;
        tgtLeftShinX = 0.24 + Math.max(0, crawl) * 0.55;
        tgtRightLegX = -0.05 - Math.max(0, -crawl) * 0.35;
        tgtRightShinX = 0.24 + Math.max(0, -crawl) * 0.55;
        tgtCapeX = 0.04;
        break;
      }

      case 'climb_wall': {
        // Realistic hand-over-hand rock/wall climb: alternating grasp + knee push-up against wall holds
        overrideHipY = hipRestY - 0.05;
        const climbDir = verticalVelocity < -0.15 ? -1 : 1;
        const reach = moving ? s * climbDir : 0.35;
        const counterReach = moving ? c * climbDir : 0.15;
        tgtSpineX = 0.08;
        tgtTorsoX = 0.07;
        tgtTorsoY = reach * 0.14;
        tgtHeadX = -0.58; // Look up toward top holds
        tgtHeadY = -reach * 0.1;
        // Left & right arms alternate: high reach open -> grasp & bend elbow to pull body up
        tgtLeftArmX = -2.26 + reach * 0.62;
        tgtRightArmX = -2.26 - reach * 0.62;
        tgtLeftForeX = -0.42 - Math.max(0, -reach) * 0.85 - Math.max(0, counterReach) * 0.22;
        tgtRightForeX = -0.42 - Math.max(0, reach) * 0.85 - Math.max(0, -counterReach) * 0.22;
        tgtLeftArmZ = 0.34;
        tgtRightArmZ = -0.34;
        // Alternating high knee step onto footholds synced opposite to pulling hand
        tgtLeftLegX = -0.68 - reach * 0.58;
        tgtRightLegX = -0.68 + reach * 0.58;
        tgtLeftShinX = 0.92 + Math.max(0, reach) * 0.68;
        tgtRightShinX = 0.92 + Math.max(0, -reach) * 0.68;
        tgtLeftLegZ = 0.2;
        tgtRightLegZ = -0.2;
        tgtLeftFingerCurl = moving && reach > 0.35 ? 0.32 : 0.94;
        tgtRightFingerCurl = moving && reach < -0.35 ? 0.32 : 0.94;
        tgtCapeX = 0.15;
        break;
      }

      case 'wall_jump': {
        // Explosive diagonal push-off away from wall
        overrideHipY = hipRestY + 0.05;
        tgtRootPitchX = 0.2;
        tgtRootRollZ = -0.14;
        tgtSpineX = -0.06;
        tgtTorsoX = 0.08;
        tgtTorsoY = -0.42;
        tgtHeadX = -0.12;
        tgtHeadY = 0.36;
        tgtLeftLegX = -0.82;
        tgtLeftShinX = 1.24;
        tgtRightLegX = 0.48;
        tgtRightShinX = 0.18;
        tgtLeftArmX = -1.35;
        tgtLeftArmZ = 0.55;
        tgtRightArmX = 0.42;
        tgtRightArmZ = -0.55;
        tgtLeftForeX = -0.65;
        tgtRightForeX = -0.45;
        tgtCapeX = 0.85;
        break;
      }

      case 'hang_edge': {
        // Hanging straight down by both hands gripping the top ledge!
        const sway = Math.sin(this.phase * 0.7);
        overrideHipY = hipRestY - 0.08;
        tgtSpineX = -0.05;
        tgtTorsoX = -0.04;
        tgtHeadX = -0.45;
        tgtLeftArmX = -2.92;
        tgtRightArmX = -2.92;
        tgtLeftArmZ = 0.22;
        tgtRightArmZ = -0.22;
        tgtLeftForeX = -0.18;
        tgtRightForeX = -0.18;
        tgtLeftLegX = -0.16 + sway * 0.04;
        tgtLeftShinX = 0.32;
        tgtRightLegX = -0.08 - sway * 0.04;
        tgtRightShinX = 0.52;
        tgtLeftFingerCurl = 0.96;
        tgtRightFingerCurl = 0.96;
        tgtCapeX = 0.1 + sway * 0.05;
        break;
      }

      case 'swim': {
        // Freestyle horizontal swimming stroke + flutter kick
        overrideHipY = hipRestY;
        tgtRootPitchX = 1.38;
        tgtRootDropY = -0.35;
        tgtSpineX = -0.05;
        tgtTorsoX = -0.12;
        tgtTorsoY = s * 0.22;
        tgtHeadX = -1.05;
        tgtHeadY = -s * 0.18;
        // Alternating freestyle arm crawl
        tgtLeftArmX = -1.7 + s * 1.45;
        tgtRightArmX = -1.7 - s * 1.45;
        tgtLeftArmZ = 0.42 + Math.max(0, c) * 0.35;
        tgtRightArmZ = -0.42 - Math.max(0, -c) * 0.35;
        tgtLeftForeX = -0.45 - Math.max(0, s) * 0.55;
        tgtRightForeX = -0.45 - Math.max(0, -s) * 0.55;
        // Fast alternating flutter kick
        const kick = Math.sin(this.phase * 2.2);
        tgtLeftLegX = kick * 0.34;
        tgtRightLegX = -kick * 0.34;
        tgtLeftShinX = 0.2 + Math.max(0, -kick) * 0.35;
        tgtRightShinX = 0.2 + Math.max(0, kick) * 0.35;
        tgtLeftFingerCurl = 0.08;
        tgtRightFingerCurl = 0.08;
        tgtCapeX = 0.1;
        break;
      }

      case 'dive': {
        // Sleek headfirst swan/needle dive straight into water!
        overrideHipY = hipRestY;
        tgtRootPitchX = 2.28; // tilted headfirst downward
        tgtRootDropY = 0.22;
        tgtSpineX = -0.14;
        tgtTorsoX = -0.1;
        tgtHeadX = -0.22;
        tgtLeftArmX = -2.95;
        tgtRightArmX = -2.95;
        tgtLeftArmZ = 0.08;
        tgtRightArmZ = -0.08;
        tgtLeftForeX = -0.08;
        tgtRightForeX = -0.08;
        tgtLeftLegX = 0.12;
        tgtRightLegX = 0.18;
        tgtLeftShinX = 0.08;
        tgtRightShinX = 0.08;
        tgtLeftFingerCurl = 0.04;
        tgtRightFingerCurl = 0.04;
        tgtCapeX = 0.05;
        break;
      }

      case 'sit': {
        // Relaxed seated cafe-chair posture (one arm lightly propped/resting, calm breathing)
        const breath = Math.sin(this.phase * 0.8);
        overrideHipY = 0.5;
        tgtSpineX = 0.03;
        tgtTorsoX = 0.02 + breath * 0.02;
        tgtHeadX = -0.04;
        tgtHeadY = Math.sin(this.phase * 0.4) * 0.09;
        tgtLeftLegX = -1.48;
        tgtLeftShinX = 1.44;
        tgtRightLegX = -1.42;
        tgtRightShinX = 1.38;
        tgtLeftLegZ = 0.08;
        tgtRightLegZ = -0.08;
        tgtLeftArmX = -0.45;
        tgtLeftArmZ = 0.22;
        tgtLeftForeX = -0.68;
        tgtRightArmX = -0.82;
        tgtRightArmZ = -0.24;
        tgtRightForeX = -1.42;
        tgtCapeX = 0.22;
        tgtLeftFingerCurl = 0.28;
        tgtRightFingerCurl = 0.34;
        break;
      }

      case 'drive_car': {
        // Seated behind steering wheel, both hands gripping & steering gently
        const steer = Math.sin(this.phase * 0.9) * 0.18;
        overrideHipY = 0.52;
        tgtSpineX = -0.06;
        tgtTorsoX = -0.05;
        tgtHeadX = 0.02;
        tgtHeadY = steer * 0.6;
        tgtLeftLegX = -1.36;
        tgtLeftShinX = 1.1;
        tgtRightLegX = -1.32;
        tgtRightShinX = 1.05;
        tgtLeftArmX = -1.05 + steer * 0.35;
        tgtRightArmX = -1.05 - steer * 0.35;
        tgtLeftArmZ = 0.2;
        tgtRightArmZ = -0.2;
        tgtLeftForeX = -0.65;
        tgtRightForeX = -0.65;
        tgtLeftFingerCurl = 0.86;
        tgtRightFingerCurl = 0.86;
        tgtCapeX = 0.1;
        break;
      }

      case 'open_door': {
        // Reaching right hand forward, grasping handle, pulling door open smoothly
        const t = Math.min(1, this.actionTime / 0.85);
        const reach = Math.sin(t * Math.PI);
        tgtSpineX = 0.08 * reach;
        tgtTorsoX = 0.14 * reach;
        tgtTorsoY = -0.28 * reach;
        tgtHeadY = 0.18 * reach;
        tgtRightArmX = -1.35 * reach - 0.1;
        tgtRightArmZ = -0.18;
        tgtRightForeX = -0.35 + (1 - reach) * -0.2;
        tgtRightFingerCurl = 0.72;
        tgtLeftArmX = 0.12 * reach;
        tgtLeftArmZ = 0.18;
        tgtLeftForeX = -0.3;
        tgtLeftLegX = -0.32 * reach;
        tgtLeftShinX = 0.36 * reach;
        tgtRightLegX = 0.14 * reach;
        tgtRightShinX = 0.1;
        break;
      }

      case 'pickup_loot': {
        // Kneeling crouch reaching out toward glowing chest/crystal
        const t = Math.min(1, (this.actionTime % 1.4) / 0.9);
        const reach = Math.sin(Math.min(1, t) * Math.PI * 0.85);
        tgtSpineX = 0.28;
        tgtTorsoX = 0.32;
        tgtHeadX = -0.22;
        tgtLeftLegX = -1.08;
        tgtLeftShinX = 1.62;
        tgtRightLegX = -0.45;
        tgtRightShinX = 1.56;
        tgtRightArmX = -1.25 * (0.4 + reach * 0.6);
        tgtRightArmZ = -0.22;
        tgtRightForeX = -0.48;
        tgtLeftArmX = -0.95;
        tgtLeftArmZ = 0.28;
        tgtLeftForeX = -0.78;
        tgtRightFingerCurl = 0.35 + reach * 0.45;
        tgtLeftFingerCurl = 0.42;
        tgtCapeX = 0.38;
        break;
      }

      case 'attack': {
        // Crisp 3-hit anime melee combo (horizontal slash -> backhand sweep -> overhead strike!)
        const p = Math.min(1, this.actionTime / 0.42);
        const swing = Math.sin(p * Math.PI);
        const step = this.attackComboStep;
        tgtSpineX = 0.16;
        tgtTorsoX = 0.22;
        if (step === 0) {
          tgtTorsoY = THREE.MathUtils.lerp(-0.68, 0.72, p);
          tgtRightArmX = -1.28;
          tgtRightArmZ = THREE.MathUtils.lerp(-1.1, 0.35, p);
          tgtRightForeX = -0.35;
        } else if (step === 1) {
          tgtTorsoY = THREE.MathUtils.lerp(0.68, -0.75, p);
          tgtRightArmX = -1.1;
          tgtRightArmZ = THREE.MathUtils.lerp(0.35, -1.25, p);
          tgtRightForeX = -0.42;
        } else {
          tgtTorsoY = -0.15;
          tgtTorsoX = THREE.MathUtils.lerp(-0.18, 0.48, p);
          tgtRightArmX = THREE.MathUtils.lerp(-2.65, -0.45, p);
          tgtRightArmZ = -0.22;
          tgtRightForeX = -0.28;
        }
        tgtHeadY = -tgtTorsoY * 0.45;
        tgtHeadX = -0.18;
        tgtLeftArmX = 0.28 * swing;
        tgtLeftArmZ = 0.56;
        tgtLeftForeX = -0.68;
        tgtLeftLegX = -0.66;
        tgtLeftShinX = 0.72;
        tgtRightLegX = 0.42;
        tgtRightShinX = 0.24;
        tgtRightFingerCurl = 0.94;
        tgtLeftFingerCurl = 0.78;
        tgtCapeX = 0.75;
        break;
      }

      case 'plunge_attack': {
        // Dramatic aerial dive stab: steep downward body pitch, weapon(s) thrusting straight down!
        const p = Math.min(1, this.actionTime / 0.25);
        tgtRootPitchX = THREE.MathUtils.lerp(0.32, 0.88, p);
        tgtRootDropY = -0.14;
        tgtSpineX = 0.28;
        tgtTorsoX = 0.3;
        tgtTorsoY = -0.18;
        tgtHeadX = -0.92;
        tgtHeadY = 0.14;
        // Thrust right sword arm straight downward-forward toward enemy beneath!
        tgtRightArmX = -2.35;
        tgtRightArmZ = -0.12;
        tgtRightForeX = -0.18;
        // Left arm braces & guides downward (dual-wield dive symmetry!)
        tgtLeftArmX = hasWeapon ? -2.18 : 0.42;
        tgtLeftArmZ = hasWeapon ? 0.16 : 0.65;
        tgtLeftForeX = hasWeapon ? -0.22 : -0.75;
        // Dynamic tucked front knee & trailing back leg
        tgtLeftLegX = -1.05;
        tgtLeftShinX = 1.25;
        tgtRightLegX = 0.55;
        tgtRightShinX = 0.45;
        tgtRightFingerCurl = 0.98;
        tgtLeftFingerCurl = hasWeapon ? 0.98 : 0.78;
        tgtCapeX = 1.45;
        break;
      }

      case 'block': {
        // Solid guard stance holding glowing hex energy shield in front
        const breath = Math.sin(this.phase * 1.1);
        tgtSpineX = 0.1;
        tgtTorsoX = 0.12 + breath * 0.02;
        tgtTorsoY = 0.42;
        tgtHeadY = -0.38;
        tgtHeadX = -0.14;
        tgtLeftArmX = -1.42;
        tgtLeftArmZ = 0.44;
        tgtLeftForeX = -1.02;
        tgtRightArmX = -0.95;
        tgtRightArmZ = -0.34;
        tgtRightForeX = -0.95;
        tgtLeftLegX = -0.58;
        tgtLeftShinX = 0.64;
        tgtRightLegX = 0.36;
        tgtRightShinX = 0.26;
        tgtLeftLegZ = 0.18;
        tgtRightLegZ = -0.18;
        tgtLeftFingerCurl = 0.92;
        tgtRightFingerCurl = 0.92;
        tgtCapeX = 0.38;
        break;
      }

      case 'dodge': {
        // Explosive low lateral/forward evade dash!
        tgtRootPitchX = 0.52;
        tgtRootRollZ = -0.18;
        tgtSpineX = 0.24;
        tgtTorsoX = 0.28;
        tgtTorsoY = 0.32;
        tgtHeadX = -0.78;
        tgtHeadY = -0.24;
        tgtLeftLegX = -0.88;
        tgtLeftShinX = 0.92;
        tgtRightLegX = 0.78;
        tgtRightShinX = 0.22;
        tgtLeftArmX = 0.48;
        tgtLeftArmZ = 0.56;
        tgtRightArmX = -0.68;
        tgtRightArmZ = -0.56;
        tgtLeftForeX = -0.82;
        tgtRightForeX = -0.82;
        tgtCapeX = 1.15;
        tgtLeftFingerCurl = 0.85;
        tgtRightFingerCurl = 0.85;
        break;
      }

      case 'land': {
        tgtSpineX = 0.16;
        tgtTorsoX = 0.18;
        tgtHeadX = -0.2;
        tgtLeftLegX = -0.52;
        tgtLeftShinX = 0.92;
        tgtRightLegX = -0.44;
        tgtRightShinX = 0.82;
        tgtLeftArmX = 0.22;
        tgtRightArmX = 0.22;
        tgtLeftArmZ = 0.4;
        tgtRightArmZ = -0.4;
        tgtLeftForeX = -0.5;
        tgtRightForeX = -0.5;
        tgtCapeX = 0.38;
        tgtLeftFingerCurl = hasWeapon ? 0.82 : 0.42;
        tgtRightFingerCurl = hasWeapon ? 0.82 : 0.42;
        break;
      }

      case 'wave': {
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
        break;
      }
    }

    // Analytical foot grounding for normal upright states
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
      if (this.state === 'run' || this.state === 'sprint') {
        tgtHipY += Math.pow(Math.abs(s), 1.35) * (this.state === 'sprint' ? 0.075 : 0.058);
      }
    }

    const tgtLeftFootX =
      this.state === 'jump' || this.state === 'double_jump' || this.state === 'swim' || this.state === 'dive'
        ? 0.36
        : this.state === 'crouch' && !moving
          ? 0.02
          : this.state === 'run' || this.state === 'sprint'
            ? THREE.MathUtils.clamp(-(tgtLeftLegX + tgtLeftShinX) + s * 0.28, -0.7, 0.72)
            : THREE.MathUtils.clamp(-(tgtLeftLegX + tgtLeftShinX), -0.65, 0.55);
    const tgtRightFootX =
      this.state === 'jump' || this.state === 'double_jump' || this.state === 'swim' || this.state === 'dive'
        ? 0.32
        : this.state === 'crouch' && !moving
          ? 1.25
          : this.state === 'run' || this.state === 'sprint'
            ? THREE.MathUtils.clamp(-(tgtRightLegX + tgtRightShinX) - s * 0.28, -0.7, 0.72)
            : THREE.MathUtils.clamp(-(tgtRightLegX + tgtRightShinX), -0.65, 0.55);

    const maxForwardLeg = Math.max(0, -tgtLeftLegX, -tgtRightLegX);
    const maxBackLeg = Math.max(0, tgtLeftLegX, tgtRightLegX);
    const tgtSkirtFrontX = -0.04 - maxForwardLeg * 0.92;
    const tgtSkirtBackX = 0.04 + maxBackLeg * 0.85;
    const tgtSkirtSideZ =
      this.state === 'sit' || this.state === 'crouch' || this.state === 'pickup_loot'
        ? 0.26
        : 0.04 + maxForwardLeg * 0.14;

    const dampRate =
      this.state === 'attack' ||
      this.state === 'plunge_attack' ||
      this.state === 'dodge' ||
      this.state === 'land'
        ? 26
        : this.state === 'sprint' || this.state === 'run' || this.state === 'roll' || this.state === 'crouch'
          ? 22
          : 14;

    this.curHipY = THREE.MathUtils.damp(this.curHipY, tgtHipY, dampRate, safeDt);
    this.curHipsRotX = THREE.MathUtils.damp(this.curHipsRotX, tgtHipsRotX, dampRate, safeDt);
    this.curHipsRotY = THREE.MathUtils.damp(this.curHipsRotY, tgtHipsRotY, dampRate, safeDt);
    this.curHipsRotZ = THREE.MathUtils.damp(this.curHipsRotZ, tgtHipsRotZ, dampRate, safeDt);
    this.curSpineX = THREE.MathUtils.damp(this.curSpineX, tgtSpineX, dampRate, safeDt);
    this.curTorsoX = THREE.MathUtils.damp(this.curTorsoX, tgtTorsoX, dampRate, safeDt);
    this.curTorsoY = THREE.MathUtils.damp(this.curTorsoY, tgtTorsoY, dampRate, safeDt);
    this.curTorsoZ = THREE.MathUtils.damp(this.curTorsoZ, tgtTorsoZ, dampRate, safeDt);
    this.curHeadX = THREE.MathUtils.damp(this.curHeadX, tgtHeadX, dampRate, safeDt);
    this.curHeadY = THREE.MathUtils.damp(this.curHeadY, tgtHeadY, dampRate, safeDt);
    this.curLeftArmX = THREE.MathUtils.damp(this.curLeftArmX, tgtLeftArmX, dampRate, safeDt);
    this.curLeftArmZ = THREE.MathUtils.damp(this.curLeftArmZ, tgtLeftArmZ, dampRate, safeDt);
    this.curLeftArmY = THREE.MathUtils.damp(this.curLeftArmY, tgtLeftArmY, dampRate, safeDt);
    this.curLeftForeX = THREE.MathUtils.damp(this.curLeftForeX, tgtLeftForeX, dampRate, safeDt);
    this.curRightArmX = THREE.MathUtils.damp(this.curRightArmX, tgtRightArmX, dampRate, safeDt);
    this.curRightArmZ = THREE.MathUtils.damp(this.curRightArmZ, tgtRightArmZ, dampRate, safeDt);
    this.curRightArmY = THREE.MathUtils.damp(this.curRightArmY, tgtRightArmY, dampRate, safeDt);
    this.curRightForeX = THREE.MathUtils.damp(this.curRightForeX, tgtRightForeX, dampRate, safeDt);
    this.curLeftLegX = THREE.MathUtils.damp(this.curLeftLegX, tgtLeftLegX, dampRate, safeDt);
    this.curLeftLegZ = THREE.MathUtils.damp(this.curLeftLegZ, tgtLeftLegZ, dampRate, safeDt);
    this.curLeftShinX = THREE.MathUtils.damp(this.curLeftShinX, tgtLeftShinX, dampRate, safeDt);
    this.curLeftFootX = THREE.MathUtils.damp(this.curLeftFootX, tgtLeftFootX, dampRate, safeDt);
    this.curRightLegX = THREE.MathUtils.damp(this.curRightLegX, tgtRightLegX, dampRate, safeDt);
    this.curRightLegZ = THREE.MathUtils.damp(this.curRightLegZ, tgtRightLegZ, dampRate, safeDt);
    this.curRightShinX = THREE.MathUtils.damp(this.curRightShinX, tgtRightShinX, dampRate, safeDt);
    this.curRightFootX = THREE.MathUtils.damp(this.curRightFootX, tgtRightFootX, dampRate, safeDt);
    this.curCapeX = THREE.MathUtils.damp(this.curCapeX, tgtCapeX, dampRate, safeDt);
    this.curLeftFingerCurl = THREE.MathUtils.damp(this.curLeftFingerCurl, tgtLeftFingerCurl, dampRate, safeDt);
    this.curRightFingerCurl = THREE.MathUtils.damp(this.curRightFingerCurl, tgtRightFingerCurl, dampRate, safeDt);
    this.curSkirtFrontX = THREE.MathUtils.damp(this.curSkirtFrontX, tgtSkirtFrontX, dampRate + 4, safeDt);
    this.curSkirtBackX = THREE.MathUtils.damp(this.curSkirtBackX, tgtSkirtBackX, dampRate + 4, safeDt);
    this.curSkirtSideZ = THREE.MathUtils.damp(this.curSkirtSideZ, tgtSkirtSideZ, dampRate + 4, safeDt);

    if (snapRootRot) {
      this.curRootPitchX = tgtRootPitchX;
      this.curRootRollZ = tgtRootRollZ;
      this.curRootYawY = tgtRootYawY;
    } else {
      const rotLerp = Math.min(1, safeDt * 12);
      this.curRootPitchX += shortestRotDiff(this.curRootPitchX, tgtRootPitchX) * rotLerp;
      this.curRootRollZ += shortestRotDiff(this.curRootRollZ, tgtRootRollZ) * rotLerp;
      this.curRootYawY += shortestRotDiff(this.curRootYawY, tgtRootYawY) * rotLerp;
    }
    this.curRootDropY = THREE.MathUtils.damp(this.curRootDropY, tgtRootDropY, 12, safeDt);

    // Apply whole-body pivot rotation around waist so flips, roll, swim, dive, prone stay grounded!
    this.asset.root.rotation.set(this.curRootPitchX, this.curRootYawY, this.curRootRollZ, 'YXZ');
    const waistH = hipRestY;
    _pivotEuler.set(this.curRootPitchX, this.curRootYawY, this.curRootRollZ, 'YXZ');
    _pivotVec.set(0, waistH, 0).applyEuler(_pivotEuler);
    this.asset.root.position.set(
      -_pivotVec.x,
      waistH - _pivotVec.y + this.curRootDropY,
      -_pivotVec.z,
    );

    if (rig.hips && !isExternalModel) {
      rig.hips.position.y = this.curHipY;
      rig.hips.rotation.set(this.curHipsRotX, this.curHipsRotY, this.curHipsRotZ);
    }

    if (rig.spine) rig.spine.rotation.x = this.curSpineX;
    if (rig.torso) {
      rig.torso.rotation.x = this.curTorsoX;
      rig.torso.rotation.y = this.curTorsoY;
      rig.torso.rotation.z = this.curTorsoZ;
    }
    if (rig.head) {
      rig.head.rotation.x = this.curHeadX;
      rig.head.rotation.y = this.curHeadY;
    }
    if (rig.leftArm) {
      rig.leftArm.rotation.x = this.curLeftArmX;
      rig.leftArm.rotation.y = this.curLeftArmY;
      rig.leftArm.rotation.z = this.curLeftArmZ;
    }
    if (rig.leftForearm) rig.leftForearm.rotation.x = this.curLeftForeX;
    if (rig.rightArm) {
      rig.rightArm.rotation.x = this.curRightArmX;
      rig.rightArm.rotation.y = this.curRightArmY;
      rig.rightArm.rotation.z = this.curRightArmZ;
    }
    if (rig.rightForearm) rig.rightForearm.rotation.x = this.curRightForeX;
    if (rig.leftLeg) {
      rig.leftLeg.rotation.x = this.curLeftLegX;
      rig.leftLeg.rotation.z = this.curLeftLegZ;
    }
    if (rig.leftShin) rig.leftShin.rotation.x = this.curLeftShinX;
    if (rig.leftFoot) rig.leftFoot.rotation.x = this.curLeftFootX;
    if (rig.rightLeg) {
      rig.rightLeg.rotation.x = this.curRightLegX;
      rig.rightLeg.rotation.z = this.curRightLegZ;
    }
    if (rig.rightShin) rig.rightShin.rotation.x = this.curRightShinX;
    if (rig.rightFoot) rig.rightFoot.rotation.x = this.curRightFootX;
    if (rig.capeOrScarf) rig.capeOrScarf.rotation.x = this.curCapeX;
    if (rig.hairBack) {
      if (this.state === 'idle') {
        rig.hairBack.rotation.x = 0.015 + Math.sin(this.phase * 1.15) * 0.014;
        rig.hairBack.rotation.z = Math.sin(this.phase * 0.72) * 0.018;
      } else {
        // Keep back hair anchored tightly inside crown/nape while swaying smoothly
        rig.hairBack.rotation.x = Math.min(0.14, Math.max(0.01, this.curCapeX * 0.14));
        rig.hairBack.rotation.z = THREE.MathUtils.damp(rig.hairBack.rotation.z, 0, 8, safeDt);
      }
    }

    // Natural periodic eyelid blinking (~every 3.0–5.0s)
    if (this.blinkProgress >= 0) {
      this.blinkProgress += safeDt / 0.15;
      if (this.blinkProgress >= 1) {
        this.blinkProgress = -1;
        this.blinkWait = 3.0 + Math.random() * 2.0;
      }
    } else {
      this.blinkWait -= safeDt;
      if (this.blinkWait <= 0) this.blinkProgress = 0;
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

    if (rig.skirtFront) rig.skirtFront.rotation.x = this.curSkirtFrontX;
    if (rig.skirtBack) rig.skirtBack.rotation.x = this.curSkirtBackX;
    if (rig.skirtLeft) rig.skirtLeft.rotation.z = this.curSkirtSideZ;
    if (rig.skirtRight) rig.skirtRight.rotation.z = -this.curSkirtSideZ;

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

    if (rig.heldHandbag) {
      const sway =
        this.state === 'run' || this.state === 'sprint'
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

    if (rig.necklacePendants && rig.necklacePendants.length > 0) {
      const pitchSway =
        this.state === 'run' || this.state === 'sprint'
          ? 0.18 + Math.sin(this.phase * 2 - 0.6) * 0.18
          : this.state === 'walk'
            ? 0.08 + Math.sin(this.phase * 2 - 0.4) * 0.08
            : Math.sin(this.phase * 1.1) * 0.025;
      const rollSway =
        this.state === 'run' || this.state === 'sprint'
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
          hipsRotX: this.curHipsRotX,
          hipsRotY: this.curHipsRotY,
          hipsRotZ: this.curHipsRotZ,
          spineX: this.curSpineX,
          torsoX: this.curTorsoX,
          torsoY: this.curTorsoY,
          torsoZ: this.curTorsoZ,
          headX: this.curHeadX,
          headY: this.curHeadY,
          leftArmX: this.curLeftArmX,
          leftArmZ: this.curLeftArmZ,
          leftArmY: this.curLeftArmY,
          leftForeX: this.curLeftForeX,
          rightArmX: this.curRightArmX,
          rightArmZ: this.curRightArmZ,
          rightArmY: this.curRightArmY,
          rightForeX: this.curRightForeX,
          leftLegX: this.curLeftLegX,
          leftLegZ: this.curLeftLegZ,
          leftShinX: this.curLeftShinX,
          leftFootX: this.curLeftFootX,
          rightLegX: this.curRightLegX,
          rightLegZ: this.curRightLegZ,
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
      if (this.asset.vrmAvatar && this.asset.rig.hips) {
        this.asset.root.updateWorldMatrix(true, false);
        this.asset.rig.hips.updateMatrixWorld(true);
      } else {
        this.asset.root.updateMatrixWorld(true);
      }
      this.asset.clothSim.update(safeDt);
    }
  }
}
