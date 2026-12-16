import * as THREE from 'three';

export interface OpenTestArena {
  arenaGroup: THREE.Group;
  keyLight: THREE.DirectionalLight;
  arenaRadius: number;
  update: (playerPos: THREE.Vector3) => void;
}

function createOpenGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0e1424';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle tile checkerboard
    ctx.fillStyle = '#121a2e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillRect(256, 256, 256, 256);

    // Crisp fine grid lines for movement/speed perception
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
 * Builds a clean, empty, open 3D space strictly for testing character movement,
 * animations, and third-person camera without any world objects, gates, trees, or NPCs.
 */
export function buildOpenTestArena(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): OpenTestArena {
  const arenaGroup = new THREE.Group();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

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

  // Wide open flat ground plane (280m x 280m)
  const floorMat = new THREE.MeshStandardMaterial({
    map: createOpenGridTexture(maxAniso),
    roughness: 0.82,
    metalness: 0.08,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  // Subtle origin ring marker at (0, 0, 0) so the player can locate spawn orientation
  const originRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 1.85, 48),
    new THREE.MeshBasicMaterial({
      color: '#d4af37',
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
    }),
  );
  originRing.rotation.x = -Math.PI / 2;
  originRing.position.y = 0.01;
  arenaGroup.add(originRing);

  scene.add(arenaGroup);

  return {
    arenaGroup,
    keyLight,
    arenaRadius: 115,
    update: (playerPos: THREE.Vector3) => {
      keyLight.position.set(playerPos.x + 16, playerPos.y + 26, playerPos.z + 14);
      keyLight.target.position.copy(playerPos);
      keyLight.target.updateMatrixWorld();
    },
  };
}
