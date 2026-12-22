import {
  CANVAS_H,
  CANVAS_W,
  FALL_DURATION,
  FLASH_MS,
  PLANE_COUNT,
  PLANES,
  RACE_DURATION,
  RAIN_COUNT,
  RAIN_LEN_MAX,
  RAIN_LEN_MIN,
  RAIN_ROT,
  RAIN_SPEED_MAX,
  RAIN_SPEED_MIN,
  START_X,
  STRIKE_BOLT_MS,
  TRACK_LEN,
  laneY,
} from './config';
import { mulberry32 } from '../../compare/shared/rng';

export interface PlanePlan {
  index: number;
  isWinner: boolean;
  speedFactor: number;
  strikeProgress: number;
  fallDir: number;
  bobPhase: number;
  bobAmp: number;
  boltSeed: number;
}

export interface RacePlan {
  planes: PlanePlan[];
  winnerIndex: number;
}

export class PlaneRaceEngine {
  private readonly rng: () => number;

  constructor(seed: number) {
    this.rng = mulberry32(seed);
  }

  startRace(): RacePlan {
    const winnerIndex = Math.floor(this.rng() * PLANE_COUNT);

    const planes: PlanePlan[] = PLANES.map((plane) => {
      const isWinner = plane.index === winnerIndex;
      return {
        index: plane.index,
        isWinner,
        speedFactor: isWinner ? 1 : 0.86 + this.rng() * 0.2,
        strikeProgress: isWinner ? 0 : 0.26 + this.rng() * 0.52,
        fallDir: this.rng() < 0.5 ? -1 : 1,
        bobPhase: this.rng() * Math.PI * 2,
        bobAmp: 6 + this.rng() * 5,
        boltSeed: Math.floor(this.rng() * 1_000_000_000),
      };
    });

    return { planes, winnerIndex };
  }
}

export interface BoltPoint {
  x: number;
  y: number;
}

export interface BoltState {
  points: BoltPoint[];
  elapsed: number;
  life: number;
}

export interface PlaneState {
  index: number;
  x: number;
  y: number;
  rotation: number;
  alpha: number;
  progress: number;
  state: 'flying' | 'falling' | 'down' | 'finished';
  struck: boolean;
  fallElapsed: number;
  fallDir: number;
  isWinner: boolean;
  visible: boolean;
}

export interface RainDrop {
  x: number;
  y0: number;
  len: number;
  speed: number;
}

export function rainStreakCenter(drop: RainDrop, timeMs: number): { cx: number; cy: number } {
  const total = CANVAS_H + drop.len;
  const headY = ((drop.y0 + timeMs * 0.001 * drop.speed) % total) - drop.len;
  const half = drop.len / 2;
  return {
    cx: drop.x + half * Math.sin(RAIN_ROT),
    cy: headY - half * Math.cos(RAIN_ROT),
  };
}

export class RaceSim {
  phase: 'idle' | 'racing' | 'finished' = 'idle';
  elapsed = 0;
  time = 0;
  winnerIndex = -1;
  flash = 0;

  readonly planes: PlaneState[] = [];
  readonly bolts: BoltState[] = [];
  readonly rain: RainDrop[] = [];

  private plans: PlanePlan[] = [];

