/**
 * Clips on the jointed rig. A pose is one number per
 * channel: each joint's rotation about x, y and z (radians), the hips' offset
 * (`px`, `py`, `pz`, tiles) and three scalars (`claws`, the blades' length 0–1;
 * `propS`, the held prop's size 0–1; `glow`, the eyes' and blades' glow 0–1).
 *
 * A clip is keys at times 0–1 of its length. A key sets some channels; a
 * channel glides from the key before that set it to the next, by the later
 * key's ease (`smooth`, the default, is a Hermite curve through the keys around
 * it, so motion carries through a key instead of stopping). Before a channel's
 * first key it glides from the layer beneath (the base pose passed in) and
 * after its last key back to it, as the people's moves do, so a short clip
 * moves only what it names; `hold` keeps the last key instead, and a looping
 * clip wraps from its last key to its first.
 *
 * Pure data and arithmetic, no THREE: tests and scripts read a clip's length
 * and strike frames from the same rows the browser plays.
 */

export const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR', 'clawL', 'clawR', 'scarf1', 'scarf2', 'scarf3', 'prop'] as const;
export type JointId = (typeof JOINTS)[number];
export const SCALARS = ['px', 'py', 'pz', 'claws', 'propS', 'glow'] as const;
export type ScalarId = (typeof SCALARS)[number];

/** Every channel's name: `<joint>.x|y|z`, then the scalars. */
export const CHANNEL_NAMES: readonly string[] = [...JOINTS.flatMap((j) => [`${j}.x`, `${j}.y`, `${j}.z`]), ...SCALARS];
export const CHANNEL_COUNT = CHANNEL_NAMES.length;
const CH_INDEX = new Map(CHANNEL_NAMES.map((n, i) => [n, i]));

/** The index of a channel by name (`shR.x`, `py`). */
export function channel(name: string): number {
  const i = CH_INDEX.get(name);
  if (i === undefined) throw new Error(`no rig channel ${name}`);
  return i;
}
export const jointBase = (j: JointId): number => JOINTS.indexOf(j) * 3;
export const scalarAt = (s: ScalarId): number => JOINTS.length * 3 + SCALARS.indexOf(s);

export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(CHANNEL_COUNT);

/** The rest of the rig's scalars: blades out, no prop, eyes lit. */
export function restPose(out: Pose = newPose()): Pose {
  out.fill(0);
  out[scalarAt('claws')] = 1;
  out[scalarAt('glow')] = 1;
  return out;
}

export type Ease = 'smooth' | 'linear' | 'in' | 'out' | 'inOut' | 'back' | 'step';
export const EASES: readonly Ease[] = ['smooth', 'linear', 'in', 'out', 'inOut', 'back', 'step'];

/**
 * A key's channels, as written: a joint takes `[x]`, `[x, y]` or `[x, y, z]`
 * (only the numbers given are set), a scalar takes a number.
 */
export type KeyPose = Partial<Record<JointId, readonly number[]>> & Partial<Record<ScalarId, number>>;

export interface ClipKey {
  t: number;
  p: KeyPose;
  e?: Ease;
}

/** A strike frame's look (drawn on the frame `hits` names). */
export interface ClipFx {
  /** When, 0–1. */
  t: number;
  kind: 'slash' | 'cross' | 'ring' | 'burst' | 'frost' | 'dust' | 'blink' | 'shatter';
  /** The hand it comes from, or the body. */
  from?: 'L' | 'R' | 'both' | 'body';
  /** Radius or reach, tiles. */
  r?: number;
}

export interface ClipDef {
  /** Length, s. */
  dur: number;
  keys: ClipKey[];
  loop?: boolean;
  /** Hold the last key's values after it rather than glide back to the base. */
  hold?: boolean;
  /** The strike frames, 0–1: where a hit lands. */
  hits?: number[];
  /** Weapon trails: the part of the clip each hand's blades draw one, 0–1. */
  trail?: { from: number; to: number; hand: 'L' | 'R' | 'both' }[];
  fx?: ClipFx[];
  /** The body parts it moves over the base: everything, or the upper body only (the legs keep running). */
  mask?: 'full' | 'upper';
}

interface Track {
  ch: number;
  t: number[];
  v: number[];
  e: Ease[];
}

/** A clip ready to sample: its keys split into one track per channel it names. */
export interface Compiled {
  def: ClipDef;
  tracks: Track[];
}

const cache = new WeakMap<ClipDef, Compiled>();

/** A clip's keys changed (the Studio's pose editor): compile it afresh next time. */
export function forget(def: ClipDef): void {
  cache.delete(def);
}

export function compile(def: ClipDef): Compiled {
  const have = cache.get(def);
  if (have) return have;
  const byCh = new Map<number, Track>();
  const keys = [...def.keys].sort((a, b) => a.t - b.t);
  for (const k of keys) {
    for (const [name, val] of Object.entries(k.p)) {
      if (val === undefined) continue;
      const put = (ch: number, v: number) => {
        let tr = byCh.get(ch);
        if (!tr) byCh.set(ch, (tr = { ch, t: [], v: [], e: [] }));
        tr.t.push(k.t);
        tr.v.push(v);
        tr.e.push(k.e ?? 'smooth');
      };
      if (typeof val === 'number') put(channel(name), val);
      else (val as readonly number[]).forEach((v, i) => put(channel(`${name}.${'xyz'[i]}`), v));
    }
  }
  const c = { def, tracks: [...byCh.values()] };
  cache.set(def, c);
  return c;
}

