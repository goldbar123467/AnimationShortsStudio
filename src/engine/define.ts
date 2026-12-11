/**
 * A film: everything one file in `films/` says. `defineFilm` takes it as written; the Studio, the recorder, the
 * review tools and the tests read the same object. The script and the lines are plain data, built without a canvas;
 * `build` makes the sets and props, in a browser.
 */
import type * as THREE from 'three';
import type { CastSpec } from '../cast/cast';
import type { MusicSpec } from '../fx/Audio';
import type { Grade } from '../fx/gradeMath';
import type { CutSet } from './set';
import type { CutsceneScript } from './script';

/** The frame's shape: wide (16:9), a vertical Short (9:16), square (1:1), or cinema (2.39:1). */
export type Aspect = '16:9' | '9:16' | '1:1' | '2.39:1';
export const ASPECTS: Record<Aspect, number> = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '2.39:1': 2.39 };

/** A film's render size at its aspect: 1280 × 720, 720 × 1280, 1080 × 1080, 1280 × 536 (`scale` 1.5 for 1080p). */
export function frameSize(aspect: Aspect, scale = 1): [number, number] {
  const even = (n: number) => Math.round((n * scale) / 2) * 2;
  switch (aspect) {
    case '9:16':
      return [even(720), even(1280)];
    case '1:1':
      return [even(720), even(720)];
    case '2.39:1':
      return [even(1280), even(536)];
    default:
      return [even(1280), even(720)];
  }
}

/** Someone who speaks: the name over their lines, their voice's pitch (Hz, 0 for no blips), a gold name. */
export interface Speaker {
  name: string;
  voice?: number;
  gold?: boolean;
}

/** An actor's model and, if it speaks, its name and voice. `rig: 'tanek'` is the jointed rig and its clips. */
export type CastEntry = (CastSpec | { rig: 'tanek' }) & Partial<Speaker>;

/** A line: who says it (a speaker's or a cast entry's id) and its text; `|` marks a beat, a short pause. */
export interface LineDef {
  by: string;
  text: string;
}