  constructor() {
    for (let i = 0; i < PLANE_COUNT; i++) {
      this.planes.push({
        index: i,
        x: START_X,
        y: laneY(i),
        rotation: 0,
        alpha: 1,
        progress: 0,
        state: 'flying',
        struck: false,
        fallElapsed: 0,
        fallDir: 1,
        isWinner: false,
        visible: true,
      });
    }

    const rng = mulberry32(2024);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const len = RAIN_LEN_MIN + rng() * (RAIN_LEN_MAX - RAIN_LEN_MIN);
      this.rain.push({
        x: rng() * (CANVAS_W + 80) - 40,
        y0: rng() * (CANVAS_H + RAIN_LEN_MAX),
        len,
        speed: RAIN_SPEED_MIN + rng() * (RAIN_SPEED_MAX - RAIN_SPEED_MIN),
      });
    }
  }

  setLineup(): void {
    this.phase = 'idle';
    this.elapsed = 0;
    this.winnerIndex = -1;
    this.flash = 0;
    this.bolts.length = 0;
    this.plans = [];

    for (const plane of this.planes) {
      plane.x = START_X;
      plane.y = laneY(plane.index);
      plane.rotation = 0;
      plane.alpha = 1;
      plane.progress = 0;
      plane.state = 'flying';
      plane.struck = false;
      plane.fallElapsed = 0;
      plane.fallDir = 1;
      plane.isWinner = false;
      plane.visible = true;
    }
  }

  start(plan: RacePlan): void {
    this.plans = plan.planes;
    this.phase = 'racing';
    this.elapsed = 0;
    this.winnerIndex = plan.winnerIndex;
    this.flash = 0;
    this.bolts.length = 0;

    for (const plane of this.planes) {
      const planItem = plan.planes[plane.index];
      plane.x = START_X;
      plane.y = laneY(plane.index);
      plane.rotation = 0;
      plane.alpha = 1;
      plane.progress = 0;
      plane.state = 'flying';
      plane.struck = false;
      plane.fallElapsed = 0;
      plane.fallDir = planItem.fallDir;
      plane.isWinner = planItem.isWinner;
      plane.visible = true;
    }
  }

  update(dtMs: number): void {
    this.time += dtMs;

    if (this.phase === 'idle') {
      for (const plane of this.planes) {
        plane.y = laneY(plane.index) + Math.sin(this.time * 0.002 + plane.index) * 4;
      }
      return;
    }

    if (this.phase === 'racing') {
      this.elapsed += dtMs;
    }

    const base = Math.min(1, this.elapsed / RACE_DURATION);

    for (const plane of this.planes) {
      const plan = this.plans[plane.index];

      if (plane.isWinner) {
        plane.progress = base;
        plane.x = START_X + plane.progress * TRACK_LEN;

        if (base >= 1 && plane.state !== 'finished') {
          plane.state = 'finished';
        }

        if (plane.state === 'finished') {
          plane.y = laneY(plane.index) + Math.sin((this.elapsed - RACE_DURATION) * 0.006) * 4;
          plane.rotation = 0;
        } else {
          plane.y = laneY(plane.index) + Math.sin(this.time * 0.0025 + plan.bobPhase) * plan.bobAmp * 0.5;
          plane.rotation = Math.sin(this.time * 0.004 + plan.bobPhase) * 0.05;
        }
        continue;
      }

      if (!plane.struck) {
        const raw = base * plan.speedFactor;

        if (raw >= plan.strikeProgress) {
          plane.progress = plan.strikeProgress;
          plane.x = START_X + plane.progress * TRACK_LEN;
          plane.y = laneY(plane.index) + Math.sin(this.time * 0.0025 + plan.bobPhase) * plan.bobAmp * 0.5;
          plane.rotation = Math.sin(this.time * 0.004 + plan.bobPhase) * 0.05;
          this.strike(plane, plan);
        } else {
          plane.progress = raw;
          plane.x = START_X + plane.progress * TRACK_LEN;
          plane.y = laneY(plane.index) + Math.sin(this.time * 0.0025 + plan.bobPhase) * plan.bobAmp * 0.5;
          plane.rotation = Math.sin(this.time * 0.004 + plan.bobPhase) * 0.05;
        }
      } else if (plane.state === 'falling') {
        plane.fallElapsed += dtMs;
        const t = Math.min(1, plane.fallElapsed / FALL_DURATION);
        plane.y = laneY(plane.index) + 520 * t * t;
        plane.rotation = plan.fallDir * (0.15 + t * 4.5);
        plane.alpha = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);

        if (t >= 1) {
          plane.state = 'down';
          plane.visible = false;
          plane.alpha = 0;
        }
      }
    }

    if (this.phase === 'racing' && base >= 1) {
      this.phase = 'finished';
    }

    for (const bolt of this.bolts) {
      bolt.elapsed += dtMs;
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      if (this.bolts[i].elapsed >= this.bolts[i].life) {
        this.bolts.splice(i, 1);
      }
    }

    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dtMs / FLASH_MS);
    }
  }

  private strike(plane: PlaneState, plan: PlanePlan): void {
    plane.struck = true;
    plane.state = 'falling';
    plane.fallElapsed = 0;
    this.flash = Math.max(this.flash, 1);

    const rng = mulberry32(plan.boltSeed);
    const startX = plane.x + (rng() - 0.5) * 70;
    const endX = plane.x;
    const endY = plane.y;
    const startY = -8;
    const segments = 8;
    const points: BoltPoint[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : (rng() - 0.5) * 64;
      points.push({
        x: startX + (endX - startX) * t + jitter,
        y: startY + (endY - startY) * t,
      });
    }

    this.bolts.push({ points, elapsed: 0, life: STRIKE_BOLT_MS });
  }
}
