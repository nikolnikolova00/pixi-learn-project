import {
  Application,
  Assets,
  CanvasSource,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
  UPDATE_PRIORITY,
  VideoSource,
} from 'pixi.js';
import {
  BANNER_COLOR,
  BANNER_FONT_SIZE,
  BANNER_Y,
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
  RAIN_COUNT,
  RAIN_ROT,
  RAIN_THICKNESS,
  VIDEO_RAIN_TINT,
} from '../shared/config';
import { createCheckeredCanvas, createRainStreakCanvas } from '../shared/canvases';
import { rainStreakCenter } from '../shared/race';
import type { RaceSim } from '../shared/race';
import type { StatsMeter } from '../../compare/shared/stats';

export class PixiRace {
  readonly app = new Application();

  private readonly stats: StatsMeter;
  private video: HTMLVideoElement | null = null;
  private rainVideo: HTMLVideoElement | null = null;
  private videoSource: VideoSource | null = null;
  private rainVideoSource: VideoSource | null = null;
  private bg!: Sprite;
  private rainBg!: Sprite;
  private boltsDirty = false;
  private planeSprites: Sprite[] = [];
  private rainSprites: Sprite[] = [];
  private bolts = new Graphics();
  private flash = new Graphics();
  private pick = new Graphics();
  private banner!: Text;

  constructor(stats: StatsMeter) {
    this.stats = stats;
  }

  async init(video: HTMLVideoElement, rainVideo: HTMLVideoElement): Promise<void> {
    this.video = video;
    this.rainVideo = rainVideo;

    await this.app.init({
      width: CANVAS_W,
      height: CANVAS_H,
      background: BG_FALLBACK,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      preference: 'webgl',
    });

    const loaded = await Promise.all(PLANES.map((plane) => Assets.load<Texture>(plane.asset)));

    const videoSource = new VideoSource({
      resource: video,
      autoPlay: true,
      loop: true,
      muted: true,
      playsinline: true,
      preload: true,
      autoLoad: true,
      updateFPS: 30,
    });
    this.videoSource = videoSource;
    this.bg = new Sprite(new Texture({ source: videoSource }));
    this.bg.width = CANVAS_W;
    this.bg.height = CANVAS_H;

    const rainVideoSource = new VideoSource({
      resource: rainVideo,
      autoPlay: true,
      loop: true,
      muted: true,
      playsinline: true,
      preload: true,
      autoLoad: true,
      updateFPS: 30,
    });
    this.rainVideoSource = rainVideoSource;
    this.rainBg = new Sprite(new Texture({ source: rainVideoSource }));
    this.rainBg.width = CANVAS_W;
    this.rainBg.height = CANVAS_H;
    this.rainBg.blendMode = 'add';
    this.rainBg.tint = VIDEO_RAIN_TINT;

    const dim = new Graphics();
    dim.rect(0, 0, CANVAS_W, CANVAS_H).fill({ color: DIM_COLOR, alpha: DIM_ALPHA });

    const checkeredTex = new Texture({
      source: new CanvasSource({ resource: createCheckeredCanvas() }),
    });
    const finish = new Sprite(checkeredTex);
    finish.anchor.set(0.5);
    finish.position.set(FINISH_X, FINISH_LINE_CY);
    finish.width = FINISH_LINE_W;
    finish.height = FINISH_LINE_H;

    const planesLayer = new Container();
    for (const texture of loaded) {
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5);
      sprite.width = PLANE_SIZE;
      sprite.height = PLANE_SIZE;
      planesLayer.addChild(sprite);
      this.planeSprites.push(sprite);
    }

    const rainTex = new Texture({
      source: new CanvasSource({ resource: createRainStreakCanvas(RAIN_THICKNESS, 22) }),
    });
    const rainLayer = new Container();
    for (let i = 0; i < RAIN_COUNT; i++) {
      const sprite = new Sprite(rainTex);
      sprite.anchor.set(0.5);
      sprite.width = RAIN_THICKNESS;
      sprite.tint = RAIN_COLOR;
      sprite.alpha = RAIN_ALPHA;
      sprite.rotation = RAIN_ROT;
      rainLayer.addChild(sprite);
      this.rainSprites.push(sprite);
    }

