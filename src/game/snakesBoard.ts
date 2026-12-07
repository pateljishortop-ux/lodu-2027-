import * as THREE from 'three';
import { MeshFactory } from './materials';
import {
  LADDER_BY_BASE,
  LADDERS,
  SNAKE_BY_HEAD,
  SNAKE_CELL_SIZE,
  SNAKES,
  SnakeDef,
  squareToRowCol,
  squareToWorldXZ,
} from './snakesConstants';

const TILE_PALETTE = ['#fff9ee', '#e6f4ff', '#ffe9ef', '#e7fcef', '#fff0d6'] as const;

function makeSnakeSkinTexture(
  bodyHex: number,
  stripeHex: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const g = cv.getContext('2d')!;
  const bodyCss = `#${new THREE.Color(bodyHex).getHexString()}`;
  const stripeCss = `#${new THREE.Color(stripeHex).getHexString()}`;

  g.fillStyle = bodyCss;
  g.fillRect(0, 0, 256, 64);

  g.fillStyle = stripeCss;
  for (let x = 0; x < 256; x += 32) {
    g.beginPath();
    g.ellipse(x + 12, 32, 8, 22, 0.35, 0, Math.PI * 2);
    g.fill();
  }

  // Subtle scale highlight sheen along top ridge
  const sheen = g.createLinearGradient(0, 0, 0, 64);
  sheen.addColorStop(0, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, 256, 64);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawSnakesBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const N = 2048;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const g = cv.getContext('2d')!;

  const worldToPx = (w: number) => ((w + 8) / 16) * N;
  const cellPx = (SNAKE_CELL_SIZE / 16) * N;

  function rr(x: number, y: number, w: number, h: number, r: number) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // Warm pearl outer border matching Ludo board
  g.fillStyle = '#e7edf9';
  g.fillRect(0, 0, N, N);
  g.fillStyle = '#f6f8ff';
  rr(N * 0.025, N * 0.025, N * 0.95, N * 0.95, 34);
  g.fill();

  // Subtle decorative outer frame around the 10x10 grid
  const gridOriginPx = worldToPx(-5 * SNAKE_CELL_SIZE);
  const gridSpanPx = 10 * cellPx;
  g.fillStyle = '#d7e1f4';
  rr(gridOriginPx - 14, gridOriginPx - 14, gridSpanPx + 28, gridSpanPx + 28, 22);
  g.fill();

  // Draw 100 numbered squares
  for (let sq = 1; sq <= 100; sq++) {
    const { row, col } = squareToRowCol(sq);
    const [wx, wz] = squareToWorldXZ(sq);
    const cx = worldToPx(wx);
    const cy = worldToPx(wz);
    const x0 = cx - cellPx / 2 + 4;
    const y0 = cy - cellPx / 2 + 4;
    const w = cellPx - 8;
    const h = cellPx - 8;

    const hasLadder = LADDER_BY_BASE.has(sq);
    const hasSnake = SNAKE_BY_HEAD.has(sq);

    let fill: string = TILE_PALETTE[(row * 3 + col) % TILE_PALETTE.length];
    let stroke = '#cfd8ec';
    if (sq === 100) {
      fill = '#ffd166';
      stroke = '#d69700';
    } else if (sq === 1) {
      fill = '#d9fbe6';
      stroke = '#16c768';
    } else if (hasLadder) {
      fill = '#e8f9ee';
      stroke = '#56c786';
    } else if (hasSnake) {
      fill = '#ffe8ed';
      stroke = '#f2728b';
    }

    g.fillStyle = fill;
    rr(x0, y0, w, h, 14);
    g.fill();
    g.lineWidth = sq === 100 || sq === 1 ? 5 : 2.5;
    g.strokeStyle = stroke;
    g.stroke();

    // Square number in crisp top-left / centered layout
    g.fillStyle = sq === 100 ? '#5c3b00' : '#1e2749';
    g.font = sq === 100 ? '900 48px Nunito, sans-serif' : '800 38px Nunito, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(String(sq), x0 + 13, y0 + 10);

    // Subtle badge on Start (1) and Finish (100)
    if (sq === 1) {
      g.fillStyle = '#0e8f48';
      g.font = '800 22px Nunito, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('START', cx, y0 + h - 10);
    } else if (sq === 100) {
      g.fillStyle = '#7a4d00';
      g.font = '900 22px Nunito, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('WIN ★', cx, y0 + h - 10);
    } else if (hasLadder) {
      g.fillStyle = '#15803d';
      g.font = '800 22px Nunito, sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.fillText('▲', x0 + w - 12, y0 + h - 8);
    } else if (hasSnake) {
      g.fillStyle = '#be123c';
      g.font = '800 22px Nunito, sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.fillText('▼', x0 + w - 12, y0 + h - 8);
    }

    // Subtle row-turn arrow on multiples of 10 (except 100)
    if (sq % 10 === 0 && sq < 100) {
      g.fillStyle = 'rgba(30, 39, 73, 0.34)';
      g.font = '900 24px Nunito, sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'top';
      g.fillText('↑', x0 + w - 12, y0 + 10);
    }
  }

  // Staging apron dots along bottom edge for up to 10 players
  for (let p = 0; p < 10; p++) {
    const [wx, wz] = squareToWorldXZ(0, p);
    const px = worldToPx(wx);
    const py = worldToPx(wz);
    g.beginPath();
    g.arc(px, py, 24, 0, Math.PI * 2);
    g.fillStyle = '#dde6f8';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#9aa9ce';
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildSnakeCurve(def: SnakeDef): THREE.CatmullRomCurve3 {
  const [hx, hz] = squareToWorldXZ(def.from);
  const [tx, tz] = squareToWorldXZ(def.to);
  const dx = tx - hx;
  const dz = tz - hz;
  const len = Math.hypot(dx, dz) || 1;
  // Perpendicular vector for sinuous S-curve
  const px = -dz / len;
  const pz = dx / len;

  const pts: THREE.Vector3[] = [];
  const segs = 6;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const env = Math.sin(t * Math.PI);
    const wave = Math.sin(t * Math.PI * 2.5) * def.bend * env;
    const x = hx + dx * t + px * wave;
    const z = hz + dz * t + pz * wave;
    const y = 0.12 + 0.06 * Math.sin(t * Math.PI);
    pts.push(new THREE.Vector3(x, y, z));
  }
  return new THREE.CatmullRomCurve3(pts);
}

export interface SnakesBoardBundle {
  group: THREE.Group;
  snakeCurves: Map<number, THREE.CatmullRomCurve3>;
  dispose: () => void;
}

export function createSnakesBoard(
  scene: THREE.Scene,
  mf: MeshFactory,
  maxAnisotropy: number,
): SnakesBoardBundle {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const disposables: Array<{ dispose: () => void }> = [];
  const snakeCurves = new Map<number, THREE.CatmullRomCurve3>();

  // Top board surface plane (matching 16x16 Ludo tray size)
  const tex = drawSnakesBoardTexture(maxAnisotropy);
  const planeGeo = new THREE.PlaneGeometry(16, 16);
  const planeMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.18,
  });
  const plane = new THREE.Mesh(planeGeo, planeMat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.004;
  plane.receiveShadow = true;
  group.add(plane);
  disposables.push(tex, planeGeo, planeMat);

  // Subtle golden crown emblem on Square 100
  const [c100x, c100z] = squareToWorldXZ(100);
  const crownGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.035, 24);
  const crownMat = mf.mat(0xf5c84c, { roughness: 0.25, metalness: 0.72, envMapIntensity: 0.65 });
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.position.set(c100x, 0.022, c100z + 0.2);
  crown.receiveShadow = true;
  group.add(crown);
  disposables.push(crownGeo);

  // Build 3D wooden ladders
  const capGeo = new THREE.SphereGeometry(0.058, 10, 8);
  const eyeWhiteGeo = new THREE.SphereGeometry(0.052, 10, 8);
  const pupilGeo = new THREE.SphereGeometry(0.026, 8, 8);
  const eyeWhiteMat = mf.mat(0xffffff, { roughness: 0.15, metalness: 0.05 });
  const pupilMat = mf.mat(0x111626, { roughness: 0.15, metalness: 0.1 });
  const tongueMat = mf.mat(0xff2e55, { roughness: 0.35 });
  disposables.push(capGeo, eyeWhiteGeo, pupilGeo);

  LADDERS.forEach((lad) => {
    const [x0, z0] = squareToWorldXZ(lad.from);
    const [x1, z1] = squareToWorldXZ(lad.to);
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const ladGroup = new THREE.Group();
    ladGroup.position.set((x0 + x1) / 2, 0.065, (z0 + z1) / 2);
    ladGroup.rotation.y = angle;

    const railMat = mf.mat(lad.woodColor, { roughness: 0.48, metalness: 0.06, envMapIntensity: 0.3 });
    const rungMat = mf.mat(lad.rungColor, { roughness: 0.42, metalness: 0.08, envMapIntensity: 0.3 });

    const railGeo = new THREE.CylinderGeometry(0.052, 0.052, len, 10);
    railGeo.rotateX(Math.PI / 2);
    disposables.push(railGeo);

    const halfW = 0.24;
    [-halfW, halfW].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.x = rx;
      rail.castShadow = true;
      rail.receiveShadow = true;
      ladGroup.add(rail);

      [-len / 2, len / 2].forEach((rz) => {
        const cap = new THREE.Mesh(capGeo, railMat);
        cap.position.set(rx, 0, rz);
        ladGroup.add(cap);
      });
    });

    const rungCount = Math.max(4, Math.floor(len / 0.56));
    const rungGeo = new THREE.CylinderGeometry(0.038, 0.038, halfW * 2, 10);
    rungGeo.rotateZ(Math.PI / 2);
    disposables.push(rungGeo);

    for (let i = 1; i <= rungCount; i++) {
      const t = i / (rungCount + 1) - 0.5;
      const rung = new THREE.Mesh(rungGeo, rungMat);
      rung.position.set(0, 0, t * len);
      rung.castShadow = true;
      rung.receiveShadow = true;
      ladGroup.add(rung);
    }

    group.add(ladGroup);
  });

  // Build 3D curved snakes
  const headGeo = new THREE.SphereGeometry(0.19, 14, 12);
  const snoutGeo = new THREE.SphereGeometry(0.125, 12, 10);
  const tailGeo = new THREE.ConeGeometry(0.095, 0.36, 10);
  const tongueGeo = new THREE.BoxGeometry(0.028, 0.014, 0.18);
  disposables.push(headGeo, snoutGeo, tailGeo, tongueGeo);

  SNAKES.forEach((sn) => {
    const curve = buildSnakeCurve(sn);
    snakeCurves.set(sn.from, curve);

    const skinTex = makeSnakeSkinTexture(sn.bodyColor, sn.stripeColor, maxAnisotropy);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map: skinTex,
      roughness: 0.28,
      metalness: 0.06,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.42,
    });
    const headMat = mf.mat(sn.bodyColor, {
      roughness: 0.26,
      metalness: 0.06,
      envMapIntensity: 0.4,
    });

    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.105, 12, false);
    disposables.push(skinTex, bodyMat, tubeGeo);

    const bodyMesh = new THREE.Mesh(tubeGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Sculpted snake head at curve start (t = 0)
    const pHead = curve.getPoint(0);
    const tangentHead = curve.getTangent(0);
    const headYaw = Math.atan2(tangentHead.x, tangentHead.z) + Math.PI;

    const headGroup = new THREE.Group();
    headGroup.position.copy(pHead);
    headGroup.position.y += 0.06;
    headGroup.rotation.y = headYaw;

    const skull = new THREE.Mesh(headGeo, headMat);
    skull.scale.set(1.08, 0.78, 1.25);
    skull.castShadow = true;
    headGroup.add(skull);

    const snout = new THREE.Mesh(snoutGeo, headMat);
    snout.position.set(0, -0.02, 0.16);
    snout.scale.set(1.0, 0.72, 1.1);
    headGroup.add(snout);

    [-0.085, 0.085].forEach((ex) => {
      const eye = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
      eye.position.set(ex, 0.09, 0.08);
      headGroup.add(eye);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(ex, 0.11, 0.11);
      headGroup.add(pupil);
    });

    const tongue = new THREE.Mesh(tongueGeo, tongueMat);
    tongue.position.set(0, -0.04, 0.31);
    headGroup.add(tongue);

    group.add(headGroup);

    // Tapered tail cone at curve end (t = 1)
    const pTail = curve.getPoint(1);
    const tangentTail = curve.getTangent(1);
    const tailYaw = Math.atan2(tangentTail.x, tangentTail.z);

    const tail = new THREE.Mesh(tailGeo, headMat);
    tail.position.copy(pTail);
    tail.rotation.order = 'YXZ';
    tail.rotation.y = tailYaw;
    tail.rotation.x = Math.PI / 2;
    tail.castShadow = true;
    group.add(tail);
  });

  return {
    group,
    snakeCurves,
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
