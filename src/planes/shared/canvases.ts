import { FINISH_CELL, FINISH_LINE_H, FINISH_LINE_W } from './config';

export function createCheckeredCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = FINISH_LINE_W;
  canvas.height = FINISH_LINE_H;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');

  const cols = Math.ceil(FINISH_LINE_W / FINISH_CELL);
  const rows = Math.ceil(FINISH_LINE_H / FINISH_CELL);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f4f8ff' : '#0b1a2b';
      ctx.fillRect(c * FINISH_CELL, r * FINISH_CELL, FINISH_CELL, FINISH_CELL);
    }
  }

  return canvas;
}

export function createRainStreakCanvas(thickness: number, length: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = thickness;
  canvas.height = length;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, thickness, length);

  return canvas;
}
