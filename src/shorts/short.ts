/**
 * A story short as a film: `defineShort` takes what a short's file says (its speakers and lines, the voices' word
 * times, a plan written on a `Director`, its own props and sets) and gives a 9:16 film the Studio, `npm run record`
 * and `npm run review` play like any other, with the short's own screen (captions, stamps, its tag) over each frame.
 * Its sound is made apart from the frames (`npm run short`): the voices by Kokoro, the music and effects by the mix.
 */
import type * as THREE from 'three';
import type { FilmDef } from '../engine/define';
import type { CutSet } from '../engine/set';
import { camAt, placeAt, shotAt } from '../engine/script';
import { drawShort } from './captions';
import { makeMark, poseMark } from './marks';
import { keyAt, keySince, levelAt, type Hold, type Mark, type ShortLine, type ShortPlan, type SoundCue, type Speaker, type Voiced } from './director';
import { makeProp } from './props';
import { ARMS_HELD, HAND_Y, actPose, ballAt, blend, makeChar, walkOver, type Face, type HatKind, type Rig } from './rig';
import { arenaSet, classroomSet, clubroomSet, playgroundSet } from './sets/school';
import { AMATH, CHECK, ENGLISH, FIRST, HOMEROOM, LAB, MATH, READING, SCIENCE, SEL, SOCIAL, STUDY_HALL, setSchool, type SCHOOL } from './sets/schoolPlaces';
import { homeSet, streetSet } from './sets/home';
import { amusementSet, beachSet, bedroomSet, parkSet, winterSet } from './sets/outings';
import { courtSet, partySet } from './sets/hoops';
import { cafeteriaSet, gymSet, hallwaySet } from './sets/hall';
import { townSet } from './sets/town';
import { citySet, napSet } from './sets/city';
import { gameIslandSet } from './sets/gameIsland';
import { basementSet } from './sets/basement';
import { ufoInsideSet } from './sets/ufo';

export type SetMaker = (quality: 'low' | 'high', plan: ShortPlan) => CutSet;

/** The sets a short's plan can name (`Director.useSet`), by name. Chess Town if it names none. */
export const SHORT_SETS: Record<string, SetMaker> = {
  town: (q, plan) => townSet(q, plan.cues),
  classroom: (q, plan) => classroomSet(q, plan.cues),
  clubroom: (q) => clubroomSet(q),
  arena: (q, plan) => arenaSet(q, plan.cues),
  firstGrade: (q, plan) => classroomSet(q, plan.cues, 'firstGrade', FIRST),
  lab: (q, plan) => classroomSet(q, plan.cues, 'code', LAB),
  playground: (q) => playgroundSet(q),
  english: (q, plan) => classroomSet(q, plan.cues, 'english', ENGLISH),
  math: (q, plan) => classroomSet(q, plan.cues, 'fifthMath', MATH),
  science: (q, plan) => classroomSet(q, plan.cues, 'science', SCIENCE),
  algebra: (q, plan) => classroomSet(q, plan.cues, 'algebra', AMATH),
  social: (q, plan) => classroomSet(q, plan.cues, 'social', SOCIAL),
  checkpoint: (q, plan) => classroomSet(q, plan.cues, 'checkpoint', CHECK),
  sel: (q, plan) => classroomSet(q, plan.cues, 'sel', SEL),
  studyHall: (q, plan) => classroomSet(q, plan.cues, 'studyHall', STUDY_HALL),
  homeroom: (q, plan) => classroomSet(q, plan.cues, 'homeroom', HOMEROOM),
  reading: (q, plan) => classroomSet(q, plan.cues, 'reading', READING),
  ixlMath: (q, plan) => classroomSet(q, plan.cues, 'ixlMath', MATH),
  ixlEla: (q, plan) => classroomSet(q, plan.cues, 'ixlEla', ENGLISH),
  gym: (q) => gymSet(q),
  cafeteria: (q) => cafeteriaSet(q),
  hallway: (q, plan) => hallwaySet(q, plan.cues),
  home: (q) => homeSet(q),
  street: (q) => streetSet(q),
  winter: (q) => winterSet(q),
  beach: (q) => beachSet(q),
  park: (q) => parkSet(q),
  amusement: (q) => amusementSet(q),
  bedroom: (q) => bedroomSet(q),
  court: (q) => courtSet(q),
  party: (q) => partySet(q),
  partyBright: (q) => partySet(q, true),
  city: (q) => citySet(q),
  cityNight: (q) => citySet(q, true),
  cityDusk: (q) => citySet(q, 'dusk'),
  nap: (q) => napSet(q),
  gameIsland: (q) => gameIslandSet(q),
  basement: (q, plan) => basementSet(q, plan.cues),
  ufoInside: (q) => ufoInsideSet(q),
};

