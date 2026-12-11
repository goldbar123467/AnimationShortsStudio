/**
 * Tanek's clips: every move he makes, as keys on the
 * jointed rig (`src/game/anim/clip.ts`). Looks only: when a hit lands, how
 * far it reaches and what it deals are `mercs.csv`'s and `Merc`'s; a clip's
 * `hits` place its strike frames, where its effects land.
 *
 * Conventions (the rig's): he faces +z; `R` is the arm and leg on +x. A
 * shoulder's `x` below 0 raises the arm forward, its `z` raises it out to its
 * side (+ for R, − for L); an elbow bends below 0, a knee above 0; the hips'
 * `x` above 0 leans the body forward, their `y` turns it. Legs are placed by
 * where the feet go (`legs`, a two-bone solve), so feet stay on the ground in
 * any crouch or lunge. A spin or flip ends on a whole turn at its last key
 * (t = 1); the mixer's crossfade takes the nearest equal angle.
 *
 * The Cutscene Studio's pose editor copies keys out in
 * this file's format.
 */
import type { ClipDef, KeyPose } from '../anim/clip';
import type { Locomotion } from '../anim/mixer';

const TAU = Math.PI * 2;
/** The rig's leg: thigh and shin lengths, the hip joint's height above the hips' joint, and the ankle's height over the ground at rest. */
const THIGH = 0.44;
const SHIN = 0.41;
const HIP_Y = 0.96 - 0.07;
const ANKLE_Y = 0.09;

/**
 * Hip, knee and ankle angles that put a foot `z` tiles ahead of its hip (in
 * the hips' frame) and `lift` tiles off the ground, with the hips dropped by
 * `py` and leaning `lean`; the foot flat unless `toe` tips it.
 */
function leg(z: number, lift: number, py: number, lean: number, toe = 0): [number[], number[], number[]] {
  const dy = -(HIP_Y + py - ANKLE_Y - lift);
  let d = Math.hypot(z, dy);
  const max = THIGH + SHIN - 0.002;
  const k = d > max ? max / d : 1;
  d = Math.min(d, max);
  const fz = z * k;
  const fy = dy * k;
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN))));
  const toward = Math.atan2(fz, -fy);
  const off = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d))));
  // the thigh's forward angle in the world; the leg's frame leans with the hips
  const fwd = toward + off;
  const hip = -fwd - lean;
  const knee = bend;
  const ankle = -(lean + hip + knee) + toe;
  return [[hip], [knee], [ankle]];
}

/** Both legs: each foot's [ahead, lift, toe], the hips' drop and lean. Spread sets the hips' `z` (feet apart). */
function legs(py: number, lean: number, l: [number, number, number?], r: [number, number, number?], spread = 0): KeyPose {
  const [hl, kl, al] = leg(l[0], l[1], py, lean, l[2] ?? 0);
  const [hr, kr, ar] = leg(r[0], r[1], py, lean, r[2] ?? 0);
  return { py, hipL: [hl[0], 0, -spread], knL: kl, anL: al, hipR: [hr[0], 0, spread], knR: kr, anR: ar };
}

/** His guard: side-on, low, the right claws forward, the left high by the chin. */
const STANCE: KeyPose = {
  hips: [0.14, 0.38, 0],
  spine: [0.06],
  chest: [0.04, -0.3, 0],
  neck: [0],
  head: [-0.08, -0.06, 0],
  ...legs(-0.08, 0.14, [0.18, 0], [-0.34, 0, -0.25], 0.06),
  shR: [-1.05, 0.1, 0.32],
  elR: [-1.25],
  wrR: [0.25],
  clawR: [0.1],
  shL: [-0.7, -0.1, -0.38],
  elL: [-1.7],
  wrL: [0.3],
  clawL: [0],
  claws: 1,
  propS: 0,
  glow: 1,
};

/** Kneeling on the right knee, head bowed, the left forearm on the left knee, the right claws touching the snow. */
const KNEEL: KeyPose = {
  hips: [0.18, 0.2, 0],
  spine: [0.12],
  chest: [0.12, -0.1, 0],
  neck: [0.15],
  head: [0.42, 0, 0],
  py: -0.42,
  hipL: [-1.42, 0, -0.08],
  knL: [1.62],
  anL: [-0.38],
  hipR: [0.15, 0, 0.12],
  knR: [2.05],
  anR: [-0.9],
  shL: [-0.85, 0, 0.08],
  elL: [-0.75],
  wrL: [0.2],
  shR: [0.15, 0, 0.18],
  elR: [-0.25],
  wrR: [0.1],
  claws: 0.15,
  propS: 0,
  glow: 0.08,
};

