import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type ArmPose =
  | 'idle'
  | 'selectable'
  | 'walk'
  | 'run'
  | 'climb'
  | 'guard'
  | 'jab'
  | 'hook'
  | 'uppercut'
  | 'block'
  | 'hit'
  | 'ko'
  | 'victory';

export type LegPose = ArmPose;

export interface ArticulatedArm {
  side: -1 | 1; // -1 = right side (-X), +1 = left side (+X)
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  fingers: THREE.Group;
  thumb: THREE.Group;
}

export interface ArticulatedArmPair {
  root: THREE.Group;
  left: ArticulatedArm;
  right: ArticulatedArm;
  pose: ArmPose;
  poseT: number;
  fadeIn: number;
}

export interface ArticulatedLeg {
  side: -1 | 1; // -1 = right side (-X), +1 = left side (+X)
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
}

export interface ArticulatedLegPair {
  root: THREE.Group;
  left: ArticulatedLeg;
  right: ArticulatedLeg;
  pose: LegPose;
  poseT: number;
}

export class HandGeometryPool {
  public readonly shoulderGeo: THREE.SphereGeometry;
  public readonly upperGeo: THREE.CylinderGeometry;
  public readonly elbowGeo: THREE.SphereGeometry;
  public readonly foreGeo: THREE.CylinderGeometry;
  public readonly cuffGeo: THREE.TorusGeometry;
  public readonly palmGeo: RoundedBoxGeometry;
  public readonly fingerGeo: THREE.CapsuleGeometry;
  public readonly thumbGeo: THREE.CapsuleGeometry;
  public readonly knuckleGeo: THREE.BoxGeometry;

  public readonly hipGeo: THREE.SphereGeometry;
  public readonly thighGeo: THREE.CylinderGeometry;
  public readonly kneeGeo: THREE.SphereGeometry;
  public readonly shinGeo: THREE.CylinderGeometry;
  public readonly shoeGeo: RoundedBoxGeometry;
  public readonly soleGeo: THREE.BoxGeometry;
  public readonly toeCapGeo: THREE.SphereGeometry;

  private readonly skinMat: THREE.MeshPhysicalMaterial;
  private readonly cuffMat: THREE.MeshStandardMaterial;
  private readonly soleMat: THREE.MeshStandardMaterial;
  private readonly teamMats = new Map<number, THREE.MeshPhysicalMaterial>();

