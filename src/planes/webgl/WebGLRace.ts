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
  VIDEO_RAIN_TINT,
} from '../shared/config';
import { createCheckeredCanvas, createRainStreakCanvas } from '../shared/canvases';
import { rainStreakCenter } from '../shared/race';
import type { RaceSim } from '../shared/race';
import { loadImage } from '../../compare/webgl/glUtils';
import { createWhiteCanvas, QuadBatch, TextureAtlas } from '../../compare/webgl/QuadBatch';
import type { UvRect } from '../../compare/webgl/QuadBatch';

const FULL_UV: UvRect = { u0: 0, v0: 0, u1: 1, v1: 1 };

function rgb(color: number): [number, number, number] {
  return [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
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

  private batch!: QuadBatch;
  private videoTex!: WebGLTexture;
  private rainVideoTex!: WebGLTexture;
  private planeUvs: UvRect[] = [];
  private checkeredUv!: UvRect;
  private rainUv!: UvRect;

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

  async init(): Promise<void> {
    const gl = this.gl;

    this.batch = new QuadBatch(gl, CANVAS_W, CANVAS_H);
    this.videoTex = createVideoTexture(gl);
    this.rainVideoTex = createVideoTexture(gl);

    const images = await Promise.all(PLANES.map((plane) => loadImage(plane.asset)));
    const checkered = createCheckeredCanvas();
    const rain = createRainStreakCanvas(RAIN_THICKNESS, 22);
    const white = createWhiteCanvas();

    const atlas = new TextureAtlas(
      [
        ...images.map((image, i) => ({
          key: `plane-${i}`,
          source: image,
          width: image.naturalWidth,
          height: image.naturalHeight,
        })),
        { key: 'checkered', source: checkered, width: checkered.width, height: checkered.height },
        { key: 'rain', source: rain, width: rain.width, height: rain.height },
        { key: 'white', source: white, width: white.width, height: white.height },
      ],
      1024,
    );
    this.batch.setAtlas(atlas);

    this.planeUvs = PLANES.map((plane) => atlas.uv(`plane-${plane.index}`));
    this.checkeredUv = atlas.uv('checkered');
    this.rainUv = atlas.uv('rain');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  private uploadVideo(texture: WebGLTexture, video: HTMLVideoElement): boolean {
    if (video.readyState < 2 || video.videoWidth === 0) return false;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    return true;
  }

  render(sim: RaceSim, activePick: number, video: HTMLVideoElement, rainVideo: HTMLVideoElement): void {
    const gl = this.gl;
    this.drawCalls = 0;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    const [bgR, bgG, bgB] = rgb(BG_FALLBACK);
    gl.clearColor(bgR, bgG, bgB, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const batch = this.batch;

    if (this.uploadVideo(this.videoTex, video)) {
      batch.begin();
      batch.quad(CANVAS_W / 2, CANVAS_H / 2, CANVAS_W, CANVAS_H, 0, FULL_UV, 0xffffff, 1);
      this.drawCalls += batch.flush(this.videoTex);
    }

    if (this.uploadVideo(this.rainVideoTex, rainVideo)) {
      gl.blendFunc(gl.ONE, gl.ONE);
      batch.begin();
      batch.quad(CANVAS_W / 2, CANVAS_H / 2, CANVAS_W, CANVAS_H, 0, FULL_UV, VIDEO_RAIN_TINT, 1);
      this.drawCalls += batch.flush(this.rainVideoTex);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    batch.begin();

    batch.quad(CANVAS_W / 2, CANVAS_H / 2, CANVAS_W, CANVAS_H, 0, null, DIM_COLOR, DIM_ALPHA);

    batch.quad(
      FINISH_X,
      FINISH_LINE_CY,
      FINISH_LINE_W,
      FINISH_LINE_H,
      0,
      this.checkeredUv,
      0xffffff,
      1,
    );

    for (const plane of sim.planes) {
      if (!plane.visible) continue;
      batch.quad(
        plane.x,
        plane.y,
        PLANE_SIZE,
        PLANE_SIZE,
        plane.rotation,
        this.planeUvs[plane.index],
        0xffffff,
        plane.alpha,
      );
    }

    for (const drop of sim.rain) {
      const center = rainStreakCenter(drop, sim.time);
      batch.quad(center.cx, center.cy, RAIN_THICKNESS, drop.len, RAIN_ROT, this.rainUv, RAIN_COLOR, RAIN_ALPHA);
    }

    for (const bolt of sim.bolts) {
      const fade = 1 - bolt.elapsed / bolt.life;
      for (let i = 1; i < bolt.points.length; i++) {
        const a = bolt.points[i - 1];
        const b = bolt.points[i];
        batch.segment(a.x, a.y, b.x, b.y, BOLT_WIDTH_GLOW, BOLT_GLOW_COLOR, BOLT_GLOW_ALPHA * fade);
        batch.segment(a.x, a.y, b.x, b.y, BOLT_WIDTH_CORE, BOLT_CORE_COLOR, fade);
      }
    }

    if (sim.flash > 0) {
      batch.quad(
        CANVAS_W / 2,
        CANVAS_H / 2,
        CANVAS_W,
        CANVAS_H,
        0,
        null,
        BOLT_CORE_COLOR,
        FLASH_ALPHA_MAX * sim.flash,
      );
    }

    const picked = sim.planes[activePick];
    if (picked.visible) {
      const tipY = picked.y - PLANE_SIZE * 0.5 - 10;
      const leftX = picked.x - 14;
      const rightX = picked.x + 14;
      batch.segment(leftX, tipY - 14, picked.x, tipY, 4, PICK_COLOR, 1);
      batch.segment(picked.x, tipY, rightX, tipY - 14, 4, PICK_COLOR, 1);
    }

    this.drawCalls += batch.flush();
  }
}
