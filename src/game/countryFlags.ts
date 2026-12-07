import * as THREE from 'three';

export type CountryCode =
  | 'IN'
  | 'US'
  | 'GB'
  | 'CA'
  | 'AU'
  | 'DE'
  | 'CH'
  | 'NO'
  | 'AE'
  | 'SG'
  | 'JP'
  | 'FR'
  | 'BR'
  | 'SE'
  | 'DK'
  | 'NL'
  | 'KR'
  | 'NZ'
  | 'FI'
  | 'IE';

export type FirestoreCountryCode =
  | 'IN'
  | 'US'
  | 'GB'
  | 'CA'
  | 'AU'
  | 'DE'
  | 'CH'
  | 'NO'
  | 'AE'
  | 'SG'
  | 'JP'
  | 'FR'
  | 'BR';

const FIRESTORE_ALLOWED_CODES = new Set<string>([
  'IN',
  'US',
  'GB',
  'CA',
  'AU',
  'DE',
  'CH',
  'NO',
  'AE',
  'SG',
  'JP',
  'FR',
  'BR',
]);

export function toFirestoreCountryCode(code: CountryCode): FirestoreCountryCode {
  return FIRESTORE_ALLOWED_CODES.has(code) ? (code as FirestoreCountryCode) : 'US';
}

export interface CountryFlagInfo {
  code: CountryCode;
  name: string;
  nameHi: string;
  cpmRank: number;
  cpmBadge: string;
  isHighCpm: boolean;
  primaryHex: string;
}