/** Standing easy, weight on one leg, the claws in: how he talks. */
const EASY: KeyPose = {
  hips: [0.02, 0.1, 0.03],
  spine: [-0.02],
  chest: [-0.02, -0.08, -0.02],
  neck: [0],
  head: [0.02, 0.05, 0],
  ...legs(-0.02, 0.02, [0.08, 0], [-0.1, 0], 0.08),
  shR: [0.05, 0, 0.12],
  elR: [-0.25],
  wrR: [0],
  shL: [0.08, 0, -0.14],
  elL: [-0.35],
  wrL: [0],
  claws: 0.15,
  propS: 0,
  glow: 1,
};

// ---------------------------------------------------------------------------
// locomotion

const idle: ClipDef = {
  dur: 2.4,
  loop: true,
  keys: [
    { t: 0, p: STANCE },
    { t: 0.5, p: { ...STANCE, ...legs(-0.11, 0.16, [0.18, 0], [-0.34, 0, -0.25], 0.06), shR: [-1.0, 0.1, 0.34], clawR: [0.18], shL: [-0.74, -0.1, -0.36], head: [-0.04, -0.1, 0], chest: [0.06, -0.32, 0] } },
  ],
};

/** A prowl: the claws half in, arms loose. Left foot down at 0, right at 0.5. */
const walk: ClipDef = {
  dur: 1,
  loop: true,
  keys: [
    { t: 0, p: { hips: [0.06, 0.08, 0], chest: [0, -0.1, 0], head: [-0.04], ...legs(-0.04, 0.06, [0.36, 0], [-0.32, 0.02, -0.3]), shL: [0.32, 0, -0.12], elL: [-0.35], shR: [-0.34, 0, 0.12], elR: [-0.55], claws: 0.45 } },
    { t: 0.25, p: { hips: [0.06, 0, 0], chest: [0, 0, 0], ...legs(0.01, 0.06, [0.02, 0], [0.02, 0.14]), shL: [0, 0, -0.12], elL: [-0.4], shR: [0, 0, 0.12], elR: [-0.4], claws: 0.45 } },
    { t: 0.5, p: { hips: [0.06, -0.08, 0], chest: [0, 0.1, 0], head: [-0.04], ...legs(-0.04, 0.06, [-0.32, 0.02, -0.3], [0.36, 0]), shL: [-0.34, 0, -0.12], elL: [-0.55], shR: [0.32, 0, 0.12], elR: [-0.35], claws: 0.45 } },
    { t: 0.75, p: { hips: [0.06, 0, 0], chest: [0, 0, 0], ...legs(0.01, 0.06, [0.02, 0.14], [0.02, 0]), shL: [0, 0, -0.12], elL: [-0.4], shR: [0, 0, 0.12], elR: [-0.4], claws: 0.45 } },
  ],
};

/** A sprint low and forward, the arms swept back, the claws trailing; left foot down at 0. */
const RUN_LEAN = 0.5;
const runUp = (side: 'L' | 'R'): KeyPose => {
  const f = side === 'L';
  return {
    hips: [RUN_LEAN, f ? 0.12 : -0.12, 0],
    chest: [0.05, f ? -0.12 : 0.12, 0],
    head: [-0.5],
    ...legs(-0.13, RUN_LEAN, f ? [0.42, 0] : [-0.62, 0.3, -0.7], f ? [-0.62, 0.3, -0.7] : [0.42, 0]),
    shL: [1.05, 0, -0.3],
    elL: [-0.35],
    wrL: [0.5],
    shR: [1.05, 0, 0.3],
    elR: [-0.35],
    wrR: [0.5],
    claws: 0.8,
  };
};
const runAir = (side: 'L' | 'R'): KeyPose => {
  const f = side === 'L';
  return {
    hips: [RUN_LEAN, 0, 0],
    chest: [0.05, 0, 0],
    head: [-0.48],
    ...legs(0.03, RUN_LEAN, f ? [-0.18, 0.32, -0.5] : [0.36, 0.42], f ? [0.36, 0.42] : [-0.18, 0.32, -0.5]),
    shL: [1.15, 0, -0.26],
    elL: [-0.3],
    wrL: [0.55],
    shR: [1.15, 0, 0.26],
    elR: [-0.3],
    wrR: [0.55],
    claws: 0.8,
  };
};
const run: ClipDef = {
  dur: 1,
  loop: true,
  keys: [
    { t: 0, p: runUp('L') },
    { t: 0.25, p: runAir('R') },
    { t: 0.5, p: runUp('R') },
    { t: 0.75, p: runAir('L') },
  ],
};

