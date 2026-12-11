/**
 * A biome's color grade as plain numbers, and the grade
 * worked on one color: the pure mirror of the grade shader (`Grade.ts`), so
 * tests can hold every grade to readability bounds. Colors are
 * sRGB in 0–1, as the shader grades them.
 */

export type Rgb = [number, number, number];

export interface Grade {
  /** Added to the shadows, falling to nothing in the highlights (a tint, −0.05 to 0.05 a channel). */
  lift: Rgb;
  /** Multiplies the highlights, falling to 1 in the shadows. */
  gain: Rgb;
  /** White balance: + warmer (more red, less blue), − cooler. */
  warmth: number;
  /** 1 unchanged, 0 grey. */
  saturation: number;
  /** Around mid-grey: 1 unchanged. */
  contrast: number;
  /** How dark the corners go, 0 none. */
  vignette: number;
}

export const NEUTRAL_GRADE: Grade = { lift: [0, 0, 0], gain: [1, 1, 1], warmth: 0, saturation: 1, contrast: 1, vignette: 0 };

/** How far warmth moves red and blue at ±1. */
export const WARMTH_SHIFT = 0.08;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Luma weights (Rec. 709), the grade's measure of light. */
const W: Rgb = [0.2126, 0.7152, 0.0722];

/**
 * The grade as one affine map, `c' = m · c + b` (`m` row-major 3 × 3), so the
 * shader does a single matrix multiply a pixel (Chromebooks). In order:
 * the lift, falling off with light (`c + lift · (1 − luma)`), the gain, the
 * warmth, the saturation around luma, the contrast around mid-grey.
 */
export function gradeMatrix(g: Grade): Affine {
  // each step one affine map, composed right to left
  type Step = Affine;
  const mul = compose;
  const diag = (d: Rgb): Step => ({ m: [d[0], 0, 0, 0, d[1], 0, 0, 0, d[2]], b: [0, 0, 0] });
  const lift: Step = { m: [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r === c ? 1 : 0) - g.lift[r] * W[c])), b: [...g.lift] };
  const gain = diag(g.gain);
  const warm = diag([1 + g.warmth * WARMTH_SHIFT, 1, 1 - g.warmth * WARMTH_SHIFT]);
  const s = g.saturation;
  const sat: Step = { m: [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r === c ? s : 0) + (1 - s) * W[c])), b: [0, 0, 0] };
  const k = g.contrast;
  const con: Step = { m: [k, 0, 0, 0, k, 0, 0, 0, k], b: [0.5 * (1 - k), 0.5 * (1 - k), 0.5 * (1 - k)] };
  return mul(con, mul(sat, mul(warm, mul(gain, lift))));
}

/** An affine color map, `c' = m · c + b` (`m` row-major 3 × 3). */
export interface Affine {
  m: number[];
  b: Rgb;
}

/** `a` after `x`: one affine map. */
export function compose(a: Affine, x: Affine): Affine {
  const m = new Array(9).fill(0);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) m[r * 3 + c] += a.m[r * 3 + k] * x.m[k * 3 + c];
  const b = [0, 1, 2].map((r) => a.m[r * 3] * x.b[0] + a.m[r * 3 + 1] * x.b[1] + a.m[r * 3 + 2] * x.b[2] + a.b[r]) as Rgb;
  return { m, b };
}

// ---------------------------------------------------------------------------
// Settings ▸ Color filter: the biome's grade alone, a player's look on top of it, or none

export type ColorFilter = 'biome' | 'vivid' | 'soft' | 'mono' | 'off';

/** The film filters, in order, with their labels. */
export const COLOR_FILTERS: readonly { id: ColorFilter; name: string }[] = [
  { id: 'biome', name: 'Biome' },
  { id: 'vivid', name: 'Vivid' },
  { id: 'soft', name: 'Soft' },
  { id: 'mono', name: 'Black and white' },
  { id: 'off', name: 'Off' },
];