export const COUNTRY_FLAGS: ReadonlyArray<CountryFlagInfo> = [
  {
    code: 'US',
    name: 'USA',
    nameHi: 'अमेरिका (USA)',
    cpmRank: 1,
    cpmBadge: 'High CPM #1',
    isHighCpm: true,
    primaryHex: '#b22234',
  },
  {
    code: 'CH',
    name: 'Switzerland',
    nameHi: 'स्विट्ज़रलैंड',
    cpmRank: 2,
    cpmBadge: 'High CPM #2',
    isHighCpm: true,
    primaryHex: '#d52b1e',
  },
  {
    code: 'NO',
    name: 'Norway',
    nameHi: 'नॉर्वे',
    cpmRank: 3,
    cpmBadge: 'High CPM #3',
    isHighCpm: true,
    primaryHex: '#ba0c2f',
  },
  {
    code: 'AU',
    name: 'Australia',
    nameHi: 'ऑस्ट्रेलिया',
    cpmRank: 4,
    cpmBadge: 'High CPM #4',
    isHighCpm: true,
    primaryHex: '#00247d',
  },
  {
    code: 'CA',
    name: 'Canada',
    nameHi: 'कनाडा',
    cpmRank: 5,
    cpmBadge: 'High CPM #5',
    isHighCpm: true,
    primaryHex: '#d80621',
  },
  {
    code: 'GB',
    name: 'UK',
    nameHi: 'यूके (ब्रिटेन)',
    cpmRank: 6,
    cpmBadge: 'High CPM #6',
    isHighCpm: true,
    primaryHex: '#012169',
  },
  {
    code: 'DE',
    name: 'Germany',
    nameHi: 'जर्मनी',
    cpmRank: 7,
    cpmBadge: 'High CPM #7',
    isHighCpm: true,
    primaryHex: '#dd0000',
  },
  {
    code: 'AE',
    name: 'UAE',
    nameHi: 'यूएई (दुबई)',
    cpmRank: 8,
    cpmBadge: 'High CPM #8',
    isHighCpm: true,
    primaryHex: '#00732f',
  },
  {
    code: 'SG',
    name: 'Singapore',
    nameHi: 'सिंगापुर',
    cpmRank: 9,
    cpmBadge: 'High CPM #9',
    isHighCpm: true,
    primaryHex: '#ef3340',
  },
  {
    code: 'JP',
    name: 'Japan',
    nameHi: 'जापान',
    cpmRank: 10,
    cpmBadge: 'High CPM #10',
    isHighCpm: true,
    primaryHex: '#bc002d',
  },
  {
    code: 'SE',
    name: 'Sweden',
    nameHi: 'स्वीडन',
    cpmRank: 11,
    cpmBadge: 'High CPM #11',
    isHighCpm: true,
    primaryHex: '#006aa7',
  },
  {
    code: 'DK',
    name: 'Denmark',
    nameHi: 'डेनमार्क',
    cpmRank: 12,
    cpmBadge: 'High CPM #12',
    isHighCpm: true,
    primaryHex: '#c60c30',
  },
  {
    code: 'NL',
    name: 'Netherlands',
    nameHi: 'नीदरलैंड्स',
    cpmRank: 13,
    cpmBadge: 'High CPM #13',
    isHighCpm: true,
    primaryHex: '#21468b',
  },
  {
    code: 'KR',
    name: 'South Korea',
    nameHi: 'दक्षिण कोरिया',
    cpmRank: 14,
    cpmBadge: 'High CPM #14',
    isHighCpm: true,
    primaryHex: '#0047a0',
  },
  {
    code: 'FR',
    name: 'France',
    nameHi: 'फ्रांस',
    cpmRank: 15,
    cpmBadge: 'Tier-1 EU',
    isHighCpm: true,
    primaryHex: '#0055a4',
  },
  {
    code: 'NZ',
    name: 'New Zealand',
    nameHi: 'न्यूज़ीलैंड',
    cpmRank: 16,
    cpmBadge: 'Tier-1 Pacific',
    isHighCpm: true,
    primaryHex: '#00247d',
  },
  {
    code: 'IE',
    name: 'Ireland',
    nameHi: 'आयरलैंड',
    cpmRank: 17,
    cpmBadge: 'Tier-1 EU',
    isHighCpm: true,
    primaryHex: '#169b62',
  },
  {
    code: 'FI',
    name: 'Finland',
    nameHi: 'फिनलैंड',
    cpmRank: 18,
    cpmBadge: 'Tier-1 Nordic',
    isHighCpm: true,
    primaryHex: '#003580',
  },
  {
    code: 'IN',
    name: 'India',
    nameHi: 'भारत (अपना देश)',
    cpmRank: 19,
    cpmBadge: 'Apna Desh',
    isHighCpm: false,
    primaryHex: '#ff9933',
  },
  {
    code: 'BR',
    name: 'Brazil',
    nameHi: 'ब्राज़ील',
    cpmRank: 20,
    cpmBadge: 'Global',
    isHighCpm: false,
    primaryHex: '#009c3b',
  },
];

export const COUNTRY_BY_CODE: Record<CountryCode, CountryFlagInfo> = COUNTRY_FLAGS.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<CountryCode, CountryFlagInfo>,
);

export const DEFAULT_PLAYER_FLAGS: CountryCode[] = [
  'IN',
  'US',
  'GB',
  'CA',
  'AU',
  'DE',
  'CH',
  'NO',
  'AE',
  'SG',
];

export const HIGH_CPM_SQUAD_PRESETS: Array<{
  id: string;
  label: string;
  flags: CountryCode[];
}> = [
  {
    id: 'india_high_cpm',
    label: 'Apna Desh + Top CPM (IN · US · UK · CA · AU...)',
    flags: ['IN', 'US', 'GB', 'CA', 'AU', 'DE', 'CH', 'NO', 'AE', 'SG'],
  },
  {
    id: 'usa_top_cpm',
    label: 'Top USA High CPM (US · CH · NO · AU · CA...)',
    flags: ['US', 'CH', 'NO', 'AU', 'CA', 'GB', 'DE', 'SE', 'DK', 'NL'],
  },
  {
    id: 'global_pro',
    label: 'Global Pro 10 (US · DE · AE · JP · KR · FR...)',
    flags: ['US', 'DE', 'AE', 'JP', 'KR', 'FR', 'SG', 'NZ', 'IE', 'FI'],
  },
];