export const TANEK_LOCO: Locomotion = { idle, walk, run, walkStride: 1.5, runStride: 3.6, walkAt: 2.2, runAt: 6 };

// ---------------------------------------------------------------------------
// the claw chain: a left rake, a right rake, a cross, a spinning uppercut

const c_slash1: ClipDef = {
  dur: 0.3,
  hits: [0.45],
  trail: [{ from: 0.2, to: 0.7, hand: 'L' }],
  fx: [{ t: 0.45, kind: 'slash', from: 'L', r: 2.1 }],
  keys: [
    { t: 0.22, e: 'out', p: { hips: [0.1, 0.62, 0], chest: [-0.05, -0.55, 0.06], head: [-0.05, -0.35, 0], ...legs(-0.1, 0.1, [0.22, 0], [-0.36, 0, -0.25], 0.06), shL: [-2.45, 0.2, -0.75], elL: [-0.75], wrL: [0.45], clawL: [0.2], shR: [-0.85, 0, 0.25], elR: [-1.7], claws: 1 } },
    { t: 0.45, e: 'in', p: { hips: [0.26, 0.05, 0], chest: [0.2, 0.38, -0.08], head: [-0.15, -0.2, 0], ...legs(-0.18, 0.26, [0.55, 0], [-0.4, 0, -0.35], 0.06), pz: 0.14, shL: [-1.15, 0.4, 0.42], elL: [-0.25], wrL: [-0.2], clawL: [0] } },
    { t: 0.72, e: 'out', p: { chest: [0.22, 0.62, -0.06], shL: [-0.45, 0.2, 0.72], elL: [-0.5], wrL: [-0.1] } },
  ],
};

const c_slash2: ClipDef = {
  dur: 0.3,
  hits: [0.45],
  trail: [{ from: 0.2, to: 0.7, hand: 'R' }],
  fx: [{ t: 0.45, kind: 'slash', from: 'R', r: 2.1 }],
  keys: [
    { t: 0.22, e: 'out', p: { hips: [0.1, 0.1, 0], chest: [-0.05, 0.6, -0.06], head: [-0.05, 0.25, 0], ...legs(-0.1, 0.1, [0.2, 0], [-0.3, 0, -0.25], 0.06), shR: [-2.5, -0.2, 0.75], elR: [-0.75], wrR: [0.45], clawR: [-0.2], shL: [-0.85, 0, -0.25], elL: [-1.7], claws: 1 } },
    { t: 0.45, e: 'in', p: { hips: [0.26, -0.3, 0], chest: [0.2, -0.45, 0.08], head: [-0.15, 0.2, 0], ...legs(-0.18, 0.26, [-0.38, 0, -0.35], [0.55, 0], 0.06), pz: 0.14, shR: [-1.15, -0.4, -0.42], elR: [-0.25], wrR: [-0.2], clawR: [0] } },
    { t: 0.72, e: 'out', p: { chest: [0.22, -0.65, 0.06], shR: [-0.45, -0.2, -0.72], elR: [-0.5], wrR: [-0.1] } },
  ],
};

