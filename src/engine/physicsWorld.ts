import * as CANNON from 'cannon-es';

/**
 * Broadphase-accelerated physics architecture for KARINS Open World.
 *
 * Replaces O(N^2) pairwise checks (4,950 checks for 100 bodies) with:
 * - Active lightweight world: cannon-es SAPBroadphase (Sweep-and-Prune, O(N log N))
 * - Optional lazy-loaded WASM backend: @dimforge/rapier3d-compat (0 ms startup cost until requested)
 */

export interface OpenWorldPhysicsStats {
  backend: 'cannon-es-sap' | 'rapier3d-wasm';
  bodyCount: number;
  broadphase: string;
  stepCount: number;
}

export interface CannonPhysicsHandle {
  world: CANNON.World;
  addStaticGround: (y?: number) => CANNON.Body;
  addDynamicBox: (options: {
    id?: string;
    halfExtents: [number, number, number];
    position: [number, number, number];
    mass?: number;
  }) => CANNON.Body;
  addDynamicSphere: (options: {
    radius: number;
    position: [number, number, number];
    mass?: number;
  }) => CANNON.Body;
  step: (dt: number) => void;
  getStats: () => OpenWorldPhysicsStats;
  dispose: () => void;
}

export function createCannonSapWorld(options?: {
  gravityY?: number;
  fixedTimeStep?: number;
  maxSubSteps?: number;
}): CannonPhysicsHandle {
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, options?.gravityY ?? -19.6, 0),
    allowSleep: true,
  });

  // SAPBroadphase scales O(N log N) instead of O(N^2) naive pairs
  const sap = new CANNON.SAPBroadphase(world);
  sap.axisIndex = 0; // X-axis sweep suits wide horizontal open worlds
  world.broadphase = sap;
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.08;

  const fixedStep = options?.fixedTimeStep ?? 1 / 60;
  const maxSubSteps = options?.maxSubSteps ?? 2;
  let stepCount = 0;

  return {
    world,
    addStaticGround: (y = 0) => {
      const groundBody = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Plane(),
      });
      groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
      groundBody.position.set(0, y, 0);
      world.addBody(groundBody);
      return groundBody;
    },
    addDynamicBox: ({ halfExtents, position, mass = 1 }) => {
      const body = new CANNON.Body({
        mass,
        shape: new CANNON.Box(
          new CANNON.Vec3(halfExtents[0], halfExtents[1], halfExtents[2]),
        ),
        position: new CANNON.Vec3(position[0], position[1], position[2]),
        sleepSpeedLimit: 0.15,
        sleepTimeLimit: 0.6,
      });
      world.addBody(body);
      return body;
    },
    addDynamicSphere: ({ radius, position, mass = 1 }) => {
      const body = new CANNON.Body({
        mass,
        shape: new CANNON.Sphere(radius),
        position: new CANNON.Vec3(position[0], position[1], position[2]),
        sleepSpeedLimit: 0.15,
        sleepTimeLimit: 0.6,
      });
      world.addBody(body);
      return body;
    },
    step: (dt: number) => {
      const clampedDt = Math.min(Math.max(dt, 0), 0.05);
      world.step(fixedStep, clampedDt, maxSubSteps);
      stepCount++;
    },
    getStats: () => ({
      backend: 'cannon-es-sap',
      bodyCount: world.bodies.length,
      broadphase: 'SAPBroadphase',
      stepCount,
    }),
    dispose: () => {
      while (world.bodies.length > 0) {
        world.removeBody(world.bodies[0]);
      }
    },
  };
}

export interface LazyRapierHandle {
  rapier: typeof import('@dimforge/rapier3d-compat');
  world: import('@dimforge/rapier3d-compat').World;
  step: () => void;
  getStats: () => OpenWorldPhysicsStats;
  dispose: () => void;
}

let rapierInitPromise: Promise<typeof import('@dimforge/rapier3d-compat')> | null = null;

/**
 * Lazily loads & initializes @dimforge/rapier3d-compat WASM ONLY when a heavy
 * simulation mode explicitly opts in — adding 0 ms to mobile startup and initial draw.
 */
export async function initRapierPhysicsWorld(
  gravityY = -19.6,
): Promise<LazyRapierHandle> {
  if (!rapierInitPromise) {
    rapierInitPromise = import('@dimforge/rapier3d-compat').then(async (mod) => {
      await mod.init();
      return mod;
    });
  }
  const RAPIER = await rapierInitPromise;
  const world = new RAPIER.World({ x: 0, y: gravityY, z: 0 });
  let stepCount = 0;

  return {
    rapier: RAPIER,
    world,
    step: () => {
      world.step();
      stepCount++;
    },
    getStats: () => ({
      backend: 'rapier3d-wasm',
      bodyCount: world.bodies.len(),
      broadphase: 'QBvh-WASM',
      stepCount,
    }),
    dispose: () => {
      world.free();
    },
  };
}
