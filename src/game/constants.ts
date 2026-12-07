export const MAX_PLAYERS = 10;

export const COLORS = [
  0xff3b5c, // 0 Red (Laal)
  0x16c768, // 1 Green (Hara)
  0xffc400, // 2 Yellow (Peela)
  0x2979ff, // 3 Blue (Neela)
  0xa855f7, // 4 Purple (Baingani)
  0xff7a18, // 5 Orange (Narangi)
  0x00d4ff, // 6 Cyan (Firozi)
  0xff4db8, // 7 Pink (Gulabi)
  0x84cc16, // 8 Lime (Dhaani)
  0x6366f1, // 9 Indigo (Jamuni)
] as const;

export const CSSCOL = [
  '#ff3b5c',
  '#16c768',
  '#ffc400',
  '#2979ff',
  '#a855f7',
  '#ff7a18',
  '#00d4ff',
  '#ff4db8',
  '#84cc16',
  '#6366f1',
] as const;

export const NAMES = [
  'Laal',
  'Hara',
  'Peela',
  'Neela',
  'Baingani',
  'Narangi',
  'Firozi',
  'Gulabi',
  'Dhaani',
  'Jamuni',
] as const;

export const NAMES_HI = [
  'लाल',
  'हरा',
  'पीला',
  'नीला',
  'बैंगनी',
  'नारंगी',
  'फिरोज़ी',
  'गुलाबी',
  'धानी',
  'जामुनी',
] as const;

export const NAMES_EN = [
  'Red',
  'Green',
  'Yellow',
  'Blue',
  'Purple',
  'Orange',
  'Cyan',
  'Pink',
  'Lime',
  'Indigo',
] as const;

export const HI_NUM = ['', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह'] as const;

// Track entry offsets on the 52-cell ring for up to 10 players
export const START = [0, 13, 26, 39, 6, 19, 32, 45, 10, 36] as const;
export const SAFE = new Set<number>([0, 13, 26, 39, 8, 21, 34, 47, 6, 19, 32, 45]);

const BASE_DIR: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
];

export const DIR: ReadonlyArray<readonly [number, number]> = Array.from(
  { length: MAX_PLAYERS },
  (_, p) => BASE_DIR[p % 4],
);

export const PATH: Array<[number, number]> = [];
function seg(c: number, r: number, dc: number, dr: number, n: number) {
  for (let i = 0; i < n; i++) {
    PATH.push([c + dc * i, r + dr * i]);
  }
}
seg(1, 6, 1, 0, 5);
seg(6, 5, 0, -1, 6);
seg(7, 0, 1, 0, 2);
seg(8, 1, 0, 1, 5);
seg(9, 6, 1, 0, 6);
seg(14, 7, 0, 1, 2);
seg(13, 8, -1, 0, 5);
seg(8, 9, 0, 1, 6);
seg(7, 14, -1, 0, 2);
seg(6, 13, 0, -1, 5);
seg(5, 8, -1, 0, 6);
seg(0, 7, 0, -1, 2);

const BASE_HOME: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
  ],
  [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
  ],
  [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
  ],
  [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
  ],
];

export const HOME: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = Array.from(
  { length: MAX_PLAYERS },
  (_, p) => BASE_HOME[p % 4],
);

// Players 0..3 occupy the 4 classic corner yards; players 4..9 use perimeter tray docks around the board
export const BASE_CELLS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [1.5, 1.5],
    [3.5, 1.5],
    [1.5, 3.5],
    [3.5, 3.5],
  ],
  [
    [10.5, 1.5],
    [12.5, 1.5],
    [10.5, 3.5],
    [12.5, 3.5],
  ],
  [
    [10.5, 10.5],
    [12.5, 10.5],
    [10.5, 12.5],
    [12.5, 12.5],
  ],
  [
    [1.5, 10.5],
    [3.5, 10.5],
    [1.5, 12.5],
    [3.5, 12.5],
  ],
  // 4 Purple (Top Center Dock)
  [
    [6.45, -3.1],
    [7.55, -3.1],
    [6.45, -2.0],
    [7.55, -2.0],
  ],
  // 5 Orange (Right Center Dock)
  [
    [16.0, 6.45],
    [17.1, 6.45],
    [16.0, 7.55],
    [17.1, 7.55],
  ],
  // 6 Cyan (Bottom Center Dock)
  [
    [6.45, 16.0],
    [7.55, 16.0],
    [6.45, 17.1],
    [7.55, 17.1],
  ],
  // 7 Pink (Left Center Dock)
  [
    [-3.1, 6.45],
    [-2.0, 6.45],
    [-3.1, 7.55],
    [-2.0, 7.55],
  ],
  // 8 Lime (Right Upper Flank Dock)
  [
    [16.0, 1.45],
    [17.1, 1.45],
    [16.0, 2.55],
    [17.1, 2.55],
  ],
  // 9 Indigo (Left Lower Flank Dock)
  [
    [-3.1, 11.45],
    [-2.0, 11.45],
    [-3.1, 12.55],
    [-2.0, 12.55],
  ],
];

export const PIPS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.28, 0.28],
    [0.5, 0.5],
    [0.72, 0.72],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.5, 0.5],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  6: [
    [0.28, 0.25],
    [0.72, 0.25],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.75],
    [0.72, 0.75],
  ],
};

export const FACE_VALS = [2, 5, 1, 6, 3, 4] as const;

export const NORMAL: Record<number, readonly [number, number, number]> = {
  1: [0, 1, 0],
  6: [0, -1, 0],
  2: [1, 0, 0],
  5: [-1, 0, 0],
  3: [0, 0, 1],
  4: [0, 0, -1],
};
