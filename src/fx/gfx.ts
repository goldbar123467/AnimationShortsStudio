/**
 * Detail the particles and the painted skins read: High for the Studio and renders, Low for the film list's
 * thumbnails and slow machines.
 */

export type Quality = 'high' | 'low';

export interface GfxProfile {
  /** Share of particles actually emitted. */
  particles: number;
  /** A person's skin texture size (256 holds the same art at a quarter of the memory). */
  skinRes: 256 | 512;
}

export const GFX: Record<Quality, GfxProfile> = {
  high: { particles: 1, skinRes: 512 },
  low: { particles: 0.4, skinRes: 256 },
};

let active: GfxProfile = GFX.high;

export function gfx(): GfxProfile {
  return active;
}

export function setGfx(q: Quality): void {
  active = GFX[q] ?? GFX.high;
}
