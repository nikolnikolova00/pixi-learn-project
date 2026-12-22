export const CANVAS_W = 560;
export const CANVAS_H = 450;

export const REELS = 5;
export const ROWS = 3;
export const CELL_W = 100;
export const CELL_H = 100;
export const REEL_W = REELS * CELL_W;
export const REEL_H = ROWS * CELL_H;
export const REEL_X = (CANVAS_W - REEL_W) / 2;
export const REEL_Y = 100;

export const PAYLINE_ROW = 1;
export const BET = 10;
export const INITIAL_BALANCE = 1000;

export const MIN_MATCH = 3;
export const COUNT_MULTIPLIERS: Record<number, number> = { 3: 1, 4: 3, 5: 10 };

export const PANEL_BG = 0x0d1f33;
export const REEL_BG = 0x07131f;
export const GRID_LINE = 0x1d3a55;
export const HIGHLIGHT_COLOR = 0xffcc00;

export const SPIN_DURATION_BASE = 800;
export const SPIN_STAGGER = 220;
export const SPIN_TRAVEL = 9;
export const RESULT_HOLD_MS = 900;
export const SYMBOL_PADDING = 7;

export const WIN_FONT_SIZE = 34;
export const WIN_TEXT_Y = 50;

export interface SymbolDef {
  key: string;
  label: string;
  asset: string;
  payout: number;
}

export const SYMBOLS: SymbolDef[] = [
  { key: 'skully', label: 'Skully', asset: '/assets/skully.png', payout: 5 },
  { key: 'helmlok', label: 'Helmlok', asset: '/assets/helmlok.png', payout: 10 },
  { key: 'flowerTop', label: 'Flower', asset: '/assets/flowerTop.png', payout: 15 },
  { key: 'eggHead', label: 'EggHead', asset: '/assets/eggHead.png', payout: 20 },
];

export const SYMBOL_KEYS: string[] = SYMBOLS.map((s) => s.key);
export const PAYTABLE: Record<string, number> = Object.fromEntries(
  SYMBOLS.map((s) => [s.key, s.payout]),
);
export const SYMBOL_BY_KEY: Record<string, SymbolDef> = Object.fromEntries(
  SYMBOLS.map((s) => [s.key, s]),
);

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function reelDuration(col: number): number {
  return SPIN_DURATION_BASE + col * SPIN_STAGGER;
}

export function reelPosition(elapsed: number, duration: number, travel: number): number {
  const t = Math.min(1, elapsed / duration);
  return travel * easeOutCubic(t);
}

export function fitSymbol(texW: number, texH: number, padding = SYMBOL_PADDING): { w: number; h: number } {
  const max = Math.min(CELL_W, CELL_H) - padding * 2;
  const scale = Math.min(max / texW, max / texH);
  return { w: texW * scale, h: texH * scale };
}
