import * as THREE from 'three';

export interface ClothBodyCollider {
  type: 'sphere' | 'cylinder' | 'capsule';
  anchor?: THREE.Object3D;
  localOffset: THREE.Vector3;
  /** End point in anchor local space for capsule colliders */
  endOffset?: THREE.Vector3;
  radius: number;
  halfHeight?: number;
}

export interface VerletClothOptions {
  /** Number of columns (U) and rows (V) */
  cols: number;
  rows: number;
  /** Physical width/height for open planes, or circumference mode when wrapAround = true */
  width?: number;
  height: number;
  /** When true, builds a cylindrical skirt/dress/shirt drape around the anchor */
  wrapAround?: boolean;
  topRadiusX?: number;
  topRadiusZ?: number;
  bottomRadiusX?: number;
  bottomRadiusZ?: number;
  /** Optional pleat waves baked into rest shape */
  pleatCount?: number;
  pleatAmp?: number;
  /** Additional crease/noise amplitude for wrinkled garments */
  wrinkleAmp?: number;
  /** Optional front slit angle for open jackets/coats (radians half-angle around +Z) */
  frontGapHalfAngle?: number;
  /** Rows from top (0-indexed) pinned to anchor (default 1) */
  pinnedRows?: number;
  /** Gravity acceleration (negative Y) */
  gravity?: number;
  /** Velocity damping (0.90–0.985) */
  damping?: number;
  /** Wind response factor */
  windFactor?: number;
  /** Constraint relaxation iterations */
  iterations?: number;
  /** Enable soft self-collision check (for very long/wrinkled garments) */
  selfCollision?: boolean;
  selfCollisionRadius?: number;
  /** Extra floor Y clearance in world space */
  floorY?: number;
  /** Optional local Y offset relative to anchor */
  anchorLocalOffset?: THREE.Vector3;
  /** Extra margin added to every collider radius for thick garments/scarves */
  collisionMargin?: number;
  /** Colliders in world space updated each tick */
  colliders?: ClothBodyCollider[];
}

interface Constraint {
  a: number;
  b: number;
  restLen: number;
  stiffness: number;
}

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _tmpInvMat = new THREE.Matrix4();
const _worldPos = new THREE.Vector3();
const _worldEnd = new THREE.Vector3();
const _prevAnchorWorld = new THREE.Vector3();

interface CachedWorldCollider {
  type: 'sphere' | 'cylinder' | 'capsule';
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
  halfHeight: number;
}

export class VerletClothMesh {
  public readonly mesh: THREE.Mesh;
  public readonly geometry: THREE.BufferGeometry;
  public readonly anchor: THREE.Object3D;

  private readonly cols: number;
  private readonly rows: number;
  private readonly count: number;
  private readonly positions: Float32Array;
  private readonly prevPositions: Float32Array;
  private readonly restLocal: Float32Array;
  private readonly pinned: Uint8Array;
  private readonly constraints: Constraint[] = [];
  private readonly gravity: number;
  private readonly damping: number;
  private readonly windFactor: number;
  private readonly iterations: number;
  private readonly selfCollision: boolean;
  private readonly selfCollisionRadius: number;
  private readonly floorY: number;
  private readonly anchorLocalOffset: THREE.Vector3;
  private readonly collisionMargin: number;
  private readonly colliders: ClothBodyCollider[];
  private readonly worldColliders: CachedWorldCollider[];
  private readonly wrapAround: boolean;

  private initialized = false;
  private lastAnchorWorld = new THREE.Vector3();
  private anchorVelocity = new THREE.Vector3();

