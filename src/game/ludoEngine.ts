import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AudioController, SfxPack, TauntMode, VoiceLang, nameEn, nameHi } from './audio';
import { PathHighlighter, createBoard, createDice } from './board';
import { RosterEntry, buildRoster } from './characters';
import { applyCharacterSkinToGroup } from './characterSkins';
import { CharacterSkinId } from './dailyRewards';
import { ConfettiSystem } from './confetti';
import { BoardWinExplosion } from './winExplosion';
import { createCompatibleWebGLRenderer, getDeviceGraphicsProfile } from './webglCompat';
import {
  BASE_CELLS,
  COLORS,
  DIR,
  HI_NUM,
  HOME,
  MAX_PLAYERS,
  NAMES,
  NORMAL,
  PATH,
  SAFE,
  START,
} from './constants';
import { MeshFactory } from './materials';
import { ChaalColorMode, MovementTrailFx } from './movementFx';
import { BoardSceneryGarden } from './sceneryTrees';
import { BoardThemeDef, getBoardTheme } from './themes';
import {
  ArticulatedArmPair,
  ArticulatedLegPair,
  HandGeometryPool,
  updateArticulatedArmPair,
  updateArticulatedLegPair,
} from './fightRig';
import {
  CountryCode,
  DEFAULT_PLAYER_FLAGS,
  FlagGeometryPool,
  FlagRigInstance,
  normalizePlayerFlags,
  updateFlagWave,
} from './countryFlags';
import { SnakesBoardBundle, createSnakesBoard } from './snakesBoard';
import { LADDER_BY_BASE, SNAKE_BY_HEAD, squareToWorldXZ } from './snakesConstants';
import {
  TournamentBracket,
  TournamentEntrantMode,
  advanceToNextTournamentRound,
  cloneTournamentBracket,
  createTournamentBracket,
  recordTournamentRoundResult,
} from './tournament';
import {
  GameReplayRecord,
  ReplayMoveEvent,
  ReplayOutcome,
  saveLastReplay,
} from './replay';

const V3 = THREE.Vector3;
const CANCEL = { cancel: true } as const;

function clamp(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}

