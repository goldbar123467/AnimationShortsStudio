/**
 * A story short's director: a vertical film told in the style of a blocky-avatar story video (a narrator's voice, big
 * one-word captions, quick cuts, stamped words, sound gags), shot with the film player.
 * A short is written as calls on a `Director`: lines spoken (timed by their real voice, `films/voiced/<id>.json`), actors
 * placed, walked and hopped, their acts, faces and hats, camera shots built around a face, sounds and music cues,
 * stamps (big words over the picture) and a closing card. `plan()` gives the engine's `CutsceneScript` and the
 * tracks the shorts' own pieces read: the characters (`rig.ts`), the captions (`captions.ts`) and the sound mix
 * (`scripts/shorts/mix.py`). Pure: the browser, the tests and the scripts build the same plan.
 */
import type { Look } from './rig';
import { WALK, placeAt, type ActorDef, type CamKey, type CutsceneScript, type Fade, type FxCue, type PathKey, type Shot, type V3 } from '../engine/script';

export interface Speaker {
  /** The name on the caption ('' for the narrator). */
  name: string;
  /** A Kokoro voice (`af_heart`, `bm_george`, …) and its language. */
  voice: string;
  lang: 'en-us' | 'en-gb';
  speed?: number;
  /** Semitones up (a child's voice from an adult one: `scripts/shorts/voice.py`). */
  pitch?: number;
  /** Whispered: the same voice with its hum taken out (`scripts/shorts/voice.py`). */
  whisper?: boolean;
  /** The name tag's color. */
  color: string;
}

export interface ShortLine {
  id: string;
  /** A speaker's id. */
  who: string;
  /** The caption. */
  text: string;
  /** What the voice says, where the caption's spelling reads wrong aloud. */
  say?: string;
  /** The words of it that matter, drawn bigger and lit. */
  big?: string[];
}

/** A word of a line and when it is heard, s from the line's start (or, in a plan, from the film's). */
export interface Word {
  w: string;
  t: number;
  e: number;
}

export interface VoicedLine {
  dur: number;
  words: Word[];
}
export type Voiced = Record<string, VoicedLine>;

/** A caption: one word, on screen as it is said. */
export interface Caption {
  at: number;
  end: number;
  /** The speaker's name tag ('' for the narrator) and its color. */
  who: string;
  color: string;
  word: string;
  /** A key word (`ShortLine.big`). */
  big: boolean;
}

/** Big words stamped over the picture (RANK 3), popping in and shaking. */
export interface Stamp {
  at: number;
  dur: number;
  text: string;
  color?: string;
  /** Height on screen, 0 the top and 1 the bottom. */
  y?: number;
  size?: number;
}

export interface SoundCue {
  at: number;
  name: string;
  vol?: number;
}

export interface MusicCue {
  at: number;
  /** A track of scripts/shorts/mix.py, a music file's path from the repository's root, or 'none'. */
  track: string;
  vol?: number;
}

export interface VoiceCue {
  at: number;
  id: string;
  dur: number;
  /** Heard but not captioned (a voice in a chorus). */
  silent?: boolean;
}

export interface Key<T> {
  t: number;
  v: T;
}

export interface ActorSpec {
  /** A look by name (`rig.ts` LOOKS) or one of the short's own, or `prop:<name>` for a prop (`props.ts`, or the short's `props`). */
  look: string | Look;
  scale?: number;
}

export interface ShortPlan {
  id: string;
  title: string;
  dur: number;
  script: CutsceneScript;
  looks: Record<string, ActorSpec>;
  captions: Caption[];
  stamps: Stamp[];
  sounds: SoundCue[];
  music: MusicCue[];
  voices: VoiceCue[];
  acts: Record<string, Key<string>[]>;
  faces: Record<string, Key<string>[]>;
  hats: Record<string, Key<string>[]>;
  /** The words each actor says aloud (its mouth moves through them). */
  talk: Record<string, Word[]>;
  /** The opening title, and the closing card. */
  opening?: { at: number; dur: number; text: string };
  card?: { at: number; title: string; sub: string; foot: string; ladder?: boolean };
  /** A small tag over the top of the picture (a channel's name); none if not given. */
  tag?: string;
  /** The set's own timed pieces (the town's light beam), by name. */
  cues: Record<string, Key<number>[]>;
  /** The sets its shots use (`shorts/index.ts` builds them); Chess Town when none is named. */
  sets: string[];
  /** A boss's health bar over the picture (its level the cue `bossHp`, 0–1). */
  boss?: { name: string; from: number; until: number };
  /** Stretches shown as an old film: black and white, grain, a flicker, a dark edge (a flashback). */
  grades: { from: number; until: number }[];
  /** Wipes across a cut to a new place: an iris closing to black and opening, or a panel swiping over (`Director.wipe`). */
  wipes?: Wipe[];
  /** Reaction marks by people's heads (`Director.mark`). */
  marks?: Mark[];
  /** Things held in hands (`Director.hold`), chapter cards (`chapter`). */
  holds?: Hold[];
  chapters?: Chapter[];
  /** The picture's grades (`Director.grade`), hits (`impact`), speed lines (`speed`) and how dark its corners are. */
  tints?: { at: number; kind: GradeKind; fade: number }[];
  impacts?: Impact[];
  speeds?: Speed[];
  vignette?: number;
  /** The captions' letters, a share of the frame's width (`Director.captionSize`). */
  captionSize?: { word: number; key: number };
}

/** A transition drawn over the picture (under the words), centered on a cut at `at`, `dur` long in all. */
/** The opening title's letters land one after another, a line after the line before (s). */
export const TITLE_LETTER = 0.045;
export const TITLE_LINE = 0.3;

