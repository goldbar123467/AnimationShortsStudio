/**
 * The Homework Machine: a story short (9:16, about 35 s). Jamie builds a machine that does ten worksheets in ten
 * seconds; every answer comes out 42; now Jamie does the whole class's homework, and gets a crown for it.
 *
 * The parts of a short, in order: the speakers (Kokoro voices) and the lines, the voices' word times
 * (films/voiced/homework-machine.json, from `npm run short -- voice homework-machine`), and the plan written on a
 * `Director`. Everything in the plan is timed from the voices: `line.word('worked')` is when that word is heard.
 */
import * as THREE from 'three';
import type { V3 } from '../src/engine/script';
import { Director, levelAt, type ShortLine, type Speaker, type Voiced } from '../src/shorts/director';
import { defineShort } from '../src/shorts/short';
import type { Look } from '../src/shorts/rig';
import { classroomSet } from '../src/shorts/sets/school';
import { CHAIR, CLASS } from '../src/shorts/sets/schoolPlaces';
import voiced from './voiced/homework-machine.json';

const SPEAKERS: Record<string, Speaker> = {
  narr: { name: '', voice: 'af_bella', lang: 'en-us', speed: 1.0, pitch: 3, color: '#ffffff' },
  jamie: { name: 'Jamie', voice: 'am_puck', lang: 'en-us', speed: 1.0, pitch: 4, color: '#7fd0ff' },
  teacher: { name: 'Teacher', voice: 'af_sarah', lang: 'en-us', speed: 0.95, pitch: 0, color: '#ff9ac8' },
  class: { name: 'Everybody', voice: 'am_puck', lang: 'en-us', speed: 1.0, pitch: 3, color: '#ffd24a' },
  c2: { name: '', voice: 'af_sky', lang: 'en-us', speed: 1.0, pitch: 3, color: '#ffffff' },
  c3: { name: '', voice: 'am_echo', lang: 'en-us', speed: 1.0, pitch: 5, color: '#ffffff' },
};

const LINES: ShortLine[] = [
  { id: 'N01', who: 'narr', text: 'In this school, homework was due every single day.' },
  { id: 'N02', who: 'narr', text: 'So Jamie built a machine.' },
  { id: 'J01', who: 'jamie', text: 'Ten worksheets. Ten seconds.' },
  { id: 'N03', who: 'narr', text: 'And it worked…' },
  { id: 'N04', who: 'narr', text: 'for one day.' },
  { id: 'T01', who: 'teacher', text: 'WHO WROTE THIS?', say: 'Who wrote this?' },
  { id: 'N05', who: 'narr', text: 'Every answer was 42.', say: 'Every answer was forty-two.' },
  { id: 'J02', who: 'jamie', text: '42?', say: 'Forty-two?' },
  { id: 'T02', who: 'teacher', text: '42.', say: 'Forty-two.' },
  { id: 'N06', who: 'narr', text: 'Now Jamie does the homework…' },
  { id: 'N07', who: 'narr', text: 'for the whole class.' },
  { id: 'C01', who: 'class', text: 'THANK YOU, JAMIE!', say: 'Thank you, Jamie!' },
  { id: 'C01a', who: 'c2', text: 'Thank you, Jamie!' },
  { id: 'C01b', who: 'c3', text: 'Thank you, Jamie!' },
];

/** Jamie: a kid in a green hoodie and glasses, with a crown to change into. */
const JAMIE: Look = { skin: '#c88f68', torso: '#3a9d6a', trim: '#ffffff', legs: '#2c3040', shoes: '#f6f6f6', hat: 'hair', hatColor: '#2a1a12', hatTrim: '#2a1a12', glasses: '#111111', spare: ['king'] };

/** The whiteboard: today's homework. */
const BOARD: [string, number, number, string, number][] = [
  ['HOMEWORK', 0.05, 0.27, '#b8322a', 0.2],
  ['10 worksheets', 0.05, 0.54, '#1f3f8a', 0.14],
  ['DUE: TODAY', 0.05, 0.8, '#1a6b3a', 0.14],
  ['also tomorrow', 0.58, 0.8, '#5a5f6a', 0.1],
];

