import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AudioController, SfxPack, VoiceLang } from './audio';
import { buildRoster } from './characters';
import { ConfettiSystem } from './confetti';
import { MeshFactory } from './materials';

const GRID = 9;
const CELL = 1.68;
const BEST_KEY = '3d_smash_best';

const CORNERS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, GRID - 1],
  [GRID - 1, 0],
  [GRID - 1, GRID - 1],
];

// Cell codes: '.' = open, '#' = stone pillar, 'B' = breakable brick, '?' = Mario mystery crate
const LEVEL_MAPS: readonly string[][] = [
  [
    '.B.....B.',
    'B.#...#.B',
    '..B.?.B..',
    '.#.....#.',
    '..?.S.?..',
    '.#.....#.',
    '..B.?.B..',
    'B.#...#.B',
    '.B.....B.',
  ],
  [
    '.B.#.#.B.',
    '.#B...B#.',
    '.B..?...B',
    '#..#.#..#',
    '..?.S.?..',
    '#..#.#..#',
    'B...?..B.',
    '.#B...B#.',
    '.B.#.#.B.',
  ],
  [
    '..B.#.B..',
    '.#?B.B?#.',
    'B..#.#..B',
    '.#B...B#.',
    '..?.S.?..',
    '.#B...B#.',
    'B..#.#..B',
    '.#?B.B?#.',
    '..B.#.B..',
  ],
  [
    '.B.#?#B..',
    'B#..B..#B',
    '.B#...#B.',
    '#..?.?..#',
    '.B..S..B.',
    '#..?.?..#',
    '.B#...#B.',
    'B#..B..#B',
    '..B#?#B..',
  ],
  [
    '.B?#.#?B.',
    'B#B...B#B',
    '.#..B..#.',
    '.B#.#.#B.',
    '..?.S.?..',
    '.B#.#.#B.',
    '.#..B..#.',
    'B#B...B#B',
    '.B?#.#?B.',
  ],
];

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

function gridToWorld(r: number, c: number): [number, number] {
  return [(c - (GRID - 1) / 2) * CELL, (r - (GRID - 1) / 2) * CELL];
}

export interface SmashHudSnapshot {
  started: boolean;
  over: boolean;
  won: boolean;
  level: number;
  totalLevels: number;
  cornersCleared: number;
  enemiesLeft: number;
  score: number;
  bestScore: number;
  hearts: number;
  soundOn: boolean;
  voiceLang: VoiceLang;
  sfxPack: SfxPack;
  volume: number;
}

export interface SmashCallbacks {
  onHudChange: (snapshot: SmashHudSnapshot) => void;
  onMessage: (text: string) => void;
  onFinish: (won: boolean, score: number, level: number) => void;
  onWebGLError: (message: string) => void;
}

interface CornerNode {
  r: number;
  c: number;
  destroyed: boolean;
  group: THREE.Group;
}

interface CrateNode {
  r: number;
  c: number;
  mystery: boolean;
  destroyed: boolean;
  mesh: THREE.Group;
}

interface EnemyNode {
  r: number;
  c: number;
  dr: number;
  dc: number;
  wx: number;
  wz: number;
  alive: boolean;
  moveTimer: number;
  mesh: THREE.Group;
}

