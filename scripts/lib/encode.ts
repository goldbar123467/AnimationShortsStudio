/**
 * The video encoder for a render: NVIDIA's NVENC on the graphics card when ffmpeg has it and the card takes a test
 * encode, else x264 on the CPU. Both make H.264 in yuv420p, which every phone and site plays, at about the same
 * quality (x264 CRF 19; NVENC its slowest preset at CQ 19).
 *
 *   --encoder auto    NVENC if the test encode works, else x264 (the default; STUDIO_ENCODER sets it)
 *   --encoder nvenc   NVENC or fail, saying why
 *   --encoder x264    the CPU, always
 */
import { spawnSync } from 'node:child_process';
import { arg } from './browser';

export type EncoderMode = 'auto' | 'nvenc' | 'x264';

export interface Encoder {
  name: 'nvenc' | 'x264';
  /** ffmpeg's output options for the video stream. */
  args: string[];
  /** Why NVENC wasn't used, when it wasn't. */
  why?: string;
}

const X264 = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p'];
// p7 is NVENC's slowest, best preset; -b:v 0 lets the constant quality decide the rate
const NVENC = ['-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', '19', '-b:v', '0', '-spatial-aq', '1', '-profile:v', 'high', '-pix_fmt', 'yuv420p'];

export function encoderMode(): EncoderMode {
  const v = arg('encoder', process.env.STUDIO_ENCODER ?? 'auto').toLowerCase();
  if (v === 'auto' || v === 'nvenc' || v === 'x264') return v;
  throw new Error(`--encoder ${v}: auto, nvenc or x264`);
}

/** A tenth of a second of grey through NVENC with the render's options: does ffmpeg have it, and does a card take it? */
export function nvencTest(): { ok: boolean; why: string } {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=320x240:r=30', '-frames:v', '3', ...NVENC, '-f', 'null', '-'], { encoding: 'utf8' });
  if (r.error) return { ok: false, why: `no ffmpeg (${r.error.message})` };
  if (r.status === 0) return { ok: true, why: '' };
  // the first line, without ffmpeg's `[h264_nvenc @ 0x...]` tag
  const err = (r.stderr.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? `exit ${r.status}`).replace(/^\[[^\]]*\]\s*/, '');
  return { ok: false, why: /Unknown encoder/.test(err) ? 'this ffmpeg has no NVENC' : err.slice(0, 160) };
}

export function pickEncoder(mode: EncoderMode = encoderMode()): Encoder {
  if (mode === 'x264') return { name: 'x264', args: X264, why: '--encoder x264' };
  const t = nvencTest();
  if (t.ok) return { name: 'nvenc', args: NVENC };
  if (mode === 'nvenc') throw new Error(`NVENC: ${t.why}`);
  return { name: 'x264', args: X264, why: t.why };
}