function lerpAngle(a: number, b: number, t: number): number {
  const d = (((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}

const ez = {
  lin: (t: number) => t,
  inOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out: (t: number) => 1 - (1 - t) * (1 - t),
};

function shuffled(n: number): number[] {
  const a: number[] = [];
  for (let i = 0; i < n; i++) a.push(i);
  for (let j = n - 1; j > 0; j--) {
    const k = Math.floor(Math.random() * (j + 1));
    const t = a[j];
    a[j] = a[k];
    a[k] = t;
  }
  return a;
}


export type PlayerMode = 'human' | 'ai' | 'off';
export type GameMode = 'ludo' | 'snakes';

export interface TeamTokenInfo {
  idx: number;
  name: string;
  p: number;
  selectable: boolean;
}

export interface HudSnapshot {
  gameMode: GameMode;
  started: boolean;
  over: boolean;
  turn: number;
  winner: number;
  auto: boolean;
  zoomOn: boolean;
  soundOn: boolean;
  voiceLang: VoiceLang;
  sfxPack: SfxPack;
  volume: number;
  homeCounts: number[];
  teams: TeamTokenInfo[][];
  waitingTap: boolean;
  waitingRoll: boolean;
  manualDice: boolean;
  speedMul: number;
  showHighlights: boolean;
  chaalColorMode: ChaalColorMode;
  advanceChaalFx: boolean;
  fightAnimOn: boolean;
  shadowsOn: boolean;
  elev: number;
  zoomMul: number;
  playerModes: PlayerMode[];
  tournament: TournamentBracket | null;
}

export type MilestoneType =
  | 'first_home'
  | 'first_capture'
  | 'home_stretch'
  | 'snakes_halfway';

export interface MilestoneEvent {
  id: string;
  player: number;
  type: MilestoneType;
  title: string;
  subtitle: string;
  tokenName?: string;
}

export interface LudoCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onMessage: (text: string, playerIndex: number | null) => void;
  onDiceChange: (text: string, rolling: boolean) => void;
  onWin: (
    winnerIndex: number,
    isHumanWinner: boolean,
    activePlayers: boolean[],
  ) => void;
  onMilestone?: (event: MilestoneEvent) => void;
  onReplaySaved?: (record: GameReplayRecord) => void;
  onWebGLError: (message: string) => void;
}

interface Token {
  player: number;
  idx: number;
  p: number;
  group: THREE.Group;
  rig: THREE.Group;
  slot: THREE.Group;
  baseMesh: THREE.Mesh;
  rim: THREE.Mesh;
  hands: ArticulatedArmPair;
  legs: ArticulatedLegPair;
  flag: FlagRigInstance;
  name: string;
  ci: number;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  hit: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  rest: THREE.Vector3;
  _base: THREE.Vector3;
  restScale: number;
  moving: boolean;
  selectable: boolean;
  phase: number;
}

interface AnimEntry {
  g: number;
  dur: number;
  t: number;
  fn: (eased: number, raw: number) => void;
  ease: (t: number) => number;
  res: () => void;
  rej: (err: unknown) => void;
}

interface PendingPick {
  opts: Token[];
  rej: (err: unknown) => void;
  res: (tk: Token) => void;
  pl: number;
  roll: number;
}

export class LudoEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: LudoCallbacks;
  private readonly audio = new AudioController();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: THREE.Scene;
  private readonly cam: THREE.PerspectiveCamera;
  private readonly envTex: THREE.Texture;
  private readonly isSoftwareGl: boolean;
  private readonly coarse: boolean;
  private readonly mf: MeshFactory;
  private readonly roster: RosterEntry[];

  private readonly boardBundle: ReturnType<typeof createBoard>;
  private readonly snakesBoardBundle: SnakesBoardBundle;
  private readonly sceneryGarden: BoardSceneryGarden;
  private readonly diceBundle: ReturnType<typeof createDice>;
  private readonly highlighter: PathHighlighter;
  private readonly trailFx: MovementTrailFx;
  private readonly confetti: ConfettiSystem;
  private readonly winExplosion: BoardWinExplosion;
  private readonly handPool = new HandGeometryPool();
  private readonly flagPool = new FlagGeometryPool();

  private readonly tokens: Token[] = [];
  private readonly tokenBaseGeos: THREE.BufferGeometry[] = [];
  private readonly tokenBaseMats: THREE.Material[] = [];
  private currentTheme: BoardThemeDef = getBoardTheme(undefined);

  private readonly state = {
    gameMode: 'ludo' as GameMode,
    turn: 0,
    auto: false,
    started: false,
    over: false,
    winner: -1,
    manualDice: true,
    hudHidden: false,
    speedMul: 1,
    showHighlights: true,
    chaalColorMode: 'rainbow' as ChaalColorMode,
    advanceChaalFx: true,
    fightAnimOn: true,
    showPlayerFlags: true,
    playerFlags: [...DEFAULT_PLAYER_FLAGS] as CountryCode[],
    equippedSkin: 'classic' as CharacterSkinId,
    shadowsOn: true,
    playerModes: Array.from({ length: MAX_PLAYERS }, (_, i) =>
      i === 0 ? 'human' : i < 4 ? 'ai' : 'off',
    ) as PlayerMode[],
  };

  private readonly view = {
    az: Math.PI / 4,
    elev: 0.74,
    zoomMul: 1,
    follow: null as Token | null,
    fightFocus: null as THREE.Vector3 | null,
    zoomOn: true,
    focusHome: null as number | null,
  };

  private readonly cur = {
    target: new V3(),
    az: Math.PI / 4,
    elev: 0.74,
    dist: 48,
  };

  private readonly cvel = { x: 0, y: 0, z: 0, az: 0, elev: 0, dist: 0 };
  private readonly tgt = new V3();

  private W = 1;
  private H = 1;
  private time = 0;
  private gen = 0;
  private anims: AnimEntry[] = [];
  private pending: PendingPick | null = null;
  private pendingRoll: (() => void) | null = null;
  private pendingRollRej: ((err: unknown) => void) | null = null;
  private sunLight: THREE.DirectionalLight;
  private disposed = false;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTime: number | null = null;
  private tournament: TournamentBracket | null = null;
  private replayId = '';
  private replayMoves: ReplayMoveEvent[] = [];
  private matchMilestones = new Set<string>();
  private milestoneSeq = 0;
  private matchCaptureCount = 0;
  private playerCaptureCounts: number[] = Array(MAX_PLAYERS).fill(0);
  private capturedByPairs = new Set<string>();

  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly ptrs = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private pinch0 = 0;

  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: LudoCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const gfxProfile = getDeviceGraphicsProfile();
    this.isSoftwareGl = gfxProfile.isSoftwareGl;
    this.coarse = gfxProfile.coarse;

    this.renderer = createCompatibleWebGLRenderer(gfxProfile);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(gfxProfile.pixelRatio);
    this.state.shadowsOn = !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = this.state.shadowsOn;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', '3D Ludo board');
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.canvas.style.touchAction = 'none';
    this.canvas.style.cursor = 'grab';
    this.container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111830);
    // Keep the board & tokens free of fog; smoothly fade the far studio horizon
    this.scene.fog = new THREE.Fog(0x111830, 54, 102);

    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 300);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envTex = pmrem.fromScene(envScene).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.34;
    envScene.dispose();
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x263258, 1.05));
    const sun = new THREE.DirectionalLight(0xfffaf0, 1.75);
    sun.position.set(9, 18, 8);
    sun.castShadow = this.state.shadowsOn;
    sun.shadow.mapSize.set(gfxProfile.shadowMapSize, gfxProfile.shadowMapSize);
    sun.shadow.radius = 4.5;
    const sc = sun.shadow.camera;
    sc.left = -12;
    sc.right = 12;
    sc.top = 12;
    sc.bottom = -12;
    sc.near = 4;
    sc.far = 48;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.sunLight = sun;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xa8c8ff, 0.65);
    fill.position.set(-10, 9, -8);
    this.scene.add(fill);

    this.mf = new MeshFactory(this.coarse || this.isSoftwareGl);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.boardBundle = createBoard(this.scene, this.mf, maxAniso);
    this.snakesBoardBundle = createSnakesBoard(this.scene, this.mf, maxAniso);
    this.sceneryGarden = new BoardSceneryGarden(this.scene, this.currentTheme);
    this.setBoardTheme(this.currentTheme);
    this.diceBundle = createDice(this.scene, maxAniso);
    this.highlighter = new PathHighlighter(this.scene);
    this.trailFx = new MovementTrailFx(this.scene);
    this.confetti = new ConfettiSystem(this.scene);
    this.winExplosion = new BoardWinExplosion(this.scene);

    this.roster = buildRoster(this.mf);
    this.createTokens();

    // Pre-build each character once in the 4 classic colours so shared geometry compiles fast at boot
    this.roster.forEach((R) => {
      COLORS.slice(0, 4).forEach((c) => {
        R.f(c);
      });
    });
    this.assignCharacters();

    this.resize();
    this.attachEvents();
    this.layout(true);
    this.emitHud();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cam);
    }

    this.scheduleNextFrame();
  }

  private createTokens() {
    // Large rounded glossy pedestal profile using LatheGeometry
    const lathePts: THREE.Vector2[] = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.46, 0.03),
      new THREE.Vector2(0.45, 0.075),
      new THREE.Vector2(0.39, 0.125),
      new THREE.Vector2(0.33, 0.165),
      new THREE.Vector2(0.355, 0.205),
      new THREE.Vector2(0.31, 0.22),
      new THREE.Vector2(0, 0.22),
    ];
    const baseGeo = new THREE.LatheGeometry(lathePts, 32);
    const rimGeo = new THREE.TorusGeometry(0.34, 0.032, 12, 32);
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbfcff,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.7,
      envMapIntensity: 0.35,
    });
    const ringGeo = new THREE.RingGeometry(0.48, 0.62, 40);
    const hitGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.35, 14);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    // Soft radial contact shadow under each rounded token
    const shadowCv = document.createElement('canvas');
    shadowCv.width = 96;
    shadowCv.height = 96;
    const sg = shadowCv.getContext('2d')!;
    const sGrad = sg.createRadialGradient(48, 48, 10, 48, 48, 46);
    sGrad.addColorStop(0, 'rgba(10, 14, 30, 0.45)');
    sGrad.addColorStop(0.6, 'rgba(10, 14, 30, 0.18)');
    sGrad.addColorStop(1, 'rgba(10, 14, 30, 0)');
    sg.fillStyle = sGrad;
    sg.fillRect(0, 0, 96, 96);
    const shadowTex = new THREE.CanvasTexture(shadowCv);
    const shadowGeo = new THREE.PlaneGeometry(1.06, 1.06);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    this.tokenBaseGeos.push(baseGeo, rimGeo, ringGeo, hitGeo, shadowGeo);
    this.tokenBaseMats.push(rimMat, hitMat, shadowMat);
    // Ensure texture is disposed with material
    const origDispose = shadowMat.dispose.bind(shadowMat);
    shadowMat.dispose = () => {
      shadowTex.dispose();
      origDispose();
    };

    for (let pl = 0; pl < MAX_PLAYERS; pl++) {
      const baseMat = new THREE.MeshPhysicalMaterial({
        color: COLORS[pl],
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.8,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.38,
      });
      this.tokenBaseMats.push(baseMat);

      for (let ti = 0; ti < 4; ti++) {
        const group = new THREE.Group();
        group.visible = this.state.playerModes[pl] !== 'off';

        const contactDisc = new THREE.Mesh(shadowGeo, shadowMat);
        contactDisc.rotation.x = -Math.PI / 2;
        contactDisc.position.y = 0.008;
        group.add(contactDisc);

        const baseMesh = new THREE.Mesh(baseGeo, baseMat);
        baseMesh.castShadow = true;
        baseMesh.receiveShadow = true;
        group.add(baseMesh);

        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.205;
        group.add(rim);

        const rig = new THREE.Group();
        rig.position.y = 0.21;
        group.add(rig);

        const slot = new THREE.Group();
        slot.position.y = 0.17;
        rig.add(slot);

        const hands = this.handPool.createArmPair(COLORS[pl]);
        hands.root.position.y = 0.17;
        rig.add(hands.root);

        const legs = this.handPool.createLegPair(COLORS[pl]);
        rig.add(legs.root);

        const flagCode =
          this.state.playerFlags[pl] ?? DEFAULT_PLAYER_FLAGS[pl % DEFAULT_PLAYER_FLAGS.length];
        const flag = this.flagPool.createFlagRig(flagCode);
        flag.root.position.set(-0.25, 0.28, -0.18);
        flag.root.rotation.set(-0.14, 0, 0.16);
        flag.root.visible = this.state.showPlayerFlags;
        rig.add(flag.root);

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.tokenBaseMats.push(ringMat);
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        ring.visible = false;
        group.add(ring);

        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.position.y = 0.68;
        group.add(hit);

        this.scene.add(group);

        const tk: Token = {
          player: pl,
          idx: ti,
          p: -1,
          group,
          rig,
          slot,
          baseMesh,
          rim,
          hands,
          legs,
          flag,
          name: '',
          ci: -1,
          ring,
          hit,
          rest: new V3(),
          _base: new V3(),
          restScale: 1.12,
          moving: false,
          selectable: false,
          phase: Math.random() * 6.28,
        };
        hit.userData.tk = tk;
        this.tokens.push(tk);
      }
    }
  }

  private assignCharacters() {
    const order = shuffled(this.roster.length);
    this.tokens.forEach((tk, i) => {
      const ci = order[i];
      const R = this.roster[ci];
      while (tk.slot.children.length) {
        tk.slot.remove(tk.slot.children[0]);
      }
      const model = R.f(COLORS[tk.player]);
      if (tk.player === 0) {
        applyCharacterSkinToGroup(model, this.state.equippedSkin, this.mf);
      }
      tk.slot.add(model);
      tk.slot.scale.setScalar((R.s || 0.82) * 0.94);
      tk.ci = ci;
      tk.name = R.n;
    });
  }

  private resize = () => {
    this.W = Math.max(1, this.container.clientWidth);
    this.H = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(this.W, this.H, false);
    this.cam.aspect = this.W / this.H;
    this.cam.updateProjectionMatrix();
  };

  private pdist(): number {
    const a = Array.from(this.ptrs.values());
    return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
  }

  private onPointerDown = (e: PointerEvent) => {
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.ptrs.size === 1) this.moved = 0;
    if (this.ptrs.size === 2) this.pinch0 = this.pdist();
    if (this.ptrs.size === 1) this.canvas.style.cursor = 'grabbing';
  };

  private onPointerMove = (e: PointerEvent) => {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.ptrs.size === 1) {
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.state.started) {
        this.view.az -= dx * 0.006;
        this.view.elev = clamp(this.view.elev + dy * 0.004, 0.6, 1.3);
      }
    } else if (this.ptrs.size === 2) {
      const d = this.pdist();
      this.view.zoomMul = clamp((this.view.zoomMul * this.pinch0) / d, 0.55, 1.25);
      this.pinch0 = d;
      this.moved += 20;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const had = this.ptrs.has(e.pointerId);
    this.ptrs.delete(e.pointerId);
    if (this.ptrs.size === 0) this.canvas.style.cursor = 'grab';
    if (had && this.ptrs.size === 0 && this.moved < 8) {
      this.handleTap(e);
    }
  };

  private onPointerCancel = (e: PointerEvent) => {
    this.ptrs.delete(e.pointerId);
    if (this.ptrs.size === 0) this.canvas.style.cursor = 'grab';
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.view.zoomMul = clamp(this.view.zoomMul * Math.exp(e.deltaY * 0.001), 0.55, 1.25);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.state.started || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('[role="dialog"]')) return;
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if ((e.key === ' ' || e.key === 'Enter') && !this.state.over) {
      if (tag === 'BUTTON' && e.key === 'Enter') return;
      if (this.pendingRoll) {
        e.preventDefault();
        this.triggerDiceRoll();
        return;
      }
      if (this.pending && this.pending.opts.length === 1) {
        e.preventDefault();
        this.pending.res(this.pending.opts[0]);
        return;
      }
    } else if ((e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') && this.pending) {
      e.preventDefault();
      this.selectTokenByIndex(Number(e.key) - 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.view.az -= 0.14;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.view.az += 0.14;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.view.elev = clamp(this.view.elev + 0.08, 0.5, 1.22);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.view.elev = clamp(this.view.elev - 0.08, 0.5, 1.22);
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      this.resetView();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      this.toggleSound();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLError('Graphics ruk gayi. Page dobara kholo.');
  };

  private onContextRestored = () => {
    this.callbacks.onMessage('Graphics wapas chalu ho gayi', this.state.turn);
  };

  private attachEvents() {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private tween(dur: number, fn: (eased: number, raw: number) => void, ease = ez.inOut): Promise<void> {
    const g = this.gen;
    return new Promise((res, rej) => {
      this.anims.push({
        g,
        dur: Math.max(dur, 0.0001),
        t: 0,
        fn,
        ease,
        res,
        rej,
      });
    });
  }

  private sleep(ms: number): Promise<void> {
    return this.tween(ms / 1000, () => {}, ez.lin);
  }

  private runAnims(dt: number) {
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      if (a.g !== this.gen) {
        this.anims.splice(i, 1);
        a.rej(CANCEL);
        continue;
      }
      a.t += dt;
      const p = Math.min(a.t / a.dur, 1);
      a.fn(a.ease(p), p);
      if (p >= 1) {
        this.anims.splice(i, 1);
        a.res();
      }
    }
  }

  private posOf(tk: Token, p?: number): THREE.Vector3 {
    const step = p === undefined ? tk.p : p;
    const pl = tk.player;
    if (this.state.gameMode === 'snakes') {
      const [wx, wz] = squareToWorldXZ(Math.max(0, step), pl);
      return new V3(wx, 0, wz);
    }
    if (step === -1) {
      const b = BASE_CELLS[pl][tk.idx];
      return new V3(b[0] - 7, 0, b[1] - 7);
    }
    if (step <= 50) {
      const pc = PATH[(START[pl] + step) % 52];
      return new V3(pc[0] - 7, 0, pc[1] - 7);
    }
    if (step <= 55) {
      const hc = HOME[pl][step - 51];
      return new V3(hc[0] - 7, 0, hc[1] - 7);
    }
    const d = DIR[pl];
    const off = (tk.idx - 1.5) * 0.36;
    return new V3(d[0] * 1.05 + -d[1] * off, 0, d[1] * 1.05 + d[0] * off);
  }

  private destOf(tk: Token, roll: number): THREE.Vector3 {
    return this.posOf(tk, tk.p === -1 ? 0 : tk.p + roll);
  }

  private trailOf(tk: Token, roll: number): THREE.Vector3[] {
    if (tk.p === -1) return [this.posOf(tk, 0)];
    const out: THREE.Vector3[] = [];
    for (let k = 1; k <= roll; k++) {
      out.push(this.posOf(tk, tk.p + k));
    }
    return out;
  }

  private layout(instant = false) {
    const groups = new Map<string, Token[]>();
    const isSnakes = this.state.gameMode === 'snakes';
    this.tokens.forEach((tk) => {
      if (isSnakes && tk.idx > 0) return;
      const b = this.posOf(tk);
      tk._base = b;
      const key = isSnakes
        ? tk.p <= 0
          ? `s0_${tk.player}`
          : `${b.x.toFixed(2)},${b.z.toFixed(2)}`
        : tk.p === -1
          ? `b${tk.player}${tk.idx}`
          : tk.p === 56
            ? `f${tk.player}${tk.idx}`
            : `${b.x.toFixed(2)},${b.z.toFixed(2)}`;
      let arr = groups.get(key);
      if (!arr) {
        arr = [];
        groups.set(key, arr);
      }
      arr.push(tk);
    });

    groups.forEach((arr) => {
      const n = arr.length;
      arr.forEach((tk, i) => {
        let ox = 0;
        let oz = 0;
        let s = isSnakes ? 1.04 : 1.12;
        if (n === 2) {
          ox = i ? 0.22 : -0.22;
          s = 0.88;
        } else if (n === 3) {
          ox = [-0.22, 0.22, 0][i];
          oz = [0.15, 0.15, -0.22][i];
          s = 0.8;
        } else if (n >= 4) {
          const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4;
          const rows = Math.ceil(n / cols);
          const sp = n <= 4 ? 0.44 : n <= 9 ? 0.34 : 0.25;
          ox = ((i % cols) - (cols - 1) / 2) * sp;
          oz = (Math.floor(i / cols) - (rows - 1) / 2) * sp;
          s = n <= 4 ? 0.74 : n <= 9 ? 0.6 : 0.5;
        }
        tk.rest.set(tk._base.x + ox, 0, tk._base.z + oz);
        tk.restScale = s;
        if (instant) {
          tk.group.position.copy(tk.rest);
          tk.group.scale.setScalar(s);
        }
      });
    });
  }

  private emitHud() {
    const counts: number[] = Array(MAX_PLAYERS).fill(0);
    const teams: TeamTokenInfo[][] = Array.from({ length: MAX_PLAYERS }, () => []);
    const isSnakes = this.state.gameMode === 'snakes';
    this.tokens.forEach((t) => {
      if (isSnakes) {
        if (t.idx === 0) {
          counts[t.player] = Math.max(0, t.p);
          teams[t.player].push({
            idx: t.idx,
            name: t.name,
            p: t.p,
            selectable: t.selectable,
          });
        }
      } else {
        if (t.p === 56) counts[t.player] += 1;
        teams[t.player].push({
          idx: t.idx,
          name: t.name,
          p: t.p,
          selectable: t.selectable,
        });
      }
    });
    this.callbacks.onHudChange({
      gameMode: this.state.gameMode,
      started: this.state.started,
      over: this.state.over,
      turn: this.state.turn,
      winner: this.state.winner,
      auto: this.state.auto,
      zoomOn: this.view.zoomOn,
      soundOn: this.audio.soundOn,
      voiceLang: this.audio.voiceLang,
      sfxPack: this.audio.sfxPack,
      volume: this.audio.volume,
      homeCounts: counts,
      teams,
      waitingTap: this.pending !== null,
      waitingRoll: this.pendingRoll !== null,
      manualDice: this.state.manualDice,
      speedMul: this.state.speedMul,
      showHighlights: this.state.showHighlights,
      chaalColorMode: this.state.chaalColorMode,
      advanceChaalFx: this.state.advanceChaalFx,
      fightAnimOn: this.state.fightAnimOn,
      shadowsOn: this.state.shadowsOn,
      elev: this.view.elev,
      zoomMul: this.view.zoomMul,
      playerModes: [...this.state.playerModes],
      tournament: this.tournament ? cloneTournamentBracket(this.tournament) : null,
    });
  }

  private snapshotBoardPositions(): number[][] {
    const pos: number[][] = Array.from({ length: MAX_PLAYERS }, () => [0, 0, 0, 0]);
    this.tokens.forEach((t) => {
      if (!pos[t.player]) pos[t.player] = [];
      pos[t.player][t.idx] = t.p;
    });
    return pos;
  }

  private initReplayRecording() {
    this.replayId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.replayMoves = [
      {
        step: 0,
        turnPlayer: this.state.turn,
        dice: null,
        tokenIdx: null,
        tokenName: null,
        fromPos: null,
        toPos: null,
        outcome: 'start',
        capturedPlayer: null,
        summary: `${this.state.gameMode === 'snakes' ? 'Saap-Seedhi' : '3D Ludo'} match started`,
        positions: this.snapshotBoardPositions(),
      },
    ];
  }

  private recordReplayMove(
    entry: Omit<ReplayMoveEvent, 'step' | 'positions'>,
    winner: number | null = null,
  ) {
    const move: ReplayMoveEvent = {
      ...entry,
      step: this.replayMoves.length,
      positions: this.snapshotBoardPositions(),
    };
    this.replayMoves.push(move);
    const record: GameReplayRecord = {
      id: this.replayId || String(Date.now()),
      gameMode: this.state.gameMode,
      savedAt: Date.now(),
      playerModes: [...this.state.playerModes],
      winner,
      moves: this.replayMoves,
    };
    saveLastReplay(record);
    this.callbacks.onReplaySaved?.(record);
  }

  private damp(c: number, t: number, key: keyof typeof this.cvel, st: number, dt: number): number {
    const om = 2 / st;
    const x = om * dt;
    const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const ch = c - t;
    const tmp = (this.cvel[key] + om * ch) * dt;
    this.cvel[key] = (this.cvel[key] - om * tmp) * e;
    return t + (ch + tmp) * e;
  }

  private updateCamera(dt: number) {
    if (!this.state.started) {
      const baseAz = this.state.gameMode === 'snakes' ? 0 : Math.PI / 4;
      this.view.az = baseAz + Math.sin(this.time * 0.18) * 0.24;
    }
    const tanH = Math.tan((this.cam.fov * Math.PI) / 360);
    const aspect = this.W / this.H;
    const spanFactor = Math.abs(Math.cos(this.view.az)) + Math.abs(Math.sin(this.view.az));
    const hasExtraDocks =
      this.state.gameMode === 'ludo' && this.state.playerModes.slice(4).some((m) => m !== 'off');
    const boardSpanV = hasExtraDocks ? 11.4 : 9.6;
    const boardSpanH = hasExtraDocks ? 11.6 : 9.8;
    const needV = (boardSpanV * spanFactor * Math.sin(this.view.elev) + 2.2) / tanH;
    const needH = (boardSpanH * spanFactor) / (tanH * aspect);
    const over = Math.max(needV, needH) * 1.04 * this.view.zoomMul;
    let dist = over;
    let el = this.view.elev;
    let st = 0.55;
    this.tgt.set(0, 0, 0);

    if (this.view.fightFocus && this.view.zoomOn) {
      this.tgt.copy(this.view.fightFocus);
      this.tgt.y = 0.56;
      dist = Math.min(over, 6.2 * Math.max(0.85, this.view.zoomMul));
      el = clamp(this.view.elev - 0.22, 0.44, 0.92);
      st = 0.28;
    } else if (this.view.follow && this.view.zoomOn) {
      this.tgt.copy(this.view.follow.group.position);
      this.tgt.y = 0.52;
      dist = Math.min(over, 8.2 * Math.max(0.8, this.view.zoomMul));
      el = clamp(this.view.elev - 0.16, 0.55, 1.0);
      st = 0.42;
    } else if (this.view.focusHome !== null && this.view.zoomOn) {
      if (this.state.gameMode === 'snakes') {
        const hero = this.tokens.find((t) => t.player === this.view.focusHome && t.idx === 0);
        if (hero) {
          this.tgt.set(hero.group.position.x * 0.35, 0.2, hero.group.position.z * 0.35);
        }
        dist = over * 0.88;
        st = 0.5;
      } else {
        const hb = BASE_CELLS[this.view.focusHome] ?? BASE_CELLS[0];
        const hx = (hb[0][0] + hb[3][0]) / 2 - 7;
        const hz = (hb[0][1] + hb[3][1]) / 2 - 7;
        this.tgt.set(hx * 0.45, 0.2, hz * 0.45);
        dist = over * 0.82;
        st = 0.5;
      }
    }

    this.cur.target.set(
      this.damp(this.cur.target.x, this.tgt.x, 'x', st, dt),
      this.damp(this.cur.target.y, this.tgt.y, 'y', st, dt),
      this.damp(this.cur.target.z, this.tgt.z, 'z', st, dt),
    );
    this.cur.dist = this.damp(this.cur.dist, dist, 'dist', st, dt);
    this.cur.elev = this.damp(this.cur.elev, el, 'elev', st, dt);
    this.cur.az = this.damp(this.cur.az, this.view.az, 'az', 0.16, dt);

    const ce = Math.cos(this.cur.elev);
    this.cam.position.set(
      this.cur.target.x + this.cur.dist * ce * Math.sin(this.cur.az),
      this.cur.target.y + this.cur.dist * Math.sin(this.cur.elev),
      this.cur.target.z + this.cur.dist * ce * Math.cos(this.cur.az),
    );
    this.cam.lookAt(this.cur.target);
  }

  private updateTokens(dt: number) {
    const k = 1 - Math.exp(-dt * 9);
    const kr = 1 - Math.exp(-dt * 5);
    const kp = 1 - Math.exp(-dt * 14);
    this.tokens.forEach((tk) => {
      if (!tk.group.visible) return;
      updateArticulatedArmPair(tk.hands, dt, this.time, tk.phase);
      updateArticulatedLegPair(tk.legs, dt, this.time, tk.phase);
      if (tk.flag.root.visible) {
        const flagBoost = tk.hands.pose === 'run' ? 2.4 : tk.moving ? 1.55 : 1.0;
        updateFlagWave(tk.flag, this.time, tk.phase, flagBoost);
      }

      // Smoothly tuck pedestal flat into a ground shoe-pad while walking/running/fighting
      const targetBaseY = tk.moving ? 0.24 : 1;
      tk.baseMesh.scale.y += (targetBaseY - tk.baseMesh.scale.y) * kp;
      const targetRimY = tk.moving ? 0.052 : 0.205;
      tk.rim.position.y += (targetRimY - tk.rim.position.y) * kp;

      if (tk.moving) return;

      const pose =
        this.state.winner === tk.player
          ? 'victory'
          : tk.selectable
            ? 'selectable'
            : 'idle';
      tk.hands.pose = pose;
      tk.legs.pose = pose;

      tk.group.position.lerp(tk.rest, k);
      tk.group.scale.setScalar(tk.group.scale.x + (tk.restScale - tk.group.scale.x) * k);
      tk.group.rotation.y = lerpAngle(tk.group.rotation.y, this.cur.az, kr);
      let y = 0.21;
      if (tk.selectable) y += Math.abs(Math.sin(this.time * 5 + tk.phase)) * 0.16;
      if (this.state.winner === tk.player) y += Math.abs(Math.sin(this.time * 6 + tk.phase)) * 0.35;
      tk.rig.position.y = y;
      tk.rig.scale.set(1, 1 + Math.sin(this.time * 2.2 + tk.phase) * 0.015, 1);
      tk.ring.visible = tk.selectable;
      if (tk.selectable) {
        tk.ring.scale.setScalar(1 + Math.sin(this.time * 6) * 0.08);
        if (this.state.chaalColorMode === 'rainbow') {
          tk.ring.material.color.setHSL((this.time * 0.68 + tk.idx * 0.2) % 1, 0.98, 0.66);
        } else if (this.state.chaalColorMode === 'team') {
          tk.ring.material.color.setHex(COLORS[tk.player]);
        } else {
          tk.ring.material.color.setHex(0xffffff);
        }
      }
    });

    const showLudoGlow = this.state.gameMode === 'ludo';
    this.boardBundle.glows.forEach((m, i) => {
      const on = showLudoGlow && this.state.started && !this.state.over && this.state.turn === i;
      m.material.opacity = on ? 0.2 + 0.1 * Math.sin(this.time * 3) : 0;
    });
  }

  private movable(pl: number, roll: number): Token[] {
    return this.tokens.filter((t) => {
      if (t.player !== pl) return false;
      if (t.p === -1) return roll === 6;
      return t.p + roll <= 56;
    });
  }

  private tokensAt(abs: number, exceptPl: number): Token[] {
    return this.tokens.filter(
      (t) =>
        t.player !== exceptPl &&
        this.state.playerModes[t.player] !== 'off' &&
        t.p >= 0 &&
        t.p <= 50 &&
        (START[t.player] + t.p) % 52 === abs,
    );
  }

  private threat(abs: number, pl: number): number {
    let n = 0;
    this.tokens.forEach((t) => {
      if (
        t.player === pl ||
        this.state.playerModes[t.player] === 'off' ||
        t.p < 0 ||
        t.p > 50
      ) {
        return;
      }
      const d = (abs - ((START[t.player] + t.p) % 52) + 52) % 52;
      if (d >= 1 && d <= 6) n++;
    });
    return n;
  }

  private evalMove(tk: Token, roll: number): number {
    const pl = tk.player;
    const np = tk.p === -1 ? 0 : tk.p + roll;
    let s = 0;
    if (np === 56) s += 100;
    if (tk.p >= 0 && tk.p <= 50) {
      const from = (START[pl] + tk.p) % 52;
      if (!SAFE.has(from) && this.threat(from, pl)) s += 25;
    }
    if (np <= 50) {
      const abs = (START[pl] + np) % 52;
      if (SAFE.has(abs)) {
        s += 15;
      } else {
        const v = this.tokensAt(abs, pl);
        if (v.length) s += 60 + v[0].p * 0.5;
        else s -= this.threat(abs, pl) * 12;
      }
    }
    if (tk.p === -1) s += 45;
    if (np >= 51) s += 20;
    return s + np * 0.4;
  }

  private aiPick(pl: number, roll: number, opts: Token[]): Token {
    let best = opts[0];
    let bs = -1e9;
    opts.forEach((tk) => {
      const s = this.evalMove(tk, roll) + Math.random() * 6;
      if (s > bs) {
        bs = s;
        best = tk;
      }
    });
    return best;
  }

  private isHuman(pl: number): boolean {
    return !this.state.auto && this.state.playerModes[pl] === 'human';
  }

  private hideDice(): Promise<void> {
    const { dice } = this.diceBundle;
    if (!dice.visible) return Promise.resolve();
    const s0 = dice.scale.x;
    return this.tween(
      0.25,
      (t) => {
        dice.scale.setScalar(s0 * (1 - t));
      },
      ez.out,
    ).then(() => {
      dice.visible = false;
    });
  }

  private waitForDiceTap(pl: number): Promise<void> {
    return new Promise((res, rej) => {
      this.view.focusHome = pl;
      this.pendingRollRej = rej;
      this.pendingRoll = () => {
        this.pendingRoll = null;
        this.pendingRollRej = null;
        this.emitHud();
        res();
      };
      const { dice } = this.diceBundle;
      dice.visible = true;
      dice.scale.setScalar(1);
      dice.position.set(0, 1.25, 0);
      this.callbacks.onDiceChange('•', false);
      this.callbacks.onMessage(`${NAMES[pl]}: Dice roll karne ke liye button dabao`, pl);
      this.audio.say(`${nameHi(pl)}, पासा फेंकने के लिए दबाओ`, `${nameEn(pl)}, tap to roll dice`);
      this.emitHud();
    });
  }

  private async rollDice(pl: number): Promise<number> {
    if (this.isHuman(pl) && (this.state.manualDice || this.state.hudHidden)) {
      await this.waitForDiceTap(pl);
    }

    this.view.focusHome = pl;
    this.callbacks.onMessage(`${NAMES[pl]} ka dice ghoom raha hai...`, pl);
    this.callbacks.onDiceChange('?', true);

    const val = 1 + Math.floor(Math.random() * 6);
    const n = NORMAL[val];
    const qa = new THREE.Quaternion().setFromUnitVectors(new V3(n[0], n[1], n[2]), new V3(0, 1, 0));
    const qy = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.random() * Math.PI * 2);
    const qt = qy.multiply(qa);

    const r1 = 0.6 + Math.random() * 0.8;
    const r2 = 0.6 + Math.random() * 0.8;
    const r3 = 0.6 + Math.random() * 0.8;
    const qs = new THREE.Quaternion();
    const eu = new THREE.Euler();
    const qo = new THREE.Quaternion();
    let lastTick = 0;

    const { dice } = this.diceBundle;
    dice.visible = true;
    dice.scale.setScalar(0.01);

    await this.tween(
      1.15,
      (_t, p) => {
        dice.scale.setScalar(Math.min(1, p * 8));
        const f = Math.pow(1 - p, 1.5) * 14;
        eu.set(r1 * f, r2 * f, r3 * f);
        qs.setFromEuler(eu);
        let w = clamp((p - 0.55) / 0.45, 0, 1);
        w = w * w * (3 - 2 * w);
        qo.copy(qs).slerp(qt, w);
        dice.quaternion.copy(qo);
        dice.position.y = 1.15 + 2.1 * Math.abs(Math.cos(p * Math.PI * 2.5)) * (1 - p);
        if (p - lastTick > 0.09 && p < 0.9) {
          lastTick = p;
          this.audio.playDiceTick(p);
        }
      },
      ez.lin,
    );

    dice.quaternion.copy(qt);
    dice.position.y = 1.15;
    if (val === 6 && this.state.advanceChaalFx) {
      this.trailFx.emitBurst(0, 1.32, 0, COLORS[pl], this.time, 18, 2.35);
    }
    this.callbacks.onDiceChange(String(val), false);
    this.audio.playDiceLand(val);
    this.callbacks.onMessage(`${NAMES[pl]} ko ${val} aaya`, pl);
    this.audio.say(`${nameHi(pl)} का पासा: ${HI_NUM[val]}`, `${nameEn(pl)} rolled ${val}`);
    await this.sleep(550);
    return val;
  }

  private pickToken(opts: Token[], pl: number, roll: number): Promise<Token> {
    return new Promise((res, rej) => {
      this.view.focusHome = null;
      opts.forEach((t) => {
        t.selectable = true;
      });
      if (this.state.showHighlights) {
        this.highlighter.setStyle(this.state.chaalColorMode, this.state.advanceChaalFx, COLORS[pl]);
        this.highlighter.lightCells(
          opts.map((t) => this.destOf(t, roll)),
          'preview',
          false,
          COLORS[pl],
        );
      }
      this.pending = {
        opts,
        rej,
        res: (tk: Token) => {
          opts.forEach((t) => {
            t.selectable = false;
          });
          this.pending = null;
          this.emitHud();
          res(tk);
        },
        pl,
        roll,
      };
      this.emitHud();
      this.callbacks.onMessage(`${NAMES[pl]}: Chamakti goti par tap karo (${roll} chalna hai)`, pl);
      this.audio.say(`${nameHi(pl)}, चमकती गोटी चुनो`, `${nameEn(pl)}, tap a glowing token`);
    });
  }

  private handleTap(e: PointerEvent) {
    if (this.state.over) return;
    const rc = this.canvas.getBoundingClientRect();
    this.ndc.set(
      ((e.clientX - rc.left) / rc.width) * 2 - 1,
      -((e.clientY - rc.top) / rc.height) * 2 + 1,
    );
    this.ray.setFromCamera(this.ndc, this.cam);

    if (this.pendingRoll) {
      const diceHits = this.ray.intersectObject(this.diceBundle.dice, true);
      if (diceHits.length) {
        this.triggerDiceRoll();
        return;
      }
    }

    if (!this.pending) return;
    const hits = this.ray.intersectObjects(
      this.pending.opts.map((t) => t.hit),
      false,
    );
    if (hits.length) {
      const tk = hits[0].object.userData.tk as Token | undefined;
      if (tk) this.pending.res(tk);
    }
  }

  private async hopTo(
    tk: Token,
    dest: THREE.Vector3,
    dur: number,
    h: number,
    stepIdx = 0,
    isSpawn = false,
    gait: 'walk' | 'run' = 'walk',
    keepGait = false,
  ) {
    const from = tk.group.position.clone();
    const yaw = Math.atan2(dest.x - from.x, dest.z - from.z);
    const yaw0 = tk.group.rotation.y;
    const teamHex = COLORS[tk.player];
    const isRun = gait === 'run';
    let lastTrailT = -0.2;

    const activePose = isSpawn ? 'run' : gait;
    tk.hands.pose = activePose;
    tk.legs.pose = activePose;

    if (isSpawn) {
      this.audio.playTokenSpawn();
      if (this.state.showHighlights) {
        this.trailFx.emitBurst(from.x, 0.35, from.z, teamHex, this.time, 14, 1.9);
      }
    } else {
      this.audio.playFootstep(isRun, stepIdx);
    }

    const trailGap = isRun ? 0.09 : 0.16;
    const trailCount = isSpawn || isRun ? 2 : 1;

    await this.tween(
      dur,
      (t) => {
        const px = from.x + (dest.x - from.x) * t;
        const py = isSpawn
          ? h * 4 * t * (1 - t)
          : isRun
            ? Math.abs(Math.sin(t * Math.PI * 2)) * h * 0.72
            : Math.abs(Math.sin(t * Math.PI * 2)) * h * 0.24;
        const pz = from.z + (dest.z - from.z) * t;
        tk.group.position.set(px, py, pz);
        tk.group.rotation.y = lerpAngle(yaw0, yaw, Math.min(1, t * 4));

        if (isSpawn) {
          const sq = Math.sin(t * Math.PI);
          tk.rig.scale.set(1 - 0.08 * sq, 1 + 0.14 * sq, 1 - 0.08 * sq);
          tk.rig.position.y = 0.14;
          tk.rig.rotation.set(0.15, 0, 0);
        } else if (isRun) {
          // Fast athletic sprint lean & rhythmic vertical stride pump
          const stride = Math.sin(t * Math.PI * 4);
          tk.rig.position.y = 0.075 + Math.abs(stride) * 0.065;
          tk.rig.rotation.x = 0.28 + Math.sin(t * Math.PI * 2) * 0.04;
          tk.rig.rotation.z = stride * 0.09;
          tk.rig.scale.set(0.96, 1.03, 0.96);
        } else {
          // 1-4 normal paidal walk: steady ground step bob + gentle shoulder sway
          const stride = Math.sin(t * Math.PI * 2);
          tk.rig.position.y = 0.065 + Math.abs(stride) * 0.04;
          tk.rig.rotation.x = 0.08;
          tk.rig.rotation.z = stride * 0.06;
          tk.rig.scale.set(1, 1 + Math.abs(stride) * 0.025, 1);
        }

        if (this.state.showHighlights && t - lastTrailT >= trailGap) {
          lastTrailT = t;
          this.trailFx.emitTrail(px, py + 0.14, pz, teamHex, this.time, trailCount);
        }
      },
      ez.lin,
    );

    if (!keepGait) {
      tk.rig.scale.set(1, 1, 1);
      tk.rig.rotation.set(0, 0, 0);
      tk.rig.position.y = 0.21;
      tk.hands.pose = 'idle';
      tk.legs.pose = 'idle';
    }
    if (this.state.showHighlights) {
      this.trailFx.emitLandingRing(
        dest.x,
        dest.z,
        teamHex,
        this.time,
        isSpawn ? 2.0 : isRun ? 1.68 : 1.32,
      );
    }
  }

  private async playFightScene(attacker: Token, defender: Token) {
    if (!this.state.fightAnimOn) return;

    const tileCenter = this.posOf(attacker);
    // Align duel axis perpendicular to camera azimuth so both hands, legs & faces are clearly visible
    const duelAngle = this.cur.az + Math.PI * 0.5;
    const dirX = Math.sin(duelAngle);
    const dirZ = Math.cos(duelAngle);
    const sep = 0.44;

    const ax = tileCenter.x - dirX * sep;
    const az = tileCenter.z - dirZ * sep;
    const dx = tileCenter.x + dirX * sep;
    const dz = tileCenter.z + dirZ * sep;

    const atkYaw = Math.atan2(dx - ax, dz - az);
    const defYaw = Math.atan2(ax - dx, az - dz);

    attacker.moving = true;
    defender.moving = true;
    attacker.rig.position.y = 0.08;
    defender.rig.position.y = 0.08;
    attacker.group.scale.setScalar(1.06);
    defender.group.scale.setScalar(1.06);
    this.view.fightFocus = tileCenter.clone();
    this.view.follow = null;

    this.trailFx.emitLandingRing(tileCenter.x, tileCenter.z, COLORS[attacker.player], this.time, 2.15);
    this.audio.playWhoosh();

    let stage = 0;
    try {
      await this.tween(
        1.42,
        (_e, p) => {
          // 0.00-0.18: Square off in boxing guard stance
          if (p < 0.18) {
            const q = p / 0.18;
            attacker.group.position.set(
              tileCenter.x + (ax - tileCenter.x) * q,
              Math.sin(q * Math.PI) * 0.22,
              tileCenter.z + (az - tileCenter.z) * q,
            );
            defender.group.position.set(
              tileCenter.x + (dx - tileCenter.x) * q,
              Math.sin(q * Math.PI) * 0.22,
              tileCenter.z + (dz - tileCenter.z) * q,
            );
            attacker.group.rotation.y = lerpAngle(attacker.group.rotation.y, atkYaw, 0.35);
            defender.group.rotation.y = lerpAngle(defender.group.rotation.y, defYaw, 0.35);
            attacker.hands.pose = 'guard';
            attacker.legs.pose = 'guard';
            defender.hands.pose = 'guard';
            defender.legs.pose = 'guard';
          } else if (p < 0.46) {
            // 0.18-0.46: Attacker Left Jab vs Defender Cross-Arm Block
            const q = (p - 0.18) / 0.28;
            const lunge = Math.sin(q * Math.PI) * 0.24;
            attacker.group.position.set(ax + dirX * lunge, 0, az + dirZ * lunge);
            attacker.rig.rotation.y = -Math.sin(q * Math.PI) * 0.32;
            defender.group.position.set(dx + dirX * lunge * 0.35, 0, dz + dirZ * lunge * 0.35);
            defender.rig.rotation.x = -Math.sin(q * Math.PI) * 0.18;
            attacker.hands.pose = 'jab';
            attacker.legs.pose = 'jab';
            defender.hands.pose = 'block';
            defender.legs.pose = 'block';
            if (stage < 1 && q >= 0.45) {
              stage = 1;
              this.audio.playPunchHit(0.75);
              this.trailFx.emitBurst(tileCenter.x, 0.56, tileCenter.z, COLORS[attacker.player], this.time, 12, 1.8);
            }
          } else if (p < 0.72) {
            // 0.46-0.72: Defender swings Counter Right Hook; Attacker slips & ducks
            const q = (p - 0.46) / 0.26;
            const swing = Math.sin(q * Math.PI) * 0.22;
            defender.group.position.set(dx - dirX * swing, 0, dz - dirZ * swing);
            defender.rig.rotation.y = Math.sin(q * Math.PI) * 0.45;
            attacker.group.position.set(ax - dirX * swing * 0.5, 0, az - dirZ * swing * 0.5);
            attacker.rig.rotation.x = Math.sin(q * Math.PI) * 0.25;
            attacker.rig.position.y = 0.08 - Math.sin(q * Math.PI) * 0.04;
            defender.hands.pose = 'hook';
            defender.legs.pose = 'hook';
            attacker.hands.pose = 'guard';
            attacker.legs.pose = 'guard';
            if (stage < 2 && q >= 0.35) {
              stage = 2;
              this.audio.playWhoosh();
            }
          } else if (p < 1.0) {
            // 0.72-1.00: Attacker lands Power Uppercut -> Defender knocked back!
            const q = (p - 0.72) / 0.28;
            const drive = Math.sin(Math.min(1, q * 1.4) * Math.PI * 0.5) * 0.34;
            attacker.rig.position.y = 0.08 + Math.sin(q * Math.PI) * 0.24;
            attacker.rig.rotation.x = 0;
            attacker.rig.rotation.y = Math.sin(q * Math.PI) * 0.48;
            attacker.group.position.set(ax + dirX * drive, Math.sin(q * Math.PI) * 0.18, az + dirZ * drive);
            const atkPose = q < 0.75 ? 'uppercut' : 'victory';
            attacker.hands.pose = atkPose;
            attacker.legs.pose = atkPose;

            const knock = Math.pow(q, 1.2) * 0.52;
            defender.group.position.set(dx + dirX * knock, Math.sin(q * Math.PI) * 0.26, dz + dirZ * knock);
            defender.rig.rotation.x = -q * 0.52;
            defender.rig.rotation.y = 0;
            const defPose = q < 0.65 ? 'hit' : 'ko';
            defender.hands.pose = defPose;
            defender.legs.pose = defPose;

            if (stage < 3 && q >= 0.35) {
              stage = 3;
              this.audio.playPunchHit(1.35);
              this.trailFx.emitBurst(tileCenter.x, 0.62, tileCenter.z, COLORS[attacker.player], this.time, 26, 2.9);
              this.trailFx.emitLandingRing(tileCenter.x, tileCenter.z, COLORS[defender.player], this.time, 2.45);
            }
          }
        },
        ez.lin,
      );
    } finally {
      attacker.rig.rotation.set(0, 0, 0);
      attacker.rig.position.y = 0.21;
      attacker.group.position.copy(tileCenter);
      attacker.hands.pose = 'victory';
      attacker.legs.pose = 'victory';
      defender.rig.rotation.set(0, 0, 0);
      defender.rig.position.y = 0.21;
      this.view.fightFocus = null;
    }
  }

  private async flyHome(v: Token) {
    this.view.follow = v;
    v.moving = true;
    v.hands.pose = 'ko';
    v.legs.pose = 'ko';
    v.group.scale.setScalar(1);
    const from = v.group.position.clone();
    v.p = -1;
    const dest = this.posOf(v);
    const teamHex = COLORS[v.player];
    let lastTrailT = -0.15;
    this.audio.playCapture();
    if (this.state.showHighlights) {
      this.trailFx.emitBurst(from.x, 0.45, from.z, teamHex, this.time, 20, 2.5);
      this.trailFx.emitLandingRing(from.x, from.z, teamHex, this.time, 2.25);
    }
    await this.tween(0.95, (t) => {
      const px = from.x + (dest.x - from.x) * t;
      const py = 2.6 * 4 * t * (1 - t);
      const pz = from.z + (dest.z - from.z) * t;
      v.group.position.set(px, py, pz);
      v.rig.rotation.y = t * Math.PI * 4;
      if (this.state.showHighlights && t - lastTrailT >= 0.08) {
        lastTrailT = t;
        this.trailFx.emitTrail(px, py + 0.2, pz, teamHex, this.time, 2);
      }
    });
    v.rig.rotation.set(0, 0, 0);
    v.hands.pose = 'idle';
    v.legs.pose = 'idle';
    v.moving = false;
  }

  private emitMilestone(
    player: number,
    type: MilestoneType,
    title: string,
    subtitle: string,
    tokenName?: string,
  ) {
    if (this.disposed || this.state.over || !this.state.started) return;
    const key = `${player}:${type}`;
    if (this.matchMilestones.has(key)) return;
    this.matchMilestones.add(key);
    this.milestoneSeq += 1;
    this.callbacks.onMilestone?.({
      id: `${this.gen}-${this.milestoneSeq}`,
      player,
      type,
      title,
      subtitle,
      tokenName,
    });
  }

  private async moveToken(
    tk: Token,
    roll: number,
  ): Promise<{ captured: boolean; home: boolean; capturedPlayer: number | null }> {
    const pl = tk.player;
    const startPos = tk.p;
    const res = { captured: false, home: false, capturedPlayer: null as number | null };
    const gait: 'walk' | 'run' = roll >= 5 ? 'run' : 'walk';
    this.callbacks.onMessage(
      roll >= 5
        ? `${NAMES[pl]} ka ${tk.name} fast daud raha hai! (${roll})`
        : `${NAMES[pl]} ka ${tk.name} paidal chal raha hai (${roll})`,
      pl,
    );
    this.view.follow = tk;
    tk.moving = true;
    tk.group.scale.setScalar(1);

    if (tk.p === -1) {
      tk.p = 0;
      await this.hopTo(tk, this.posOf(tk), 0.45, 0.6, 0, true, 'run', false);
    } else {
      const target = tk.p + roll;
      const stepDur = gait === 'run' ? 0.165 : 0.34;
      const stepH = gait === 'run' ? 0.24 : 0.16;
      if (gait === 'run') {
        this.audio.playWhoosh();
        if (this.state.showHighlights) {
          this.trailFx.emitBurst(
            tk.group.position.x,
            0.25,
            tk.group.position.z,
            COLORS[pl],
            this.time,
            12,
            1.7,
          );
        }
      }
      let stepIdx = 0;
      while (tk.p < target) {
        tk.p++;
        const isLast = tk.p === target;
        await this.hopTo(tk, this.posOf(tk), stepDur, stepH, stepIdx, false, gait, !isLast);
        stepIdx++;
      }
    }

    tk.moving = false;
    this.highlighter.lightOff();

    if (tk.p <= 50) {
      const abs = (START[pl] + tk.p) % 52;
      if (SAFE.has(abs)) {
        this.audio.playSafeStar();
        if (this.state.showHighlights) {
          this.trailFx.emitBurst(
            tk.group.position.x,
            0.32,
            tk.group.position.z,
            COLORS[pl],
            this.time,
            14,
            1.9,
          );
        }
      } else {
        const victims = this.tokensAt(abs, pl);
        if (victims.length) {
          const defPl = victims[0].player;
          const victimProgress = Math.max(0, victims[0].p);
          const isRevenge = this.capturedByPairs.has(`${pl}:${defPl}`);
          this.matchCaptureCount += 1;
          this.playerCaptureCounts[pl] = (this.playerCaptureCounts[pl] ?? 0) + 1;
          victims.forEach((v) => {
            this.capturedByPairs.add(`${v.player}:${pl}`);
          });
          const attackerHomeCount = this.tokens.filter((t) => t.player === pl && t.p === 56).length;

          res.captured = true;
          res.capturedPlayer = defPl;
          this.emitMilestone(
            pl,
            'first_capture',
            'First Knockout!',
            `${tk.name} knocked out ${NAMES[defPl]}!`,
            tk.name,
          );

          const taunt = this.audio.playCaptureTaunt({
            attackerPlayer: pl,
            defenderPlayer: defPl,
            attackerIsAi: !this.isHuman(pl),
            defenderIsAi: !this.isHuman(defPl),
            victimProgress,
            multiCount: victims.length,
            roll,
            isRevenge,
            attackerCaptureCount: this.playerCaptureCounts[pl],
            matchCaptureCount: this.matchCaptureCount,
            attackerHomeCount,
          });

          if (taunt) {
            this.callbacks.onMessage(`${NAMES[pl]} × ${NAMES[defPl]}: "${taunt.displayText}"`, pl);
          } else {
            this.callbacks.onMessage(
              `${NAMES[pl]} aur ${NAMES[defPl]} mein takkar! ${NAMES[defPl]} ki goti wapas ghar`,
              pl,
            );
            this.audio.say(
              `${nameHi(pl)} ने ${nameHi(defPl)} की गोटी को मुक्के से बाहर कर दिया`,
              `${nameEn(pl)} defeated ${nameEn(defPl)} in a clash`,
            );
          }
          await this.playFightScene(tk, victims[0]);
          tk.moving = false;
          for (let i = 0; i < victims.length; i++) {
            await this.flyHome(victims[i]);
          }
          tk.hands.pose = 'idle';
          tk.legs.pose = 'idle';
          this.view.follow = tk;
        }
      }
    }

    if (startPos >= 0 && startPos < 51 && tk.p >= 51 && tk.p < 56) {
      this.emitMilestone(
        pl,
        'home_stretch',
        'Home Stretch!',
        `${tk.name} entered the final home lane!`,
        tk.name,
      );
    }

    if (tk.p === 56) {
      res.home = true;
      this.audio.playReachHome();
      this.emitMilestone(
        pl,
        'first_home',
        'Reached Home Base!',
        `${tk.name} is the first to arrive Home!`,
        tk.name,
      );
      if (this.state.showHighlights) {
        this.trailFx.emitBurst(
          tk.group.position.x,
          0.4,
          tk.group.position.z,
          COLORS[pl],
          this.time,
          24,
          2.7,
        );
        this.trailFx.emitLandingRing(
          tk.group.position.x,
          tk.group.position.z,
          COLORS[pl],
          this.time,
          2.3,
        );
      }
      this.callbacks.onMessage(`${NAMES[pl]} ki goti ghar pahunch gayi!`, pl);
      this.audio.say(`${nameHi(pl)} की गोटी घर पहुँच गई`, `${nameEn(pl)} token reached home`);
    }

    this.layout();
    this.emitHud();
    await this.sleep(450);
    this.view.follow = null;
    await this.sleep(350);
    return res;
  }

  private async takeTurn(pl: number) {
    let again = true;
    while (again && !this.state.over) {
      again = false;
      this.state.turn = pl;
      this.emitHud();
      const roll = await this.rollDice(pl);
      const opts = this.movable(pl, roll);

      if (!opts.length) {
        this.audio.playNoMove();
        this.callbacks.onMessage(`${NAMES[pl]} ki koi goti nahi chal sakti`, pl);
        this.audio.say(`${nameHi(pl)} की कोई गोटी नहीं चल सकती`, `${nameEn(pl)} has no move`);
        this.recordReplayMove({
          turnPlayer: pl,
          dice: roll,
          tokenIdx: null,
          tokenName: null,
          fromPos: null,
          toPos: null,
          outcome: 'no_move',
          capturedPlayer: null,
          summary: `${NAMES[pl]} rolled ${roll} · No valid move`,
        });
        await this.sleep(1100);
        await this.hideDice();
        this.view.focusHome = null;
        again = roll === 6;
        continue;
      }

      let tk: Token;
      if (opts.length === 1) {
        tk = opts[0];
        await this.sleep(450);
      } else if (this.isHuman(pl)) {
        tk = await this.pickToken(opts, pl, roll);
      } else {
        await this.sleep(700);
        tk = this.aiPick(pl, roll, opts);
      }

      if (this.state.showHighlights) {
        this.highlighter.setStyle(this.state.chaalColorMode, this.state.advanceChaalFx, COLORS[pl]);
        this.highlighter.lightCells(this.trailOf(tk, roll), 'trail', true, COLORS[pl]);
      }
      await this.hideDice();
      this.view.focusHome = null;

      const fromPos = tk.p;
      const res = await this.moveToken(tk, roll);
      const homeCount = this.tokens.filter((t) => t.player === pl && t.p === 56).length;
      const wonNow = homeCount === 4;

      let outcome: ReplayOutcome = 'move';
      let summary = `${NAMES[pl]} rolled ${roll} · ${tk.name} moved to step ${tk.p + 1}`;
      if (wonNow) {
        outcome = 'win';
        summary = `${NAMES[pl]} rolled ${roll} · ${tk.name} reached Ghar & WON!`;
      } else if (res.captured && res.capturedPlayer !== null) {
        outcome = 'capture';
        summary = `${NAMES[pl]} rolled ${roll} · ${tk.name} captured ${NAMES[res.capturedPlayer]}!`;
      } else if (res.home) {
        outcome = 'home';
        summary = `${NAMES[pl]} rolled ${roll} · ${tk.name} reached Ghar!`;
      } else if (fromPos === -1) {
        outcome = 'spawn';
        summary = `${NAMES[pl]} rolled ${roll} · ${tk.name} entered the board`;
      }

      this.recordReplayMove(
        {
          turnPlayer: pl,
          dice: roll,
          tokenIdx: tk.idx,
          tokenName: tk.name,
          fromPos,
          toPos: tk.p,
          outcome,
          capturedPlayer: res.capturedPlayer,
          summary,
        },
        wonNow ? pl : null,
      );

      if (wonNow) {
        await this.declareWin(pl);
        return;
      }

      if (roll === 6 || res.captured || res.home) {
        again = true;
        this.audio.playExtraTurn();
        if (!res.captured) {
          this.callbacks.onMessage(`${NAMES[pl]} ko dobara chance`, pl);
        }
        this.audio.say(`${nameHi(pl)} को दोबारा मौका`, `${nameEn(pl)} gets another turn`, {
          skipIfTauntPlaying: res.captured,
        });
        await this.sleep(500);
      }
    }
  }

  private async declareWin(pl: number) {
    this.state.over = true;
    this.state.winner = pl;
    if (this.tournament?.active) {
      this.tournament = recordTournamentRoundResult(this.tournament, pl, false);
    }
    this.emitHud();
    this.audio.playWinFanfare();
    this.callbacks.onMessage(`${NAMES[pl]} jeet gaya!`, pl);
    this.audio.say(`${nameHi(pl)} जीत गया!`, `${nameEn(pl)} wins the game!`);
    await this.sleep(1400);
    const activePlayers = this.state.playerModes.map((m) => m !== 'off');
    this.confetti.trigger(pl);
    this.callbacks.onWin(pl, this.isHuman(pl), activePlayers);
  }

  private async climbLadder(tk: Token, from: THREE.Vector3, to: THREE.Vector3) {
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    const yaw0 = tk.group.rotation.y;
    const dist = from.distanceTo(to);
    const dur = Math.min(1.25, Math.max(0.75, dist * 0.16));
    const teamHex = COLORS[tk.player];
    let lastTrailT = -0.15;
    tk.hands.pose = 'climb';
    tk.legs.pose = 'climb';
    await this.tween(
      dur,
      (t) => {
        const stepBob = Math.abs(Math.sin(t * Math.PI * 5)) * 0.18;
        const px = from.x + (to.x - from.x) * t;
        const py = 0.16 + Math.sin(t * Math.PI) * 0.35 + stepBob;
        const pz = from.z + (to.z - from.z) * t;
        tk.group.position.set(px, py, pz);
        tk.group.rotation.y = lerpAngle(yaw0, yaw, Math.min(1, t * 4));
        if (this.state.showHighlights && t - lastTrailT >= 0.08) {
          lastTrailT = t;
          this.trailFx.emitTrail(px, py + 0.15, pz, teamHex, this.time, 2);
        }
      },
      ez.inOut,
    );
    tk.group.position.set(to.x, 0, to.z);
    tk.hands.pose = 'idle';
    tk.legs.pose = 'idle';
    if (this.state.showHighlights) {
      this.trailFx.emitLandingRing(to.x, to.z, teamHex, this.time, 2.0);
    }
  }

  private async slideSnake(tk: Token, fromSq: number, toSq: number) {
    const curve = this.snakesBoardBundle.snakeCurves.get(fromSq);
    const toPos = this.posOf(tk, toSq);
    if (!curve) {
      await this.hopTo(tk, toPos, 0.55, 0.9, 0, false, 'run', false);
      return;
    }
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const dur = 1.05;
    const teamHex = COLORS[tk.player];
    let lastTrailT = -0.15;
    tk.hands.pose = 'hit';
    tk.legs.pose = 'hit';
    await this.tween(
      dur,
      (t) => {
        curve.getPointAt(t, pt);
        curve.getTangentAt(t, tan);
        tk.group.position.set(pt.x, pt.y + 0.14, pt.z);
        tk.group.rotation.y = Math.atan2(tan.x, tan.z);
        tk.rig.rotation.z = Math.sin(t * Math.PI * 4) * 0.24;
        if (this.state.showHighlights && t - lastTrailT >= 0.08) {
          lastTrailT = t;
          this.trailFx.emitTrail(pt.x, pt.y + 0.24, pt.z, teamHex, this.time, 2);
        }
      },
      ez.inOut,
    );
    tk.rig.rotation.z = 0;
    tk.hands.pose = 'idle';
    tk.legs.pose = 'idle';
    tk.group.position.set(toPos.x, 0, toPos.z);
    if (this.state.showHighlights) {
      this.trailFx.emitLandingRing(toPos.x, toPos.z, teamHex, this.time, 1.85);
    }
  }

  private async takeSnakesTurn(pl: number) {
    let again = true;
    while (again && !this.state.over) {
      again = false;
      this.state.turn = pl;
      this.emitHud();
      const roll = await this.rollDice(pl);
      const tk = this.tokens.find((t) => t.player === pl && t.idx === 0);
      if (!tk) return;

      const cur = Math.max(0, tk.p);
      const target = cur + roll;

      if (target > 100) {
        const need = 100 - cur;
        this.audio.playNoMove();
        this.callbacks.onMessage(`${NAMES[pl]} ko 100 ke liye theek ${need} chahiye`, pl);
        this.audio.say(
          `${nameHi(pl)} को सौ के लिए ठीक ${need} चाहिए`,
          `${nameEn(pl)} needs an exact ${need} to reach 100`,
        );
        this.recordReplayMove({
          turnPlayer: pl,
          dice: roll,
          tokenIdx: tk.idx,
          tokenName: tk.name,
          fromPos: cur,
          toPos: cur,
          outcome: 'no_move',
          capturedPlayer: null,
          summary: `${NAMES[pl]} rolled ${roll} · Needed exact ${need} for 100`,
        });
        await this.sleep(950);
        await this.hideDice();
        this.view.focusHome = null;
        continue;
      }

      if (this.state.showHighlights) {
        const trail: THREE.Vector3[] = [];
        for (let s = cur + 1; s <= target; s++) {
          trail.push(this.posOf(tk, s));
        }
        this.highlighter.setStyle(this.state.chaalColorMode, this.state.advanceChaalFx, COLORS[pl]);
        this.highlighter.lightCells(trail, 'trail', true, COLORS[pl]);
      }

      await this.hideDice();
      this.view.focusHome = null;

      const gait: 'walk' | 'run' = roll >= 5 ? 'run' : 'walk';
      const stepDur = gait === 'run' ? 0.16 : 0.31;
      const stepH = gait === 'run' ? 0.24 : 0.16;

      this.callbacks.onMessage(
        roll >= 5
          ? `${NAMES[pl]} ka ${tk.name} fast daud kar ${target} par ja raha hai!`
          : `${NAMES[pl]} ka ${tk.name} paidal ${target} par chal raha hai`,
        pl,
      );
      this.view.follow = tk;
      tk.moving = true;
      tk.group.scale.setScalar(1);

      if (gait === 'run') {
        this.audio.playWhoosh();
        if (this.state.showHighlights) {
          this.trailFx.emitBurst(
            tk.group.position.x,
            0.25,
            tk.group.position.z,
            COLORS[pl],
            this.time,
            12,
            1.7,
          );
        }
      }

      for (let s = cur + 1; s <= target; s++) {
        tk.p = s;
        await this.hopTo(
          tk,
          this.posOf(tk, s),
          stepDur,
          stepH,
          s - cur - 1,
          s === 1,
          gait,
          s < target,
        );
      }
      this.highlighter.lightOff();

      const ladder = LADDER_BY_BASE.get(tk.p);
      const snake = SNAKE_BY_HEAD.get(tk.p);
      if (ladder) {
        await this.sleep(220);
        this.audio.playLadderClimb();
        this.callbacks.onMessage(
          `Seedhi! ${NAMES[pl]} ${ladder.from} → ${ladder.to} par chadha!`,
          pl,
        );
        this.audio.say(
          `${nameHi(pl)} को सीढ़ी मिली! ${ladder.from} से ${ladder.to} पर चढ़े`,
          `${nameEn(pl)} climbed a ladder from ${ladder.from} to ${ladder.to}!`,
        );
        await this.climbLadder(tk, this.posOf(tk, ladder.from), this.posOf(tk, ladder.to));
        tk.p = ladder.to;
      } else if (snake) {
        await this.sleep(240);
        this.audio.playSnakeBite();
        this.callbacks.onMessage(
          `Saap ne dasa! ${NAMES[pl]} ${snake.from} → ${snake.to} par phisla!`,
          pl,
        );
        this.audio.say(
          `अरे! ${nameHi(pl)} को साँप ने डसा! ${snake.from} से ${snake.to} पर फिसले`,
          `Oh no! A snake slid ${nameEn(pl)} from ${snake.from} down to ${snake.to}`,
        );
        await this.slideSnake(tk, snake.from, snake.to);
        tk.p = snake.to;
      }

      tk.moving = false;
      this.layout();
      this.emitHud();

      const wonSnakes = tk.p === 100;
      if (!wonSnakes && cur < 50 && tk.p >= 50 && tk.p < 100) {
        this.emitMilestone(
          pl,
          'snakes_halfway',
          'Halfway Hero!',
          `Crossed Square 50 (now on #${tk.p})!`,
          tk.name,
        );
      }
      let snakeOutcome: ReplayOutcome = 'move';
      let snakeSummary = `${NAMES[pl]} rolled ${roll} · Moved ${cur} → ${tk.p}`;
      if (wonSnakes) {
        snakeOutcome = 'win';
        snakeSummary = `${NAMES[pl]} rolled ${roll} · Reached 100 & WON!`;
      } else if (ladder) {
        snakeOutcome = 'ladder';
        snakeSummary = `${NAMES[pl]} rolled ${roll} · Ladder ${ladder.from} → ${ladder.to}`;
      } else if (snake) {
        snakeOutcome = 'snake';
        snakeSummary = `${NAMES[pl]} rolled ${roll} · Snake ${snake.from} → ${snake.to}`;
      }
      this.recordReplayMove(
        {
          turnPlayer: pl,
          dice: roll,
          tokenIdx: tk.idx,
          tokenName: tk.name,
          fromPos: cur,
          toPos: tk.p,
          outcome: snakeOutcome,
          capturedPlayer: null,
          summary: snakeSummary,
        },
        wonSnakes ? pl : null,
      );

      if (wonSnakes) {
        this.view.follow = null;
        await this.declareWin(pl);
        return;
      }

      await this.sleep(360);
      this.view.follow = null;
      await this.sleep(280);

      if (roll === 6) {
        again = true;
        this.audio.playExtraTurn();
        this.callbacks.onMessage(`${NAMES[pl]} ko 6 aaya • Dobara chance!`, pl);
        this.audio.say(`${nameHi(pl)} को छह आया, दोबारा मौका`, `${nameEn(pl)} rolled 6, another turn!`);
        await this.sleep(440);
      }
    }
  }

  private async runGame() {
    try {
      while (!this.state.over && !this.disposed) {
        if (this.state.playerModes[this.state.turn] !== 'off') {
          if (this.state.gameMode === 'snakes') {
            await this.takeSnakesTurn(this.state.turn);
          } else {
            await this.takeTurn(this.state.turn);
          }
        }
        if (this.state.over || this.disposed) break;
        this.state.turn = (this.state.turn + 1) % MAX_PLAYERS;
      }
    } catch (e) {
      if (e !== CANCEL) {
        console.error(e);
      }
    }
  }

  private applyBoardVisibility() {
    const isSnakes = this.state.gameMode === 'snakes';
    this.boardBundle.group.visible = !isSnakes;
    this.snakesBoardBundle.group.visible = isSnakes;
    this.boardBundle.setExtraDocksVisible(
      this.state.playerModes.map((m) => !isSnakes && m !== 'off'),
    );
  }

  public previewGameMode(mode: GameMode) {
    if (this.state.started) return;
    this.state.gameMode = mode;
    this.applyBoardVisibility();
    const isSnakes = mode === 'snakes';
    this.tokens.forEach((t) => {
      t.p = isSnakes ? 0 : -1;
      t.group.visible = isSnakes
        ? t.idx === 0 && this.state.playerModes[t.player] !== 'off'
        : this.state.playerModes[t.player] !== 'off';
    });
    this.layout(true);
    this.emitHud();
  }

  public switchGameMode(mode: GameMode) {
    this.tournament = null;
    this.state.gameMode = mode;
    this.applyBoardVisibility();
    if (this.state.started) {
      this.newGame();
    } else {
      this.previewGameMode(mode);
    }
  }

  public returnToMenu() {
    this.gen++;
    this.tournament = null;
    this.matchMilestones.clear();
    this.matchCaptureCount = 0;
    this.playerCaptureCounts = Array(MAX_PLAYERS).fill(0);
    this.capturedByPairs.clear();
    this.state.started = false;
    this.state.over = false;
    this.state.winner = -1;
    this.highlighter.clear();
    this.trailFx.clear();
    this.confetti.clear();
    this.winExplosion.clear();
    this.view.follow = null;
    this.view.fightFocus = null;
    this.view.focusHome = null;
    if (this.pending) {
      const pr = this.pending.rej;
      this.pending = null;
      pr(CANCEL);
    }
    if (this.pendingRollRej) {
      const rr = this.pendingRollRej;
      this.pendingRoll = null;
      this.pendingRollRej = null;
      rr(CANCEL);
    }
    this.diceBundle.dice.visible = false;
    this.callbacks.onDiceChange('-', false);
    this.previewGameMode(this.state.gameMode);
  }

  public newGame() {
    this.gen++;
    this.matchMilestones.clear();
    this.matchCaptureCount = 0;
    this.playerCaptureCounts = Array(MAX_PLAYERS).fill(0);
    this.capturedByPairs.clear();
    this.assignCharacters();
    this.highlighter.clear();
    this.trailFx.clear();
    this.confetti.clear();
    this.winExplosion.clear();
    this.applyBoardVisibility();
    this.view.focusHome = null;
    this.view.fightFocus = null;
    if (this.pending) {
      const pr = this.pending.rej;
      this.pending = null;
      pr(CANCEL);
    }
    if (this.pendingRollRej) {
      const rr = this.pendingRollRej;
      this.pendingRoll = null;
      this.pendingRollRej = null;
      rr(CANCEL);
    }
    const isSnakes = this.state.gameMode === 'snakes';
    this.tokens.forEach((t) => {
      t.p = isSnakes ? 0 : -1;
      t.moving = false;
      t.selectable = false;
      t.hands.pose = 'idle';
      t.legs.pose = 'idle';
      t.baseMesh.scale.y = 1;
      t.rim.position.y = 0.205;
      t.rig.position.y = 0.21;
      t.group.visible = isSnakes
        ? t.idx === 0 && this.state.playerModes[t.player] !== 'off'
        : this.state.playerModes[t.player] !== 'off';
      t.rig.rotation.set(0, 0, 0);
      t.rig.scale.set(1, 1, 1);
      t.group.rotation.y = 0;
    });
    const firstActive = this.state.playerModes.findIndex((m) => m !== 'off');
    this.state.over = false;
    this.state.winner = -1;
    this.state.turn = firstActive >= 0 ? firstActive : 0;
    this.diceBundle.dice.visible = false;
    this.diceBundle.dice.scale.setScalar(1);
    this.callbacks.onDiceChange('-', false);
    this.view.follow = null;
    this.layout(true);
    this.initReplayRecording();
    this.emitHud();
    this.callbacks.onMessage(
      `${NAMES[this.state.turn]} se ${isSnakes ? 'Saap-Seedhi' : 'Ludo'} shuru`,
      this.state.turn,
    );
    void this.runGame();
  }

  public startGame(
    auto: boolean,
    playerModes?: PlayerMode[],
    gameMode?: GameMode,
  ) {
    if (this.state.started) return;
    this.tournament = null;
    if (gameMode) this.state.gameMode = gameMode;
    this.state.auto = auto;
    this.state.playerModes = Array.from({ length: MAX_PLAYERS }, (_, idx) => {
      if (playerModes) return playerModes[idx] ?? 'off';
      if (idx === 0) return auto ? 'ai' : 'human';
      return idx < 4 ? 'ai' : 'off';
    });
    this.audio.unlock();
    this.state.started = true;
    this.view.az = this.state.gameMode === 'snakes' ? 0 : Math.PI / 4;
    this.view.elev = this.state.gameMode === 'snakes' ? 0.88 : 0.74;
    this.emitHud();
    this.newGame();
  }

  public startMultiplayer(
    playerModes: PlayerMode[],
    gameMode?: GameMode,
  ) {
    this.tournament = null;
    if (gameMode) this.state.gameMode = gameMode;
    this.audio.unlock();
    this.state.auto = false;
    this.state.playerModes = Array.from({ length: MAX_PLAYERS }, (_, idx) => playerModes[idx] ?? 'off');
    this.state.started = true;
    this.view.az = this.state.gameMode === 'snakes' ? 0 : Math.PI / 4;
    this.view.elev = this.state.gameMode === 'snakes' ? 0.88 : 0.74;
    this.emitHud();
    this.newGame();
  }

  private applyTournamentMatchModes(bracket: TournamentBracket) {
    const match = bracket.matches[bracket.currentRoundIndex];
    const modeFor = (pl: number): PlayerMode =>
      bracket.entrants.find((e) => e.playerIndex === pl)?.mode ?? 'ai';
    this.state.playerModes = Array.from({ length: MAX_PLAYERS }, (_, idx) => {
      if (idx === match.playerA || idx === match.playerB) {
        return modeFor(idx);
      }
      return 'off';
    });
  }

  public startTournament(entrantModes: ReadonlyArray<TournamentEntrantMode>) {
    this.state.gameMode = 'ludo';
    this.tournament = createTournamentBracket(entrantModes);
    this.state.auto = false;
    this.applyTournamentMatchModes(this.tournament);
    this.audio.unlock();
    this.state.started = true;
    this.view.az = Math.PI / 4;
    this.view.elev = 0.74;
    this.emitHud();
    this.newGame();
  }

  public advanceTournamentRound() {
    if (!this.tournament?.active || this.tournament.phase !== 'between_rounds') return;
    this.tournament = advanceToNextTournamentRound(this.tournament);
    this.state.gameMode = 'ludo';
    this.state.auto = false;
    this.applyTournamentMatchModes(this.tournament);
    this.audio.unlock();
    this.state.started = true;
    this.emitHud();
    this.newGame();
  }

  public simulateCurrentTournamentRound() {
    if (!this.tournament?.active || this.tournament.phase === 'champion') return;

    const wasBetweenRounds = this.tournament.phase === 'between_rounds';
    if (wasBetweenRounds) {
      this.tournament = advanceToNextTournamentRound(this.tournament);
      this.applyTournamentMatchModes(this.tournament);
    }

    const match = this.tournament.matches[this.tournament.currentRoundIndex];
    if (match.playerA === null || match.playerB === null) return;

    // Cancel any active dice/token awaiters cleanly
    this.gen++;
    if (this.pending) {
      const pr = this.pending.rej;
      this.pending = null;
      pr(CANCEL);
    }
    if (this.pendingRollRej) {
      const rr = this.pendingRollRej;
      this.pendingRoll = null;
      this.pendingRollRej = null;
      rr(CANCEL);
    }
    this.highlighter.clear();
    this.diceBundle.dice.visible = false;
    this.callbacks.onDiceChange('-', false);

    // Weight by token progress if match was underway, otherwise fair 50/50
    let weightA = 1;
    let weightB = 1;
    if (!wasBetweenRounds) {
      const progress = (pl: number) =>
        this.tokens
          .filter((t) => t.player === pl)
          .reduce((acc, t) => acc + (t.p < 0 ? 0 : t.p + 5), 10);
      weightA = progress(match.playerA);
      weightB = progress(match.playerB);
    }
    const winner =
      Math.random() * (weightA + weightB) < weightA ? match.playerA : match.playerB;

    this.state.over = true;
    this.state.winner = winner;
    this.tournament = recordTournamentRoundResult(this.tournament, winner, true);
    this.emitHud();
    this.audio.playWinFanfare();
    this.confetti.trigger(winner);
    this.winExplosion.trigger(winner);
    this.callbacks.onMessage(`${NAMES[winner]} ne ${match.label} jeet liya!`, winner);
    const activePlayers = this.state.playerModes.map((m) => m !== 'off');
    const winnerMode =
      this.tournament.entrants.find((e) => e.playerIndex === winner)?.mode === 'human';
    this.callbacks.onWin(winner, winnerMode, activePlayers);
  }

  public toggleAuto() {
    if (this.state.over) return;
    this.state.auto = !this.state.auto;
    this.emitHud();
    if (this.state.auto && this.pendingRoll) {
      this.pendingRoll();
    }
    if (this.state.auto && this.pending) {
      const p = this.pending;
      p.res(this.aiPick(p.pl, p.roll, p.opts));
    }
  }

  public toggleManualDice() {
    this.state.manualDice = !this.state.manualDice;
    if (!this.state.manualDice && !this.state.hudHidden && this.pendingRoll) {
      this.pendingRoll();
    } else {
      this.emitHud();
    }
  }

  public setHudHiddenMode(hidden: boolean) {
    this.state.hudHidden = hidden;
    if (!hidden && !this.state.manualDice && this.pendingRoll) {
      this.pendingRoll();
    } else {
      this.emitHud();
    }
  }

  public triggerDiceRoll() {
    this.audio.unlock();
    if (this.state.over) return;
    if (this.pendingRoll) {
      this.pendingRoll();
    }
  }

  public setSpeed(mul: number) {
    this.state.speedMul = clamp(mul, 0.75, 2.5);
    this.emitHud();
  }

  public toggleHighlights() {
    this.state.showHighlights = !this.state.showHighlights;
    if (!this.state.showHighlights) {
      this.highlighter.clear();
      this.trailFx.clear();
    }
    this.emitHud();
  }

  public setChaalFx(colorMode: ChaalColorMode, advanceEnabled: boolean) {
    this.state.chaalColorMode = colorMode;
    this.state.advanceChaalFx = advanceEnabled;
    this.highlighter.setStyle(colorMode, advanceEnabled, COLORS[this.state.turn]);
    this.trailFx.setConfig(colorMode, advanceEnabled);
    this.emitHud();
  }

  public setFightAnim(enabled: boolean) {
    this.state.fightAnimOn = enabled;
    this.emitHud();
  }

  public setPlayerFlags(flags: CountryCode[], showFlags = true) {
    this.state.playerFlags = normalizePlayerFlags(flags);
    this.state.showPlayerFlags = showFlags;
    this.tokens.forEach((tk) => {
      const code =
        this.state.playerFlags[tk.player] ??
        DEFAULT_PLAYER_FLAGS[tk.player % DEFAULT_PLAYER_FLAGS.length];
      this.flagPool.setFlagCountry(tk.flag, code);
      tk.flag.root.visible = showFlags;
    });
  }

  public setBoardTheme(theme: BoardThemeDef) {
    this.currentTheme = theme;
    this.scene.background = new THREE.Color(theme.skyHex);
    this.scene.fog = new THREE.Fog(theme.skyHex, 54, 102);
    this.boardBundle.setTheme(theme);
    this.sceneryGarden.applyTheme(theme);
  }

  public setCharacterSkin(skinId: CharacterSkinId) {
    if (this.state.equippedSkin === skinId) return;
    this.state.equippedSkin = skinId;
    this.tokens.forEach((tk) => {
      if (tk.player !== 0 || tk.ci < 0) return;
      const R = this.roster[tk.ci];
      if (!R) return;
      while (tk.slot.children.length) {
        tk.slot.remove(tk.slot.children[0]);
      }
      const model = R.f(COLORS[tk.player]);
      applyCharacterSkinToGroup(model, skinId, this.mf);
      tk.slot.add(model);
    });
  }

  public triggerWinExplosion(winnerIdx = 0) {
    this.winExplosion.trigger(winnerIdx, 1);
  }

  public toggleShadows() {
    if (this.isSoftwareGl) return;
    this.state.shadowsOn = !this.state.shadowsOn;
    this.renderer.shadowMap.enabled = this.state.shadowsOn;
    this.sunLight.castShadow = this.state.shadowsOn;
    this.renderer.shadowMap.needsUpdate = true;
    this.emitHud();
  }

  public setCameraControl(elev?: number, zoomMul?: number) {
    if (typeof elev === 'number') this.view.elev = clamp(elev, 0.6, 1.3);
    if (typeof zoomMul === 'number') this.view.zoomMul = clamp(zoomMul, 0.55, 1.25);
    this.emitHud();
  }

  public setCameraPreset(preset: 'default' | 'top' | 'low') {
    const isSnakes = this.state.gameMode === 'snakes';
    if (preset === 'top') {
      this.view.az = 0;
      this.view.elev = 1.3;
      this.view.zoomMul = 0.95;
    } else if (preset === 'low') {
      this.view.az = isSnakes ? 0.14 : Math.PI / 4 + 0.16;
      this.view.elev = 0.58;
      this.view.zoomMul = 0.88;
    } else {
      this.view.az = isSnakes ? 0 : Math.PI / 4;
      this.view.elev = isSnakes ? 0.88 : 0.74;
      this.view.zoomMul = 1.0;
    }
    this.emitHud();
  }

  public toggleZoom() {
    if (this.state.over) return;
    this.view.zoomOn = !this.view.zoomOn;
    this.emitHud();
  }

  public toggleSound() {
    this.audio.unlock();
    this.audio.soundOn = !this.audio.soundOn;
    if (!this.audio.soundOn) {
      this.audio.stopSpeech();
    }
    this.emitHud();
  }

  public cycleVoice() {
    const next: VoiceLang =
      this.audio.voiceLang === 'off' ? 'hi' : this.audio.voiceLang === 'hi' ? 'en' : 'off';
    this.setVoiceLang(next);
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

  public playTestSfx() {
    this.audio.playTestPreview();
  }

  public setTauntMode(mode: TauntMode) {
    this.audio.setTauntMode(mode);
  }

  public playTestTaunt() {
    this.audio.unlock();
    return this.audio.playTestTaunt();
  }

  public resetView() {
    const isSnakes = this.state.gameMode === 'snakes';
    this.view.az = isSnakes ? 0 : Math.PI / 4;
    this.view.elev = isSnakes ? 0.88 : 0.74;
    this.view.zoomMul = 1;
    this.emitHud();
  }

  public selectTokenByIndex(idx: number) {
    if (!this.pending || this.state.over) return;
    const match = this.pending.opts.find((t) => t.idx === idx);
    if (match) this.pending.res(match);
  }

  public getGameMode(): GameMode {
    return this.state.gameMode;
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
      // Fallback to rAF below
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

    this.runAnims(dt * this.state.speedMul);
    this.updateTokens(dt);
    this.sceneryGarden.update(this.time);
    this.highlighter.update(dt, this.time);
    this.trailFx.update(dt);
    this.confetti.update(dt);
    this.winExplosion.update(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.cam);

    this.scheduleNextFrame();
  };

  public dispose() {
    this.disposed = true;
    this.gen++;
    if (this.pending) {
      const pr = this.pending.rej;
      this.pending = null;
      pr(CANCEL);
    }
    if (this.pendingRollRej) {
      const rr = this.pendingRollRej;
      this.pendingRoll = null;
      this.pendingRollRej = null;
      rr(CANCEL);
    }
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.timeoutId !== null) clearTimeout(this.timeoutId);

    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('wheel', this.onWheel);

    this.audio.dispose();
    this.boardBundle.dispose();
    this.snakesBoardBundle.dispose();
    this.sceneryGarden.dispose();
    this.diceBundle.dispose();
    this.highlighter.dispose();
    this.trailFx.dispose();
    this.confetti.dispose();
    this.winExplosion.dispose();
    this.handPool.dispose();
    this.flagPool.dispose();
    this.tokenBaseGeos.forEach((g) => g.dispose());
    this.tokenBaseMats.forEach((m) => m.dispose());
    this.mf.disposeAll();
    this.envTex.dispose();
    this.renderer.dispose();

    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
