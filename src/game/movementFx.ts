import * as THREE from 'three';

export type ChaalColorMode = 'rainbow' | 'team' | 'cyan';

const MAX_SPARKS = 160;
const MAX_RINGS = 14;
const CYAN_HEX = 0x19d3ff;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface SparkSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  rotSpeed: number;
  age: number;
  life: number;
  scale0: number;
  r: number;
  g: number;
  b: number;
}

interface RingSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  scaleMax: number;
  r: number;
  g: number;
  b: number;
}

export class MovementTrailFx {
  private readonly sparkGeo: THREE.OctahedronGeometry;
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparks: SparkSlot[] = [];
  private sparkCursor = 0;

  private readonly ringGeo: THREE.RingGeometry;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly ringMesh: THREE.InstancedMesh;
  private readonly rings: RingSlot[] = [];
  private ringCursor = 0;

  private hasActive = false;

  public colorMode: ChaalColorMode = 'rainbow';
  public advanceEnabled = true;

  constructor(scene: THREE.Scene) {
    this.sparkGeo = new THREE.OctahedronGeometry(0.115, 0);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkMesh = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, MAX_SPARKS);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 4;

    this.ringGeo = new THREE.RingGeometry(0.28, 0.45, 28);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ringMesh = new THREE.InstancedMesh(this.ringGeo, this.ringMat, MAX_RINGS);
    this.ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = 3;