const c_slash3: ClipDef = {
  dur: 0.34,
  hits: [0.5],
  trail: [{ from: 0.3, to: 0.72, hand: 'both' }],
  fx: [{ t: 0.5, kind: 'cross', from: 'both', r: 2.3 }],
  keys: [
    { t: 0.28, e: 'out', p: { hips: [-0.08, 0, 0], chest: [-0.2, 0, 0], head: [-0.25, 0, 0], ...legs(-0.04, -0.08, [0.16, 0], [-0.24, 0], 0.1), shL: [-2.7, 0, 0.55], elL: [-0.85], wrL: [0.3], shR: [-2.7, 0, -0.55], elR: [-0.85], wrR: [0.3], claws: 1 } },
    { t: 0.5, e: 'in', p: { hips: [0.32, 0, 0], chest: [0.32, 0, 0], head: [-0.25, 0, 0], ...legs(-0.3, 0.32, [0.5, 0], [-0.45, 0, -0.3], 0.12), pz: 0.2, shL: [-1.0, 0, -0.95], elL: [-0.15], wrL: [-0.2], shR: [-1.0, 0, 0.95], elR: [-0.15], wrR: [-0.2] } },
    { t: 0.75, e: 'out', p: { shL: [-0.55, 0, -1.15], elL: [-0.25], shR: [-0.55, 0, 1.15], elR: [-0.25], chest: [0.3, 0, 0] } },
  ],
};

/** The finisher: down, then up through one whole turn with the right claws rising, a ring where he lands. */
const c_slash4: ClipDef = {
  dur: 0.46,
  hits: [0.55],
  trail: [{ from: 0.3, to: 0.85, hand: 'both' }],
  fx: [{ t: 0.55, kind: 'ring', from: 'body', r: 2.4 }],
  keys: [
    { t: 0.2, e: 'out', p: { hips: [0.35, 0.7, 0], chest: [0.15, 0.3, 0], head: [-0.4, -0.3, 0], ...legs(-0.36, 0.35, [0.34, 0], [-0.36, 0, -0.4], 0.12), shR: [0.65, 0, 0.45], elR: [-0.5], wrR: [0.3], shL: [-0.9, 0, -0.6], elL: [-1.2], claws: 1 } },
    { t: 0.55, e: 'linear', p: { hips: [0.0, 0.7 - TAU * 0.55, 0], chest: [-0.1, 0, 0], head: [-0.2, 0, 0], py: 0.42, hipL: [-0.9], knL: [1.5], anL: [-0.4], hipR: [-0.3], knR: [1.1], anR: [-0.6], shR: [-2.9, 0, 0.35], elR: [-0.15], wrR: [-0.3], shL: [-0.6, 0, -1.3], elL: [-0.3] } },
    { t: 0.8, e: 'out', p: { hips: [0.1, 0.7 - TAU * 0.92, 0], py: 0.08, ...legs(0.05, 0.1, [0.2, 0.05], [-0.3, 0.08]), shR: [-1.6, 0, 0.6], elR: [-0.4] } },
    { t: 1, p: { ...STANCE, hips: [0.14, 0.38 - TAU, 0] } },
  ],
};

// ---------------------------------------------------------------------------
// movement: the blink dash and the backflip

const c_dash: ClipDef = {
  dur: 0.24,
  fx: [{ t: 0.12, kind: 'blink', from: 'body', r: 1 }],
  keys: [
    { t: 0.12, e: 'out', p: { hips: [0.55, 0, 0], chest: [0.1, 0, 0], head: [-0.6], ...legs(-0.34, 0.55, [0.25, 0], [-0.4, 0, -0.5]), shL: [0.95, 0, -0.35], elL: [-0.3], shR: [0.95, 0, 0.35], elR: [-0.3], claws: 1, glow: 1 } },
    { t: 0.45, e: 'linear', p: { hips: [1.15, 0, 0], chest: [0.15, 0, 0], head: [-0.95], py: -0.18, hipL: [-0.95], knL: [0.25], anL: [0.4], hipR: [-0.55], knR: [0.35], anR: [0.5], shL: [0.25, 0, -0.22], elL: [-0.1], wrL: [0.4], shR: [0.25, 0, 0.22], elR: [-0.1], wrR: [0.4] } },
    { t: 0.8, e: 'out', p: { hips: [0.32, 0.45, 0.06], chest: [0.1, -0.3, 0], head: [-0.3, -0.1, 0], ...legs(-0.4, 0.32, [0.45, 0], [-0.55, 0, -0.3], 0.14), shR: [-1.25, 0, 0.45], elR: [-0.9], shL: [0.4, 0, -0.8], elL: [-0.4] } },
  ],
};