/** A cartoon's reaction marks by a head (`Director.mark`). */
export type MarkKind = 'exclaim' | 'question' | 'anger' | 'sweat' | 'sparkle' | 'hearts' | 'zzz' | 'idea' | 'dizzy' | 'gloom' | 'notes' | 'sigil';

export interface Mark {
  id: string;
  kind: MarkKind;
  at: number;
  dur: number;
  /** Which side of the head (1 their left as we look at them, -1 the other). */
  side?: 1 | -1;
  /** A `sigil`'s picture, drawn by the short on a square canvas `size` across (a town's symbol, a spell's rune). */
  draw?: (g: CanvasRenderingContext2D, size: number) => void;
  /** Where it hangs: over the head (the default) or past a hand, glowing. */
  on?: 'head' | 'handL' | 'handR';
  /** Its size, m (a sigil's; default 0.36). */
  size?: number;
  /** A sigil's glow round it. */
  glow?: string;
}

/** Something held in a hand (`Director.hold`): a prop by name, placed in the hand's own space. */
export interface Hold {
  id: string;
  prop: string;
  from: number;
  until: number;
  hand: 'L' | 'R';
  /** From the hand's middle, in the arm's space: +y back up the arm, +z out in front. */
  at: V3;
  rot: V3;
  scale: number;
}

/** A chapter's card over the picture: a small line ("CHAPTER II") over its name (`Director.chapter`). */
export interface Chapter {
  at: number;
  dur: number;
  num: string;
  name: string;
  color: string;
}


/** The sound each mark makes as it pops in (the mixer's), if any. */
export const MARK_SOUND: Record<MarkKind, string | null> = {
  exclaim: 'ding',
  question: 'huh',
  anger: 'vein',
  sweat: 'drip',
  sparkle: 'twinkle',
  hearts: 'aww',
  zzz: null,
  idea: 'bulb',
  dizzy: 'tweet',
  gloom: 'gloom',
  notes: null,
  sigil: null,
};

/** A color grade over the picture (`Director.grade`): warm, cool, a blue night, a pink dream, desaturated gloom, red heat, gold. */
export type GradeKind = 'none' | 'warm' | 'cool' | 'night' | 'dream' | 'gloom' | 'hot' | 'gold';

/** A hit: a white flash, manga focus lines in from the edges, the camera jolted (`Director.impact`). */
export interface Impact {
  at: number;
  dur: number;
  color: string;
  /** No focus lines: the flash and the jolt alone, where the picture has to be seen. */
  lines?: false;
}

/** Anime speed lines streaming in from the edges (`Director.speed`). */
export interface Speed {
  from: number;
  until: number;
  color: string;
}

/** How a shot whose camera stands still is moved (`Director.shot`). */
export type Move = 'push' | 'pull' | 'drift' | 'hold';

export interface Wipe {
  at: number;
  dur: number;
  kind: 'iris' | 'swipe';
  color: string;
}

/** A face's height on a rig of scale 1 (the eyes), m. */
export const FACE_H = 1.62;
/** How far a seated act lowers someone's eyes (the rig's `SIT_Y`), at scale 1. */
const SIT_DROP = 0.22;
/** How far a hat reaches above the eyes on a rig of scale 1 (a mitre's tip), m: a framing keeps it in. */
export const HAT_ROOM = 0.82;

/** A camera on an actor (`Director.on`). */
export interface CamOn {
  /** Meters from their eyes, and radians round from their front (positive to their left). */
  dist: number;
  side?: number;
  /** Above (+) or below (−) their eyes, m. */
  h?: number;
  fov?: number;
  /** Where their eyes sit, a share of the half-screen above the middle (lowered as needed to keep the hat in). */
  sy?: number;
  /** Aim this much lower, m, to frame more of the body. */
  ly?: number;
  /** From this side instead of the way they face. */
  face?: number;
  /** Let the hat go out of the top (an extreme close-up). */
  crop?: boolean;
}
/** An estimate for a line not yet voiced: about three words a second. */
export function estimate(text: string): VoicedLine {
  const ws = text.split(/\s+/).filter(Boolean);
  let t = 0.05;
  const words = ws.map((w) => {
    const d = 0.12 + w.length * 0.045;
    const o = { w, t, e: t + d };
    t += d + (/[,.!?…:]$/.test(w) ? 0.25 : 0.04);
    return o;
  });
  return { dur: t + 0.05, words };
}