  constructor(
    anchor: THREE.Object3D,
    material: THREE.Material,
    options: VerletClothOptions,
  ) {
    this.anchor = anchor;
    this.cols = Math.max(3, options.cols);
    this.rows = Math.max(3, options.rows);
    this.wrapAround = Boolean(options.wrapAround);
    this.gravity = options.gravity ?? -9.2;
    this.damping = options.damping ?? 0.965;
    this.windFactor = options.windFactor ?? 1.0;
    this.iterations = options.iterations ?? 4;
    this.selfCollision = Boolean(options.selfCollision);
    this.selfCollisionRadius = options.selfCollisionRadius ?? 0.032;
    this.floorY = options.floorY ?? 0.018;
    this.anchorLocalOffset = options.anchorLocalOffset?.clone() ?? new THREE.Vector3();
    this.collisionMargin = options.collisionMargin ?? 0;
    this.colliders = options.colliders ?? [];
    this.worldColliders = this.colliders.map((c) => ({
      type: c.type,
      ax: 0,
      ay: 0,
      az: 0,
      bx: 0,
      by: 0,
      bz: 0,
      radius: c.radius + this.collisionMargin,
      halfHeight: c.halfHeight ?? 0.22,
    }));

    const vertsPerRow = this.wrapAround ? this.cols + 1 : this.cols;
    this.count = vertsPerRow * this.rows;
    this.positions = new Float32Array(this.count * 3);
    this.prevPositions = new Float32Array(this.count * 3);
    this.restLocal = new Float32Array(this.count * 3);
    this.pinned = new Uint8Array(this.count);

    const uvs = new Float32Array(this.count * 2);
    const indices: number[] = [];

    const pinnedRows = Math.max(1, options.pinnedRows ?? 1);
    const width = options.width ?? 0.24;
    const height = options.height;
    const topRX = options.topRadiusX ?? 0.12;
    const topRZ = options.topRadiusZ ?? 0.095;
    const botRX = options.bottomRadiusX ?? topRX * 1.45;
    const botRZ = options.bottomRadiusZ ?? topRZ * 1.45;
    const pleatCount = options.pleatCount ?? 0;
    const pleatAmp = options.pleatAmp ?? 0;
    const wrinkleAmp = options.wrinkleAmp ?? 0;
    const gapHalf = options.frontGapHalfAngle ?? 0;

    for (let r = 0; r < this.rows; r++) {
      const v = r / (this.rows - 1);
      const y = this.anchorLocalOffset.y - v * height;

      for (let c = 0; c < vertsPerRow; c++) {
        const u = this.wrapAround ? c / this.cols : c / (this.cols - 1);
        const idx = r * vertsPerRow + c;
        let lx = 0;
        let lz = 0;
        let ly = y;

        if (this.wrapAround) {
          const theta =
            gapHalf > 0.01
              ? gapHalf + u * (Math.PI * 2 - gapHalf * 2)
              : u * Math.PI * 2;
          const rx = THREE.MathUtils.lerp(topRX, botRX, Math.pow(v, 0.88));
          const rz = THREE.MathUtils.lerp(topRZ, botRZ, Math.pow(v, 0.88));
          const pleat =
            pleatAmp > 0 ? Math.sin(theta * pleatCount) * pleatAmp * (0.25 + 0.75 * v) : 0;
          const wrinkle =
            wrinkleAmp > 0
              ? (Math.sin(theta * 7 + v * 17) * 0.55 +
                  Math.cos(theta * 13 - v * 23) * 0.45) *
                wrinkleAmp *
                Math.min(1, v * 2.2)
              : 0;
          lx = this.anchorLocalOffset.x + Math.sin(theta) * (rx + pleat + wrinkle);
          lz = this.anchorLocalOffset.z + Math.cos(theta) * (rz + pleat + wrinkle);
        } else {
          const xBase = (u - 0.5) * width;
          const ripple =
            (pleatAmp > 0 ? Math.sin(u * Math.PI * (pleatCount || 4)) * pleatAmp * v : 0) +
            (wrinkleAmp > 0
              ? Math.sin(u * 14 + v * 18) * wrinkleAmp * Math.min(1, v * 2.0)
              : 0);
          lx = this.anchorLocalOffset.x + xBase;
          lz = this.anchorLocalOffset.z + ripple;
          ly += Math.cos(u * 9 + v * 13) * wrinkleAmp * 0.25 * v;
        }

        this.restLocal[idx * 3] = lx;
        this.restLocal[idx * 3 + 1] = ly;
        this.restLocal[idx * 3 + 2] = lz;
        this.positions[idx * 3] = lx;
        this.positions[idx * 3 + 1] = ly;
        this.positions[idx * 3 + 2] = lz;
        this.prevPositions[idx * 3] = lx;
        this.prevPositions[idx * 3 + 1] = ly;
        this.prevPositions[idx * 3 + 2] = lz;

        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = 1 - v;

        if (r < pinnedRows) {
          this.pinned[idx] = 1;
        }
      }
    }

    // Build triangles
    for (let r = 0; r < this.rows - 1; r++) {
      for (let c = 0; c < vertsPerRow - 1; c++) {
        const a = r * vertsPerRow + c;
        const b = a + 1;
        const d = (r + 1) * vertsPerRow + c;
        const e = d + 1;
        indices.push(a, d, b);
        indices.push(b, d, e);
      }
    }

    // Structural, shear, and bend constraints
    const addConstraint = (a: number, b: number, stiffness: number) => {
      const dx = this.restLocal[b * 3] - this.restLocal[a * 3];
      const dy = this.restLocal[b * 3 + 1] - this.restLocal[a * 3 + 1];
      const dz = this.restLocal[b * 3 + 2] - this.restLocal[a * 3 + 2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.0005) {
        this.constraints.push({ a, b, restLen: dist, stiffness });
      }
    };

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < vertsPerRow; c++) {
        const idx = r * vertsPerRow + c;
        if (c < vertsPerRow - 1) {
          addConstraint(idx, idx + 1, 0.92);
        }
        if (r < this.rows - 1) {
          addConstraint(idx, idx + vertsPerRow, 0.98);
        }
        if (r < this.rows - 1 && c < vertsPerRow - 1) {
          addConstraint(idx, idx + vertsPerRow + 1, 0.55);
          addConstraint(idx + 1, idx + vertsPerRow, 0.55);
        }
        if (r < this.rows - 2) {
          addConstraint(idx, idx + vertsPerRow * 2, 0.35);
        }
        if (c < vertsPerRow - 2) {
          addConstraint(idx, idx + 2, 0.25);
        }
      }
    }

    // Keep wrapAround seam closed when not open-front
    if (this.wrapAround && gapHalf <= 0.01) {
      for (let r = 0; r < this.rows; r++) {
        const first = r * vertsPerRow;
        const last = first + this.cols;
        addConstraint(first, last, 1.0);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(indices);
    this.geometry.computeVertexNormals();

    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    // Mesh lives in scene root space so Verlet positions are pure world space!
    this.mesh.matrixAutoUpdate = true;
  }

  public snapToAnchor(): void {
    this.anchor.updateWorldMatrix(true, false);
    _tmpMat.copy(this.anchor.matrixWorld);
    for (let i = 0; i < this.count; i++) {
      _tmpV1.set(
        this.restLocal[i * 3],
        this.restLocal[i * 3 + 1],
        this.restLocal[i * 3 + 2],
      );
      _tmpV1.applyMatrix4(_tmpMat);
      this.positions[i * 3] = _tmpV1.x;
      this.positions[i * 3 + 1] = _tmpV1.y;
      this.positions[i * 3 + 2] = _tmpV1.z;
      this.prevPositions[i * 3] = _tmpV1.x;
      this.prevPositions[i * 3 + 1] = _tmpV1.y;
      this.prevPositions[i * 3 + 2] = _tmpV1.z;
    }
    this.anchor.getWorldPosition(this.lastAnchorWorld);
    this.refreshWorldColliders();
    this.resolveCollisions();
    this.initialized = true;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  private refreshWorldColliders(): void {
    for (let ci = 0; ci < this.colliders.length; ci++) {
      const col = this.colliders[ci];
      const wc = this.worldColliders[ci];
      if (col.anchor) {
        col.anchor.updateWorldMatrix(true, false);
      }
      _worldPos.copy(col.localOffset);
      if (col.anchor) {
        col.anchor.localToWorld(_worldPos);
      }
      wc.ax = _worldPos.x;
      wc.ay = _worldPos.y;
      wc.az = _worldPos.z;
      wc.radius = col.radius + this.collisionMargin;
      if (col.type === 'capsule' && col.endOffset) {
        _worldEnd.copy(col.endOffset);
        if (col.anchor) {
          col.anchor.localToWorld(_worldEnd);
        }
        wc.bx = _worldEnd.x;
        wc.by = _worldEnd.y;
        wc.bz = _worldEnd.z;
      } else {
        wc.bx = wc.ax;
        wc.by = wc.ay;
        wc.bz = wc.az;
      }
    }
  }

  private resolveCollisions(): void {
    const colCount = this.worldColliders.length;
    for (let i = 0; i < this.count; i++) {
      if (this.pinned[i]) continue;
      const i3 = i * 3;
      let px = this.positions[i3];
      let py = this.positions[i3 + 1];
      let pz = this.positions[i3 + 2];

      if (py < this.floorY) {
        py = this.floorY;
      }

      for (let ci = 0; ci < colCount; ci++) {
        const wc = this.worldColliders[ci];
        if (wc.type === 'sphere') {
          const dx = px - wc.ax;
          const dy = py - wc.ay;
          const dz = pz - wc.az;
          const dSq = dx * dx + dy * dy + dz * dz;
          const r = wc.radius;
          if (dSq < r * r && dSq > 0.0000001) {
            const push = r / Math.sqrt(dSq);
            px = wc.ax + dx * push;
            py = wc.ay + dy * push;
            pz = wc.az + dz * push;
          }
        } else if (wc.type === 'capsule') {
          const abx = wc.bx - wc.ax;
          const aby = wc.by - wc.ay;
          const abz = wc.bz - wc.az;
          const abLenSq = abx * abx + aby * aby + abz * abz;
          let t = 0;
          if (abLenSq > 0.000001) {
            t =
              ((px - wc.ax) * abx + (py - wc.ay) * aby + (pz - wc.az) * abz) /
              abLenSq;
            if (t < 0) t = 0;
            else if (t > 1) t = 1;
          }
          const cx = wc.ax + abx * t;
          const cy = wc.ay + aby * t;
          const cz = wc.az + abz * t;
          const dx = px - cx;
          const dy = py - cy;
          const dz = pz - cz;
          const dSq = dx * dx + dy * dy + dz * dz;
          const r = wc.radius;
          if (dSq < r * r && dSq > 0.0000001) {
            const push = r / Math.sqrt(dSq);
            px = cx + dx * push;
            py = cy + dy * push;
            pz = cz + dz * push;
          }
        } else {
          const dx = px - wc.ax;
          const dy = py - wc.ay;
          const dz = pz - wc.az;
          if (Math.abs(dy) <= wc.halfHeight) {
            const dSq = dx * dx + dz * dz;
            const r = wc.radius;
            if (dSq < r * r && dSq > 0.0000001) {
              const push = r / Math.sqrt(dSq);
              px = wc.ax + dx * push;
              pz = wc.az + dz * push;
            }
          }
        }
      }

      this.positions[i3] = px;
      this.positions[i3 + 1] = py;
      this.positions[i3 + 2] = pz;
    }
  }

  public update(
    dt: number,
    time: number,
    windStrength: number,
    externalWorldVel?: THREE.Vector3,
  ): void {
    if (!this.mesh.parent) return;
    const safeDt = Math.min(Math.max(dt, 0.004), 0.033);
    const dtSq = safeDt * safeDt;

    this.anchor.updateWorldMatrix(true, false);
    _tmpMat.copy(this.anchor.matrixWorld);

    if (!this.initialized) {
      this.snapToAnchor();
      return;
    }

    // Track anchor movement for inertial sway & locomotion frame compensation
    _prevAnchorWorld.copy(this.lastAnchorWorld);
    this.anchor.getWorldPosition(this.lastAnchorWorld);
    const adx = this.lastAnchorWorld.x - _prevAnchorWorld.x;
    const ady = this.lastAnchorWorld.y - _prevAnchorWorld.y;
    const adz = this.lastAnchorWorld.z - _prevAnchorWorld.z;
    const anchorDist = Math.hypot(adx, ady, adz);

    // If character teleports or moves abruptly (e.g., reset / flip frame jump), snap cloth immediately
    if (anchorDist > 0.35) {
      this.snapToAnchor();
      return;
    }

    // Carry unpinned cloth along with world locomotion (keeps 12% natural inertial trail)
    const follow = anchorDist > 0.002 ? 0.88 : 0;
    const fdx = adx * follow;
    const fdy = ady * follow;
    const fdz = adz * follow;

    this.anchorVelocity
      .subVectors(this.lastAnchorWorld, _prevAnchorWorld)
      .divideScalar(safeDt)
      .clampLength(0, 12.0);

    // Transform parent world matrix inverse so vertex buffer stays aligned if root moves/scales
    this.mesh.parent.updateWorldMatrix(true, false);
    _tmpInvMat.copy(this.mesh.parent.matrixWorld).invert();

    // Dynamic gust + gentle swirl wind vector (in world space)
    const gust = 0.55 + 0.45 * Math.sin(time * 1.9 + 0.4) + 0.28 * Math.sin(time * 3.7);
    const windBase = windStrength * this.windFactor * gust;
    const wx = Math.sin(time * 1.15) * windBase * 2.8 + windBase * 1.15;
    const wy = Math.cos(time * 2.1) * windBase * 0.45;
    const wz = Math.cos(time * 0.92) * windBase * 2.4 - windBase * 1.65;

    // 1. Verlet integration
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (this.pinned[i]) {
        _tmpV1.set(this.restLocal[i3], this.restLocal[i3 + 1], this.restLocal[i3 + 2]);
        _tmpV1.applyMatrix4(_tmpMat);
        this.positions[i3] = _tmpV1.x;
        this.positions[i3 + 1] = _tmpV1.y;
        this.positions[i3 + 2] = _tmpV1.z;
        this.prevPositions[i3] = _tmpV1.x;
        this.prevPositions[i3 + 1] = _tmpV1.y;
        this.prevPositions[i3 + 2] = _tmpV1.z;
        continue;
      }

      const px = this.positions[i3] + fdx;
      const py = this.positions[i3 + 1] + fdy;
      const pz = this.positions[i3 + 2] + fdz;
      const ppx = this.prevPositions[i3] + fdx;
      const ppy = this.prevPositions[i3 + 1] + fdy;
      const ppz = this.prevPositions[i3 + 2] + fdz;

      const vx = (px - ppx) * this.damping;
      const vy = (py - ppy) * this.damping;
      const vz = (pz - ppz) * this.damping;

      this.prevPositions[i3] = px;
      this.prevPositions[i3 + 1] = py;
      this.prevPositions[i3 + 2] = pz;

      // Subtle per-vertex swirl turbulence
      const phase = px * 4.5 + py * 3.8 + time * 2.4;
      const turbX = Math.sin(phase) * windBase * 0.9;
      const turbZ = Math.cos(phase * 1.15) * windBase * 0.9;

      const extX = externalWorldVel ? -externalWorldVel.x * 1.2 : 0;
      const extZ = externalWorldVel ? -externalWorldVel.z * 1.2 : 0;

      // Adaptive rest-shape spring keeps natural breeze sway when calm,
      // yet prevents back hair/cloth from inverting into a stiff slab during flips/attacks
      _tmpV2.set(this.restLocal[i3], this.restLocal[i3 + 1], this.restLocal[i3 + 2]);
      _tmpV2.applyMatrix4(_tmpMat);
      const restDx = _tmpV2.x - px;
      const restDy = _tmpV2.y - py;
      const restDz = _tmpV2.z - pz;
      const restDist = Math.hypot(restDx, restDy, restDz);
      const motionBoost = Math.min(24, anchorDist * 55 + (restDist > 0.2 ? (restDist - 0.2) * 32 : 0));
      const shapePull = 3.2 + motionBoost;

      const ax = wx + turbX + extX + restDx * shapePull;
      const ay = this.gravity + wy + restDy * (shapePull * 0.8);
      const az = wz + turbZ + extZ + restDz * shapePull;

      let nx = px + vx + ax * dtSq;
      let ny = py + vy + ay * dtSq;
      let nz = pz + vz + az * dtSq;

      // Clamp local per-frame displacement (after locomotion follow) to prevent tunneling
      const stepX = nx - px;
      const stepY = ny - py;
      const stepZ = nz - pz;
      const maxStep = 0.068;
      const stepSq = stepX * stepX + stepY * stepY + stepZ * stepZ;
      if (stepSq > maxStep * maxStep) {
        const s = maxStep / Math.sqrt(stepSq);
        nx = px + stepX * s;
        ny = py + stepY * s;
        nz = pz + stepZ * s;
      }

      // Soft tether prevents vertices from inverting wildly above the head/shoulders on fast flips
      const postDx = nx - _tmpV2.x;
      const postDy = ny - _tmpV2.y;
      const postDz = nz - _tmpV2.z;
      const postDist = Math.hypot(postDx, postDy, postDz);
      const maxTether = 0.16;
      if (postDist > maxTether) {
        const s = maxTether / postDist;
        nx = _tmpV2.x + postDx * s;
        ny = _tmpV2.y + postDy * s;
        nz = _tmpV2.z + postDz * s;
        this.prevPositions[i3] = THREE.MathUtils.lerp(this.prevPositions[i3], nx, 0.82);
        this.prevPositions[i3 + 1] = THREE.MathUtils.lerp(this.prevPositions[i3 + 1], ny, 0.82);
        this.prevPositions[i3 + 2] = THREE.MathUtils.lerp(this.prevPositions[i3 + 2], nz, 0.82);
      }

      this.positions[i3] = nx;
      this.positions[i3 + 1] = ny;
      this.positions[i3 + 2] = nz;
    }

    // Refresh world-space collider segments once per tick
    this.refreshWorldColliders();

    // 2. Constraint relaxation + collisions
    for (let iter = 0; iter < this.iterations; iter++) {
      for (let k = 0; k < this.constraints.length; k++) {
        const con = this.constraints[k];
        const a3 = con.a * 3;
        const b3 = con.b * 3;
        const dx = this.positions[b3] - this.positions[a3];
        const dy = this.positions[b3 + 1] - this.positions[a3 + 1];
        const dz = this.positions[b3 + 2] - this.positions[a3 + 2];
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.00001) continue;
        const diff = ((dist - con.restLen) / dist) * con.stiffness;
        const aPin = this.pinned[con.a];
        const bPin = this.pinned[con.b];
        if (aPin && bPin) continue;
        if (aPin) {
          this.positions[b3] -= dx * diff;
          this.positions[b3 + 1] -= dy * diff;
          this.positions[b3 + 2] -= dz * diff;
        } else if (bPin) {
          this.positions[a3] += dx * diff;
          this.positions[a3 + 1] += dy * diff;
          this.positions[a3 + 2] += dz * diff;
        } else {
          const half = diff * 0.5;
          this.positions[a3] += dx * half;
          this.positions[a3 + 1] += dy * half;
          this.positions[a3 + 2] += dz * half;
          this.positions[b3] -= dx * half;
          this.positions[b3 + 1] -= dy * half;
          this.positions[b3 + 2] -= dz * half;
        }
      }

      // Floor + 3D Body/Arm/Hand Collider clearance
      this.resolveCollisions();

      // Optional soft self-collision on every other iteration (keeps long wrinkled shirts/dresses crisp)
      if (this.selfCollision && iter === 0) {
        const minD = this.selfCollisionRadius;
        const minDSq = minD * minD;
        const stride = 2; // lightweight sampling so mobile stays 60fps
        for (let i = 0; i < this.count; i += stride) {
          if (this.pinned[i]) continue;
          const i3 = i * 3;
          for (let j = i + stride; j < this.count; j += stride) {
            if (this.pinned[j]) continue;
            const j3 = j * 3;
            const dx = this.positions[j3] - this.positions[i3];
            const dy = this.positions[j3 + 1] - this.positions[i3 + 1];
            const dz = this.positions[j3 + 2] - this.positions[i3 + 2];
            const dSq = dx * dx + dy * dy + dz * dz;
            if (dSq > 0.00001 && dSq < minDSq) {
              const d = Math.sqrt(dSq);
              const push = ((minD - d) / d) * 0.22;
              this.positions[i3] -= dx * push;
              this.positions[i3 + 1] -= dy * push;
              this.positions[i3 + 2] -= dz * push;
              this.positions[j3] += dx * push;
              this.positions[j3 + 1] += dy * push;
              this.positions[j3 + 2] += dz * push;
            }
          }
        }
      }
    }

    // Final collision projection guarantees no vertex ends inside body/arms/hands
    this.resolveCollisions();

    // 3. Copy world positions into geometry attribute (mesh itself lives in scene/world space)
    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  public attachToWorldRoot(worldRoot: THREE.Object3D): void {
    worldRoot.add(this.mesh);
    this.snapToAnchor();
  }

  public dispose(): void {
    this.mesh.parent?.remove(this.mesh);
    this.geometry.dispose();
  }
}

export class ClothSimulationManager {
  private readonly clothes: VerletClothMesh[] = [];
  private time = 0;
  public windStrength = 0.55;

  public add(cloth: VerletClothMesh): void {
    this.clothes.push(cloth);
  }

  public attachAll(worldRoot: THREE.Object3D): void {
    for (const c of this.clothes) {
      c.attachToWorldRoot(worldRoot);
    }
  }

  public update(dt: number, externalVel?: THREE.Vector3): void {
    this.time += dt;
    for (let i = 0; i < this.clothes.length; i++) {
      this.clothes[i].update(dt, this.time, this.windStrength, externalVel);
    }
  }

  public dispose(): void {
    for (const c of this.clothes) {
      c.dispose();
    }
    this.clothes.length = 0;
  }
}
