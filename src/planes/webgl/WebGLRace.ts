import {
  BG_FALLBACK,
  BOLT_CORE_COLOR,
  BOLT_GLOW_ALPHA,
  BOLT_GLOW_COLOR,
  BOLT_WIDTH_CORE,
  BOLT_WIDTH_GLOW,
  CANVAS_H,
  CANVAS_W,
  DIM_ALPHA,
  DIM_COLOR,
  FINISH_LINE_CY,
  FINISH_LINE_H,
  FINISH_LINE_W,
  FINISH_X,
  FLASH_ALPHA_MAX,
  PICK_COLOR,
  PLANES,
  PLANE_SIZE,
  RAIN_ALPHA,
  RAIN_COLOR,
  RAIN_ROT,
  RAIN_THICKNESS,
} from '../shared/config';
import { createCheckeredCanvas, createRainStreakCanvas } from '../shared/canvases';
import { rainStreakCenter } from '../shared/race';
import type { RaceSim } from '../shared/race';
import { createProgram, createSolidTexture, createTexture, createUnitQuad, loadImage } from '../../compare/webgl/glUtils';

const VERTEX_SHADER = `
attribute vec2 a_pos;
attribute vec2 a_uv;

uniform vec2 u_resolution;
uniform vec2 u_center;
uniform vec2 u_size;
uniform float u_rot;

varying vec2 v_uv;

void main() {
  vec2 local = (a_pos - 0.5) * u_size;
  float c = cos(u_rot);
  float s = sin(u_rot);
  vec2 rotated = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
  vec2 p = u_center + rotated;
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

interface Locations {
  aPos: number;
  aUv: number;
  uResolution: WebGLUniformLocation;
  uCenter: WebGLUniformLocation;
  uSize: WebGLUniformLocation;
  uRot: WebGLUniformLocation;
  uTex: WebGLUniformLocation;
  uColor: WebGLUniformLocation;
  uUseTex: WebGLUniformLocation;
}

function rgb(color: number): [number, number, number] {
  return [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
}

function createSourceTexture(gl: WebGLRenderingContext, source: TexImageSource): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error('WebGL: failed to create texture');

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  return texture;
}

function createVideoTexture(gl: WebGLRenderingContext): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error('WebGL: failed to create texture');

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([10, 22, 38, 255]),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  return texture;
}

export class WebGLRace {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderingContext;
  drawCalls = 0;

  private program!: WebGLProgram;
  private quad!: WebGLBuffer;
  private whiteTex!: WebGLTexture;
  private videoTex!: WebGLTexture;
  private checkeredTex!: WebGLTexture;
  private rainTex!: WebGLTexture;
  private planeTex: WebGLTexture[] = [];
  private loc!: Locations;

  constructor() {
    this.canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CANVAS_W * dpr;
    this.canvas.height = CANVAS_H * dpr;

    const gl = this.canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('WebGL1 is not supported in this browser');
    this.gl = gl;
  }

  async init(): Promise<void> {
    const gl = this.gl;

    this.program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
    this.quad = createUnitQuad(gl);
    this.whiteTex = createSolidTexture(gl);
    this.videoTex = createVideoTexture(gl);
    this.checkeredTex = createSourceTexture(gl, createCheckeredCanvas());
    this.rainTex = createSourceTexture(gl, createRainStreakCanvas(RAIN_THICKNESS, 22));

    this.loc = {
      aPos: gl.getAttribLocation(this.program, 'a_pos'),
      aUv: gl.getAttribLocation(this.program, 'a_uv'),
      uResolution: gl.getUniformLocation(this.program, 'u_resolution')!,
      uCenter: gl.getUniformLocation(this.program, 'u_center')!,
      uSize: gl.getUniformLocation(this.program, 'u_size')!,
      uRot: gl.getUniformLocation(this.program, 'u_rot')!,
      uTex: gl.getUniformLocation(this.program, 'u_tex')!,
      uColor: gl.getUniformLocation(this.program, 'u_color')!,
      uUseTex: gl.getUniformLocation(this.program, 'u_use_tex')!,
    };

    const images = await Promise.all(PLANES.map((plane) => loadImage(plane.asset)));
    this.planeTex = images.map((image) => createTexture(gl, image));

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  render(sim: RaceSim, activePick: number, video: HTMLVideoElement): void {
    const gl = this.gl;
    this.drawCalls = 0;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    const [bgR, bgG, bgB] = rgb(BG_FALLBACK);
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

    const videoReady = video.readyState >= 2 && video.videoWidth > 0;
    if (videoReady) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      this.drawQuad(this.videoTex, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W, CANVAS_H, 0, 0xffffff, 1, 1);
    }

    this.drawQuad(this.whiteTex, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W, CANVAS_H, 0, DIM_COLOR, DIM_ALPHA, 0);

    this.drawQuad(this.checkeredTex, FINISH_X, FINISH_LINE_CY, FINISH_LINE_W, FINISH_LINE_H, 0, 0xffffff, 1, 1);

    for (const plane of sim.planes) {
      if (!plane.visible) continue;
      this.drawQuad(
        this.planeTex[plane.index],
        plane.x,
        plane.y,
        PLANE_SIZE,
        PLANE_SIZE,
        plane.rotation,
        0xffffff,
        plane.alpha,
        1,
      );
    }

    for (const drop of sim.rain) {
      const center = rainStreakCenter(drop, sim.time);
      this.drawQuad(this.rainTex, center.cx, center.cy, RAIN_THICKNESS, drop.len, RAIN_ROT, RAIN_COLOR, RAIN_ALPHA, 1);
    }

    for (const bolt of sim.bolts) {
      const fade = 1 - bolt.elapsed / bolt.life;
      for (let i = 1; i < bolt.points.length; i++) {
        const a = bolt.points[i - 1];
        const b = bolt.points[i];
        this.drawSegment(a.x, a.y, b.x, b.y, BOLT_WIDTH_GLOW, BOLT_GLOW_COLOR, BOLT_GLOW_ALPHA * fade);
        this.drawSegment(a.x, a.y, b.x, b.y, BOLT_WIDTH_CORE, BOLT_CORE_COLOR, fade);
      }
    }

    if (sim.flash > 0) {
      this.drawQuad(
        this.whiteTex,
        CANVAS_W / 2,
        CANVAS_H / 2,
        CANVAS_W,
        CANVAS_H,
        0,
        BOLT_CORE_COLOR,
        FLASH_ALPHA_MAX * sim.flash,
        0,
      );
    }

    const picked = sim.planes[activePick];
    if (picked.visible) {
      const tipY = picked.y - PLANE_SIZE * 0.5 - 10;
      const leftX = picked.x - 14;
      const rightX = picked.x + 14;
      this.drawSegment(leftX, tipY - 14, picked.x, tipY, 4, PICK_COLOR, 1);
      this.drawSegment(picked.x, tipY, rightX, tipY - 14, 4, PICK_COLOR, 1);
    }
  }

  private drawQuad(
    texture: WebGLTexture,
    cx: number,
    cy: number,
    w: number,
    h: number,
    rot: number,
    color: number,
    alpha: number,
    useTex: number,
  ): void {
    const gl = this.gl;
    const [r, g, b] = rgb(color);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform2f(this.loc.uCenter, cx, cy);
    gl.uniform2f(this.loc.uSize, w, h);
    gl.uniform1f(this.loc.uRot, rot);
    gl.uniform4f(this.loc.uColor, r, g, b, alpha);
    gl.uniform1f(this.loc.uUseTex, useTex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.drawCalls++;
  }

  private drawSegment(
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
    this.drawQuad(this.whiteTex, (x0 + x1) / 2, (y0 + y1) / 2, len, thickness, Math.atan2(dy, dx), color, alpha, 0);
  }
}
