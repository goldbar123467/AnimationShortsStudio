/**
 * Frost Duel: Tanek, the jointed rig, against three skeletons in Rimeheart Pass, in the 2.39:1 cinema shape. Shows
 * the rig's clips and their own effects (slashes, the frost of the hammer, the shatter), a dash with afterimages,
 * slow motion, falls, a camera orbit and a crane, and the music's intensity rising through the fight.
 */
import { defineFilm } from '../src/engine/define';
import { cam, crane, framing, orbit, shotOn, walk, type XZ } from '../src/engine/frame';
import type { PathKey } from '../src/engine/script';
import { passSet } from '../src/sets/pass';

const F = framing('2.39:1');
const shot = shotOn('pass');

const START: XZ = { x: 0, z: 4 };
const A: XZ = { x: -1.6, z: -1.6 };
const B: XZ = { x: 1.5, z: -2.6 };
const C: XZ = { x: 0.3, z: -4.4 };
const T = { draw: 7.4, dash: 9.0, s1: 9.28, s2: 9.6, step: 10.3, s3: 10.55, flip: 11.5, whirl: 12.3, slam: 12.85, stow: 15.6, line: 16.6, away: 18.6, end: 24 };
// the slam lands at 0.68 of its 0.95 s: C falls on it
const SLAM_HIT = T.slam + 0.95 * 0.68;

const tanekPath: PathKey[] = [
  { t: 0, x: START.x, z: START.z, face: Math.PI },
  { t: T.dash, x: START.x, z: START.z },
  // the dash: fast enough that he turns at once
  { t: T.dash + 0.24, x: A.x + 0.5, z: A.z + 1.1, e: 'linear', face: 'a' },
  { t: T.step, x: A.x + 0.5, z: A.z + 1.1 },
  { t: T.step + 0.2, x: B.x - 0.6, z: B.z + 0.9, e: 'linear', face: 'b' },
  { t: T.flip, x: B.x - 0.6, z: B.z + 0.9, face: 'c' },
  { t: T.flip + 0.5, x: 0.2, z: -0.6 },
  { t: T.away, x: 0.2, z: -0.6 },
  { t: T.away + 0.9, x: 0.2, z: -0.6, face: 0 },
  { t: T.end, x: 0.2, z: 3.4 },
];

/** A skeleton walking out of the snow to its mark, then waiting. */
const skeleton = (id: string, mark: XZ, from: XZ, fallAt: number) => ({
  id,
  cast: 'skeleton',
  path: [...walk(3.2, 8.4, from, mark), { t: 8.6, x: mark.x, z: mark.z, face: 'tanek' }],
  clips: id === 'c' ? [{ t: T.flip - 0.15, clip: 'swing' }] : [{ t: 8.9, clip: 'swing' }],
  fall: { t: fallAt, from: 'tanek' },
});

export default defineFilm({
  id: 'frost-duel',
  title: 'Frost Duel',
  aspect: '2.39:1',
  look: { grade: { lift: [0, 0.01, 0.05], gain: [0.96, 0.98, 1.04], warmth: -0.3, saturation: 1.05, contrast: 1.12, vignette: 0.4 }, grain: 0.3 },
  poster: 9.5,
  cast: {
    tanek: { rig: 'tanek', name: 'Tanek', voice: 110 },
    skeleton: { creature: 'skeleton_legionnaire', court: 'mire' },
  },
  lines: { down: { by: 'tanek', text: 'Stay down.' } },
  script: {
    id: 'frost-duel',
    dur: T.end,
    title: { at: 0.8, dur: 3.2, text: 'Rimeheart Pass' },
    shots: [
      shot(0, 'D1 behind him, down the pass', [cam(0, [2.2, 1.0, 11], [0, 2.4, -10], 34), cam(4, [1.6, 1.1, 9], [0, 2.2, -10], 32)]),
      shot(4, 'D2 they come out of the snow', [cam(4, [0.6, 1.1, -8.5], [0, 1.3, -20], 34), cam(T.draw, [0.7, 1.2, -6.2], [0, 1.3, -12], 36)]),
      shot(T.draw, 'D3 he draws', [F.onFace(T.draw, START, 1.85, C, 3.6, 36, 0.45, 0.1, 1.1), F.onFace(T.dash, START, 1.85, C, 3.0, 34, 0.4, 0.1, 1.2)]),
      shot(T.dash, 'D4 the dash and the chain', [cam(T.dash, [3.4, 1.4, 1.6], [-0.9, 1.2, -0.8], 42)]),
      shot(T.step, 'D5 the cross', [cam(T.step, [-3.6, 1.4, -4.4], [0.9, 1.3, -1.7], 38)]),
      shot(T.flip, 'D6 the flip and the slam, slowed', orbit(T.flip, T.stow, { x: 0.2, y: 1.1, z: -2.0 }, 4.6, 1.4, -1.9, -0.9, 46, 6)),
      shot(T.stow, 'D7 he stows it', [F.onFace(T.stow, { x: 0.2, z: -0.6 }, 1.85, C, 3.6, 34, -0.5, -0.1, 1.5)]),
      shot(T.away, 'D8 up and away', crane(T.away, T.end, { x: 1.5, z: 6 }, { x: 2.5, z: 10 }, 1.4, 6.5, [0, 1.2, -1.5], 40, 46)),
    ],
    actors: [
      {
        id: 'tanek',
        path: tanekPath,
        clips: [
          { t: T.draw, clip: 'q_draw' },
          { t: T.dash, clip: 'c_dash' },
          { t: T.s1, clip: 'c_slash1' },
          { t: T.s2, clip: 'c_slash2' },
          { t: T.s3, clip: 'c_slash3' },
          { t: T.flip, clip: 'c_flip' },
          { t: T.whirl, clip: 'q_whirl' },
          { t: T.slam, clip: 'q_slam' },
          { t: T.stow, clip: 'q_stow' },
          { t: T.away, clip: 'turn_away' },
        ],
        ghosts: [T.dash + 0.04, T.dash + 0.1, T.dash + 0.16],
      },
      skeleton('a', A, { x: -2.5, z: -20 }, T.s2 + 0.15),
      skeleton('b', B, { x: 2.8, z: -22 }, T.s3 + 0.2),
      skeleton('c', C, { x: 0.4, z: -26 }, SLAM_HIT),
    ],
    lines: [{ at: T.line, id: 'down' }],
    fx: [{ at: SLAM_HIT + 0.05, kind: 'snowblast', x: C.x, z: C.z }],
    sfx: [
      { at: SLAM_HIT, name: 'boom', vol: 0.8 },
      { at: SLAM_HIT + 0.02, name: 'break', vol: 0.7 },
    ],
    warps: [{ from: T.whirl - 0.1, to: SLAM_HIT + 0.5, speed: 0.3 }],
    fades: [{ at: 0, dur: 1.5, to: 0 }, { at: T.end - 1.6, dur: 1.6, to: 1 }],
    music: [
      { at: 0, v: 0 },
      { at: T.draw, v: 0.5 },
      { at: T.dash, v: 1 },
      { at: T.stow, v: 0.2 },
    ],
    score: [{ at: T.draw - 0.2, sting: 'dark' }],
    air: [{ at: 0, vol: 1 }],
  },
  build(quality) {
    return {
      sets: { pass: passSet(quality) },
      score: { root: 43, scale: [0, 2, 3, 5, 7, 8, 10], tempo: 96 },
    };
  },
});