export function ease(e: Ease, u: number): number {
  switch (e) {
    case 'linear':
    case 'smooth':
      return u;
    case 'in':
      return u * u * u;
    case 'out':
      return 1 - (1 - u) ** 3;
    case 'inOut':
      return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
    case 'back': {
      const c = 1.70158;
      return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
    }
    case 'step':
      return u < 1 ? 0 : 1;
  }
}

/** A Hermite segment from p1 to p2 with the Catmull-Rom slopes of its neighbours, over uneven times. */
function hermite(t0: number, p0: number, t1: number, p1: number, t2: number, p2: number, t3: number, p3: number, u: number): number {
  const d = t2 - t1 || 1e-6;
  const m1 = ((p2 - p0) / Math.max(1e-6, t2 - t0)) * d;
  const m2 = ((p3 - p1) / Math.max(1e-6, t3 - t1)) * d;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
}

/**
 * The points one channel passes through: its keys, and (not looping) the base
 * at 0 before a late first key and at 1 after an early last key, unless `hold`.
 */
interface Pt {
  t: number;
  v: number;
  e: Ease;
}

function pointsOf(tr: Track, def: ClipDef, b: number, out: Pt[]): Pt[] {
  out.length = 0;
  const n = tr.t.length;
  if (!def.loop && tr.t[0] > 0) out.push({ t: 0, v: b, e: 'smooth' });
  for (let i = 0; i < n; i++) out.push({ t: tr.t[i], v: tr.v[i], e: tr.e[i] });
  if (!def.loop && !def.hold && tr.t[n - 1] < 1) out.push({ t: 1, v: b, e: 'smooth' });
  return out;
}

const PTS: Pt[] = [];

/**
 * Sample a clip at `u` (0–1, wrapped when it loops) over `base`, into `out`.
 * Channels the clip does not name are the base's.
 */
export function sampleClip(c: Compiled, u: number, base: Pose, out: Pose): Pose {
  if (out !== base) out.set(base);
  const def = c.def;
  u = def.loop ? ((u % 1) + 1) % 1 : Math.min(1, Math.max(0, u));
  for (const tr of c.tracks) {
    const P = pointsOf(tr, def, base[tr.ch], PTS);
    const n = P.length;
    // point j, wrapping a loop's ends a whole clip away; past the ends, the end itself
    const at = (j: number): Pt => {
      if (def.loop) {
        const w = Math.floor(j / n);
        const q = P[j - w * n];
        return w ? { t: q.t + w, v: q.v, e: q.e } : q;
      }
      return P[Math.max(0, Math.min(n - 1, j))];
    };
    let i = 0;
    while (i < n && P[i].t <= u) i++;
    // u lies between point i-1 and point i
    if (!def.loop && (i === 0 || i === n)) {
      out[tr.ch] = P[i === 0 ? 0 : n - 1].v;
      continue;
    }
    const a = at(i - 1);
    const b = at(i);
    const d = b.t - a.t;
    if (d <= 1e-6) {
      out[tr.ch] = b.v;
      continue;
    }
    const k = (u - a.t) / d;
    if (b.e === 'smooth') {
      // neighbours past an end stand a segment away at the end's value: the curve eases into and out of it
      const p0 = i - 2 >= 0 || def.loop ? at(i - 2) : { t: a.t - d, v: a.v, e: a.e };
      const p3 = i + 1 < n || def.loop ? at(i + 1) : { t: b.t + d, v: b.v, e: b.e };
      out[tr.ch] = hermite(p0.t, p0.v, a.t, a.v, b.t, b.v, p3.t, p3.v, k);
    } else out[tr.ch] = a.v + (b.v - a.v) * ease(b.e, k);
  }
  return out;
}

/** Blend `b` into `a` by `w` (0 keeps `a`) on the channels `mask` lets through (all when null), into `out`. */
export function blendPose(a: Pose, b: Pose, w: number, mask: Uint8Array | null, out: Pose): Pose {
  if (w <= 0) {
    if (out !== a) out.set(a);
    return out;
  }
  for (let i = 0; i < CHANNEL_COUNT; i++) {
    if (mask && !mask[i]) out[i] = a[i];
    else out[i] = a[i] + (b[i] - a[i]) * w;
  }
  return out;
}

/** The joints an `upper` clip moves (the legs, the hips' turn and the hips' offset keep the layer beneath). */
const UPPER: readonly JointId[] = ['spine', 'chest', 'neck', 'head', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'clawL', 'clawR', 'scarf1', 'scarf2', 'scarf3', 'prop'];
export const UPPER_MASK: Uint8Array = (() => {
  const m = new Uint8Array(CHANNEL_COUNT);
  for (const j of UPPER) for (let i = 0; i < 3; i++) m[jointBase(j) + i] = 1;
  for (const s of ['claws', 'propS', 'glow'] as const) m[scalarAt(s)] = 1;
  return m;
})();