function drawArenaTexture(maxAniso: number): THREE.CanvasTexture {
  const N = 1024;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const g = cv.getContext('2d')!;

  g.fillStyle = '#1b223b';
  g.fillRect(0, 0, N, N);

  const cellPx = N / GRID;
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const isCorner =
        (r === 0 || r === GRID - 1) && (c === 0 || c === GRID - 1);
      const light = (r + c) % 2 === 0;
      g.fillStyle = isCorner ? '#3a2a1e' : light ? '#283254' : '#202945';
      g.fillRect(c * cellPx + 4, r * cellPx + 4, cellPx - 8, cellPx - 8);

      if (isCorner) {
        g.strokeStyle = '#ffd166';
        g.lineWidth = 6;
        g.strokeRect(c * cellPx + 10, r * cellPx + 10, cellPx - 20, cellPx - 20);
      }
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export class CornerSmashEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: SmashCallbacks;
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
  private readonly levelGroup = new THREE.Group();
  private readonly heroGroup = new THREE.Group();
  private heroModel: THREE.Group | null = null;
  private readonly shockwaveRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  private solidSet = new Set<string>();
  private corners: CornerNode[] = [];
  private crates: CrateNode[] = [];
  private enemies: EnemyNode[] = [];

  private started = false;
  private over = false;
  private won = false;
  private level = 1;
  private heroR = 4;
  private heroC = 4;
  private heroX = 0;
  private heroZ = 0;
  private heroHopT = 0;
  private heroDirAngle = 0;
  private smashTimer = 0;
  private invulnTimer = 0;
  private score = 0;
  private bestScore = 0;
  private hearts = 3;

  private W = 1;
  private H = 1;
  private time = 0;
  private disposed = false;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTime: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private swipeX = 0;
  private swipeY = 0;
  private pointerDown = false;

  constructor(container: HTMLElement, callbacks: SmashCallbacks) {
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
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.coarse ? 1.5 : 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', '3D Corner Smash Puzzle');
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.canvas.style.touchAction = 'none';
    this.container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111830);
    this.scene.fog = new THREE.Fog(0x111830, 50, 96);

    this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 220);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envTex = pmrem.fromScene(envScene).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.42;
    envScene.dispose();
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x263258, 1.1));
    const sun = new THREE.DirectionalLight(0xfffaf0, 1.75);
    sun.position.set(8, 19, 10);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(this.coarse ? 1024 : 2048, this.coarse ? 1024 : 2048);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 48;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x9fc4ff, 0.65);
    fill.position.set(-10, 9, -9);
    this.scene.add(fill);

    this.mf = new MeshFactory(this.coarse || this.isSoftwareGl);
    this.confetti = new ConfettiSystem(this.scene);

    this.buildArenaBase();
    this.scene.add(this.levelGroup);

    const ringGeo = new THREE.RingGeometry(0.45, 0.88, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.disposables.push(ringGeo, ringMat);
    this.shockwaveRing = new THREE.Mesh(ringGeo, ringMat);
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.position.y = 0.06;
    this.shockwaveRing.visible = false;
    this.scene.add(this.shockwaveRing);

    this.scene.add(this.heroGroup);
    this.spawnHeroModel();
    this.loadLevel(1);

    this.resize();
    this.attachEvents();
    this.emitHud();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cam);
    }

    this.scheduleNextFrame();
  }

  private buildArenaBase() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundGeo = new THREE.CircleGeometry(72, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x111830,
      roughness: 0.94,
      metalness: 0,
      envMapIntensity: 0.08,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.76;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const span = GRID * CELL + 1.2;
    const trayGeo = new RoundedBoxGeometry(span, 0.72, span, 5, 0.34);
    const trayMat = this.mf.mat(0x1b2442, { roughness: 0.4, metalness: 0.14 });
    const tray = new THREE.Mesh(trayGeo, trayMat);
    tray.position.y = -0.38;
    tray.receiveShadow = true;
    tray.castShadow = true;
    this.scene.add(tray);

    const tex = drawArenaTexture(maxAniso);
    const topGeo = new THREE.PlaneGeometry(GRID * CELL, GRID * CELL);
    const topMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.54,
      metalness: 0.06,
    });
    const top = new THREE.Mesh(topGeo, topMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.002;
    top.receiveShadow = true;
    this.scene.add(top);

    this.disposables.push(groundGeo, groundMat, trayGeo, tex, topGeo, topMat);
  }

  private spawnHeroModel() {
    if (this.heroModel) {
      this.heroGroup.remove(this.heroModel);
    }
    const roster = buildRoster(this.mf);
    const heroEntry = roster[0];
    const m = heroEntry.f(0x19d3ff);
    m.scale.setScalar((heroEntry.s ?? 1) * 1.18);
    this.heroModel = m;
    this.heroGroup.add(m);
  }

  private clearLevelObjects() {
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.solidSet.clear();
    this.corners = [];
    this.crates = [];
    this.enemies = [];
  }

  private loadLevel(lvl: number) {
    this.clearLevelObjects();
    this.level = lvl;
    const map = LEVEL_MAPS[(lvl - 1) % LEVEL_MAPS.length];

    this.heroR = 4;
    this.heroC = 4;
    const [hx, hz] = gridToWorld(this.heroR, this.heroC);
    this.heroX = hx;
    this.heroZ = hz;
    this.heroGroup.position.set(hx, 0, hz);

    const pillarMat = this.mf.mat(0x3a4870, { roughness: 0.6, metalness: 0.2 });
    const brickMat = this.mf.mat(0xc95f36, { roughness: 0.55, metalness: 0.1 });
    const mysteryMat = this.mf.mat(0xf5b932, { roughness: 0.28, metalness: 0.35 });
    const totemMat = this.mf.mat(0xff3b5c, { roughness: 0.25, metalness: 0.35 });
    const goldMat = this.mf.mat(0xffd166, { roughness: 0.22, metalness: 0.78 });
    const enemyMat = this.mf.mat(0x9b51e0, { roughness: 0.35, metalness: 0.2 });
    const eyeMat = this.mf.mat(0xffffff, { roughness: 0.2 });

    const pillarGeo = new THREE.BoxGeometry(CELL * 0.84, 1.35, CELL * 0.84);
    const crateGeo = new THREE.BoxGeometry(CELL * 0.78, 1.12, CELL * 0.78);
    const totemBaseGeo = new THREE.CylinderGeometry(0.45, 0.56, 0.38, 16);
    const totemGemGeo = new THREE.OctahedronGeometry(0.46, 0);
    const enemyBodyGeo = new THREE.SphereGeometry(0.48, 16, 14);
    const eyeGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.disposables.push(
      pillarGeo,
      crateGeo,
      totemBaseGeo,
      totemGemGeo,
      enemyBodyGeo,
      eyeGeo,
    );

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const ch = map[r]?.[c] ?? '.';
        const [wx, wz] = gridToWorld(r, c);

        if (ch === '#') {
          this.solidSet.add(`${r},${c}`);
          const mesh = new THREE.Mesh(pillarGeo, pillarMat);
          mesh.position.set(wx, 0.68, wz);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.levelGroup.add(mesh);
        } else if (ch === 'B' || ch === '?') {
          const g = new THREE.Group();
          const box = new THREE.Mesh(crateGeo, ch === '?' ? mysteryMat : brickMat);
          box.position.y = 0.56;
          box.castShadow = true;
          box.receiveShadow = true;
          g.add(box);
          if (ch === '?') {
            const band = new THREE.Mesh(totemBaseGeo, goldMat);
            band.scale.set(0.55, 0.4, 0.55);
            band.position.y = 1.18;
            g.add(band);
          }
          g.position.set(wx, 0, wz);
          this.levelGroup.add(g);
          this.crates.push({ r, c, mystery: ch === '?', destroyed: false, mesh: g });
        }
      }
    }

    // Spawn 4 corner targets to destroy!
    for (const [cr, cc] of CORNERS) {
      const [wx, wz] = gridToWorld(cr, cc);
      const cg = new THREE.Group();
      const ped = new THREE.Mesh(totemBaseGeo, goldMat);
      ped.position.y = 0.19;
      ped.castShadow = true;
      cg.add(ped);

      const gem = new THREE.Mesh(totemGemGeo, totemMat);
      gem.position.y = 1.05;
      gem.castShadow = true;
      cg.add(gem);

      cg.position.set(wx, 0, wz);
      this.levelGroup.add(cg);
      this.corners.push({ r: cr, c: cc, destroyed: false, group: cg });
    }

    // Spawn patrolling chomper enemies on outer/mid lanes
    const patrolDefs: Array<{ r: number; c: number; dr: number; dc: number }> = [
      { r: 0, c: 4, dr: 0, dc: 1 },
      { r: 8, c: 4, dr: 0, dc: -1 },
      { r: 4, c: 0, dr: 1, dc: 0 },
      { r: 4, c: 8, dr: -1, dc: 0 },
    ];
    const enemyCount = Math.min(4, 1 + lvl);
    for (let i = 0; i < enemyCount; i++) {
      const def = patrolDefs[i];
      const [wx, wz] = gridToWorld(def.r, def.c);
      const eg = new THREE.Group();
      const body = new THREE.Mesh(enemyBodyGeo, enemyMat);
      body.position.y = 0.48;
      body.castShadow = true;
      eg.add(body);
      [-0.18, 0.18].forEach((ex) => {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(ex, 0.62, 0.38);
        eg.add(eye);
      });
      eg.position.set(wx, 0, wz);
      this.levelGroup.add(eg);
      this.enemies.push({
        r: def.r,
        c: def.c,
        dr: def.dr,
        dc: def.dc,
        wx,
        wz,
        alive: true,
        moveTimer: 0,
        mesh: eg,
      });
    }
  }

  private isCellBlocked(r: number, c: number): boolean {
    if (r < 0 || r >= GRID || c < 0 || c >= GRID) return true;
    if (this.solidSet.has(`${r},${c}`)) return true;
    return this.crates.some((cr) => !cr.destroyed && cr.r === r && cr.c === c);
  }

  public moveDir(dr: number, dc: number) {
    if (!this.started || this.over) return;
    this.audio.unlock();
    this.heroDirAngle = Math.atan2(dc, dr);

    const nr = this.heroR + dr;
    const nc = this.heroC + dc;
    if (this.isCellBlocked(nr, nc)) {
      this.audio.playNoMove();
      return;
    }

    this.heroR = nr;
    this.heroC = nc;
    this.heroHopT = 0.2;
    this.audio.playHop(2);
    this.checkEnemyCollision();
  }

  public smash() {
    if (!this.started || this.over) return;
    this.audio.unlock();
    this.smashTimer = 0.36;
    this.shockwaveRing.position.set(this.heroX, 0.06, this.heroZ);
    this.shockwaveRing.scale.setScalar(0.5);
    this.shockwaveRing.visible = true;
    this.audio.playDiceLand(6);

    let hits = 0;

    // 1. Smash adjacent breakable / '?' crates
    for (const cr of this.crates) {
      if (cr.destroyed) continue;
      if (Math.abs(cr.r - this.heroR) <= 1 && Math.abs(cr.c - this.heroC) <= 1) {
        cr.destroyed = true;
        cr.mesh.visible = false;
        hits++;
        if (cr.mystery) {
          this.score += 120;
          if (this.hearts < 3) {
            this.hearts++;
            this.callbacks.onMessage('? Box se +1 Heart aur +120 pts mile!');
          } else {
            this.callbacks.onMessage('? Mystery Bonus +120 pts!');
          }
          this.audio.playSafeStar();
        } else {
          this.score += 40;
        }
      }
    }

    // 2. Stomp nearby patrolling enemies
    for (const en of this.enemies) {
      if (!en.alive) continue;
      if (Math.abs(en.r - this.heroR) <= 1 && Math.abs(en.c - this.heroC) <= 1) {
        en.alive = false;
        en.mesh.visible = false;
        this.score += 150;
        hits++;
        this.audio.playCapture();
      }
    }

    // 3. Smash Corner Targets!
    let cornerHit = false;
    for (const co of this.corners) {
      if (co.destroyed) continue;
      if (Math.abs(co.r - this.heroR) <= 1 && Math.abs(co.c - this.heroC) <= 1) {
        co.destroyed = true;
        co.group.visible = false;
        this.score += 300;
        hits++;
        cornerHit = true;
        this.audio.playReachHome();
      }
    }

    if (cornerHit) {
      const cleared = this.corners.filter((c) => c.destroyed).length;
      if (cleared >= 4) {
        if (this.level >= LEVEL_MAPS.length) {
          this.over = true;
          this.won = true;
          this.saveBestIfNeeded();
          this.confetti.trigger(0);
          this.audio.playWinFanfare();
          this.callbacks.onMessage('Shabash! Saare 5 Puzzle Levels jeet liye!');
          this.audio.say('शानदार! सभी लेवल जीत लिए', 'Victory! All puzzle levels cleared!');
          this.emitHud();
          this.callbacks.onFinish(true, this.score, this.level);
          return;
        } else {
          this.confetti.trigger(2);
          this.audio.playExtraTurn();
          const nextLvl = this.level + 1;
          this.callbacks.onMessage(`Level ${this.level} Clear! Ab Level ${nextLvl}!`);
          this.loadLevel(nextLvl);
        }
      } else {
        this.callbacks.onMessage(`Corner Totem Smash! ${cleared}/4 toote!`);
      }
    } else if (hits > 0) {
      this.callbacks.onMessage(`Smash Hit! Score: ${this.score}`);
    }

    this.saveBestIfNeeded();
    this.emitHud();
  }

  private saveBestIfNeeded() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(BEST_KEY, String(this.bestScore));
      } catch {
        // Ignore
      }
    }
  }

  private checkEnemyCollision() {
    if (this.invulnTimer > 0 || this.over || !this.started) return;
    const hit = this.enemies.find(
      (en) => en.alive && en.r === this.heroR && en.c === this.heroC,
    );
    if (!hit) return;

    this.hearts--;
    this.invulnTimer = 1.4;
    this.audio.playCapture();

    if (this.hearts <= 0) {
      this.over = true;
      this.won = false;
      this.saveBestIfNeeded();
      this.callbacks.onMessage(`Game Over! Final Score: ${this.score}`);
      this.emitHud();
      this.callbacks.onFinish(false, this.score, this.level);
    } else {
      this.callbacks.onMessage(`Dushman ne pakda! ${this.hearts} dil bache`);
      this.emitHud();
    }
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
    this.won = false;
    this.score = 0;
    this.hearts = 3;
    this.invulnTimer = 0;
    this.smashTimer = 0;
    this.shockwaveRing.visible = false;
    this.loadLevel(1);
    this.callbacks.onMessage('Chaar konon ke Totems par ja kar Smash karo!');
    this.audio.say('चारों कोनों को तोड़ो', 'Smash all four corner targets');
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
      won: this.won,
      level: this.level,
      totalLevels: LEVEL_MAPS.length,
      cornersCleared: this.corners.filter((c) => c.destroyed).length,
      enemiesLeft: this.enemies.filter((e) => e.alive).length,
      score: this.score,
      bestScore: this.bestScore,
      hearts: this.hearts,
      soundOn: this.audio.soundOn,
      voiceLang: this.audio.voiceLang,
      sfxPack: this.audio.sfxPack,
      volume: this.audio.volume,
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.started || this.over) return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      this.moveDir(-1, 0);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      this.moveDir(1, 0);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      this.moveDir(0, -1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      this.moveDir(0, 1);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      this.smash();
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDown = true;
    this.swipeX = e.clientX;
    this.swipeY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.pointerDown || !this.started || this.over) return;
    this.pointerDown = false;
    const dx = e.clientX - this.swipeX;
    const dy = e.clientY - this.swipeY;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) {
      this.smash();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      this.moveDir(0, dx < 0 ? -1 : 1);
    } else {
      this.moveDir(dy < 0 ? -1 : 1, 0);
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

    // Spin floating corner gems
    for (const co of this.corners) {
      if (co.destroyed) continue;
      const gem = co.group.children[1];
      if (gem) {
        gem.rotation.y += dt * 2.4;
        gem.position.y = 1.05 + Math.sin(this.time * 4 + co.r) * 0.14;
      }
    }

    if (this.started && !this.over) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      // Update hero hop & smash shockwave
      const [tx, tz] = gridToWorld(this.heroR, this.heroC);
      const k = 1 - Math.exp(-dt * 18);
      this.heroX += (tx - this.heroX) * k;
      this.heroZ += (tz - this.heroZ) * k;

      let jumpH = 0;
      if (this.heroHopT > 0) {
        this.heroHopT = Math.max(0, this.heroHopT - dt);
        const p = 1 - this.heroHopT / 0.2;
        jumpH = Math.sin(p * Math.PI) * 0.48;
      }
      if (this.smashTimer > 0) {
        this.smashTimer = Math.max(0, this.smashTimer - dt);
        const sp = 1 - this.smashTimer / 0.36;
        jumpH = Math.max(jumpH, Math.sin(sp * Math.PI) * 1.15);
        this.shockwaveRing.scale.setScalar(0.6 + sp * 3.4);
        this.shockwaveRing.material.opacity = (1 - sp) * 0.9;
        if (this.smashTimer === 0) this.shockwaveRing.visible = false;
      }

      this.heroGroup.position.set(this.heroX, jumpH, this.heroZ);
      this.heroGroup.rotation.y = this.heroDirAngle;
      this.heroGroup.visible =
        this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 16) % 2 === 0;

      // Enemy patrol ticks
      const stepPeriod = Math.max(0.45, 0.92 - this.level * 0.08);
      for (const en of this.enemies) {
        if (!en.alive) continue;
        en.moveTimer += dt;
        if (en.moveTimer >= stepPeriod) {
          en.moveTimer = 0;
          let nr = en.r + en.dr;
          let nc = en.c + en.dc;
          if (this.isCellBlocked(nr, nc)) {
            en.dr = -en.dr;
            en.dc = -en.dc;
            nr = en.r + en.dr;
            nc = en.c + en.dc;
          }
          if (!this.isCellBlocked(nr, nc)) {
            en.r = nr;
            en.c = nc;
          }
          this.checkEnemyCollision();
        }
        const [ex, ez] = gridToWorld(en.r, en.c);
        en.wx += (ex - en.wx) * (1 - Math.exp(-dt * 12));
        en.wz += (ez - en.wz) * (1 - Math.exp(-dt * 12));
        en.mesh.position.set(en.wx, Math.abs(Math.sin(this.time * 8 + en.r)) * 0.14, en.wz);
      }
    }

    // Responsive camera framing
    const az = this.started ? 0 : Math.sin(this.time * 0.25) * 0.32;
    const elev = 0.92;
    const tanH = Math.tan((this.cam.fov * Math.PI) / 360);
    const aspect = this.W / this.H;
    const needV = (10.6 * Math.sin(elev) + 2.2) / tanH;
    const needH = 10.6 / (tanH * aspect);
    const dist = Math.max(needV, needH) * 1.06;
    const ce = Math.cos(elev);
    this.cam.position.set(
      dist * ce * Math.sin(az),
      dist * Math.sin(elev),
      dist * ce * Math.cos(az),
    );
    this.cam.lookAt(0, 0.2, 0);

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