export interface ShortDef {
  id: string;
  title: string;
  /** The voices: a speaker's Kokoro voice, pitch, speed, the name on their captions and its color. */
  speakers: Record<string, Speaker>;
  /** What is said, in order; `say` is what the voice reads where the caption's spelling reads wrong aloud. */
  lines: ShortLine[];
  /** When each word is heard (`films/voiced/<id>.json`, written by `npm run short -- voice <id>`); estimated where missing. */
  voiced?: Voiced;
  /** The plan, written on a `Director` from the voices' times. */
  plan(voiced: Voiced): ShortPlan;
  /** Names on the school's signs (its name, its club's, its team's, an assembly's banner). */
  school?: Partial<typeof SCHOOL>;
  /** Its own props (`prop:<name>` in `Director.actor`): signs with its words, a news board, anything. */
  props?: Record<string, () => THREE.Object3D>;
  /** Its own sets beside the built-in ones (`SHORT_SETS`), by the name its plan uses. */
  sets?: Record<string, SetMaker>;
  /** Moves its own pieces each step (a machine's lamps, a door): story time, the props by actor id, and the plan (its cues: `levelAt(plan.cues.x, t)`). */
  animate?(t: number, dt: number, prop: (actor: string) => THREE.Object3D | null, plan: ShortPlan): void;
  /** The moment its thumbnail shows. */
  poster?: number;
  /** The background sound of its own sets, by name (the built-in sets have theirs: `SET_AIR`). */
  air?: Record<string, AirKind>;
}

/**
 * A place's background sound, made by the mixer (scripts/shorts/mix.py) under every shot there: a room's quiet hum, a
 * class murmuring, a hallway's echo, birds and a breeze, traffic, crickets, rain, the sea, a crowd, a machine's hum, a
 * basement's drips.
 */
export type AirKind = 'room' | 'class' | 'hall' | 'outdoor' | 'city' | 'night' | 'rain' | 'storm' | 'sea' | 'crowd' | 'hum' | 'cave' | 'none';

/** The built-in sets' background sound. */
export const SET_AIR: Record<string, AirKind> = {
  town: 'outdoor', classroom: 'class', clubroom: 'class', arena: 'hum', firstGrade: 'class', lab: 'class', playground: 'outdoor',
  english: 'class', math: 'class', science: 'class', algebra: 'class', social: 'class', checkpoint: 'class', sel: 'class',
  studyHall: 'class', homeroom: 'class', reading: 'class', ixlMath: 'class', ixlEla: 'class', gym: 'crowd', cafeteria: 'crowd',
  hallway: 'hall', home: 'room', street: 'outdoor', winter: 'outdoor', beach: 'sea', park: 'outdoor', amusement: 'crowd',
  bedroom: 'night', court: 'crowd', party: 'crowd', partyBright: 'crowd', city: 'city', cityNight: 'night', cityDusk: 'city', nap: 'room',
  gameIsland: 'outdoor', basement: 'cave', ufoInside: 'hum',
};

/** A set's background sound: the short's own say, the built-in table, else a guess from its name, else a room. */
export function airOf(def: Pick<ShortDef, 'air'>, set: string): AirKind {
  const named = def.air?.[set] ?? SET_AIR[set];
  if (named) return named;
  if (/night|dark/i.test(set)) return 'night';
  if (/rain|storm/i.test(set)) return 'rain';
  if (/city|town|street|road/i.test(set)) return 'city';
  if (/park|play|yard|field|land|world|garden|forest|beach|sea|sky|outside/i.test(set)) return 'outdoor';
  if (/class|school|room|club/i.test(set)) return /class|school/i.test(set) ? 'class' : 'room';
  return 'room';
}

/**
 * The sound of people moving near the camera: a step each time a foot comes down (as the rig's walk puts it down),
 * louder the nearer they are, and a whoosh as someone rushes past; no steps for a seated or flying act, a jump to a
 * new place, or where the short has steps of its own.
 */
