/**
 * Start a film: `npm run new -- my-film [--short | --story]` writes films/my-film.ts from a template with two people, a
 * set, a few shots and lines, ready to open in the Studio. `--short` makes it a vertical 9:16 film; `--story` an
 * "In this town" short in films/private/ and its empty voiced/my-film.json (`npm run short -- new`).
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const id = process.argv[2];
if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error('usage: npm run new -- <id> [--short]   (lowercase letters, digits and dashes)');
  process.exit(1);
}
const short = process.argv.includes('--short');
const story = process.argv.includes('--story');
// a short is the owner's own video, so it starts where git doesn't look
const dir = story ? 'films/private' : 'films';
const file = `${dir}/${id}.ts`;
if (existsSync(file)) {
  console.error(`${file} already exists`);
  process.exit(1);
}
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
const storySrc = `/**
 * ${title}: an "In this town" short. The skill (.claude/skills/in-this-town) has the format and the steps; every call
 * is in docs/story-shorts.md. The lines below are placeholders for the beats: write your own over them.
 */
import type { V3 } from '../../src/engine/script';
import { Director, type ShortLine, type Speaker, type Voiced } from '../../src/shorts/director';
import { defineShort } from '../../src/shorts/short';
import { CITY } from '../../src/shorts/sets/schoolPlaces';
import voiced from './voiced/${id}.json';

const NARR = { name: '', voice: 'am_adam', lang: 'en-us', pitch: 5, color: '#ffffff' } as const;
const SPEAKERS: Record<string, Speaker> = {
  narr: { ...NARR, speed: 1.14 },
  slow: { ...NARR, speed: 1.0 },
  hush: { ...NARR, speed: 1.02, whisper: true },
};

const LINES: ShortLine[] = [
  // 1. the hook, 2. the narrator's problem, and the hint
  { id: 'N01', who: 'narr', text: 'In this town, everyone waves at midnight.', big: ['waves'] },
  { id: 'N02', who: 'hush', text: 'Except me.', big: ['me'] },
  // 3. three examples: funny, embarrassing, scary
  // 4. the turn
  { id: 'N10', who: 'narr', text: 'Then one night, something waved back.', big: ['back'] },
  // 5. the stakes, 6. the twist, 7. the resolution
  // 8. the last line, running into the first
  { id: 'N20', who: 'slow', text: 'Everyone waved. Except me.', big: ['me'] },
];

const KID = 0.8;
const S = 0;

function plan(v: Voiced) {
  const d = new Director('${id}', '${title}', SPEAKERS, LINES, v, {});
  // the night street: people on the road (z 1.9 to 5.2), the shops behind them, the camera across from them
  const P = (x: number, y: number, z: number): V3 => [CITY.x + x, y, CITY.z + z];
  d.useSet('cityNight');
  d.vignette(0.4);
  d.actor('me', 'kidGlasses', CITY.x + 2, 4.7, S, { scale: KID });
  d.actor('mom', 'mom', CITY.x + 0.6, 3.3, S);
  d.actor('neighbor', 'townC', CITY.x + 3.4, 3.3, S);
  const others = ['mom', 'neighbor'];
  const wide = (t: number) => ({ t, p: P(2, 2.2, 11), l: P(2, 1.1, 0), fov: 50 });

  d.music('quirky', 0, 1.5);
  const rule = d.say('N01', { at: 0.05 });
  d.mood('me', 'deadpan', 0);
  for (const id of others) d.act(id, 'wave', rule.word('waves')).mood(id, 'happy', 0);
  d.sfx('whoosh', rule.word('waves'), 0.5);
  d.shot('A1 the town', [wide(0)]);
  const curse = d.say('N02', { gap: 0.3 });
  d.sfx('sting', curse.at, 0.5);
  d.shot('A2 except me', [d.on('me', curse.at, { dist: 2, sy: 0.28, fov: 44, crop: true })]);

  const night = d.say('N10', { gap: 0.5 });
  d.music('suspense', night.at, 2.2);
  d.sfx('heartbeat', night.at, 0.8);
  for (const id of others) d.act(id, 'freeze', night.at).mood(id, 'shock', night.word('back'));
  d.shot('B1 one night', [d.on('mom', night.at, { dist: 2.1, side: 0.15, sy: 0.24, fov: 46, crop: true })]);
  d.music('none', night.end);
  d.impact(night.end + 0.1, { shake: 1.2, sound: 'slam' });

  const last = d.say('N20', { gap: 0.4 });
  for (const id of others) d.act(id, 'idle', last.at).mood(id, 'happy', last.at);
  // back out to the first frame's own picture, so it plays round again
  d.shot('C1 except me', [d.on('me', last.at, { dist: 2, sy: 0.28, fov: 44, crop: true }), d.on('me', last.end, { dist: 1.9, sy: 0.28, fov: 44, crop: true }), wide(d.t)]);
  return d.plan(d.t);
}

export default defineShort({ id: '${id}', title: '${title}', speakers: SPEAKERS, lines: LINES, voiced: voiced as Voiced, plan });
`;
if (story) {
  mkdirSync(`${dir}/voiced`, { recursive: true });
  if (!existsSync(`${dir}/voiced/${id}.json`)) writeFileSync(`${dir}/voiced/${id}.json`, '{}\n');
}
writeFileSync(file, story ? storySrc : src);
console.log(`${file} · open it in the Studio: npm run dev, then ${title}${story ? `; voice it with npm run short -- voice ${id}` : ''}`);
