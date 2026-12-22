import {
  BET,
  COUNT_MULTIPLIERS,
  INITIAL_BALANCE,
  MIN_MATCH,
  PAYLINE_ROW,
  PAYTABLE,
  REELS,
  ROWS,
  SYMBOL_KEYS,
} from './config';
import { mulberry32 } from './rng';

export interface Cell {
  row: number;
  col: number;
}

export interface SpinResult {
  grid: string[][];
  winAmount: number;
  winSymbol: string | null;
  winningCells: Cell[];
}

export function randomGrid(rng: () => number): string[][] {
  const grid: string[][] = [];

  for (let r = 0; r < ROWS; r++) {
    const row: string[] = [];
    for (let c = 0; c < REELS; c++) {
      row.push(SYMBOL_KEYS[Math.floor(rng() * SYMBOL_KEYS.length)]);
    }
    grid.push(row);
  }

  return grid;
}

export class SlotEngine {
  balance = INITIAL_BALANCE;
  readonly bet = BET;

  private readonly rng: () => number;

  constructor(seed: number) {
    this.rng = mulberry32(seed);
  }

  get canSpin(): boolean {
    return this.balance >= this.bet;
  }

  refill(): void {
    this.balance = INITIAL_BALANCE;
  }

  spin(): SpinResult {
    this.balance -= this.bet;

    const grid = randomGrid(this.rng);
    const line = grid[PAYLINE_ROW];

    let matchCount = 1;
    while (matchCount < REELS && line[matchCount] === line[0]) {
      matchCount++;
    }

    const winSymbol = matchCount >= MIN_MATCH ? line[0] : null;

    let winAmount = 0;
    const winningCells: Cell[] = [];

    if (winSymbol) {
      winAmount = PAYTABLE[winSymbol] * this.bet * (COUNT_MULTIPLIERS[matchCount] ?? 1);
      this.balance += winAmount;
      for (let c = 0; c < matchCount; c++) {
        winningCells.push({ row: PAYLINE_ROW, col: c });
      }
    }

    return { grid, winAmount, winSymbol, winningCells };
  }
}
