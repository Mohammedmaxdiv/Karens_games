import * as THREE from 'three';

interface BoxPlatform {
  kind: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  tag?: 'wall' | 'deck' | 'door_closed' | 'diving_board';
}

interface RampPlatform {
  kind: 'ramp';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  topY: number;
}

type ArenaCollider = BoxPlatform | RampPlatform;

export interface ClimbWallZone {
  /** Wall face plane X coordinate (facing +X toward arena center) */
  faceX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  topY: number;
  /** Outward unit normal pointing toward player when facing the wall */
  normalX: number;
  normalZ: number;
  /** Ledge landing coordinate just past top edge */
  ledgeX: number;
}

export interface WaterPoolZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceY: number;
  floorY: number;
}

export interface DivingBoardZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

export interface ArenaCarState {
  group: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  steerAngle: number;
  frontWheelPivots: THREE.Object3D[];
  allWheelMeshes: THREE.Object3D[];
  headlightGlow: THREE.MeshBasicMaterial;
  occupied: boolean;
}

export interface ArenaLootItem {
  id: string;
  nameAr: string;
  categoryAr: string;
  rarity: 'gold' | 'cyan' | 'emerald' | 'violet';
  position: THREE.Vector3;
  collected: boolean;
  mesh: THREE.Group;
}

export interface ArenaEnemyTarget {
  position: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hit: (damage: number, isPlunge: boolean) => { damaged: boolean; defeated: boolean; hp: number };
  reset: () => void;
}

export interface OpenTestArena {
  arenaGroup: THREE.Group;
  keyLight: THREE.DirectionalLight;
  arenaRadius: number;
  climbWalls: ClimbWallZone[];
  waterPool: WaterPoolZone;
  divingBoard: DivingBoardZone;
  lootItems: ArenaLootItem[];
  enemy: ArenaEnemyTarget;
  chair: {
    seatPos: THREE.Vector3;
    facingYaw: number;
    interactPos: THREE.Vector3;
  };
  door: {
    interactPos: THREE.Vector3;
    isOpen: boolean;
    toggle: () => boolean;
  };
  chest: {
    interactPos: THREE.Vector3;
    isOpen: boolean;
    open: () => boolean;
    reset: () => void;
  };
  car: ArenaCarState;
  update: (playerPos: THREE.Vector3, dt: number, timeSec: number) => void;
  getGroundHeight: (x: number, z: number, currentY: number) => number;
  resolveHorizontalCollision: (pos: THREE.Vector3, radius: number, ignoreDoor?: boolean) => void;
  clampCameraRay: (origin: THREE.Vector3, desired: THREE.Vector3, pad?: number) => void;
  resetProps: () => void;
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

function createWaterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0ea5c6';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.12 + (i % 4) * 0.05})`;
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      const cx = (i * 53) % 256;
      const cy = (i * 91) % 256;
      ctx.ellipse(cx, cy, 18 + (i % 5) * 9, 8 + (i % 3) * 5, (i % 6) * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.0);
  return tex;
}

/**
 * Builds an enriched open 3D movement & interaction test arena supporting all 24 Hunter movements:
 * stairs, elevated platform, ramp, escalating jump blocks, slalom beacons, climbable wall with ledge,
 * swimming pool with diving board, interactive chair lounge, hinged doorway, glowing loot chest,
 * and a drivable multi-part stylized sports coupe.
 */