/** A word as it is looked up: small letters, its punctuation off. */
const bare = (w: string) => w.toLowerCase().replace(/[^\w']/g, '');

/** A board square's center (a1 to h8), squares `size` m across, a1 at −x and +z (rank 8 toward −z). */
export function square(name: string, size = 3): { x: number; z: number } {
  const f = name.charCodeAt(0) - 97;
  const r = Number(name.slice(1));
  return { x: (f - 3.5) * size, z: (4.5 - r) * size };
}

/** The facing (radians, the engine's: 0 is +z) from (x0, z0) toward (x1, z1). */
export const toward = (x0: number, z0: number, x1: number, z1: number) => Math.atan2(x1 - x0, z1 - z0);

interface Live {
  def: ActorDef;
  scale: number;
  /** Built from a look (a person), not a `prop:` (a desk, a car): only people count as standing in a shot's way. */
  person: boolean;
}

export class Director {
  /** The film's time, s: where the next call happens unless it says `at`. */
  t = 0;
  /** The floor the actors stand on, m (Chess Town's board is raised a little): eyes are measured from it. */
  ground = 0;
  private readonly shots: Shot[] = [];
  private readonly cast = new Map<string, Live>();
  private readonly looks: Record<string, ActorSpec> = {};
  private readonly captions: Caption[] = [];
  private readonly stamps: Stamp[] = [];
  private readonly sounds: SoundCue[] = [];
  private readonly music_: MusicCue[] = [];
  private readonly voices: VoiceCue[] = [];
  private readonly acts: Record<string, Key<string>[]> = {};
  private readonly faces: Record<string, Key<string>[]> = {};
  private readonly hats: Record<string, Key<string>[]> = {};
  private readonly talk: Record<string, Word[]> = {};
  private readonly fx: FxCue[] = [];
  private readonly fades: Fade[] = [];
  private readonly wipes: Wipe[] = [];
  private readonly moves = new Map<Shot, Move>();
  private readonly marks: Mark[] = [];
  private readonly holds: Hold[] = [];
  private readonly chapters: Chapter[] = [];
  /** Where hops come down: a person's kicks up dust with a thud (`plan`). */
  private readonly landings: { id: string; t: number; x: number; z: number }[] = [];
  private readonly tints: { at: number; kind: GradeKind; fade: number }[] = [];
  private readonly impacts: Impact[] = [];
  private readonly speeds: Speed[] = [];
  private vignette_ = 0.3;
  private captionSize_?: ShortPlan['captionSize'];
  private camera_ = { push: 0.025, max: 0.08, sway: 1 };
  private readonly cues: Record<string, Key<number>[]> = {};
  private title_?: ShortPlan['opening'];
  private set_: string | undefined;
  private readonly sets = new Set<string>();
  private boss_?: ShortPlan['boss'];
  private card_?: ShortPlan['card'];
  private readonly grades: ShortPlan['grades'] = [];
  private tag_: string | undefined;

  constructor(
    readonly id: string,
    readonly name: string,
    readonly speakers: Record<string, Speaker>,
    readonly lines: ShortLine[],
    readonly voiced: Voiced,
    /** Which actor speaks for a speaker (their mouth moves); the narrator has none. */
    readonly speaksAs: Record<string, string>,
  ) {}

  // ---- time

  at(t: number): this {
    this.t = t;
    return this;
  }

  wait(s: number): this {
    this.t += s;
    return this;
  }

  // ---- lines

  /** A line's voice (or an estimate before it is voiced). */
  voice(id: string): VoicedLine {
    const l = this.lines.find((x) => x.id === id);
    if (!l) throw new Error(`short ${this.id}: no line ${id}`);
    return this.voiced[id] ?? estimate(l.text);
  }

  /**
   * A line spoken from `at` (default now): its voice, its captions and the speaker's mouth. Time moves on to its end
   * and `gap` s more, unless `keep`. Returns when it starts and ends, and when a word of it is heard.
   */
  say(id: string, o: { at?: number; gap?: number; keep?: boolean; caption?: boolean; also?: string[] } = {}): { at: number; end: number; words: Word[]; word(w: string, n?: number): number } {
    const l = this.lines.find((x) => x.id === id)!;
    const v = this.voice(id);
    const at = o.at ?? this.t;
    const sp = this.speakers[l.who];
    const words = v.words.map((w) => ({ w: w.w, t: at + w.t, e: at + w.e }));
    this.voices.push({ at, id, dur: v.dur, silent: o.caption === false || undefined });
    // a voice in a chorus is heard but not captioned (`caption: false`); `also` moves more mouths with it
    const big = new Set((l.big ?? []).map(bare));
    if (o.caption !== false) for (const w of words) this.captions.push({ at: w.t, end: w.e, who: sp?.name ?? '', color: sp?.color ?? '#ffffff', word: w.w, big: big.has(bare(w.w)) });
    for (const actor of [this.speaksAs[l.who], ...(o.also ?? [])]) if (actor) (this.talk[actor] ??= []).push(...words);
    const end = at + v.dur;
    if (!o.keep) this.t = end + (o.gap ?? 0.12);
    const word = (w: string, n = 0) => {
      const hits = words.filter((x) => bare(x.w) === bare(w));
      const hit = hits[n] ?? hits[0];
      if (!hit) throw new Error(`short ${this.id}: no word '${w}' in ${id}`);
      return hit.t;
    };
    return { at, end, words, word };
  }

  // ---- actors

  /** An actor on the set from `at` (default 0): its look, where it stands (`y` up, on a stage), which way it faces. */
  actor(id: string, look: string | Look, x: number, z: number, face: number, o: { scale?: number; from?: number; until?: number; y?: number } = {}): this {
    const def: ActorDef = { id, prop: id, path: [{ t: 0, x, z, y: o.y, face }], clips: [], from: o.from, until: o.until };
    if (o.scale) def.scale = o.scale;
    this.cast.set(id, { def, scale: o.scale ?? 1, person: typeof look !== 'string' || !look.startsWith('prop:') });
    this.looks[id] = { look, scale: o.scale };
    return this;
  }

  /** Seen only from `from` and before `until` (a king inside his castle, a rook gone into the restroom). */
  span(id: string, from?: number, until?: number): this {
    const a = this.cast.get(id);
    if (!a) throw new Error(`short ${this.id}: no actor ${id}`);
    if (from !== undefined) a.def.from = from;
    if (until !== undefined) a.def.until = until;
    return this;
  }

  private path(id: string): PathKey[] {
    const a = this.cast.get(id);
    if (!a) throw new Error(`short ${this.id}: no actor ${id}`);
    return a.def.path;
  }

  private key(id: string, k: PathKey): void {
    const p = this.path(id);
    const last = p[p.length - 1];
    if (k.t < last.t - 1e-6) throw new Error(`short ${this.id}: ${id}'s key at ${k.t.toFixed(2)} is before its last at ${last.t.toFixed(2)}`);
    p.push(k);
  }

  /** Where an actor stands at `t`. */
  pos(id: string, t = this.t): { x: number; z: number; y: number } {
    // a hair after `t`: a camera keyed on the very frame of a cut sees where the actor is cut to
    const p = placeAt(this.path(id), t + 1e-4);
    return { x: p.x, z: p.z, y: p.y };
  }

  /** The way an actor faces at `t`: its last key's angle, or the way it last moved. */
  facing(id: string, t = this.t): number {
    const p = this.path(id);
    let f = 0;
    let prev: PathKey | null = null;
    for (const k of p) {
      if (k.t > t) break;
      if (typeof k.face === 'number') f = k.face;
      else if (typeof k.face === 'string' && k.face !== WALK && this.cast.has(k.face)) {
        const o = this.pos(k.face, t);
        f = toward(k.x, k.z, o.x, o.z);
      } else if (k.face === WALK && prev && (k.x !== prev.x || k.z !== prev.z)) f = toward(prev.x, prev.z, k.x, k.z);
      else if (!k.face && prev && (k.x !== prev.x || k.z !== prev.z)) f = toward(prev.x, prev.z, k.x, k.z);
      prev = k;
    }
    return f;
  }

  /** Moved there at once at `at` (between shots), `y` m up if it is in the air. */
  place(id: string, x: number, z: number, face?: number, at = this.t, y?: number): this {
    this.key(id, { t: at, x, z, y, face, e: 'cut' });
    return this;
  }

  /** Turned to an angle, or toward another actor (where it stands, at its height). */
  face(id: string, face: number | string, at = this.t): this {
    const p = this.pos(id, at);
    this.key(id, { t: at, x: p.x, z: p.z, y: p.y || undefined, face });
    return this;
  }

  /**
   * Walks (or slides, `e: 'linear'`) to (x, z) over `dur` s from `at`, facing the way it goes, then `face`; on the
   * ground, or from the height it is at to `y` (along a stage, down its steps).
   */
  walk(id: string, x: number, z: number, dur: number, o: { at?: number; face?: number | string; e?: 'ease' | 'linear'; y?: number } = {}): this {
    const at = o.at ?? this.t;
    const p = this.pos(id, at);
    const up = o.y !== undefined;
    this.key(id, { t: at, x: p.x, z: p.z, y: up ? p.y : undefined, face: WALK });
    this.key(id, { t: at + dur, x, z, y: up ? o.y : undefined, e: o.e, face: o.face });
    return this;
  }

  /** A hop to (x, z): up `height` m and down in `dur` s, along a parabola. */
  hop(id: string, x: number, z: number, dur: number, height: number, o: { at?: number; face?: number | string } = {}): this {
    const at = o.at ?? this.t;
    const p = this.pos(id, at);
    this.landings.push({ id, t: at + dur, x, z });
    this.key(id, { t: at, x: p.x, z: p.z, face: WALK });
    const n = 10;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      this.key(id, { t: at + dur * k, x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k, y: 4 * height * k * (1 - k), e: 'linear', face: i === n ? o.face : undefined });
    }
    return this;
  }

  /**
   * Through the air in a straight line to (x, y, z) over `dur` s: rising and slowing (`out`, a jump's way up) or
   * dropping and speeding up (`in`, a fall).
   */
  arc(id: string, x: number, z: number, y: number, dur: number, o: { at?: number; ease: 'out' | 'in'; face?: number | string }): this {
    const at = o.at ?? this.t;
    const p = this.pos(id, at);
    this.key(id, { t: at, x: p.x, z: p.z, y: p.y, face: o.face ?? WALK });
    const n = 8;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const e = o.ease === 'out' ? 1 - (1 - k) * (1 - k) : k * k;
      this.key(id, { t: at + dur * k, x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k, y: p.y + (y - p.y) * e, e: 'linear' });
    }
    return this;
  }

  /** Straight through the air at an even speed to (x, y, z) over `dur` s (a plane passing over). */
  glide(id: string, x: number, z: number, y: number, dur: number, o: { at?: number; face?: number | string } = {}): this {
    const at = o.at ?? this.t;
    const p = this.pos(id, at);
    this.key(id, { t: at, x: p.x, z: p.z, y: p.y, face: o.face ?? WALK });
    this.key(id, { t: at + dur, x, z, y, e: 'linear' });
    return this;
  }

  /** Flies off along a parabola (struck): to (x, z), up `height`, its `act` tumbling. */
  fly(id: string, x: number, z: number, dur: number, height: number, at = this.t): this {
    this.hop(id, x, z, dur, height, { at });
    return this;
  }

  act(id: string, act: string, at = this.t): this {
    (this.acts[id] ??= []).push({ t: at, v: act });
    return this;
  }

  mood(id: string, face: string, at = this.t): this {
    (this.faces[id] ??= []).push({ t: at, v: face });
    return this;
  }

  hat(id: string, hat: string, at = this.t): this {
    (this.hats[id] ??= []).push({ t: at, v: hat });
    return this;
  }

  /** The captions' letters, a share of the frame's width: a word (0.115 unless set) and a key word (0.175). */
  captionSize(word: number, key: number): this {
    this.captionSize_ = { word, key };
    return this;
  }

  /** Their cape swung round to the front (`on`), where it hangs like a bib, or back behind them. */
  bib(id: string, on: boolean, at = this.t): this {
    return this.cue(`bib:${id}`, on ? 1 : 0, at);
  }

  // ---- the camera

  /**
   * A shot from `at` (its first key's time): its keys, on the set in use (`useSet`). A shot whose camera stands still
   * is given a move when the plan is made (`move`: a slow `push` in, the default; a `pull` out to the framing; a
   * `drift` sideways round what it looks at; `hold` for none), with a faint handheld sway: a locked-off camera reads
   * as a slide, not a film.
   */
  shot(name: string, cam: CamKey[], shake = 0, o: { move?: Move } = {}): this {
    const sh: Shot = { at: cam[0].t, name, cam, shake: shake || undefined, set: this.set_ };
    this.shots.push(sh);
    if (o.move) this.moves.set(sh, o.move);
    return this;
  }

  /**
   * A reaction mark by someone's head from `at` for `dur` s (see `MarkKind`), with its sound unless `sound` is 0 (or
   * at that volume).
   */
  mark(id: string, kind: MarkKind, at = this.t, dur = 1.2, o: { side?: 1 | -1; sound?: number; draw?: Mark['draw']; on?: Mark['on']; size?: number; glow?: string } = {}): this {
    this.marks.push({ id, kind, at, dur, side: o.side, draw: o.draw, on: o.on, size: o.size, glow: o.glow });
    const snd = MARK_SOUND[kind];
    if (snd && o.sound !== 0) this.sfx(snd, at, o.sound ?? 0.5);
    return this;
  }

  /**
   * `prop` (a prop's name: the short's own or the Studio's) in `id`'s hand from `from` to `until`: `at` from the hand's
   * middle in the arm's space (+y back up the arm, +z out in front), turned by `rot`.
   */
  hold(id: string, prop: string, from = this.t, until = Infinity, o: { hand?: 'L' | 'R'; at?: V3; rot?: V3; scale?: number } = {}): this {
    this.holds.push({ id, prop, from, until, hand: o.hand ?? 'R', at: o.at ?? [0, 0, 0.1], rot: o.rot ?? [0, 0, 0], scale: o.scale ?? 1 });
    return this;
  }

  /** A chapter's card from `at` for `dur` s: `num` small ("CHAPTER II"), `name` big. */
  chapter(at: number, dur: number, num: string, name: string, color = '#ffd27a'): this {
    this.chapters.push({ at, dur, num, name, color });
    this.sfx('swish', at, 0.35);
    return this;
  }

  /** The picture's grade from `at`, crossfading from the one before over `fade` s (`none` for the plain picture). */
  grade(kind: GradeKind, at = this.t, fade = 0.5): this {
    this.tints.push({ at, kind, fade });
    return this;
  }

  /** How dark the picture's corners are (0 none; 0.3 the default). */
  vignette(v: number): this {
    this.vignette_ = v;
    return this;
  }

  /**
   * A hit at `at`: a white flash, focus lines in from the edges for `dur` s, the camera jolted by `shake`, and a
   * smack (or `sound`, or none with `null`). `lines: false` leaves the focus lines out, so the picture shows.
   */
  impact(at: number, o: { dur?: number; color?: string; shake?: number; sound?: string | null; vol?: number; lines?: boolean } = {}): this {
    this.impacts.push({ at, dur: o.dur ?? 0.4, color: o.color ?? '#ffffff', ...(o.lines === false ? { lines: false as const } : {}) });
    if (o.shake !== 0) this.fx.push({ at, kind: 'jolt', r: o.shake ?? 0.6 });
    if (o.sound !== null) this.sfx(o.sound ?? 'smack', at, o.vol ?? 0.6);
    return this;
  }

  /** Speed lines streaming in from the edges from `from` to `until` (a sprint, a rush, a big moment). */
  speed(from: number, until: number, color = '#ffffff'): this {
    this.speeds.push({ from, until, color });
    return this;
  }

  /** How still shots move: `push` the share of the distance a push covers a second (and `max` in all), `sway` the handheld's size (0 for none). */
  camera(o: { push?: number; max?: number; sway?: number }): this {
    this.camera_ = { ...this.camera_, ...o };
    return this;
  }

  /** A still shot's keys made into a move from its start to `end`, sampled every quarter second (see `shot`). */
  private moving(sh: Shot, end: number): CamKey[] {
    const k0 = sh.cam[0];
    const still = sh.cam.every((k) => k.p.every((v, j) => Math.abs(v - k0.p[j]) < 1e-4) && k.l.every((v, j) => Math.abs(v - k0.l[j]) < 1e-4) && (k.fov ?? 40) === (k0.fov ?? 40));
    const move = this.moves.get(sh) ?? 'push';
    const len = end - sh.at;
    if (!still || move === 'hold' || len < 0.4) return sh.cam;
    const { push, max, sway } = this.camera_;
    const d = [k0.p[0] - k0.l[0], k0.p[1] - k0.l[1], k0.p[2] - k0.l[2]];
    const dist = Math.hypot(d[0], d[1], d[2]);
    const flat = Math.hypot(d[0], d[2]) || 1;
    // sideways, level: the camera's right
    const side = [-d[2] / flat, 0, d[0] / flat];
    const amount = Math.min(max, push * len);
    // each shot sways its own way: seeded by its start
    const seed = sh.at * 7.13;
    const n = (u: number, o: number) => Math.sin(u * 0.83 + seed + o) * 0.6 + Math.sin(u * 1.71 + seed * 1.3 + o * 2.1) * 0.4;
    const keys: CamKey[] = [];
    const steps = Math.max(2, Math.ceil(len / 0.25));
    for (let i = 0; i <= steps; i++) {
      const t = sh.at + (len * i) / steps;
      // already moving at the cut, settling into the end
      const k = 1 - Math.pow(1 - i / steps, 1.6);
      let s = 1;
      let x = 0;
      if (move === 'push') s = 1 - amount * k;
      else if (move === 'pull') s = 1 - amount * (1 - k);
      else x = dist * amount * 0.9 * (k - 0.5) * 2;
      const wob = sway * dist * 0.01;
      // a push rises with itself so the frame's top edge stays where it was: the closer frame loses the legs, not the
      // top of a head or a crown
      const up = dist * Math.tan(((k0.fov ?? 40) * Math.PI) / 360) * (1 - s);
      const p: V3 = [k0.l[0] + d[0] * s + side[0] * x, k0.l[1] + d[1] * s + up, k0.l[2] + d[2] * s + side[2] * x];
      const l: V3 = [k0.l[0] + side[0] * (x * 0.4 + n(t, 0) * wob), k0.l[1] + up + n(t, 3) * wob * 0.7, k0.l[2] + side[2] * (x * 0.4 + n(t, 0) * wob)];
      keys.push({ t, p, l, fov: k0.fov });
    }
    return keys;
  }

  /** The set the next shots are on. */
  useSet(name: string): this {
    this.set_ = name;
    this.sets.add(name);
    return this;
  }

  /** A small tag over the top of the picture all through (a channel's name). */
  tag(text: string): this {
    this.tag_ = text;
    return this;
  }

  /** A boss's health bar from `from` to `until` (its level is the cue `bossHp`). */
  boss(name: string, from: number, until: number): this {
    this.boss_ = { name, from, until };
    return this;
  }

  /** An actor's eyes at `t`. */
  eyes(id: string, t = this.t): V3 {
    const p = this.pos(id, t);
    const s = this.cast.get(id)!.scale;
    // a seated act lowers the body by the rig's sitting drop: frame a seated face where it is, not where it would stand
    // the latest act by time (mid-plan the keys are still in the order they were written)
    let act = 'idle';
    let when = -Infinity;
    for (const k of this.acts[id] ?? []) if (k.t <= t && k.t >= when) [act, when] = [k.v, k.t];
    const sitting = /^sit|^(gaming|ride|rideUp|slam|scribble|sleepWrite|paperUp|read|type|shrink)$/.test(act) ? SIT_DROP : 0;
    return [p.x, this.ground + p.y + (FACE_H - sitting) * s, p.z];
  }

  /**
   * A two-shot: both people's faces in one vertical frame, from the side they both face, the camera back far enough
   * that they fit with `margin` m to spare either side. `ly` lowers the aim to take in more of their bodies.
   */
  two(a: string, b: string, t: number, o: { fov?: number; margin?: number; h?: number; ly?: number; sy?: number; turn?: number; far?: number } = {}): CamKey {
    const ea = this.eyes(a, t);
    const eb = this.eyes(b, t);
    let fov = o.fov ?? 50;
    const mid: V3 = [(ea[0] + eb[0]) / 2, (ea[1] + eb[1]) / 2, (ea[2] + eb[2]) / 2];
    const dx = eb[0] - ea[0];
    const dz = eb[2] - ea[2];
    const apart = Math.hypot(dx, dz) || 0.01;
    // the line between them, turned a quarter: the side both of them face (their facings summed)
    let nx = -dz / apart;
    let nz = dx / apart;
    const fa = this.facing(a, t);
    const fb = this.facing(b, t);
    if (nx * (Math.sin(fa) + Math.sin(fb)) + nz * (Math.cos(fa) + Math.cos(fb)) < 0) [nx, nz] = [-nx, -nz];
    // a 9:16 frame is narrow: its half width at distance d is d * tan(fov / 2) * 9 / 16
    const halfW = apart / 2 + (o.margin ?? 0.55);
    let dist = Math.max(1.6, halfW / (Math.tan(((fov / 2) * Math.PI) / 180) * (9 / 16)));
    // in a room the camera can only stand so far back (`far`, to its wall): there the lens widens instead
    if (o.far !== undefined && dist > o.far) {
      dist = o.far;
      fov = Math.min(80, (2 * Math.atan(halfW / (dist * (9 / 16))) * 180) / Math.PI);
    }
    // straight on if nobody stands in the way, else swung a little round or lifted over their heads
    const tries = o.turn !== undefined ? [[o.turn, 0]] : [[0, 0], [-0.35, 0], [0.35, 0], [0, 0.7], [-0.6, 0.5], [0.6, 0.5], [0, 1.3]];
    let p: V3 = [0, 0, 0];
    for (const [turn, lift] of tries) {
      const cx = nx * Math.cos(turn) + nz * Math.sin(turn);
      const cz = -nx * Math.sin(turn) + nz * Math.cos(turn);
      p = [mid[0] + cx * dist, mid[1] + (o.h ?? 0.1) + lift, mid[2] + cz * dist];
      if (!this.blocked(p, [ea, eb], [a, b], t)) break;
    }
    return { t, p, l: aimAt(p, [mid[0], mid[1] - (o.ly ?? 0.35) - (p[1] - mid[1] - (o.h ?? 0.1)) * 0.4, mid[2]], fov, o.sy ?? 0.25), fov };
  }

  /**
   * Whether anyone but `skip` stands between the camera at `p` and any of `faces` at `t`: any point of their body, from
   * the knees to the top of the head, within 0.4 m of a line of sight.
   */
  blocked(p: V3, faces: V3[], skip: string[], t: number): boolean {
    for (const [id, a] of this.cast) {
      if (skip.includes(id) || !a.person) continue;
      if ((a.def.from !== undefined && t < a.def.from) || (a.def.until !== undefined && t >= a.def.until)) continue;
      const e = this.eyes(id, t);
      const s = a.scale;
      for (const f of faces)
        for (const h of [0.45, 0.9, 1.3, FACE_H, FACE_H + 0.2]) {
          // the point on the body at this height, and its nearest point on the line from the camera to the face
          const q: V3 = [e[0], e[1] - (FACE_H - h) * s + 0.1 * s, e[2]];
          const d: V3 = [f[0] - p[0], f[1] - p[1], f[2] - p[2]];
          const len2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
          const u = ((q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1] + (q[2] - p[2]) * d[2]) / len2;
          if (u <= 0.02 || u >= 0.95) continue;
          if (Math.hypot(p[0] + d[0] * u - q[0], p[1] + d[1] * u - q[1], p[2] + d[2] * u - q[2]) < 0.4 * s) return true;
        }
    }
    return false;
  }

  /**
   * Over the shoulder: behind `from`, a little to their side and above, looking at `to`'s face, `from`'s head and
   * shoulder in the near edge of the frame. `side` 1 puts the camera over their right shoulder, -1 their left.
   */
  ots(from: string, to: string, t: number, o: { fov?: number; back?: number; side?: 1 | -1; h?: number; sy?: number } = {}): CamKey {
    const ef = this.eyes(from, t);
    const et = this.eyes(to, t);
    const dx = et[0] - ef[0];
    const dz = et[2] - ef[2];
    const apart = Math.hypot(dx, dz) || 0.01;
    const ux = dx / apart;
    const uz = dz / apart;
    const back = o.back ?? 0.9;
    const side = (o.side ?? 1) * 0.45;
    // their right is the line to the other person turned a quarter clockwise
    const p: V3 = [ef[0] - ux * back - uz * side, ef[1] + (o.h ?? 0.15), ef[2] - uz * back + ux * side];
    const fov = o.fov ?? 46;
    return { t, p, l: aimAt(p, et, fov, o.sy ?? 0.2), fov };
  }

  /**
   * A camera key on an actor: `dist` m from them, `side` radians round from their front (positive to their left),
   * at their eyes' height plus `h`, aimed so their eyes sit `sy` of the half-screen above the middle (0.3 keeps them
   * clear of the captions), and `ly` m lower still to frame their body.
   */
  on(id: string, t: number, o: CamOn): CamKey {
    const e = this.eyes(id, t);
    const a = (o.face ?? this.facing(id, t)) + (o.side ?? 0);
    const fov = o.fov ?? 40;
    const p: V3 = [e[0] + Math.sin(a) * o.dist, e[1] + (o.h ?? 0), e[2] + Math.cos(a) * o.dist];
    // never above where the hat still fits under the frame's top (unless the shot crops it on purpose)
    const half = o.dist * Math.tan(((fov / 2) * Math.PI) / 180);
    const room = o.crop ? Infinity : 0.86 - (HAT_ROOM * this.cast.get(id)!.scale + (o.ly ?? 0)) / half;
    return { t, p, l: aimAt(p, [e[0], e[1] - (o.ly ?? 0), e[2]], fov, Math.min(o.sy ?? 0.3, room)), fov };
  }

  /**
   * A shot that follows an actor from `t0` to `t1`: `on`'s framing every `step` s, from the side they faced at `t0`
   * (or `face`), so the camera rides along as they walk, hop or zoom.
   */
  track(name: string, id: string, t0: number, t1: number, o: CamOn, step = 0.25): this {
    const face = o.face ?? this.facing(id, t0);
    const keys: CamKey[] = [];
    const n = Math.max(2, Math.ceil((t1 - t0) / step));
    for (let i = 0; i <= n; i++) keys.push(this.on(id, t0 + ((t1 - t0) * i) / n, { ...o, face }));
    return this.shot(name, keys);
  }

  /** A camera key from `p` with a point `at` sitting `sy` of the half-screen above the middle. */
  from(t: number, p: V3, at: V3, fov = 40, sy = 0.3): CamKey {
    return { t, p, l: aimAt(p, at, fov, sy), fov };
  }

  // ---- sound, words over the picture, looks

  sfx(name: string, at = this.t, vol?: number): this {
    this.sounds.push({ at, name, vol });
    return this;
  }

  music(track: string, at = this.t, vol?: number): this {
    this.music_.push({ at, track, vol });
    return this;
  }

  stamp(text: string, at = this.t, dur = 1.1, o: { color?: string; y?: number; size?: number } = {}): this {
    this.stamps.push({ at, dur, text, ...o });
    return this;
  }

  /** The engine's looks: sparks, bursts, rings (in a color). */
  effect(c: FxCue): this {
    this.fx.push(c);
    return this;
  }

  fade(at: number, dur: number, to: 0 | 1): this {
    this.fades.push({ at, dur, to });
    return this;
  }

  /**
   * A wipe over the cut at `at` (a jump to a new place: a teleport, the next day): `iris` closes a circle to black and
   * opens it on the new shot, `swipe` slides a panel of `color` across and off. Half before the cut, half after.
   */
  wipe(at: number, kind: Wipe['kind'] = 'iris', dur = 0.7, color = '#0b0d14'): this {
    this.wipes.push({ at, dur, kind, color });
    return this;
  }

  /** A timed level for the set's own pieces (a light beam), eased from the last key. */
  cue(name: string, v: number, at = this.t): this {
    (this.cues[name] ??= []).push({ t: at, v });
    return this;
  }

  /** From `from` to `until`, the picture is an old film (a flashback in black and white). */
  oldFilm(from: number, until: number): this {
    this.grades.push({ from, until });
    return this;
  }

  /** Mouths open and close from `at` for `dur` s with no voice of their own (a choir singing over the music). */
  sing(ids: string[], at: number, dur: number): this {
    const words: Word[] = [];
    for (let t = at; t < at + dur; t += 0.6) words.push({ w: 'ah', t, e: Math.min(at + dur, t + 0.45) });
    for (const id of ids) (this.talk[id] ??= []).push(...words);
    return this;
  }

  title(text: string, at: number, dur: number): this {
    this.title_ = { at, dur, text };
    // its letters slam in one by one (captions.ts): a rush of air into a hit as the last line lands
    const lines = text.split('\n');
    const landed = at + (lines.length - 1) * TITLE_LINE + lines[lines.length - 1].length * TITLE_LETTER + 0.12;
    this.sfx('whoosh', Math.max(0, at - 0.1), 0.35);
    this.sfx('smack', landed, 0.55);
    this.fx.push({ at: landed, kind: 'jolt', r: 0.5 });
    return this;
  }

  /** The closing card from `at`: a title (lines split by `\n`), a line under it, a button's words (or none), and `ladder`, a pawn climbing eight ranks over it. */
  card(at: number, title: string, sub: string, foot = '', o: { ladder?: boolean } = {}): this {
    this.card_ = { at, title, sub, foot, ...(o.ladder ? { ladder: true } : {}) };
    return this;
  }

  // ---- done

  plan(dur: number): ShortPlan {
    const byT = <T extends { t: number }>(a: T[]) => a.sort((x, y) => x.t - y.t);
    const byAt = <T extends { at: number }>(a: T[]) => a.sort((x, y) => x.at - y.at);
    for (const k of Object.values(this.acts)) byT(k);
    for (const k of Object.values(this.faces)) byT(k);
    for (const k of Object.values(this.hats)) byT(k);
    for (const k of Object.values(this.cues)) byT(k);
    // a person landing from a hop kicks up a little dust, with a soft thud
    for (const l of this.landings) {
      if (!this.acts[l.id] || l.t > dur) continue;
      const s = this.cast.get(l.id)?.scale ?? 1;
      this.fx.push({ at: l.t, kind: 'dust', x: l.x, z: l.z, r: 0.5 * s });
      this.sfx('thud', l.t, 0.3);
    }
    this.landings.length = 0;
    byAt(this.shots);
    const shots = this.shots.map((sh, i) => ({ ...sh, cam: this.moving(sh, this.shots[i + 1]?.at ?? dur) }));
    const script: CutsceneScript = {
      id: this.id,
      dur,
      shots,
      actors: [...this.cast.values()].map((a) => a.def),
      lines: [],
      fx: byAt(this.fx),
      sfx: [],
      warps: [],
      fades: byAt(this.fades),
      music: [],
    };
    return {
      id: this.id,
      title: this.name,
      dur,
      script,
      looks: this.looks,
      captions: byAt(this.captions),
      stamps: byAt(this.stamps),
      sounds: byAt(this.sounds),
      music: byAt(this.music_),
      voices: byAt(this.voices),
      acts: this.acts,
      faces: this.faces,
      hats: this.hats,
      talk: this.talk,
      opening: this.title_,
      card: this.card_,
      cues: this.cues,
      sets: this.sets.size ? [...this.sets] : ['town'],
      boss: this.boss_,
      grades: this.grades,
      wipes: byAt(this.wipes),
      marks: byAt(this.marks),
      holds: this.holds,
      chapters: byAt(this.chapters),
      tints: byAt(this.tints),
      impacts: byAt(this.impacts),
      speeds: this.speeds.sort((a, b) => a.from - b.from),
      vignette: this.vignette_,
      captionSize: this.captionSize_,
      tag: this.tag_,
    };
  }
}

