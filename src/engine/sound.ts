/**
 * What a cutscene sounds like without being told: each move's sounds, each ground's step,
 * how often a walker steps, how far a sound carries, how much a line ducks the mix, and the default motif. Pure,
 * so the tests read it; the engine plays it (`Cutscene`).
 */
import type { Sfx } from '../fx/Audio';

/** A move's sounds: each at a share of the move's length. */
export interface MoveSound {
  at: number;
  sfx: Sfx;
  vol?: number;
}

/** each cutscene move's sounds (a hand on a chest, a blade drawn, coins counted). */
export const MOVE_SOUNDS: Record<string, MoveSound[]> = {
  cs_talk: [{ at: 0.1, sfx: 'cloth', vol: 0.35 }],
  cs_shrug: [{ at: 0.15, sfx: 'cloth', vol: 0.5 }],
  cs_ready: [{ at: 0.18, sfx: 'draw', vol: 0.7 }],
  cs_wave: [{ at: 0.15, sfx: 'cloth', vol: 0.45 }],
  cs_point: [{ at: 0.12, sfx: 'cloth', vol: 0.45 }],
  cs_point_up: [{ at: 0.12, sfx: 'cloth', vol: 0.45 }],
  cs_present: [{ at: 0.12, sfx: 'cloth', vol: 0.45 }],
  cs_arms: [{ at: 0.08, sfx: 'cloth', vol: 0.45 }],
  cs_bow: [{ at: 0.1, sfx: 'cloth', vol: 0.5 }],
  cs_salute: [{ at: 0.12, sfx: 'cloth', vol: 0.5 }, { at: 0.3, sfx: 'knock', vol: 0.25 }],
  cs_sit: [{ at: 0.05, sfx: 'creak', vol: 0.35 }],
  cs_sit_up: [{ at: 0.15, sfx: 'cloth', vol: 0.35 }],
  cs_sit_talk: [{ at: 0.1, sfx: 'cloth', vol: 0.3 }],
  cs_sit_tap: [{ at: 0.35, sfx: 'knock', vol: 0.5 }, { at: 0.55, sfx: 'knock', vol: 0.4 }],
  cs_helm: [{ at: 0.3, sfx: 'clank', vol: 0.3 }],
  cs_chest: [{ at: 0.35, sfx: 'knock', vol: 0.55 }],
  cs_sit_str: [{ at: 0.3, sfx: 'twang', vol: 0.45 }, { at: 0.7, sfx: 'twang', vol: 0.35 }],
  cs_palm: [{ at: 0.05, sfx: 'whoosh', vol: 0.35 }],
  cs_flip: [{ at: 0.1, sfx: 'whoosh', vol: 0.4 }, { at: 0.75, sfx: 'knock', vol: 0.2 }],
  cs_throw: [{ at: 0.4, sfx: 'whoosh', vol: 0.7 }],
  cs_lookdown: [{ at: 0.1, sfx: 'cloth', vol: 0.25 }],
  cs_lookup: [{ at: 0.1, sfx: 'cloth', vol: 0.3 }],
  cs_hammer: [{ at: 0.45, sfx: 'clank', vol: 0.8 }],
  cs_fold: [{ at: 0.2, sfx: 'cloth', vol: 0.55 }, { at: 0.6, sfx: 'cloth', vol: 0.4 }],
  cs_count: [{ at: 0.25, sfx: 'coins', vol: 0.7 }, { at: 0.65, sfx: 'coins', vol: 0.5 }],
  cs_write: [{ at: 0.2, sfx: 'scratch', vol: 0.6 }, { at: 0.55, sfx: 'scratch', vol: 0.5 }],
  cs_string: [{ at: 0.4, sfx: 'twang', vol: 0.55 }],
  cs_cast: [{ at: 0.1, sfx: 'magic', vol: 0.5 }],
  cs_kneel: [{ at: 0.2, sfx: 'kneel', vol: 0.7 }],
  cs_shade: [{ at: 0.1, sfx: 'cloth', vol: 0.4 }],
};

/** The grounds a foot can land on (`CutSet.groundAt`). */
export type Ground = 'grass' | 'stone' | 'wood' | 'gravel';

export const STEP_SFX: Record<Ground, Sfx> = { grass: 'stepGrass', stone: 'stepStone', wood: 'stepWood', gravel: 'stepGravel' };

/** Walkers step slower than this (m/s) and are standing: shuffles and turns make no steps. */
export const STEP_MIN_SPEED = 0.45;

/** Meters between steps at a speed: a walk's stride, longer at a run. */
export function stride(speed: number): number {
  return Math.min(1.25, 0.62 + speed * 0.09);
}

/** No more steps than this a second in a crowd. */
export const STEP_CAP = 10;

/** A sound's level at a distance from the camera: whole within `NEAR`, nothing past `FAR`. */
export const HEAR_NEAR = 3;
export const HEAR_FAR = 24;
export function heardAt(distance: number): number {
  if (distance <= HEAR_NEAR) return 1;
  const k = 1 - (distance - HEAR_NEAR) / (HEAR_FAR - HEAR_NEAR);
  return k <= 0 ? 0 : k * k;
}

/** The music's and the beds' share while a line is up. */
export const DUCK = 0.65;

/** The default motif a score cue plays (`motif: true`): scale degrees and their lengths in eighths, four bars. */
export const THEME: readonly [number, number][] = [
  [0, 2],
  [2, 2],
  [4, 3],
  [3, 1],
  [2, 2],
  [1, 2],
  [2, 4],
  [4, 2],
  [5, 2],
  [4, 3],
  [2, 1],
  [1, 2],
  [0, 6],
];
