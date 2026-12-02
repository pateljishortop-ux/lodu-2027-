import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AudioController, SfxPack, VoiceLang } from './audio';
import {
  ChessColor,
  ChessMove,
  ChessPiece,
  ChessState,
  ChessStatus,
  PieceType,
  applyChessMove,
  createInitialChessState,
  findKing,
  getChessStatus,
  getLegalMovesForSquare,
  pickBestChessMove,
} from './chessLogic';
import { ConfettiSystem } from './confetti';
import { MeshFactory } from './materials';

const CELL = 1.65;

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

export type ChessPlayMode = 'ai' | 'pvp' | 'auto';

export interface ChessHudSnapshot {
  started: boolean;
  over: boolean;
  turn: ChessColor;
  status: ChessStatus;
  winner: ChessColor | 'draw' | null;
  playMode: ChessPlayMode;
  soundOn: boolean;
  voiceLang: VoiceLang;
  sfxPack: SfxPack;
  volume: number;
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  moveCount: number;
  canUndo: boolean;
}

export interface ChessCallbacks {
  onHudChange: (snapshot: ChessHudSnapshot) => void;
  onMessage: (text: string, color: ChessColor | null) => void;
  onWin: (winner: ChessColor | 'draw', isHuman: boolean) => void;
  onWebGLError: (message: string) => void;
}

function sqToWorld(r: number, c: number): [number, number] {
  return [(c - 3.5) * CELL, (r - 3.5) * CELL];
}

function drawChessBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const N = 1536;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const g = cv.getContext('2d')!;

  g.fillStyle = '#251a14';
  g.fillRect(0, 0, N, N);

  const margin = 96;
  const boardSpan = N - margin * 2;
  const sqPx = boardSpan / 8;

  // Inner brass trim
  g.strokeStyle = '#d4a64a';
  g.lineWidth = 6;
  g.strokeRect(margin - 10, margin - 10, boardSpan + 20, boardSpan + 20);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const light = (r + c) % 2 === 0;
      g.fillStyle = light ? '#f2e8d5' : '#4a3529';
      g.fillRect(margin + c * sqPx, margin + r * sqPx, sqPx, sqPx);
    }
  }

  // Coordinate labels A-H, 1-8
  g.fillStyle = '#e6c989';
  g.font = '700 32px Nunito, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const files = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  for (let i = 0; i < 8; i++) {
    const cx = margin + (i + 0.5) * sqPx;
    const cy = margin + (i + 0.5) * sqPx;
    g.fillText(files[i], cx, N - margin * 0.45);
    g.fillText(files[i], cx, margin * 0.45);
    g.fillText(String(8 - i), margin * 0.45, cy);
    g.fillText(String(8 - i), N - margin * 0.45, cy);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export class ChessEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: ChessCallbacks;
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

  private readonly pieceMeshes = new Map<number, THREE.Group>();
  private readonly boardHits: THREE.Mesh[] = [];
  private readonly highlightMeshes: THREE.Mesh[] = [];
  private readonly checkRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly selectRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly whiteMat: THREE.MeshPhysicalMaterial;
  private readonly blackMat: THREE.MeshPhysicalMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;

  private chessState: ChessState = createInitialChessState();
  private history: Array<{
    state: ChessState;
    capW: PieceType[];
    capB: PieceType[];
  }> = [];
  private capturedByWhite: PieceType[] = [];
  private capturedByBlack: PieceType[] = [];

  private started = false;
  private over = false;
  private playMode: ChessPlayMode = 'ai';
  private selectedSq: { r: number; c: number } | null = null;
  private legalMoves: ChessMove[] = [];
  private animating = false;
  private winner: ChessColor | 'draw' | null = null;

  private W = 1;
  private H = 1;
  private time = 0;
  private disposed = false;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTime: number | null = null;
  private aiTimerId: number | null = null;

  private viewAz = 0;
  private viewElev = 0.86;
  private viewZoom = 1;
  private curAz = 0;
  private curElev = 0.86;
  private curDist = 30;

  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly ptrs = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private pinch0 = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: ChessCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.coarse = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);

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
    this.canvas.setAttribute('aria-label', '3D Chess board');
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
    this.scene.fog = new THREE.Fog(0x111830, 52, 98);

    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 250);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envTex = pmrem.fromScene(envScene).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.4;
    envScene.dispose();
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x263258, 1.05));
    const sun = new THREE.DirectionalLight(0xfffaf0, 1.7);
    sun.position.set(8, 18, 9);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(this.coarse ? 1024 : 2048, this.coarse ? 1024 : 2048);
    const sc = sun.shadow.camera;
    sc.left = -11;
    sc.right = 11;
    sc.top = 11;
    sc.bottom = -11;
    sc.near = 4;
    sc.far = 45;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xa8c8ff, 0.65);
    fill.position.set(-10, 9, -8);
    this.scene.add(fill);

    this.mf = new MeshFactory(this.coarse || this.isSoftwareGl);
    this.confetti = new ConfettiSystem(this.scene);

    this.whiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f1e3,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.45,
    });
    this.blackMat = new THREE.MeshPhysicalMaterial({
      color: 0x262e47,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.78,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.55,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c542,
      roughness: 0.28,
      metalness: 0.72,
      envMapIntensity: 0.6,
    });
    this.disposables.push(this.whiteMat, this.blackMat, this.goldMat);

    this.buildBoard();

    const ringGeo = new THREE.RingGeometry(0.56, 0.72, 32);
    const selMat = new THREE.MeshBasicMaterial({
      color: 0x19d3ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const chkMat = new THREE.MeshBasicMaterial({
      color: 0xff3b5c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.disposables.push(ringGeo, selMat, chkMat);

    this.selectRing = new THREE.Mesh(ringGeo, selMat);
    this.selectRing.rotation.x = -Math.PI / 2;
    this.selectRing.position.y = 0.025;
    this.selectRing.visible = false;
    this.scene.add(this.selectRing);

    this.checkRing = new THREE.Mesh(ringGeo, chkMat);
    this.checkRing.rotation.x = -Math.PI / 2;
    this.checkRing.position.y = 0.022;
    this.checkRing.visible = false;
    this.scene.add(this.checkRing);

    this.syncPiecesFromState(true);
    this.resize();
    this.attachEvents();
    this.emitHud();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cam);
    }

    this.scheduleNextFrame();
  }

  private buildBoard() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundGeo = new THREE.CircleGeometry(70, 64);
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
    this.disposables.push(groundGeo, groundMat);

    const trayGeo = new RoundedBoxGeometry(16.6, 0.72, 16.6, 5, 0.36);
    const trayMat = this.mf.mat(0x1b2442, { roughness: 0.4, metalness: 0.14 });
    const tray = new THREE.Mesh(trayGeo, trayMat);
    tray.position.y = -0.38;
    tray.receiveShadow = true;
    tray.castShadow = true;
    this.scene.add(tray);
    this.disposables.push(trayGeo);

    const tex = drawChessBoardTexture(maxAniso);
    const topGeo = new THREE.PlaneGeometry(15.2, 15.2);
    const topMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.56,
      metalness: 0.04,
      envMapIntensity: 0.25,
    });
    const top = new THREE.Mesh(topGeo, topMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.002;
    top.receiveShadow = true;
    this.scene.add(top);
    this.disposables.push(tex, topGeo, topMat);

    const hitGeo = new THREE.PlaneGeometry(CELL, CELL);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const dotGeo = new THREE.CircleGeometry(0.24, 24);
    const capRingGeo = new THREE.RingGeometry(0.48, 0.65, 28);
    this.disposables.push(hitGeo, hitMat, dotGeo, capRingGeo);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const [wx, wz] = sqToWorld(r, c);
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.rotation.x = -Math.PI / 2;
        hit.position.set(wx, 0.01, wz);
        hit.userData.sq = { r, c };
        this.scene.add(hit);
        this.boardHits.push(hit);

        const hlMat = new THREE.MeshBasicMaterial({
          color: 0x16c768,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        this.disposables.push(hlMat);
        const hl = new THREE.Mesh(dotGeo, hlMat);
        hl.rotation.x = -Math.PI / 2;
        hl.position.set(wx, 0.022, wz);
        hl.visible = false;
        hl.userData = { r, c, dotGeo, capRingGeo };
        this.scene.add(hl);
        this.highlightMeshes.push(hl);
      }
    }
  }

  private createPieceMesh(piece: ChessPiece): THREE.Group {
    const g = new THREE.Group();
    const mat = piece.color === 'w' ? this.whiteMat : this.blackMat;
    const isLight = piece.color === 'w';

    // Base pedestal lathe profile tailored per piece height
    const scaleH =
      piece.type === 'K'
        ? 1.32
        : piece.type === 'Q'
          ? 1.22
          : piece.type === 'B'
            ? 1.06
            : piece.type === 'R'
              ? 0.96
              : piece.type === 'N'
                ? 0.98
                : 0.82;

    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.48, 0.06),
      new THREE.Vector2(0.42, 0.14),
      new THREE.Vector2(0.32, 0.24),
      new THREE.Vector2(0.22, 0.52 * scaleH),
      new THREE.Vector2(0.19, 0.86 * scaleH),
      new THREE.Vector2(0.28, 0.96 * scaleH),
      new THREE.Vector2(0.22, 1.04 * scaleH),
      new THREE.Vector2(0, 1.04 * scaleH),
    ];
    const bodyGeo = new THREE.LatheGeometry(pts, 24);
    this.disposables.push(bodyGeo);
    const body = new THREE.Mesh(bodyGeo, mat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Gold collar trim ring
    const trimGeo = new THREE.TorusGeometry(0.24, 0.025, 8, 24);
    this.disposables.push(trimGeo);
    const trim = new THREE.Mesh(trimGeo, this.goldMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.94 * scaleH;
    g.add(trim);

    const topY = 1.04 * scaleH;

    if (piece.type === 'P') {
      const orbGeo = new THREE.SphereGeometry(0.24, 18, 14);
      this.disposables.push(orbGeo);
      const orb = new THREE.Mesh(orbGeo, mat);
      orb.position.y = topY + 0.17;
      orb.castShadow = true;
      g.add(orb);
    } else if (piece.type === 'R') {
      const turretGeo = new THREE.CylinderGeometry(0.3, 0.27, 0.26, 20);
      const merlonGeo = new THREE.BoxGeometry(0.13, 0.14, 0.13);
      this.disposables.push(turretGeo, merlonGeo);
      const turret = new THREE.Mesh(turretGeo, mat);
      turret.position.y = topY + 0.12;
      turret.castShadow = true;
      g.add(turret);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const m = new THREE.Mesh(merlonGeo, mat);
        m.position.set(Math.cos(a) * 0.21, topY + 0.29, Math.sin(a) * 0.21);
        m.rotation.y = a;
        m.castShadow = true;
        g.add(m);
      }
    } else if (piece.type === 'B') {
      const mitreGeo = new THREE.SphereGeometry(0.24, 16, 14);
      const finialGeo = new THREE.SphereGeometry(0.08, 12, 10);
      this.disposables.push(mitreGeo, finialGeo);
      const mitre = new THREE.Mesh(mitreGeo, mat);
      mitre.scale.set(0.92, 1.35, 0.92);
      mitre.position.y = topY + 0.24;
      mitre.castShadow = true;
      g.add(mitre);
      const fin = new THREE.Mesh(finialGeo, this.goldMat);
      fin.position.y = topY + 0.56;
      g.add(fin);
    } else if (piece.type === 'N') {
      const neckGeo = new THREE.BoxGeometry(0.26, 0.44, 0.32);
      const headGeo = new THREE.BoxGeometry(0.24, 0.24, 0.46);
      const earGeo = new THREE.ConeGeometry(0.06, 0.16, 8);
      this.disposables.push(neckGeo, headGeo, earGeo);

      const horseGroup = new THREE.Group();
      horseGroup.position.y = topY + 0.15;
      horseGroup.rotation.y = isLight ? Math.PI : 0;

      const neck = new THREE.Mesh(neckGeo, mat);
      neck.rotation.x = -0.25;
      neck.castShadow = true;
      horseGroup.add(neck);

      const head = new THREE.Mesh(headGeo, mat);
      head.position.set(0, 0.22, 0.12);
      head.rotation.x = 0.25;
      head.castShadow = true;
      horseGroup.add(head);

      [-0.08, 0.08].forEach((ex) => {
        const ear = new THREE.Mesh(earGeo, mat);
        ear.position.set(ex, 0.39, -0.02);
        horseGroup.add(ear);
      });
      g.add(horseGroup);
    } else if (piece.type === 'Q') {
      const crownGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.24, 16);
      const orbGeo = new THREE.SphereGeometry(0.11, 12, 10);
      this.disposables.push(crownGeo, orbGeo);
      const crown = new THREE.Mesh(crownGeo, this.goldMat);
      crown.position.y = topY + 0.12;
      crown.castShadow = true;
      g.add(crown);
      const orb = new THREE.Mesh(orbGeo, mat);
      orb.position.y = topY + 0.31;
      g.add(orb);
    } else if (piece.type === 'K') {
      const crownGeo = new THREE.CylinderGeometry(0.3, 0.24, 0.22, 16);
      const crossVGeo = new THREE.BoxGeometry(0.08, 0.3, 0.08);
      const crossHGeo = new THREE.BoxGeometry(0.24, 0.08, 0.08);
      this.disposables.push(crownGeo, crossVGeo, crossHGeo);
      const crown = new THREE.Mesh(crownGeo, mat);
      crown.position.y = topY + 0.11;
      crown.castShadow = true;
      g.add(crown);
      const cvMesh = new THREE.Mesh(crossVGeo, this.goldMat);
      cvMesh.position.y = topY + 0.37;
      g.add(cvMesh);
      const chMesh = new THREE.Mesh(crossHGeo, this.goldMat);
      chMesh.position.y = topY + 0.41;
      g.add(chMesh);
    }

    return g;
  }

  private syncPiecesFromState(instant = false) {
    const aliveIds = new Set<number>();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.chessState.board[r][c];
        if (!p) continue;
        aliveIds.add(p.id);

        let mesh = this.pieceMeshes.get(p.id);
        if (!mesh || mesh.userData.type !== p.type) {
          if (mesh) this.scene.remove(mesh);
          mesh = this.createPieceMesh(p);
          mesh.userData.type = p.type;
          this.scene.add(mesh);
          this.pieceMeshes.set(p.id, mesh);
        }

        const [wx, wz] = sqToWorld(r, c);
        if (instant) {
          mesh.position.set(wx, 0, wz);
        } else {
          mesh.userData.targetX = wx;
          mesh.userData.targetZ = wz;
        }
      }
    }

    for (const [id, mesh] of this.pieceMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(mesh);
        this.pieceMeshes.delete(id);
      }
    }

    // Check highlight ring
    const status = getChessStatus(this.chessState);
    if (status === 'check' || status === 'checkmate') {
      const k = findKing(this.chessState.board, this.chessState.turn);
      if (k) {
        const [kx, kz] = sqToWorld(k.r, k.c);
        this.checkRing.position.set(kx, 0.022, kz);
        this.checkRing.visible = true;
      } else {
        this.checkRing.visible = false;
      }
    } else {
      this.checkRing.visible = false;
    }
  }

  private clearHighlights() {
    this.selectRing.visible = false;
    this.highlightMeshes.forEach((h) => {
      h.visible = false;
    });
  }

  private showLegalHighlights(r: number, c: number, moves: ChessMove[]) {
    const [sx, sz] = sqToWorld(r, c);
    this.selectRing.position.set(sx, 0.025, sz);
    this.selectRing.visible = true;

    const moveMap = new Map<string, ChessMove>();
    moves.forEach((m) => moveMap.set(`${m.toR},${m.toC}`, m));

    this.highlightMeshes.forEach((h) => {
      const key = `${h.userData.r},${h.userData.c}`;
      const mv = moveMap.get(key);
      if (mv) {
        h.geometry = mv.capture ? h.userData.capRingGeo : h.userData.dotGeo;
        (h.material as THREE.MeshBasicMaterial).color.setHex(
          mv.capture ? 0xff3b5c : 0x16c768,
        );
        h.visible = true;
      } else {
        h.visible = false;
      }
    });
  }

  private async executeMove(mv: ChessMove) {
    if (this.animating || this.over) return;
    this.animating = true;
    this.clearHighlights();

    const movingPiece = this.chessState.board[mv.fromR][mv.fromC];
    const targetPiece = this.chessState.board[mv.toR][mv.toC];

    this.history.push({
      state: this.chessState,
      capW: [...this.capturedByWhite],
      capB: [...this.capturedByBlack],
    });

    if (targetPiece) {
      if (movingPiece?.color === 'w') this.capturedByWhite.push(targetPiece.type);
      else this.capturedByBlack.push(targetPiece.type);
    } else if (mv.enPassant) {
      if (movingPiece?.color === 'w') this.capturedByWhite.push('P');
      else this.capturedByBlack.push('P');
    }

    const mesh = movingPiece ? this.pieceMeshes.get(movingPiece.id) : undefined;
    const [x0, z0] = sqToWorld(mv.fromR, mv.fromC);
    const [x1, z1] = sqToWorld(mv.toR, mv.toC);

    if (mv.capture) this.audio.playCapture();
    else this.audio.playHop(movingPiece?.type === 'N' ? 3 : 1);

    if (mesh) {
      const dur = 0.28;
      let t = 0;
      const hopH = movingPiece?.type === 'N' ? 1.15 : 0.45;
      await new Promise<void>((resolve) => {
        const step = () => {
          if (this.disposed) {
            resolve();
            return;
          }
          t += 0.016;
          const p = Math.min(1, t / dur);
          const ep = 1 - Math.pow(1 - p, 2);
          mesh.position.set(
            x0 + (x1 - x0) * ep,
            hopH * 4 * p * (1 - p),
            z0 + (z1 - z0) * ep,
          );
          if (p >= 1) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }

    this.chessState = applyChessMove(this.chessState, mv);
    this.selectedSq = null;
    this.legalMoves = [];
    this.syncPiecesFromState(true);
    this.animating = false;

    const status = getChessStatus(this.chessState);
    if (status === 'checkmate') {
      const winColor: ChessColor = this.chessState.turn === 'w' ? 'b' : 'w';
      this.over = true;
      this.winner = winColor;
      this.audio.playWinFanfare();
      this.confetti.trigger(winColor === 'w' ? 0 : 3);
      const label = winColor === 'w' ? 'White' : 'Black';
      this.callbacks.onMessage(`Checkmate! ${label} jeet gaya!`, winColor);
      this.audio.say(
        `शह और मात! ${winColor === 'w' ? 'सफ़ेद' : 'काला'} जीत गया`,
        `Checkmate! ${label} wins!`,
      );
      this.emitHud();
      this.callbacks.onWin(winColor, this.playMode !== 'auto' && (this.playMode === 'pvp' || winColor === 'w'));
      return;
    }

    if (status === 'stalemate' || status === 'draw') {
      this.over = true;
      this.winner = 'draw';
      this.audio.playNoMove();
      this.callbacks.onMessage('Match Draw!', null);
      this.emitHud();
      this.callbacks.onWin('draw', false);
      return;
    }

    if (status === 'check') {
      this.audio.playSafeStar();
      this.callbacks.onMessage(
        `Check! ${this.chessState.turn === 'w' ? 'White' : 'Black'} King khatre mein`,
        this.chessState.turn,
      );
    } else {
      this.callbacks.onMessage(
        `${this.chessState.turn === 'w' ? 'White' : 'Black'} ki baari`,
        this.chessState.turn,
      );
    }

    this.emitHud();
    this.maybeTriggerAi();
  }

  private maybeTriggerAi() {
    if (this.over || !this.started || this.disposed) return;
    const isAiTurn =
      this.playMode === 'auto' ||
      (this.playMode === 'ai' && this.chessState.turn === 'b');
    if (!isAiTurn) return;

    if (this.aiTimerId !== null) clearTimeout(this.aiTimerId);
    this.aiTimerId = window.setTimeout(() => {
      if (this.disposed || this.over || !this.started) return;
      const mv = pickBestChessMove(this.chessState, 2);
      if (mv) void this.executeMove(mv);
    }, this.playMode === 'auto' ? 420 : 340);
  }

  private handleTap(e: PointerEvent) {
    if (!this.started || this.over || this.animating) return;
    if (this.playMode === 'auto') return;
    if (this.playMode === 'ai' && this.chessState.turn === 'b') return;

    const rc = this.canvas.getBoundingClientRect();
    this.ndc.set(
      ((e.clientX - rc.left) / rc.width) * 2 - 1,
      -((e.clientY - rc.top) / rc.height) * 2 + 1,
    );
    this.ray.setFromCamera(this.ndc, this.cam);
    const hits = this.ray.intersectObjects(this.boardHits, false);
    if (!hits.length) return;

    const sq = hits[0].object.userData.sq as { r: number; c: number } | undefined;
    if (!sq) return;

    // Check if tapping a legal move destination
    if (this.selectedSq) {
      const mv = this.legalMoves.find((m) => m.toR === sq.r && m.toC === sq.c);
      if (mv) {
        void this.executeMove(mv);
        return;
      }
    }

    const clickedPiece = this.chessState.board[sq.r][sq.c];
    if (clickedPiece && clickedPiece.color === this.chessState.turn) {
      this.selectedSq = sq;
      this.legalMoves = getLegalMovesForSquare(this.chessState, sq.r, sq.c);
      this.audio.playUiTap();
      this.showLegalHighlights(sq.r, sq.c, this.legalMoves);
    } else {
      this.selectedSq = null;
      this.legalMoves = [];
      this.clearHighlights();
    }
  }

  public startGame(playMode: ChessPlayMode = 'ai') {
    this.audio.unlock();
    this.playMode = playMode;
    this.started = true;
    this.newGame();
  }

  public returnToMenu() {
    if (this.aiTimerId !== null) clearTimeout(this.aiTimerId);
    this.started = false;
    this.newGame();
  }

  public newGame() {
    if (this.aiTimerId !== null) clearTimeout(this.aiTimerId);
    this.confetti.clear();
    this.chessState = createInitialChessState();
    this.history = [];
    this.capturedByWhite = [];
    this.capturedByBlack = [];
    this.selectedSq = null;
    this.legalMoves = [];
    this.animating = false;
    this.over = false;
    this.winner = null;
    this.clearHighlights();
    this.syncPiecesFromState(true);
    this.emitHud();
    this.callbacks.onMessage('White se Chess shuru', 'w');
    this.maybeTriggerAi();
  }

  public undoMove() {
    if (this.animating || !this.history.length || this.over) return;
    if (this.aiTimerId !== null) clearTimeout(this.aiTimerId);

    // If vs AI and it's white's turn, pop 2 plies (AI + Human)
    const stepsBack =
      this.playMode === 'ai' && this.chessState.turn === 'w' && this.history.length >= 2 ? 2 : 1;
    let snap = this.history.pop()!;
    if (stepsBack === 2 && this.history.length > 0) {
      snap = this.history.pop()!;
    }
    this.chessState = snap.state;
    this.capturedByWhite = snap.capW;
    this.capturedByBlack = snap.capB;
    this.selectedSq = null;
    this.legalMoves = [];
    this.clearHighlights();
    this.syncPiecesFromState(true);
    this.emitHud();
    this.callbacks.onMessage(
      `${this.chessState.turn === 'w' ? 'White' : 'Black'} ki baari`,
      this.chessState.turn,
    );
  }

  public resetView() {
    this.viewAz = this.playMode === 'pvp' && this.chessState.turn === 'b' ? Math.PI : 0;
    this.viewElev = 0.86;
    this.viewZoom = 1;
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
      turn: this.chessState.turn,
      status: getChessStatus(this.chessState),
      winner: this.winner,
      playMode: this.playMode,
      soundOn: this.audio.soundOn,
      voiceLang: this.audio.voiceLang,
      sfxPack: this.audio.sfxPack,
      volume: this.audio.volume,
      capturedByWhite: [...this.capturedByWhite],
      capturedByBlack: [...this.capturedByBlack],
      moveCount: this.chessState.fullMoves,
      canUndo: this.history.length > 0 && !this.over && this.playMode !== 'auto',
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
      // Ignore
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
      if (this.started) {
        this.viewAz -= dx * 0.006;
        this.viewElev = clamp(this.viewElev + dy * 0.004, 0.55, 1.32);
      }
    } else if (this.ptrs.size === 2) {
      const d = this.pdist();
      this.viewZoom = clamp((this.viewZoom * this.pinch0) / d, 0.65, 1.3);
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
    this.viewZoom = clamp(this.viewZoom * Math.exp(e.deltaY * 0.001), 0.65, 1.3);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLError('Graphics ruk gayi. Page dobara kholo.');
  };

  private attachEvents() {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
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

    if (!this.started) {
      this.viewAz = Math.sin(this.time * 0.2) * 0.32;
    }

    const tanH = Math.tan((this.cam.fov * Math.PI) / 360);
    const aspect = this.W / this.H;
    const span = Math.abs(Math.cos(this.viewAz)) + Math.abs(Math.sin(this.viewAz));
    const needV = (8.8 * span * Math.sin(this.viewElev) + 2.2) / tanH;
    const needH = (9.2 * span) / (tanH * aspect);
    const targetDist = Math.max(needV, needH) * 1.04 * this.viewZoom;

    const k = 1 - Math.exp(-dt * 8);
    this.curAz += (this.viewAz - this.curAz) * k;
    this.curElev += (this.viewElev - this.curElev) * k;
    this.curDist += (targetDist - this.curDist) * k;

    const ce = Math.cos(this.curElev);
    this.cam.position.set(
      this.curDist * ce * Math.sin(this.curAz),
      this.curDist * Math.sin(this.curElev),
      this.curDist * ce * Math.cos(this.curAz),
    );
    this.cam.lookAt(0, 0.2, 0);

    if (this.checkRing.visible) {
      this.checkRing.scale.setScalar(1 + 0.1 * Math.sin(this.time * 7));
    }
    if (this.selectRing.visible) {
      this.selectRing.scale.setScalar(1 + 0.06 * Math.sin(this.time * 5));
    }

    this.confetti.update(dt);
    this.renderer.render(this.scene, this.cam);
    this.scheduleNextFrame();
  };

  public dispose() {
    this.disposed = true;
    if (this.aiTimerId !== null) clearTimeout(this.aiTimerId);
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.timeoutId !== null) clearTimeout(this.timeoutId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('wheel', this.onWheel);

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