export function buildOpenTestArena(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): OpenTestArena {
  const arenaGroup = new THREE.Group();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const colliders: ArenaCollider[] = [];

  const horizonHex = '#14223a';
  scene.background = new THREE.Color(horizonHex);
  scene.fog = new THREE.FogExp2(horizonHex, 0.0072);

  // Procedural twilight-dawn gradient sky dome matching horizon fog
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 256;
  const sCtx = skyCanvas.getContext('2d');
  if (sCtx) {
    const grad = sCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#070d1f');
    grad.addColorStop(0.32, '#0d1b38');
    grad.addColorStop(0.48, '#1a3254');
    grad.addColorStop(0.54, '#2c3d59');
    grad.addColorStop(0.59, '#18243c');
    grad.addColorStop(1.0, '#0a101e');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 4, 256);
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(180, 28, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  arenaGroup.add(skyDome);

  // Distant decorative stars in upper hemisphere
  const starCount = 120;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = (i * 2.39996) % (Math.PI * 2);
    const phi = 0.08 + ((i * 0.618) % 0.42) * Math.PI * 0.85;
    const r = 158;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 6;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: '#e0f2fe', size: 0.75, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.72 }),
  );
  arenaGroup.add(stars);

  const hemi = new THREE.HemisphereLight('#a8c8ff', '#161c2b', 1.05);
  arenaGroup.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff2d6', 2.05);
  keyLight.position.set(16, 26, 14);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  const d = 22;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 75;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  arenaGroup.add(keyLight);
  arenaGroup.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight('#60b4ff', 0.72);
  rimLight.position.set(-18, 14, -20);
  arenaGroup.add(rimLight);

  // Shared PBR materials with clear roughness/metalness contrast
  const floorMat = new THREE.MeshStandardMaterial({
    map: createOpenGridTexture(maxAniso),
    roughness: 0.84,
    metalness: 0.08,
  });
  const blockMat = new THREE.MeshStandardMaterial({
    color: '#1b263f',
    roughness: 0.65,
    metalness: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#d4af37',
    roughness: 0.34,
    metalness: 0.74,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.38,
    metalness: 0.72,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#5c3d28',
    roughness: 0.78,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: '#08eaa0',
    emissive: '#059669',
    emissiveIntensity: 0.42,
    roughness: 0.32,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.68,
    roughness: 0.2,
    metalness: 0.3,
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  // Spawn circle marker
  const originRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 1.85, 48),
    new THREE.MeshBasicMaterial({
      color: '#d4af37',
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  originRing.rotation.x = -Math.PI / 2;
  originRing.position.y = 0.01;
  arenaGroup.add(originRing);

  const addBlock = (
    cx: number,
    cz: number,
    w: number,
    depth: number,
    h: number,
    trimTop = true,
    tag?: BoxPlatform['tag'],
  ) => {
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

    const col: BoxPlatform = {
      kind: 'box',
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - depth * 0.5,
      maxZ: cz + depth * 0.5,
      topY: h,
      tag,
    };
    colliders.push(col);
    return col;
  };

  // --- 1. Elevated observation platform + stairs + ramp ---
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

  const rampW = 3.8;
  const rampD = 2.6;
  const rampH = 1.2;
  const rampCx = platX + 2.6 + rampW * 0.5;
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(rampW, 0);
  rampShape.lineTo(0, rampH);
  rampShape.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: rampD, bevelEnabled: false });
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
    dir: -1,
    topY: rampH,
  });

  // --- 2. Escalating jump blocks ---
  addBlock(6.2, -5.2, 2.2, 2.2, 0.45);
  addBlock(9.2, -5.2, 2.2, 2.2, 0.85);
  addBlock(12.2, -5.2, 2.4, 2.4, 1.25);

  // --- 3. Slalom sprint beacons ---
  const beaconCoords: [number, number][] = [
    [-4.8, 11.2],
    [-0.5, 13.0],
    [4.2, 11.5],
  ];
  beaconCoords.forEach(([bx, bz], idx) => {
    const colH = 1.6;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, colH, 16), blockMat);
    cyl.position.set(bx, colH * 0.5, bz);
    cyl.castShadow = !isSoftwareGl;
    cyl.receiveShadow = true;
    arenaGroup.add(cyl);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.04, 8, 24),
      idx % 2 === 0 ? accentMat : trimMat,
    );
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

  // --- 4. Climbable Wall & Ledge Tower (West side, facing +X) ---
  const wallCx = -12.6;
  const wallCz = -0.2;
  const wallW = 2.6;
  const wallD = 5.0;
  const wallH = 4.2;
  addBlock(wallCx, wallCz, wallW, wallD, wallH, true, 'wall');

  const wallFaceX = wallCx + wallW * 0.5;
  // Tactile climbing holds/rungs on the +X face
  const holdColors = [trimMat, accentMat, cyanGlowMat];
  for (let row = 0; row < 7; row++) {
    for (let col = -1; col <= 1; col++) {
      const hy = 0.55 + row * 0.52;
      const hz = wallCz + col * 1.15 + (row % 2 === 0 ? 0.25 : -0.25);
      const hold = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.42),
        holdColors[(row + col + 3) % holdColors.length],
      );
      hold.position.set(wallFaceX + 0.06, hy, hz);
      arenaGroup.add(hold);
    }
  }
  const climbWalls: ClimbWallZone[] = [
    {
      faceX: wallFaceX,
      minZ: wallCz - wallD * 0.46,
      maxZ: wallCz + wallD * 0.46,
      minY: 0,
      topY: wallH,
      normalX: 1,
      normalZ: 0,
      ledgeX: wallFaceX - 0.85,
    },
  ];

  // --- 5. Swimming Pool + Diving Board (East side) ---
  const poolCx = 12.2;
  const poolCz = 4.6;
  const poolW = 7.6;
  const poolD = 6.2;
  const waterSurfaceY = 0.28;
  const poolFloorY = -1.15;
  const rimH = 0.36;
  const rimT = 0.42;

  // Raised turquoise pool surround rim (4 sides, non-blocking low step!)
  const rimTopMat = new THREE.MeshStandardMaterial({
    color: '#22314f',
    roughness: 0.52,
    metalness: 0.18,
  });
  const addRimPiece = (cx: number, cz: number, w: number, depth: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, depth), rimTopMat);
    m.position.set(cx, rimH * 0.5, cz);
    m.receiveShadow = true;
    arenaGroup.add(m);
    const t = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.04, depth + 0.02), trimMat);
    t.position.set(cx, rimH - 0.02, cz);
    arenaGroup.add(t);
    colliders.push({
      kind: 'box',
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - depth * 0.5,
      maxZ: cz + depth * 0.5,
      topY: rimH,
      tag: 'deck',
    });
  };
  addRimPiece(poolCx, poolCz - poolD * 0.5 - rimT * 0.5, poolW + rimT * 2, rimT);
  addRimPiece(poolCx, poolCz + poolD * 0.5 + rimT * 0.5, poolW + rimT * 2, rimT);
  addRimPiece(poolCx - poolW * 0.5 - rimT * 0.5, poolCz, rimT, poolD);
  addRimPiece(poolCx + poolW * 0.5 + rimT * 0.5, poolCz, rimT, poolD);

  // Inner deep pool basin liner + tiled basin walls so diving submerges genuinely inside pool
  const linerMat = new THREE.MeshStandardMaterial({
    color: '#0b4a6f',
    roughness: 0.38,
    metalness: 0.12,
  });
  const liner = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), linerMat);
  liner.rotation.x = -Math.PI / 2;
  liner.position.set(poolCx, poolFloorY + 0.02, poolCz);
  arenaGroup.add(liner);

  const basinWallH = rimH - poolFloorY;
  const basinWallY = poolFloorY + basinWallH * 0.5;
  const poolWallN = new THREE.Mesh(new THREE.PlaneGeometry(poolW, basinWallH), linerMat);
  poolWallN.position.set(poolCx, basinWallY, poolCz - poolD * 0.5);
  const poolWallS = new THREE.Mesh(new THREE.PlaneGeometry(poolW, basinWallH), linerMat);
  poolWallS.rotation.y = Math.PI;
  poolWallS.position.set(poolCx, basinWallY, poolCz + poolD * 0.5);
  const poolWallW = new THREE.Mesh(new THREE.PlaneGeometry(poolD, basinWallH), linerMat);
  poolWallW.rotation.y = Math.PI / 2;
  poolWallW.position.set(poolCx - poolW * 0.5, basinWallY, poolCz);
  const poolWallE = new THREE.Mesh(new THREE.PlaneGeometry(poolD, basinWallH), linerMat);
  poolWallE.rotation.y = -Math.PI / 2;
  poolWallE.position.set(poolCx + poolW * 0.5, basinWallY, poolCz);
  arenaGroup.add(poolWallN, poolWallS, poolWallW, poolWallE);

  // Animated translucent water surface
  const waterTex = createWaterTexture();
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: waterTex,
    color: '#22d3ee',
    transparent: true,
    opacity: 0.58,
    roughness: 0.14,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD, 16, 16), waterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.set(poolCx, waterSurfaceY, poolCz);
  arenaGroup.add(waterPlane);

  // Diving platform tower on the far east edge (+X) of the pool
  const boardW = 1.9;
  const boardD = 1.5;
  const boardH = 1.95;
  const boardCx = poolCx + poolW * 0.5 + 1.05;
  addBlock(boardCx, poolCz, boardW, boardD, boardH, true, 'diving_board');
  // Springboard plank jutting over the pool (-X)
  const plank = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.1, 0.9),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42, metalness: 0.15 }),
  );
  plank.position.set(boardCx - boardW * 0.5 - 0.85, boardH + 0.05, poolCz);
  plank.castShadow = !isSoftwareGl;
  arenaGroup.add(plank);
  // Ramp up the back (+Z) side of diving tower
  const dSteps = 6;
  for (let i = 0; i < dSteps; i++) {
    const sh = ((i + 1) / dSteps) * boardH;
    addBlock(boardCx, poolCz + boardD * 0.5 + (dSteps - i - 0.5) * 0.48, 1.3, 0.48, sh, false);
  }
  const divingBoard: DivingBoardZone = {
    minX: plank.position.x - 1.15,
    maxX: boardCx + boardW * 0.5,
    minZ: poolCz - 0.75,
    maxZ: poolCz + 0.75,
    topY: boardH + 0.05,
  };
  colliders.push({
    kind: 'box',
    minX: plank.position.x - 1.15,
    maxX: plank.position.x + 1.15,
    minZ: poolCz - 0.45,
    maxZ: poolCz + 0.45,
    topY: boardH + 0.05,
    tag: 'diving_board',
  });

  const waterPool: WaterPoolZone = {
    minX: poolCx - poolW * 0.5,
    maxX: poolCx + poolW * 0.5,
    minZ: poolCz - poolD * 0.5,
    maxZ: poolCz + poolD * 0.5,
    surfaceY: waterSurfaceY,
    floorY: poolFloorY,
  };

  // --- 6. Interactive Cafe Chair & Side Lantern Table (North-West of spawn) ---
  const chairGroup = new THREE.Group();
  const chairX = -3.8;
  const chairZ = -3.4;
  chairGroup.position.set(chairX, 0, chairZ);
  chairGroup.rotation.y = Math.PI * 0.2;
  // Base cushion seat
  const seatMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.08, 0.58),
    new THREE.MeshStandardMaterial({ color: '#27344f', roughness: 0.85 }),
  );
  seatMesh.position.set(0, 0.48, 0);
  seatMesh.castShadow = !isSoftwareGl;
  chairGroup.add(seatMesh);
  // Sculpted backrest
  const backMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.54, 0.08),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.82 }),
  );
  backMesh.position.set(0, 0.79, -0.25);
  backMesh.castShadow = !isSoftwareGl;
  chairGroup.add(backMesh);
  // 4 tapered legs + gold armrests
  [
    [-0.25, -0.23],
    [0.25, -0.23],
    [-0.25, 0.23],
    [0.25, 0.23],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.48, 8), darkMetalMat);
    leg.position.set(lx, 0.24, lz);
    chairGroup.add(leg);
  });
  [-0.31, 0.31].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.46), trimMat);
    arm.position.set(ax, 0.66, -0.02);
    chairGroup.add(arm);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), darkMetalMat);
    post.position.set(ax, 0.56, 0.16);
    chairGroup.add(post);
  });
  // Small companion side table + lantern lamp
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.05, 16), woodMat);
  tableTop.position.set(0.75, 0.6, 0.05);
  chairGroup.add(tableTop);
  const tableStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.6, 10), darkMetalMat);
  tableStem.position.set(0.75, 0.3, 0.05);
  chairGroup.add(tableStem);
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.16, 8),
    new THREE.MeshBasicMaterial({ color: '#fde68a' }),
  );
  lantern.position.set(0.75, 0.71, 0.05);
  chairGroup.add(lantern);
  arenaGroup.add(chairGroup);

  // Subtle floor ring under chair lounge
  const chairMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.62, 24),
    new THREE.MeshBasicMaterial({ color: '#d4af37', transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
  );
  chairMarker.rotation.x = -Math.PI / 2;
  chairMarker.position.set(chairX, 0.015, chairZ);
  arenaGroup.add(chairMarker);

  // Static colliders for chair & companion side lantern table
  colliders.push(
    {
      kind: 'box',
      minX: chairX - 0.34,
      maxX: chairX + 0.34,
      minZ: chairZ - 0.34,
      maxZ: chairZ + 0.34,
      topY: 0.92,
    },
    {
      kind: 'box',
      minX: chairX + 0.75 * Math.cos(Math.PI * 0.2) - 0.3,
      maxX: chairX + 0.75 * Math.cos(Math.PI * 0.2) + 0.3,
      minZ: chairZ - 0.75 * Math.sin(Math.PI * 0.2) - 0.3,
      maxZ: chairZ - 0.75 * Math.sin(Math.PI * 0.2) + 0.3,
      topY: 0.65,
    },
  );

  // --- 7. Interactive Hinged Doorway (North center) ---
  const doorX = 0.0;
  const doorZ = -9.5;
  const doorFrameGroup = new THREE.Group();
  doorFrameGroup.position.set(doorX, 0, doorZ);
  // Left & right pillars + top lintel
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.75, 0.42), blockMat);
  pillarL.position.set(-0.92, 1.375, 0);
  pillarL.castShadow = !isSoftwareGl;
  const pillarR = pillarL.clone();
  pillarR.position.x = 0.92;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.34, 0.48), trimMat);
  lintel.position.set(0, 2.8, 0);
  doorFrameGroup.add(pillarL, pillarR, lintel);

  // Hinged door pivot at left jamb
  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.76, 0, 0);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.6, 0.1), woodMat);
  doorLeaf.position.set(0.76, 1.3, 0);
  doorLeaf.castShadow = !isSoftwareGl;
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.05, 0.12),
    new THREE.MeshPhysicalMaterial({ color: '#38bdf8', transparent: true, opacity: 0.35, roughness: 0.1 }),
  );
  doorGlass.position.set(0.76, 1.72, 0);
  const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), trimMat);
  doorHandle.position.set(1.36, 1.12, 0.11);
  const doorHandleBack = doorHandle.clone();
  doorHandleBack.position.z = -0.11;
  doorHinge.add(doorLeaf, doorGlass, doorHandle, doorHandleBack);
  doorFrameGroup.add(doorHinge);
  arenaGroup.add(doorFrameGroup);

  const doorState = {
    isOpen: false,
    curAngle: 0,
  };
  const doorCollider: BoxPlatform = {
    kind: 'box',
    minX: doorX - 0.8,
    maxX: doorX + 0.8,
    minZ: doorZ - 0.16,
    maxZ: doorZ + 0.16,
    topY: 2.65,
    tag: 'door_closed',
  };
  colliders.push(doorCollider);
  colliders.push(
    { kind: 'box', minX: doorX - 1.1, maxX: doorX - 0.74, minZ: doorZ - 0.24, maxZ: doorZ + 0.24, topY: 2.8 },
    { kind: 'box', minX: doorX + 0.74, maxX: doorX + 1.1, minZ: doorZ - 0.24, maxZ: doorZ + 0.24, topY: 2.8 },
  );

  // --- 8. Interactive Glowing Loot Chest (North-East of spawn) ---
  const chestX = 3.8;
  const chestZ = -3.4;
  const chestGroup = new THREE.Group();
  chestGroup.position.set(chestX, 0, chestZ);
  chestGroup.rotation.y = -Math.PI * 0.2;
  const chestBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.62), darkMetalMat);
  chestBase.position.y = 0.24;
  chestBase.castShadow = !isSoftwareGl;
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.66), trimMat);
  chestTrim.position.y = 0.47;
  const chestLidPivot = new THREE.Group();
  chestLidPivot.position.set(0, 0.48, -0.3);
  const chestLid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.64), darkMetalMat);
  chestLid.position.set(0, 0.11, 0.3);
  const lidBand = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.67), trimMat);
  lidBand.position.set(0, 0.21, 0.3);
  chestLidPivot.add(chestLid, lidBand);
  const chestLock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.06), cyanGlowMat);
  chestLock.position.set(0, 0.44, 0.33);
  // Floating crystal hovering above chest
  const floatGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), cyanGlowMat);
  floatGem.position.set(0, 0.96, 0);
  chestGroup.add(chestBase, chestTrim, chestLidPivot, chestLock, floatGem);
  arenaGroup.add(chestGroup);

  const chestState = {
    isOpen: false,
    lidAngle: 0,
  };
  colliders.push({
    kind: 'box',
    minX: chestX - 0.5,
    maxX: chestX + 0.5,
    minZ: chestZ - 0.36,
    maxZ: chestZ + 0.36,
    topY: 0.72,
  });

  // --- 9. Drivable Composite Stylized Sports Coupe (South-West bay) ---
  const carGroup = new THREE.Group();
  const carStartPos = new THREE.Vector3(-7.5, 0, 6.8);
  carGroup.position.copy(carStartPos);
  const carStartYaw = Math.PI * 0.42;
  carGroup.rotation.y = carStartYaw;

  const carBodyMat = new THREE.MeshStandardMaterial({
    color: '#172033',
    roughness: 0.28,
    metalness: 0.65,
  });
  const carGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#0f1115', roughness: 0.88, metalness: 0.05 });
  const headlightGlow = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });

  // Lower sculpted chassis + sloped nose hood
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.54, 4.35), carBodyMat);
  chassis.position.set(0, 0.6, 0);
  chassis.castShadow = !isSoftwareGl;
  carGroup.add(chassis);
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 1.08), trimMat);
  hoodStripe.position.set(0, 0.89, 1.54);
  carGroup.add(hoodStripe);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.22), darkMetalMat);
  bumper.position.set(0, 0.36, 2.15);
  carGroup.add(bumper);
  // Gold side skirts
  [-1.04, 1.04].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 3.2), trimMat);
    skirt.position.set(sx, 0.36, 0);
    carGroup.add(skirt);
  });
  // Taller translucent cabin & roof so seated driver head never clips through roof
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 1.66), carGlassMat);
  cabin.position.set(0, 1.24, -0.25);
  carGroup.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.82, 0.06), carGlassMat);
  windshield.position.set(0, 1.22, 0.76);
  windshield.rotation.x = -0.58;
  carGroup.add(windshield);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.82, 0.06), carGlassMat);
  rearGlass.position.set(0, 1.22, -1.32);
  rearGlass.rotation.x = 0.62;
  carGroup.add(rearGlass);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 1.52), carBodyMat);
  roof.position.set(0, 1.62, -0.25);
  roof.castShadow = !isSoftwareGl;
  carGroup.add(roof);
  // Steering wheel inside cockpit
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 14), trimMat);
  steerWheel.position.set(-0.42, 0.96, 0.42);
  steerWheel.rotation.x = -0.35;
  carGroup.add(steerWheel);
  // Rear wing spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 0.34), trimMat);
  spoiler.position.set(0, 1.16, -2.02);
  carGroup.add(spoiler);
  [-0.65, 0.65].forEach((px) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.14), darkMetalMat);
    strut.position.set(px, 0.98, -2.02);
    carGroup.add(strut);
  });
  // Headlights & Taillights
  [-0.68, 0.68].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), headlightGlow);
    hl.position.set(lx, 0.68, 2.18);
    carGroup.add(hl);
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.1, 0.08),
      new THREE.MeshBasicMaterial({ color: '#ef4444' }),
    );
    tl.position.set(lx, 0.72, -2.18);
    carGroup.add(tl);
  });

  // 4 rotating wheels (front 2 inside steer pivots)
  const frontWheelPivots: THREE.Object3D[] = [];
  const allWheelMeshes: THREE.Object3D[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const wheelCoords: Array<[number, number, boolean]> = [
    [-1.02, 1.32, true],
    [1.02, 1.32, true],
    [-1.02, -1.32, false],
    [1.02, -1.32, false],
  ];
  wheelCoords.forEach(([wx, wz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.36, wz);
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    const rim = new THREE.Mesh(rimGeo, trimMat);
    wheel.add(tire, rim);
    pivot.add(wheel);
    carGroup.add(pivot);
    if (isFront) frontWheelPivots.push(pivot);
    allWheelMeshes.push(wheel);
  });
  arenaGroup.add(carGroup);

  const carState: ArenaCarState = {
    group: carGroup,
    position: carStartPos.clone(),
    yaw: carStartYaw,
    speed: 0,
    steerAngle: 0,
    frontWheelPivots,
    allWheelMeshes,
    headlightGlow,
    occupied: false,
  };

  // --- 10. Collectible Field Loot Pickups (for side-screen Nearby Loot -> Inventory) ---
  const lootDefs: Array<{
    id: string;
    nameAr: string;
    categoryAr: string;
    rarity: ArenaLootItem['rarity'];
    pos: [number, number, number];
    hex: string;
  }> = [
    {
      id: 'loot_aether_crystal',
      nameAr: 'بلورة الأثير السماوية',
      categoryAr: 'مورد طاقة',
      rarity: 'cyan',
      pos: [2.6, 0.48, -2.5],
      hex: '#38bdf8',
    },
    {
      id: 'loot_chest_core',
      nameAr: 'نواة الصندوق الذهبية',
      categoryAr: 'كنز نادر',
      rarity: 'gold',
      pos: [3.8, 1.08, -2.5],
      hex: '#f5d77f',
    },
    {
      id: 'loot_nano_medkit',
      nameAr: 'كبسولة النانو العلاجية',
      categoryAr: 'إسعاف',
      rarity: 'emerald',
      pos: [-10.2, 0.48, -0.2],
      hex: '#08eaa0',
    },
    {
      id: 'loot_void_shard',
      nameAr: 'شظية الفراغ الأرجوانية',
      categoryAr: 'مادة تطوير',
      rarity: 'violet',
      pos: [-7.5, 1.62, -8.5],
      hex: '#c084fc',
    },
    {
      id: 'loot_hunter_crest',
      nameAr: 'وسام قمة الجدار',
      categoryAr: 'تذكار صياد',
      rarity: 'gold',
      pos: [-12.6, 4.65, -0.2],
      hex: '#fbbf24',
    },
    {
      id: 'loot_turbo_chip',
      nameAr: 'شريحة تسارع المركبة',
      categoryAr: 'تجهيز آلي',
      rarity: 'cyan',
      pos: [-5.1, 0.48, 5.8],
      hex: '#22d3ee',
    },
  ];

  const lootItems: ArenaLootItem[] = lootDefs.map((def) => {
    const g = new THREE.Group();
    g.position.set(def.pos[0], def.pos[1], def.pos[2]);
    const coreMat = new THREE.MeshStandardMaterial({
      color: def.hex,
      emissive: def.hex,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.45,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), coreMat);
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.022, 8, 24),
      new THREE.MeshBasicMaterial({ color: def.hex, transparent: true, opacity: 0.7 }),
    );
    orbit.rotation.x = Math.PI * 0.42;
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.34, 24),
      new THREE.MeshBasicMaterial({
        color: def.hex,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = -0.34;
    g.add(gem, orbit, beaconRing);
    arenaGroup.add(g);

    return {
      id: def.id,
      nameAr: def.nameAr,
      categoryAr: def.categoryAr,
      rarity: def.rarity,
      position: new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]),
      collected: false,
      mesh: g,
    };
  });

  // --- 11. Stylized Armored Combat Training Enemy (for Plunge Attack & Sword Combos!) ---
  const enemyPos = new THREE.Vector3(0, 0, -4.8);
  const enemyMaxHp = 120;
  let enemyHp = enemyMaxHp;
  let enemyHitFlash = 0;
  let enemyRecoil = 0;
  let enemyRespawnTimer = 0;

  const enemyGroup = new THREE.Group();
  enemyGroup.name = 'KarinTrainingEnemy';
  enemyGroup.position.copy(enemyPos);

  const enemyBodyPivot = new THREE.Group();
  enemyGroup.add(enemyBodyPivot);

  const enemyArmorMat = new THREE.MeshStandardMaterial({
    color: '#252a38',
    metalness: 0.78,
    roughness: 0.3,
  });
  const enemyTrimMat = new THREE.MeshStandardMaterial({
    color: '#d4af37',
    metalness: 0.88,
    roughness: 0.25,
  });
  const enemyCoreMat = new THREE.MeshStandardMaterial({
    color: '#ff4d4f',
    emissive: '#ef4444',
    emissiveIntensity: 1.65,
    roughness: 0.14,
    metalness: 0.2,
  });

  // Glowing ground target lock ring
  const targetRingOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.9, 36),
    new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  targetRingOuter.rotation.x = -Math.PI / 2;
  targetRingOuter.position.y = 0.025;
  enemyGroup.add(targetRingOuter);

  const targetRingInner = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.5, 24),
    new THREE.MeshBasicMaterial({
      color: '#f5d77f',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  targetRingInner.rotation.x = -Math.PI / 2;
  targetRingInner.position.y = 0.028;
  enemyGroup.add(targetRingInner);

  // Heavy armored pedestal base
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.54, 0.16, 12),
    enemyArmorMat,
  );
  pedestal.position.y = 0.08;
  pedestal.castShadow = !isSoftwareGl;
  enemyGroup.add(pedestal);

  // Articulated legs/greaves
  for (const sx of [-0.18, 0.18]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.115, 0.72, 10),
      enemyArmorMat,
    );
    leg.position.set(sx, 0.52, 0);
    leg.castShadow = !isSoftwareGl;
    enemyBodyPivot.add(leg);

    const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), enemyTrimMat);
    knee.position.set(sx, 0.56, 0.09);
    enemyBodyPivot.add(knee);
  }

  // Waist & tapered sentinel breastplate
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.24, 8), enemyArmorMat);
  pelvis.position.y = 0.94;
  enemyBodyPivot.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.22, 0.56, 8), enemyArmorMat);
  torso.scale.set(1.05, 1, 0.74);
  torso.position.y = 1.32;
  torso.castShadow = !isSoftwareGl;
  enemyBodyPivot.add(torso);

  // Glowing crimson weakpoint chest core
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), enemyCoreMat);
  chestCore.scale.set(0.95, 1.15, 0.55);
  chestCore.position.set(0, 1.35, 0.23);
  enemyBodyPivot.add(chestCore);

  // Sculpted shoulder pauldrons with gold trim
  for (const sx of [-1, 1]) {
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      enemyArmorMat,
    );
    pauldron.position.set(sx * 0.42, 1.54, 0);
    pauldron.rotation.z = sx * -0.45;
    enemyBodyPivot.add(pauldron);

    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.022, 6, 16),
      enemyTrimMat,
    );
    trim.position.set(sx * 0.42, 1.48, 0);
    trim.rotation.set(Math.PI / 2, 0, sx * -0.45);
    enemyBodyPivot.add(trim);

    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.082, 0.52, 8),
      enemyArmorMat,
    );
    arm.position.set(sx * 0.44, 1.18, 0.06);
    arm.rotation.z = sx * 0.14;
    enemyBodyPivot.add(arm);
  }

  // Visored knight sentinel helm + crest
  const helm = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 1), enemyArmorMat);
  helm.scale.set(0.88, 1.12, 0.96);
  helm.position.set(0, 1.82, 0);
  helm.castShadow = !isSoftwareGl;
  enemyBodyPivot.add(helm);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.09), enemyCoreMat);
  visor.position.set(0, 1.82, 0.17);
  enemyBodyPivot.add(visor);

  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 4), enemyTrimMat);
  crest.position.set(0, 2.08, -0.02);
  crest.rotation.x = -0.25;
  enemyBodyPivot.add(crest);

  // Floating Canvas HP bar sprite above enemy head
  const hpCanvas = document.createElement('canvas');
  hpCanvas.width = 256;
  hpCanvas.height = 56;
  const hpCtx = hpCanvas.getContext('2d')!;
  const hpTex = new THREE.CanvasTexture(hpCanvas);
  hpTex.colorSpace = THREE.SRGBColorSpace;
  const redrawHpBar = () => {
    hpCtx.clearRect(0, 0, 256, 56);
    hpCtx.fillStyle = 'rgba(5, 7, 13, 0.85)';
    hpCtx.strokeStyle = '#d4af37';
    hpCtx.lineWidth = 3;
    hpCtx.beginPath();
    hpCtx.roundRect(14, 14, 228, 28, 10);
    hpCtx.fill();
    hpCtx.stroke();

    const pct = THREE.MathUtils.clamp(enemyHp / enemyMaxHp, 0, 1);
    if (pct > 0) {
      const grad = hpCtx.createLinearGradient(20, 0, 236, 0);
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(1, '#fb923c');
      hpCtx.fillStyle = grad;
      hpCtx.beginPath();
      hpCtx.roundRect(20, 20, Math.max(8, 216 * pct), 16, 6);
      hpCtx.fill();
    }
    hpCtx.fillStyle = '#ffffff';
    hpCtx.font = 'bold 14px sans-serif';
    hpCtx.textAlign = 'center';
    hpCtx.textBaseline = 'middle';
    hpCtx.fillText(enemyHp > 0 ? `${Math.ceil(enemyHp)} / ${enemyMaxHp}` : 'تم القضاء عليه', 128, 28);
    hpTex.needsUpdate = true;
  };
  redrawHpBar();

  const hpSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: hpTex, transparent: true, depthTest: false }),
  );
  hpSprite.scale.set(1.55, 0.34, 1);
  hpSprite.position.set(0, 2.48, 0);
  enemyGroup.add(hpSprite);

  arenaGroup.add(enemyGroup);

  const enemyState: ArenaEnemyTarget = {
    position: enemyPos,
    radius: 0.72,
    get hp() {
      return enemyHp;
    },
    maxHp: enemyMaxHp,
    get alive() {
      return enemyHp > 0;
    },
    hit: (damage: number, isPlunge: boolean) => {
      if (enemyHp <= 0) {
        return { damaged: false, defeated: false, hp: 0 };
      }
      enemyHp = Math.max(0, enemyHp - damage);
      enemyHitFlash = 0.22;
      enemyRecoil = isPlunge ? 1.0 : 0.58;
      const defeated = enemyHp === 0;
      if (defeated) {
        enemyRespawnTimer = 2.6;
      }
      redrawHpBar();
      return { damaged: true, defeated, hp: enemyHp };
    },
    reset: () => {
      enemyHp = enemyMaxHp;
      enemyHitFlash = 0;
      enemyRecoil = 0;
      enemyRespawnTimer = 0;
      enemyBodyPivot.rotation.set(0, 0, 0);
      enemyBodyPivot.position.y = 0;
      redrawHpBar();
    },
  };

  scene.add(arenaGroup);

  const stepUpHeight = 0.4;

  const getGroundHeight = (x: number, z: number, currentY: number): number => {
    let bestY = 0;
    for (const c of colliders) {
      if (c.kind === 'box' && c.tag === 'door_closed') continue;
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

  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number, ignoreDoor = false): void => {
    for (const c of colliders) {
      if (c.kind !== 'box') continue;
      if (c.tag === 'door_closed' && (doorState.isOpen || ignoreDoor)) continue;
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

    // Oriented box collider for the parked sports coupe (skip while player is driving)
    if (!carState.occupied && pos.y + stepUpHeight < 1.65) {
      const dx = pos.x - carState.position.x;
      const dz = pos.z - carState.position.z;
      const cosY = Math.cos(-carState.yaw);
      const sinY = Math.sin(-carState.yaw);
      const localX = dx * cosY - dz * sinY;
      const localZ = dx * sinY + dz * cosY;
      const halfW = 1.08;
      const halfL = 2.24;
      const clX = THREE.MathUtils.clamp(localX, -halfW, halfW);
      const clZ = THREE.MathUtils.clamp(localZ, -halfL, halfL);
      const lxDiff = localX - clX;
      const lzDiff = localZ - clZ;
      const dSq = lxDiff * lxDiff + lzDiff * lzDiff;
      if (dSq < radius * radius) {
        let outLX = localX;
        let outLZ = localZ;
        if (dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          outLX += (lxDiff / d) * push;
          outLZ += (lzDiff / d) * push;
        } else {
          outLX = localX >= 0 ? halfW + radius : -halfW - radius;
        }
        const cosFwd = Math.cos(carState.yaw);
        const sinFwd = Math.sin(carState.yaw);
        pos.x = carState.position.x + outLX * cosFwd - outLZ * sinFwd;
        pos.z = carState.position.z + outLX * sinFwd + outLZ * cosFwd;
      }
    }

    // Soft cylinder collision with training enemy while alive
    if (enemyHp > 0 && pos.y < 1.95) {
      const dx = pos.x - enemyPos.x;
      const dz = pos.z - enemyPos.z;
      const minD = radius + 0.52;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minD - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      }
    }
  };

  /** Pulls `desired` along the ray from `origin` if any solid collider blocks the line of sight. */
  const clampCameraRay = (origin: THREE.Vector3, desired: THREE.Vector3, pad = 0.28): void => {
    const dirX = desired.x - origin.x;
    const dirY = desired.y - origin.y;
    const dirZ = desired.z - origin.z;
    const totalDist = Math.hypot(dirX, dirY, dirZ);
    if (totalDist < 0.05) return;
    const steps = 14;
    let safeT = 1;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const px = origin.x + dirX * t;
      const py = origin.y + dirY * t;
      const pz = origin.z + dirZ * t;
      let hit = false;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (c.kind !== 'box') continue;
        if (c.tag === 'door_closed' && doorState.isOpen) continue;
        if (c.topY < 1.1) continue; // ignore low curbs/steps
        if (
          px >= c.minX - pad &&
          px <= c.maxX + pad &&
          pz >= c.minZ - pad &&
          pz <= c.maxZ + pad &&
          py >= -0.1 &&
          py <= c.topY + pad * 0.5
        ) {
          hit = true;
          break;
        }
      }
      if (hit) {
        safeT = Math.max(0.22, (s - 1) / steps);
        break;
      }
    }
    if (safeT < 1) {
      desired.set(
        origin.x + dirX * safeT,
        Math.max(0.55, origin.y + dirY * safeT),
        origin.z + dirZ * safeT,
      );
    }
  };

  const chairInteractPos = new THREE.Vector3(chairX, 0, chairZ);
  const doorInteractPos = new THREE.Vector3(doorX, 0, doorZ);
  const chestInteractPos = new THREE.Vector3(chestX, 0, chestZ);

  return {
    arenaGroup,
    keyLight,
    arenaRadius: 110,
    climbWalls,
    waterPool,
    divingBoard,
    lootItems,
    enemy: enemyState,
    chair: {
      seatPos: new THREE.Vector3(chairX, 0.04, chairZ),
      facingYaw: chairGroup.rotation.y,
      interactPos: chairInteractPos,
    },
    door: {
      interactPos: doorInteractPos,
      get isOpen() {
        return doorState.isOpen;
      },
      toggle: () => {
        doorState.isOpen = !doorState.isOpen;
        return doorState.isOpen;
      },
    },
    chest: {
      interactPos: chestInteractPos,
      get isOpen() {
        return chestState.isOpen;
      },
      open: () => {
        const newlyOpened = !chestState.isOpen;
        chestState.isOpen = true;
        return newlyOpened;
      },
      reset: () => {
        chestState.isOpen = false;
      },
    },
    car: carState,
    update: (playerPos: THREE.Vector3, dt: number, timeSec: number) => {
      keyLight.position.set(playerPos.x + 16, playerPos.y + 26, playerPos.z + 14);
      keyLight.target.position.copy(playerPos);
      keyLight.target.updateMatrixWorld();

      // Animate water surface shimmer
      waterTex.offset.x = timeSec * 0.045;
      waterTex.offset.y = Math.sin(timeSec * 0.6) * 0.035;
      waterPlane.position.y = waterSurfaceY + Math.sin(timeSec * 1.4) * 0.015;

      // Animate door hinge smoothly
      const tgtDoorAng = doorState.isOpen ? -Math.PI * 0.56 : 0;
      doorState.curAngle = THREE.MathUtils.damp(doorState.curAngle, tgtDoorAng, 8, dt);
      doorHinge.rotation.y = doorState.curAngle;

      // Animate chest lid + floating crystal
      const tgtLidAng = chestState.isOpen ? -Math.PI * 0.62 : 0;
      chestState.lidAngle = THREE.MathUtils.damp(chestState.lidAngle, tgtLidAng, 7, dt);
      chestLidPivot.rotation.x = chestState.lidAngle;
      floatGem.visible = !chestState.isOpen;
      floatGem.position.y = 1.08 + Math.sin(timeSec * 2.4) * 0.08;
      floatGem.rotation.y = timeSec * 1.8;

      // Animate collectible arena loot items
      for (let i = 0; i < lootItems.length; i++) {
        const item = lootItems[i];
        item.mesh.visible = !item.collected;
        if (!item.collected) {
          item.mesh.position.y = item.position.y + Math.sin(timeSec * 2.3 + i) * 0.08;
          item.mesh.rotation.y = timeSec * 1.4 + i * 0.7;
        }
      }

      // Update car transform + wheel steering & rolling
      carGroup.position.copy(carState.position);
      carGroup.rotation.y = carState.yaw;
      for (const fp of frontWheelPivots) {
        fp.rotation.y = carState.steerAngle;
      }
      const wheelSpinDelta = (carState.speed * dt) / 0.36;
      for (const w of allWheelMeshes) {
        w.rotation.x += wheelSpinDelta;
      }
      headlightGlow.color.set(carState.occupied ? '#ffffff' : '#bae6fd');

      // Update Training Enemy idle pulse, recoil wobble, hit flash & respawn
      if (enemyHp <= 0 && enemyRespawnTimer > 0) {
        enemyRespawnTimer -= dt;
        if (enemyRespawnTimer <= 0) {
          enemyState.reset();
        }
      }
      if (enemyHitFlash > 0) {
        enemyHitFlash = Math.max(0, enemyHitFlash - dt);
        enemyArmorMat.emissive.set(enemyHitFlash > 0.04 ? '#ffffff' : '#000000');
        enemyArmorMat.emissiveIntensity = enemyHitFlash > 0.04 ? 1.15 : 0;
        enemyCoreMat.emissiveIntensity = 3.2;
      } else {
        enemyArmorMat.emissive.set('#000000');
        enemyArmorMat.emissiveIntensity = 0;
        enemyCoreMat.emissiveIntensity = 1.45 + Math.sin(timeSec * 3.4) * 0.35;
      }
      enemyRecoil = THREE.MathUtils.damp(enemyRecoil, 0, 9.5, dt);
      const koTilt = enemyHp <= 0 ? -Math.PI * 0.42 : 0;
      enemyBodyPivot.rotation.x = THREE.MathUtils.damp(
        enemyBodyPivot.rotation.x,
        koTilt - enemyRecoil * 0.45,
        12,
        dt,
      );
      enemyBodyPivot.rotation.z =
        enemyRecoil > 0.05 ? Math.sin(timeSec * 42) * enemyRecoil * 0.14 : 0;
      enemyBodyPivot.position.y =
        enemyHp > 0 ? Math.sin(timeSec * 2.2) * 0.025 : -0.15;
      targetRingOuter.rotation.z = timeSec * 0.45;
      targetRingInner.rotation.z = -timeSec * 0.8;
      targetRingOuter.scale.setScalar(
        enemyHp > 0 ? 1 + Math.sin(timeSec * 2.8) * 0.045 : 0.65,
      );
      // Face enemy gently toward player when alive
      if (enemyHp > 0) {
        const dx = playerPos.x - enemyPos.x;
        const dz = playerPos.z - enemyPos.z;
        const desiredYaw = Math.atan2(dx, dz);
        enemyGroup.rotation.y +=
          (((desiredYaw - enemyGroup.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI) *
          Math.min(1, dt * 3.2);
      }
    },
    getGroundHeight,
    resolveHorizontalCollision,
    clampCameraRay,
    resetProps: () => {
      doorState.isOpen = false;
      chestState.isOpen = false;
      for (const item of lootItems) {
        item.collected = false;
        item.mesh.visible = true;
      }
      carState.position.copy(carStartPos);
      carState.yaw = carStartYaw;
      carState.speed = 0;
      carState.steerAngle = 0;
      carState.occupied = false;
      enemyState.reset();
    },
  };
}