  constructor() {
    // Arm & Hand geometries
    this.shoulderGeo = new THREE.SphereGeometry(0.056, 12, 10);
    this.upperGeo = new THREE.CylinderGeometry(0.044, 0.04, 0.15, 10);
    this.elbowGeo = new THREE.SphereGeometry(0.042, 10, 8);
    this.foreGeo = new THREE.CylinderGeometry(0.04, 0.036, 0.14, 10);
    this.cuffGeo = new THREE.TorusGeometry(0.046, 0.014, 8, 16);
    this.palmGeo = new RoundedBoxGeometry(0.088, 0.092, 0.048, 2, 0.015);
    this.fingerGeo = new THREE.CapsuleGeometry(0.012, 0.042, 4, 6);
    this.thumbGeo = new THREE.CapsuleGeometry(0.013, 0.034, 4, 6);
    this.knuckleGeo = new THREE.BoxGeometry(0.082, 0.022, 0.054);

    // Leg & Sneaker geometries
    this.hipGeo = new THREE.SphereGeometry(0.05, 10, 8);
    this.thighGeo = new THREE.CylinderGeometry(0.045, 0.039, 0.11, 10);
    this.kneeGeo = new THREE.SphereGeometry(0.039, 10, 8);
    this.shinGeo = new THREE.CylinderGeometry(0.037, 0.031, 0.105, 10);
    this.shoeGeo = new RoundedBoxGeometry(0.096, 0.054, 0.168, 2, 0.016);
    this.soleGeo = new THREE.BoxGeometry(0.104, 0.02, 0.178);
    this.toeCapGeo = new THREE.SphereGeometry(0.044, 10, 8);

    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xffdfc4,
      roughness: 0.45,
      metalness: 0.04,
      clearcoat: 0.25,
    });
    this.cuffMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7ff,
      roughness: 0.22,
      metalness: 0.72,
    });
    this.soleMat = new THREE.MeshStandardMaterial({
      color: 0xf8fbff,
      roughness: 0.35,
      metalness: 0.08,
    });
  }

  private getTeamGloveMat(teamHex: number): THREE.MeshPhysicalMaterial {
    let mat = this.teamMats.get(teamHex);
    if (!mat) {
      mat = new THREE.MeshPhysicalMaterial({
        color: teamHex,
        roughness: 0.28,
        metalness: 0.12,
        clearcoat: 0.65,
        clearcoatRoughness: 0.2,
      });
      this.teamMats.set(teamHex, mat);
    }
    return mat;
  }

  private buildArm(side: -1 | 1, gloveMat: THREE.MeshPhysicalMaterial): ArticulatedArm {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.39, 0.03);

    const shoulderJoint = new THREE.Mesh(this.shoulderGeo, gloveMat);
    shoulderJoint.castShadow = true;
    shoulder.add(shoulderJoint);

    const upper = new THREE.Mesh(this.upperGeo, gloveMat);
    upper.position.y = -0.078;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.155, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(this.elbowGeo, this.skinMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(this.foreGeo, this.skinMat);
    forearm.position.y = -0.072;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(this.cuffGeo, this.cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.125;
    elbow.add(cuff);

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.145, 0);
    // Orient palm inward toward body center for natural hand-to-hand motion
    wrist.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    elbow.add(wrist);

    const palm = new THREE.Mesh(this.palmGeo, this.skinMat);
    palm.position.y = -0.042;
    palm.castShadow = true;
    wrist.add(palm);

    const knuckleGuard = new THREE.Mesh(this.knuckleGeo, gloveMat);
    knuckleGuard.position.set(0, -0.068, 0.002);
    wrist.add(knuckleGuard);

    // 4 articulated fingers mounted at palm bottom edge
    const fingers = new THREE.Group();
    fingers.position.set(0, -0.084, 0.006);
    wrist.add(fingers);

    const fingerX = [-0.03, -0.01, 0.01, 0.03];
    const fingerLen = [0.92, 1.04, 0.98, 0.84];
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(this.fingerGeo, this.skinMat);
      f.scale.set(1, fingerLen[i], 1);
      f.position.set(fingerX[i], -0.026 * fingerLen[i], 0);
      fingers.add(f);
    }

    // Articulated opposable thumb on forward edge of palm
    const thumb = new THREE.Group();
    thumb.position.set(side * 0.042, -0.034, 0.014);
    thumb.rotation.z = side * -0.45;
    wrist.add(thumb);

    const thumbMesh = new THREE.Mesh(this.thumbGeo, this.skinMat);
    thumbMesh.position.set(0, -0.022, 0.004);
    thumb.add(thumbMesh);

    return { side, shoulder, elbow, wrist, fingers, thumb };
  }

  private buildLeg(side: -1 | 1, teamMat: THREE.MeshPhysicalMaterial): ArticulatedLeg {
    const hip = new THREE.Group();
    hip.position.set(side * 0.132, 0.255, 0.01);

    const hipJoint = new THREE.Mesh(this.hipGeo, teamMat);
    hipJoint.castShadow = true;
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(this.thighGeo, teamMat);
    thigh.position.y = -0.055;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.11, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(this.kneeGeo, this.skinMat);
    knee.add(kneeJoint);

    const shin = new THREE.Mesh(this.shinGeo, this.skinMat);
    shin.position.y = -0.052;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.105, 0);
    knee.add(ankle);

    const shoe = new THREE.Mesh(this.shoeGeo, teamMat);
    shoe.position.set(0, -0.012, 0.034);
    shoe.castShadow = true;
    ankle.add(shoe);

    const sole = new THREE.Mesh(this.soleGeo, this.soleMat);
    sole.position.set(0, -0.034, 0.034);
    sole.castShadow = true;
    ankle.add(sole);

    const toeCap = new THREE.Mesh(this.toeCapGeo, this.soleMat);
    toeCap.position.set(0, -0.014, 0.102);
    toeCap.scale.set(1, 0.65, 0.9);
    ankle.add(toeCap);

    return { side, hip, knee, ankle };
  }

  public createArmPair(teamHex: number): ArticulatedArmPair {
    const gloveMat = this.getTeamGloveMat(teamHex);
    const root = new THREE.Group();
    const right = this.buildArm(-1, gloveMat);
    const left = this.buildArm(1, gloveMat);
    root.add(right.shoulder, left.shoulder);
    return {
      root,
      left,
      right,
      pose: 'idle',
      poseT: 0,
      fadeIn: 1,
    };
  }

  public createLegPair(teamHex: number): ArticulatedLegPair {
    const teamMat = this.getTeamGloveMat(teamHex);
    const root = new THREE.Group();
    const right = this.buildLeg(-1, teamMat);
    const left = this.buildLeg(1, teamMat);
    root.add(right.hip, left.hip);
    return {
      root,
      left,
      right,
      pose: 'idle',
      poseT: 0,
    };
  }

  public dispose() {
    this.shoulderGeo.dispose();
    this.upperGeo.dispose();
    this.elbowGeo.dispose();
    this.foreGeo.dispose();
    this.cuffGeo.dispose();
    this.palmGeo.dispose();
    this.fingerGeo.dispose();
    this.thumbGeo.dispose();
    this.knuckleGeo.dispose();
    this.hipGeo.dispose();
    this.thighGeo.dispose();
    this.kneeGeo.dispose();
    this.shinGeo.dispose();
    this.shoeGeo.dispose();
    this.soleGeo.dispose();
    this.toeCapGeo.dispose();
    this.skinMat.dispose();
    this.cuffMat.dispose();
    this.soleMat.dispose();
    this.teamMats.forEach((m) => m.dispose());
    this.teamMats.clear();
  }
}

