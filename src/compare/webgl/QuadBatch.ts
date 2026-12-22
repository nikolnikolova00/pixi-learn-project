import { createProgram } from './glUtils';

export interface UvRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export interface AtlasImage {
  key: string;
  source: TexImageSource;
  width: number;
  height: number;
}

export type ClipRect = readonly [number, number, number, number];

const ATLAS_GAP = 2;

export function createWhiteCanvas(size = 4): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export class TextureAtlas {
  readonly canvas: HTMLCanvasElement;
  private readonly rects = new Map<string, UvRect>();

  constructor(images: AtlasImage[], maxWidth: number) {
    const sorted = [...images].sort((a, b) => b.height - a.height);
    const placements: { image: AtlasImage; x: number; y: number }[] = [];
    let x = 0;
    let y = 0;
    let shelfHeight = 0;

    for (const image of sorted) {
      const cellW = image.width + ATLAS_GAP;
      const cellH = image.height + ATLAS_GAP;
      if (x > 0 && x + cellW > maxWidth) {
        x = 0;
        y += shelfHeight;
        shelfHeight = 0;
      }
      placements.push({ image, x, y });
      x += cellW;
      shelfHeight = Math.max(shelfHeight, cellH);
    }

    const width = maxWidth;
    const height = Math.max(1, y + shelfHeight);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not available');

    for (const placement of placements) {
      const { image, x: px, y: py } = placement;
      ctx.drawImage(image.source as CanvasImageSource, px, py);
      this.rects.set(image.key, {
        u0: px / width,
        v0: py / height,
        u1: (px + image.width) / width,
        v1: (py + image.height) / height,
      });
    }

    this.canvas = canvas;
  }

  uv(key: string): UvRect {
    const rect = this.rects.get(key);
    if (!rect) throw new Error(`Atlas: unknown key "${key}"`);
    return rect;
  }
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
attribute vec2 a_uv;
attribute vec4 a_color;
attribute vec4 a_clip;

uniform vec2 u_resolution;

varying vec2 v_uv;
varying vec4 v_color;
varying vec2 v_px;
varying vec4 v_clip;

void main() {
  v_uv = a_uv;
  v_color = a_color;
  v_px = a_pos;
  v_clip = a_clip;
  vec2 clip = (a_pos / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;

uniform sampler2D u_tex;

varying vec2 v_uv;
varying vec4 v_color;
varying vec2 v_px;
varying vec4 v_clip;

void main() {
  if (v_px.x < v_clip.x || v_px.y < v_clip.y || v_px.x > v_clip.z || v_px.y > v_clip.w) {
    discard;
  }
  vec4 tex = texture2D(u_tex, v_uv);
  gl_FragColor = vec4(tex.rgb * v_color.rgb, tex.a * v_color.a);
}
`;

const FLOATS_PER_VERTEX = 12;
const FLOATS_PER_QUAD = FLOATS_PER_VERTEX * 4;
const MAX_QUADS = 256;
const FULL_CLIP: ClipRect = [-100000, -100000, 100000, 100000];

interface Locations {
  aPos: number;
  aUv: number;
  aColor: number;
  aClip: number;
  uResolution: WebGLUniformLocation;
  uTex: WebGLUniformLocation;
}

function rgb(color: number): [number, number, number] {
  return [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
}

export class QuadBatch {
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly buffer: WebGLBuffer;
  private readonly indexBuffer: WebGLBuffer;
  private readonly loc: Locations;
  private readonly data = new Float32Array(MAX_QUADS * FLOATS_PER_QUAD);

  private atlasTex: WebGLTexture | null = null;
  private whiteUv: UvRect = { u0: 0, v0: 0, u1: 1, v1: 1 };
  private quadCount = 0;
  private resolutionW = 0;
  private resolutionH = 0;

  constructor(gl: WebGLRenderingContext, resolutionW: number, resolutionH: number) {
    this.gl = gl;
    this.resolutionW = resolutionW;
    this.resolutionH = resolutionH;
    this.program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);

    const buffer = gl.createBuffer();
    if (!buffer) throw new Error('WebGL: failed to create buffer');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    this.buffer = buffer;

    const indices = new Uint16Array(MAX_QUADS * 6);
    for (let i = 0; i < MAX_QUADS; i++) {
      const base = i * 4;
      const offset = i * 6;
      indices[offset] = base;
      indices[offset + 1] = base + 1;
      indices[offset + 2] = base + 2;
      indices[offset + 3] = base + 2;
      indices[offset + 4] = base + 1;
      indices[offset + 5] = base + 3;
    }
    const indexBuffer = gl.createBuffer();
    if (!indexBuffer) throw new Error('WebGL: failed to create index buffer');
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.indexBuffer = indexBuffer;

    this.loc = {
      aPos: gl.getAttribLocation(this.program, 'a_pos'),
      aUv: gl.getAttribLocation(this.program, 'a_uv'),
      aColor: gl.getAttribLocation(this.program, 'a_color'),
      aClip: gl.getAttribLocation(this.program, 'a_clip'),
      uResolution: gl.getUniformLocation(this.program, 'u_resolution')!,
      uTex: gl.getUniformLocation(this.program, 'u_tex')!,
    };
  }

  setAtlas(atlas: TextureAtlas): void {
    const gl = this.gl;
    const texture = gl.createTexture();
    if (!texture) throw new Error('WebGL: failed to create texture');

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.atlasTex = texture;
    this.whiteUv = atlas.uv('white');
  }

  begin(): void {
    this.quadCount = 0;
  }

  quad(
    cx: number,
    cy: number,
    w: number,
    h: number,
    rot: number,
    uv: UvRect | null,
    color: number,
    alpha: number,
    clip: ClipRect = FULL_CLIP,
  ): void {
    if (this.quadCount >= MAX_QUADS) return;

    const rect = uv ?? this.whiteUv;
    const [r, g, b] = rgb(color);
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const hw = w / 2;
    const hh = h / 2;
    const base = this.quadCount * FLOATS_PER_QUAD;
    const d = this.data;

    const corners: [number, number, number, number][] = [
      [-hw, -hh, rect.u0, rect.v0],
      [hw, -hh, rect.u1, rect.v0],
      [-hw, hh, rect.u0, rect.v1],
      [hw, hh, rect.u1, rect.v1],
    ];

    for (let i = 0; i < 4; i++) {
      const [lx, ly, u, v] = corners[i];
      const o = base + i * FLOATS_PER_VERTEX;
      d[o] = cx + lx * c - ly * s;
      d[o + 1] = cy + lx * s + ly * c;
      d[o + 2] = u;
      d[o + 3] = v;
      d[o + 4] = r;
      d[o + 5] = g;
      d[o + 6] = b;
      d[o + 7] = alpha;
      d[o + 8] = clip[0];
      d[o + 9] = clip[1];
      d[o + 10] = clip[2];
      d[o + 11] = clip[3];
    }

    this.quadCount++;
  }

  segment(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thickness: number,
    color: number,
    alpha: number,
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.001) return;
    this.quad((x0 + x1) / 2, (y0 + y1) / 2, len, thickness, Math.atan2(dy, dx), null, color, alpha);
  }

  flush(texture?: WebGLTexture): number {
    if (this.quadCount === 0) return 0;

    const gl = this.gl;
    const tex = texture ?? this.atlasTex;
    if (!tex) throw new Error('QuadBatch: no texture bound');

    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(this.loc.uResolution, this.resolutionW, this.resolutionH);
    gl.uniform1i(this.loc.uTex, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.quadCount * FLOATS_PER_QUAD));

    const stride = FLOATS_PER_VERTEX * 4;
    gl.enableVertexAttribArray(this.loc.aPos);
    gl.vertexAttribPointer(this.loc.aPos, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.loc.aUv);
    gl.vertexAttribPointer(this.loc.aUv, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(this.loc.aColor);
    gl.vertexAttribPointer(this.loc.aColor, 4, gl.FLOAT, false, stride, 16);
    gl.enableVertexAttribArray(this.loc.aClip);
    gl.vertexAttribPointer(this.loc.aClip, 4, gl.FLOAT, false, stride, 32);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.drawElements(gl.TRIANGLES, this.quadCount * 6, gl.UNSIGNED_SHORT, 0);

    this.quadCount = 0;
    return 1;
  }
}
