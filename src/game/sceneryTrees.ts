import * as THREE from 'three';
import { BoardThemeDef } from './themes';

interface SwayItem {
  pivot: THREE.Group;
  phase: number;
  amp: number;
  baseRx: number;
  baseRz: number;
}

export class BoardSceneryGarden {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly swayItems: SwayItem[] = [];

  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly foliageMatA: THREE.MeshStandardMaterial;
  private readonly foliageMatB: THREE.MeshStandardMaterial;
  private readonly bushMat: THREE.MeshStandardMaterial;
  private readonly blossomMat: THREE.MeshStandardMaterial;
  private readonly stoneMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, initialTheme: BoardThemeDef) {
    this.scene = scene;
    this.root.position.y = -0.76;
    this.scene.add(this.root);

    this.trunkMat = new THREE.MeshStandardMaterial({
      color: initialTheme.trunkHex,
      roughness: 0.85,
      metalness: 0.02,
      envMapIntensity: 0.16,
    });
    this.foliageMatA = new THREE.MeshStandardMaterial({
      color: initialTheme.foliageHexA,
      roughness: 0.68,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });
    this.foliageMatB = new THREE.MeshStandardMaterial({
      color: initialTheme.foliageHexB,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.2,
    });
    this.bushMat = new THREE.MeshStandardMaterial({
      color: initialTheme.bushHex,
      roughness: 0.75,
      metalness: 0.02,
      envMapIntensity: 0.18,
    });
    this.blossomMat = new THREE.MeshStandardMaterial({
      color: initialTheme.blossomHex,
      roughness: 0.48,
      metalness: 0.04,
      emissive: initialTheme.blossomHex,
      emissiveIntensity: 0.12,
      envMapIntensity: 0.28,
    });
    this.stoneMat = new THREE.MeshStandardMaterial({
      color: initialTheme.stoneHex,
      roughness: 0.9,
      metalness: 0.03,
      envMapIntensity: 0.14,
    });

    this.disposables.push(
      this.trunkMat,
      this.foliageMatA,
      this.foliageMatB,
      this.bushMat,
      this.blossomMat,
      this.stoneMat,
    );

    // Shared procedural geometries for lightweight rendering
    const rootFlareGeo = new THREE.CylinderGeometry(0.18, 0.34, 0.28, 7);
    rootFlareGeo.translate(0, 0.14, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.21, 1.35, 8);
    trunkGeo.translate(0, 0.82, 0);
    const branchGeo = new THREE.CylinderGeometry(0.055, 0.09, 0.68, 6);
    branchGeo.translate(0, 0.34, 0);

    const canopySphereGeo = new THREE.IcosahedronGeometry(0.68, 1);
    const pineConeGeo = new THREE.ConeGeometry(0.76, 1.35, 8);
    pineConeGeo.translate(0, 0.675, 0);
    const bushGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const flowerGeo = new THREE.SphereGeometry(0.11, 7, 6);
    const palmFrondGeo = new THREE.ConeGeometry(0.24, 1.15, 5);
    palmFrondGeo.translate(0, 0.56, 0);
    const stoneGeo = new THREE.DodecahedronGeometry(0.34, 0);
    const grassBladeGeo = new THREE.ConeGeometry(0.08, 0.44, 5);
    grassBladeGeo.translate(0, 0.22, 0);

    this.disposables.push(
      rootFlareGeo,
      trunkGeo,
      branchGeo,
      canopySphereGeo,
      pineConeGeo,
      bushGeo,
      flowerGeo,
      palmFrondGeo,
      stoneGeo,
      grassBladeGeo,
    );

    const buildBroadleafTree = (x: number, z: number, scale: number, seed: number) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale);

      const flare = new THREE.Mesh(rootFlareGeo, this.trunkMat);
      flare.castShadow = true;
      flare.receiveShadow = true;
      tree.add(flare);

      const trunk = new THREE.Mesh(trunkGeo, this.trunkMat);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      tree.add(trunk);

      const b1 = new THREE.Mesh(branchGeo, this.trunkMat);
      b1.position.set(0, 1.08, 0);
      b1.rotation.z = 0.58;
      b1.rotation.y = seed;
      tree.add(b1);

      const b2 = new THREE.Mesh(branchGeo, this.trunkMat);
      b2.position.set(0, 1.15, 0);
      b2.rotation.z = -0.52;
      b2.rotation.y = seed + 2.2;
      tree.add(b2);

      const crownPivot = new THREE.Group();
      crownPivot.position.set(0, 1.52, 0);
      tree.add(crownPivot);

      const cMain = new THREE.Mesh(canopySphereGeo, this.foliageMatA);
      cMain.position.set(0, 0.36, 0);
      cMain.scale.set(1.18, 0.96, 1.18);
      cMain.castShadow = true;
      cMain.receiveShadow = true;
      crownPivot.add(cMain);

      const cSide1 = new THREE.Mesh(canopySphereGeo, this.foliageMatB);
      cSide1.position.set(0.45, 0.14, 0.26);
      cSide1.scale.setScalar(0.76);
      cSide1.castShadow = true;
      crownPivot.add(cSide1);

      const cSide2 = new THREE.Mesh(canopySphereGeo, this.foliageMatA);
      cSide2.position.set(-0.42, 0.2, -0.24);
      cSide2.scale.setScalar(0.72);
      cSide2.castShadow = true;
      crownPivot.add(cSide2);

      // Decorative blossom clusters on canopy
      for (let f = 0; f < 5; f++) {
        const a = seed + f * 1.25;
        const fl = new THREE.Mesh(flowerGeo, this.blossomMat);
        fl.position.set(Math.cos(a) * 0.62, 0.24 + (f % 3) * 0.2, Math.sin(a) * 0.62);
        crownPivot.add(fl);
      }

      this.swayItems.push({
        pivot: crownPivot,
        phase: seed,
        amp: 0.032,
        baseRx: 0,
        baseRz: 0,
      });

      this.root.add(tree);
    };

    const buildPineTree = (x: number, z: number, scale: number, seed: number) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale);

      const flare = new THREE.Mesh(rootFlareGeo, this.trunkMat);
      flare.castShadow = true;
      tree.add(flare);

      const trunk = new THREE.Mesh(trunkGeo, this.trunkMat);
      trunk.scale.set(0.85, 0.85, 0.85);
      trunk.castShadow = true;
      tree.add(trunk);

      const crownPivot = new THREE.Group();
      crownPivot.position.set(0, 0.75, 0);
      tree.add(crownPivot);

      const tier1 = new THREE.Mesh(pineConeGeo, this.foliageMatB);
      tier1.scale.set(1.22, 1.05, 1.22);
      tier1.castShadow = true;
      tier1.receiveShadow = true;
      crownPivot.add(tier1);

      const tier2 = new THREE.Mesh(pineConeGeo, this.foliageMatA);
      tier2.position.y = 0.68;
      tier2.scale.set(0.95, 0.92, 0.95);
      tier2.castShadow = true;
      crownPivot.add(tier2);

      const tier3 = new THREE.Mesh(pineConeGeo, this.foliageMatB);
      tier3.position.y = 1.28;
      tier3.scale.set(0.68, 0.78, 0.68);
      tier3.castShadow = true;
      crownPivot.add(tier3);

      this.swayItems.push({
        pivot: crownPivot,
        phase: seed,
        amp: 0.028,
        baseRx: 0,
        baseRz: 0,
      });

      this.root.add(tree);
    };

    const buildPalmTree = (x: number, z: number, scale: number, seed: number) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale);

      const trunkLow = new THREE.Mesh(trunkGeo, this.trunkMat);
      trunkLow.scale.set(0.72, 0.85, 0.72);
      trunkLow.rotation.z = 0.08;
      trunkLow.castShadow = true;
      tree.add(trunkLow);

      const trunkHigh = new THREE.Mesh(trunkGeo, this.trunkMat);
      trunkHigh.position.set(-0.09, 1.02, 0);
      trunkHigh.scale.set(0.55, 0.8, 0.55);
      trunkHigh.rotation.z = -0.1;
      trunkHigh.castShadow = true;
      tree.add(trunkHigh);

      const crownPivot = new THREE.Group();
      crownPivot.position.set(-0.02, 2.08, 0);
      tree.add(crownPivot);

      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(palmFrondGeo, f % 2 === 0 ? this.foliageMatA : this.bushMat);
        const angle = (f / 6) * Math.PI * 2 + seed;
        frond.rotation.order = 'YXZ';
        frond.rotation.y = angle;
        frond.rotation.x = 1.12;
        frond.castShadow = true;
        crownPivot.add(frond);
      }

      for (let c = 0; c < 3; c++) {
        const a = seed + c * 2.1;
        const fruit = new THREE.Mesh(flowerGeo, this.blossomMat);
        fruit.position.set(Math.cos(a) * 0.16, -0.06, Math.sin(a) * 0.16);
        crownPivot.add(fruit);
      }

      this.swayItems.push({
        pivot: crownPivot,
        phase: seed,
        amp: 0.042,
        baseRx: 0,
        baseRz: 0,
      });

      this.root.add(tree);
    };

    const buildFlowerBush = (x: number, z: number, scale: number, seed: number) => {
      const bushPivot = new THREE.Group();
      bushPivot.position.set(x, 0, z);
      bushPivot.scale.setScalar(scale);

      const b1 = new THREE.Mesh(bushGeo, this.bushMat);
      b1.position.set(0, 0.24, 0);
      b1.scale.set(1.15, 0.85, 1.15);
      b1.castShadow = true;
      b1.receiveShadow = true;
      bushPivot.add(b1);

      const b2 = new THREE.Mesh(bushGeo, this.foliageMatA);
      b2.position.set(0.28, 0.18, 0.14);
      b2.scale.set(0.75, 0.68, 0.75);
      b2.castShadow = true;
      bushPivot.add(b2);

      const b3 = new THREE.Mesh(bushGeo, this.foliageMatB);
      b3.position.set(-0.24, 0.16, -0.15);
      b3.scale.set(0.72, 0.65, 0.72);
      bushPivot.add(b3);

      for (let f = 0; f < 4; f++) {
        const a = seed + f * 1.55;
        const fl = new THREE.Mesh(flowerGeo, this.blossomMat);
        fl.position.set(Math.cos(a) * 0.28, 0.34 + (f % 2) * 0.08, Math.sin(a) * 0.28);
        bushPivot.add(fl);
      }

      this.swayItems.push({
        pivot: bushPivot,
        phase: seed,
        amp: 0.022,
        baseRx: 0,
        baseRz: 0,
      });

      this.root.add(bushPivot);
    };

    const buildStoneCluster = (x: number, z: number, scale: number, seed: number) => {
      const cluster = new THREE.Group();
      cluster.position.set(x, 0, z);
      cluster.rotation.y = seed;
      cluster.scale.setScalar(scale);

      const s1 = new THREE.Mesh(stoneGeo, this.stoneMat);
      s1.position.set(0, 0.18, 0);
      s1.scale.set(1.2, 0.7, 1.0);
      s1.castShadow = true;
      s1.receiveShadow = true;
      cluster.add(s1);

      const s2 = new THREE.Mesh(stoneGeo, this.stoneMat);
      s2.position.set(0.32, 0.12, 0.14);
      s2.scale.set(0.7, 0.55, 0.72);
      s2.castShadow = true;
      cluster.add(s2);

      // 3 grass blades beside the stones
      for (let g = 0; g < 3; g++) {
        const blade = new THREE.Mesh(grassBladeGeo, this.bushMat);
        blade.position.set(-0.22 + g * 0.14, 0, -0.18);
        blade.rotation.z = (g - 1) * 0.22;
        cluster.add(blade);
      }

      this.root.add(cluster);
    };

    // Place a balanced botanical ring around the 16x16 board & 10-player perimeter docks (radius 11.8..16.2)
    const treeRing: Array<{ x: number; z: number; kind: 0 | 1 | 2; s: number }> = [
      // Outer 4 diagonal corner groves
      { x: -12.4, z: -11.8, kind: 0, s: 1.25 },
      { x: -10.6, z: -13.1, kind: 1, s: 1.15 },
      { x: 12.2, z: -12.0, kind: 1, s: 1.28 },
      { x: 13.6, z: -10.2, kind: 0, s: 1.1 },
      { x: 12.5, z: 12.1, kind: 2, s: 1.22 },
      { x: 10.6, z: 13.4, kind: 0, s: 1.16 },
      { x: -12.1, z: 12.3, kind: 1, s: 1.2 },
      { x: -13.6, z: 10.1, kind: 2, s: 1.15 },

      // Mid-perimeter trees well clear of 10-player yard docks (±9.65)
      { x: -5.4, z: -12.6, kind: 1, s: 1.08 },
      { x: 5.4, z: -12.8, kind: 0, s: 1.18 },
      { x: 12.9, z: -5.2, kind: 2, s: 1.05 },
      { x: 13.1, z: 5.5, kind: 1, s: 1.12 },
      { x: 5.2, z: 12.9, kind: 0, s: 1.15 },
      { x: -5.3, z: 12.7, kind: 2, s: 1.08 },
      { x: -13.2, z: 5.2, kind: 0, s: 1.14 },
      { x: -13.0, z: -5.1, kind: 1, s: 1.1 },
    ];

    treeRing.forEach((t, idx) => {
      const seed = idx * 1.37;
      if (t.kind === 0) buildBroadleafTree(t.x, t.z, t.s, seed);
      else if (t.kind === 1) buildPineTree(t.x, t.z, t.s, seed);
      else buildPalmTree(t.x, t.z, t.s, seed);
    });

    // Flowering bushes & mossy stone accents tucked near the groves
    const bushCoords: Array<[number, number, number]> = [
      [-11.2, -10.2, 1.05],
      [11.0, -10.4, 1.0],
      [11.2, 10.6, 1.08],
      [-10.9, 10.7, 1.02],
      [-3.3, -11.9, 0.92],
      [3.3, -11.9, 0.95],
      [11.9, -2.5, 0.9],
      [11.9, 2.8, 0.94],
      [3.4, 12.0, 0.92],
      [-3.4, 12.0, 0.96],
      [-12.0, 2.2, 0.9],
      [-12.0, -2.4, 0.94],
    ];
    bushCoords.forEach(([bx, bz, bs], idx) => {
      buildFlowerBush(bx, bz, bs, idx * 0.9);
      if (idx % 2 === 0) {
        buildStoneCluster(bx + (bx > 0 ? -0.95 : 0.95), bz + (bz > 0 ? -0.7 : 0.7), 0.9, idx * 1.1);
      }
    });
  }

  public applyTheme(theme: BoardThemeDef) {
    this.trunkMat.color.setHex(theme.trunkHex);
    this.foliageMatA.color.setHex(theme.foliageHexA);
    this.foliageMatB.color.setHex(theme.foliageHexB);
    this.bushMat.color.setHex(theme.bushHex);
    this.blossomMat.color.setHex(theme.blossomHex);
    this.blossomMat.emissive.setHex(theme.blossomHex);
    this.stoneMat.color.setHex(theme.stoneHex);
  }

  public update(time: number) {
    for (let i = 0; i < this.swayItems.length; i++) {
      const item = this.swayItems[i];
      item.pivot.rotation.z = item.baseRz + Math.sin(time * 1.45 + item.phase) * item.amp;
      item.pivot.rotation.x = item.baseRx + Math.cos(time * 1.15 + item.phase * 0.8) * (item.amp * 0.65);
    }
  }

  public dispose() {
    this.scene.remove(this.root);
    this.disposables.forEach((d) => d.dispose());
    this.swayItems.length = 0;
  }
}
