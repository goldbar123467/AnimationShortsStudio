/**
 * A cutscene as data: timed tracks that `Cutscene`
 * plays on its own stage. Times are story seconds from the start; a time warp
 * plays a stretch slower or faster than real time. Pure: the Studio, the
 * tests and the player read the same script.
 */
import type { MusicSpec, Sfx } from '../fx/Audio';

export type V3 = readonly [number, number, number];

/** A camera key: where it stands, what it looks at, its field of view (degrees). */
export interface CamKey {
  t: number;
  p: V3;
  l: V3;
  fov?: number;
}

/** A shot: its camera keys (a smooth path through them) until the next shot cuts in; a handheld shake. */
export interface Shot {
  at: number;
  name: string;
  cam: CamKey[];
  shake?: number;
  /** The set it is shot on: only that set is drawn; else the script's first shot's, else the scene's first. */
  set?: string;
}

/** Where an actor is: a place at a time, facing an angle, an actor's id, or the way it moves. */
export interface PathKey {
  t: number;
  x: number;
  z: number;
  y?: number;
  /** From this key on: an angle, an actor to face, or `walk` (the way it moves, as before any key set one). */
  face?: number | string;
  /** How it gets here from the key before: eased (default), straight (a run, a dash), at once (`snap`), or held there until this key's time and then here (`cut`: a move between two shots). */
  e?: 'ease' | 'linear' | 'snap' | 'cut';
}

/** A clip (the merc's), a move or emote (a hero's), or a unit's action (`swing`, `shoot`, `slam`, `cast`). */
export interface ClipCue {
  t: number;
  clip: string;
  dur?: number;
}

export interface ActorDef {
  id: string;
  /**
   * The merc, the player's hero, a unit (`enemies.csv`), a Crossroads person (`npcs.csv`, on the hero rig), a
   * boss (`bosses.csv`'s box model) or a prop of the scene's own (a ship, a banner, a pedestal).
   */
  kind: 'merc' | 'hero' | 'unit' | 'npc' | 'boss' | 'prop';
  /** A unit's `enemies.csv` row. */
  unit?: string;
  /** An `npcs.csv` id (its look and weapon). */
  npc?: string;
  /** A `bosses.csv` id. */
  boss?: string;
  /** A prop the scene builds (`SceneParts.props`). */
  prop?: string;
  /** Seen only on this set. */
  set?: string;
  /** A projection: see-through, tinted, flickering (the Star Regent's). */
  holo?: string;
  scale?: number;
  path: PathKey[];
  clips: ClipCue[];
  /** Struck down: when, falling away from (x, z). */
  fall?: { t: number; from: string };
  /** Not shown before / after these times. */
  from?: number;
  until?: number;
  /** Afterimages along a dash: these times. */
  ghosts?: number[];
}

/** A line (`merc_lines.csv`, `story_lines.csv`) from `at`, held `dur` s (else long enough to read it). */
export interface LineCue {
  at: number;
  id: string;
  dur?: number;
  /** Over the radio: a lower voice, a click as it opens, the text in italics. */
  comms?: boolean;
  /** The name over it instead of the speaker's (`''` for none: a voice not yet seen). */
  who?: string;
}

/** A look: a burst, a slash, a ring, a shockwave, an arrow between two actors, the hammer's light. */
export interface FxCue {
  at: number;
  kind: 'slash' | 'cross' | 'burst' | 'frost' | 'shatter' | 'ring' | 'blink' | 'sparks' | 'arrow' | 'flash' | 'snowblast';
  /** At an actor (its feet, or its hand with `hand`), else at (x, z). */
  actor?: string;
  hand?: 'L' | 'R';
  x?: number;
  z?: number;
  /** Its height at (x, z), where it is not on the ground (a smith's sparks over an anvil). */
  y?: number;
  r?: number;
  /** An arrow's target actor and its flight time. */
  to?: string;
  dur?: number;
  facing?: number;
  /** A slash's or a burst's color in place of the frost's (a smith's sparks, a hero's hit). */
  color?: string;
}

export interface SfxCue {
  at: number;
  name: Sfx;
  vol?: number;
}

/**
 * the score's cues: a new spec from the next bar, a stinger on the nearest beat, the Crossroads
 * theme over the music, or silence until the next spec.
 */
export interface ScoreCue {
  at: number;
  spec?: MusicSpec;
  sting?: 'reveal' | 'dark';
  motif?: boolean;
  silence?: boolean;
  vol?: number;
}

/** the air's level from here (the beds of the set in play, × their own levels; 0 is silence). */
export interface AirCue {
  at: number;
  vol: number;
}

/** Story time runs at `speed` × real time from `from` to `to` (slow motion below 1). */
export interface Warp {
  from: number;
  to: number;
  speed: number;
}

/** The screen fades to black (`to` 1) or from it (`to` 0) over `dur` s. */
export interface Fade {
  at: number;
  dur: number;
  to: 0 | 1;
}

export interface CutsceneScript {
  id: string;
  dur: number;
  /** A title card in the corner (a place name, a chapter). */
  title?: { at: number; dur: number; text: string };
  shots: Shot[];
  actors: ActorDef[];
  lines: LineCue[];
  fx: FxCue[];
  sfx: SfxCue[];
  warps: Warp[];
  fades: Fade[];
  /** The music's fight intensity over time, 0–1. */
  music: { at: number; v: number }[];
  /** The score's cues, in time order. */
  score?: ScoreCue[];
  /** The air's level over time, in order. */
  air?: AirCue[];
  /** The merc's lines before this order show his name as `???` (he names himself in it). */
  reveal?: number;
  /**
   * The closing card: what the player can now do; with `choices`, its buttons (the first is Enter's), which hold the
   * last frame until one is chosen where the scene is played to choose (the App's; the Studio ends on time).
   */
  end?: { at: number; text: string; choices?: { id: string; label: string }[] };
}

