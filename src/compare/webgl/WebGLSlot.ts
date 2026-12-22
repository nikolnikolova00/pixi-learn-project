import {
  CANVAS_H,
  CANVAS_W,
  CELL_H,
  CELL_W,
  GRID_LINE,
  HIGHLIGHT_COLOR,
  PANEL_BG,
  PAYLINE_ROW,
  REEL_BG,
  REEL_H,
  REELS,
  REEL_W,
  REEL_X,
  REEL_Y,
  ROWS,
  SPIN_TRAVEL,
  SYMBOLS,
  SYMBOL_KEYS,
  fitSymbol,
  reelDuration,
  reelPosition,
} from '../shared/config';
import type { SpinResult } from '../shared/engine';
import { loadImage } from './glUtils';
import { createWhiteCanvas, QuadBatch, TextureAtlas } from './QuadBatch';
import type { ClipRect, UvRect } from './QuadBatch';

interface GLSymbol {
  uv: UvRect;
  w: number;
  h: number;
}

interface ReelState {
  strip: string[];
  pos: number;
  spinning: boolean;
  elapsed: number;
  duration: number;
}

function rgb(color: number): [number, number, number] {
  return [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
}

export class WebGLSlot {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderingContext;
  drawCalls = 0;

  private batch!: QuadBatch;
  private symbols: Record<string, GLSymbol> = {};
  private reels: ReelState[] = [];
  private highlightCells: SpinResult['winningCells'] = [];
  private pendingResult: SpinResult | null = null;
  private onSpinComplete: (() => void) | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CANVAS_W * dpr;
    this.canvas.height = CANVAS_H * dpr;

    const gl = this.canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('WebGL1 is not supported in this browser');
    this.gl = gl;
  }

  resize(displayWidth: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const factor = Math.min(4, Math.max(1, (displayWidth * dpr) / CANVAS_W));
    const width = Math.round(CANVAS_W * factor);
    const height = Math.round(CANVAS_H * factor);
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
  }

  async init(initialGrid: string[][]): Promise<void> {
    const gl = this.gl;

    this.batch = new QuadBatch(gl, CANVAS_W, CANVAS_H);

    const loaded = await Promise.all(
      SYMBOLS.map(async (def) => ({ def, image: await loadImage(def.asset) })),
    );

    const white = createWhiteCanvas();
    const atlas = new TextureAtlas(
      [
        ...loaded.map(({ def, image }) => ({
          key: def.key,
          source: image,
          width: image.naturalWidth,
          height: image.naturalHeight,
        })),
        { key: 'white', source: white, width: white.width, height: white.height },
      ],
      512,
    );
    this.batch.setAtlas(atlas);

    for (const { def, image } of loaded) {
      const fit = fitSymbol(image.naturalWidth, image.naturalHeight);
      this.symbols[def.key] = { uv: atlas.uv(def.key), w: fit.w, h: fit.h };
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.setGrid(initialGrid);
  }

  private setGrid(grid: string[][]): void {
    this.highlightCells = [];
    this.reels = [];

    for (let c = 0; c < REELS; c++) {
      const filler = new Array<string>(SPIN_TRAVEL).fill(SYMBOL_KEYS[0]);
      const targets = [grid[0][c], grid[1][c], grid[2][c]];
      this.reels.push({
        strip: [...filler, ...targets],
        pos: SPIN_TRAVEL,
        spinning: false,
        elapsed: 0,
        duration: 0,
      });
    }
  }

  startSpin(result: SpinResult, onComplete: () => void): void {
    this.highlightCells = [];
    this.pendingResult = result;
    this.onSpinComplete = onComplete;

    for (let c = 0; c < REELS; c++) {
      const filler = Array.from(
        { length: SPIN_TRAVEL },
        () => SYMBOL_KEYS[Math.floor(Math.random() * SYMBOL_KEYS.length)],
      );
      const targets = [result.grid[0][c], result.grid[1][c], result.grid[2][c]];
      this.reels[c] = {
        strip: [...filler, ...targets],
        pos: 0,
        spinning: true,
        elapsed: 0,
        duration: reelDuration(c),
      };
    }
  }

  update(dtMs: number): void {
    let anySpinning = false;

    for (const reel of this.reels) {
      if (!reel.spinning) continue;

      reel.elapsed += dtMs;
      reel.pos = reelPosition(reel.elapsed, reel.duration, SPIN_TRAVEL);

      if (reel.elapsed >= reel.duration) {
        reel.pos = SPIN_TRAVEL;
        reel.spinning = false;
      } else {
        anySpinning = true;
      }
    }

    if (!anySpinning && this.pendingResult) {
      const result = this.pendingResult;
      this.pendingResult = null;
      this.highlightCells = result.winningCells;

      const cb = this.onSpinComplete;
      this.onSpinComplete = null;
      cb?.();
    }
  }

  render(): void {
    const gl = this.gl;
    this.drawCalls = 0;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    const [bgR, bgG, bgB] = rgb(PANEL_BG);
    gl.clearColor(bgR, bgG, bgB, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const batch = this.batch;
    batch.begin();

    batch.quad(
      REEL_X - 6 + (REEL_W + 12) / 2,
      REEL_Y - 6 + (REEL_H + 12) / 2,
      REEL_W + 12,
      REEL_H + 12,
      0,
      null,
      REEL_BG,
      1,
    );

    for (let c = 1; c < REELS; c++) {
      batch.quad(REEL_X + c * CELL_W, REEL_Y + REEL_H / 2, 2, REEL_H, 0, null, GRID_LINE, 1);
    }
    for (let r = 1; r < ROWS; r++) {
      batch.quad(REEL_X + REEL_W / 2, REEL_Y + r * CELL_H, REEL_W, 2, 0, null, GRID_LINE, 1);
    }

    for (let c = 0; c < REELS; c++) {
      const x = REEL_X + c * CELL_W;
      const clip: ClipRect = [x, REEL_Y, x + CELL_W, REEL_Y + REEL_H];
      const reel = this.reels[c];
      const start = Math.max(0, Math.floor(reel.pos) - 1);
      const end = Math.min(reel.strip.length - 1, Math.floor(reel.pos) + 4);

      for (let k = start; k <= end; k++) {
        const cellY = REEL_Y + (k - reel.pos) * CELL_H;
        if (cellY + CELL_H <= REEL_Y || cellY >= REEL_Y + REEL_H) continue;

        const sym = this.symbols[reel.strip[k]];
        batch.quad(x + CELL_W / 2, cellY + CELL_H / 2, sym.w, sym.h, 0, sym.uv, 0xffffff, 1, clip);
      }
    }

    if (this.highlightCells.length > 0) {
      let minCol = REELS;
      let maxCol = -1;
      for (const cell of this.highlightCells) {
        minCol = Math.min(minCol, cell.col);
        maxCol = Math.max(maxCol, cell.col);
      }

      const x = REEL_X + minCol * CELL_W;
      const w = (maxCol - minCol + 1) * CELL_W;
      const y = REEL_Y + PAYLINE_ROW * CELL_H;
      const thickness = 4;

      batch.quad(x + w / 2, y + CELL_H / 2, w, CELL_H, 0, null, HIGHLIGHT_COLOR, 0.22);
      batch.quad(x + w / 2, y + thickness / 2, w, thickness, 0, null, HIGHLIGHT_COLOR, 0.95);
      batch.quad(x + w / 2, y + CELL_H - thickness / 2, w, thickness, 0, null, HIGHLIGHT_COLOR, 0.95);
      batch.quad(x + thickness / 2, y + CELL_H / 2, thickness, CELL_H, 0, null, HIGHLIGHT_COLOR, 0.95);
      batch.quad(x + w - thickness / 2, y + CELL_H / 2, thickness, CELL_H, 0, null, HIGHLIGHT_COLOR, 0.95);
    }

    this.drawCalls += batch.flush();
  }
}