export function foley(def: ShortDef & { planned: ShortPlan }): SoundCue[] {
  const p = def.planned;
  const out: SoundCue[] = [];
  const fps = 30;
  const own = p.sounds.filter((x) => x.name === 'step').map((x) => x.at);
  for (const a of p.script.actors) {
    // people act; a desk or a ball does not
    if (!p.acts[a.id]) continue;
    const scale = a.scale ?? 1;
    let prev = placeAt(a.path, 0);
    let phase = 0;
    let foot = 0;
    let rushed = -9;
    let fast = 0;
    for (let i = 1; i <= Math.ceil(p.dur * fps); i++) {
      const t = i / fps;
      const q = placeAt(a.path, t);
      const moved = Math.hypot(q.x - prev.x, q.z - prev.z);
      const through = Math.hypot(moved, q.y - prev.y);
      prev = q;
      if (through * fps > 14 || (a.from !== undefined && t < a.from) || (a.until !== undefined && t > a.until)) continue;
      // someone rushing past (a dash, a leap, a fall) moves the air: fast for a few frames, not a nudge to a new mark
      fast = through * fps > 4.5 ? fast + 1 : 0;
      if (fast === 4 && t - rushed > 1.2) {
        const cam = camAt(shotAt(p.script, t), t);
        const dist = Math.hypot(q.x - cam.p[0], q.z - cam.p[2]);
        if (dist < 12) {
          out.push({ at: t - 3 / fps, name: 'whoosh', vol: 0.3 * Math.min(1, (12 - dist) / 6) });
          rushed = t;
        }
      }
      phase += (moved / (1.3 * scale)) * Math.PI;
      const now = Math.floor(phase / Math.PI);
      if (now === foot) continue;
      foot = now;
      const act = keySince(p.acts[a.id], t)?.v ?? 'idle';
      if (q.y > 0.03 || NO_STEPS.has(act) || moved * fps < 0.45 * scale) continue;
      const cam = camAt(shotAt(p.script, t), t);
      const dist = Math.hypot(q.x - cam.p[0], q.z - cam.p[2]);
      const vol = 0.3 * Math.max(0, Math.min(1, (10 - dist) / 6)) * Math.min(1, scale + 0.2);
      if (vol < 0.04 || own.some((x) => Math.abs(x - t) < 0.2)) continue;
      out.push({ at: t, name: 'step', vol });
    }
  }
  // two people rushing at once is one rush of air
  out.sort((x, y) => x.at - y.at);
  return out.filter((c, i) => c.name !== 'whoosh' || !out.slice(0, i).some((o) => o.name === 'whoosh' && c.at - o.at < 0.4));
}

/**
 * A short's background sound shot by shot (runs of the same kind joined), and a soft swish where it jumps to a new
 * place, unless a sound of its own already lands on that cut.
 */
export function airTrack(def: ShortDef & { planned: ShortPlan }): { air: { at: number; kind: AirKind }[]; swishes: SoundCue[] } {
  const p = def.planned;
  const air: { at: number; kind: AirKind }[] = [];
  const swishes: SoundCue[] = [];
  let last: string | undefined;
  for (const sh of p.script.shots) {
    const set = sh.set ?? p.sets[0] ?? 'town';
    const kind = airOf(def, set);
    if (air[air.length - 1]?.kind !== kind) air.push({ at: sh.at, kind });
    if (last !== undefined && set !== last && sh.at > 0.5 && !p.sounds.some((s) => Math.abs(s.at - sh.at) < 0.3)) swishes.push({ at: Math.max(0, sh.at - 0.15), name: 'swish', vol: 0.3 });
    last = set;
  }
  return { air, swishes };
}

/** A short as a film, carrying what `npm run short` reads: its speakers, lines and plan. */
export type ShortFilm = FilmDef & { short: ShortDef & { planned: ShortPlan } };

export function isShort(f: FilmDef): f is ShortFilm {
  return !!(f as Partial<ShortFilm>).short;
}

/** Acts that glide or fly: no walk laid over them. */
const NO_STEPS = new Set(['sitChill', 'sitRaise', 'sitCough', 'sitPoint', 'pushup', 'flip', 'kneeSlide', 'stuck', 'cling', 'dive', 'faceplant', 'wallRun', 'tie', 'zoom', 'slide', 'tumble', 'hop', 'legsUp', 'spin', 'dunk', 'fall', 'sit', 'sitThink', 'sitTalk', 'slam', 'sitShock', 'scribble', 'sleepWrite', 'paperUp', 'sitStill', 'sitSweat', 'sitClap', 'sitNod', 'read', 'type', 'sitSix', 'sitLook', 'shrink', 'chute', 'ride', 'skate', 'hang', 'sitLaugh', 'gaming', 'lie', 'restless', 'rideUp']);
/** Seconds one act blends into the next. */
const BLEND = 0.2;

