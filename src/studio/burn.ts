import type { Shot } from '../engine/script';

/** Stamp a frame with its shot's name, the timecode and how far into the shot it is (a render reviewed against its shot list). */
export function burnIn(ctx: CanvasRenderingContext2D, w: number, h: number, sh: Shot, t: number): void {
  const k = Math.min(w, h) / 720;
  const tc = `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
  const text = `${sh.name}   ${tc}   ${(t - sh.at).toFixed(2)} s into the shot`;
  ctx.font = `${Math.round(15 * k)}px monospace`;
  ctx.textBaseline = 'top';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(8 * k, 8 * k, tw + 16 * k, 26 * k);
  ctx.fillStyle = '#ffe680';
  ctx.fillText(text, 16 * k, 13 * k);
}
