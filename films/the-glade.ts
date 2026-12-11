/**
 * The Glade: two people meet at a campfire in the woods at morning. The plainest kind of short: a set built in a
 * biome, a walk in, a conversation framed by the line (Wren screen left, Holt screen right), a hawk overhead.
 */
import { defineFilm } from '../src/engine/define';
import { cam, framing, shotOn, walk, type XZ } from '../src/engine/frame';
import { lineTime, type CamKey, type PathKey } from '../src/engine/script';
import { biomeSet } from '../src/sets/biome';
import { flame, seat } from '../src/props/props';
import { B } from '../src/world/blocks';

const F = framing('16:9');
const shot = shotOn('glade');

/** The ground: flat in the glade (height 0, where the framing helpers put faces at 1.62), rising to a ridge in the north. */
const ground = (x: number, z: number) => Math.max(0, Math.round((-z - 10) * 0.35)) + (Math.abs(x) > 24 ? 1 : 0);
/** The path in: from the ridge (−z) down to the fire. */
const onPath = (x: number, z: number) => z < 2 && Math.abs(x - (z + 2) * -0.35) < 1.3;

const FIRE: XZ = { x: 0, z: 2.2 };
const WREN: XZ = { x: -1.3, z: 2.0 };
const HOLT_IN: XZ = { x: 7.5, z: -24 };
const HOLT: XZ = { x: 1.2, z: 0.2 };

const LINES = {
  smoke: { by: 'holt', text: 'Saw your smoke from the ridge.' },
  anyone: { by: 'wren', text: 'Then so could anyone.' },
  early: { by: 'holt', text: 'Nobody else is up this early.|' },
  hawk: { by: 'wren', text: 'She is.' },
};
const len = (id: keyof typeof LINES) => lineTime(LINES[id].text);

// the clock, from the lines
const ARRIVE = 9.5;
const L1 = ARRIVE + 0.6;
const L2 = L1 + len('smoke') + 0.2;
const L3 = L2 + len('anyone') + 0.4;
const L4 = L3 + len('early') + 0.2;
const UP = L4 + 0.9;
const END = UP + 6.5;

/** The hawk's circle over the glade, high. */
function circle(t0: number, t1: number, c: XZ, r: number, y: number): PathKey[] {
  const keys: PathKey[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2 * 1.4;
    keys.push({ t: t0 + ((t1 - t0) * i) / 16, x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r, y, e: 'linear', ...(i === 0 ? { face: 'walk' } : {}) });
  }
  return keys;
}

const ots = (t: number, hero: XZ, other: XZ, fov = 34): CamKey => ({ t, ...F.ots(hero, other, fov, { back: 2.6, side: 1.6, y: 1.95 }), fov });
const single = (t: number, who: XZ, to: XZ, hero: XZ, fov = 30): CamKey => ({ t, ...F.single(who, to, hero, fov, { dist: 3.6, side: 1.3 }), fov });