const c_flip: ClipDef = {
  dur: 0.52,
  keys: [
    { t: 0.15, e: 'out', p: { hips: [0.32, 0, 0], head: [-0.2], ...legs(-0.32, 0.32, [0.08, 0], [-0.08, 0], 0.1), shL: [0.9, 0, -0.4], shR: [0.9, 0, 0.4], elL: [-0.3], elR: [-0.3], claws: 1 } },
    { t: 0.32, e: 'linear', p: { hips: [-1.35, 0, 0], head: [-0.4], py: 0.55, hipL: [-0.25], knL: [0.25], anL: [0.35], hipR: [-0.25], knR: [0.25], anR: [0.35], shL: [-2.9, 0, -0.35], shR: [-2.9, 0, 0.35], elL: [-0.2], elR: [-0.2] } },
    { t: 0.55, e: 'linear', p: { hips: [-3.5, 0, 0], head: [-0.2], py: 1.0, hipL: [-1.6], knL: [2.2], anL: [0], hipR: [-1.6], knR: [2.2], anR: [0], shL: [-1.4, 0, -0.5], shR: [-1.4, 0, 0.5], elL: [-1.2], elR: [-1.2] } },
    { t: 0.78, e: 'linear', p: { hips: [-5.5, 0, 0], py: 0.45, hipL: [-1.0], knL: [1.2], hipR: [-1.0], knR: [1.2], shL: [-0.6, 0, -1.1], shR: [-0.6, 0, 1.1], elL: [-0.3], elR: [-0.3] } },
    { t: 1, e: 'out', p: { hips: [0.3 - TAU, 0, 0], head: [-0.3], ...legs(-0.32, 0.3, [0.25, 0], [-0.3, 0], 0.12), shL: [-0.5, 0, -0.9], shR: [-0.9, 0, 0.7], elL: [-0.6], elR: [-1.1] } },
  ],
};

// ---------------------------------------------------------------------------
// Frostquake: draw, whirls, leap, slam, stow

/** The hammer held out to the right, its head forward of the hand, for the whirls. */
const HAMMER_OUT: KeyPose = { shR: [0.15, -0.35, 1.45], elR: [-0.1], wrR: [0], prop: [0.2, 0, 0], shL: [0, 0, -1.25], elL: [-0.2], claws: 0.15, propS: 1, glow: 1 };

const q_draw: ClipDef = {
  dur: 0.6,
  hold: true,
  fx: [{ t: 0.5, kind: 'frost', from: 'R', r: 1.2 }],
  keys: [
    { t: 0, p: { claws: 1, propS: 0 } },
    { t: 0.4, e: 'out', p: { hips: [0.05, 0.25, 0], chest: [-0.18, 0.4, 0], head: [-0.15, -0.3, 0], ...legs(-0.1, 0.05, [0.22, 0], [-0.3, 0], 0.1), shR: [-2.95, 0, 0.15], elR: [-1.75], wrR: [0.3], prop: [0.6, 0, 0], shL: [-1.1, 0, -0.5], elL: [-1.2], claws: 0.15, propS: 0 } },
    { t: 0.5, e: 'step', p: { propS: 0.05 } },
    { t: 0.85, e: 'out', p: { propS: 1, shR: [-1.6, 0, 0.55], elR: [-0.4], wrR: [0], prop: [-0.6, 0, 0], chest: [0.05, -0.2, 0], hips: [0.12, 0.3, 0], head: [-0.1, -0.15, 0] } },
    { t: 1, p: { ...STANCE, shR: [-1.3, 0, 0.5], elR: [-0.35], wrR: [0], prop: [-0.9, 0, 0], shL: [-0.6, 0, -0.4], elL: [-1.0], claws: 0.15, propS: 1 } },
  ],
};

const q_whirl: ClipDef = {
  dur: 0.46,
  hits: [0.5],
  trail: [{ from: 0.08, to: 0.92, hand: 'R' }],
  fx: [{ t: 0.5, kind: 'frost', from: 'body', r: 3.4 }],
  keys: [
    { t: 0, e: 'out', p: { ...HAMMER_OUT, hips: [0.05, 0, -0.12], chest: [0, 0, 0.12], head: [-0.1], ...legs(-0.12, 0.05, [0.2, 0], [-0.2, 0], 0.16) } },
    { t: 0.25, e: 'linear', p: { hips: [0.05, -TAU * 0.25, -0.12], ...legs(-0.04, 0.05, [0.1, 0.12], [-0.12, 0], 0.16) } },
    { t: 0.5, e: 'linear', p: { hips: [0.05, -TAU * 0.5, -0.14], ...legs(-0.14, 0.05, [0.2, 0], [-0.2, 0], 0.16) } },
    { t: 0.75, e: 'linear', p: { hips: [0.05, -TAU * 0.75, -0.12], ...legs(-0.04, 0.05, [-0.12, 0], [0.1, 0.12], 0.16) } },
    { t: 1, e: 'linear', p: { ...HAMMER_OUT, hips: [0.05, -TAU, -0.12], chest: [0, 0, 0.12], ...legs(-0.12, 0.05, [0.2, 0], [-0.2, 0], 0.16) } },
  ],
};