/** Seconds a line stays up: typed at `TYPE_CPS` letters a second, its beats (`|`) pausing it, then held to be read. */
export const TYPE_CPS = 34;
/** A beat's pause, s. */
export const BEAT = 0.45;
export function lineTime(text: string): number {
  const parts = text.split('|');
  const plain = parts.join('');
  return plain.length / TYPE_CPS + (parts.length - 1) * BEAT + 1.4 + plain.split(' ').length * 0.08;
}

/** The letters of a line shown `elapsed` s after it begins: typed at `TYPE_CPS`, pausing a `BEAT` at each `|`. */
export function typedAt(text: string, elapsed: number): number {
  const parts = text.split('|');
  let shown = 0;
  let at = 0;
  for (let i = 0; i < parts.length; i++) {
    const n = parts[i].length;
    if (elapsed < at + n / TYPE_CPS) return shown + Math.max(0, Math.floor((elapsed - at) * TYPE_CPS));
    shown += n;
    at += n / TYPE_CPS + (i < parts.length - 1 ? BEAT : 0);
    if (elapsed < at) return shown;
  }
  return shown;
}

/** When a word of a line starts to show, s after the line begins (a cut lands on it); 0 if it is not in the line. */
export function wordAt(text: string, word: string): number {
  const parts = text.split('|');
  const idx = parts.join('').indexOf(word);
  if (idx < 0) return 0;
  let before = 0;
  let at = 0;
  for (let i = 0; i < parts.length; i++) {
    const n = parts[i].length;
    if (idx < before + n) return at + (idx - before) / TYPE_CPS;
    before += n;
    at += n / TYPE_CPS + BEAT;
  }
  return at;
}

/** The set a time is shot on. */
export function setAt(s: CutsceneScript, t: number): string | undefined {
  return shotAt(s, t).set ?? s.shots.find((x) => x.set)?.set;
}

/** The shot in play at `t`: the last to have cut in. */
export function shotAt(s: CutsceneScript, t: number): Shot {
  let cur = s.shots[0];
  for (const sh of s.shots) if (sh.at <= t) cur = sh;
  return cur;
}

/** Story time after `real` seconds of real time, through the warps. */
export function warpSpeed(s: CutsceneScript, t: number): number {
  for (const w of s.warps) if (t >= w.from && t < w.to) return w.speed;
  return 1;
}

const smooth = (k: number) => k * k * (3 - 2 * k);

/** A Catmull-Rom point through keys `a`..`d` at `k` 0–1 between `b` and `c`. */
function cr(a: number, b: number, c: number, d: number, k: number): number {
  const k2 = k * k;
  const k3 = k2 * k;
  return 0.5 * (2 * b + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k2 + (-a + 3 * b - 3 * c + d) * k3);
}

/** The camera at `t` within its shot: a smooth path through the keys, eased at the shot's first and last key. */
export function camAt(sh: Shot, t: number): { p: [number, number, number]; l: [number, number, number]; fov: number } {
  const K = sh.cam;
  if (K.length === 1 || t <= K[0].t) return { p: [...K[0].p] as [number, number, number], l: [...K[0].l] as [number, number, number], fov: K[0].fov ?? 40 };
  if (t >= K[K.length - 1].t) {
    const z = K[K.length - 1];
    return { p: [...z.p] as [number, number, number], l: [...z.l] as [number, number, number], fov: z.fov ?? 40 };
  }
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1].t) i++;
  const b = K[i];
  const c = K[i + 1];
  const a = K[Math.max(0, i - 1)];
  const d = K[Math.min(K.length - 1, i + 2)];
  let k = (t - b.t) / Math.max(1e-6, c.t - b.t);
  // a two-key shot eases from one to the other; a longer one glides through its keys
  if (K.length === 2) k = smooth(k);
  const v = (f: 'p' | 'l', j: number) => cr(a[f][j], b[f][j], c[f][j], d[f][j], k);
  return { p: [v('p', 0), v('p', 1), v('p', 2)], l: [v('l', 0), v('l', 1), v('l', 2)], fov: (b.fov ?? 40) + ((c.fov ?? 40) - (b.fov ?? 40)) * k };
}

/** An actor's place at `t` along its path. */
export function placeAt(path: PathKey[], t: number): { x: number; z: number; y: number; i: number } {
  if (t <= path[0].t) return { x: path[0].x, z: path[0].z, y: path[0].y ?? 0, i: 0 };
  for (let i = 1; i < path.length; i++) {
    const b = path[i];
    if (t > b.t) continue;
    const a = path[i - 1];
    let k = (t - a.t) / Math.max(1e-6, b.t - a.t);
    if (b.e === 'snap') k = 1;
    else if (b.e === 'cut') k = 0;
    else if (b.e !== 'linear') k = smooth(k);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k, i };
  }
  const z = path[path.length - 1];
  return { x: z.x, z: z.z, y: z.y ?? 0, i: path.length - 1 };
}

/** A path key's `face` that turns an actor back to facing the way it moves. */
export const WALK = 'walk';

/** The facing an actor's path sets at `t`: the last key's, if it has one. */
export function faceAt(path: PathKey[], t: number): number | string | null {
  let f: number | string | null = null;
  for (const k of path) if (k.t <= t && k.face !== undefined) f = k.face;
  return f;
}