function dampVal(cur: number, tgt: number, k: number): number {
  return cur + (tgt - cur) * k;
}

export function updateArticulatedArmPair(
  pair: ArticulatedArmPair,
  dt: number,
  time: number,
  phase: number,
) {
  pair.poseT += dt;
  const k = 1 - Math.exp(-dt * 20);

  // Target Euler angles for Left (+1) and Right (-1) arms
  let lsx = -0.08;
  let lsy = 0;
  let lsz = -0.18;
  let lex = -0.22;
  let lwy = -Math.PI * 0.5;
  let lcurl = 0.45;

  let rsx = -0.08;
  let rsy = 0;
  let rsz = 0.18;
  let rex = -0.22;
  let rwy = Math.PI * 0.5;
  let rcurl = 0.45;

  switch (pair.pose) {
    case 'idle': {
      const br = Math.sin(time * 2.4 + phase);
      lsx = -0.08 + br * 0.06;
      rsx = -0.08 - br * 0.06;
      lsz = -0.18 - br * 0.04;
      rsz = 0.18 + br * 0.04;
      lex = -0.25;
      rex = -0.25;
      lcurl = 0.42 + br * 0.08;
      rcurl = 0.42 + br * 0.08;
      break;
    }
    case 'selectable': {
      const wv = Math.sin(time * 7 + phase);
      lsx = -1.15 + wv * 0.35;
      rsx = -1.15 - wv * 0.35;
      lsz = -0.45 - Math.abs(wv) * 0.25;
      rsz = 0.45 + Math.abs(wv) * 0.25;
      lex = -0.65 + wv * 0.2;
      rex = -0.65 - wv * 0.2;
      lcurl = 0.25 + (wv + 1) * 0.35;
      rcurl = 0.25 + (1 - wv) * 0.35;
      break;
    }
    case 'walk': {
      // Normal 1-4 paidal walk arm swing (contralateral to legs)
      const sw = Math.sin(time * 13 + phase);
      lsx = sw * 0.72 - 0.12;
      rsx = -sw * 0.72 - 0.12;
      lsz = -0.2;
      rsz = 0.2;
      lex = -0.58 - Math.max(0, -sw) * 0.35;
      rex = -0.58 - Math.max(0, sw) * 0.35;
      lcurl = 0.78;
      rcurl = 0.78;
      break;
    }
    case 'run': {
      // Fast 5-6 sprint pumping bent arms
      const sw = Math.sin(time * 26 + phase);
      lsx = sw * 1.22 - 0.32;
      rsx = -sw * 1.22 - 0.32;
      lsz = -0.24;
      rsz = 0.24;
      lex = -1.38 - Math.max(0, -sw) * 0.28;
      rex = -1.38 - Math.max(0, sw) * 0.28;
      lwy = -0.45;
      rwy = 0.45;
      lcurl = 1.48;
      rcurl = 1.48;
      break;
    }
    case 'climb': {
      const cl = Math.sin(time * 18 + phase);
      lsx = -1.65 + cl * 0.55;
      rsx = -1.65 - cl * 0.55;
      lsz = -0.24;
      rsz = 0.24;
      lex = -0.55 - Math.max(0, cl) * 0.6;
      rex = -0.55 - Math.max(0, -cl) * 0.6;
      lcurl = cl > 0 ? 1.35 : 0.3;
      rcurl = cl < 0 ? 1.35 : 0.3;
      break;
    }
    case 'guard': {
      const bob = Math.sin(time * 15) * 0.1;
      lsx = -0.95 + bob;
      rsx = -1.15 - bob;
      lsz = 0.18;
      rsz = -0.14;
      lex = -1.35;
      rex = -1.45;
      lwy = -0.25;
      rwy = 0.25;
      lcurl = 1.48;
      rcurl = 1.48;
      break;
    }
    case 'jab': {
      lsx = -1.58;
      lsy = -0.22;
      lsz = 0.16;
      lex = -0.12;
      lwy = 0;
      lcurl = 1.55;

      rsx = -1.15;
      rsz = -0.18;
      rex = -1.55;
      rwy = 0.35;
      rcurl = 1.48;
      break;
    }
    case 'hook': {
      rsx = -1.45;
      rsy = 0.65;
      rsz = -0.42;
      rex = -1.15;
      rwy = 0;
      rcurl = 1.55;

      lsx = -1.1;
      lsz = 0.18;
      lex = -1.5;
      lcurl = 1.48;
      break;
    }
    case 'uppercut': {
      rsx = -2.28;
      rsy = 0.25;
      rsz = -0.15;
      rex = -0.95;
      rwy = Math.PI;
      rcurl = 1.58;

      lsx = -0.85;
      lsz = -0.35;
      lex = -1.3;
      lcurl = 1.45;
      break;
    }
    case 'block': {
      lsx = -1.38;
      lsy = -0.35;
      lsz = 0.38;
      lex = -1.62;
      lwy = -0.2;
      lcurl = 1.35;

      rsx = -1.42;
      rsy = 0.35;
      rsz = -0.38;
      rex = -1.62;
      rwy = 0.2;
      rcurl = 1.35;
      break;
    }
    case 'hit': {
      lsx = -0.35;
      lsz = -0.95;
      lex = -0.25;
      lcurl = 0.08;

      rsx = -0.45;
      rsz = 0.98;
      rex = -0.25;
      rcurl = 0.08;
      break;
    }
    case 'ko': {
      const spin = time * 18;
      lsx = -0.8 + Math.sin(spin) * 0.9;
      rsx = -0.8 - Math.sin(spin) * 0.9;
      lsz = -0.85;
      rsz = 0.85;
      lex = -0.2;
      rex = -0.2;
      lcurl = 0.1;
      rcurl = 0.1;
      break;
    }
    case 'victory': {
      const pump = Math.abs(Math.sin(time * 12));
      lsx = -2.65 + pump * 0.35;
      rsx = -2.65 + pump * 0.35;
      lsz = -0.38;
      rsz = 0.38;
      lex = -0.42 - pump * 0.25;
      rex = -0.42 - pump * 0.25;
      lcurl = 1.5;
      rcurl = 1.5;
      break;
    }
  }

  pair.left.shoulder.rotation.x = dampVal(pair.left.shoulder.rotation.x, lsx, k);
  pair.left.shoulder.rotation.y = dampVal(pair.left.shoulder.rotation.y, lsy, k);
  pair.left.shoulder.rotation.z = dampVal(pair.left.shoulder.rotation.z, lsz, k);
  pair.left.elbow.rotation.x = dampVal(pair.left.elbow.rotation.x, lex, k);
  pair.left.wrist.rotation.y = dampVal(pair.left.wrist.rotation.y, lwy, k);
  pair.left.fingers.rotation.x = dampVal(pair.left.fingers.rotation.x, -lcurl, k);
  pair.left.thumb.rotation.x = dampVal(pair.left.thumb.rotation.x, -lcurl * 0.45, k);

  pair.right.shoulder.rotation.x = dampVal(pair.right.shoulder.rotation.x, rsx, k);
  pair.right.shoulder.rotation.y = dampVal(pair.right.shoulder.rotation.y, rsy, k);
  pair.right.shoulder.rotation.z = dampVal(pair.right.shoulder.rotation.z, rsz, k);
  pair.right.elbow.rotation.x = dampVal(pair.right.elbow.rotation.x, rex, k);
  pair.right.wrist.rotation.y = dampVal(pair.right.wrist.rotation.y, rwy, k);
  pair.right.fingers.rotation.x = dampVal(pair.right.fingers.rotation.x, -rcurl, k);
  pair.right.thumb.rotation.x = dampVal(pair.right.thumb.rotation.x, -rcurl * 0.45, k);
}

