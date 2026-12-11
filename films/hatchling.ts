/**
 * Hatchling: a vertical Short (9:16) on the sky islands. A dragon hatches in front of Isla and flies a circle round
 * her before it lands. Shows the tall frame (lenses widened with `lens`, faces held near the middle), bold captions,
 * a prop with its own motion (the egg's lid), a flying actor's height along its path, an orbit and two cranes.
 */
import { defineFilm } from '../src/engine/define';
import { cam, crane, framing, orbit, shotOn, walk, type XZ } from '../src/engine/frame';
import type { PathKey } from '../src/engine/script';
import { islandsSet } from '../src/sets/islands';
import { eggs } from '../src/props/mission';

const F = framing('9:16');
const shot = shotOn('isles');

/** Isla's mark, facing the clutch; the clutch's front egg is 1.5 m in front of her. */
const ISLA: XZ = { x: 0.8, z: 0.6 };
const CLUTCH: XZ = { x: 0.8, z: 3.0 };
const EGG: XZ = { x: 0.8, z: 2.1 };
/** Where the hatchling lands: beside the clutch, in front of her. */
const LAND: XZ = { x: 2.0, z: 1.5 };
const T = { kneel: 3.0, l1: 4.0, open: 5.6, out: 6.6, rise: 7.6, circle: 8.8, land: 12.4, l2: 13.4, wide: 16, end: 20 };

/** The hatchling: small (its hover height scales with it), out of the egg, a circle round her, down in front of her. */
const S = 0.5;
const flight: PathKey[] = [
  { t: T.out, x: EGG.x, z: EGG.z, y: -1.0, face: 'isla' },
  { t: T.rise, x: EGG.x, z: EGG.z, y: 0.2 },
  ...Array.from({ length: 9 }, (_, i): PathKey => {
    const a = Math.PI + (i / 8) * Math.PI * 2;
    return { t: T.circle + ((T.land - T.circle) * i) / 8, x: ISLA.x + Math.sin(a) * 1.9, z: ISLA.z + Math.cos(a) * 1.9, y: 0.5, e: i === 0 ? 'ease' : 'linear', ...(i === 0 ? { face: 'walk' } : {}) };
  }),
  { t: T.land + 0.9, x: LAND.x, z: LAND.z, y: -0.55, face: 'isla' },
];

export default defineFilm({
  id: 'hatchling',
  title: 'Hatchling',
  aspect: '9:16',
  look: { grade: 'warm', captions: 'bold' },
  poster: 10.5,
  cast: {
    isla: { person: { preset: 'mage_trainer', weapon: 'none' }, name: 'Isla', voice: 250, gold: true },
    drake: { dragon: 'frost_drake' },
  },
  lines: {
    easy: { by: 'isla', text: 'Easy.| Easy now.' },
    there: { by: 'isla', text: 'There you are.' },
  },
  script: {
    id: 'hatchling',
    dur: T.end,
    title: { at: 0.6, dur: 2.6, text: 'Hatchling' },
    shots: [
      shot(0, 'H1 down onto the island', crane(0, T.kneel, { x: 7, z: 13 }, { x: 3.4, z: 6.6 }, 9, 2.4, [0.8, 0.8, 1.8], F.lens(40), F.lens(36))),
      shot(T.kneel, 'H2 she kneels by the eggs', [F.onFace(T.kneel, ISLA, 1.05, CLUTCH, 3.8, F.lens(36), 0.9, 0, 1.0), F.onFace(T.open, ISLA, 1.05, CLUTCH, 3.3, F.lens(34), 0.8, 0, 1.0)]),
      shot(T.open, 'H3 it opens', [cam(T.open, [3.0, 0.7, 1.3], [0.8, 0.45, 2.1], F.lens(30)), cam(T.rise + 0.5, [3.2, 0.8, 1.1], [0.8, 1.2, 2.0], F.lens(36))]),
      shot(T.rise + 0.5, 'H4 round her', orbit(T.rise + 0.5, T.land, { x: ISLA.x, y: 1.3, z: ISLA.z }, 4.4, 1.5, 0.5, 2.1, F.lens(42), 6)),
      shot(T.land, 'H5 it lands', [cam(T.land, [2.8, 1.15, 4.8], [1.3, 0.95, 1.0], F.lens(36)), cam(T.wide, [2.6, 1.1, 4.3], [1.3, 0.95, 1.0], F.lens(34))]),
      shot(T.wide, 'H6 the two of them, the sky', crane(T.wide, T.end, { x: 3.4, z: 4 }, { x: 9, z: 13 }, 1.4, 6.5, [0.8, 1.2, 1.2], F.lens(40), F.lens(46))),
    ],
    actors: [
      { id: 'clutch', prop: 'clutch', path: [{ t: 0, x: CLUTCH.x, z: CLUTCH.z, face: Math.PI }], clips: [] },
      {
        id: 'isla',
        path: [...walk(0.4, 2.8, { x: -2.5, z: -2.5 }, ISLA), { t: 2.9, x: ISLA.x, z: ISLA.z, face: 0 }, { t: T.land + 0.4, x: ISLA.x, z: ISLA.z, face: 'drake' }],
        clips: [
          { t: T.kneel, clip: 'cs_kneel', dur: 5.2 },
          { t: T.rise + 0.6, clip: 'cs_lookup', dur: 2.4 },
          { t: T.land + 0.5, clip: 'cs_present' },
          { t: T.wide + 0.6, clip: 'cs_wave' },
        ],
      },
      { id: 'drake', scale: S, from: T.out, path: flight, clips: [] },
    ],
    lines: [
      { at: T.l1, id: 'easy' },
      { at: T.l2, id: 'there' },
    ],
    fx: [
      { at: T.out, kind: 'burst', x: EGG.x, z: EGG.z, y: 0.5, color: '#e8f8ff' },
      { at: T.out + 0.05, kind: 'sparks', x: EGG.x, z: EGG.z, y: 0.6, color: '#7ac8ff' },
      { at: T.land + 0.9, kind: 'ring', x: LAND.x, z: LAND.z, r: 1.2, color: '#bfefff' },
    ],
    sfx: [
      { at: T.open - 0.6, name: 'knock', vol: 0.5 },
      { at: T.open, name: 'break', vol: 0.6 },
      { at: T.out, name: 'chime', vol: 0.6 },
      { at: T.land + 0.9, name: 'swell', vol: 0.5 },
    ],
    warps: [],
    fades: [{ at: 0, dur: 1, to: 0 }, { at: T.end - 1.4, dur: 1.4, to: 1 }],
    music: [{ at: 0, v: 0 }, { at: T.circle, v: 0.35 }, { at: T.wide, v: 0 }],
    score: [{ at: T.out, sting: 'reveal' }, { at: T.l2, motif: true, vol: 0.7 }],
  },
  build(quality) {
    return {
      sets: { isles: islandsSet(quality, null) },
      props: { clutch: eggs },
      score: { root: 53, scale: [0, 2, 4, 7, 9], tempo: 84 },
      animate(t, _dt, prop) {
        // the lid rocks, then lifts open as the hatchling comes out
        const rock = t > T.open - 1.2 && t < T.open ? Math.sin(t * 40) * 0.06 : 0;
        (prop('clutch')?.userData.hatch as ((k: number) => void) | undefined)?.(Math.max(0, Math.min(1, (t - T.open) / 1.0)) + rock);
      },
    };
  },
});
