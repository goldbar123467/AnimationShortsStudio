/**
 * Start a film: `npm run new -- my-film [--short]` writes films/my-film.ts from a template with two people, a set,
 * a few shots and lines, ready to open in the Studio (`--short` makes it a vertical 9:16 Short).
 */
import { existsSync, writeFileSync } from 'node:fs';

const id = process.argv[2];
if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error('usage: npm run new -- <id> [--short]   (lowercase letters, digits and dashes)');
  process.exit(1);
}
const file = `films/${id}.ts`;
if (existsSync(file)) {
  console.error(`${file} already exists`);
  process.exit(1);
}
const short = process.argv.includes('--short');
const title = id.replace(/(^|-)([a-z])/g, (_, d: string, c: string) => `${d ? ' ' : ''}${c.toUpperCase()}`);
const src = `/**
 * ${title}. Open it in the Studio (npm run dev, then pick it), render it with npm run record -- --film ${id}.
 * The film format is in docs/film-format.md.
 */
import { defineFilm } from '../src/engine/define';
import { cam, framing, shotOn, walk, type XZ } from '../src/engine/frame';
import { lineTime } from '../src/engine/script';
import { biomeSet } from '../src/sets/biome';
import { lantern } from '../src/props/props';

const F = framing('${short ? '9:16' : '16:9'}');
const shot = shotOn('set');

// where people stand (the ground is flat at height 0 here)
const A: XZ = { x: -1.4, z: 0 };
const B_FROM: XZ = { x: 8, z: -10 };
const B: XZ = { x: 1.4, z: 0 };

const LINES = {
  hello: { by: 'ana', text: 'You took your time.' },
  reply: { by: 'bo', text: 'I brought the lantern.| Didn’t I?' },
};
const len = (id: keyof typeof LINES) => lineTime(LINES[id].text);

// the clock, from the lines: change a line and its cuts move with it
const ARRIVE = 5;
const L1 = ARRIVE + 0.5;
const L2 = L1 + len('hello') + 0.3;
const END = L2 + len('reply') + 2.5;

export default defineFilm({
  id: '${id}',
  title: '${title}',
  aspect: '${short ? '9:16' : '16:9'}',
  look: { grade: 'set' },
  cast: {
    ana: { person: { preset: 'rogue', look: { noHat: true, hairStyle: 'ponytail' } }, name: 'Ana', voice: 230, gold: true },
    bo: { person: { preset: 'mage', weapon: 'none' }, name: 'Bo', voice: 150 },
  },
  lines: LINES,
  script: {
    id: '${id}',
    dur: END,
    title: { at: 0.8, dur: 3, text: '${title}' },
    shots: [
      shot(0, 'S1 wide', [cam(0, [6, 4, 10], [0, 1, 0], 45), cam(ARRIVE, [4, 3, 8], [0, 1.2, 0], 42)]),
      shot(L1, 'S2 Ana', [{ t: L1, ...F.single(A, B, A, F.lens(32), { dist: 3.4 }), fov: F.lens(32) }]),
      shot(L2, 'S3 over Ana onto Bo', [{ t: L2, ...F.ots(A, B, F.lens(34), { back: 2.4, side: 1.4 }), fov: F.lens(34) }]),
    ],
    actors: [
      { id: 'ana', path: [{ t: 0, x: A.x, z: A.z, face: 'bo' }], clips: [{ t: L1 + 0.2, clip: 'cs_shrug' }] },
      { id: 'bo', path: [...walk(0.5, ARRIVE, B_FROM, B), { t: ARRIVE + 0.2, x: B.x, z: B.z, face: 'ana' }], clips: [{ t: L2 + 0.2, clip: 'cs_present' }] },
      { id: 'lamp', prop: 'lamp', path: [{ t: 0, x: 0, z: -1.6 }], clips: [] },
    ],
    lines: [
      { at: L1, id: 'hello' },
      { at: L2, id: 'reply' },
    ],
    fx: [],
    sfx: [],
    warps: [],
    fades: [{ at: 0, dur: 1, to: 0 }, { at: END - 1.2, dur: 1.2, to: 1 }],
    music: [{ at: 0, v: 0 }],
  },
  build(quality) {
    return {
      sets: {
        set: biomeSet('woods', quality, {
          size: 60,
          ground: () => 0,
          growth: { count: 120, clear: (x, z) => Math.hypot(x, z) < 10 },
          light: { sunAt: [-30, 50, 20], sunI: 1.4 },
        }),
      },
      props: { lamp: () => { const l = lantern(); l.userData.glow(1); return l; } },
    };
  },
});
`;
writeFileSync(file, src);
console.log(`${file} · open it in the Studio: npm run dev, then ${title}`);
