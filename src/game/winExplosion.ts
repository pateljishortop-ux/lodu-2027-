import * as THREE from 'three';
import { COLORS } from './constants';

const SHARD_COUNT = 220;
const DUST_COUNT = 260;
const ORB_COUNT = 36;
const RING_COUNT = 3;
const GRAVITY = 12.4;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _white = new THREE.Color(0xffffff);
const _gold = new THREE.Color(0xffd166);

interface ShardParticle {
  active: boolean;
  delay: number;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  colorHex: number;
}

interface DustParticle {
  active: boolean;
  delay: number;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
}

interface ShockRing {
  active: boolean;
  delay: number;
  age: number;
  life: number;
  x: number;
  z: number;
  maxScale: number;
  colorHex: number;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 248, 220, 0.92)');
  grad.addColorStop(0.62, 'rgba(255, 210, 110, 0.36)');
  grad.addColorStop(1, 'rgba(255, 210, 110, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const BURST_CENTERS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0.45, 0],
  [-4.2, 0.38, -4.2],
  [4.2, 0.38, -4.2],
  [4.2, 0.38, 4.2],
  [-4.2, 0.38, 4.2],
];

export class BoardWinExplosion {
  private readonly scene: THREE.Scene;

  private readonly shardGeo: THREE.OctahedronGeometry;
  private readonly shardMat: THREE.MeshBasicMaterial;
  private readonly shardMesh: THREE.InstancedMesh;

  private readonly orbGeo: THREE.IcosahedronGeometry;
  private readonly orbMat: THREE.MeshStandardMaterial;
  private readonly orbMesh: THREE.InstancedMesh;

  private readonly ringGeo: THREE.TorusGeometry;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly ringMesh: THREE.InstancedMesh;

  private readonly dustTex: THREE.CanvasTexture;
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly dustPositions: Float32Array;
  private readonly dustColors: Float32Array;
  private readonly dustMat: THREE.PointsMaterial;
  private readonly dustPoints: THREE.Points;

  private readonly shards: ShardParticle[] = [];
  private readonly orbs: ShardParticle[] = [];
  private readonly dust: DustParticle[] = [];
  private readonly rings: ShockRing[] = [];

  private running = false;
  private elapsed = 0;
  private totalDuration = 4.2;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Additive 3D explosion shards
    this.shardGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.shardMesh = new THREE.InstancedMesh(this.shardGeo, this.shardMat, SHARD_COUNT);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.visible = false;