/** The machine on Jamie's desk: a gray box, a funnel on top, a slot out front and two lamps that light as it runs. */
function machine(): THREE.Object3D {
  const g = new THREE.Group();
  const mat = (c: string, glow = false) => new THREE.MeshLambertMaterial({ color: c, emissive: glow ? c : '#000000', emissiveIntensity: glow ? 0.9 : 0 });
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, glow = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, glow));
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  box(0.46, 0.3, 0.32, '#8a93a6', 0, 0.15, 0);
  box(0.5, 0.04, 0.36, '#5c646e', 0, 0.31, 0);
  box(0.2, 0.14, 0.2, '#c9cdd4', 0, 0.4, -0.02);
  box(0.3, 0.03, 0.08, '#1b1b22', 0, 0.12, 0.17);
  const lamps = [box(0.06, 0.06, 0.02, '#ff5a5a', -0.14, 0.24, 0.165, true), box(0.06, 0.06, 0.02, '#5aff8a', 0.14, 0.24, 0.165, true)];
  g.userData.glow = (v: number) => lamps.forEach((l) => ((l.material as THREE.MeshLambertMaterial).emissiveIntensity = v));
  return g;
}

const N = Math.PI;
const S = 0;
/** Kids are a little smaller than grown-ups; desks a little lower. */
const KS = 0.8;
const DESK = 0.85;
const SEATED = (1.62 - 0.22) * KS;
/** The desks: two rows of three, Jamie's in front. */
const SPOTS: [number, number][] = [
  [0, -0.8],
  [-1.8, -0.8],
  [1.8, -0.8],
  [-1.8, 1.3],
  [0, 1.3],
  [1.8, 1.3],
];