export function updateArticulatedLegPair(
  pair: ArticulatedLegPair,
  dt: number,
  time: number,
  phase: number,
) {
  pair.poseT += dt;
  const k = 1 - Math.exp(-dt * 22);

  // Target Euler angles for Left (+1) and Right (-1) legs
  let lhx = 0;
  let lhz = -0.04;
  let lkx = 0.04;
  let lax = 0;

  let rhx = 0;
  let rhz = 0.04;
  let rkx = 0.04;
  let rax = 0;

  switch (pair.pose) {
    case 'idle': {
      const br = Math.sin(time * 2.4 + phase) * 0.03;
      lhx = br;
      rhx = -br;
      lkx = 0.06;
      rkx = 0.06;
      break;
    }
    case 'selectable': {
      // Excited tap-dance / bounce
      const b = Math.sin(time * 9 + phase);
      lhx = -0.18 + Math.max(0, b) * -0.25;
      rhx = -0.18 + Math.max(0, -b) * -0.25;
      lkx = 0.25 + Math.max(0, b) * 0.45;
      rkx = 0.25 + Math.max(0, -b) * 0.45;
      lax = -0.12;
      rax = -0.12;
      break;
    }
    case 'walk': {
      // Real paidal chalna for dice 1, 2, 3, 4
      const sw = Math.sin(time * 13 + phase);
      lhx = -sw * 0.68;
      rhx = sw * 0.68;
      lkx = 0.14 + Math.max(0, sw) * 0.78 + Math.max(0, -sw) * 0.12;
      rkx = 0.14 + Math.max(0, -sw) * 0.78 + Math.max(0, sw) * 0.12;
      lax = Math.sin(time * 13 + phase + 0.6) * 0.24;
      rax = -Math.sin(time * 13 + phase + 0.6) * 0.24;
      break;
    }
    case 'run': {
      // Fast sprint stride for dice 5, 6 (or Temple Run speed!)
      const sw = Math.sin(time * 26 + phase);
      lhx = -sw * 1.15 - 0.08;
      rhx = sw * 1.15 - 0.08;
      lkx = 0.22 + Math.max(0, sw) * 1.35 + Math.max(0, -sw) * 0.35;
      rkx = 0.22 + Math.max(0, -sw) * 1.35 + Math.max(0, sw) * 0.35;
      lax = -0.2 + Math.sin(time * 26 + phase + 0.5) * 0.38;
      rax = -0.2 - Math.sin(time * 26 + phase + 0.5) * 0.38;
      break;
    }
    case 'climb': {
      const cl = Math.sin(time * 18 + phase);
      lhx = -0.45 - Math.max(0, -cl) * 0.75;
      rhx = -0.45 - Math.max(0, cl) * 0.75;
      lkx = 0.45 + Math.max(0, -cl) * 0.95;
      rkx = 0.45 + Math.max(0, cl) * 0.95;
      lax = -0.25;
      rax = -0.25;
      break;
    }
    case 'guard': {
      // Boxing stance with bouncing footwork
      const bob = Math.sin(time * 15) * 0.08;
      lhx = -0.32 + bob;
      rhx = 0.35 - bob;
      lhz = -0.1;
      rhz = 0.12;
      lkx = 0.45;
      rkx = 0.38;
      break;
    }
    case 'jab':
    case 'uppercut': {
      // Front-foot power lunge step
      lhx = -0.58;
      rhx = 0.52;
      lkx = 0.65;
      rkx = 0.22;
      lax = -0.15;
      rax = 0.25;
      break;
    }
    case 'hook': {
      lhx = -0.38;
      rhx = 0.42;
      lhz = -0.15;
      rhz = 0.18;
      lkx = 0.52;
      rkx = 0.42;
      break;
    }
    case 'block': {
      // Braced wide defensive squat
      lhx = -0.35;
      rhx = 0.32;
      lhz = -0.18;
      rhz = 0.18;
      lkx = 0.58;
      rkx = 0.58;
      break;
    }
    case 'hit': {
      // Knocked off balance
      lhx = -0.55;
      rhx = 0.48;
      lhz = -0.24;
      rhz = 0.24;
      lkx = 0.3;
      rkx = 0.75;
      break;
    }
    case 'ko': {
      const fl = Math.sin(time * 20);
      lhx = -0.35 + fl * 0.65;
      rhx = -0.35 - fl * 0.65;
      lhz = -0.3;
      rhz = 0.3;
      lkx = 0.85;
      rkx = 0.85;
      break;
    }
    case 'victory': {
      const jp = Math.abs(Math.sin(time * 12));
      lhx = -0.22 * jp;
      rhx = 0.18 * jp;
      lhz = -0.14;
      rhz = 0.14;
      lkx = 0.45 * jp;
      rkx = 0.45 * jp;
      break;
    }
  }

  pair.left.hip.rotation.x = dampVal(pair.left.hip.rotation.x, lhx, k);
  pair.left.hip.rotation.z = dampVal(pair.left.hip.rotation.z, lhz, k);
  pair.left.knee.rotation.x = dampVal(pair.left.knee.rotation.x, lkx, k);
  pair.left.ankle.rotation.x = dampVal(pair.left.ankle.rotation.x, lax, k);

  pair.right.hip.rotation.x = dampVal(pair.right.hip.rotation.x, rhx, k);
  pair.right.hip.rotation.z = dampVal(pair.right.hip.rotation.z, rhz, k);
  pair.right.knee.rotation.x = dampVal(pair.right.knee.rotation.x, rkx, k);
  pair.right.ankle.rotation.x = dampVal(pair.right.ankle.rotation.x, rax, k);
}