const q_slam: ClipDef = {
  dur: 0.95,
  hold: true,
  hits: [0.68],
  trail: [{ from: 0.5, to: 0.7, hand: 'R' }],
  fx: [{ t: 0.68, kind: 'shatter', from: 'body', r: 4 }],
  keys: [
    { t: 0.22, e: 'out', p: { hips: [0.35, 0, 0], chest: [-0.25, 0, 0], head: [-0.4], ...legs(-0.36, 0.35, [0.2, 0], [-0.3, 0], 0.14), shR: [-3.05, 0, 0.2], elR: [-1.5], wrR: [0.2], prop: [0.4, 0, 0], shL: [-2.9, 0, -0.2], elL: [-1.6], claws: 0.15, propS: 1 } },
    { t: 0.5, e: 'out', p: { hips: [-0.25, 0, 0], chest: [-0.35, 0, 0], head: [-0.5], py: 1.25, hipL: [-1.3], knL: [1.9], anL: [-0.2], hipR: [-0.6], knR: [1.7], anR: [-0.3], shR: [-3.2, 0, 0.15], elR: [-1.2], shL: [-3.1, 0, -0.15], elL: [-1.3] } },
    { t: 0.68, e: 'in', p: { hips: [0.75, 0, 0], chest: [0.35, 0, 0], head: [-0.6], ...legs(-0.42, 0.75, [0.4, 0], [-0.4, 0, -0.4], 0.16), shR: [-1.05, 0, 0.1], elR: [-0.05], wrR: [-0.3], prop: [-0.4, 0, 0], shL: [-1.05, 0, -0.1], elL: [-0.15] } },
    { t: 1, e: 'out', p: { hips: [0.7, 0, 0], chest: [0.3, 0, 0], head: [-0.5], ...legs(-0.44, 0.7, [0.42, 0], [-0.42, 0, -0.4], 0.16), shR: [-1.0, 0, 0.12], elR: [-0.05], wrR: [-0.3], prop: [-0.4, 0, 0], shL: [-1.0, 0, -0.12], elL: [-0.2] } },
  ],
};

const q_stow: ClipDef = {
  dur: 0.55,
  fx: [{ t: 0.3, kind: 'shatter', from: 'R', r: 1.5 }],
  keys: [
    { t: 0, p: { propS: 1, claws: 0.15 } },
    { t: 0.28, e: 'in', p: { ...STANCE, shR: [-1.4, 0, 0.6], elR: [-0.3], prop: [-0.3, 0, 0], propS: 1, claws: 0.15 } },
    { t: 0.42, e: 'out', p: { propS: 0, claws: 0.15 } },
    { t: 0.62, e: 'back', p: { claws: 1 } },
  ],
};

// ---------------------------------------------------------------------------
// down, up, a win

const DOWN: KeyPose = { ...KNEEL, head: [0.6, 0, 0], chest: [0.3, 0, 0], shL: [0.2, 0, -0.15], elL: [-0.2], shR: [0.25, 0, 0.15], elR: [-0.2], claws: 0.3, glow: 0.2 };

const down: ClipDef = {
  dur: 0.5,
  hold: true,
  keys: [
    { t: 0.3, e: 'out', p: { hips: [-0.3, 0, 0.1], chest: [-0.3, 0, 0], head: [-0.4], py: 0.05, pz: -0.3, shL: [-1.2, 0, -0.9], shR: [-1.2, 0, 0.9] } },
    { t: 1, e: 'out', p: { ...DOWN, pz: -0.4 } },
  ],
};

