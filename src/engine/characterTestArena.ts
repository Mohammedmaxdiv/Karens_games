import * as THREE from 'three';

interface BoxPlatform {
  kind: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

interface RampPlatform {
  kind: 'ramp';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Direction along which height rises from 0 to topY */
  axis: 'x' | 'z';
  dir: 1 | -1;
  topY: number;
}

type ArenaCollider = BoxPlatform | RampPlatform;

export interface OpenTestArena {
  arenaGroup: THREE.Group;
  keyLight: THREE.DirectionalLight;
  arenaRadius: number;
  update: (playerPos: THREE.Vector3) => void;
  /** Returns highest walkable surface Y beneath (x, z) reachable from currentY */
  getGroundHeight: (x: number, z: number, currentY: number) => number;
  /** Pushes player XZ cleanly outside solid blocks taller than step-up height */
  resolveHorizontalCollision: (pos: THREE.Vector3, radius: number) => void;
}

function createOpenGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0e1424';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#121a2e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillRect(256, 256, 256, 256);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 510, 510);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 128; i < 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds an open 3D movement & physics test arena featuring a clean spawn circle
 * surrounded by minimalist stairs, an elevated platform, a walkable ramp, escalating
 * jump blocks, and slalom pillars for verifying animations, cloth flow, and collisions.
 */
export function buildOpenTestArena(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): OpenTestArena {
  const arenaGroup = new THREE.Group();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const colliders: ArenaCollider[] = [];

  scene.background = new THREE.Color('#091020');
  scene.fog = new THREE.FogExp2('#091020', 0.0085);

  const hemi = new THREE.HemisphereLight('#a8c8ff', '#161c2b', 0.95);
  arenaGroup.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff2d6', 2.05);
  keyLight.position.set(16, 26, 14);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  const d = 18;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 70;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  arenaGroup.add(keyLight);
  arenaGroup.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight('#60b4ff', 0.7);
  rimLight.position.set(-18, 14, -20);
  arenaGroup.add(rimLight);

  const floorMat = new THREE.MeshStandardMaterial({
    map: createOpenGridTexture(maxAniso),
    roughness: 0.82,
    metalness: 0.08,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  // Origin ring marker at (0, 0, 0)
  const originRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 1.85, 48),
    new THREE.MeshBasicMaterial({
      color: '#d4af37',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  originRing.rotation.x = -Math.PI / 2;
  originRing.position.y = 0.01;
  arenaGroup.add(originRing);

  const blockMat = new THREE.MeshStandardMaterial({
    color: '#1b263f',
    roughness: 0.65,
    metalness: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#d4af37',
    roughness: 0.36,
    metalness: 0.68,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: '#08eaa0',
    emissive: '#059669',
    emissiveIntensity: 0.38,
    roughness: 0.35,
  });

  const addBlock = (cx: number, cz: number, w: number, depth: number, h: number, trimTop = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), blockMat);
    mesh.position.set(cx, h * 0.5, cz);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    arenaGroup.add(mesh);

    if (trimTop) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.045, depth + 0.04), trimMat);
      strip.position.set(cx, h - 0.025, cz);
      arenaGroup.add(strip);
    }