export default defineFilm({
  id: 'the-glade',
  title: 'The Glade',
  aspect: '16:9',
  look: { grade: 'set', grain: 0.25 },
  poster: 12,
  cast: {
    wren: { person: { preset: 'ranger_trainer' }, name: 'Wren', voice: 240, gold: true },
    holt: { person: { preset: 'warrior_trainer', weapon: 'sword' }, name: 'Holt', voice: 150 },
    hawk: { animal: 'hawk' },
  },
  lines: LINES,
  script: {
    id: 'the-glade',
    dur: END,
    title: { at: 1.0, dur: 3.4, text: 'The Glade' },
    shots: [
      shot(0, 'G1 wide, the glade at morning', [cam(0, [9, 6.5, 15], [0, 1.2, 0], 44), cam(5, [7, 5.2, 12], [0, 1.2, 0.5], 42)]),
      shot(5, 'G2 Holt on the path', [cam(5, [3.5, 2.4, -6], [7, 2.6, -21], 40), cam(9.5, [-3.2, 1.7, 4.5], [1.4, 1.3, 0.4], 40)]),
      shot(ARRIVE, 'G3 Wren at the fire', [F.onFace(ARRIVE, WREN, 1.55, HOLT, 2.6, 30, -0.5, -0.15)]),
      shot(L1, 'G4 OTS on Holt: the smoke', [ots(L1, WREN, HOLT), ots(L2, WREN, HOLT, 32)]),
      shot(L2, 'G5 Wren: anyone', [single(L2, WREN, HOLT, WREN)]),
      shot(L3, 'G6 Holt: early', [single(L3, HOLT, WREN, WREN, 32)]),
      shot(L4, 'G7 two shot, she looks up', [cam(L4, [-1.0, 1.3, 7.5], [0, 1.6, 1.2], 38), cam(UP + 0.6, [-1.0, 1.2, 7.0], [0, 2.4, 1.2], 38)]),
      shot(UP + 0.6, 'G8 the hawk over them', [cam(UP + 0.6, [-1.5, 0.6, 9.5], [0, 5.5, 0], 58), cam(END, [-1.8, 0.5, 10.5], [0, 6.5, -0.5], 60)]),
    ],
    actors: [
      { id: 'fire', prop: 'fire', path: [{ t: 0, x: FIRE.x, z: FIRE.z }], clips: [] },
      { id: 'log', prop: 'seat', path: [{ t: 0, x: WREN.x - 0.8, z: WREN.z + 0.4, face: 1.2 }], clips: [] },
      {
        id: 'wren',
        path: [{ t: 0, x: WREN.x, z: WREN.z, face: 1.9 }, { t: ARRIVE - 0.4, x: WREN.x, z: WREN.z, face: 'holt' }],
        clips: [
          { t: 1.5, clip: 'cs_lookdown' },
          { t: L2 + 0.1, clip: 'cs_shrug' },
          { t: L4 + 0.2, clip: 'cs_lookup' },
          { t: UP + 0.2, clip: 'cs_point_up' },
        ],
      },
      {
        id: 'holt',
        path: [...walk(5, ARRIVE, HOLT_IN, HOLT), { t: ARRIVE + 0.3, x: HOLT.x, z: HOLT.z, face: 'wren' }],
        clips: [
          { t: L1 + 0.2, clip: 'cs_point' },
          { t: L3 + 0.2, clip: 'cs_talk' },
          { t: UP + 0.6, clip: 'cs_lookup' },
        ],
      },
      { id: 'hawk', path: circle(0, END, { x: 0.5, z: 0 }, 4.5, 7.5), clips: [] },
    ],
    lines: [
      { at: L1, id: 'smoke' },
      { at: L2, id: 'anyone' },
      { at: L3, id: 'early' },
      { at: L4, id: 'hawk' },
    ],
    fx: [],
    sfx: [{ at: UP + 1.4, name: 'whistle', vol: 0.5 }],
    warps: [],
    fades: [{ at: 0, dur: 1.2, to: 0 }, { at: END - 1.4, dur: 1.4, to: 1 }],
    music: [{ at: 0, v: 0 }],
    score: [{ at: UP + 0.6, motif: true, vol: 0.8 }],
    air: [{ at: 0, vol: 1 }],
  },
  build(quality) {
    return {
      sets: {
        glade: biomeSet('woods', quality, {
          size: 90,
          ground,
          top: (x, z, rng) => (onPath(x, z) ? (rng.chance(0.25) ? B.COARSE : B.PATH) : Math.hypot(x - FIRE.x, z - FIRE.z) < 3.2 ? (rng.chance(0.5) ? B.PATH : B.GRASS) : null),
          growth: { count: 260, seed: 7, clear: (x, z) => Math.hypot(x, z - 1) < 12 || Math.abs(x - (z + 2) * -0.35) < 4 || (x > 0 && z > 0 && x < 14 && z < 20) },
          light: { sunAt: [-40, 55, 30], sun: '#ffe2b0', sunI: 1.5, fill: 1.0 },
        }),
      },
      props: { fire: flame, seat },
      score: { root: 50, scale: [0, 2, 4, 5, 7, 9, 11], tempo: 76 },
      animate(t, _dt, prop) {
        (prop('fire')?.userData.glow as ((v: number) => void) | undefined)?.(0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3));
      },
    };
  },
});
