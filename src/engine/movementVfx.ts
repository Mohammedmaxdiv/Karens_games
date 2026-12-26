import * as THREE from 'three';

interface TransientRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  riseSpeed: number;
}

interface LootGem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface SpeedStreak {
  mesh: THREE.Mesh;
  localZ: number;
  speed: number;
  offsetX: number;
  offsetY: number;
}

interface DustPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

function createSlashGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    const vGrad = ctx.createLinearGradient(0, 0, 0, 64);
    vGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    vGrad.addColorStop(0.35, 'rgba(255,255,255,0.68)');
    vGrad.addColorStop(0.75, 'rgba(255,255,255,1)');
    vGrad.addColorStop(0.95, 'rgba(255,255,255,0.58)');
    vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 256, 64);

    // Taper smoothly along arc ends
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    hGrad.addColorStop(0.28, 'rgba(255,255,255,0.75)');
    hGrad.addColorStop(0.72, 'rgba(255,255,255,1)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 256, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lightweight, zero-external-asset 3D VFX system for the complete movement controller:
 * double-jump ring, layered melee slash crescent, hexagonal energy shield, dash streaks,
 * water ripples, billowing dust puffs, and loot crystal bursts.
 */
export class MovementVfxSystem {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly rings: TransientRing[] = [];
  private readonly gems: LootGem[] = [];
  private readonly puffs: DustPuff[] = [];
  private readonly ringGeo = new THREE.TorusGeometry(0.45, 0.045, 8, 32);
  private readonly gemGeo = new THREE.OctahedronGeometry(0.11, 0);
  private readonly puffGeo = new THREE.SphereGeometry(0.16, 10, 8);

  // Persistent attached-to-player VFX nodes
  private readonly shieldGroup = new THREE.Group();
  private readonly shieldMat: THREE.MeshBasicMaterial;
  private readonly shieldWireMat: THREE.LineBasicMaterial;
  private shieldVisible = false;

  private readonly slashPivot = new THREE.Group();
  private readonly slashMesh: THREE.Mesh;
  private readonly slashCoreMesh: THREE.Mesh;
  private readonly slashMat: THREE.MeshBasicMaterial;
  private readonly slashCoreMat: THREE.MeshBasicMaterial;
  private readonly slashTex: THREE.CanvasTexture;
  private slashAge = 99;
  private slashDur = 0.28;
  private slashStep: 0 | 1 | 2 = 0;

  private readonly streaksGroup = new THREE.Group();
  private readonly streaks: SpeedStreak[] = [];
  private readonly streakMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.scene.add(this.root);

    // 1. Hexagonal energy shield (Blocking stance)
    const hexGeo = new THREE.CircleGeometry(0.44, 6);
    this.shieldMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const hexMesh = new THREE.Mesh(hexGeo, this.shieldMat);
    const hexEdges = new THREE.EdgesGeometry(hexGeo);
    this.shieldWireMat = new THREE.LineBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0,
    });
    const hexLine = new THREE.LineSegments(hexEdges, this.shieldWireMat);
    hexLine.position.z = 0.005;
    this.shieldGroup.add(hexMesh, hexLine);
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.27, 6),
      new THREE.MeshBasicMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    innerRing.position.z = 0.01;
    this.shieldGroup.add(innerRing);
    this.shieldGroup.visible = false;
    this.root.add(this.shieldGroup);

    // 2. Layered tapered melee cyan slash arc crescent (Attack 3-hit combo)
    this.slashTex = createSlashGlowTexture();
    const slashGeo = new THREE.RingGeometry(0.76, 1.46, 36, 1, -Math.PI * 0.45, Math.PI * 0.9);
    const coreGeo = new THREE.RingGeometry(1.18, 1.38, 32, 1, -Math.PI * 0.36, Math.PI * 0.72);
    this.slashMat = new THREE.MeshBasicMaterial({
      map: this.slashTex,
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.slashCoreMat = new THREE.MeshBasicMaterial({
      map: this.slashTex,
      color: '#f0f9ff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.slashMesh = new THREE.Mesh(slashGeo, this.slashMat);
    this.slashMesh.rotation.x = Math.PI / 2;
    this.slashCoreMesh = new THREE.Mesh(coreGeo, this.slashCoreMat);
    this.slashCoreMesh.rotation.x = Math.PI / 2;
    this.slashCoreMesh.position.y = 0.015;
    this.slashPivot.add(this.slashMesh, this.slashCoreMesh);
    this.slashPivot.visible = false;
    this.root.add(this.slashPivot);

    // 3. Directional speed/dash streaks (Sprint / Dodge / Slide)
    this.streakMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const streakGeo = new THREE.BoxGeometry(0.026, 0.026, 1.15);
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(streakGeo, this.streakMat);
      const offsetX = (i % 2 === 0 ? 1 : -1) * (0.42 + (i % 3) * 0.24);
      const offsetY = 0.45 + ((i * 0.37) % 1.15);
      const localZ = -((i * 0.5) % 2.2);
      mesh.position.set(offsetX, offsetY, localZ);
      this.streaksGroup.add(mesh);
      this.streaks.push({
        mesh,
        localZ,
        speed: 10 + (i % 3) * 4,
        offsetX,
        offsetY,
      });
    }
    this.streaksGroup.visible = false;
    this.root.add(this.streaksGroup);
  }

  public spawnRing(
    pos: THREE.Vector3,
    color = '#38bdf8',
    startScale = 0.45,
    endScale = 2.3,
    maxAge = 0.45,
    riseSpeed = 0.35,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.copy(pos);
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);
    this.rings.push({ mesh, mat, age: 0, maxAge, startScale, endScale, riseSpeed });
  }

  public spawnDoubleJump(pos: THREE.Vector3): void {
    this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.08, pos.z), '#38bdf8', 0.45, 2.55, 0.46, 0.4);
    this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.14, pos.z), '#e0f2fe', 0.28, 1.45, 0.32, 1.4);
  }

  public spawnWaterSplash(pos: THREE.Vector3, waterY: number): void {
    this.spawnRing(new THREE.Vector3(pos.x, waterY + 0.03, pos.z), '#7dd3fc', 0.4, 2.7, 0.58, 0.02);
    this.spawnRing(new THREE.Vector3(pos.x, waterY + 0.05, pos.z), '#f0f9ff', 0.25, 1.6, 0.42, 0.16);
  }

  public spawnDustPuff(pos: THREE.Vector3): void {
    const puffColors = ['#cbd5e1', '#94a3b8', '#e2e8f0'];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.9;
      const mat = new THREE.MeshBasicMaterial({
        color: puffColors[i % puffColors.length],
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.puffGeo, mat);
      mesh.position.set(
        pos.x + Math.cos(ang) * 0.18,
        pos.y + 0.1 + Math.random() * 0.08,
        pos.z + Math.sin(ang) * 0.18,
      );
      const startScale = 0.55 + Math.random() * 0.35;
      mesh.scale.set(startScale, startScale * 0.72, startScale);
      this.root.add(mesh);
      this.puffs.push({
        mesh,
        mat,
        vel: new THREE.Vector3(
          Math.cos(ang) * (0.65 + Math.random() * 0.55),
          0.45 + Math.random() * 0.45,
          Math.sin(ang) * (0.65 + Math.random() * 0.55),
        ),
        age: 0,
        maxAge: 0.45 + Math.random() * 0.2,
        startScale,
        endScale: startScale * 2.35,
      });
    }
  }

  public spawnSlash(
    playerPos: THREE.Vector3,
    playerYaw: number,
    step: 0 | 1 | 2,
    colorHex = '#38bdf8',
  ): void {
    this.slashStep = step;
    this.slashAge = 0;
    this.slashDur = 0.28;
    this.slashMat.color.set(colorHex);
    this.slashCoreMat.color.set(colorHex === '#ef4444' ? '#fef08a' : '#f0f9ff');
    this.slashPivot.visible = true;
    this.slashPivot.position.set(playerPos.x, playerPos.y + 1.08, playerPos.z);
    if (step === 0) {
      this.slashPivot.rotation.set(0.18, playerYaw - 0.65, 0.18);
    } else if (step === 1) {
      this.slashPivot.rotation.set(-0.22, playerYaw + 0.85, -0.35);
    } else {
      this.slashPivot.rotation.set(0.05, playerYaw, Math.PI * 0.5);
    }
  }

  public spawnPlungeTrail(pos: THREE.Vector3, colorHex = '#38bdf8'): void {
    this.spawnRing(
      new THREE.Vector3(pos.x, pos.y + 0.45, pos.z),
      colorHex,
      0.55,
      1.35,
      0.28,
      2.6,
    );
  }

  public spawnPlungeImpact(pos: THREE.Vector3, colorHex = '#38bdf8', secondaryHex = '#ef4444'): void {
    // Ground-slam expanding shockwave rings + fiery/icy crystal burst + dust cloud
    this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.12, pos.z), colorHex, 0.45, 5.2, 0.58, 0.35);
    this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.22, pos.z), secondaryHex, 0.3, 3.6, 0.48, 0.9);
    this.spawnDustPuff(pos);
    const colors = [colorHex, secondaryHex, '#ffffff', '#f5d77f'];
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.2;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.gemGeo, mat);
      mesh.position.set(pos.x + Math.cos(ang) * 0.3, pos.y + 0.28, pos.z + Math.sin(ang) * 0.3);
      mesh.scale.setScalar(0.9 + Math.random() * 0.6);
      this.root.add(mesh);
      this.gems.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(ang) * (2.6 + Math.random() * 2.2),
          3.4 + Math.random() * 2.2,
          Math.sin(ang) * (2.6 + Math.random() * 2.2),
        ),
        age: 0,
        maxAge: 0.65 + Math.random() * 0.28,
      });
    }
  }

  public spawnLootBurst(pos: THREE.Vector3): void {
    this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.42, pos.z), '#38bdf8', 0.35, 2.2, 0.6, 0.6);
    const colors = ['#38bdf8', '#a5f3fc', '#f5d77f', '#60a5fa'];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.gemGeo, mat);
      mesh.position.set(pos.x + Math.cos(ang) * 0.2, pos.y + 0.45, pos.z + Math.sin(ang) * 0.2);
      this.root.add(mesh);
      this.gems.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(ang) * (1.2 + Math.random() * 0.9),
          2.6 + Math.random() * 1.4,
          Math.sin(ang) * (1.2 + Math.random() * 0.9),
        ),
        age: 0,
        maxAge: 1.05 + Math.random() * 0.35,
      });
    }
  }

  public setShieldActive(active: boolean): void {
    this.shieldVisible = active;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    showSpeedStreaks: boolean,
  ): void {
    // 1. Expanding rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.root.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      const eased = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, eased));
      r.mesh.position.y += r.riseSpeed * dt;
      r.mat.opacity = (1 - t) * 0.88;
    }

    // 1b. Soft billowing dust puffs
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.root.remove(p.mesh);
        p.mat.dispose();
        this.puffs.splice(i, 1);
        continue;
      }
      const t = p.age / p.maxAge;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.92);
      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.set(s, s * 0.72, s);
      p.mat.opacity = (1 - t) * 0.4;
    }

    // 2. Loot crystal gems burst
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.age += dt;
      if (g.age >= g.maxAge) {
        this.root.remove(g.mesh);
        (g.mesh.material as THREE.Material).dispose();
        this.gems.splice(i, 1);
        continue;
      }
      g.vel.y -= 4.2 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      g.mesh.rotation.y += dt * 5.0;
      g.mesh.rotation.x += dt * 2.5;
      const t = g.age / g.maxAge;
      (g.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - Math.pow(t, 2);
      g.mesh.scale.setScalar(1 - t * 0.5);
    }

    // 3. Blocking hex shield
    const targetShieldOp = this.shieldVisible ? 0.34 : 0;
    this.shieldMat.opacity = THREE.MathUtils.damp(this.shieldMat.opacity, targetShieldOp, 18, dt);
    this.shieldWireMat.opacity = THREE.MathUtils.damp(
      this.shieldWireMat.opacity,
      this.shieldVisible ? 0.92 : 0,
      18,
      dt,
    );
    this.shieldGroup.visible = this.shieldMat.opacity > 0.01;
    if (this.shieldGroup.visible) {
      const fwdX = Math.sin(playerYaw);
      const fwdZ = Math.cos(playerYaw);
      const rightX = Math.cos(playerYaw);
      const rightZ = -Math.sin(playerYaw);
      this.shieldGroup.position.set(
        playerPos.x + fwdX * 0.78 + rightX * 0.14,
        playerPos.y + 1.18,
        playerPos.z + fwdZ * 0.78 + rightZ * 0.14,
      );
      this.shieldGroup.rotation.set(0, playerYaw, this.shieldGroup.rotation.z + dt * 0.35);
    }

    // 4. Melee slash arc sweep
    if (this.slashAge < this.slashDur) {
      this.slashAge += dt;
      const t = Math.min(1, this.slashAge / this.slashDur);
      this.slashPivot.position.set(playerPos.x, playerPos.y + 1.08, playerPos.z);
      const dir = this.slashStep === 1 ? -1 : 1;
      const rotZ = dir * (t * 2.2 - 1.1);
      this.slashMesh.rotation.z = rotZ;
      this.slashCoreMesh.rotation.z = rotZ;
      this.slashPivot.scale.setScalar(0.85 + t * 0.45);
      this.slashMat.opacity = Math.sin(t * Math.PI) * 0.9;
      this.slashCoreMat.opacity = Math.sin(t * Math.PI) * 0.95;
      this.slashPivot.visible = true;
    } else {
      this.slashPivot.visible = false;
    }

    // 5. Speed / Dodge / Slide streaks
    const targetStreakOp = showSpeedStreaks ? 0.65 : 0;
    this.streakMat.opacity = THREE.MathUtils.damp(this.streakMat.opacity, targetStreakOp, 16, dt);
    this.streaksGroup.visible = this.streakMat.opacity > 0.02;
    if (this.streaksGroup.visible) {
      this.streaksGroup.position.copy(playerPos);
      this.streaksGroup.rotation.y = playerYaw;
      for (const st of this.streaks) {
        st.localZ -= st.speed * dt;
        if (st.localZ < -2.6) st.localZ = 0.6;
        st.mesh.position.z = st.localZ;
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.ringGeo.dispose();
    this.gemGeo.dispose();
    this.puffGeo.dispose();
    this.slashTex.dispose();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