    // 2. Metallic bouncing winner orbs
    this.orbGeo = new THREE.IcosahedronGeometry(0.12, 1);
    this.orbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.72,
      emissive: 0x332200,
      emissiveIntensity: 0.45,
    });
    this.orbMesh = new THREE.InstancedMesh(this.orbGeo, this.orbMat, ORB_COUNT);
    this.orbMesh.frustumCulled = false;
    this.orbMesh.visible = false;

    // 3. Expanding 3D shockwave rings across the board
    this.ringGeo = new THREE.TorusGeometry(1, 0.055, 10, 48);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.ringMesh = new THREE.InstancedMesh(this.ringGeo, this.ringMat, RING_COUNT);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.visible = false;

    // 4. Luminous point-cloud starburst
    this.dustTex = createRadialGlowTexture();
    this.dustPositions = new Float32Array(DUST_COUNT * 3);
    this.dustColors = new Float32Array(DUST_COUNT * 3);
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustGeo.setAttribute('color', new THREE.BufferAttribute(this.dustColors, 3));
    this.dustMat = new THREE.PointsMaterial({
      size: 0.62,
      map: this.dustTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.visible = false;

    _dummy.position.set(0, -20, 0);
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    _color.setHex(0xffffff);

    for (let i = 0; i < SHARD_COUNT; i++) {
      this.shardMesh.setMatrixAt(i, _dummy.matrix);
      this.shardMesh.setColorAt(i, _color);
      this.shards.push({
        active: false,
        delay: 0,
        age: 0,
        life: 1.8,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 1,
        colorHex: 0xffd166,
      });
    }

    for (let i = 0; i < ORB_COUNT; i++) {
      this.orbMesh.setMatrixAt(i, _dummy.matrix);
      this.orbMesh.setColorAt(i, _color);
      this.orbs.push({
        active: false,
        delay: 0,
        age: 0,
        life: 2.4,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 1,
        colorHex: 0xffd166,
      });
    }

    for (let i = 0; i < RING_COUNT; i++) {
      this.ringMesh.setMatrixAt(i, _dummy.matrix);
      this.ringMesh.setColorAt(i, _color);
      this.rings.push({
        active: false,
        delay: 0,
        age: 0,
        life: 1.1,
        x: 0,
        z: 0,
        maxScale: 10,
        colorHex: 0xffd166,
      });
    }

    for (let i = 0; i < DUST_COUNT; i++) {
      this.dustPositions[i * 3] = 0;
      this.dustPositions[i * 3 + 1] = -20;
      this.dustPositions[i * 3 + 2] = 0;
      this.dustColors[i * 3] = 1;
      this.dustColors[i * 3 + 1] = 1;
      this.dustColors[i * 3 + 2] = 1;
      this.dust.push({
        active: false,
        delay: 0,
        age: 0,
        life: 1.6,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        r: 1,
        g: 0.85,
        b: 0.4,
      });
    }

    this.scene.add(this.shardMesh);
    this.scene.add(this.orbMesh);
    this.scene.add(this.ringMesh);
    this.scene.add(this.dustPoints);
  }

  private buildPalette(winnerIdx: number): number[] {
    const teamCol = COLORS[winnerIdx] ?? 0xffd166;
    const brightTeam = new THREE.Color(teamCol).lerp(_white, 0.4).getHex();
    return [teamCol, teamCol, brightTeam, 0xffd166, 0xfff3b0, 0x19d3ff, 0xff5c8a];
  }

  public trigger(winnerIdx = 0, boardScale = 1) {
    const palette = this.buildPalette(winnerIdx);
    const pick = () => palette[Math.floor(Math.random() * palette.length)];

    this.running = true;
    this.elapsed = 0;
    this.totalDuration = 4.2;

    // Initialize 3D shards across center blast + 4 board corners
    for (let i = 0; i < SHARD_COUNT; i++) {
      const s = this.shards[i];
      const wave = i < 120 ? 0 : i < 175 ? 1 : 2;
      const originIdx = wave === 0 ? 0 : 1 + ((i + wave) % 4);
      const [ox, oy, oz] = BURST_CENTERS[originIdx];
      const delay = wave === 0 ? 0 : wave === 1 ? 0.22 : 0.48;

      const az = Math.random() * Math.PI * 2;
      const elev = 0.22 + Math.random() * 1.15;
      const speed = (wave === 0 ? 6.5 : 5.2) + Math.random() * 7.8;

      s.active = true;
      s.delay = delay;
      s.age = 0;
      s.life = 1.45 + Math.random() * 0.95;
      s.x = ox * boardScale + (Math.random() - 0.5) * 0.35;
      s.y = oy;
      s.z = oz * boardScale + (Math.random() - 0.5) * 0.35;
      s.vx = Math.cos(az) * Math.cos(elev) * speed;
      s.vy = Math.sin(elev) * speed + 3.2;
      s.vz = Math.sin(az) * Math.cos(elev) * speed;
      s.rx = Math.random() * Math.PI * 2;
      s.ry = Math.random() * Math.PI * 2;
      s.rz = Math.random() * Math.PI * 2;
      s.vrx = (Math.random() - 0.5) * 18;
      s.vry = (Math.random() - 0.5) * 18;
      s.vrz = (Math.random() - 0.5) * 18;
      s.scale = 0.75 + Math.random() * 1.1;
      s.colorHex = pick();

      _color.setHex(s.colorHex);
      this.shardMesh.setColorAt(i, _color);
    }

    // Initialize bouncing metallic celebration orbs
    for (let i = 0; i < ORB_COUNT; i++) {
      const o = this.orbs[i];
      const az = (i / ORB_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const speed = 3.2 + Math.random() * 5.2;
      o.active = true;
      o.delay = i < 18 ? 0.04 : 0.3;
      o.age = 0;
      o.life = 2.4 + Math.random() * 0.8;
      o.x = (Math.random() - 0.5) * 0.4;
      o.y = 0.5;
      o.z = (Math.random() - 0.5) * 0.4;
      o.vx = Math.cos(az) * speed;
      o.vy = 7.4 + Math.random() * 4.5;
      o.vz = Math.sin(az) * speed;
      o.rx = 0;
      o.ry = 0;
      o.rz = 0;
      o.vrx = (Math.random() - 0.5) * 10;
      o.vry = (Math.random() - 0.5) * 10;
      o.vrz = 0;
      o.scale = 0.85 + Math.random() * 0.55;
      o.colorHex = i % 2 === 0 ? 0xffd166 : (COLORS[winnerIdx] ?? 0x19d3ff);

      _color.setHex(o.colorHex);
      this.orbMesh.setColorAt(i, _color);
    }

    // Initialize expanding 3D shockwave rings over the board
    for (let i = 0; i < RING_COUNT; i++) {
      const r = this.rings[i];
      r.active = true;
      r.delay = i * 0.22;
      r.age = 0;
      r.life = 1.05;
      r.x = 0;
      r.z = 0;
      r.maxScale = (7.2 + i * 2.1) * boardScale;
      r.colorHex = i === 1 ? 0xffd166 : (COLORS[winnerIdx] ?? 0x19d3ff);
      _color.setHex(r.colorHex);
      this.ringMesh.setColorAt(i, _color);
    }

    // Initialize luminous point-cloud dome
    for (let i = 0; i < DUST_COUNT; i++) {
      const d = this.dust[i];
      const wave = i < 150 ? 0 : 1;
      const az = Math.random() * Math.PI * 2;
      const elev = 0.12 + Math.random() * 1.32;
      const speed = (wave === 0 ? 4.8 : 3.6) + Math.random() * 8.4;
      d.active = true;
      d.delay = wave === 0 ? 0 : 0.28;
      d.age = 0;
      d.life = 1.45 + Math.random() * 1.1;
      d.x = (Math.random() - 0.5) * 0.4;
      d.y = 0.42;
      d.z = (Math.random() - 0.5) * 0.4;
      d.vx = Math.cos(az) * Math.cos(elev) * speed;
      d.vy = Math.sin(elev) * speed + 2.4;
      d.vz = Math.sin(az) * Math.cos(elev) * speed;
      _color.setHex(pick());
      d.r = _color.r;
      d.g = _color.g;
      d.b = _color.b;
    }

    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
    if (this.orbMesh.instanceColor) this.orbMesh.instanceColor.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    this.shardMesh.visible = true;
    this.orbMesh.visible = true;
    this.ringMesh.visible = true;
    this.dustPoints.visible = true;
    this.update(0);
  }

  public clear() {
    this.running = false;
    this.elapsed = 0;
    this.shardMesh.visible = false;
    this.orbMesh.visible = false;
    this.ringMesh.visible = false;
    this.dustPoints.visible = false;
    for (let i = 0; i < SHARD_COUNT; i++) this.shards[i].active = false;
    for (let i = 0; i < ORB_COUNT; i++) this.orbs[i].active = false;
    for (let i = 0; i < RING_COUNT; i++) this.rings[i].active = false;
    for (let i = 0; i < DUST_COUNT; i++) this.dust[i].active = false;
  }

  public update(dt: number) {
    if (!this.running) return;
    this.elapsed += dt;
    if (this.elapsed >= this.totalDuration) {
      this.clear();
      return;
    }

    const drag = Math.exp(-2.1 * dt);
    const orbDrag = Math.exp(-1.1 * dt);
    const dustDrag = Math.exp(-2.5 * dt);

    // 1. Update explosion shards
    for (let i = 0; i < SHARD_COUNT; i++) {
      const s = this.shards[i];
      if (!s.active || this.elapsed < s.delay) {
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.shardMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.shardMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      s.vy -= GRAVITY * dt;
      s.vx *= drag;
      s.vz *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      if (s.y < 0.08 && s.vy < 0) {
        s.y = 0.08;
        s.vy *= -0.45;
        s.vx *= 0.72;
        s.vz *= 0.72;
      }

      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;

      const t = s.age / s.life;
      const popScale = t < 0.12 ? 1.45 - t * 2 : Math.max(0, 1 - (t - 0.12) / 0.88);
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rx, s.ry, s.rz);
      _dummy.scale.setScalar(s.scale * popScale);
      _dummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, _dummy.matrix);

      // Flash bright white-gold at birth, then settle to team color
      _color.setHex(s.colorHex);
      if (t < 0.22) {
        _color.lerp(_gold, 1 - t / 0.22);
      }
      this.shardMesh.setColorAt(i, _color);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;

    // 2. Update bouncing celebration orbs
    for (let i = 0; i < ORB_COUNT; i++) {
      const o = this.orbs[i];
      if (!o.active || this.elapsed < o.delay) {
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.orbMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      o.age += dt;
      if (o.age >= o.life) {
        o.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.orbMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      o.vy -= GRAVITY * 0.92 * dt;
      o.vx *= orbDrag;
      o.vz *= orbDrag;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.z += o.vz * dt;

      if (o.y < 0.14 && o.vy < 0) {
        o.y = 0.14;
        o.vy = Math.abs(o.vy) * 0.56;
        o.vx *= 0.8;
        o.vz *= 0.8;
      }

      o.rx += o.vrx * dt;
      o.ry += o.vry * dt;

      const t = o.age / o.life;
      const sc = o.scale * (t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1);
      _dummy.position.set(o.x, o.y, o.z);
      _dummy.rotation.set(o.rx, o.ry, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      this.orbMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.orbMesh.instanceMatrix.needsUpdate = true;

    // 3. Update expanding 3D shockwave rings across board surface
    for (let i = 0; i < RING_COUNT; i++) {
      const r = this.rings[i];
      if (!r.active || this.elapsed < r.delay) {
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.ringMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.ringMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const t = r.age / r.life;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const radScale = 0.4 + easeOut * r.maxScale;
      const thicknessScale = Math.max(0.05, 1 - t);
      _dummy.position.set(r.x, 0.22 + t * 0.55, r.z);
      _dummy.rotation.set(Math.PI / 2, 0, 0);
      _dummy.scale.set(radScale, radScale, thicknessScale * 1.4);
      _dummy.updateMatrix();
      this.ringMesh.setMatrixAt(i, _dummy.matrix);

      _color.setHex(r.colorHex).multiplyScalar(Math.max(0, 1 - t));
      this.ringMesh.setColorAt(i, _color);
    }
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    // 4. Update glowing starburst point cloud
    for (let i = 0; i < DUST_COUNT; i++) {
      const d = this.dust[i];
      const idx = i * 3;
      if (!d.active || this.elapsed < d.delay) {
        this.dustPositions[idx] = 0;
        this.dustPositions[idx + 1] = -20;
        this.dustPositions[idx + 2] = 0;
        continue;
      }
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        this.dustPositions[idx] = 0;
        this.dustPositions[idx + 1] = -20;
        this.dustPositions[idx + 2] = 0;
        continue;
      }

      d.vy -= 5.8 * dt;
      d.vx *= dustDrag;
      d.vz *= dustDrag;
      d.x += d.vx * dt;
      d.y = Math.max(0.12, d.y + d.vy * dt);
      d.z += d.vz * dt;

      const t = d.age / d.life;
      const fade = t < 0.1 ? t / 0.1 : Math.max(0, 1 - (t - 0.1) / 0.9);
      this.dustPositions[idx] = d.x;
      this.dustPositions[idx + 1] = d.y;
      this.dustPositions[idx + 2] = d.z;
      this.dustColors[idx] = d.r * fade;
      this.dustColors[idx + 1] = d.g * fade;
      this.dustColors[idx + 2] = d.b * fade;
    }
    (this.dustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.dustGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose() {
    this.scene.remove(this.shardMesh);
    this.scene.remove(this.orbMesh);
    this.scene.remove(this.ringMesh);
    this.scene.remove(this.dustPoints);
    this.shardGeo.dispose();
    this.shardMat.dispose();
    this.orbGeo.dispose();
    this.orbMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.dustTex.dispose();
  }
}