/** The people's acts, faces, hats and mouths at `t`, from the plan's tracks. */
/** How long a pause still counts as one stretch of talk, and how quickly a listener's head turns to it and back, s. */
const RUN_GAP = 0.7;
const TURN_IN = 0.25;
const TURN_OUT = 0.4;

/**
 * Who is talking at `t`, and how far into it (0 → 1, eased): each actor whose words run through `t`, a stretch of talk
 * being words less than `RUN_GAP` apart, held a moment after its last word.
 */
function talkersAt(plan: ShortPlan, t: number): { id: string; w: number }[] {
  const out: { id: string; w: number }[] = [];
  for (const [id, words] of Object.entries(plan.talk)) {
    let i = words.findIndex((w) => w.t > t) - 1;
    if (i === -2) i = words.length - 1;
    if (i < 0) continue;
    let a = i;
    while (a > 0 && words[a].t - words[a - 1].e < RUN_GAP) a--;
    let b = i;
    while (b + 1 < words.length && words[b + 1].t - words[b].e < RUN_GAP) b++;
    const start = words[a].t;
    const end = words[b].e;
    if (t > end + TURN_OUT) continue;
    const w = Math.min(1, (t - start) / TURN_IN, (end + TURN_OUT - t) / TURN_OUT);
    if (w > 0) out.push({ id, w: w * w * (3 - 2 * w) });
  }
  return out;
}

/**
 * How far a listener's head turns toward whoever is talking near them: up to 0.8 rad either way, none if the talker is
 * behind them or more than 6 m off. A person listens; they don't stare at the camera.
 */
function listenYaw(id: string, x: number, z: number, facing: number, talkers: { id: string; w: number }[], plan: ShortPlan, t: number): number {
  let best = 0;
  let near = Infinity;
  for (const k of talkers) {
    if (k.id === id) return 0;
    const d = plan.script.actors.find((a) => a.id === k.id);
    if (!d) continue;
    const q = placeAt(d.path, t);
    const dist = Math.hypot(q.x - x, q.z - z);
    if (dist > 6 || dist < 0.2 || dist >= near) continue;
    let diff = Math.atan2(q.x - x, q.z - z) - facing;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) > 2.2) continue;
    near = dist;
    best = Math.max(-0.8, Math.min(0.8, diff)) * k.w;
  }
  return best;
}

/** What each person holds (`Director.hold`), put in the hand the first time it is needed, shown while it is held. */
function animateHolds(plan: ShortPlan, t: number, prop: (id: string) => THREE.Object3D | null, made: Map<Hold, THREE.Object3D>, make: (name: string) => THREE.Object3D): void {
  for (const h of plan.holds ?? []) {
    const rig = prop(h.id)?.userData.rig as Rig | undefined;
    if (!rig) continue;
    let o = made.get(h);
    if (!o) {
      o = make(h.prop);
      o.position.set(h.at[0], HAND_Y + h.at[1], h.at[2]);
      o.rotation.set(h.rot[0], h.rot[1], h.rot[2]);
      o.scale.setScalar(h.scale);
      made.set(h, o);
    }
    // a seek back builds the people again: what they hold goes over to the new ones
    const arm = h.hand === 'L' ? rig.armL : rig.armR;
    if (o.parent !== arm) arm.add(o);
    o.visible = t >= h.from && t < h.until;
  }
}

/** Each mark's sprites, hung from its person's neck the first time they are seen. */
function animateMarks(plan: ShortPlan, t: number, prop: (id: string) => THREE.Object3D | null, made: Map<Mark, THREE.Group>): void {
  for (const m of plan.marks ?? []) {
    const rig = prop(m.id)?.userData.rig as Rig | undefined;
    if (!rig) continue;
    let g = made.get(m);
    if (!g) {
      g = makeMark(m);
      made.set(m, g);
    }
    const on = m.on === 'handR' ? rig.armR : m.on === 'handL' ? rig.armL : rig.neck;
    if (g.parent !== on) on.add(g);
    poseMark(g, m, t);
  }
}

