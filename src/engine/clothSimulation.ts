import * as THREE from 'three';

export interface ClothBodyCollider {
  type: 'sphere' | 'cylinder';
  anchor?: THREE.Object3D;
  localOffset: THREE.Vector3;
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
const _prevAnchorWorld = new THREE.Vector3();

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
  private readonly colliders: ClothBodyCollider[];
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
    this.colliders = options.colliders ?? [];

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
    this.initialized = true;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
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

    // Track anchor movement for inertial sway
    _prevAnchorWorld.copy(this.lastAnchorWorld);
    this.anchor.getWorldPosition(this.lastAnchorWorld);
    this.anchorVelocity
      .subVectors(this.lastAnchorWorld, _prevAnchorWorld)
      .divideScalar(safeDt)
      .clampLength(0, 6.0);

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

      const px = this.positions[i3];
      const py = this.positions[i3 + 1];
      const pz = this.positions[i3 + 2];

      const vx = (px - this.prevPositions[i3]) * this.damping;
      const vy = (py - this.prevPositions[i3 + 1]) * this.damping;
      const vz = (pz - this.prevPositions[i3 + 2]) * this.damping;

      this.prevPositions[i3] = px;
      this.prevPositions[i3 + 1] = py;
      this.prevPositions[i3 + 2] = pz;

      // Subtle per-vertex swirl turbulence
      const phase = px * 4.5 + py * 3.8 + time * 2.4;
      const turbX = Math.sin(phase) * windBase * 0.9;
      const turbZ = Math.cos(phase * 1.15) * windBase * 0.9;

      const extX = externalWorldVel ? -externalWorldVel.x * 1.2 : 0;
      const extZ = externalWorldVel ? -externalWorldVel.z * 1.2 : 0;

      // Gentle rest-shape spring keeps flared silhouette full even in calm air
      _tmpV2.set(this.restLocal[i3], this.restLocal[i3 + 1], this.restLocal[i3 + 2]);
      _tmpV2.applyMatrix4(_tmpMat);
      const shapePull = 2.6;

      const ax = wx + turbX + extX + (_tmpV2.x - px) * shapePull;
      const ay = this.gravity + wy + (_tmpV2.y - py) * (shapePull * 0.65);
      const az = wz + turbZ + extZ + (_tmpV2.z - pz) * shapePull;

      this.positions[i3] = px + vx + ax * dtSq;
      this.positions[i3 + 1] = py + vy + ay * dtSq;
      this.positions[i3 + 2] = pz + vz + az * dtSq;
    }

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

      // Floor + Body Collider clearance (2 cm margin)
      for (let i = 0; i < this.count; i++) {
        if (this.pinned[i]) continue;
        const i3 = i * 3;
        let px = this.positions[i3];
        let py = this.positions[i3 + 1];
        let pz = this.positions[i3 + 2];

        if (py < this.floorY) {
          py = this.floorY;
        }

        for (let ci = 0; ci < this.colliders.length; ci++) {
          const col = this.colliders[ci];
          _worldPos.copy(col.localOffset);
          if (col.anchor) {
            col.anchor.localToWorld(_worldPos);
          }
          const dx = px - _worldPos.x;
          const dy = py - _worldPos.y;
          const dz = pz - _worldPos.z;
          if (col.type === 'sphere') {
            const d = Math.hypot(dx, dy, dz);
            if (d < col.radius && d > 0.0001) {
              const push = col.radius / d;
              px = _worldPos.x + dx * push;
              py = _worldPos.y + dy * push;
              pz = _worldPos.z + dz * push;
            }
          } else {
            const hh = col.halfHeight ?? 0.22;
            if (Math.abs(dy) <= hh) {
              const d = Math.hypot(dx, dz);
              if (d < col.radius && d > 0.0001) {
                const push = col.radius / d;
                px = _worldPos.x + dx * push;
                pz = _worldPos.z + dz * push;
              }
            }
          }
        }

        this.positions[i3] = px;
        this.positions[i3 + 1] = py;
        this.positions[i3 + 2] = pz;
      }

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
