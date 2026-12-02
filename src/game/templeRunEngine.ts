import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AudioController, SfxPack, VoiceLang } from './audio';
import { buildRoster } from './characters';
import { ConfettiSystem } from './confetti';
import { MeshFactory } from './materials';

const LANE_W = 2.2;
const SEG_LEN = 12;
const SEG_COUNT = 9;
const BEST_KEY = '3d_temple_best';

function clamp(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface TempleHudSnapshot {
  started: boolean;
  over: boolean;
  score: number;
  coins: number;
  distance: number;
  bestScore: number;
  hearts: number;
  speed: number;
  soundOn: boolean;
  voiceLang: VoiceLang;
  sfxPack: SfxPack;
  volume: number;
}

export interface TempleCallbacks {
  onHudChange: (snapshot: TempleHudSnapshot) => void;
  onMessage: (text: string) => void;
  onGameOver: (score: number, coins: number, isNewBest: boolean) => void;
  onWebGLError: (message: string) => void;
}

type ObstacleKind = 'low' | 'arch' | 'pillar';

interface ObstacleEntity {
  active: boolean;
  kind: ObstacleKind;
  lane: -1 | 0 | 1;
  z: number;
  hit: boolean;
  mesh: THREE.Group;
}

interface CoinEntity {
  active: boolean;
  lane: -1 | 0 | 1;
  y: number;
  z: number;
  isGem: boolean;
  mesh: THREE.Mesh;
}

function drawStoneTrackTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;

  g.fillStyle = '#2d3348';
  g.fillRect(0, 0, W, H);

  // Outer carved borders
  g.fillStyle = '#1e2438';
  g.fillRect(0, 0, 26, H);
  g.fillRect(W - 26, 0, 26, H);

  // 3 lanes stone slabs
  const lanePx = (W - 52) / 3;
  const rowCount = 4;
  const rowPx = H / rowCount;
  for (let r = 0; r < rowCount; r++) {
    for (let c = 0; c < 3; c++) {
      const shade = (r + c) % 2 === 0 ? '#39415c' : '#323a53';
      g.fillStyle = shade;
      g.fillRect(26 + c * lanePx + 4, r * rowPx + 4, lanePx - 8, rowPx - 8);

      // Subtle ancient gold inlay line
      g.strokeStyle = 'rgba(255, 209, 102, 0.16)';
      g.lineWidth = 3;
      g.strokeRect(26 + c * lanePx + 10, r * rowPx + 10, lanePx - 20, rowPx - 20);
    }
  }

  // Lane divider lines
  g.fillStyle = 'rgba(255, 209, 102, 0.32)';
  g.fillRect(26 + lanePx - 2, 0, 4, H);
  g.fillRect(26 + lanePx * 2 - 2, 0, 4, H);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class TempleRunEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: TempleCallbacks;
  private readonly audio = new AudioController();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: THREE.Scene;
  private readonly cam: THREE.PerspectiveCamera;
  private readonly envTex: THREE.Texture;
  private readonly isSoftwareGl: boolean;
  private readonly coarse: boolean;
  private readonly mf: MeshFactory;
  private readonly confetti: ConfettiSystem;

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly segments: THREE.Group[] = [];
  private readonly obstacles: ObstacleEntity[] = [];
  private readonly coins: CoinEntity[] = [];
  private readonly runnerGroup = new THREE.Group();
  private readonly runnerShadow: THREE.Mesh;
  private runnerModel: THREE.Group | null = null;

  private started = false;
  private over = false;
  private lane: -1 | 0 | 1 = 0;
  private curX = 0;
  private jumpY = 0;
  private jumpVy = 0;
  private jumping = false;
  private slideTimer = 0;
  private invulnTimer = 0;

  private speed = 13;
  private distance = 0;
  private coinCount = 0;
  private bonusPoints = 0;
  private hearts = 3;
  private bestScore = 0;
  private nextSpawnZ = -18;
  private lastMilestone = 0;
  private score = 0;
  private hudSyncTimer = 0;

  private W = 1;
  private H = 1;
  private time = 0;
  private disposed = false;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTime: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private swipeStartX = 0;
  private swipeStartY = 0;
  private pointerActive = false;

  constructor(container: HTMLElement, callbacks: TempleCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.coarse = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);

    try {
      const saved = Number(localStorage.getItem(BEST_KEY) || '0');
      if (Number.isFinite(saved) && saved > 0) this.bestScore = saved;
    } catch {
      this.bestScore = 0;
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.coarse ? 1.5 : 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', '3D Temple Run');
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.canvas.style.touchAction = 'none';
    this.container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1326);
    this.scene.fog = new THREE.Fog(0x0c1326, 26, 78);

    this.cam = new THREE.PerspectiveCamera(46, 1, 0.1, 140);
    this.cam.position.set(0, 4.6, 8.2);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envTex = pmrem.fromScene(envScene).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.42;
    envScene.dispose();
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xaad0ff, 0x202845, 1.15));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.75);
    sun.position.set(8, 16, 10);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(this.coarse ? 512 : 1024, this.coarse ? 512 : 1024);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 55;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0xffb347, 0.85);
    rim.position.set(-7, 6, -12);
    this.scene.add(rim);

    this.mf = new MeshFactory(this.coarse || this.isSoftwareGl);
    this.confetti = new ConfettiSystem(this.scene);

    this.buildCorridorSegments();
    this.buildPools();

    // Build runner shadow blob
    const shGeo = new THREE.CircleGeometry(0.62, 20);
    const shMat = new THREE.MeshBasicMaterial({
      color: 0x050814,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.disposables.push(shGeo, shMat);
    this.runnerShadow = new THREE.Mesh(shGeo, shMat);
    this.runnerShadow.rotation.x = -Math.PI / 2;
    this.runnerShadow.position.set(0, 0.03, 0);
    this.scene.add(this.runnerShadow);

    this.scene.add(this.runnerGroup);
    this.spawnRunnerModel();

    this.resize();
    this.attachEvents();
    this.emitHud();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cam);
    }

    this.scheduleNextFrame();
  }

  private spawnRunnerModel() {
    if (this.runnerModel) {
      this.runnerGroup.remove(this.runnerModel);
    }
    const roster = buildRoster(this.mf);
    const pick = roster[Math.floor(Math.random() * roster.length)];
    const model = pick.f(0xffd166);
    const baseScale = (pick.s ?? 1) * 1.18;
    model.scale.setScalar(baseScale);
    model.rotation.y = Math.PI; // face forward (-Z)
    this.runnerModel = model;
    this.runnerGroup.add(model);
  }

  private buildCorridorSegments() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const stoneTex = drawStoneTrackTexture(maxAniso);
    const floorGeo = new THREE.BoxGeometry(LANE_W * 3 + 1.4, 0.6, SEG_LEN);
    const floorMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const wallGeo = new THREE.BoxGeometry(0.75, 1.35, SEG_LEN);
    const wallMat = this.mf.mat(0x212942, { roughness: 0.78, metalness: 0.1 });
    const pillarGeo = new THREE.BoxGeometry(0.85, 4.4, 0.85);
    const pillarMat = this.mf.mat(0x2a3354, { roughness: 0.75, metalness: 0.12 });
    const torchGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const torchMat = new THREE.MeshBasicMaterial({ color: 0xffaa33 });
    const treeTrunkGeo = new THREE.CylinderGeometry(0.26, 0.36, 5.2, 8);
    const treeTrunkMat = this.mf.mat(0x3a2a24, { roughness: 0.9 });
    const leafGeo = new THREE.ConeGeometry(1.75, 3.2, 7);
    const leafMat = this.mf.mat(0x164a3b, { roughness: 0.85 });

    this.disposables.push(
      stoneTex,
      floorGeo,
      floorMat,
      wallGeo,
      treeTrunkGeo,
      leafGeo,
      pillarGeo,
      torchGeo,
      torchMat,
    );

    const trackHalfW = (LANE_W * 3 + 1.4) * 0.5;

    for (let i = 0; i < SEG_COUNT; i++) {
      const seg = new THREE.Group();
      seg.position.z = -i * SEG_LEN;

      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.y = -0.3;
      floor.receiveShadow = true;
      seg.add(floor);

      [-trackHalfW - 0.35, trackHalfW + 0.35].forEach((wx) => {
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(wx, 0.5, 0);
        wall.receiveShadow = true;
        wall.castShadow = true;
        seg.add(wall);

        const pil = new THREE.Mesh(pillarGeo, pillarMat);
        pil.position.set(wx, 2.2, 0);
        pil.castShadow = true;
        seg.add(pil);

        const torch = new THREE.Mesh(torchGeo, torchMat);
        torch.position.set(wx + (wx < 0 ? 0.52 : -0.52), 2.55, 0);
        seg.add(torch);

        // Jungle tree flanking outer temple ruin
        const treeX = wx + (wx < 0 ? -3.4 : 3.4);
        const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
        trunk.position.set(treeX, 2.1, (i % 2 === 0 ? 1 : -1) * 2.5);
        seg.add(trunk);
        const crown = new THREE.Mesh(leafGeo, leafMat);
        crown.position.set(treeX, 5.2, trunk.position.z);
        seg.add(crown);
      });

      this.scene.add(seg);
      this.segments.push(seg);
    }
  }

  private buildPools() {
    const lowMat = this.mf.mat(0xd9483b, { roughness: 0.42, metalness: 0.25 });
    const stoneObsMat = this.mf.mat(0x4b587d, { roughness: 0.65, metalness: 0.16 });
    const goldMat = this.mf.mat(0xffd166, { roughness: 0.22, metalness: 0.85 });
    const gemMat = this.mf.mat(0xff2e63, { roughness: 0.18, metalness: 0.45 });

    const lowBarGeo = new THREE.BoxGeometry(LANE_W * 0.88, 0.92, 0.68);
    const spikeGeo = new THREE.ConeGeometry(0.18, 0.42, 6);
    const archLegGeo = new THREE.BoxGeometry(0.32, 3.1, 0.56);
    const archTopGeo = new THREE.BoxGeometry(LANE_W * 0.96, 1.38, 0.72);
    const totemGeo = new THREE.BoxGeometry(LANE_W * 0.76, 3.4, 0.92);
    const coinGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.12, 18);
    const gemGeo = new THREE.OctahedronGeometry(0.42, 0);

    this.disposables.push(lowBarGeo, spikeGeo, archLegGeo, archTopGeo, totemGeo, coinGeo, gemGeo);

    const kinds: ObstacleKind[] = ['low', 'arch', 'pillar', 'low', 'arch', 'pillar', 'low', 'arch', 'pillar', 'low'];
    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      const g = new THREE.Group();
      if (kind === 'low') {
        const bar = new THREE.Mesh(lowBarGeo, lowMat);
        bar.position.y = 0.46;
        bar.castShadow = true;
        g.add(bar);
        for (let s = -2; s <= 2; s++) {
          const sp = new THREE.Mesh(spikeGeo, goldMat);
          sp.position.set(s * 0.34, 1.08, 0);
          g.add(sp);
        }
      } else if (kind === 'arch') {
        [-LANE_W * 0.42, LANE_W * 0.42].forEach((lx) => {
          const leg = new THREE.Mesh(archLegGeo, stoneObsMat);
          leg.position.set(lx, 1.55, 0);
          leg.castShadow = true;
          g.add(leg);
        });
        const top = new THREE.Mesh(archTopGeo, lowMat);
        top.position.y = 2.08;
        top.castShadow = true;
        g.add(top);
      } else {
        const tot = new THREE.Mesh(totemGeo, stoneObsMat);
        tot.position.y = 1.7;
        tot.castShadow = true;
        g.add(tot);
        const band = new THREE.Mesh(lowBarGeo, goldMat);
        band.scale.set(0.9, 0.25, 1.4);
        band.position.y = 2.2;
        g.add(band);
      }
      g.visible = false;
      this.scene.add(g);
      this.obstacles.push({ active: false, kind, lane: 0, z: -100, hit: false, mesh: g });
    }

    for (let i = 0; i < 36; i++) {
      const isGem = i % 9 === 0;
      const mesh = new THREE.Mesh(isGem ? gemGeo : coinGeo, isGem ? gemMat : goldMat);
      if (!isGem) mesh.rotation.x = Math.PI / 2;
      mesh.castShadow = true;
      mesh.visible = false;
      this.scene.add(mesh);
      this.coins.push({ active: false, lane: 0, y: 0.75, z: -100, isGem, mesh });
    }
  }

  private spawnWave(zPos: number) {
    const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
    const safeLane = lanes[Math.floor(Math.random() * lanes.length)];
    const obsCount = Math.random() < 0.45 ? 2 : 1;

    let spawned = 0;
    for (const ln of lanes) {
      if (ln === safeLane && obsCount === 2) continue;
      if (spawned >= obsCount) break;
      const candidate = this.obstacles.find((o) => !o.active);
      if (candidate) {
        candidate.active = true;
        candidate.hit = false;
        candidate.lane = ln;
        candidate.z = zPos;
        candidate.mesh.position.set(ln * LANE_W, 0, zPos);
        candidate.mesh.visible = true;
        spawned++;
      }
    }

    // Spawn trail of 3 coins on the safe lane (or floating arc over low barrier)
    for (let k = 0; k < 3; k++) {
      const c = this.coins.find((co) => !co.active);
      if (!c) break;
      c.active = true;
      c.lane = safeLane;
      c.y = 0.72;
      c.z = zPos - k * 2.1 + 1.5;
      c.mesh.position.set(safeLane * LANE_W, c.y, c.z);
      c.mesh.visible = true;
    }
  }

  public moveLeft() {
    if (!this.started || this.over) return;
    this.audio.unlock();
    if (this.lane > -1) {
      this.lane = (this.lane - 1) as -1 | 0 | 1;
      this.audio.playUiTap();
    }
  }

  public moveRight() {
    if (!this.started || this.over) return;
    this.audio.unlock();
    if (this.lane < 1) {
      this.lane = (this.lane + 1) as -1 | 0 | 1;
      this.audio.playUiTap();
    }
  }

  public jump() {
    if (!this.started || this.over) return;
    this.audio.unlock();
    if (!this.jumping) {
      this.jumping = true;
      this.slideTimer = 0;
      this.jumpVy = 12.2;
      this.audio.playHop(4);
    }
  }

  public slide() {
    if (!this.started || this.over) return;
    this.audio.unlock();
    this.slideTimer = 0.62;
    if (this.jumping && this.jumpY > 0.2) {
      this.jumpVy = -14; // fast slam down into slide
    }
    this.audio.playHop(0);
  }

  public startGame() {
    this.audio.unlock();
    this.started = true;
    this.newGame();
  }

  public returnToMenu() {
    this.started = false;
    this.newGame();
  }

  public newGame() {
    this.confetti.clear();
    this.over = false;
    this.lane = 0;
    this.curX = 0;
    this.jumpY = 0;
    this.jumpVy = 0;
    this.jumping = false;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.speed = 13.5;
    this.distance = 0;
    this.coinCount = 0;
    this.bonusPoints = 0;
    this.score = 0;
    this.hearts = 3;
    this.lastMilestone = 0;
    this.nextSpawnZ = -22;

    this.obstacles.forEach((o) => {
      o.active = false;
      o.hit = false;
      o.mesh.visible = false;
    });
    this.coins.forEach((c) => {
      c.active = false;
      c.mesh.visible = false;
    });
    this.spawnRunnerModel();

    for (let i = 0; i < 4; i++) {
      this.spawnWave(this.nextSpawnZ);
      this.nextSpawnZ -= 15;
    }

    this.callbacks.onMessage('Bhaago! Coins ikattha karo aur badhaon se bacho!');
    this.audio.say('दौड़ शुरू! सिक्के इकट्ठा करो', 'Run started! Collect coins and dodge traps');
    this.emitHud();
  }

  public toggleSound() {
    this.audio.unlock();
    this.audio.soundOn = !this.audio.soundOn;
    if (!this.audio.soundOn) this.audio.stopSpeech();
    this.emitHud();
  }

  public setVoiceLang(lang: VoiceLang) {
    this.audio.unlock();
    this.audio.setVoiceLang(lang);
    this.emitHud();
  }

  public setSfxPack(pack: SfxPack) {
    this.audio.unlock();
    this.audio.setSfxPack(pack);
    this.emitHud();
  }

  public setVolume(vol: number) {
    this.audio.unlock();
    this.audio.setVolume(vol);
    this.emitHud();
  }

  private emitHud() {
    this.callbacks.onHudChange({
      started: this.started,
      over: this.over,
      score: this.score,
      coins: this.coinCount,
      distance: Math.floor(this.distance),
      bestScore: this.bestScore,
      hearts: this.hearts,
      speed: Number((this.speed / 13.5).toFixed(1)),
      soundOn: this.audio.soundOn,
      voiceLang: this.audio.voiceLang,
      sfxPack: this.audio.sfxPack,
      volume: this.audio.volume,
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.started || this.over) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      this.moveLeft();
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      this.moveRight();
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
      e.preventDefault();
      this.jump();
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      this.slide();
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerActive = true;
    this.swipeStartX = e.clientX;
    this.swipeStartY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.pointerActive || !this.started || this.over) return;
    this.pointerActive = false;
    const dx = e.clientX - this.swipeStartX;
    const dy = e.clientY - this.swipeStartY;
    if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) this.moveLeft();
      else this.moveRight();
    } else {
      if (dy < 0) this.jump();
      else this.slide();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLError('Graphics ruk gayi. Page dobara kholo.');
  };

  private resize = () => {
    this.W = Math.max(1, this.container.clientWidth);
    this.H = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(this.W, this.H, false);
    this.cam.aspect = this.W / this.H;
    this.cam.updateProjectionMatrix();
  };

  private attachEvents() {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
  }

  private afterDraw(cb: () => void) {
    if (!this.isSoftwareGl) {
      this.rafId = requestAnimationFrame(cb);
      return;
    }
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_FLUSH_COMMANDS_BIT, 0);
      if (sync) {
        gl.flush();
        const t0 = performance.now();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const s = gl.clientWaitSync(sync, 0, 0);
          if (s === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 80) {
            this.timeoutId = window.setTimeout(poll, 4);
            return;
          }
          gl.deleteSync(sync);
          this.rafId = requestAnimationFrame(cb);
        };
        this.timeoutId = window.setTimeout(poll, 8);
        return;
      }
    } catch {
      // Fallback
    }
    this.rafId = requestAnimationFrame(cb);
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    this.afterDraw(this.tick);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    if (this.lastTime === null) this.lastTime = now;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.time += dt;

    const runSpeed = this.started && !this.over ? this.speed : this.started ? 0 : 7.5;
    const dz = runSpeed * dt;

    // Advance segments
    for (const seg of this.segments) {
      seg.position.z += dz;
      if (seg.position.z > SEG_LEN) {
        seg.position.z -= SEG_LEN * SEG_COUNT;
      }
    }

    if (this.started && !this.over) {
      this.distance += dz * 1.4;
      this.speed = Math.min(28, 13.5 + this.distance * 0.012);
      this.score = Math.floor(this.distance) + this.coinCount * 15 + this.bonusPoints;

      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);

      if (this.jumping) {
        this.jumpY += this.jumpVy * dt;
        this.jumpVy -= 31 * dt;
        if (this.jumpY <= 0) {
          this.jumpY = 0;
          this.jumpVy = 0;
          this.jumping = false;
        }
      }

      // Milestone celebration every 1000 pts
      const milestone = Math.floor(this.score / 1000);
      if (milestone > this.lastMilestone && milestone > 0) {
        this.lastMilestone = milestone;
        this.audio.playExtraTurn();
        this.confetti.trigger(0);
        this.callbacks.onMessage(`Shabash! ${milestone * 1000} Score paar!`);
      }

      // Advance world objects toward camera (+Z)
      this.nextSpawnZ += dz;
      if (this.nextSpawnZ > -42) {
        this.spawnWave(-72);
        this.nextSpawnZ -= clamp(18 - (this.speed - 13.5) * 0.35, 11.5, 18);
      }

      for (const co of this.coins) {
        if (!co.active) continue;
        co.z += dz;
        co.mesh.position.z = co.z;
        co.mesh.rotation.z += dt * 4.5;
        co.mesh.rotation.y += dt * 3.0;
        co.mesh.position.y = co.y + Math.sin(this.time * 6 + co.z) * 0.12;

        if (co.z > 6) {
          co.active = false;
          co.mesh.visible = false;
          continue;
        }

        if (
          Math.abs(co.z) < 0.95 &&
          Math.abs(this.curX - co.lane * LANE_W) < 0.92 &&
          this.jumpY < 1.85
        ) {
          co.active = false;
          co.mesh.visible = false;
          this.coinCount += co.isGem ? 5 : 1;
          if (co.isGem) {
            this.bonusPoints += 50;
            this.audio.playSafeStar();
          } else {
            this.audio.playHop(5);
          }
        }
      }

      for (const ob of this.obstacles) {
        if (!ob.active) continue;
        ob.z += dz;
        ob.mesh.position.z = ob.z;

        if (ob.z > 6) {
          ob.active = false;
          ob.mesh.visible = false;
          continue;
        }

        if (!ob.hit && Math.abs(ob.z) < 0.72 && Math.abs(this.curX - ob.lane * LANE_W) < 0.84) {
          const cleared =
            (ob.kind === 'low' && this.jumpY > 0.92) ||
            (ob.kind === 'arch' && this.slideTimer > 0 && this.jumpY < 0.3);

          if (!cleared && this.invulnTimer <= 0) {
            ob.hit = true;
            this.hearts--;
            this.invulnTimer = 1.15;
            this.audio.playCapture();

            if (this.hearts <= 0) {
              this.over = true;
              const isNewBest = this.score > this.bestScore;
              if (isNewBest) {
                this.bestScore = this.score;
                try {
                  localStorage.setItem(BEST_KEY, String(this.bestScore));
                } catch {
                  // Ignore
                }
                this.confetti.trigger(3);
                this.audio.playWinFanfare();
              }
              this.callbacks.onMessage(
                isNewBest ? `Naya Record! ${this.score} Score!` : `Run Samapt! Score: ${this.score}`,
              );
              this.emitHud();
              this.callbacks.onGameOver(this.score, this.coinCount, isNewBest);
            } else {
              this.callbacks.onMessage(`Takkar! ${this.hearts} dil bache hain!`);
            }
          }
        }
      }

      this.hudSyncTimer += dt;
      if (this.hudSyncTimer >= 0.1) {
        this.hudSyncTimer = 0;
        this.emitHud();
      }
    }

    // Runner kinematics & visual feedback
    const targetX = this.lane * LANE_W;
    this.curX += (targetX - this.curX) * (1 - Math.exp(-dt * 16));
    const runBob = !this.jumping && this.slideTimer <= 0 && !this.over ? Math.abs(Math.sin(this.time * 14)) * 0.16 : 0;

    this.runnerGroup.position.set(this.curX, this.jumpY + runBob, 0);
    const scaleY = this.slideTimer > 0 ? 0.52 : this.jumping ? 1.12 : 1;
    const scaleXZ = this.slideTimer > 0 ? 1.24 : this.jumping ? 0.92 : 1;
    this.runnerGroup.scale.set(scaleXZ, scaleY, scaleXZ);
    this.runnerGroup.rotation.z = (this.curX - targetX) * 0.18;
    this.runnerGroup.rotation.x = this.slideTimer > 0 ? -0.35 : 0;
    this.runnerGroup.visible =
      this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 16) % 2 === 0;

    this.runnerShadow.position.set(this.curX, 0.03, 0);
    const shScale = Math.max(0.42, 1 - this.jumpY * 0.22);
    this.runnerShadow.scale.setScalar(shScale);

    // Subtle dynamic chase camera
    const camTargetX = this.started ? this.curX * 0.55 : Math.sin(this.time * 0.4) * 1.4;
    this.cam.position.x += (camTargetX - this.cam.position.x) * (1 - Math.exp(-dt * 8));
    this.cam.position.y = this.started ? 4.4 + this.jumpY * 0.25 : 4.9;
    this.cam.position.z = this.started ? 7.6 : 9.0;
    this.cam.lookAt(this.cam.position.x * 0.45, 1.35, -10);

    this.confetti.update(dt);
    this.renderer.render(this.scene, this.cam);
    this.scheduleNextFrame();
  };

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.timeoutId !== null) clearTimeout(this.timeoutId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);

    this.audio.dispose();
    this.confetti.dispose();
    this.mf.disposeAll();
    this.disposables.forEach((d) => d.dispose());
    this.envTex.dispose();
    this.renderer.dispose();
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
