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
import { createProgram, createSolidTexture, createTexture, createUnitQuad, loadImage } from './glUtils';

const VERTEX_SHADER = `
attribute vec2 a_pos;
attribute vec2 a_uv;

uniform vec2 u_resolution;
uniform vec4 u_rect;

varying vec2 v_uv;

void main() {
  vec2 p = u_rect.xy + a_pos * u_rect.zw;
  vec2 clip = (p / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_uv;
}
`;

const FRAGMENT_SHADER = `
precision mediump float;

uniform sampler2D u_tex;
uniform vec4 u_color;
uniform float u_use_tex;

varying vec2 v_uv;

void main() {
  vec4 tex = texture2D(u_tex, v_uv);
  vec4 c = mix(vec4(1.0), tex, u_use_tex);
  gl_FragColor = vec4(c.rgb * u_color.rgb, c.a * u_color.a);
}
`;

interface GLSymbol {
  texture: WebGLTexture;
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

interface Locations {
  aPos: number;
  aUv: number;
  uResolution: WebGLUniformLocation;
  uRect: WebGLUniformLocation;
  uTex: WebGLUniformLocation;
  uColor: WebGLUniformLocation;
  uUseTex: WebGLUniformLocation;
}

function rgb(color: number): [number, number, number] {
  return [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
}

export class WebGLSlot {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderingContext;
  drawCalls = 0;

  private program!: WebGLProgram;
  private quad!: WebGLBuffer;
  private whiteTex!: WebGLTexture;
  private loc!: Locations;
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

  async init(initialGrid: string[][]): Promise<void> {
    const gl = this.gl;

    this.program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
    this.quad = createUnitQuad(gl);
    this.whiteTex = createSolidTexture(gl);

    this.loc = {
      aPos: gl.getAttribLocation(this.program, 'a_pos'),
      aUv: gl.getAttribLocation(this.program, 'a_uv'),
      uResolution: gl.getUniformLocation(this.program, 'u_resolution')!,
      uRect: gl.getUniformLocation(this.program, 'u_rect')!,
      uTex: gl.getUniformLocation(this.program, 'u_tex')!,
      uColor: gl.getUniformLocation(this.program, 'u_color')!,
      uUseTex: gl.getUniformLocation(this.program, 'u_use_tex')!,
    };

    const loaded = await Promise.all(
      SYMBOLS.map(async (def) => ({ def, image: await loadImage(def.asset) })),
    );

    for (const { def, image } of loaded) {
      const texture = createTexture(gl, image);
      const fit = fitSymbol(image.naturalWidth, image.naturalHeight);
      this.symbols[def.key] = { texture, w: fit.w, h: fit.h };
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
    const dpr = this.canvas.width / CANVAS_W;
    this.drawCalls = 0;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.SCISSOR_TEST);

    const [bgR, bgG, bgB] = rgb(PANEL_BG);
    gl.clearColor(bgR, bgG, bgB, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(this.loc.aPos);
    gl.vertexAttribPointer(this.loc.aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(this.loc.aUv);
    gl.vertexAttribPointer(this.loc.aUv, 2, gl.FLOAT, false, 16, 8);
    gl.uniform2f(this.loc.uResolution, CANVAS_W, CANVAS_H);
    gl.uniform1i(this.loc.uTex, 0);

    this.drawRect(REEL_X - 6, REEL_Y - 6, REEL_W + 12, REEL_H + 12, REEL_BG, 1);

    for (let c = 1; c < REELS; c++) {
      this.drawRect(REEL_X + c * CELL_W - 1, REEL_Y, 2, REEL_H, GRID_LINE, 1);
    }
    for (let r = 1; r < ROWS; r++) {
      this.drawRect(REEL_X, REEL_Y + r * CELL_H - 1, REEL_W, 2, GRID_LINE, 1);
    }

    for (let c = 0; c < REELS; c++) {
      const x = REEL_X + c * CELL_W;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(
        Math.round(x * dpr),
        Math.round(this.canvas.height - (REEL_Y + REEL_H) * dpr),
        Math.round(CELL_W * dpr),
        Math.round(REEL_H * dpr),
      );

      const reel = this.reels[c];
      const start = Math.max(0, Math.floor(reel.pos) - 1);
      const end = Math.min(reel.strip.length - 1, Math.floor(reel.pos) + 4);

      for (let k = start; k <= end; k++) {
        const cellY = REEL_Y + (k - reel.pos) * CELL_H;
        if (cellY + CELL_H <= REEL_Y || cellY >= REEL_Y + REEL_H) continue;

        const sym = this.symbols[reel.strip[k]];
        this.drawSymbol(sym, x + (CELL_W - sym.w) / 2, cellY + (CELL_H - sym.h) / 2);
      }

      gl.disable(gl.SCISSOR_TEST);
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

      this.drawRect(x, y, w, CELL_H, HIGHLIGHT_COLOR, 0.22);
      this.drawRect(x, y, w, thickness, HIGHLIGHT_COLOR, 0.95);
      this.drawRect(x, y + CELL_H - thickness, w, thickness, HIGHLIGHT_COLOR, 0.95);
      this.drawRect(x, y, thickness, CELL_H, HIGHLIGHT_COLOR, 0.95);
      this.drawRect(x + w - thickness, y, thickness, CELL_H, HIGHLIGHT_COLOR, 0.95);
    }
  }

  private drawRect(x: number, y: number, w: number, h: number, color: number, alpha: number): void {
    const gl = this.gl;
    const [r, g, b] = rgb(color);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
    gl.uniform4f(this.loc.uRect, x, y, w, h);
    gl.uniform4f(this.loc.uColor, r, g, b, alpha);
    gl.uniform1f(this.loc.uUseTex, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.drawCalls++;
  }

  private drawSymbol(sym: GLSymbol, x: number, y: number): void {
    const gl = this.gl;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sym.texture);
    gl.uniform4f(this.loc.uRect, x, y, sym.w, sym.h);
    gl.uniform4f(this.loc.uColor, 1, 1, 1, 1);
    gl.uniform1f(this.loc.uUseTex, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.drawCalls++;
  }
}
