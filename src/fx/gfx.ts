/**
 * Graphics presets. The renderer, particles, hero skins and the game loop all
 * read the active one, so a single setting can make the game playable on a
 * school Chromebook (2 GB of RAM, a slow CPU and integrated graphics).
 *
 * Measured on a desktop in a busy zone, the costs that matter are draw calls
 * and pixels, not triangles: shadows double the draw calls (248 → 110), the
 * hero's see-through silhouette adds ~50 more, and a weak GPU pays for every
 * pixel it shades with shadows and anti-aliasing. Performance drops all three,
 * renders at a lower resolution that adapts to hold 30 fps, and trims
 * particles, view distance and texture memory.
 */


export type Quality = 'high' | 'balanced' | 'low';

export interface GfxProfile {
  /** Highest device pixel ratio rendered (sharpness on high-DPI screens). */
  maxPixelRatio: number;
  /** Starting fraction of that resolution; `adaptive` moves it to hold the frame rate. */
  scale: number;
  adaptive: boolean;
  /** Fixed at page load (a WebGL context option). */
  antialias: boolean;
  shadows: boolean;
  shadowMap: number;
  /** The hero drawn through walls (two extra passes over every hero part). */
  silhouette: boolean;
  /** Share of particles actually emitted. */
  particles: number;
  /** Frames per second to aim for (0: as fast as the screen refreshes). */
  fpsCap: number;
  /** Hero skin texture size (256 holds the same art at a quarter of the memory). */
  skinRes: 256 | 512;
  /** Monsters farther than this (tiles, summed x and z) aren't drawn. */
  viewDist: number;
  /** People use the low-detail model: at most 8 draw calls each. */
  arenaLod: boolean;
  /** The city's rain: streaks falling around the camera, and wet streets mirroring the neon. */
  rain: number;
  wet: boolean;
}

export const GFX: Record<Quality, GfxProfile> = {
  high: { maxPixelRatio: 2, scale: 1, adaptive: false, antialias: true, shadows: true, shadowMap: 2048, silhouette: true, particles: 1, fpsCap: 0, skinRes: 512, viewDist: 70, arenaLod: false, rain: 900, wet: true },
  balanced: { maxPixelRatio: 1.25, scale: 1, adaptive: false, antialias: true, shadows: true, shadowMap: 1024, silhouette: true, particles: 0.7, fpsCap: 0, skinRes: 512, viewDist: 60, arenaLod: false, rain: 650, wet: true },
  low: { maxPixelRatio: 1, scale: 0.75, adaptive: true, antialias: false, shadows: false, shadowMap: 512, silhouette: false, particles: 0.4, fpsCap: 30, skinRes: 256, viewDist: 46, arenaLod: true, rain: 350, wet: false },
};

let active: GfxProfile = GFX.high;
let activeQ: Quality = 'high';

export function gfx(): GfxProfile {
  return active;
}

/** The preset in use, for settings kept per preset elsewhere (the city's, `CITY.stream`). */
export function gfxQuality(): Quality {
  return activeQ;
}

export function setGfx(q: Quality): void {
  active = GFX[q] ?? GFX.high;
  activeQ = GFX[q] ? q : 'high';
}