    _dummy.position.set(0, -50, 0);
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    _color.setHex(0xffffff);

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rot: 0,
        rotSpeed: 0,
        age: 0,
        life: 0.5,
        scale0: 1,
        r: 1,
        g: 1,
        b: 1,
      });
      this.sparkMesh.setMatrixAt(i, _dummy.matrix);
      this.sparkMesh.setColorAt(i, _color);
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      this.rings.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        age: 0,
        life: 0.45,
        scaleMax: 1.5,
        r: 1,
        g: 1,
        b: 1,
      });
      this.ringMesh.setMatrixAt(i, _dummy.matrix);
      this.ringMesh.setColorAt(i, _color);
    }

    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    scene.add(this.sparkMesh);
    scene.add(this.ringMesh);
  }

  public setConfig(colorMode: ChaalColorMode, advanceEnabled: boolean) {
    this.colorMode = colorMode;
    this.advanceEnabled = advanceEnabled;
  }

  private resolveColor(teamHex: number, time: number, hueOffset: number) {
    if (this.colorMode === 'rainbow') {
      const h = (((time * 0.72 + hueOffset) % 1) + 1) % 1;
      _color.setHSL(h, 0.96, 0.62);
    } else if (this.colorMode === 'team') {
      _color.setHex(teamHex);
      if (hueOffset > 0) {
        _color.offsetHSL((hueOffset - 0.5) * 0.05, 0.06, 0.06);
      }
    } else {
      _color.setHex(CYAN_HEX);
      if (hueOffset > 0) {
        _color.offsetHSL((hueOffset - 0.5) * 0.04, 0, 0.08);
      }
    }
  }

  private allocSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    scale0: number,
    teamHex: number,
    time: number,
    hueOffset: number,
  ) {
    const slot = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
    this.resolveColor(teamHex, time, hueOffset);

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rot = hueOffset * Math.PI * 2;
    slot.rotSpeed = (hueOffset - 0.5) * 10;
    slot.age = 0;
    slot.life = life;
    slot.scale0 = scale0;
    slot.r = _color.r;
    slot.g = _color.g;
    slot.b = _color.b;
    this.hasActive = true;
  }

  private allocRing(
    x: number,
    y: number,
    z: number,
    life: number,
    scaleMax: number,
    teamHex: number,
    time: number,
    hueOffset: number,
  ) {
    const slot = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    this.resolveColor(teamHex, time, hueOffset);

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.age = 0;
    slot.life = life;
    slot.scaleMax = scaleMax;
    slot.r = _color.r;
    slot.g = _color.g;
    slot.b = _color.b;
    this.hasActive = true;
  }

  public emitTrail(
    x: number,
    y: number,
    z: number,
    teamHex: number,
    time: number,
    count = 1,
    spread = 0.24,
  ) {
    const n = this.advanceEnabled ? Math.max(1, count) : Math.min(1, count);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.35 + Math.random() * 0.75;
      this.allocSpark(
        x + (Math.random() - 0.5) * spread,
        y + 0.08 + Math.random() * 0.12,
        z + (Math.random() - 0.5) * spread,
        Math.cos(a) * spd * 0.45,
        0.55 + Math.random() * 0.9,
        Math.sin(a) * spd * 0.45,
        this.advanceEnabled ? 0.42 + Math.random() * 0.2 : 0.32,
        this.advanceEnabled ? 0.85 + Math.random() * 0.45 : 0.68,
        teamHex,
        time,
        i * 0.14 + Math.random() * 0.25,
      );
    }
  }

  public emitLandingRing(
    x: number,
    z: number,
    teamHex: number,
    time: number,
    scaleMax = 1.65,
    y = 0.038,
  ) {
    this.allocRing(x, y, z, 0.42, scaleMax, teamHex, time, 0);
    if (this.advanceEnabled) {
      this.allocRing(x, y + 0.004, z, 0.54, scaleMax * 1.35, teamHex, time, 0.36);
      this.emitBurst(x, y + 0.12, z, teamHex, time, 8, 1.45);
    }
  }

  public emitBurst(
    x: number,
    y: number,
    z: number,
    teamHex: number,
    time: number,
    count = 16,
    speed = 2.2,
  ) {
    const n = this.advanceEnabled ? count : Math.max(4, Math.floor(count * 0.45));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = speed * (0.55 + Math.random() * 0.65);
      this.allocSpark(
        x,
        y + 0.1,
        z,
        Math.cos(a) * spd,
        1.1 + Math.random() * 1.9,
        Math.sin(a) * spd,
        0.48 + Math.random() * 0.26,
        0.95 + Math.random() * 0.55,
        teamHex,
        time,
        i / n,
      );
    }
  }

  public update(dt: number) {
    if (!this.hasActive) return;

    let anyAlive = false;
    let sparksDirty = false;
    let ringsDirty = false;

    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      sparksDirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      anyAlive = true;
      const p = s.age / s.life;
      s.vy -= 2.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.04) {
        s.y = 0.04;
        s.vy = Math.abs(s.vy) * 0.35;
      }
      s.rot += s.rotSpeed * dt;

      const fade = (1 - p) * (0.45 + 0.55 * Math.sin((1 - p) * Math.PI * 0.5));
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rot, s.rot * 0.8, 0);
      _dummy.scale.setScalar(Math.max(0.01, s.scale0 * fade));
      _dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, _dummy.matrix);

      _color.setRGB(s.r * fade, s.g * fade, s.b * fade);
      this.sparkMesh.setColorAt(i, _color);
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      ringsDirty = true;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.ringMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      anyAlive = true;
      const p = r.age / r.life;
      const eased = 1 - Math.pow(1 - p, 2.2);
      const sc = 0.45 + (r.scaleMax - 0.45) * eased;
      const fade = Math.max(0, 1 - p);

      _dummy.position.set(r.x, r.y, r.z);
      _dummy.rotation.set(-Math.PI / 2, 0, p * 0.9);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      this.ringMesh.setMatrixAt(i, _dummy.matrix);

      _color.setRGB(r.r * fade, r.g * fade, r.b * fade);
      this.ringMesh.setColorAt(i, _color);
    }

    if (sparksDirty) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    }
    if (ringsDirty) {
      this.ringMesh.instanceMatrix.needsUpdate = true;
      if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;
    }

    this.hasActive = anyAlive;
  }

  public clear() {
    _dummy.position.set(0, -50, 0);
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks[i].active = false;
      this.sparkMesh.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < MAX_RINGS; i++) {
      this.rings[i].active = false;
      this.ringMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    this.hasActive = false;
  }

  public dispose() {
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.sparkMesh.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.ringMesh.dispose();
  }
}