/** What `build` makes: the sets by id, props by name, the score, and anything timed the script can't say. */
export interface FilmParts {
  sets: Record<string, CutSet>;
  props?: Record<string, () => THREE.Object3D>;
  /** Its music from the first frame; `null` for none. */
  score?: MusicSpec | null;
  /** Moves the film's own pieces each step (a gate's doors, a banner): story time, and the props by actor id. */
  animate?(t: number, dt: number, prop: (actor: string) => THREE.Object3D | null): void;
  /**
   * Its own screen over each frame in place of the letterbox, the title and the line's box (a story short's
   * captions, stamps and tag: `src/shorts/captions.ts`); the fades still fall over it.
   */
  overlay?(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}

/** A film's look over its sets' light: a color grade on every frame, and grain. */
export interface FilmLook {
  /** The set's own grade (a biome set carries one), a named look, or numbers of its own; none by default. */
  grade?: Grade | 'set' | 'vivid' | 'soft' | 'mono' | 'warm' | 'cool' | 'none';
  /** Film grain, 0–1. */
  grain?: number;
  /**
   * How lines show: `box` (a speaker's name over the line in a dark box, the default) or `bold` (large outlined
   * words with no box, as Shorts and reels caption, the name small above).
   */
  captions?: 'box' | 'bold';
}

export interface FilmDef {
  id: string;
  title: string;
  /** Its frame; wide by default. */
  aspect?: Aspect;
  /** Black bars top and bottom: on by default for wide and cinema, off for a Short and square. */
  letterbox?: boolean;
  /** Its people, creatures and the rig, by id. */
  cast: Record<string, CastEntry>;
  /** Voices with no body on screen (a narrator, a radio). */
  speakers?: Record<string, Speaker>;
  lines?: Record<string, LineDef>;
  script: CutsceneScript;
  build(quality: 'low' | 'high'): FilmParts;
  look?: FilmLook;
  /** The moment its thumbnail shows, s (a third of the way in if not given). */
  poster?: number;
}

export function defineFilm(f: FilmDef): FilmDef {
  return f;
}

/** A line ready to show: the name over it, its text with its beats, its voice's pitch, a gold name. */
export interface ShownLine {
  id: string;
  who: string;
  gold: boolean;
  text: string;
  voice: number;
}

/** Each line of a film with its speaker's name and voice. */
export function filmLines(f: FilmDef): Map<string, ShownLine> {
  const out = new Map<string, ShownLine>();
  for (const [id, l] of Object.entries(f.lines ?? {})) {
    const sp = f.speakers?.[l.by] ?? f.cast[l.by];
    out.set(id, { id, who: sp?.name ?? l.by, gold: !!sp?.gold, text: l.text, voice: sp?.voice ?? 160 });
  }
  return out;
}

/**
 * What is wrong with a film, as sentences (none when it is whole): tracks out of order or past its end, an actor
 * with no cast or prop, a line or a speaker that isn't there, a shot with no camera key, a set no shot names.
 */
export function filmProblems(f: FilmDef, sets?: string[]): string[] {
  const s = f.script;
  const out: string[] = [];
  const sorted = (name: string, ts: number[]) => {
    for (let i = 1; i < ts.length; i++) if (ts[i] < ts[i - 1]) out.push(`${name} out of order at ${ts[i]}`);
    for (const t of ts) if (t < 0 || t > s.dur) out.push(`${name} at ${t} is outside 0–${s.dur}`);
  };
  if (!(s.dur > 0)) out.push('dur must be above 0');
  if (!s.shots.length) out.push('no shots');
  sorted('shots', s.shots.map((x) => x.at));
  sorted('lines', s.lines.map((x) => x.at));
  sorted('fx', s.fx.map((x) => x.at));
  sorted('sfx', s.sfx.map((x) => x.at));
  sorted('score', (s.score ?? []).map((x) => x.at));
  sorted('air', (s.air ?? []).map((x) => x.at));
  if (s.shots[0] && s.shots[0].at > 0) out.push(`the first shot starts at ${s.shots[0].at}, not 0`);
  for (const sh of s.shots) {
    if (!sh.cam.length) out.push(`shot ${sh.name} has no camera key`);
    for (const k of sh.cam) if (![...k.p, ...k.l].every(Number.isFinite)) out.push(`shot ${sh.name} has a camera key that is not a number`);
    if (sets && sh.set && !sets.includes(sh.set)) out.push(`shot ${sh.name} is on set '${sh.set}', which build() doesn't make`);
  }
  const ids = new Set<string>();
  for (const a of s.actors) {
    if (ids.has(a.id)) out.push(`two actors named ${a.id}`);
    ids.add(a.id);
    if (!a.prop && !f.cast[a.cast ?? a.id]) out.push(`actor ${a.id} has no cast entry '${a.cast ?? a.id}' and no prop`);
    if (!a.path.length) out.push(`actor ${a.id} has no path`);
    sorted(`${a.id}'s path`, a.path.map((k) => k.t));
    sorted(`${a.id}'s clips`, a.clips.map((k) => k.t));
    for (const k of a.path) if (typeof k.face === 'string' && k.face !== 'walk' && !s.actors.some((o) => o.id === k.face)) out.push(`actor ${a.id} faces '${k.face}', who isn't in it`);
    if (sets && a.set && !sets.includes(a.set)) out.push(`actor ${a.id} is on set '${a.set}', which build() doesn't make`);
  }
  for (const c of s.fx) for (const id of [c.actor, c.to]) if (id && !ids.has(id)) out.push(`fx ${c.kind} at ${c.at} names actor '${id}', who isn't in it`);
  for (const l of s.lines) if (!f.lines?.[l.id]) out.push(`line ${l.id} at ${l.at} isn't in lines`);
  for (const [id, l] of Object.entries(f.lines ?? {})) if (!f.speakers?.[l.by] && !f.cast[l.by]) out.push(`line ${id} is said by '${l.by}', who isn't a speaker or in the cast`);
  return out;
}