/** The look point from `p` that puts `at` at `sy` of the half-screen above the middle, for a lens of `fov` degrees. */
export function aimAt(p: V3, at: V3, fov: number, sy: number): V3 {
  const d = Math.hypot(at[0] - p[0], at[1] - p[1], at[2] - p[2]);
  const drop = d * Math.tan(((fov / 2) * Math.PI) / 180) * sy;
  return [at[0], at[1] - drop, at[2]];
}

/** The value of a key track at `t`: the last key's (`step`), or eased from it to the next. */
export function keyAt<T>(keys: Key<T>[] | undefined, t: number, def: T): T {
  if (!keys?.length) return def;
  let v = def;
  for (const k of keys) if (k.t <= t) v = k.v;
  return v;
}

/** A level track at `t`, eased between keys over `ease` s after each. */
export function levelAt(keys: Key<number>[] | undefined, t: number, ease = 0.6): number {
  if (!keys?.length) return 0;
  let prev = 0;
  let cur = 0;
  let since = Infinity;
  for (const k of keys) {
    if (k.t > t) break;
    prev = cur;
    cur = k.v;
    since = t - k.t;
  }
  if (since === Infinity) return 0;
  const k = Math.min(1, since / ease);
  return prev + (cur - prev) * k * k * (3 - 2 * k);
}

/** When a key track last changed before `t`, and to what. */
export function keySince<T>(keys: Key<T>[] | undefined, t: number): { v: T; since: number; prev: T | null; prevSince: number } | null {
  if (!keys?.length) return null;
  let cur: Key<T> | null = null;
  let prev: Key<T> | null = null;
  for (const k of keys) {
    if (k.t > t) break;
    prev = cur;
    cur = k;
  }
  if (!cur) return null;
  return { v: cur.v, since: t - cur.t, prev: prev?.v ?? null, prevSince: prev ? t - prev.t : Infinity };
}
