import * as THREE from 'three';
import {
  findWardrobeItem,
  getWardrobeFitScale,
  resolveWardrobeColor,
  type KarinWardrobeSelection,
} from '../data/karinWardrobeCatalog';
import {
  VerletClothMesh,
  type ClothBodyCollider,
  type ClothSimulationManager,
} from './clothSimulation';
import {
  addGarmentMesh,
  applyFoldDisplacement,
  createWardrobeFabricMaterial,
  tagWardrobeMaterial,
} from './wardrobeTextures';

const HEAD_CENTER_Y = 0.112;

// ==================== HATS (18) ====================
export function buildKarinHat(
  headHolder: THREE.Group,
  wardrobe: KarinWardrobeSelection,
  clothManager: ClothSimulationManager,
): void {
  if (!wardrobe.hatId) return;
  const item = findWardrobeItem('hats', wardrobe.hatId);
  if (!item) return;
  const colOpt = resolveWardrobeColor(item, wardrobe.hatColorId);
  const hatFit = getWardrobeFitScale(wardrobe, 'hats');
  const mat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(colOpt, item.fabric),
    'hat',
    'primary',
    item.fabric,
  );
  const secMat = tagWardrobeMaterial(
    createWardrobeFabricMaterial(
      { id: 'hsec', labelAr: '', primary: colOpt.secondary ?? '#f4f6fa' },
      item.fabric,
      { meshBack: item.id === 'mesh_trucker_cap' },
    ),
    'hat',
    'secondary',
    item.fabric,
    { meshBack: item.id === 'mesh_trucker_cap' },
  );

  // Scale all hats uniformly around exact head center
  const hatRoot = new THREE.Group();
  hatRoot.position.set(0, HEAD_CENTER_Y, 0);
  hatRoot.scale.setScalar(hatFit);
  headHolder.add(hatRoot);

  const yTop = 0.044;

  const addBaseballCap = (yawRad: number, meshBack = false) => {
    const g = new THREE.Group();
    g.position.set(0, yTop, -0.006);
    g.rotation.y = yawRad;
    // Snug VRM-proportioned baseball cap dome (enlarged slightly so side hair stays cleanly tucked inside)
    const domeGeo = new THREE.SphereGeometry(0.12, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.57);
    domeGeo.scale(1.04, 0.95, 1.15);
    addGarmentMesh(g, domeGeo, mat);

    if (meshBack) {
      const backMesh = new THREE.SphereGeometry(0.122, 18, 12, Math.PI * 0.65, Math.PI * 0.7, 0.05, Math.PI * 0.5);
      backMesh.scale(1.04, 0.95, 1.15);
      addGarmentMesh(g, backMesh, secMat);
    }

    const brimGeo = new THREE.CylinderGeometry(0.11, 0.124, 0.011, 22, 1, false, -0.78, 1.56);
    brimGeo.scale(1.03, 1.0, 1.38);
    addGarmentMesh(g, brimGeo, mat, [0, -0.004, 0.06], [0.16, 0, 0]);
    const btn = new THREE.SphereGeometry(0.009, 10, 8);
    addGarmentMesh(g, btn, secMat, [0, 0.113, 0]);
    hatRoot.add(g);
  };

  switch (item.id) {
    case 'cap_classic':
    case 'cap_front':
      addBaseballCap(0);
      break;
    case 'cap_back':
      addBaseballCap(Math.PI);
      break;
    case 'cap_right':
      addBaseballCap(-Math.PI / 2);
      break;
    case 'cap_left':
      addBaseballCap(Math.PI / 2);
      break;
    case 'mesh_trucker_cap':
      addBaseballCap(0, true);
      break;
    case 'sport_bow_cap': {
      addBaseballCap(0);
      [-1, 1].forEach((side) => {
        const loop = new THREE.TorusGeometry(0.026, 0.01, 8, 16);
        loop.scale(1.25, 0.8, 0.6);
        addGarmentMesh(hatRoot, loop, secMat, [side * 0.032, yTop + 0.084, 0.048], [0.25, side * 0.2, 0]);
      });
      const knot = new THREE.SphereGeometry(0.013, 10, 8);
      addGarmentMesh(hatRoot, knot, secMat, [0, yTop + 0.084, 0.054]);
      break;
    }
    case 'full_head_wrap_hat': {
      const wrapGeo = new THREE.SphereGeometry(0.118, 24, 18, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI * 0.92);
      applyFoldDisplacement(wrapGeo, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(hatRoot, wrapGeo, mat, [0, 0.008, -0.01], [0, Math.PI, 0]);
      break;
    }
    case 'bucket_hat': {
      const crown = new THREE.CylinderGeometry(0.104, 0.114, 0.084, 22);
      applyFoldDisplacement(crown, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.036, -0.004]);
      const brim = new THREE.CylinderGeometry(0.115, 0.178, 0.054, 26, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.007, sineFreqX: 6 });
      addGarmentMesh(hatRoot, brim, mat, [0, yTop - 0.006, -0.004]);
      break;
    }
    case 'short_beanie': {
      const dome = new THREE.SphereGeometry(0.114, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
      dome.scale(1.0, 1.02, 1.04);
      applyFoldDisplacement(dome, { sineAmp: 0.004, noiseAmp: 0.003 });
      addGarmentMesh(hatRoot, dome, mat, [0, yTop + 0.004, -0.01], [-0.15, 0, 0]);
      const cuff = new THREE.TorusGeometry(0.112, 0.019, 10, 22);
      addGarmentMesh(hatRoot, cuff, mat, [0, yTop + 0.006, -0.008], [Math.PI / 2 - 0.15, 0, 0]);
      break;
    }
    case 'long_slouch_beanie': {
      const dome = new THREE.SphereGeometry(0.115, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
      dome.scale(1.01, 1.04, 1.24);
      addGarmentMesh(hatRoot, dome, mat, [0, yTop + 0.008, -0.024], [-0.28, 0, 0]);
      const cuff = new THREE.TorusGeometry(0.112, 0.019, 10, 22);
      addGarmentMesh(hatRoot, cuff, mat, [0, yTop + 0.005, -0.008], [Math.PI / 2 - 0.16, 0, 0]);
      const slouchTail = new VerletClothMesh(hatRoot, mat, {
        cols: 10,
        rows: 8,
        width: 0.128,
        height: 0.2,
        pleatAmp: 0.007,
        windFactor: 1.1,
        anchorLocalOffset: new THREE.Vector3(0, yTop + 0.036, -0.126),
      });
      clothManager.add(slouchTail);
      break;
    }
    case 'wide_angler_hat': {
      const crown = new THREE.CylinderGeometry(0.1, 0.112, 0.095, 22);
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.038, -0.004]);
      const brim = new THREE.CylinderGeometry(0.114, 0.235, 0.036, 28, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.01, sineFreqX: 5 });
      addGarmentMesh(hatRoot, brim, mat, [0, yTop - 0.004, -0.004]);
      break;
    }
    case 'wide_hairband': {
      const band = new THREE.TorusGeometry(0.108, 0.019, 10, 28, Math.PI * 1.15);
      band.scale(1.0, 1.06, 0.85);
      addGarmentMesh(hatRoot, band, mat, [0, 0.024, 0.008], [-0.28, 0, -Math.PI * 0.075]);
      break;
    }
    case 'wide_brim_sun_hat': {
      const crown = new THREE.SphereGeometry(0.11, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.008, -0.005]);
      const brim = new THREE.CylinderGeometry(0.11, 0.245, 0.018, 30, 3, true);
      applyFoldDisplacement(brim, { sineAmp: 0.01, sineFreqX: 6 });
      addGarmentMesh(hatRoot, brim, mat, [0, yTop + 0.008, -0.005]);
      break;
    }
    case 'headband_hat': {
      const crown = new THREE.SphereGeometry(0.112, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
      addGarmentMesh(hatRoot, crown, mat, [0, yTop + 0.006, -0.006]);
      const strap = new THREE.TorusGeometry(0.112, 0.015, 10, 26);
      addGarmentMesh(hatRoot, strap, secMat, [0, yTop + 0.012, -0.004], [Math.PI / 2, 0, 0]);
      break;
    }
    case 'festive_cone_hat': {
      const cone = new THREE.ConeGeometry(0.112, 0.3, 22);
      addGarmentMesh(hatRoot, cone, mat, [0.018, yTop + 0.125, -0.018], [-0.24, 0, -0.18]);
      const furTrim = new THREE.TorusGeometry(0.112, 0.022, 10, 24);
      addGarmentMesh(hatRoot, furTrim, secMat, [0, yTop + 0.006, -0.005], [Math.PI / 2 - 0.12, 0, 0]);
      const pom = new THREE.SphereGeometry(0.026, 12, 10);
      addGarmentMesh(hatRoot, pom, secMat, [0.05, yTop + 0.265, -0.056]);
      break;
    }
    case 'cat_ears_band': {
      const band = new THREE.TorusGeometry(0.106, 0.01, 8, 24, Math.PI * 1.1);
      addGarmentMesh(hatRoot, band, mat, [0, 0.026, 0.004], [-0.15, 0, -Math.PI * 0.05]);
      [-1, 1].forEach((side) => {
        const ear = new THREE.ConeGeometry(0.034, 0.078, 4);
        addGarmentMesh(hatRoot, ear, mat, [side * 0.064, yTop + 0.084, 0.006], [0.08, Math.PI / 4, side * -0.28]);
        const inner = new THREE.ConeGeometry(0.02, 0.052, 4);
        addGarmentMesh(hatRoot, inner, secMat, [side * 0.063, yTop + 0.078, 0.018], [0.12, Math.PI / 4, side * -0.28]);
      });
      break;
    }
    case 'bunny_ears_band': {
      const band = new THREE.TorusGeometry(0.106, 0.01, 8, 24, Math.PI * 1.1);
      addGarmentMesh(hatRoot, band, mat, [0, 0.026, 0.004], [-0.15, 0, -Math.PI * 0.05]);
      [-1, 1].forEach((side) => {
        const ear = new THREE.CapsuleGeometry(0.021, 0.132, 6, 12);
        ear.scale(0.85, 1.0, 0.42);
        addGarmentMesh(hatRoot, ear, mat, [side * 0.05, yTop + 0.145, -0.004], [-0.08, 0, side * -0.2]);
        const inner = new THREE.CapsuleGeometry(0.012, 0.095, 6, 10);
        inner.scale(0.85, 1.0, 0.25);
        addGarmentMesh(hatRoot, inner, secMat, [side * 0.049, yTop + 0.14, 0.005], [-0.08, 0, side * -0.2]);
      });
      break;
    }
  }
}