const rise: ClipDef = {
  dur: 0.7,
  fx: [{ t: 0.75, kind: 'burst', from: 'both', r: 1 }],
  keys: [
    { t: 0, p: { ...DOWN, pz: -0.4 } },
    { t: 0.45, e: 'out', p: { ...KNEEL, head: [0.0, 0, 0], shR: [-0.4, 0, 0.3], elR: [-0.8], glow: 0.6, pz: -0.2 } },
    { t: 0.75, e: 'back', p: { ...STANCE, claws: 1, glow: 1, pz: 0 } },
  ],
};

const win: ClipDef = {
  dur: 1.3,
  fx: [{ t: 0.3, kind: 'burst', from: 'both', r: 0.8 }],
  keys: [
    { t: 0.25, e: 'out', p: { hips: [0, 0.1, 0], chest: [-0.05, 0, 0], head: [-0.05, 0, 0], ...legs(-0.03, 0, [0.06, 0], [-0.1, 0], 0.12), shL: [-1.35, 0.3, 0.62], elL: [-1.55], wrL: [0.2], shR: [-1.35, -0.3, -0.62], elR: [-1.55], wrR: [0.2], claws: 1 } },
    { t: 0.55, p: { head: [0.32, 0, 0] } },
    { t: 0.75, p: { head: [-0.05, 0, 0] } },
    { t: 0.85, p: { shL: [-1.35, 0.3, 0.62], shR: [-1.35, -0.3, -0.62] } },
  ],
};

// ---------------------------------------------------------------------------
// the cutscene's

const kneel: ClipDef = { dur: 3, loop: true, keys: [{ t: 0, p: KNEEL }, { t: 0.5, p: { ...KNEEL, chest: [0.15, -0.1, 0], py: -0.43 } }] };

const look_up: ClipDef = {
  dur: 1.2,
  hold: true,
  keys: [
    { t: 0, p: KNEEL },
    { t: 0.45, e: 'inOut', p: { ...KNEEL, neck: [0], head: [-0.12, 0, 0], chest: [0.05, -0.1, 0], glow: 0.08 } },
    { t: 0.55, e: 'step', p: { glow: 1 } },
    { t: 1, p: { ...KNEEL, neck: [0], head: [-0.15, 0, 0], chest: [0.02, -0.1, 0], glow: 1 } },
  ],
};

const extend: ClipDef = {
  dur: 1.0,
  hold: true,
  fx: [{ t: 0.55, kind: 'burst', from: 'both', r: 0.9 }],
  keys: [
    { t: 0, p: { ...KNEEL, neck: [0], head: [-0.15, 0, 0], glow: 1 } },
    { t: 0.45, e: 'out', p: { ...KNEEL, neck: [0], head: [-0.15, 0, 0], py: -0.3, shL: [-0.9, 0, -0.5], elL: [-1.2], shR: [-0.9, 0, 0.5], elR: [-1.2], wrL: [0.4], wrR: [0.4], claws: 0.15, glow: 1 } },
    { t: 0.55, e: 'back', p: { claws: 1, shL: [-0.7, 0, -0.75], shR: [-0.7, 0, 0.75] } },
    { t: 1, e: 'inOut', p: STANCE },
  ],
};

const deflect: ClipDef = {
  dur: 0.32,
  trail: [{ from: 0.15, to: 0.6, hand: 'R' }],
  fx: [{ t: 0.42, kind: 'burst', from: 'R', r: 0.6 }],
  keys: [
    { t: 0.2, e: 'out', p: { chest: [0, 0.4, 0], shR: [-0.6, 0, 0.9], elR: [-1.4] } },
    { t: 0.42, e: 'in', p: { chest: [0.05, -0.45, 0], shR: [-2.0, 0.3, -0.5], elR: [-0.6], wrR: [-0.3] } },
    { t: 0.75, e: 'out', p: { chest: [0.05, -0.6, 0], shR: [-1.5, 0, -0.6], elR: [-0.9] } },
  ],
};

const arms_cross: ClipDef = {
  dur: 2.4,
  loop: true,
  keys: [
    { t: 0, p: { ...EASY, shL: [-0.5, 1.15, 0.12], elL: [-1.7], wrL: [0.1], shR: [-0.36, -1.15, -0.12], elR: [-1.75], wrR: [0.1] } },
    { t: 0.5, p: { ...EASY, chest: [0.0, -0.08, -0.02], shL: [-0.48, 1.15, 0.12], elL: [-1.7], shR: [-0.34, -1.15, -0.12], elR: [-1.75], head: [0.06, 0.05, 0] } },
  ],
};