function plan(v: Voiced) {
  const d = new Director('homework-machine', 'The Homework Machine', SPEAKERS, LINES, v, { jamie: 'jamie', teacher: 'teacher' });
  const at = (x: number, y: number, z: number): V3 => [x, y, z];
  const X = CLASS;
  const chair = CHAIR * DESK;
  const seat = (i: number) => [X.x + SPOTS[i][0], X.z + SPOTS[i][1] + chair] as const;
  const eye = (i: number): V3 => {
    const s = seat(i);
    return at(s[0], SEATED - 0.1, s[1] - 0.15);
  };
  /** A seated kid's face from in front of their desk. */
  const front = (i: number, t: number, back = 2.0, fov = 42) => {
    const e = eye(i);
    return d.from(t, at(e[0] + 0.3, e[1] + 0.05, e[2] - back), e, fov, 0.05);
  };
  const KIDS: [string, string | Look][] = [
    ['jamie', JAMIE],
    ['k1', 'kid1'],
    ['k2', 'kid5'],
    ['k3', 'kid2'],
    ['k4', 'kid3'],
    ['k5', 'kid8'],
  ];
  for (const [i, [id, look]] of KIDS.entries()) {
    d.actor(id, look, ...seat(i), N, { scale: KS });
    d.act(id, 'scribble', 0).mood(id, 'determined', 0);
  }
  SPOTS.forEach(([x, z], i) => d.actor(`desk${i}`, 'prop:desk', X.x + x, X.z + z, N, { scale: DESK }));
  // on the desk's right end, clear of Jamie's face from the front
  d.actor('machine', 'prop:machine', X.x + SPOTS[0][0] + 0.42, X.z + SPOTS[0][1] - 0.05, N, { y: 0.68, scale: 0.85 });
  // beside the board, out of the shots down the front row
  d.actor('teacher', 'teacher', X.x - 1.7, X.z - 2.8, S + 0.35);
  d.act('teacher', 'idle', 0).mood('teacher', 'happy', 0);
  const wide: [V3, V3] = [at(X.x + 2.9, 2.7, X.z - 4.3), at(X.x - 0.3, 0.75, X.z + 0.7)];

  // ---- 1. Homework every single day. (the board, then the class at work)
  d.useSet('classroom');
  d.music('bouncy', 0);
  d.title('THE HOMEWORK MACHINE', 0.2, 1.8);
  const due = d.say('N01', { at: 0.4 });
  d.stamp('EVERY DAY', due.word('every'), 1.3, { y: 0.2, size: 0.13, color: '#ff6a5a' });
  // across the board: today's homework, then what it says in small letters
  d.shot('A1 the board', [d.from(0, at(X.x - 1.45, 1.75, X.z - 0.2), at(X.x - 1.45, 1.75, X.z - 5), 56, 0.05), d.from(due.word('every') + 0.3, at(X.x + 0.3, 1.6, X.z - 1.6), at(X.x + 0.5, 1.5, X.z - 5), 48, 0.05)]);
  d.shot('A2 the class', [d.from(due.word('every') + 0.4, wide[0], wide[1], 52, 0.15)]);
  d.sfx('scribble', due.word('every') + 0.4, 0.5);

  // ---- 2. So Jamie built a machine. "Ten worksheets. Ten seconds."
  const built = d.say('N02');
  d.act('jamie', 'sitThink', built.at).mood('jamie', 'smug', built.at);
  d.shot('B1 Jamie and the machine', [front(0, built.at, 2.2, 44)]);
  d.stamp('A MACHINE', built.word('machine'), 1.0, { y: 0.2, size: 0.14, color: '#7fd0ff' });
  d.sfx('pop', built.word('machine'), 0.6);
  const ten = d.say('J01');
  d.act('jamie', 'sitTalk', ten.at).mood('jamie', 'proud', ten.at);
  d.shot('B2 ten seconds', [d.on('jamie', ten.at, { dist: 1.6, face: N, side: 0.35, sy: 0.12, ly: 0.2, fov: 44 })]);
  d.stamp('10 SECONDS', ten.word('seconds'), 1.0, { y: 0.2, size: 0.14, color: '#ffd24a' });

  // ---- 3. And it worked… for one day.
  const worked = d.say('N03');
  d.cue('machine', 1, worked.at);
  d.sfx('zip', worked.at, 0.6);
  d.sfx('typing', worked.at + 0.2, 0.5);
  d.act('jamie', 'sitClap', worked.word('worked')).mood('jamie', 'laugh', worked.word('worked'));
  d.shot('C1 it runs', [d.from(worked.at, at(X.x + 1.1, 1.2, X.z - 1.9), at(X.x, 0.85, X.z - 0.85), 46, 0.1)], 0.3);
  d.stamp('IT WORKED', worked.word('worked'), 0.9, { y: 0.22, size: 0.14, color: '#5ad18a' });
  const oneDay = d.say('N04', { gap: 0.25 });
  d.cue('machine', 0, oneDay.at);
  d.music('none', oneDay.at);
  d.sfx('trombone', oneDay.word('day'), 0.6);
  d.mood('jamie', 'worried', oneDay.word('day'));
  d.shot('C2 for one day', [front(0, oneDay.at, 1.8, 40)]);

  // ---- 4. "WHO WROTE THIS?" Every answer was 42. "42?" "42."
  const who = d.say('T01');
  d.music('tense', who.at);
  d.act('teacher', 'stomp', who.at).mood('teacher', 'angry', who.at);
  d.shot('D1 who wrote this', [d.on('teacher', who.at, { dist: 1.7, face: S, side: -0.3, sy: 0.12, fov: 44 })], 0.25);
  d.stamp('WHO?!', who.word('who'), 0.9, { y: 0.2, size: 0.16, color: '#ff5a5a' });
  d.sfx('slam', who.at + 0.05, 0.7);
  for (const [id] of KIDS) d.act(id, 'sitShock', who.word('this')).mood(id, 'shock', who.word('this'));
  const same = d.say('N05');
  d.shot('D2 all the same', [d.from(same.at, wide[0], wide[1], 50, 0.15)]);
  // three 42s, gone before the next cut
  const last42 = same.end - same.word('42');
  d.stamp('42', same.word('42'), last42, { y: 0.16, size: 0.12, color: '#ffffff' });
  d.stamp('42', same.word('42') + 0.12, last42 - 0.12, { y: 0.27, size: 0.14, color: '#ffd24a' });
  d.stamp('42', same.word('42') + 0.24, last42 - 0.24, { y: 0.4, size: 0.16, color: '#ff6a5a' });
  const q = d.say('J02', { gap: 0.2 });
  d.act('jamie', 'shrug', q.at).mood('jamie', 'sweat', q.at);
  d.shot('D3 42?', [d.on('jamie', q.at, { dist: 1.5, face: N, side: 0.3, sy: 0.12, ly: 0.2, fov: 42, crop: true })]);
  const a = d.say('T02', { gap: 0.3 });
  d.act('teacher', 'stern', a.at).mood('teacher', 'deadpan', a.at);
  d.shot('D4 42.', [d.on('teacher', a.at, { dist: 1.4, face: S, side: -0.2, sy: 0.12, fov: 40, crop: true })]);
  d.sfx('rimshot', a.end + 0.05, 0.6);

  // ---- 5. Now Jamie does the homework… for the whole class. "THANK YOU, JAMIE!"
  const now = d.say('N06');
  d.music('hype', now.at);
  d.act('jamie', 'scribble', now.at).mood('jamie', 'sweat', now.at);
  d.sfx('scribble', now.at, 0.7);
  d.shot('E1 Jamie writes', [front(0, now.at, 1.7, 40)], 0.15);
  const whole = d.say('N07');
  d.stamp('THE WHOLE CLASS', whole.word('whole'), whole.end - whole.word('whole') + 0.1, { y: 0.2, size: 0.11, color: '#ff9ac8' });
  for (const [id] of KIDS.slice(1)) d.act(id, 'sitChill', whole.at).mood(id, 'smug', whole.at);
  d.shot('E2 everyone else', [d.from(whole.at, wide[0], wide[1], 50, 0.15)]);
  const thanks = d.say('C01', { keep: true, also: KIDS.slice(1).map(([id]) => id) });
  d.say('C01a', { at: thanks.at + 0.02, keep: true, caption: false });
  d.say('C01b', { at: thanks.at + 0.04, keep: true, caption: false });
  d.at(thanks.end + 0.2);
  for (const [id] of KIDS.slice(1)) d.act(id, 'sitClap', thanks.at).mood(id, 'laugh', thanks.at);
  d.sfx('cheer', thanks.at, 0.7);
  d.hat('jamie', 'king', thanks.word('jamie')).mood('jamie', 'sleepy', thanks.word('jamie'));
  d.sfx('chime', thanks.word('jamie'), 0.6);
  d.stamp('THANK YOU!', thanks.word('thank'), 1.4, { y: 0.2, size: 0.14, color: '#ffd24a' });
  d.shot('E3 the king of homework', [d.on('jamie', thanks.at, { dist: 2.0, face: N, side: 0.4, sy: 0.1, ly: 0.3, fov: 46 }), d.on('jamie', thanks.end + 1.6, { dist: 1.6, face: N, side: 0.3, sy: 0.1, ly: 0.3, fov: 44 })]);
  // a beat on the crown, then the card
  const end = d.t + 2.8;
  d.card(end - 1.3, 'THE HOMEWORK\nMACHINE', 'Part 1');
  d.fade(end + 1.2, 0.6, 1);
  return d.plan(end + 1.8);
}

export default defineShort({
  id: 'homework-machine',
  title: 'The Homework Machine',
  speakers: SPEAKERS,
  lines: LINES,
  voiced: voiced as Voiced,
  plan,
  sets: { classroom: (q, p) => classroomSet(q, p.cues, 'algebra', CLASS, BOARD) },
  props: { machine },
  // the machine's lamps light while it runs (its cue, set in the plan)
  animate: (t, _dt, prop, p) => (prop('machine')?.userData.glow as ((v: number) => void) | undefined)?.(levelAt(p.cues.machine, t, 0.15)),
  poster: 9,
});
