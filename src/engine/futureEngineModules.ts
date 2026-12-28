/**
 * Architectural specifications and deferred module registry for future KARINS Open World phases.
 *
 * NONE of these run in the active mobile render loop so frame time remains focused on the
 * 16 ms mobile target. They document verified npm status and clean extension points.
 */

export interface FutureModuleSpec {
  id: string;
  packageOrApi: string;
  status: 'deferred-planned' | 'optional-desktop-only' | 'not-found-on-npm' | 'skipped-by-design';
  drawCallImpact: string;
  mobileBudgetNote: string;
  existingHook?: string;
}

export const FUTURE_ENGINE_MODULES: readonly FutureModuleSpec[] = [
  {
    id: 'instanced-buildings',
    packageOrApi: 'THREE.InstancedMesh (built-in)',
    status: 'deferred-planned',
    drawCallImpact: '1 draw call per building archetype (e.g. 8 archetypes = 8 draw calls for 1,000+ buildings)',
    mobileBudgetNote: 'Deferred until the city placement phase. Ground chunks remain completely clear of buildings.',
    existingHook: 'src/engine/worldCitySystem.ts (InstancedPropPool)',
  },
  {
    id: 'realtime-rt',
    packageOrApi: 'three-realtime-rt@0.16.7',
    status: 'optional-desktop-only',
    drawCallImpact: 'Full hybrid deferred BVH ray-traced GI + TAA + temporal denoiser pipeline',
    mobileBudgetNote: 'Verified real on npm, intentionally NOT mounted on mobile/WebView because it exceeds the 16 ms budget.',
  },
  {
    id: 'zaisma-lighting',
    packageOrApi: '@zaisma/lighting@7.4.0',
    status: 'optional-desktop-only',
    drawCallImpact: 'Optional artistic lighting preset layer',
    mobileBudgetNote: 'Verified real on npm, deferred until city lighting pass so core shaders stay lean.',
  },
  {
    id: 'pmndrs-postprocessing',
    packageOrApi: '@pmndrs/postprocessing',
    status: 'not-found-on-npm',
    drawCallImpact: 'N/A — package returns 404 on npm registry',
    mobileBudgetNote: 'If future bloom/AO is needed on desktop, use built-in Three.js EffectComposer or pmndrs/postprocessing (`postprocessing`).',
  },
  {
    id: 'r3f-drei',
    packageOrApi: '@react-three/fiber / @react-three/drei',
    status: 'skipped-by-design',
    drawCallImpact: 'Adds React reconciler overhead on every frame/tree update',
    mobileBudgetNote: 'Kept vanilla Three.js intentionally to protect VRM skinning, Verlet cloth physics, studio editor, and mobile FPS.',
  },
  {
    id: 'pmndrs-sky',
    packageOrApi: '@pmndrs/sky@0.6.0',
    status: 'skipped-by-design',
    drawCallImpact: 'Redundant wrapper around Three.js Sky',
    mobileBudgetNote: 'Replaced directly with built-in three/examples/jsm/objects/Sky.js inside worldLightingRig.ts.',
  },
];

/**
 * Planned contract for future InstancedMesh city building archetypes.
 * Zero geometry is spawned right now (spawnedBuildingMeshes stays 0).
 */
export interface BuildingArchetypeSlot {
  archetypeId: string;
  labelAr: string;
  maxInstances: number;
  usesSelectiveEnvMap: boolean;
}

export const PLANNED_BUILDING_ARCHETYPES: readonly BuildingArchetypeSlot[] = [
  { archetypeId: 'tower_glass_a', labelAr: 'برج زجاجي حديث', maxInstances: 160, usesSelectiveEnvMap: true },
  { archetypeId: 'apartment_mid_a', labelAr: 'مبنى سكني متوسط', maxInstances: 240, usesSelectiveEnvMap: false },
  { archetypeId: 'shop_corner_a', labelAr: 'متجر زاوية', maxInstances: 180, usesSelectiveEnvMap: false },
  { archetypeId: 'office_block_a', labelAr: 'مجمع مكاتب', maxInstances: 140, usesSelectiveEnvMap: true },
  { archetypeId: 'cafe_plaza_a', labelAr: 'مقهى وساحة', maxInstances: 120, usesSelectiveEnvMap: false },
  { archetypeId: 'residential_villa_a', labelAr: 'فيلا حديثة', maxInstances: 100, usesSelectiveEnvMap: false },
  { archetypeId: 'parking_deck_a', labelAr: 'مواقف متعددة الطوابق', maxInstances: 40, usesSelectiveEnvMap: false },
  { archetypeId: 'landmark_civic_a', labelAr: 'معلم مدني مركزي', maxInstances: 20, usesSelectiveEnvMap: true },
];