export function isCountryCode(val: unknown): val is CountryCode {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(COUNTRY_BY_CODE, val);
}

export function normalizePlayerFlags(raw: unknown): CountryCode[] {
  const arr = Array.isArray(raw) ? raw : [];
  return Array.from({ length: 10 }, (_, idx) =>
    isCountryCode(arr[idx]) ? arr[idx] : DEFAULT_PLAYER_FLAGS[idx],
  );
}

export function drawFlagOnCanvas(
  ctx: CanvasRenderingContext2D,
  code: CountryCode,
  w: number,
  h: number,
) {
  ctx.clearRect(0, 0, w, h);

  switch (code) {
    case 'IN': {
      ctx.fillStyle = '#ff9933';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#138808';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = h * 0.13;
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = Math.max(2, h * 0.02);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
      break;
    }
    case 'US': {
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff';
        ctx.fillRect(0, (i * h) / 13, w, h / 13 + 1);
      }
      const cw = w * 0.44;
      const ch = (h * 7) / 13;
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#ffffff';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.beginPath();
          ctx.arc((c + 0.6) * (cw / 5.4), (r + 0.6) * (ch / 4.2), Math.max(1.5, h * 0.024), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'GB': {
      ctx.fillStyle = '#012169';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = h * 0.18;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      ctx.strokeStyle = '#c8102e';
      ctx.lineWidth = h * 0.09;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, h * 0.34, w, h * 0.32);
      ctx.fillRect(w * 0.38, 0, w * 0.24, h);
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(0, h * 0.4, w, h * 0.2);
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
      break;
    }
    case 'CA': {
      ctx.fillStyle = '#d80621';
      ctx.fillRect(0, 0, w * 0.26, h);
      ctx.fillRect(w * 0.74, 0, w * 0.26, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.26, 0, w * 0.48, h);
      ctx.fillStyle = '#d80621';
      const cx = w * 0.5;
      const cy = h * 0.52;
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.28);
      ctx.lineTo(cx + w * 0.06, cy - h * 0.08);
      ctx.lineTo(cx + w * 0.15, cy - h * 0.1);
      ctx.lineTo(cx + w * 0.08, cy + h * 0.07);
      ctx.lineTo(cx + w * 0.02, cy + h * 0.07);
      ctx.lineTo(cx + w * 0.02, cy + h * 0.24);
      ctx.lineTo(cx - w * 0.02, cy + h * 0.24);
      ctx.lineTo(cx - w * 0.02, cy + h * 0.07);
      ctx.lineTo(cx - w * 0.08, cy + h * 0.07);
      ctx.lineTo(cx - w * 0.15, cy - h * 0.1);
      ctx.lineTo(cx - w * 0.06, cy - h * 0.08);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'AU':
    case 'NZ': {
      ctx.fillStyle = '#00008b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, h * 0.18, w * 0.42, h * 0.14);
      ctx.fillRect(w * 0.16, 0, w * 0.1, h * 0.5);
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(0, h * 0.21, w * 0.42, h * 0.08);
      ctx.fillRect(w * 0.18, 0, w * 0.06, h * 0.5);
      ctx.fillStyle = code === 'NZ' ? '#ef3340' : '#ffffff';
      [
        [0.21, 0.72, 0.075],
        [0.72, 0.24, 0.055],
        [0.84, 0.44, 0.055],
        [0.64, 0.52, 0.055],
        [0.75, 0.78, 0.065],
      ].forEach(([sx, sy, sr]) => {
        ctx.beginPath();
        ctx.arc(w * sx, h * sy, h * sr, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'DE': {
      ctx.fillStyle = '#111111';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#dd0000';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#ffce00';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3);
      break;
    }
    case 'CH': {
      ctx.fillStyle = '#d52b1e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.42, h * 0.2, w * 0.16, h * 0.6);
      ctx.fillRect(w * 0.3, h * 0.38, w * 0.4, h * 0.24);
      break;
    }
    case 'NO': {
      ctx.fillStyle = '#ba0c2f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.25, 0, w * 0.18, h);
      ctx.fillRect(0, h * 0.36, w, h * 0.28);
      ctx.fillStyle = '#00205b';
      ctx.fillRect(w * 0.29, 0, w * 0.1, h);
      ctx.fillRect(0, h * 0.42, w, h * 0.16);
      break;
    }
    case 'SE': {
      ctx.fillStyle = '#006aa7';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fecc02';
      ctx.fillRect(w * 0.28, 0, w * 0.14, h);
      ctx.fillRect(0, h * 0.4, w, h * 0.2);
      break;
    }
    case 'DK': {
      ctx.fillStyle = '#c60c30';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.28, 0, w * 0.12, h);
      ctx.fillRect(0, h * 0.42, w, h * 0.16);
      break;
    }
    case 'FI': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#003580';
      ctx.fillRect(w * 0.28, 0, w * 0.15, h);
      ctx.fillRect(0, h * 0.38, w, h * 0.24);
      break;
    }
    case 'NL': {
      ctx.fillStyle = '#ae1c28';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#21468b';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3);
      break;
    }
    case 'IE': {
      ctx.fillStyle = '#169b62';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#ff883e';
      ctx.fillRect((w * 2) / 3, 0, w / 3, h);
      break;
    }
    case 'KR': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = h * 0.25;
      ctx.fillStyle = '#cd2e3a';
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#0047a0';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.fillRect(w * 0.12, h * 0.16, w * 0.16, h * 0.06);
      ctx.fillRect(w * 0.72, h * 0.16, w * 0.16, h * 0.06);
      ctx.fillRect(w * 0.12, h * 0.78, w * 0.16, h * 0.06);
      ctx.fillRect(w * 0.72, h * 0.78, w * 0.16, h * 0.06);
      break;
    }
    case 'AE': {
      ctx.fillStyle = '#00732f';
      ctx.fillRect(w * 0.26, 0, w * 0.74, h / 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.26, h / 3, w * 0.74, h / 3);
      ctx.fillStyle = '#111111';
      ctx.fillRect(w * 0.26, (h * 2) / 3, w * 0.74, h / 3);
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(0, 0, w * 0.26, h);
      break;
    }
    case 'SG': {
      ctx.fillStyle = '#ef3340';
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      ctx.beginPath();
      ctx.arc(w * 0.2, h * 0.25, h * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef3340';
      ctx.beginPath();
      ctx.arc(w * 0.25, h * 0.25, h * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      [
        [0.31, 0.17],
        [0.36, 0.24],
        [0.33, 0.33],
        [0.26, 0.32],
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(w * sx, h * sy, h * 0.032, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'JP': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'FR': {
      ctx.fillStyle = '#0055a4';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#ef4135';
      ctx.fillRect((w * 2) / 3, 0, w / 3, h);
      break;
    }
    case 'BR': {
      ctx.fillStyle = '#009c3b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.14);
      ctx.lineTo(w * 0.86, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.86);
      ctx.lineTo(w * 0.14, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.21, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

export interface FlagRigInstance {
  root: THREE.Group;
  innerPivot: THREE.Group;
  outerPivot: THREE.Group;
  innerMesh: THREE.Mesh;
  outerMesh: THREE.Mesh;
  code: CountryCode;
}

export class FlagGeometryPool {
  private readonly poleGeo: THREE.CylinderGeometry;
  private readonly finialGeo: THREE.SphereGeometry;
  private readonly innerBannerGeo: THREE.PlaneGeometry;
  private readonly outerBannerGeo: THREE.PlaneGeometry;
  private readonly poleMat: THREE.MeshStandardMaterial;
  private readonly finialMat: THREE.MeshStandardMaterial;
  private readonly flagMats = new Map<CountryCode, THREE.MeshStandardMaterial>();
  private readonly flagTextures = new Map<CountryCode, THREE.CanvasTexture>();
  private readonly maxAnisotropy: number;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = maxAnisotropy;
    this.poleGeo = new THREE.CylinderGeometry(0.015, 0.019, 0.72, 10);
    this.finialGeo = new THREE.SphereGeometry(0.028, 10, 8);

    this.innerBannerGeo = new THREE.PlaneGeometry(0.24, 0.3, 1, 1);
    const uvIn = this.innerBannerGeo.attributes.uv;
    for (let i = 0; i < uvIn.count; i++) {
      uvIn.setX(i, uvIn.getX(i) * 0.5);
    }
    this.innerBannerGeo.translate(0.12, 0, 0);

    this.outerBannerGeo = new THREE.PlaneGeometry(0.24, 0.3, 1, 1);
    const uvOut = this.outerBannerGeo.attributes.uv;
    for (let i = 0; i < uvOut.count; i++) {
      uvOut.setX(i, 0.5 + uvOut.getX(i) * 0.5);
    }
    this.outerBannerGeo.translate(0.12, 0, 0);

    this.poleMat = new THREE.MeshStandardMaterial({
      color: 0xe6eefc,
      roughness: 0.25,
      metalness: 0.78,
    });
    this.finialMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.2,
      metalness: 0.85,
    });
  }

  public getFlagMaterial(code: CountryCode): THREE.MeshStandardMaterial {
    let mat = this.flagMats.get(code);
    if (mat) return mat;

    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 170;
    const ctx = cv.getContext('2d')!;
    drawFlagOnCanvas(ctx, code, cv.width, cv.height);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.flagTextures.set(code, tex);

    mat = new THREE.MeshStandardMaterial({
      map: tex,
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0.04,
    });
    this.flagMats.set(code, mat);
    return mat;
  }

  public createFlagRig(code: CountryCode): FlagRigInstance {
    const root = new THREE.Group();

    const pole = new THREE.Mesh(this.poleGeo, this.poleMat);
    pole.position.y = 0.36;
    pole.castShadow = true;
    root.add(pole);

    const finial = new THREE.Mesh(this.finialGeo, this.finialMat);
    finial.position.y = 0.73;
    root.add(finial);

    const mat = this.getFlagMaterial(code);

    const innerPivot = new THREE.Group();
    innerPivot.position.set(0, 0.56, 0);
    innerPivot.rotation.y = Math.PI * 0.82;
    root.add(innerPivot);

    const innerMesh = new THREE.Mesh(this.innerBannerGeo, mat);
    innerMesh.castShadow = true;
    innerPivot.add(innerMesh);

    const outerPivot = new THREE.Group();
    outerPivot.position.set(0.24, 0, 0);
    innerPivot.add(outerPivot);

    const outerMesh = new THREE.Mesh(this.outerBannerGeo, mat);
    outerMesh.castShadow = true;
    outerPivot.add(outerMesh);

    return {
      root,
      innerPivot,
      outerPivot,
      innerMesh,
      outerMesh,
      code,
    };
  }

  public setFlagCountry(flag: FlagRigInstance, code: CountryCode) {
    if (flag.code === code) return;
    flag.code = code;
    const mat = this.getFlagMaterial(code);
    flag.innerMesh.material = mat;
    flag.outerMesh.material = mat;
  }

  public dispose() {
    this.poleGeo.dispose();
    this.finialGeo.dispose();
    this.innerBannerGeo.dispose();
    this.outerBannerGeo.dispose();
    this.poleMat.dispose();
    this.finialMat.dispose();
    this.flagMats.forEach((m) => m.dispose());
    this.flagTextures.forEach((t) => t.dispose());
    this.flagMats.clear();
    this.flagTextures.clear();
  }
}

export function updateFlagWave(
  flag: FlagRigInstance,
  time: number,
  phase: number,
  speedBoost = 1,
) {
  const wFreq = 5.5 * speedBoost;
  const amp = Math.min(0.42, 0.16 * speedBoost);
  flag.innerPivot.rotation.y = Math.PI * 0.82 + Math.sin(time * wFreq + phase) * amp;
  flag.outerPivot.rotation.y = Math.sin(time * wFreq + phase - 1.15) * (amp * 1.45);
}
