export const CANVAS_W = 960;
export const CANVAS_H = 540;

export const PLANE_COUNT = 5;
export const LANE_TOP = 104;
export const LANE_BOTTOM = 436;
export const LANE_GAP = (LANE_BOTTOM - LANE_TOP) / (PLANE_COUNT - 1);

export function laneY(index: number): number {
  return LANE_TOP + index * LANE_GAP;
}

export const START_X = 90;
export const FINISH_X = 850;
export const FINISH_STOP_X = FINISH_X + 46;
export const TRACK_LEN = FINISH_STOP_X - START_X;
export const PLANE_SIZE = 84;

export const FINISH_LINE_W = 16;
export const FINISH_LINE_H = 424;
export const FINISH_LINE_CY = 270;
export const FINISH_CELL = 8;

export const RACE_DURATION = 6500;
export const RESULT_HOLD_MS = 2200;
export const INITIAL_DELAY_MS = 1000;
export const STRIKE_BOLT_MS = 240;
export const FLASH_MS = 420;
export const FALL_DURATION = 1400;

export const RAIN_COUNT = 40;
export const RAIN_ROT = 0.22;
export const RAIN_THICKNESS = 2;
export const RAIN_LEN_MIN = 18;
export const RAIN_LEN_MAX = 40;
export const RAIN_SPEED_MIN = 900;
export const RAIN_SPEED_MAX = 1600;
export const RAIN_COLOR = 0xa8d4ff;
export const RAIN_ALPHA = 0.45;

export const VIDEO_URL = '/assets/storm.mp4';
export const VIDEO_RAIN_URL = '/assets/rain.mp4';
export const VIDEO_RAIN_TINT = 0x9a9a9a;
export const BG_FALLBACK = 0x0a1626;
export const DIM_COLOR = 0x020912;
export const DIM_ALPHA = 0.38;
export const PICK_COLOR = 0xffcc00;
export const BOLT_CORE_COLOR = 0xe8f7ff;
export const BOLT_GLOW_COLOR = 0x6ec8ff;
export const BOLT_GLOW_ALPHA = 0.45;
export const BOLT_WIDTH_CORE = 3;
export const BOLT_WIDTH_GLOW = 9;
export const FLASH_ALPHA_MAX = 0.55;
export const BANNER_COLOR = 0xffcc00;
export const BANNER_FONT_SIZE = 30;
export const BANNER_Y = 34;

export interface PlaneDef {
  index: number;
  name: string;
  color: number;
  colorCss: string;
  asset: string;
}

export const PLANES: PlaneDef[] = [
  { index: 0, name: 'Plane 1', color: 0xff5a5f, colorCss: '#ff5a5f', asset: '/assets/planes/plane-1.svg' },
  { index: 1, name: 'Plane 2', color: 0x3fa9f5, colorCss: '#3fa9f5', asset: '/assets/planes/plane-2.svg' },
  { index: 2, name: 'Plane 3', color: 0xffcc00, colorCss: '#ffcc00', asset: '/assets/planes/plane-3.svg' },
  { index: 3, name: 'Plane 4', color: 0x2ecc71, colorCss: '#2ecc71', asset: '/assets/planes/plane-4.svg' },
  { index: 4, name: 'Plane 5', color: 0xb06cff, colorCss: '#b06cff', asset: '/assets/planes/plane-5.svg' },
];