/** A player's look, graded after the biome's; `mono` takes the color out (1 all of it) but danger red's (`MONO_RED`). */
export const FILTER_GRADES: Record<Exclude<ColorFilter, 'biome' | 'off'>, Grade & { mono: number }> = {
  vivid: { lift: [0, 0, 0], gain: [1, 1, 1], warmth: 0, saturation: 1.25, contrast: 1.06, vignette: 0.08, mono: 0 },
  soft: { lift: [0.035, 0.035, 0.04], gain: [0.97, 0.97, 0.97], warmth: 0.12, saturation: 1, contrast: 0.9, vignette: 0.1, mono: 0 },
  mono: { lift: [0, 0, 0], gain: [1, 1, 1], warmth: 0, saturation: 1, contrast: 1.12, vignette: 0.25, mono: 1 },
};

/** In Black and white, red keeps its color past this lead over green and blue, fully by `MONO_RED`'s ramp: telegraphs, fire and lava still read, browns do not. */
export const MONO_RED_FROM = 0.2;
export const MONO_RED = 4;

/** The player's filter from their settings: a saved choice, or the earlier Biome color switch (off, or the biome's). */
export function filterOf(s: { colorFilter?: string; biomeColor?: boolean }): ColorFilter {
  const f = COLOR_FILTERS.find((x) => x.id === s.colorFilter)?.id;
  return f ?? (s.biomeColor === false ? 'off' : 'biome');
}

/** The whole map for a biome's grade under a filter: one matrix and offset, the vignettes stacked, and how much color goes. */
export function filterMap(g: Grade, f: ColorFilter): Affine & { vignette: number; mono: number } {
  const base = gradeMatrix(g);
  if (f === 'biome' || f === 'off') return { ...base, vignette: g.vignette, mono: 0 };
  const p = FILTER_GRADES[f];
  return { ...compose(gradeMatrix(p), base), vignette: 1 - (1 - g.vignette) * (1 - p.vignette), mono: p.mono };
}

/** The vignette's weight at a point `d` from the screen's middle (x scaled by the aspect, so a circle): 0 inside, 1 toward the corners. */
export function vignetteEdge(d2: number): number {
  return clamp01((d2 - VIGNETTE_START) * VIGNETTE_RAMP);
}

/** Where the vignette starts (squared distance, the middle's half-height 0.25) and how fast it darkens. */
export const VIGNETTE_START = 0.16;
export const VIGNETTE_RAMP = 2.4;

/**
 * The grade on one sRGB color, `edge` 0 at the screen's middle to 1 in its
 * corners (the vignette's weight). The shader runs the same steps.
 */
export function gradeColor(rgb: Rgb, g: Grade, edge = 0, filter: ColorFilter = 'biome'): Rgb {
  const { m, b, vignette, mono } = filterMap(g, filter);
  let c = [0, 1, 2].map((r) => m[r * 3] * rgb[0] + m[r * 3 + 1] * rgb[1] + m[r * 3 + 2] * rgb[2] + b[r]) as Rgb;
  if (mono > 0) {
    const y = c[0] * W[0] + c[1] * W[1] + c[2] * W[2];
    const keep = Math.max(1 - mono, clamp01((c[0] - Math.max(c[1], c[2]) - MONO_RED_FROM) * MONO_RED));
    c = c.map((v) => y + (v - y) * keep) as Rgb;
  }
  const vig = 1 - vignette * edge;
  return c.map((v) => clamp01(v * vig)) as Rgb;
}

/** Ease `out` toward `to` by `k` (0–1): the grade follows the biome as the light does. */
export function easeGrade(out: Grade, to: Grade, k: number): Grade {
  for (let i = 0; i < 3; i++) {
    out.lift[i] += (to.lift[i] - out.lift[i]) * k;
    out.gain[i] += (to.gain[i] - out.gain[i]) * k;
  }
  out.warmth += (to.warmth - out.warmth) * k;
  out.saturation += (to.saturation - out.saturation) * k;
  out.contrast += (to.contrast - out.contrast) * k;
  out.vignette += (to.vignette - out.vignette) * k;
  return out;
}

export const copyGrade = (g: Grade): Grade => ({ ...g, lift: [...g.lift], gain: [...g.gain] });

/** A color's hue (degrees), saturation and lightness, for the readability bounds. */
export function hsl([r, g, b]: Rgb): { h: number; s: number; l: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return { h, s, l };
}

/** `#rrggbb` to 0–1 channels. */
export function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