    colliders.push({
      kind: 'box',
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - depth * 0.5,
      maxZ: cz + depth * 0.5,
      topY: h,
    });
  };

  // 1. Elevated observation platform (north-east) with crisp staircase
  const platX = -7.5;
  const platZ = -8.5;
  addBlock(platX, platZ, 5.2, 4.4, 1.2);
  const stepCount = 5;
  const stepH = 1.2 / stepCount;
  const stepD = 0.6;
  for (let i = 0; i < stepCount; i++) {
    const h = (i + 1) * stepH;
    const z = platZ + 2.2 + (stepCount - i - 0.5) * stepD;
    addBlock(platX, z, 3.0, stepD, h, false);
  }

  // 2. Smooth walkable ramp running up to the elevated platform from the east side (-X -> +X? Actually ramp along +X facing left)
  const rampW = 3.8;
  const rampD = 2.6;
  const rampH = 1.2;
  const rampCx = platX + 2.6 + rampW * 0.5;
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(rampW, 0);
  rampShape.lineTo(0, rampH);
  rampShape.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
    depth: rampD,
    bevelEnabled: false,
  });
  rampGeo.translate(-rampW * 0.5, 0, -rampD * 0.5);
  const rampMesh = new THREE.Mesh(rampGeo, blockMat);
  rampMesh.position.set(rampCx, 0, platZ);
  rampMesh.castShadow = !isSoftwareGl;
  rampMesh.receiveShadow = true;
  arenaGroup.add(rampMesh);
  colliders.push({
    kind: 'ramp',
    minX: rampCx - rampW * 0.5,
    maxX: rampCx + rampW * 0.5,
    minZ: platZ - rampD * 0.5,
    maxZ: platZ + rampD * 0.5,
    axis: 'x',
    dir: -1, // rises toward minX (platform edge)
    topY: rampH,
  });

  // 3. Escalating jump-test blocks (right side of spawn)
  addBlock(6.2, -5.2, 2.2, 2.2, 0.45);
  addBlock(9.2, -5.2, 2.2, 2.2, 0.85);
  addBlock(12.2, -5.2, 2.4, 2.4, 1.25);

  // 4. Low sprint slalom beacons along front-left arc for testing turns & cloth swing
  const beaconCoords: [number, number][] = [
    [-5.5, 5.5],
    [-2.5, 8.2],
    [1.8, 9.0],
    [5.8, 7.2],
  ];
  beaconCoords.forEach(([bx, bz], idx) => {
    const colH = 1.6;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, colH, 16), blockMat);
    cyl.position.set(bx, colH * 0.5, bz);
    cyl.castShadow = !isSoftwareGl;
    cyl.receiveShadow = true;
    arenaGroup.add(cyl);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 24), idx % 2 === 0 ? accentMat : trimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, colH + 0.02, bz);
    arenaGroup.add(ring);

    colliders.push({
      kind: 'box',
      minX: bx - 0.32,
      maxX: bx + 0.32,
      minZ: bz - 0.32,
      maxZ: bz + 0.32,
      topY: colH,
    });
  });

  scene.add(arenaGroup);

  const stepUpHeight = 0.38;

  const getGroundHeight = (x: number, z: number, currentY: number): number => {
    let bestY = 0;
    for (const c of colliders) {
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
      let surfY = 0;
      if (c.kind === 'box') {
        surfY = c.topY;
      } else {
        const t =
          c.axis === 'x'
            ? (x - c.minX) / Math.max(c.maxX - c.minX, 0.001)
            : (z - c.minZ) / Math.max(c.maxZ - c.minZ, 0.001);
        const clampedT = THREE.MathUtils.clamp(c.dir === 1 ? t : 1 - t, 0, 1);
        surfY = clampedT * c.topY;
      }
      if (surfY <= currentY + stepUpHeight && surfY > bestY) {
        bestY = surfY;
      }
    }
    return bestY;
  };

  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number): void => {
    for (const c of colliders) {
      if (c.kind !== 'box') continue;
      // Only collide horizontally against faces higher than automatic step-up height
      if (pos.y + stepUpHeight >= c.topY) continue;
      const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq >= radius * radius) continue;

      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Inside box: push out along nearest edge
        const left = pos.x - c.minX;
        const right = c.maxX - pos.x;
        const front = pos.z - c.minZ;
        const back = c.maxZ - pos.z;
        const m = Math.min(left, right, front, back);
        if (m === left) pos.x = c.minX - radius;
        else if (m === right) pos.x = c.maxX + radius;
        else if (m === front) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
  };

  return {
    arenaGroup,
    keyLight,
    arenaRadius: 115,
    update: (playerPos: THREE.Vector3) => {
      keyLight.position.set(playerPos.x + 16, playerPos.y + 26, playerPos.z + 14);
      keyLight.target.position.copy(playerPos);
      keyLight.target.updateMatrixWorld();
    },
    getGroundHeight,
    resolveHorizontalCollision,
  };
}
