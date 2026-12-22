import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  Text,
  UPDATE_PRIORITY,
} from 'pixi.js';
import type { Texture } from 'pixi.js';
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
  WIN_FONT_SIZE,
  WIN_TEXT_Y,
  fitSymbol,
  reelDuration,
  reelPosition,
} from '../shared/config';
import type { Cell, SpinResult } from '../shared/engine';
import type { StatsMeter } from '../shared/stats';

interface ReelState {
  strip: string[];
  pos: number;
  spinning: boolean;
  elapsed: number;
  duration: number;
}

const MAX_VISIBLE_PER_COL = 6;

export class PixiSlot {
  readonly app = new Application();

  private readonly stats: StatsMeter;
  private readonly reelLayer = new Container();
  private readonly highlight = new Graphics();
  private winText!: Text;
  private textures: Record<string, Texture> = {};
  private fits: Record<string, { w: number; h: number }> = {};
  private reels: ReelState[] = [];
  private spritesByCol: Sprite[][] = [];
  private pendingResult: SpinResult | null = null;
  private onSpinComplete: (() => void) | null = null;

  constructor(stats: StatsMeter) {
    this.stats = stats;
  }

  async init(initialGrid: string[][]): Promise<void> {
    await this.app.init({
      width: CANVAS_W,
      height: CANVAS_H,
      background: PANEL_BG,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      preference: 'webgl',
    });

    const loaded = await Promise.all(
      SYMBOLS.map(async (def) => ({ def, texture: await Assets.load<Texture>(def.asset) })),
    );

    for (const { def, texture } of loaded) {
      this.textures[def.key] = texture;
      this.fits[def.key] = fitSymbol(texture.width, texture.height);
    }

    const frame = new Graphics();
    frame.rect(REEL_X - 6, REEL_Y - 6, REEL_W + 12, REEL_H + 12).fill(REEL_BG);
    for (let c = 1; c < REELS; c++) {
      frame.rect(REEL_X + c * CELL_W - 1, REEL_Y, 2, REEL_H).fill(GRID_LINE);
    }
    for (let r = 1; r < ROWS; r++) {
      frame.rect(REEL_X, REEL_Y + r * CELL_H - 1, REEL_W, 2).fill(GRID_LINE);
    }

    const mask = new Graphics();
    mask.rect(REEL_X, REEL_Y, REEL_W, REEL_H).fill(0xffffff);
    this.reelLayer.mask = mask;

    this.winText = new Text({
      text: '',
      style: {
        fontFamily: 'Arial',
        fontSize: WIN_FONT_SIZE,
        fontWeight: 'bold',
        fill: HIGHLIGHT_COLOR,
        stroke: { color: 0x000000, width: 5 },
      },
    });
    this.winText.anchor.set(0.5);
    this.winText.position.set(CANVAS_W / 2, WIN_TEXT_Y);

    this.app.stage.addChild(frame, this.reelLayer, this.highlight, this.winText, mask);

    for (let c = 0; c < REELS; c++) {
      const pool: Sprite[] = [];
      for (let i = 0; i < MAX_VISIBLE_PER_COL; i++) {
        const sprite = new Sprite(this.textures[SYMBOL_KEYS[0]]);
        sprite.visible = false;
        this.reelLayer.addChild(sprite);
        pool.push(sprite);
      }
      this.spritesByCol.push(pool);
    }

    this.setGrid(initialGrid);
    this.refreshReels();

    this.app.ticker.add((ticker) => {
      this.update(ticker.deltaMS);
      this.refreshReels();
    });

    this.instrument(this.stats);
  }

  startSpin(result: SpinResult, onComplete: () => void): void {
    this.showHighlight([]);
    this.winText.text = '';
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

  private setGrid(grid: string[][]): void {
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

  private update(dtMs: number): void {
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
      this.showHighlight(result.winningCells);
      this.winText.text = result.winAmount > 0 ? `WIN +${result.winAmount}` : '';

      const cb = this.onSpinComplete;
      this.onSpinComplete = null;
      cb?.();
    }
  }

  private refreshReels(): void {
    for (let c = 0; c < REELS; c++) {
      const reel = this.reels[c];
      const pool = this.spritesByCol[c];
      const x = REEL_X + c * CELL_W;
      let index = 0;

      const start = Math.max(0, Math.floor(reel.pos) - 1);
      const end = Math.min(reel.strip.length - 1, Math.floor(reel.pos) + 4);

      for (let k = start; k <= end; k++) {
        const cellY = REEL_Y + (k - reel.pos) * CELL_H;
        if (cellY + CELL_H <= REEL_Y || cellY >= REEL_Y + REEL_H) continue;

        const key = reel.strip[k];
        const fit = this.fits[key];
        const sprite = pool[index++];
        sprite.texture = this.textures[key];
        sprite.width = fit.w;
        sprite.height = fit.h;
        sprite.position.set(x + (CELL_W - fit.w) / 2, cellY + (CELL_H - fit.h) / 2);
        sprite.visible = true;
      }

      for (; index < pool.length; index++) {
        pool[index].visible = false;
      }
    }
  }

  private showHighlight(cells: Cell[]): void {
    this.highlight.clear();

    if (cells.length === 0) {
      this.highlight.visible = false;
      return;
    }

    let minCol = REELS;
    let maxCol = -1;
    for (const cell of cells) {
      minCol = Math.min(minCol, cell.col);
      maxCol = Math.max(maxCol, cell.col);
    }

    const x = REEL_X + minCol * CELL_W;
    const w = (maxCol - minCol + 1) * CELL_W;
    const y = REEL_Y + PAYLINE_ROW * CELL_H;
    const t = 4;

    this.highlight.rect(x, y, w, CELL_H).fill({ color: HIGHLIGHT_COLOR, alpha: 0.22 });
    this.highlight.rect(x, y, w, t).fill({ color: HIGHLIGHT_COLOR, alpha: 0.95 });
    this.highlight.rect(x, y + CELL_H - t, w, t).fill({ color: HIGHLIGHT_COLOR, alpha: 0.95 });
    this.highlight.rect(x, y, t, CELL_H).fill({ color: HIGHLIGHT_COLOR, alpha: 0.95 });
    this.highlight.rect(x + w - t, y, t, CELL_H).fill({ color: HIGHLIGHT_COLOR, alpha: 0.95 });
    this.highlight.visible = true;
  }

  private instrument(stats: StatsMeter): void {
    const gl = (this.app.renderer as unknown as { gl: WebGL2RenderingContext }).gl;
    let drawCalls = 0;

    const methods = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const;

    for (const name of methods) {
      const original = gl[name] as unknown as ((...args: unknown[]) => unknown) | undefined;
      if (!original) continue;

      (gl as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
        drawCalls++;
        return original.apply(gl, args);
      };
    }

    let frameStart = performance.now();

    // Runs right before Pixi renders (TickerPlugin registers app.render at LOW priority)
    this.app.ticker.add(
      () => {
        drawCalls = 0;
        frameStart = performance.now();
      },
      undefined,
      UPDATE_PRIORITY.LOW + 1,
    );

    // Runs right after Pixi has rendered
    this.app.ticker.add(
      (ticker) => {
        const now = performance.now();
        stats.frame(ticker.deltaMS, now - frameStart, drawCalls);
      },
      undefined,
      UPDATE_PRIORITY.UTILITY,
    );
  }
}