function animatePeople(plan: ShortPlan, t: number, dt: number, prop: (id: string) => THREE.Object3D | null, last: Map<string, { x: number; z: number }>): void {
  const talkers = talkersAt(plan, t);
  for (const def of plan.script.actors) {
    const root = prop(def.id);
    const rig = root?.userData.rig as Rig | undefined;
    // a prop that turns as it moves (a loose ball)
    (root?.userData.spin as ((t: number) => void) | undefined)?.(t);
    if (!rig) continue;
    const p = placeAt(def.path, t);
    const prev = last.get(def.id) ?? p;
    const gone = Math.hypot(p.x - prev.x, p.z - prev.z);
    last.set(def.id, { x: p.x, z: p.z });
    // cut to a new place is not a stride: the frame after it would catch them mid-step
    const moved = dt > 0 && gone / dt < 14 ? gone : 0;
    const speed = dt > 0 ? moved / dt : 0;
    const scale = def.scale ?? 1;
    rig.phase += (moved / (1.3 * scale)) * Math.PI;
    const a = keySince(plan.acts[def.id], t);
    const act = a?.v ?? 'idle';
    let pose = actPose(act, a?.since ?? t, t);
    // no blend into an act that starts where they were cut to a new place: half of a seated pose on someone standing
    // on the playground puts their feet in the ground
    const cutIn = a ? def.path.some((k) => k.e === 'cut' && Math.abs(k.t - (t - a.since)) < 1e-4) : false;
    if (a?.prev && a.since < BLEND && !cutIn) {
      const k = a.since / BLEND;
      pose = blend(actPose(a.prev, a.prevSince, t), pose, k * k * (3 - 2 * k));
    }
    // listening: the head turned toward whoever is talking nearby
    const yaw = listenYaw(def.id, p.x, p.z, root!.rotation.y, talkers, plan, t);
    if (yaw) pose = { ...pose, head: [pose.head[0], pose.head[1] + yaw, pose.head[2]] };
    const walking = p.y > 0.03 || NO_STEPS.has(act) ? 0 : Math.min(1, speed / (1.4 * scale));
    rig.apply(walkOver(pose, rig.phase, walking, !ARMS_HELD.has(act)));
    rig.setBall(ballAt(act, a?.since ?? t), t);
    rig.setGear(act, t);
    rig.setBib(levelAt(plan.cues[`bib:${def.id}`], t, 0.28));
    // the mouth flaps through each word it says; a blink every few seconds
    const words = plan.talk[def.id];
    let open = false;
    if (words) {
      for (const w of words) {
        if (t >= w.t && t <= w.e + 0.02) {
          open = Math.floor((t - w.t) / 0.085) % 2 === 0;
          break;
        }
      }
    }
    const seed = def.id.length * 0.73 + def.id.charCodeAt(0) * 0.05;
    const blink = (t + seed) % 3.4 < 0.12;
    rig.setFace(keyAt(plan.faces[def.id], t, 'happy') as Face, open, blink);
    rig.setHat(keyAt(plan.hats[def.id], t, rig.look.hat) as HatKind);
  }
}

export function defineShort(s: ShortDef): ShortFilm {
  const planned = s.plan(s.voiced ?? {});
  return {
    id: s.id,
    title: s.title,
    aspect: '9:16',
    letterbox: false,
    // every actor is built from its look (`build().props`), so none is cast from the film's cast
    cast: {},
    script: planned.script,
    poster: s.poster,
    short: { ...s, planned },
    build(quality) {
      setSchool(s.school);
      const sets: Record<string, CutSet> = {};
      for (const name of planned.sets) {
        const make = s.sets?.[name] ?? SHORT_SETS[name];
        if (!make) throw new Error(`short ${s.id}: no set '${name}' (have ${[...Object.keys(SHORT_SETS), ...Object.keys(s.sets ?? {})].join(', ')})`);
        sets[name] = make(quality, planned);
      }
      // people by their look; `prop:<name>` a prop, the short's own first
      const props = Object.fromEntries(
        Object.entries(planned.looks).map(([actor, spec]) => {
          const look = spec.look;
          if (typeof look === 'string' && look.startsWith('prop:')) {
            const name = look.slice(5);
            return [actor, () => s.props?.[name]?.() ?? makeProp(name)];
          }
          return [actor, () => makeChar(look)];
        }),
      );
      const last = new Map<string, { x: number; z: number }>();
      const marks = new Map<Mark, THREE.Group>();
      const held = new Map<Hold, THREE.Object3D>();
      const make = (name: string) => s.props?.[name]?.() ?? makeProp(name);
      return {
        sets,
        props,
        score: null,
        animate: (t, dt, prop) => {
          animatePeople(planned, t, dt, prop, last);
          animateMarks(planned, t, prop, marks);
          animateHolds(planned, t, prop, held, make);
          s.animate?.(t, dt, prop, planned);
        },
        overlay: (ctx, w, h, t) => drawShort(planned, ctx, w, h, t),
      };
    },
  };
}