    this.banner = new Text({
      text: '',
      style: {
        fontFamily: 'Arial',
        fontSize: BANNER_FONT_SIZE,
        fontWeight: 'bold',
        fill: BANNER_COLOR,
        stroke: { color: 0x000000, width: 5 },
      },
    });
    this.banner.anchor.set(0.5);
    this.banner.position.set(CANVAS_W / 2, BANNER_Y);

    this.flash.rect(0, 0, CANVAS_W, CANVAS_H).fill(BOLT_CORE_COLOR);
    this.flash.visible = false;
    this.pick
      .moveTo(-14, -14)
      .lineTo(0, 0)
      .lineTo(14, -14)
      .stroke({ width: 4, color: PICK_COLOR, cap: 'round', join: 'round' });
    this.pick.visible = false;

    this.app.stage.addChild(
      this.bg,
      this.rainBg,
      dim,
      finish,
      planesLayer,
      rainLayer,
      this.bolts,
      this.flash,
      this.pick,
      this.banner,
    );

    this.instrument(this.stats);
  }

  setBanner(text: string): void {
    this.banner.text = text;
  }

  setActive(active: boolean): void {
    if (this.videoSource) this.videoSource.autoUpdate = active;
    if (this.rainVideoSource) this.rainVideoSource.autoUpdate = active;
    if (active) {
      this.app.ticker.start();
    } else {
      this.app.ticker.stop();
    }
  }

  sync(sim: RaceSim, activePick: number): void {
    const video = this.video;
    this.bg.visible = !!video && video.readyState >= 2 && video.videoWidth > 0;
    const rainVideo = this.rainVideo;
    this.rainBg.visible = !!rainVideo && rainVideo.readyState >= 2 && rainVideo.videoWidth > 0;

    for (const plane of sim.planes) {
      const sprite = this.planeSprites[plane.index];
      sprite.visible = plane.visible;
      sprite.position.set(plane.x, plane.y);
      sprite.rotation = plane.rotation;
      sprite.alpha = plane.alpha;
    }

    for (let i = 0; i < sim.rain.length; i++) {
      const drop = sim.rain[i];
      const sprite = this.rainSprites[i];
      const center = rainStreakCenter(drop, sim.time);
      sprite.position.set(center.cx, center.cy);
      sprite.height = drop.len;
    }

    const hasBolts = sim.bolts.length > 0;
    if (hasBolts || this.boltsDirty) {
      this.bolts.clear();
      if (hasBolts) {
        for (const bolt of sim.bolts) {
          const fade = 1 - bolt.elapsed / bolt.life;
          for (let i = 1; i < bolt.points.length; i++) {
            const a = bolt.points[i - 1];
            const b = bolt.points[i];
            this.bolts.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({
              width: BOLT_WIDTH_GLOW,
              color: BOLT_GLOW_COLOR,
              alpha: BOLT_GLOW_ALPHA * fade,
              cap: 'round',
            });
            this.bolts.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({
              width: BOLT_WIDTH_CORE,
              color: BOLT_CORE_COLOR,
              alpha: fade,
              cap: 'round',
            });
          }
        }
      }
      this.boltsDirty = hasBolts;
    }

    this.flash.visible = sim.flash > 0;
    this.flash.alpha = FLASH_ALPHA_MAX * sim.flash;

    const picked = sim.planes[activePick];
    this.pick.visible = picked.visible;
    if (picked.visible) {
      this.pick.position.set(picked.x, picked.y - PLANE_SIZE * 0.5 - 10);
    }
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

    this.app.ticker.add(
      () => {
        drawCalls = 0;
        frameStart = performance.now();
      },
      undefined,
      UPDATE_PRIORITY.LOW + 1,
    );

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