const point: ClipDef = {
  dur: 1.2,
  keys: [
    { t: 0, p: EASY },
    { t: 0.3, e: 'out', p: { ...EASY, chest: [0, 0.15, 0], shR: [-1.5, -0.1, 0.05], elR: [-0.1], wrR: [0], claws: 1 } },
    { t: 0.75, p: { ...EASY, chest: [0, 0.15, 0], shR: [-1.45, -0.1, 0.05], elR: [-0.15], claws: 1 } },
    { t: 1, p: EASY },
  ],
};

const talk_a: ClipDef = {
  dur: 1.8,
  keys: [
    { t: 0, p: EASY },
    { t: 0.25, e: 'out', p: { ...EASY, shR: [-0.7, 0, 0.35], elR: [-1.25], wrR: [-0.3], head: [0.1, 0.08, 0], chest: [0.02, 0.06, 0] } },
    { t: 0.55, p: { ...EASY, shR: [-0.85, 0, 0.6], elR: [-0.95], wrR: [-0.5], head: [-0.04, 0.1, 0.04], chest: [0.02, 0.1, 0] } },
    { t: 0.8, p: { ...EASY, shR: [-0.6, 0, 0.3], elR: [-1.2], head: [0.08, 0.05, 0] } },
    { t: 1, p: EASY },
  ],
};

const talk_b: ClipDef = {
  dur: 1.8,
  keys: [
    { t: 0, p: EASY },
    { t: 0.3, e: 'out', p: { ...EASY, shL: [-0.9, 0.2, 0.25], elL: [-1.7], wrL: [0.1], head: [0.12, -0.08, 0], chest: [0.04, -0.08, 0] } },
    { t: 0.65, p: { ...EASY, shL: [-0.75, 0.2, -0.3], elL: [-1.2], wrL: [0.2], head: [-0.06, -0.1, -0.06] } },
    { t: 1, p: EASY },
  ],
};

const turn_away: ClipDef = {
  dur: 0.9,
  hold: true,
  keys: [
    { t: 0, p: EASY },
    { t: 0.5, e: 'inOut', p: { ...EASY, hips: [0.02, 1.6, 0], chest: [0, 0.2, 0], head: [0, -0.3, 0], ...legs(-0.04, 0.02, [0.2, 0.06], [-0.12, 0], 0.08) } },
    { t: 1, e: 'out', p: { ...EASY, hips: [0.02, 2.8, 0], chest: [0, -0.4, 0], head: [0, -0.9, 0] } },
  ],
};

const blink_out: ClipDef = {
  dur: 0.6,
  hold: true,
  fx: [{ t: 0.62, kind: 'blink', from: 'body', r: 1.4 }],
  keys: [
    { t: 0.45, e: 'out', p: { ...STANCE, hips: [0.55, 0, 0], chest: [0.04, 0, 0], head: [-0.6], ...legs(-0.38, 0.55, [0.25, 0], [-0.4, 0, -0.5], 0.1), shL: [0.95, 0, -0.35], shR: [0.95, 0, 0.35], elL: [-0.3], elR: [-0.3] } },
    { t: 0.65, e: 'linear', p: { hips: [1.1, 0, 0], py: 0.1, pz: 0.6, glow: 1, shL: [0.25, 0, -0.22], shR: [0.25, 0, 0.22], elL: [-0.1], elR: [-0.1] } },
    { t: 1, p: { hips: [1.15, 0, 0], py: 0.15, pz: 1.2 } },
  ],
};

export const TANEK_CLIPS: Readonly<Record<string, ClipDef>> = {
  idle,
  walk,
  run,
  c_slash1,
  c_slash2,
  c_slash3,
  c_slash4,
  c_dash,
  c_flip,
  q_draw,
  q_whirl,
  q_slam,
  q_stow,
  down,
  rise,
  win,
  kneel,
  look_up,
  extend,
  deflect,
  arms_cross,
  point,
  talk_a,
  talk_b,
  turn_away,
  blink_out,
};

/** The chain in order. */
export const CHAIN = ['c_slash1', 'c_slash2', 'c_slash3', 'c_slash4'] as const;

/** The poses the Studio offers as starting points. */
export const TANEK_POSES: Readonly<Record<string, KeyPose>> = { STANCE, KNEEL, EASY };
