/**
 * Start a film: `npm run new -- my-film [--short | --story]` writes films/my-film.ts from a template with two people, a
 * set, a few shots and lines, ready to open in the Studio. `--short` makes it a vertical 9:16 film; `--story` a story
 * short (voiced, captioned: docs/story-shorts.md) and its empty films/voiced/my-film.json (`npm run short -- new`).
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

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
const story = process.argv.includes('--story');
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
 * ${title}: a story short. Voice it (npm run short -- voice ${id}), look at it (npm run dev, or
 * npm run review -- stills ${id} --at 1,3,5), make it (npm run short -- all ${id}). The format: docs/story-shorts.md.
 */
import { Director, type ShortLine, type Speaker, type Voiced } from '../src/shorts/director';
import { defineShort } from '../src/shorts/short';
import { easel } from '../src/shorts/props';
import { CLASS } from '../src/shorts/sets/schoolPlaces';
import voiced from './voiced/${id}.json';

const SPEAKERS: Record<string, Speaker> = {
  narr: { name: '', voice: 'af_bella', lang: 'en-us', pitch: 3, color: '#ffffff' },
  sam: { name: 'Sam', voice: 'am_puck', lang: 'en-us', pitch: 4, color: '#7fd0ff' },
  teacher: { name: 'Teacher', voice: 'af_sarah', lang: 'en-us', speed: 0.95, color: '#ff9ac8' },
};

const LINES: ShortLine[] = [
  { id: 'N01', who: 'narr', text: 'In this school, nobody runs in class.' },
  { id: 'S01', who: 'sam', text: 'Except me.' },
  { id: 'T01', who: 'teacher', text: 'SAM!', say: 'Sam!' },
];

const N = Math.PI;
const S = 0;

function plan(v: Voiced) {
  // the last argument: whose mouth moves for which speaker (the narrator has none)
  const d = new Director('${id}', '${title}', SPEAKERS, LINES, v, { sam: 'sam', teacher: 'teacher' });
  const X = CLASS;
  // the classroom stands at CLASS: walls 6 m off each side, the board 5 m in front (−z)
  d.useSet('classroom');
  d.music('bouncy', 0);
  d.actor('sam', 'kid4', X.x - 3, X.z + 1.5, N / 2);
  d.actor('teacher', 'teacher', X.x + 1.2, X.z - 2.8, S);
  d.actor('rule', 'prop:rule', X.x - 2.4, X.z - 3.6, 0.3);

  const rule = d.say('N01', { at: 0.4 });
  d.stamp('NO RUNNING', rule.word('runs'), 1.2, { y: 0.2, size: 0.14, color: '#ff6a5a' });
  d.shot('A1 the rule', [d.from(0, [X.x - 1.2, 1.5, X.z - 0.6], [X.x - 2.4, 1.4, X.z - 3.6], 50, 0.05)]);

  const me = d.say('S01');
  d.act('sam', 'sprint', me.at).mood('sam', 'laugh', me.at);
  d.walk('sam', X.x + 3, X.z + 1.5, 1.4, { at: me.at, e: 'linear' });
  d.sfx('whoosh', me.at, 0.6);
  d.shot('A2 Sam runs', [d.from(me.at, [X.x, 1.4, X.z + 4.4], [X.x, 1.0, X.z + 1.5], 56, 0.1)]);

  const stop = d.say('T01', { gap: 0.6 });
  d.act('teacher', 'stomp', stop.at).mood('teacher', 'angry', stop.at);
  d.act('sam', 'freeze', stop.at).mood('sam', 'shock', stop.at);
  d.music('none', stop.at);
  d.sfx('slam', stop.at, 0.7);
  d.stamp('SAM!', stop.at + 0.05, 0.9, { y: 0.22, size: 0.16, color: '#ff5a5a' });
  d.shot('A3 the teacher', [d.on('teacher', stop.at, { dist: 2.4, side: -0.3, sy: 0.12, ly: 0.3, fov: 44 })], 0.25);
  return d.plan(d.t + 0.4);
}

export default defineShort({
  id: '${id}',
  title: '${title}',
  speakers: SPEAKERS,
  lines: LINES,
  voiced: voiced as Voiced,
  plan,
  props: { rule: () => easel('#ffffff', [['THE RULES', 0.22, 0.16, '#1b2a5e'], ['NO RUNNING', 0.55, 0.22, '#d8342a']]) },
});
`;
if (story) {
  mkdirSync('films/voiced', { recursive: true });
  if (!existsSync(`films/voiced/${id}.json`)) writeFileSync(`films/voiced/${id}.json`, '{}\n');
}
writeFileSync(file, story ? storySrc : src);
console.log(`${file} · open it in the Studio: npm run dev, then ${title}${story ? `; voice it with npm run short -- voice ${id}` : ''}`);
