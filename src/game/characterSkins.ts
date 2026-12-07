import * as THREE from 'three';
import { CharacterSkinId } from './dailyRewards';
import { MeshFactory, add } from './materials';

const SKIN_ORNAMENT_NAME = '__daily_skin_ornament__';

interface SkinFinishConfig {
  emissive: number;
  emissiveIntensity: number;
  metalnessDelta: number;
  roughnessScale: number;
}

const SKIN_FINISHES: Record<Exclude<CharacterSkinId, 'classic'>, SkinFinishConfig> = {
  royal_gold: {
    emissive: 0x6c4c00,
    emissiveIntensity: 0.34,
    metalnessDelta: 0.38,
    roughnessScale: 0.58,
  },
  cyber_neon: {
    emissive: 0x0a5e8c,
    emissiveIntensity: 0.42,
    metalnessDelta: 0.25,
    roughnessScale: 0.62,
  },
  emerald_dragon: {
    emissive: 0x085c32,
    emissiveIntensity: 0.32,
    metalnessDelta: 0.22,
    roughnessScale: 0.68,
  },
  crimson_samurai: {
    emissive: 0x6b0b20,
    emissiveIntensity: 0.32,
    metalnessDelta: 0.3,
    roughnessScale: 0.6,
  },
  cosmic_prism: {
    emissive: 0x4b1d8c,
    emissiveIntensity: 0.46,
    metalnessDelta: 0.42,
    roughnessScale: 0.48,
  },
};

export function applyCharacterSkinToGroup(
  group: THREE.Group,
  skinId: CharacterSkinId,
  mf: MeshFactory,
): void {
  const prev = group.getObjectByName(SKIN_ORNAMENT_NAME);
  if (prev) {
    group.remove(prev);
  }

  if (skinId === 'classic') {
    return;
  }

  const finish = SKIN_FINISHES[skinId];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      const cloned = obj.material.clone();
      cloned.emissive.setHex(finish.emissive);
      cloned.emissiveIntensity = Math.max(cloned.emissiveIntensity, finish.emissiveIntensity);
      cloned.metalness = Math.min(0.85, cloned.metalness + finish.metalnessDelta);
      cloned.roughness = Math.max(0.14, cloned.roughness * finish.roughnessScale);
      obj.material = cloned;
    }
  });

  const ornament = new THREE.Group();
  ornament.name = SKIN_ORNAMENT_NAME;

  if (skinId === 'royal_gold') {
    const goldMat = mf.mat(0xffd166, {
      roughness: 0.2,
      metalness: 0.72,
      emissive: 0x664400,
      emissiveIntensity: 0.28,
    });
    const gemMat = mf.mat(0xff3b5c, {
      roughness: 0.15,
      emissive: 0xff3b5c,
      emissiveIntensity: 0.45,
    });
    const band = mf.cyl(0.19, 0.16, 0.08, goldMat, 0, 0.74, 0);
    add(ornament, band);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const spike = mf.cone(0.042, 0.11, goldMat, Math.cos(a) * 0.145, 0.82, Math.sin(a) * 0.145);
      add(ornament, spike);
    }
    add(ornament, mf.sph(0.036, gemMat, 0, 0.75, 0.17));
  } else if (skinId === 'cyber_neon') {
    const cyanGlow = mf.mat(0x19d3ff, {
      roughness: 0.18,
      metalness: 0.4,
      emissive: 0x19d3ff,
      emissiveIntensity: 0.72,
    });
    const pinkGlow = mf.mat(0xf472b6, {
      roughness: 0.2,
      emissive: 0xf472b6,
      emissiveIntensity: 0.65,
    });
    const halo = mf.torus(0.25, 0.022, cyanGlow, 0, 0.84, 0, Math.PI / 2, 0, 0);
    const leftFin = mf.box(0.025, 0.14, 0.07, pinkGlow, -0.22, 0.52, 0);
    const rightFin = mf.box(0.025, 0.14, 0.07, pinkGlow, 0.22, 0.52, 0);
    add(ornament, halo, leftFin, rightFin);
  } else if (skinId === 'emerald_dragon') {
    const jadeMat = mf.mat(0x16c768, {
      roughness: 0.26,
      metalness: 0.45,
      emissive: 0x0b6b38,
      emissiveIntensity: 0.4,
    });
    const goldMat = mf.mat(0xffd166, {
      roughness: 0.22,
      metalness: 0.65,
      emissive: 0x553b00,
      emissiveIntensity: 0.25,
    });
    const hornL = mf.cone(0.045, 0.2, goldMat, -0.14, 0.79, -0.02);
    hornL.rotation.z = 0.35;
    hornL.rotation.x = -0.2;
    const hornR = mf.cone(0.045, 0.2, goldMat, 0.14, 0.79, -0.02);
    hornR.rotation.z = -0.35;
    hornR.rotation.x = -0.2;
    const baseRing = mf.torus(0.27, 0.022, jadeMat, 0, 0.05, 0, Math.PI / 2, 0, 0);
    add(ornament, hornL, hornR, baseRing);
  } else if (skinId === 'crimson_samurai') {
    const scarletMat = mf.mat(0xff3b5c, {
      roughness: 0.24,
      metalness: 0.55,
      emissive: 0x6b0b20,
      emissiveIntensity: 0.3,
    });
    const goldMat = mf.mat(0xffd166, {
      roughness: 0.18,
      metalness: 0.78,
      emissive: 0x664400,
      emissiveIntensity: 0.32,
    });
    const dome = mf.cyl(0.22, 0.26, 0.09, scarletMat, 0, 0.7, -0.01);
    const crestL = mf.box(0.035, 0.18, 0.025, goldMat, -0.09, 0.82, 0.15);
    crestL.rotation.z = 0.46;
    const crestR = mf.box(0.035, 0.18, 0.025, goldMat, 0.09, 0.82, 0.15);
    crestR.rotation.z = -0.46;
    const centerGem = mf.sph(0.038, goldMat, 0, 0.75, 0.17);
    add(ornament, dome, crestL, crestR, centerGem);
  } else if (skinId === 'cosmic_prism') {
    const violetMat = mf.mat(0xa855f7, {
      roughness: 0.15,
      metalness: 0.65,
      emissive: 0x8b5cf6,
      emissiveIntensity: 0.65,
    });
    const cyanMat = mf.mat(0x19d3ff, {
      roughness: 0.14,
      metalness: 0.65,
      emissive: 0x19d3ff,
      emissiveIntensity: 0.65,
    });
    const goldStar = mf.mat(0xffd166, {
      roughness: 0.15,
      metalness: 0.7,
      emissive: 0xffd166,
      emissiveIntensity: 0.55,
    });
    const halo = mf.torus(0.27, 0.022, violetMat, 0, 0.84, 0, Math.PI / 2, 0, 0);
    const gemL = mf.sph(0.055, cyanMat, -0.28, 0.56, 0);
    const gemR = mf.sph(0.055, goldStar, 0.28, 0.56, 0);
    const topStar = mf.cone(0.06, 0.14, goldStar, 0, 0.9, 0);
    add(ornament, halo, gemL, gemR, topStar);
  }

  group.add(ornament);
}
