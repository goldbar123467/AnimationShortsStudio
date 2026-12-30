import * as THREE from 'three';

/**
 * A story short's people: blocky avatars of six parts (head, torso, two arms, two legs) in hair or a hat (the chess
 * pieces' own: a pawn's ball, a crown, a tower, a mitre, a horse's hood), with a painted face that changes with the story and
 * moves its mouth through the words it says. Their acts are poses keyed in code (`ACTS`), blended as one gives way
 * to the next, with a walk laid over the legs and arms as they move. White pieces dress light, black pieces dark.
 */

export type HatKind = 'pawn' | 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'band' | 'hair' | 'puffs' | 'long' | 'bun' | 'party' | 'tiger' | 'antenna' | 'hood' | 'chef' | 'cap' | 'none';
/** What a character rides or flies with, shown only in its act (`GEAR_ACT`): a parachute, a rocket, a skateboard, shoes on fire. */
export type GearKind = 'chute' | 'rocket' | 'board' | 'fire' | 'mop';

export interface Look {
  skin: string;
  torso: string;
  trim: string;
  legs: string;
  shoes: string;
  hat: HatKind;
  hatColor: string;
  hatTrim: string;
  /** A gown over the legs (the queen). */
  skirt?: string;
  /** A cape down the back (the king). */
  cape?: string;
  beard?: string;
  /** Hats it can change to (a pawn's promotion, a crown), built hidden. */
  spare?: HatKind[];
  /** A number on the chest (a jersey) in place of the trim's stripe. */
  jersey?: string;
  /** A hero's emblem, painted on the chest (and the back of a cape) on a square canvas `size` across. */
  emblem?: (g: CanvasRenderingContext2D, size: number) => void;
  /** A basketball it dribbles, crosses over, holds and spins (`ballAt`), shown only in those acts. */
  ball?: boolean;
  /** A cast on the right leg, and crutches under both arms. */
  cast?: boolean;
  /** Glasses, in this frame color. */
  glasses?: string;
  /** A tiger suit's stripes and tail (the school's mascot). */
  stripes?: boolean;
  /** Gear it can ride or fly with, built hidden. */
  gear?: GearKind[];
}

/** Claude's mark: a burst of twelve uneven rays. */
export function burst(g: CanvasRenderingContext2D, size: number, color = '#d97757'): void {
  g.save();
  g.translate(size / 2, size / 2);
  g.strokeStyle = color;
  g.lineCap = 'round';
  // each ray's own length and lean: drawn by hand, not by compass
  const rays = [1, 0.86, 0.97, 0.9, 1, 0.84, 0.95, 0.92, 0.99, 0.85, 0.96, 0.9];
  rays.forEach((r, i) => {
    const a = (i / rays.length) * Math.PI * 2 - Math.PI / 2 + (i % 2 ? 0.07 : -0.04);
    g.lineWidth = size * (i % 2 ? 0.08 : 0.095);
    g.beginPath();
    g.moveTo(Math.cos(a) * size * 0.05, Math.sin(a) * size * 0.05);
    g.lineTo(Math.cos(a) * size * 0.42 * r, Math.sin(a) * size * 0.42 * r);
    g.stroke();
  });
  g.restore();
}

const WHITE = '#f3efe4';
const BLUE = '#2a4fb8';
const IVORY = '#fbf8ef';
const NIGHT = '#2c3040';
const COAL = '#1f222b';
const ORANGE = '#ff6c0e';
const GOLD = '#f0c23c';

/**
 * Ready-made looks, by name. A short can name one of these or pass a `Look` of its own (`Director.actor`), so its
 * characters can be anyone: skin, clothes, hair or a hat, glasses, a jersey, a crown to change into.
 */
export const LOOKS: Record<string, Look> = {
  // the series' two heroes: Claude, and the sixth grader who works with him (before and after his cape)
  claude: { skin: '#e08a68', torso: '#fbf1e4', trim: '#c9673f', legs: '#c9673f', shoes: '#7a3a22', hat: 'none', hatColor: '#e08a68', hatTrim: '#e08a68', cape: '#b8502e', emblem: burst },
  sidekick: { skin: '#f0c9a8', torso: '#2a6fe0', trim: '#ffd24a', legs: '#2c3040', shoes: '#f6f6f6', hat: 'hair', hatColor: '#5a3a22', hatTrim: '#5a3a22', glasses: '#111111', jersey: '6' },
  sidekickHero: { skin: '#f0c9a8', torso: '#2a6fe0', trim: '#ffd24a', legs: '#2c3040', shoes: '#f6f6f6', hat: 'hair', hatColor: '#5a3a22', hatTrim: '#5a3a22', glasses: '#111111', jersey: '6', cape: '#d8342a' },
  // chess pieces: a pawn that can be promoted (its spare hats), the white and black pieces
  pawn: { skin: '#f1c7a1', torso: WHITE, trim: ORANGE, legs: BLUE, shoes: '#1b2a5e', hat: 'pawn', hatColor: IVORY, hatTrim: ORANGE, spare: ['queen', 'rook', 'bishop', 'knight'] },
  pawnMom: { skin: '#e2ad84', torso: '#f6e9ef', trim: '#e0569a', legs: BLUE, shoes: '#1b2a5e', hat: 'pawn', hatColor: IVORY, hatTrim: '#e0569a' },
  queen: { skin: '#b98260', torso: IVORY, trim: GOLD, legs: IVORY, shoes: '#c9a24a', hat: 'queen', hatColor: GOLD, hatTrim: '#ff4f6d', skirt: IVORY },
  rook: { skin: '#8a5a3c', torso: '#3b404d', trim: '#8a93a6', legs: COAL, shoes: '#111318', hat: 'rook', hatColor: '#6d7484', hatTrim: '#4f5563' },
  knight: { skin: '#eebc95', torso: NIGHT, trim: ORANGE, legs: COAL, shoes: '#111318', hat: 'knight', hatColor: '#6a4430', hatTrim: '#1a1210' },
  bishop: { skin: '#d79f78', torso: '#3a3352', trim: '#b99cff', legs: '#5a4f80', shoes: '#d9c8ff', hat: 'bishop', hatColor: '#4a4166', hatTrim: '#b99cff' },
  king: { skin: '#a8724e', torso: '#3c2a5a', trim: GOLD, legs: '#231a33', shoes: '#111318', hat: 'king', hatColor: GOLD, hatTrim: '#c81e3a', cape: '#b01c34', beard: '#e9e4dc' },
  pawnW: { skin: '#c88f68', torso: WHITE, trim: '#3fa7ff', legs: BLUE, shoes: '#1b2a5e', hat: 'pawn', hatColor: IVORY, hatTrim: '#3fa7ff' },
  pawnB: { skin: '#f0c9a8', torso: NIGHT, trim: ORANGE, legs: COAL, shoes: '#111318', hat: 'pawn', hatColor: '#2b2f3b', hatTrim: ORANGE },
  pawnB2: { skin: '#7c5238', torso: NIGHT, trim: '#5ad18a', legs: COAL, shoes: '#111318', hat: 'pawn', hatColor: '#2b2f3b', hatTrim: '#5ad18a' },
  // kids
  kid1: { skin: '#f0c9a8', torso: '#3a7d44', trim: '#ffffff', legs: '#2b4fb3', shoes: '#f6f6f6', hat: 'hair', hatColor: '#c9a26a', hatTrim: '#c9a26a' },
  kid2: { skin: '#7c5238', torso: '#ffb547', trim: '#1b2a5e', legs: '#3a3f4b', shoes: '#111318', hat: 'hair', hatColor: '#120c08', hatTrim: '#120c08' },
  kid3: { skin: '#e2ad84', torso: '#8a4fc0', trim: '#ffffff', legs: '#2c3040', shoes: '#f6f6f6', hat: 'hair', hatColor: '#5a2a1a', hatTrim: '#5a2a1a' },
  kid4: { skin: '#c88f68', torso: '#e04f6a', trim: '#ffffff', legs: '#2b4fb3', shoes: '#f6f6f6', hat: 'hair', hatColor: '#1e1410', hatTrim: '#1e1410' },
  kid5: { skin: '#e2ad84', torso: '#5ad18a', trim: '#1b2a5e', legs: '#c8b48a', shoes: '#111318', hat: 'puffs', hatColor: '#3a2414', hatTrim: '#ffd24a' },
  kid6: { skin: '#a8693f', torso: '#e0569a', trim: '#ffffff', legs: '#1b2a5e', shoes: '#f6f6f6', hat: 'long', hatColor: '#140d08', hatTrim: '#140d08' },
  kid7: { skin: '#6b4429', torso: '#d9a0ff', trim: '#ffffff', legs: '#2c3040', shoes: '#f6f6f6', hat: 'long', hatColor: '#0e0906', hatTrim: '#0e0906', spare: ['queen'] },
  kid8: { skin: '#8d5a3b', torso: '#5ad18a', trim: '#1b2a5e', legs: '#2b4fb3', shoes: '#f6f6f6', hat: 'puffs', hatColor: '#140d08', hatTrim: '#ffd24a' },
  kidGlasses: { skin: '#b98260', torso: '#2a6fe0', trim: '#ffffff', legs: '#3a3f4b', shoes: '#f6f6f6', hat: 'hair', hatColor: '#140d08', hatTrim: '#140d08', glasses: '#111111' },
  kidBand: { skin: '#7c5238', torso: '#d8342a', trim: '#ffffff', legs: '#1b2a5e', shoes: '#f6f6f6', hat: 'band', hatColor: '#ffffff', hatTrim: '#0e0906' },
  partyKid: { skin: '#6b4429', torso: '#e63b2e', trim: '#ffd24a', legs: '#c8b48a', shoes: '#f6f6f6', hat: 'party', hatColor: '#3fa7ff', hatTrim: '#ffd24a' },
  foodKid: { skin: '#e2ad84', torso: '#ffd24a', trim: '#d8342a', legs: '#2b4fb3', shoes: '#f6f6f6', hat: 'hair', hatColor: '#6b4a2e', hatTrim: '#6b4a2e' },
  orangeKid: { skin: '#7c5238', torso: '#ff8a1a', trim: '#ffffff', legs: '#c8b48a', shoes: '#111318', hat: 'hair', hatColor: '#0e0906', hatTrim: '#0e0906' },
  friend1: { skin: '#6b4429', torso: '#7fb2e6', trim: '#ffffff', legs: '#1b2a5e', shoes: '#ffffff', hat: 'hair', hatColor: '#140d08', hatTrim: '#140d08' },
  friend2: { skin: '#7c5238', torso: '#f2f2f2', trim: '#1b3a8a', legs: '#1b2a5e', shoes: '#ff6fae', hat: 'puffs', hatColor: '#140d08', hatTrim: '#ff6fae' },
  friend3: { skin: '#5a3822', torso: '#1b3a8a', trim: '#ff6c0e', legs: '#c8b48a', shoes: '#111111', hat: 'hair', hatColor: '#0e0906', hatTrim: '#0e0906' },
  // a class in uniform polos
  uni1: { skin: '#8d5a3b', torso: '#1b3a8a', trim: '#ffffff', legs: '#c8b48a', shoes: '#111318', hat: 'hair', hatColor: '#140d08', hatTrim: '#140d08' },
  uni2: { skin: '#e2ad84', torso: '#1b3a8a', trim: '#ffffff', legs: '#c8b48a', shoes: '#f6f6f6', hat: 'long', hatColor: '#6b4a2e', hatTrim: '#6b4a2e' },
  uni3: { skin: '#5a3a26', torso: '#1b3a8a', trim: '#ffffff', legs: '#c8b48a', shoes: '#111318', hat: 'puffs', hatColor: '#140d08', hatTrim: '#ffd24a' },
  uni4: { skin: '#c88f68', torso: '#1b3a8a', trim: '#ffffff', legs: '#c8b48a', shoes: '#f6f6f6', hat: 'hair', hatColor: '#2a1a12', hatTrim: '#2a1a12' },
  uni5: { skin: '#a8693f', torso: '#1b3a8a', trim: '#ffffff', legs: '#c8b48a', shoes: '#111318', hat: 'hair', hatColor: '#0e0906', hatTrim: '#0e0906', glasses: '#111111' },
  // sweaters and glasses
  sweater1: { skin: '#5a3a26', torso: '#2c3e6b', trim: '#ffffff', legs: '#6f6250', shoes: '#3b2a1e', hat: 'hair', hatColor: '#0e0906', hatTrim: '#0e0906', glasses: '#111111' },
  sweater2: { skin: '#8d5a3b', torso: '#7a7f8a', trim: '#f2d06b', legs: '#2c3040', shoes: '#111318', hat: 'hair', hatColor: '#140d08', hatTrim: '#140d08', glasses: '#3a3f4b' },
  sweater3: { skin: '#6b4429', torso: '#3a7d44', trim: '#ffffff', legs: '#2c3040', shoes: '#3b2a1e', hat: 'long', hatColor: '#0e0906', hatTrim: '#0e0906', glasses: '#5a2a1a' },
  // grown-ups
  teacher: { skin: '#efc8a5', torso: '#a9c7ea', trim: '#1b2a5e', legs: '#6f6250', shoes: '#3b2a1e', hat: 'hair', hatColor: '#6b4a2e', hatTrim: '#6b4a2e' },
  teacherGlasses: { skin: '#c88f68', torso: '#f7f7f2', trim: '#3fa7ff', legs: '#3a3f4b', shoes: '#111318', hat: 'hair', hatColor: '#2a1a12', hatTrim: '#2a1a12', glasses: '#3fa7ff' },
  teacherLongHair: { skin: '#f2d2b8', torso: '#2f8f8a', trim: '#ffffff', legs: '#2c3040', shoes: '#3b2a1e', hat: 'long', hatColor: '#ecd07a', hatTrim: '#ecd07a' },
  teacherBun: { skin: '#5a3a26', torso: '#b8322a', trim: '#ffd24a', legs: '#2c3040', shoes: '#111318', hat: 'bun', hatColor: '#140d08', hatTrim: '#140d08', glasses: '#2a1a12' },
  teacherBun2: { skin: '#8d5a3b', torso: '#6b2d5c', trim: '#f2d06b', legs: '#2c3040', shoes: '#111318', hat: 'bun', hatColor: '#1a120c', hatTrim: '#1a120c', glasses: '#2a1a12' },
  mathTeacher: { skin: '#d9a57d', torso: '#7a3b6e', trim: '#f2d06b', legs: '#2c3040', shoes: '#111318', hat: 'hair', hatColor: '#2a1a12', hatTrim: '#2a1a12', glasses: '#7a3b6e' },
  principal: { skin: '#f0c9a8', torso: '#1b2a5e', trim: '#ffd24a', legs: '#1b2a5e', shoes: '#111318', hat: 'long', hatColor: '#5a3a22', hatTrim: '#5a3a22' },
  lunchLady: { skin: '#c88f68', torso: '#f2f2f2', trim: '#ff9ac8', legs: '#2c3040', shoes: '#f6f6f6', hat: 'bun', hatColor: '#e9e4dc', hatTrim: '#e9e4dc' },
  mom: { skin: '#c88f68', torso: '#e0569a', trim: '#ffffff', legs: '#2c3040', shoes: '#3b2a1e', hat: 'long', hatColor: '#1e1410', hatTrim: '#1e1410' },
  dad: { skin: '#c88f68', torso: '#3a7d44', trim: '#ffffff', legs: '#3a3f4b', shoes: '#111318', hat: 'hair', hatColor: '#1e1410', hatTrim: '#1e1410', glasses: '#111111' },
  bigBro: { skin: '#c88f68', torso: '#2a6fe0', trim: '#ffd24a', legs: '#c8b48a', shoes: '#f6f6f6', hat: 'band', hatColor: '#ffffff', hatTrim: '#1e1410' },
  neighborDad: { skin: '#f0c9a8', torso: '#5a5f6a', trim: '#2c3040', legs: '#2c3040', shoes: '#111318', hat: 'hair', hatColor: '#6b4a2e', hatTrim: '#6b4a2e', glasses: '#111111' },
  neighborMom: { skin: '#f0c9a8', torso: '#5a5f6a', trim: '#2c3040', legs: '#2c3040', shoes: '#111318', hat: 'bun', hatColor: '#6b4a2e', hatTrim: '#6b4a2e', glasses: '#111111' },
  neighborKid: { skin: '#f0c9a8', torso: '#5a5f6a', trim: '#2c3040', legs: '#2c3040', shoes: '#111318', hat: 'hair', hatColor: '#6b4a2e', hatTrim: '#6b4a2e', glasses: '#111111' },
  partyKing: { skin: '#efc8a5', torso: '#a9c7ea', trim: '#1b2a5e', legs: '#6f6250', shoes: '#f6f6f6', hat: 'king', hatColor: '#f0c23c', hatTrim: '#c81e3a', cape: '#7b2ff7' },
  // sports: a jersey and a ball it dribbles (`ballAt`), a cast and crutches
  baller: { skin: '#8d5a3b', torso: '#e63b2e', trim: '#ffffff', legs: '#c92f25', shoes: '#f6f6f6', hat: 'band', hatColor: '#ffffff', hatTrim: '#2a1a12', jersey: '23', ball: true },
  ballerHurt: { skin: '#8d5a3b', torso: '#e63b2e', trim: '#ffffff', legs: '#c92f25', shoes: '#f6f6f6', hat: 'band', hatColor: '#ffffff', hatTrim: '#2a1a12', jersey: '23', ball: true, cast: true },
  hooper: { skin: '#e2ad84', torso: '#ff6c0e', trim: '#1a1210', legs: '#2c3040', shoes: '#111318', hat: 'hair', hatColor: '#5a3a22', hatTrim: '#5a3a22', ball: true },
  hooper2: { skin: '#8d5a3b', torso: '#e0569a', trim: '#ffffff', legs: '#1b2a5e', shoes: '#f6f6f6', hat: 'puffs', hatColor: '#140d08', hatTrim: '#ffd24a', ball: true },
  hooper3: { skin: '#c88f68', torso: '#3a7d44', trim: '#ffffff', legs: '#f6f6f6', shoes: '#111318', hat: 'hair', hatColor: '#1a120c', hatTrim: '#1a120c', jersey: '10', ball: true },
  jersey6: { skin: '#8d5a3b', torso: '#d8342a', trim: '#ffffff', legs: '#d8342a', shoes: '#f6f6f6', hat: 'band', hatColor: '#ffffff', hatTrim: '#140d08', jersey: '6' },
  jersey7: { skin: '#c88f68', torso: '#3a7d44', trim: '#ffffff', legs: '#3a7d44', shoes: '#f6f6f6', hat: 'hair', hatColor: '#140d08', hatTrim: '#140d08', jersey: '7' },
  // what they ride or fly with, in its act
  skater: { skin: '#7c5238', torso: '#1b3a8a', trim: '#ff6c0e', legs: '#c8b48a', shoes: '#e63b2e', hat: 'hair', hatColor: '#120c08', hatTrim: '#120c08', gear: ['board'] },
  parachuter: { skin: '#e2ad84', torso: '#3a7d44', trim: '#ffffff', legs: '#c8b48a', shoes: '#f6f6f6', hat: 'hair', hatColor: '#3a2414', hatTrim: '#3a2414', gear: ['chute'] },
  rocketKid: { skin: '#f0c9a8', torso: '#8a4fc0', trim: '#ffffff', legs: '#2c3040', shoes: '#f6f6f6', hat: 'long', hatColor: '#c9a26a', hatTrim: '#c9a26a', gear: ['rocket'] },
  fireKid: { skin: '#5a3a26', torso: '#7b2ff7', trim: '#ffd24a', legs: '#1b1b22', shoes: '#f6f6f6', hat: 'hair', hatColor: '#0e0906', hatTrim: '#0e0906', gear: ['fire'] },
  mopper: { skin: '#8d5a3b', torso: '#3a3f8a', trim: '#7fd0ff', legs: '#2c3040', shoes: '#f6f6f6', hat: 'hair', hatColor: '#140d08', hatTrim: '#140d08', gear: ['mop'] },
  // suits and costumes
  agent: { skin: '#7c5238', torso: '#14161c', trim: '#f6f6f6', legs: '#14161c', shoes: '#0b0c10', hat: 'hair', hatColor: '#0e0906', hatTrim: '#0e0906', glasses: '#050505' },
  tiger: { skin: '#e2ad84', torso: '#f08a24', trim: '#1a1210', legs: '#f08a24', shoes: '#1a1210', hat: 'tiger', hatColor: '#f08a24', hatTrim: '#1a1210', stripes: true, spare: ['hair'] },
  alien: { skin: '#7ad86a', torso: '#c9cdd4', trim: '#7b2ff7', legs: '#9aa3ad', shoes: '#5c646e', hat: 'antenna', hatColor: '#7ad86a', hatTrim: '#ff4af0' },
  alien2: { skin: '#9ad8ff', torso: '#c9cdd4', trim: '#5ad18a', legs: '#9aa3ad', shoes: '#5c646e', hat: 'antenna', hatColor: '#9ad8ff', hatTrim: '#ffd24a' },
  alien3: { skin: '#d9a0ff', torso: '#c9cdd4', trim: '#ff6c0e', legs: '#9aa3ad', shoes: '#5c646e', hat: 'antenna', hatColor: '#d9a0ff', hatTrim: '#7fffd4' },
  choirA: { skin: '#6b4429', torso: '#f3efe4', trim: '#d8342a', legs: '#f3efe4', shoes: '#111318', hat: 'hair', hatColor: '#0e0906', hatTrim: '#0e0906', skirt: '#f3efe4' },
  choirB: { skin: '#f0c9a8', torso: '#f3efe4', trim: '#d8342a', legs: '#f3efe4', shoes: '#111318', hat: 'long', hatColor: '#c9a26a', hatTrim: '#c9a26a', skirt: '#f3efe4' },
  choirC: { skin: '#b98260', torso: '#f3efe4', trim: '#d8342a', legs: '#f3efe4', shoes: '#111318', hat: 'puffs', hatColor: '#140d08', hatTrim: '#d8342a', skirt: '#f3efe4' },
  angel: { skin: '#e2ad84', torso: '#fff6d0', trim: '#f0c23c', legs: '#fff6d0', shoes: '#f0c23c', hat: 'long', hatColor: '#f6e7b0', hatTrim: '#f6e7b0', skirt: '#fff0b8' },
  // in a video game: a classic skin, a bot, a rival, a plain gray beginner
  ogSkin: { skin: '#e2ad84', torso: '#1b1b22', trim: '#f0c23c', legs: '#1b1b22', shoes: '#f0c23c', hat: 'band', hatColor: '#f0c23c', hatTrim: '#140d08' },
  bot: { skin: '#9aa3ad', torso: '#5c646e', trim: '#3fa7ff', legs: '#3a3f4b', shoes: '#2c3040', hat: 'none', hatColor: '#9aa3ad', hatTrim: '#9aa3ad' },
  rival: { skin: '#c88f68', torso: '#d8342a', trim: '#1b1b22', legs: '#1b1b22', shoes: '#f6f6f6', hat: 'hair', hatColor: '#d8342a', hatTrim: '#d8342a' },
  noob: { skin: '#d9d9d9', torso: '#bdbdbd', trim: '#bdbdbd', legs: '#9a9a9a', shoes: '#8a8a8a', hat: 'none', hatColor: '#d9d9d9', hatTrim: '#d9d9d9' },
  // townsfolk
  townA: { skin: '#e2ad84', torso: '#5ad18a', trim: '#ffffff', legs: '#3a3f4b', shoes: '#3b2a1e', hat: 'long', hatColor: '#3a2414', hatTrim: '#3a2414' },
  townB: { skin: '#8d5a3b', torso: '#ff9ac8', trim: '#ffffff', legs: '#2c3040', shoes: '#111318', hat: 'bun', hatColor: '#1a120c', hatTrim: '#1a120c' },
  townC: { skin: '#f0c9a8', torso: '#ffb547', trim: '#1b2a5e', legs: '#6f6250', shoes: '#3b2a1e', hat: 'hair', hatColor: '#9a8a74', hatTrim: '#9a8a74', glasses: '#3a3f4b' },
  townD: { skin: '#c88f68', torso: '#3a7d44', trim: '#ffd24a', legs: '#1b2a5e', shoes: '#f6f6f6', hat: 'band', hatColor: '#ffffff', hatTrim: '#2a1a12' },
};

// ---- the body's measures (scale 1): legs, torso, head, arms

const LEG = { w: 0.25, h: 0.72, d: 0.27 };
const TORSO = { w: 0.58, h: 0.66, d: 0.3 };
const HEAD = { w: 0.48, h: 0.44, d: 0.42 };
const ARM = { w: 0.22, h: 0.64, d: 0.25 };
/** A hand's middle in its arm's own space (the arm hangs from the shoulder along -y): where a held thing goes. */
export const HAND_Y = -ARM.h + 0.12;
const HIP_Y = LEG.h;
const SHOULDER_Y = HIP_Y + TORSO.h - 0.06;
const NECK_Y = HIP_Y + TORSO.h;

// ---- poses

export type J3 = [number, number, number];
export interface Pose {
  /** Lift off the ground, m; lean forward (+) or back (−); tip to the side; turn (a spin). */
  y: number;
  lean: number;
  side: number;
  turn: number;
  head: J3;
  armL: J3;
  armR: J3;
  legL: number;
  legR: number;
  /** Squash on a landing: 1 is none. */
  sq: number;
}

export const rest = (): Pose => ({ y: 0, lean: 0, side: 0, turn: 0, head: [0, 0, 0], armL: [0, 0, 0.05], armR: [0, 0, -0.05], legL: 0, legR: 0, sq: 1 });

type ActFn = (u: number, t: number) => Partial<Pose>;
const s = Math.sin;
const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

/**
 * The acts: a pose from the seconds since it began (`u`) and the film's time (`t`, for loops that should not restart).
 * Arms: x forward is negative; z out to the side is positive for the left arm, negative for the right.
 */
export const ACTS: Record<string, ActFn> = {
  idle: (_u, t) => ({ y: 0.006 * s(t * 2.2), head: [0.03 * s(t * 1.7), 0.05 * s(t * 0.6), 0], armL: [0, 0, 0.07], armR: [0, 0, -0.07] }),
  talk: (_u, t) => ({ head: [0.05 * s(t * 7), 0.08 * s(t * 1.3), 0.03 * s(t * 2.1)], armR: [-0.6 - 0.2 * s(t * 4.2), 0, -0.18], armL: [-0.12, 0, 0.1] }),
  talk2: (_u, t) => ({ head: [0.05 * s(t * 6), 0.1 * s(t * 1.1), 0], armR: [-0.7 - 0.2 * s(t * 3.7), 0, -0.3], armL: [-0.7 - 0.2 * s(t * 3.7 + 1.5), 0, 0.3] }),
  point: (_u, t) => ({ armR: [-1.5, 0, 0.05 + 0.03 * s(t * 9)], armL: [0, 0, 0.08], head: [0.02, 0, 0] }),
  pointLaugh: (_u, t) => ({ armR: [-1.4, 0, 0.05], armL: [-0.75, 0, 0.38], lean: -0.1 + 0.03 * s(t * 16), y: Math.abs(s(t * 16)) * 0.03, head: [-0.22, 0, 0] }),
  laugh: (_u, t) => ({ armL: [-0.75, 0, 0.38], armR: [-0.75, 0, -0.38], lean: -0.13 + 0.035 * s(t * 16), y: Math.abs(s(t * 16)) * 0.035, head: [-0.28, 0, 0] }),
  sad: () => ({ head: [0.42, 0, 0.06], lean: 0.08, armL: [0.06, 0, 0.0], armR: [0.06, 0, 0.0], y: -0.01 }),
  shock: (u) => ({ y: u < 0.42 ? s((u / 0.42) * Math.PI) * 0.24 : 0, armL: [-0.2, 0, 2.5 * ease(u / 0.15)], armR: [-0.2, 0, -2.5 * ease(u / 0.15)], lean: -0.12, head: [-0.18, 0, 0], sq: u > 0.42 && u < 0.6 ? 0.88 : 1 }),
  gasp: (u) => ({ armL: [-2.3 * ease(u / 0.15), 0.2, 0.25], armR: [-2.3 * ease(u / 0.15), -0.2, -0.25], lean: -0.08, head: [-0.12, 0, 0] }),
  shrug: (u) => ({ armL: [-0.35, 0, 0.8], armR: [-0.35, 0, -0.8], head: [0, 0, 0.2], y: u < 0.25 ? s((u / 0.25) * Math.PI) * 0.05 : 0 }),
  confused: (_u, t) => ({ head: [0, 0, 0.3 + 0.04 * s(t * 3)], armR: [-2.75, 0, -0.32 + 0.14 * s(t * 15)], armL: [0, 0, 0.08] }),
  lookAround: (_u, t) => ({ head: [0, 0.65 * s(t * 2.8), 0.12], armL: [-0.25, 0, 0.42], armR: [-0.25, 0, -0.42] }),
  hop: () => ({ armL: [-0.3, 0, 1.7], armR: [-0.3, 0, -1.7], legL: -0.55, legR: 0.35, head: [-0.12, 0, 0] }),
  land: (u) => ({ sq: u < 0.16 ? 0.84 + u : 1, armL: [0, 0, 0.5 * (1 - ease(u / 0.3))], armR: [0, 0, -0.5 * (1 - ease(u / 0.3))] }),
  spin: (u) => ({ turn: Math.PI * 4 * ease(u / 1.5), armL: [0, 0, 1.35], armR: [0, 0, -1.35], y: 0.18 * s(Math.min(1, u / 1.5) * Math.PI) }),
  celebrate: (_u, t) => ({ armL: [-0.1, 0, 2.75 + 0.25 * s(t * 10)], armR: [-0.1, 0, -2.75 - 0.25 * s(t * 10 + 1)], y: Math.abs(s(t * 8)) * 0.12, head: [-0.18, 0, 0] }),
  wave: (_u, t) => ({ armR: [-0.2, 0, -2.6 - 0.3 * s(t * 9)], armL: [0, 0, 0.08], head: [0, 0, 0.08] }),
  determined: (_u, t) => ({ lean: 0.06, head: [0.05, 0, 0], armL: [-0.3, 0, 0.14], armR: [-0.3, 0, -0.14], y: 0.004 * s(t * 3) }),
  deadpan: () => ({}),
  royal: (_u, t) => ({ armL: [0.3, 0, 0.12], armR: [0.3, 0, -0.12], head: [-0.1, 0.04 * s(t * 0.7), 0], lean: -0.05 }),
  stern: (_u, t) => ({ armL: [-0.15, 0, 0.35], armR: [-0.15, 0, -0.35], head: [0.06, 0, 0], lean: 0.04 + 0.01 * s(t * 2) }),
  lean: (_u, t) => ({ lean: 0.12, head: [0.32, 0, 0.05], armR: [-0.95 - 0.04 * s(t * 2), 0.1, -0.15], armL: [-0.25, 0, 0.1] }),
  slide: (_u, t) => ({ lean: -0.26, armL: [-0.4, 0, 1.9 + 0.45 * s(t * 13)], armR: [-0.4, 0, -1.9 - 0.45 * s(t * 13 + 2)], legL: -0.45, legR: 0.25, head: [-0.2, 0, 0.12 * s(t * 9)] }),
  tumble: (u) => ({ lean: -u * 10, armL: [0, 0, 2], armR: [0, 0, -2], legL: -0.5, legR: 0.5, y: 0.9 }),
  legsUp: (_u, t) => ({ lean: Math.PI, y: 2.75, legL: 0.35 * s(t * 11), legR: -0.35 * s(t * 11), armL: [0, 0, 0.2], armR: [0, 0, -0.2] }),
  zoom: (_u, t) => ({ lean: -0.16, armR: [-0.2, 0, -2.6 - 0.3 * s(t * 10)], armL: [0.35, 0, 0.35], head: [-0.1, 0, 0] }),
  lookUp: (_u, t) => ({ head: [-0.42, 0, 0], armL: [-0.2, 0, 0.45 + 0.05 * s(t * 3)], armR: [-0.2, 0, -0.45 - 0.05 * s(t * 3)] }),
  stomp: (_u, t) => ({ lean: 0.1, armL: [-0.3, 0, 0.25], armR: [-0.3, 0, -0.25], head: [0.08, 0.05 * s(t * 3), 0] }),
  welcome: (_u, t) => ({ armR: [-1.2, -0.6, -0.9], armL: [-0.5, 0, 0.3 + 0.05 * s(t * 3)], head: [0, -0.25, 0.1] }),
  flex: (_u, t) => ({ armL: [0, 0, 2.2 + 0.08 * s(t * 6)], armR: [0, 0, -2.2 - 0.08 * s(t * 6)], lean: -0.04, head: [-0.12, 0, 0] }),
  // basketball: the right hand pumps with each bounce (`DRIBBLE` s); a crossover sends it hand to hand
  dribble: (u) => ({ lean: 0.12, y: -0.03, armR: [-0.55 - 0.28 * Math.cos(2 * Math.PI * ((u / DRIBBLE) % 1)), 0, -0.1], armL: [-0.4, 0, 0.28], head: [0.08, 0, 0] }),
  crossover: (u) => {
    const k = ease(u / CROSS);
    return { lean: 0.2, y: -0.06, side: 0.12 - 0.24 * k, armR: [-0.75 + 0.45 * k, 0, -0.25], armL: [-0.3 - 0.45 * k, 0, 0.25], head: [0.1, 0.2 - 0.4 * k, 0] };
  },
  crossback: (u) => {
    const k = ease(u / CROSS);
    return { lean: 0.2, y: -0.06, side: -0.12 + 0.24 * k, armL: [-0.75 + 0.45 * k, 0, 0.25], armR: [-0.3 - 0.45 * k, 0, -0.25], head: [0.1, -0.2 + 0.4 * k, 0] };
  },
  hold: () => ({ armL: [-1.1, -0.3, 0.1], armR: [-1.1, 0.3, -0.1], head: [0.04, 0, 0] }),
  dunk: () => ({ armL: [-2.95, 0, 0.12], armR: [-2.95, 0, -0.12], legL: -0.55, legR: 0.3, head: [-0.25, 0, 0] }),
  // flat on his back, dizzy
  fall: (u) => ({ lean: -1.5 * ease(u / 0.22), y: 0.16 * ease(u / 0.22), armL: [0, 0, 1.25], armR: [0, 0, -1.25], legL: -0.35, legR: 0.15, head: [0.1, 0.35 * s(u * 7), 0] }),
  // sitting on a stool (legs out in front), hands on the table
  // a resting hand lies on the desk top in front at -1.17 (at -1.05 it went through): every seated pose's resting arm
  sit: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.17, 0, 0.06], armR: [-1.17, 0, -0.06], head: [0.18 + 0.03 * s(t * 1.3), 0.05 * s(t * 0.7), 0] }),
  sitThink: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.17, 0, 0.06], armR: [-2.35, 0.35, -0.3], head: [0.1, 0, 0.18 + 0.04 * s(t * 2)] }),
  sitTalk: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.17, 0, 0.06], armR: [-1.4 - 0.2 * s(t * 4), 0, -0.25], head: [0.05 * s(t * 7), 0.1 * s(t * 1.3), 0] }),
  // a piece slammed down: the hand up, then down hard
  slam: (u) => ({ y: SIT_Y + (u > 0.2 && u < 0.32 ? 0.04 : 0), legL: -1.45, legR: -1.45, armL: [-1.05, 0, 0.06], armR: [u < 0.2 ? -1.05 - 1.6 * ease(u / 0.2) : -2.65 + 1.75 * ease((u - 0.2) / 0.08), 0, -0.08], head: [0.25, 0, 0] }),
  sitShock: (u) => ({ y: SIT_Y + (u < 0.3 ? s((u / 0.3) * Math.PI) * 0.12 : 0), legL: -1.45, legR: -1.45, armL: [-0.3, 0, 2.3 * ease(u / 0.12)], armR: [-0.3, 0, -2.3 * ease(u / 0.12)], lean: -0.16, head: [-0.22, 0, 0] }),
  // on crutches: the cast leg held up off the ground
  crutch: (_u, t) => ({ armL: [0.05, 0, 0.32], armR: [0.05, 0, -0.32], lean: 0.05, legR: -0.3, y: 0.02 + 0.012 * s(t * 2) }),
  crutchSad: () => ({ armL: [0.05, 0, 0.32], armR: [0.05, 0, -0.32], lean: 0.1, legR: -0.3, head: [0.42, 0, 0.06], y: 0.01 }),
  crutchCheer: (_u, t) => ({ armL: [-0.1, 0, 2.7 + 0.25 * s(t * 10)], armR: [0.05, 0, -0.32], legR: -0.3, y: 0.03 + Math.abs(s(t * 8)) * 0.06, head: [-0.18, 0, 0] }),
  // the ball spun on a raised finger
  // at a school desk: writing fast, asleep on it (still writing), the test held up
  scribble: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, lean: 0.12, armL: [-1.1, 0, 0.12], armR: [-1.25 + 0.12 * s(t * 38), 0.25 * s(t * 31), -0.12], head: [0.4, 0.06 * s(t * 9), 0] }),
  sleepWrite: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, lean: 0.38, armL: [-1.55, 0.4, 0.35], armR: [-1.15 + 0.1 * s(t * 34), 0.2 * s(t * 27), -0.1], head: [0.7, 0, 0.35 + 0.03 * s(t * 1.5)] }),
  paperUp: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.95, -0.3, 0.12], armR: [-1.95, 0.3, -0.12], head: [0.05, 0.03 * s(t * 2), 0] }),
  sitStill: () => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.17, 0, 0.06], armR: [-1.17, 0, -0.06] }),
  sitSweat: (_u, t) => ({ y: SIT_Y + 0.006 * s(t * 47), legL: -1.45, legR: -1.45, armL: [-1.17, 0, 0.06], armR: [-2.25, 0.35, -0.3], head: [0.12 + 0.02 * s(t * 41), 0, 0.1] }),
  sitClap: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.3, 0, 0.3 + 0.28 * Math.abs(s(t * 9))], armR: [-1.3, 0, -0.3 - 0.28 * Math.abs(s(t * 9))], head: [-0.1, 0, 0] }),
  clap: (_u, t) => ({ armL: [-1.3, 0, 0.32 + 0.3 * Math.abs(s(t * 9))], armR: [-1.3, 0, -0.32 - 0.3 * Math.abs(s(t * 9))], head: [-0.1, 0, 0], y: Math.abs(s(t * 9)) * 0.02 }),
  // the mascot: claws up and a roar; the head lifted off, then held
  roar: (u, t) => ({ lean: 0.18 - 0.1 * ease(u / 0.3), armL: [-1.7, 0, 0.95 + 0.1 * s(t * 20)], armR: [-1.7, 0, -0.95 - 0.1 * s(t * 20)], head: [-0.25, 0, 0], y: 0.03 * Math.abs(s(t * 20)) }),
  liftHead: (u) => ({ armL: [-2.9 * ease(u / 0.35), 0, 0.25], armR: [-2.9 * ease(u / 0.35), 0, -0.25], head: [0.05, 0, 0] }),
  holdHead: (_u, t) => ({ armL: [-1.0, -0.35, 0.1], armR: [-1.0, 0.35, -0.1], head: [0.02 * s(t * 2), 0.08 * s(t * 0.9), 0.06] }),
  // the six seven: palms up, the hands bouncing up and down by turns, the head going with them
  sixSeven: (_u, t) => ({ armL: [-1.25 + 0.38 * s(t * 10), 0, 0.22], armR: [-1.25 - 0.38 * s(t * 10), 0, -0.22], head: [0.02, 0, 0.12 * s(t * 5)], y: Math.abs(s(t * 10)) * 0.02, side: 0.04 * s(t * 5) }),
  // in trouble: arms stiff at the sides, very still
  freeze: () => ({ armL: [0, 0, 0.02], armR: [0, 0, -0.02], head: [0.05, 0, 0], y: 0.01 }),
  // at a desk: a book held open, typing on a laptop
  read: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, lean: 0.08, armL: [-1.25, 0, 0.2], armR: [-1.25 + 0.12 * Math.max(0, s(t * 3)), 0, -0.2], head: [0.35, 0.08 * s(t * 1.2), 0] }),
  type: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, lean: 0.1, armL: [-1.12 + 0.07 * s(t * 30), 0, 0.12], armR: [-1.12 + 0.07 * s(t * 30 + 1.7), 0, -0.12], head: [0.18, 0.05 * s(t * 4), 0] }),
  nod: (_u, t) => ({ head: [0.2 + 0.18 * s(t * 5), 0, 0], armL: [0, 0, 0.08], armR: [0, 0, -0.08] }),
  // the six seven in a seat; looking round the room from a seat; shrinking under a teacher's look
  sitSix: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.3 + 0.38 * s(t * 10), 0, 0.22], armR: [-1.3 - 0.38 * s(t * 10), 0, -0.22], head: [0.02, 0, 0.12 * s(t * 5)], side: 0.04 * s(t * 5) }),
  sitLook: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.17, 0, 0.06], armR: [-1.17, 0, -0.06], head: [0.05, 0.55 * s(t * 2.6), 0] }),
  shrink: (u, t) => ({ y: SIT_Y - 0.05 * ease(u / 0.3), legL: -1.45, legR: -1.45, lean: -0.08, armL: [-0.35, 0, 0.02], armR: [-0.35, 0, -0.02], head: [0.22, 0, 0.004 * s(t * 50)], sq: 1 - 0.1 * ease(u / 0.3) }),
  // at the board, writing; leaning over a desk (the frame mog)
  write: (_u, t) => ({ armR: [-2.35 + 0.12 * s(t * 7), 0.18 * s(t * 5), -0.25], armL: [0, 0, 0.1], head: [-0.08, 0, 0] }),
  mog: (u, t) => ({ lean: 0.32 * ease(u / 0.4), armL: [-1.25 * ease(u / 0.4), 0, 0.22], armR: [-1.25 * ease(u / 0.4), 0, -0.22], head: [-0.22 * ease(u / 0.4), 0, 0.02 * s(t * 1.3)] }),
  // the class clown's dance; laughing in a seat; mewing (a hand tracing the jaw, chin up)
  clown: (_u, t) => ({ armL: [-0.3, 0, 1.5 + 0.8 * s(t * 8)], armR: [-0.3, 0, -1.5 - 0.8 * s(t * 8 + Math.PI)], y: Math.abs(s(t * 8)) * 0.08, side: 0.15 * s(t * 4), head: [0, 0.4 * s(t * 4), 0.3 * s(t * 8)], legL: 0.3 * s(t * 8), legR: -0.3 * s(t * 8) }),
  sitLaugh: (_u, t) => ({ y: SIT_Y + Math.abs(s(t * 16)) * 0.02, legL: -1.45, legR: -1.45, armL: [-0.9, 0, 0.45], armR: [-0.9, 0, -0.45], lean: -0.15 + 0.04 * s(t * 16), head: [-0.28, 0, 0.05 * s(t * 8)] }),
  mew: (_u, t) => ({ armR: [-1.83 + 0.06 * s(t * 3), 0, 0.74 + 0.1 * s(t * 3)], armL: [0, 0, 0.08], head: [-0.22, 0.15, 0], lean: -0.03 }),
  // the head turned all the way round (the body stays put); hussing on your feet (fists pumping); singing in a choir;
  // coming down from the sky (arms open); a crown held up and set down
  owl: (u) => ({ head: [0, Math.PI * ease(u / 0.45), 0], armL: [0, 0, 0.06], armR: [0, 0, -0.06] }),
  hussStand: (_u, t) => ({ lean: 0.08, armL: [-1.4 + 0.5 * s(t * 12), 0, 0.15], armR: [-1.4 - 0.5 * s(t * 12), 0, -0.15], head: [0.1 + 0.08 * s(t * 12), 0, 0] }),
  sing: (_u, t) => ({ armL: [-1.0, -0.35, 0.12], armR: [-1.0, 0.35, -0.12], head: [-0.12, 0, 0.08 * s(t * 2)], y: 0.01 * s(t * 2) }),
  descend: (_u, t) => ({ armL: [-0.3, 0, 1.15 + 0.05 * s(t * 2)], armR: [-0.3, 0, -1.15 - 0.05 * s(t * 2)], head: [0.12, 0, 0], legL: 0.05, legR: -0.05 }),
  crown: (u) => ({ armL: [-2.2 + 0.5 * ease((u - 0.6) / 0.5), 0.2, 0.3], armR: [-2.2 + 0.5 * ease((u - 0.6) / 0.5), -0.2, -0.3], head: [0.05, 0, 0] }),
  // on a sofa with a game controller (thumbs going); in bed on the back, and tossing; riding a coaster, arms up
  gaming: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, lean: 0.12, armL: [-1.25, 0.25, 0.12 + 0.03 * s(t * 23)], armR: [-1.25, -0.25, -0.12 - 0.03 * s(t * 19)], head: [0.12, 0.04 * s(t * 3), 0] }),
  lie: (_u, t) => ({ lean: -Math.PI / 2, y: 0.18, armL: [0, 0, 0.12], armR: [0, 0, -0.12], head: [-0.05, 0.05 * s(t * 0.7), 0] }),
  restless: (_u, t) => ({ lean: -Math.PI / 2, y: 0.18, side: 0.45 * s(t * 2.4), armL: [-0.6 - 0.5 * s(t * 3), 0, 0.4], armR: [-0.4 + 0.5 * s(t * 3.3), 0, -0.4], legL: -0.3 * Math.abs(s(t * 2.7)), legR: -0.3 * Math.abs(s(t * 3.1)), head: [0, 0.3 * s(t * 2.4), 0] }),
  rideUp: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-0.2, 0, 2.6 + 0.2 * s(t * 9)], armR: [-0.2, 0, -2.6 - 0.2 * s(t * 9 + 1)], head: [-0.2, 0, 0.1 * s(t * 5)] }),
  // curling at the weights (arms by turns); eating, a fork to the mouth
  lift: (_u, t) => ({ armL: [-0.3 - 1.7 * Math.max(0, s(t * 4)), 0, 0.12], armR: [-0.3 - 1.7 * Math.max(0, -s(t * 4)), 0, -0.12], lean: -0.03, head: [0.05, 0, 0] }),
  eat: (_u, t) => ({ armR: [-1.4 - 0.9 * Math.max(0, s(t * 3)), 0.3, -0.35], armL: [-0.9, 0, 0.2], head: [0.15 - 0.1 * Math.max(0, s(t * 3)), 0, 0] }),
  // hanging from a zipline's handle
  hang: (_u, t) => ({ armL: [-0.05, 0, 2.95], armR: [-0.05, 0, -2.95], legL: -0.25 + 0.1 * s(t * 4), legR: -0.15 + 0.1 * s(t * 4), lean: -0.06, head: [-0.12, 0, 0] }),
  // flying in: under a parachute (arms up on the lines, legs swinging), riding a rocket, on a skateboard
  chute: (_u, t) => ({ armL: [-0.15, 0, 2.55], armR: [-0.15, 0, -2.55], legL: 0.18 * s(t * 3), legR: -0.18 * s(t * 3), head: [-0.1, 0, 0] }),
  ride: (_u, t) => ({ y: 0.14, lean: 0.16, legL: -0.55, legR: -0.55, armL: [-1.15, 0, 0.2], armR: [-1.15, 0, -0.2], head: [-0.15, 0, 0.05 * s(t * 20)] }),
  skate: (_u, t) => ({ y: 0.12, lean: 0.05, side: 0.06 * s(t * 2.4), legL: -0.14, legR: 0.14, armL: [-0.25, 0, 1.05 + 0.12 * s(t * 2.4)], armR: [-0.25, 0, -1.05 + 0.12 * s(t * 2.4)], head: [-0.05, 0, 0] }),
  sitNod: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armL: [-1.17, 0, 0.06], armR: [-1.17, 0, -0.06], head: [0.18 + 0.16 * s(t * 5), 0, 0] }),
  spinBall: (_u, t) => ({ armR: [-0.15, 0, -2.85], armL: [0.05, 0, 0.32], legR: -0.3, head: [-0.08, -0.15, 0.12 + 0.03 * s(t * 3)], y: 0.02 }),
  // the street: sprinting (arms pumping), on fire, up a wall (the body level, feet on the wall), push-ups (the
  // arms splaying to sink the chest), a backflip (turned about the feet, lifted to keep the middle up), a slide on the
  // knees, tying a shoe, stuck upside down in a bin (legs kicking), clinging to a lamppost like a flag, a quick emote,
  // a staring contest, a faceplant, a dive head first
  sprint: (_u, t) => ({ lean: 0.32, armL: [-1.1 + 1.0 * s(t * 22), 0, 0.15], armR: [-1.1 - 1.0 * s(t * 22), 0, -0.15], head: [-0.22, 0, 0] }),
  sprintFire: (_u, t) => ({ lean: 0.38, armL: [-1.1 + 1.1 * s(t * 26), 0, 0.15], armR: [-1.1 - 1.1 * s(t * 26), 0, -0.15], head: [-0.26, 0, 0] }),
  wallRun: (_u, t) => ({ lean: -Math.PI / 2, legL: 0.9 * s(t * 20), legR: -0.9 * s(t * 20), armL: [-1.0 + 1.0 * s(t * 20), 0, 0.15], armR: [-1.0 - 1.0 * s(t * 20), 0, -0.15], head: [0.5, 0, 0] }),
  pushup: (_u, t) => {
    const k = 0.5 - 0.5 * Math.cos(t * 26);
    const L = 1.15 + 0.25 * k;
    const z = 0.57 + 0.65 * k;
    return { lean: L, armL: [-L, 0, z], armR: [-L, 0, -z], head: [-L * 0.75, 0, 0] };
  },
  flip: (u) => {
    const k = ease(Math.min(1, u / 0.7));
    const th = -2 * Math.PI * k;
    const up = s(Math.PI * k);
    return { lean: th, y: 0.85 * (1 - Math.cos(th)) + 0.9 * up, armL: [-0.4, 0, 1.0], armR: [-0.4, 0, -1.0], legL: -1.1 * up, legR: -1.1 * up, head: [0.3 * up, 0, 0] };
  },
  kneeSlide: (_u, t) => ({ lean: -0.55, y: -0.32, legL: -1.4, legR: -1.4, armL: [-0.3, 0, 1.5 + 0.1 * s(t * 9)], armR: [-0.3, 0, -1.5 - 0.1 * s(t * 9)], head: [-0.3, 0, 0] }),
  tie: (_u, t) => ({ lean: 1.05, armL: [-1.05 + 0.12 * s(t * 14), 0, 0.12], armR: [-1.05 - 0.12 * s(t * 14), 0, -0.12], head: [-0.6, 0, 0], legR: -0.35 }),
  stuck: (_u, t) => ({ lean: Math.PI, y: 1.97, legL: 0.45 * s(t * 13), legR: -0.45 * s(t * 13), armL: [0, 0, 0.02], armR: [0, 0, -0.02] }),
  cling: (_u, t) => ({ side: 1.45 + 0.06 * s(t * 9), armL: [0, 0, 2.9], armR: [0, 0, -2.9], legL: 0.45 * s(t * 15), legR: -0.45 * s(t * 15), head: [0, 0, -0.3] }),
  emote: (_u, t) => ({ armL: [-0.2, 0, 0.4 + 1.3 * Math.max(0, s(t * 9))], armR: [-0.2, 0, -0.4 - 1.3 * Math.max(0, -s(t * 9))], side: 0.12 * s(t * 9), y: 0.05 * Math.abs(s(t * 9)), head: [-0.05, 0.2 * s(t * 4.5), 0.1 * s(t * 9)], legL: 0.25 * s(t * 9), legR: -0.25 * s(t * 9) }),
  stare: (_u, t) => ({ lean: 0.14, head: [0.04, 0, 0.004 * s(t * 40)], armL: [0, 0, 0.05], armR: [0, 0, -0.05] }),
  faceplant: (u) => ({ lean: 1.5 * ease(u / 0.25), y: 0.14 * ease(u / 0.25), armL: [-2.7, 0, 0.35], armR: [-2.7, 0, -0.35], legL: 0.35, legR: 0.1, head: [-0.3, 0, 0] }),
  tpose: () => ({ armL: [0, 0, 1.57], armR: [0, 0, -1.57], head: [0, 0, 0] }),
  // The Cringe Rule: posing pretty (a hand under the chin, the head tipped, a sway); a fake cough in a seat (a fist to
  // the mouth, the body jolting); pointing from a seat; arms crossed; a bow
  pretty: (_u, t) => ({ armR: [-2.55, 0.5, -0.62], armL: [-2.55, -0.5, 0.62], head: [-0.05, 0.1, 0.26 + 0.04 * s(t * 3)], side: 0.06 * s(t * 3), y: 0.01 * s(t * 3) }),
  sitCough: (_u, t) => ({ y: SIT_Y + 0.02 * Math.abs(s(t * 14)), legL: -1.45, legR: -1.45, lean: 0.12 + 0.12 * Math.abs(s(t * 7)), armR: [-2.25, 0.4, -0.4], armL: [-1.17, 0, 0.06], head: [0.2 + 0.1 * Math.abs(s(t * 7)), 0, 0] }),
  sitPoint: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armR: [-1.6, 0, -0.05 + 0.03 * s(t * 9)], armL: [-1.17, 0, 0.06], head: [-0.05, 0, 0] }),
  crossed: (_u, t) => ({ armL: [-1.25, -0.9, 0.35], armR: [-1.15, 0.9, -0.35], head: [-0.08, 0.1 * s(t * 1.2), 0.12], lean: -0.04 }),
  // ripping a sheet in two at the chest, the halves flung out
  // leaning back in a seat, hands behind the head (no IXL for him)
  sitChill: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, lean: -0.18, armL: [-2.6, -0.4, 1.0], armR: [-2.6, 0.4, -1.0], head: [-0.15, 0.08 * s(t * 0.8), 0] }),
  rip: (u) => ({ armL: [-1.45, 0, 0.25 + 0.9 * ease(u / 0.25)], armR: [-1.45, 0, -0.25 - 0.9 * ease(u / 0.25)], head: [0.15, 0, 0], y: 0.05 * s(Math.min(1, u / 0.25) * Math.PI) }),
  sitRaise: (_u, t) => ({ y: SIT_Y, legL: -1.45, legR: -1.45, armR: [-3.0 + 0.05 * s(t * 6), 0, -0.15], armL: [-1.17, 0, 0.06], head: [-0.12, 0, 0] }),
  bow: (u) => ({ lean: 0.55 * ease(u / 0.35), armL: [0.2, 0, 0.1], armR: [-0.9 * ease(u / 0.35), 0.4, -0.5], head: [0.25, 0, 0] }),
  // mopping: both hands on the handle low in front, the body (and the mop, `setGear`) swinging side to side
  mop: (_u, t) => ({ turn: 0.45 * s(t * 4), lean: 0.15, armL: [-0.75, 0, 0.12], armR: [-0.55, 0, -0.12], head: [0.25, 0, 0] }),
  // towing something huge on a rope over the shoulder: leaning into it, both hands on the rope by the ear
  tow: (_u, t) => ({ lean: 0.34 + 0.04 * s(t * 7), armR: [-2.35, 0.35, 0.12], armL: [-1.75, -0.75, -0.1], head: [-0.24, 0, 0.03 * s(t * 7)] }),
  // a phone held up in the left hand to take a picture; two hands pinching something smaller; standing as thin as they
  // can behind a post; both arms up for something too high to reach
  photo: () => ({ armL: [-1.95, -0.25, 0.3], armR: [0, 0, -0.08], head: [0, 0.06, 0.1] }),
  pinch: (u) => ({ armL: [-1.35, -0.55 + 0.4 * ease(1 - u / 0.5), 0.15], armR: [-1.35, 0.55 - 0.4 * ease(1 - u / 0.5), -0.15], lean: 0.05, head: [0.04, 0, 0] }),
  thin: (_u, t) => ({ armL: [0, 0, -0.08], armR: [0, 0, 0.08], head: [0, 0, 0.012 * s(t * 34)], y: 0.02, sq: 1.05 }),
  reach: (_u, t) => ({ armL: [-2.5 + 0.12 * s(t * 8), 0, 0.3], armR: [-2.5 - 0.12 * s(t * 8), 0, -0.3], head: [-0.3, 0, 0], y: 0.05 * Math.abs(s(t * 6)) }),
  dive: (u) => ({ lean: 2.6 * ease(u / 0.3), armL: [-2.9, 0, 0.15], armR: [-2.9, 0, -0.15], legL: 0.2, legR: 0.2 }),
};

/** The pose for an act `u` s in. */
export function actPose(act: string, u: number, t: number): Pose {
  return { ...rest(), ...(ACTS[act] ?? ACTS.idle)(u, t) };
}

const mix3 = (a: J3, b: J3, k: number): J3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export function blend(a: Pose, b: Pose, k: number): Pose {
  const m = (x: number, y: number) => x + (y - x) * k;
  return { y: m(a.y, b.y), lean: m(a.lean, b.lean), side: m(a.side, b.side), turn: k < 1 ? b.turn * k : b.turn, head: mix3(a.head, b.head, k), armL: mix3(a.armL, b.armL, k), armR: mix3(a.armR, b.armR, k), legL: m(a.legL, b.legL), legR: m(a.legR, b.legR), sq: m(a.sq, b.sq) };
}

/** A walk laid over a pose: legs and arms swinging by `phase`, as much as `k` (0 standing, 1 walking). */
export function walkOver(p: Pose, phase: number, k: number, armsFree: boolean): Pose {
  if (k <= 0.001) return p;
  const sw = s(phase);
  const q = { ...p, legL: p.legL + sw * 0.6 * k, legR: p.legR - sw * 0.6 * k, y: p.y + Math.abs(s(phase)) * 0.045 * k };
  if (armsFree) {
    q.armL = [p.armL[0] - sw * 0.5 * k, p.armL[1], p.armL[2]];
    q.armR = [p.armR[0] + sw * 0.5 * k, p.armR[1], p.armR[2]];
  }
  return q;
}

/** Acts whose arms keep their pose through a walk. */
export const ARMS_HELD = new Set(['sitChill', 'rip', 'sitRaise', 'pretty', 'sitCough', 'sitPoint', 'crossed', 'bow', 'mop', 'tow', 'photo', 'pinch', 'reach', 'tpose', 'sprint', 'sprintFire', 'wallRun', 'pushup', 'flip', 'kneeSlide', 'tie', 'stuck', 'cling', 'emote', 'stare', 'faceplant', 'dive', 'sixSeven', 'freeze', 'mog', 'write', 'chute', 'ride', 'skate', 'hang', 'clown', 'mew', 'owl', 'hussStand', 'sing', 'descend', 'crown', 'rideUp', 'lift', 'eat', 'clap', 'roar', 'liftHead', 'holdHead', 'point', 'pointLaugh', 'laugh', 'zoom', 'slide', 'celebrate', 'wave', 'confused', 'gasp', 'flex', 'tumble', 'hop', 'shock', 'royal', 'dribble', 'crossover', 'crossback', 'hold', 'dunk', 'crutch', 'crutchCheer']);

/** A bounce's length in a dribble, and a crossover's, s; how far a seat lowers the body, m. */
export const DRIBBLE = 0.5;
export const CROSS = 0.45;
const SIT_Y = -0.22;

/**
 * Where the ball is for an act `u` s in, in the rig's own space (its right is −x, its front +z), or null where the
 * ball is not shown: it bounces from the hand to the floor in a dribble (|cos|: fast at the floor, slow at the top),
 * crosses hand to hand in a crossover, sits at the chest, over the head in a dunk, and spins on a raised finger.
 */
export function ballAt(act: string, u: number): [number, number, number] | null {
  const floor = 0.13;
  if (act === 'dribble') return [-0.42, floor + 0.62 * Math.abs(Math.cos(Math.PI * ((u / DRIBBLE) % 1))), 0.3];
  if (act === 'crossover' || act === 'crossback') {
    const k = Math.min(1, u / CROSS);
    const x = 0.42 * (act === 'crossover' ? 2 * k - 1 : 1 - 2 * k);
    return [x, floor + 0.6 * Math.abs(Math.cos(Math.PI * k)), 0.34];
  }
  if (act === 'hold') return [0, 1.0, 0.34];
  if (act === 'dunk') return [0, 2.12, 0.12];
  if (act === 'spinBall') return [-0.6, 2.12, 0.02];
  return null;
}

// ---- faces

export type Face = 'happy' | 'sad' | 'shock' | 'smug' | 'angry' | 'determined' | 'confused' | 'laugh' | 'deadpan' | 'wow' | 'worried' | 'proud' | 'sleepy' | 'sweat' | 'snore' | 'stare' | 'jaw' | 'evil';
export const FACES: Face[] = ['happy', 'sad', 'shock', 'smug', 'angry', 'determined', 'confused', 'laugh', 'deadpan', 'wow', 'worried', 'proud', 'sleepy', 'sweat', 'snore', 'stare', 'jaw', 'evil'];

const INK = '#231710';
const MOUTH = '#7a1b26';
const faceCache = new Map<string, THREE.Texture>();

/** A face painted on a canvas: eyes, brows and mouth for an expression, the mouth open while it talks, or a blink. */
export function faceTexture(face: Face, open: boolean, blink: boolean): THREE.Texture {
  const key = `${face}:${open ? 1 : 0}:${blink ? 1 : 0}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const L = 92;
  const R = 164;
  const EY = 112;
  const eye = (x: number, rx: number, ry: number, half = false) => {
    g.save();
    if (half) {
      g.beginPath();
      g.rect(x - 30, EY - 2, 60, 40);
      g.clip();
    }
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(x, EY, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x - rx * 0.32, EY - ry * 0.38, rx * 0.36, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (half) {
      g.strokeStyle = INK;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x - rx - 3, EY - 1);
      g.lineTo(x + rx + 3, EY - 1);
      g.stroke();
    }
  };
  const shut = (x: number, happy: boolean) => {
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    if (happy) g.arc(x, EY + 8, 13, Math.PI * 1.1, Math.PI * 1.9);
    else {
      g.moveTo(x - 13, EY + 2);
      g.lineTo(x + 13, EY + 2);
    }
    g.stroke();
  };
  const star = (x: number) => {
    g.fillStyle = '#ffd84a';
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 9 : 22;
      g.lineTo(x + Math.cos(a) * r, EY + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  };
  const brow = (x: number, tilt: number, lift: number) => {
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    // `tilt` lifts the inner ends (toward the nose): worried and sad above 0, cross below
    const inner = x < 128 ? 1 : -1;
    g.moveTo(x - 15 * inner, EY - 34 - lift + tilt);
    g.lineTo(x + 15 * inner, EY - 34 - lift - tilt);
    g.stroke();
  };
  const smile = (w: number, curve: number, y = 168) => {
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(128 - w, y);
    g.quadraticCurveTo(128, y + curve, 128 + w, y);
    g.stroke();
  };
  const openMouth = (w: number, h: number, y = 166, down = false) => {
    g.fillStyle = MOUTH;
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.beginPath();
    if (down) g.ellipse(128, y + h * 0.4, w, h * 0.7, 0, Math.PI, 0);
    else {
      g.moveTo(128 - w, y);
      g.quadraticCurveTo(128, y + h * 2, 128 + w, y);
      g.closePath();
    }
    g.fill();
    g.stroke();
    g.fillStyle = '#e46a7a';
    g.beginPath();
    g.ellipse(128, y + (down ? h * 0.45 : h * 0.85), w * 0.45, h * 0.28, 0, 0, Math.PI * 2);
    g.fill();
  };
  const blush = () => {
    g.fillStyle = 'rgba(255, 110, 120, 0.35)';
    g.beginPath();
    g.ellipse(L - 18, EY + 34, 14, 8, 0, 0, Math.PI * 2);
    g.ellipse(R + 18, EY + 34, 14, 8, 0, 0, Math.PI * 2);
    g.fill();
  };
  // eyes
  if (face === 'evil') {
    // narrow slanted eyes glowing violet, a hot white middle
    for (const x of [L, R]) {
      const inner = x < 128 ? 1 : -1;
      g.save();
      g.shadowColor = '#c060ff';
      g.shadowBlur = 22;
      g.fillStyle = '#b04aff';
      g.beginPath();
      g.moveTo(x - 20 * inner, EY - 2);
      g.quadraticCurveTo(x, EY - 16, x + 20 * inner, EY - 12);
      g.quadraticCurveTo(x, EY + 14, x - 20 * inner, EY - 2);
      g.fill();
      g.restore();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(x + 2 * inner, EY - 1, 5, 4, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (face === 'sleepy' || face === 'snore') {
    shut(L, false);
    shut(R, false);
  } else if (face === 'stare') {
    eye(L, 17, 27);
    eye(R, 17, 27);
  } else if (blink && face !== 'laugh' && face !== 'wow') {
    shut(L, false);
    shut(R, false);
  } else if (face === 'laugh') {
    shut(L, true);
    shut(R, true);
  } else if (face === 'wow') {
    star(L);
    star(R);
  } else if (face === 'shock' || face === 'jaw') {
    eye(L, 15, 24);
    eye(R, 15, 24);
  } else if (face === 'smug' || face === 'deadpan') {
    eye(L, 12, 18, true);
    eye(R, 12, 18, true);
  } else {
    eye(L, 12, 19);
    eye(R, 12, 19);
  }
  // brows
  if (face === 'sad' || face === 'worried' || face === 'sweat') {
    brow(L, 7, 2);
    brow(R, 7, 2);
  } else if (face === 'angry' || face === 'determined') {
    brow(L, -8, -2);
    brow(R, -8, -2);
  } else if (face === 'evil') {
    brow(L, -12, 0);
    brow(R, -12, 0);
  } else if (face === 'shock' || face === 'jaw') {
    brow(L, 2, 12);
    brow(R, 2, 12);
  } else if (face === 'stare') {
    brow(L, -3, 8);
    brow(R, -3, 8);
  } else if (face === 'confused') {
    brow(L, -4, -2);
    brow(R, 5, 10);
  } else if (face === 'smug') {
    brow(L, 0, 0);
    brow(R, 3, 9);
  } else if (face === 'deadpan') {
    brow(L, 0, -4);
    brow(R, 0, -4);
  } else if (face !== 'laugh' && face !== 'wow') {
    brow(L, 2, 3);
    brow(R, 2, 3);
  }
  // mouth
  if (face === 'snore') {
    // fast asleep, the mouth wide open
    g.fillStyle = MOUTH;
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(128, 182, 20, 26, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (face === 'jaw') {
    // the jaw dropped: a mouth down to the chin
    g.fillStyle = MOUTH;
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(128, 200, 24, 52, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#e46a7a';
    g.beginPath();
    g.ellipse(128, 228, 13, 16, 0, 0, Math.PI * 2);
    g.fill();
  } else if (face === 'stare') smile(16, 0, 178);
  else if (face === 'evil' && !open) {
    // a thin crooked grin, one side up
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(96, 166);
    g.quadraticCurveTo(128, 186, 166, 156);
    g.stroke();
  }
  else if (open) {
    if (face === 'sad' || face === 'worried' || face === 'sweat') openMouth(16, 14, 170, true);
    else if (face === 'shock') openMouth(14, 22, 160);
    else openMouth(face === 'laugh' || face === 'wow' ? 30 : 20, face === 'laugh' || face === 'wow' ? 22 : 15);
  } else if (face === 'happy' || face === 'proud') smile(28, 22);
  else if (face === 'laugh' || face === 'wow') openMouth(32, 24);
  else if (face === 'sad') smile(22, -18, 182);
  else if (face === 'sleepy') {
    // drawn below
  } else if (face === 'worried' || face === 'sweat') {
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i <= 8; i++) g.lineTo(104 + i * 6, 176 + (i % 2 ? 4 : -4));
    g.stroke();
  } else if (face === 'shock') {
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(128, 174, 13, 18, 0, 0, Math.PI * 2);
    g.fill();
  } else if (face === 'smug') {
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(104, 172);
    g.quadraticCurveTo(136, 180, 156, 160);
    g.stroke();
  } else if (face === 'angry') smile(22, -10, 178);
  else if (face === 'determined') smile(20, 4, 174);
  else if (face === 'confused') {
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(104, 176);
    g.bezierCurveTo(116, 164, 134, 188, 152, 170);
    g.stroke();
  } else smile(20, 0, 174);
  if (face === 'happy' || face === 'laugh' || face === 'wow' || face === 'proud') blush();
  if (face === 'sweat') {
    // a drop running down by the brow
    g.fillStyle = '#7fd0ff';
    g.strokeStyle = '#1f5f8a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(206, 52);
    g.quadraticCurveTo(222, 82, 206, 92);
    g.quadraticCurveTo(190, 82, 206, 52);
    g.fill();
    g.stroke();
  }
  if (face === 'sleepy') {
    // asleep, mouth a little open
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(128, 176, 8, 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  faceCache.set(key, tex);
  return tex;
}

// ---- building one

const box = (w: number, h: number, d: number, color: string, mats: Map<string, THREE.Material>) => {
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshPhongMaterial({ color, shininess: 28, specular: '#2a2a2a' });
    mats.set(color, m);
  }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

function mat(color: string, mats: Map<string, THREE.Material>): THREE.Material {
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshPhongMaterial({ color, shininess: 40, specular: '#3a3a3a' });
    mats.set(color, m);
  }
  return m;
}

function shaped(geo: THREE.BufferGeometry, color: string, mats: Map<string, THREE.Material>): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat(color, mats));
  m.castShadow = true;
  return m;
}

/** A hat on the head's top (y 0 there): each piece's sign. */
function makeHat(kind: HatKind, color: string, trim: string, mats: Map<string, THREE.Material>): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'pawn') {
    const collar = shaped(new THREE.CylinderGeometry(0.2, 0.25, 0.07, 16), trim, mats);
    collar.position.y = 0.035;
    const ball = shaped(new THREE.SphereGeometry(0.2, 18, 12), color, mats);
    ball.position.y = 0.23;
    g.add(collar, ball);
  } else if (kind === 'king' || kind === 'queen') {
    const band = shaped(new THREE.CylinderGeometry(0.25, 0.24, 0.13, 16, 1, true), color, mats);
    (band.material as THREE.MeshPhongMaterial).side = THREE.DoubleSide;
    band.position.y = 0.06;
    const cap = shaped(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), trim, mats);
    cap.position.y = 0.04;
    g.add(band, cap);
    const n = kind === 'king' ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 4;
      const spike = shaped(new THREE.ConeGeometry(kind === 'king' ? 0.06 : 0.035, kind === 'king' ? 0.16 : 0.15, 4), color, mats);
      spike.position.set(Math.sin(a) * 0.235, 0.19, Math.cos(a) * 0.235);
      g.add(spike);
      if (kind === 'queen') {
        const pearl = shaped(new THREE.SphereGeometry(0.035, 8, 6), '#ffffff', mats);
        pearl.position.set(Math.sin(a) * 0.235, 0.28, Math.cos(a) * 0.235);
        g.add(pearl);
      }
    }
    if (kind === 'king') {
      const v = box(0.06, 0.24, 0.06, color, mats);
      v.position.y = 0.36;
      const h = box(0.18, 0.06, 0.06, color, mats);
      h.position.y = 0.4;
      const gem = shaped(new THREE.SphereGeometry(0.05, 8, 6), trim, mats);
      gem.position.set(0, 0.07, 0.25);
      g.add(v, h, gem);
    } else {
      const orb = shaped(new THREE.SphereGeometry(0.06, 10, 8), trim, mats);
      orb.position.y = 0.3;
      g.add(orb);
    }
  } else if (kind === 'rook') {
    const tower = box(0.56, 0.3, 0.5, color, mats);
    tower.position.y = 0.15;
    const band = box(0.58, 0.06, 0.52, trim, mats);
    band.position.y = 0.05;
    g.add(tower, band);
    for (const [x, z] of [
      [-0.21, -0.18],
      [0.21, -0.18],
      [-0.21, 0.18],
      [0.21, 0.18],
      [0, 0.18],
      [0, -0.18],
    ]) {
      const m = box(0.14, 0.13, 0.14, color, mats);
      m.position.set(x, 0.36, z);
      g.add(m);
    }
  } else if (kind === 'bishop') {
    const band = shaped(new THREE.CylinderGeometry(0.22, 0.24, 0.07, 14), trim, mats);
    band.position.y = 0.035;
    const mitre = shaped(new THREE.SphereGeometry(0.21, 16, 12), color, mats);
    mitre.scale.set(1, 1.7, 0.95);
    mitre.position.y = 0.28;
    const slit = box(0.04, 0.26, 0.05, trim, mats);
    slit.position.set(0.05, 0.36, 0.19);
    slit.rotation.z = -0.5;
    const tip = shaped(new THREE.SphereGeometry(0.06, 10, 8), trim, mats);
    tip.position.y = 0.66;
    g.add(band, mitre, slit, tip);
  } else if (kind === 'hair') {
    const hair = box(HEAD.w + 0.03, 0.12, HEAD.d + 0.03, color, mats);
    hair.position.set(0, 0.04, -0.005);
    const fringe = box(HEAD.w + 0.03, 0.06, 0.05, color, mats);
    fringe.position.set(0, -0.03, HEAD.d / 2 - 0.01);
    const back = box(HEAD.w + 0.03, 0.22, 0.06, color, mats);
    back.position.set(0, -0.09, -HEAD.d / 2 - 0.005);
    g.add(hair, fringe, back);
  } else if (kind === 'puffs') {
    const hair = box(HEAD.w + 0.03, 0.1, HEAD.d + 0.03, color, mats);
    hair.position.set(0, 0.03, -0.005);
    const back = box(HEAD.w + 0.03, 0.2, 0.06, color, mats);
    back.position.set(0, -0.08, -HEAD.d / 2 - 0.005);
    g.add(hair, back);
    for (const x of [-0.24, 0.24]) {
      const puff = shaped(new THREE.SphereGeometry(0.13, 12, 9), color, mats);
      puff.position.set(x, 0.12, -0.02);
      const tie = shaped(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), trim, mats);
      tie.position.set(x * 0.72, 0.06, -0.02);
      tie.rotation.z = Math.PI / 2;
      g.add(puff, tie);
    }
  } else if (kind === 'long') {
    const top = box(HEAD.w + 0.04, 0.12, HEAD.d + 0.04, color, mats);
    top.position.set(0, 0.04, -0.005);
    const fringe = box(HEAD.w + 0.04, 0.07, 0.05, color, mats);
    fringe.position.set(0.04, -0.035, HEAD.d / 2 - 0.005);
    const back = box(HEAD.w + 0.06, 0.62, 0.08, color, mats);
    back.position.set(0, -0.3, -HEAD.d / 2 - 0.02);
    g.add(top, fringe, back);
    for (const x of [-HEAD.w / 2 - 0.02, HEAD.w / 2 + 0.02]) {
      const side = box(0.06, 0.5, HEAD.d * 0.55, color, mats);
      side.position.set(x, -0.24, -0.09);
      g.add(side);
    }
  } else if (kind === 'bun') {
    // hair pulled back tight into a bun at the crown's back
    const top = box(HEAD.w + 0.03, 0.1, HEAD.d + 0.03, color, mats);
    top.position.set(0, 0.03, -0.005);
    const back = box(HEAD.w + 0.03, 0.26, 0.06, color, mats);
    back.position.set(0, -0.1, -HEAD.d / 2 - 0.005);
    const bun = shaped(new THREE.SphereGeometry(0.15, 14, 10), color, mats);
    bun.position.set(0, 0.12, -HEAD.d / 2 - 0.04);
    g.add(top, back, bun);
  } else if (kind === 'party') {
    // short hair under a striped party hat with a pom-pom
    const hair = box(HEAD.w + 0.03, 0.1, HEAD.d + 0.03, '#0e0906', mats);
    hair.position.set(0, 0.03, -0.005);
    const back = box(HEAD.w + 0.03, 0.2, 0.06, '#0e0906', mats);
    back.position.set(0, -0.08, -HEAD.d / 2 - 0.005);
    const cone = shaped(new THREE.ConeGeometry(0.17, 0.46, 14), color, mats);
    cone.position.set(0.04, 0.3, 0);
    cone.rotation.z = -0.15;
    const band = shaped(new THREE.CylinderGeometry(0.115, 0.135, 0.07, 14), trim, mats);
    band.position.set(0.02, 0.2, 0);
    band.rotation.z = -0.15;
    const pom = shaped(new THREE.SphereGeometry(0.06, 10, 8), trim, mats);
    pom.position.set(0.075, 0.54, 0);
    g.add(hair, back, cone, band, pom);
  } else if (kind === 'tiger') {
    g.add(tigerHead(mats));
  } else if (kind === 'antenna') {
    // an alien's two antennae, glowing tips
    for (const x of [-0.12, 0.12]) {
      const rod = box(0.03, 0.3, 0.03, color, mats);
      rod.position.set(x, 0.15, 0);
      rod.rotation.z = -x * 1.6;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: trim }));
      tip.position.set(x * 1.45, 0.31, 0);
      g.add(rod, tip);
    }
  } else if (kind === 'chef') {
    // a baker's tall white hat: a band and a puffed top
    const band = shaped(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 16), trim, mats);
    band.position.y = 0.05;
    const top = shaped(new THREE.SphereGeometry(0.31, 14, 10), color, mats);
    top.scale.set(1, 0.75, 1);
    top.position.y = 0.3;
    const crown = shaped(new THREE.CylinderGeometry(0.24, 0.26, 0.22, 16), color, mats);
    crown.position.y = 0.17;
    g.add(band, crown, top);
  } else if (kind === 'cap') {
    // a flat cap with a brim out over the face (a mailman's, a driver's)
    const crown = box(HEAD.w + 0.04, 0.13, HEAD.d + 0.04, color, mats);
    crown.position.set(0, 0.05, -0.01);
    const brim = box(HEAD.w * 0.8, 0.035, 0.18, color, mats);
    brim.position.set(0, 0.0, HEAD.d / 2 + 0.08);
    const badge = box(0.1, 0.06, 0.02, trim, mats);
    badge.position.set(0, 0.06, HEAD.d / 2 + 0.02);
    g.add(crown, brim, badge);
  } else if (kind === 'hood') {
    // a deep hood: over the top, down the sides and the back, its rim standing out round the face, a peak at the back
    const top = box(HEAD.w + 0.12, 0.1, HEAD.d + 0.1, color, mats);
    top.position.set(0, 0.05, -0.03);
    const back = box(HEAD.w + 0.12, HEAD.h + 0.1, 0.08, color, mats);
    back.position.set(0, -HEAD.h / 2 + 0.02, -HEAD.d / 2 - 0.06);
    for (const x of [-1, 1]) {
      const side = box(0.06, HEAD.h + 0.08, HEAD.d + 0.08, color, mats);
      side.position.set(x * (HEAD.w / 2 + 0.05), -HEAD.h / 2 + 0.03, -0.02);
      g.add(side);
    }
    const rim = box(HEAD.w + 0.16, 0.06, 0.06, trim, mats);
    rim.position.set(0, 0.07, HEAD.d / 2 + 0.03);
    const peak = box(0.16, 0.16, 0.16, color, mats);
    peak.position.set(0, 0.06, -HEAD.d / 2 - 0.1);
    peak.rotation.x = 0.7;
    g.add(top, back, rim, peak);
  } else if (kind === 'band') {
    const hair = box(HEAD.w + 0.03, 0.12, HEAD.d + 0.03, trim, mats);
    hair.position.set(0, 0.04, -0.005);
    const back = box(HEAD.w + 0.03, 0.2, 0.06, trim, mats);
    back.position.set(0, -0.08, -HEAD.d / 2 - 0.005);
    const band = box(HEAD.w + 0.05, 0.07, HEAD.d + 0.05, color, mats);
    band.position.y = -0.085;
    const stripe = box(HEAD.w + 0.06, 0.02, HEAD.d + 0.06, '#e63b2e', mats);
    stripe.position.y = -0.085;
    g.add(hair, back, band, stripe);
  } else if (kind === 'knight') {
    const hood = box(0.46, 0.34, 0.5, color, mats);
    hood.position.set(0, 0.16, -0.02);
    const snout = box(0.3, 0.24, 0.36, color, mats);
    snout.position.set(0, 0.12, 0.36);
    const nose = box(0.31, 0.1, 0.06, '#3a2418', mats);
    nose.position.set(0, 0.08, 0.53);
    const mane = box(0.08, 0.16, 0.56, trim, mats);
    mane.position.set(0, 0.36, -0.06);
    const earL = box(0.08, 0.16, 0.06, color, mats);
    earL.position.set(0.15, 0.39, 0.1);
    earL.rotation.z = -0.25;
    const earR = earL.clone();
    earR.position.x = -0.15;
    earR.rotation.z = 0.25;
    g.add(hood, snout, nose, mane, earL, earR);
    for (const x of [-0.17, 0.17]) {
      const white = box(0.03, 0.09, 0.09, '#ffffff', mats);
      white.position.set(x * 1.4, 0.22, 0.14);
      const dot = box(0.035, 0.05, 0.05, '#111111', mats);
      dot.position.set(x * 1.45, 0.22, 0.16);
      g.add(white, dot);
    }
  }
  return g;
}

/** One character's parts, posed each frame by `apply`. */
export class Rig {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly neck = new THREE.Group();
  readonly armL = new THREE.Group();
  readonly armR = new THREE.Group();
  readonly legL = new THREE.Group();
  readonly legR = new THREE.Group();
  private readonly face: THREE.MeshLambertMaterial;
  private readonly hats = new Map<HatKind, THREE.Group>();
  private faceKey = '';
  hatNow: HatKind;
  /** The walk's phase, advanced by the ground covered. */
  phase = 0;
  /** Its basketball, if it has one (`Look.ball`). */
  ball: THREE.Mesh | null = null;
  private readonly gear = new Map<GearKind, THREE.Group>();
  private flame: THREE.Object3D | null = null;
  private cape: THREE.Group | null = null;
  /** The cape's turn about the body: behind, or swung round to the front (`setBib`). */
  private readonly capeTurn = new THREE.Group();

  constructor(readonly look: Look) {
    const mats = new Map<string, THREE.Material>();
    this.body.rotation.order = 'YXZ';
    this.root.add(this.body);
    // legs, hanging from the hips
    for (const [leg, x] of [
      [this.legL, LEG.w / 2 + 0.02],
      [this.legR, -LEG.w / 2 - 0.02],
    ] as const) {
      leg.position.set(x, HIP_Y, 0);
      const m = box(LEG.w, LEG.h - 0.1, LEG.d, look.legs, mats);
      m.position.y = -(LEG.h - 0.1) / 2;
      const shoe = box(LEG.w + 0.02, 0.1, LEG.d + 0.05, look.shoes, mats);
      shoe.position.set(0, -LEG.h + 0.05, 0.02);
      leg.add(m, shoe);
      if (look.cast && leg === this.legR) {
        const cast = box(LEG.w + 0.09, 0.52, LEG.d + 0.09, '#f7f7f2', mats);
        cast.position.y = -LEG.h + 0.34;
        leg.add(cast);
      }
      this.body.add(leg);
    }
    const torso = box(TORSO.w, TORSO.h, TORSO.d, look.torso, mats);
    torso.position.y = HIP_Y + TORSO.h / 2;
    const belt = box(TORSO.w + 0.02, 0.08, TORSO.d + 0.02, look.trim, mats);
    belt.position.y = HIP_Y + 0.06;
    this.body.add(torso, belt);
    if (look.jersey) {
      const num = numberPlane(look.jersey, look.trim);
      num.position.set(0, HIP_Y + TORSO.h / 2 + 0.06, TORSO.d / 2 + 0.006);
      const back = numberPlane(look.jersey, look.trim);
      back.position.set(0, HIP_Y + TORSO.h / 2 + 0.06, -TORSO.d / 2 - 0.006);
      back.rotation.y = Math.PI;
      this.body.add(num, back);
    } else if (look.emblem) {
      const front = paintedPlane(look.emblem, 0.46);
      front.position.set(0, HIP_Y + TORSO.h / 2 + 0.05, TORSO.d / 2 + 0.006);
      this.body.add(front);
    } else {
      const stripe = box(0.1, TORSO.h - 0.1, 0.02, look.trim, mats);
      stripe.position.set(0, HIP_Y + TORSO.h / 2 + 0.04, TORSO.d / 2 + 0.005);
      this.body.add(stripe);
    }
    if (look.cast) {
      // crutches under both arms, standing on the floor
      for (const x of [TORSO.w / 2 + ARM.w + 0.06, -TORSO.w / 2 - ARM.w - 0.06]) {
        const pole = box(0.06, SHOULDER_Y - 0.12, 0.06, '#b8c0cc', mats);
        pole.position.set(x, (SHOULDER_Y - 0.12) / 2, 0.06);
        const pad = box(0.1, 0.06, 0.22, '#3a3f4b', mats);
        pad.position.set(x, SHOULDER_Y - 0.12, 0.06);
        const grip = box(0.06, 0.05, 0.16, '#3a3f4b', mats);
        grip.position.set(x, SHOULDER_Y - 0.55, 0.12);
        this.body.add(pole, pad, grip);
      }
    }
    if (look.ball) {
      this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), new THREE.MeshPhongMaterial({ map: ballTexture(), shininess: 20, specular: '#222222' }));
      this.ball.castShadow = true;
      this.ball.visible = false;
      this.root.add(this.ball);
    }
    if (look.skirt) {
      const skirt = shaped(new THREE.CylinderGeometry(0.34, 0.5, 0.62, 12), look.skirt, mats);
      skirt.position.y = HIP_Y - 0.25;
      const hem = shaped(new THREE.CylinderGeometry(0.51, 0.52, 0.06, 12), look.trim, mats);
      hem.position.y = HIP_Y - 0.54;
      this.body.add(skirt, hem);
    }
    if (look.cape) {
      // hung from the shoulders and flaring past the arms, so it shows from the front, with its collar over them
      const h = TORSO.h + 0.5;
      const cape = box(TORSO.w + 0.1, h, 0.05, look.cape, mats);
      const p = cape.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * 1.95);
      cape.geometry.computeVertexNormals();
      cape.position.y = -h / 2;
      this.cape = new THREE.Group();
      this.cape.position.set(0, SHOULDER_Y + 0.05, -TORSO.d / 2 - 0.04);
      this.cape.rotation.x = 0.16;
      this.cape.add(cape);
      const collar = box(TORSO.w + 0.06, 0.1, TORSO.d + 0.1, look.cape, mats);
      collar.position.set(0, SHOULDER_Y + 0.03, 0);
      this.capeTurn.add(this.cape);
      this.body.add(this.capeTurn, collar);
    }
    // arms, hanging from the shoulders
    for (const [arm, x] of [
      [this.armL, TORSO.w / 2 + ARM.w / 2 + 0.01],
      [this.armR, -TORSO.w / 2 - ARM.w / 2 - 0.01],
    ] as const) {
      arm.position.set(x, SHOULDER_Y, 0);
      const sleeve = box(ARM.w, ARM.h - 0.16, ARM.d, look.torso, mats);
      sleeve.position.y = -(ARM.h - 0.16) / 2 + 0.04;
      const hand = box(ARM.w - 0.02, 0.18, ARM.d - 0.02, look.skin, mats);
      hand.position.y = -ARM.h + 0.12;
      const cuff = box(ARM.w + 0.01, 0.05, ARM.d + 0.01, look.trim, mats);
      cuff.position.y = -ARM.h + 0.22;
      arm.add(sleeve, hand, cuff);
      this.body.add(arm);
    }
    // the head on its neck, its face painted on the front
    this.neck.position.y = NECK_Y;
    const head = box(HEAD.w, HEAD.h, HEAD.d, look.skin, mats);
    head.position.y = HEAD.h / 2;
    this.face = new THREE.MeshLambertMaterial({ transparent: true, map: faceTexture('happy', false, false), depthWrite: false });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(HEAD.w * 0.98, HEAD.h * 0.98), this.face);
    face.position.set(0, HEAD.h / 2, HEAD.d / 2 + 0.004);
    face.renderOrder = 2;
    this.neck.add(head, face);
    if (look.glasses) {
      // two frames round the painted eyes and a bridge between them
      const eyeY = HEAD.h * (1 - 112 / 256);
      const part = (w: number, h: number, x: number, y: number) => {
        const m = box(w, h, 0.02, look.glasses!, mats);
        m.position.set(x, y, HEAD.d / 2 + 0.014);
        this.neck.add(m);
      };
      for (const x of [-0.066, 0.066]) {
        part(0.11, 0.016, x, eyeY + 0.052);
        part(0.11, 0.016, x, eyeY - 0.052);
        part(0.016, 0.12, x - 0.05, eyeY);
        part(0.016, 0.12, x + 0.05, eyeY);
      }
      part(0.03, 0.014, 0, eyeY + 0.02);
    }
    if (look.stripes) {
      const stripe = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) => {
        const m = box(w, h, d, look.trim, mats);
        m.position.set(x, y, z);
        parent.add(m);
      };
      for (const z of [TORSO.d / 2 + 0.006, -TORSO.d / 2 - 0.006])
        for (const [y, w] of [
          [HIP_Y + 0.18, 0.36],
          [HIP_Y + 0.34, 0.44],
          [HIP_Y + 0.5, 0.36],
        ])
          stripe(this.body, w, 0.05, 0.012, 0, y, z);
      for (const limb of [this.armL, this.armR, this.legL, this.legR]) for (const y of [-0.22, -0.4]) stripe(limb, 0.27, 0.045, 0.29, 0, y, 0);
      const tail = box(0.08, 0.08, 0.55, look.torso, mats);
      tail.position.set(0, HIP_Y + 0.08, -TORSO.d / 2 - 0.25);
      tail.rotation.x = -0.5;
      stripe(this.body, 0.09, 0.09, 0.12, 0, HIP_Y + 0.21, -TORSO.d / 2 - 0.5);
      this.body.add(tail);
    }
    if (look.beard) {
      // under the chin, clear of the mouth even from a low camera
      const beard = box(HEAD.w * 0.8, 0.17, 0.1, look.beard, mats);
      beard.position.set(0, -0.06, HEAD.d / 2 - 0.02);
      this.neck.add(beard);
    }
    for (const kind of [look.hat, ...(look.spare ?? [])]) {
      const pal = SPARE_PAL[kind] && kind !== look.hat ? SPARE_PAL[kind] : { color: look.hatColor, trim: look.hatTrim };
      const hat = makeHat(kind, pal.color, pal.trim, mats);
      hat.position.y = HEAD.h;
      hat.visible = kind === look.hat;
      this.hats.set(kind, hat);
      this.neck.add(hat);
    }
    this.hatNow = look.hat;
    this.body.add(this.neck);
    for (const kind of look.gear ?? []) {
      const g = makeGear(kind, mats);
      g.visible = false;
      this.gear.set(kind, g);
      this.root.add(g);
      if (kind === 'rocket' || kind === 'fire') this.flame = g.getObjectByName('flame') ?? null;
    }
  }

  /** The gear of the act in play shown, the rest hidden; a rocket's flame flickering. */
  setGear(act: string, t: number): void {
    // a cape is never quite still
    if (this.cape) this.cape.rotation.set(0.2 + 0.07 * s(t * 3.1), 0, 0.04 * s(t * 2.3));
    if (!this.gear.size) return;
    const on = GEAR_ACT[act];
    for (const [k, g] of this.gear) g.visible = k === on;
    if (this.flame) this.flame.scale.set(1, 1 + 0.3 * s(t * 47) + 0.15 * s(t * 83), 1);
    // the mop swings with the body (the `mop` act's turn)
    const mop = this.gear.get('mop');
    if (mop && on === 'mop') mop.rotation.y = 0.45 * s(t * 4);
  }

  /** The cape swung round to the front, 0 behind to 1 in front: there it hangs short under the chin, a bib. */
  setBib(k: number): void {
    this.capeTurn.rotation.y = Math.PI * k;
    this.cape?.scale.set(1 - 0.4 * k, 1 - 0.52 * k, 1);
  }

  setHat(kind: HatKind): void {
    if (kind === this.hatNow) return;
    for (const [k, h] of this.hats) h.visible = k === kind;
    this.hatNow = kind;
  }

  /** The ball where `ballAt` puts it (hidden for null), turning as it goes. */
  setBall(at: [number, number, number] | null, t: number): void {
    if (!this.ball) return;
    this.ball.visible = !!at;
    if (!at) return;
    this.ball.position.set(...at);
    this.ball.rotation.set(t * 9, t * 14, 0);
  }

  setFace(face: Face, open: boolean, blink: boolean): void {
    const key = `${face}:${open}:${blink}`;
    if (key === this.faceKey) return;
    this.faceKey = key;
    this.face.map = faceTexture(face, open, blink);
  }

  apply(p: Pose): void {
    this.body.position.y = p.y;
    this.body.rotation.set(p.lean, p.turn, p.side);
    const sq = p.sq;
    this.body.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6);
    this.neck.rotation.set(...p.head);
    this.armL.rotation.set(...p.armL);
    this.armR.rotation.set(...p.armR);
    this.legL.rotation.x = p.legL;
    this.legR.rotation.x = p.legR;
  }
}

/** The act each piece of gear shows in. */
export const GEAR_ACT: Record<string, GearKind> = { chute: 'chute', ride: 'rocket', skate: 'board', sprintFire: 'fire', mop: 'mop' };

/** A thin rod from a to b (a parachute's lines). */
function rod(a: THREE.Vector3, b: THREE.Vector3, color: string, mats: Map<string, THREE.Material>): THREE.Mesh {
  const len = a.distanceTo(b);
  const m = box(0.02, len, 0.02, color, mats);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = false;
  return m;
}

/** Gear in the rig's own space (its front +z, its feet at 0): a striped canopy on lines, a rocket to sit on, a board. */
function makeGear(kind: GearKind, mats: Map<string, THREE.Material>): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'chute') {
    const R = 1.25;
    const Y = 2.95;
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(R, 5, 8, (i * Math.PI) / 4, Math.PI / 4, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: i % 2 ? '#ff6c0e' : '#ffffff', side: THREE.DoubleSide, shininess: 10 }));
      m.scale.y = 0.55;
      m.position.y = Y;
      m.castShadow = true;
      g.add(m);
    }
    for (const [sx, sz] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ])
      g.add(rod(new THREE.Vector3(sx * 0.42, SHOULDER_Y + 0.55, 0), new THREE.Vector3(sx * R * 0.74, Y, sz * R * 0.6), '#e9e4dc', mats));
  } else if (kind === 'rocket') {
    const Y = 0.62;
    const tube = shaped(new THREE.CylinderGeometry(0.22, 0.22, 1.7, 14), '#e8eef6', mats);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, Y, 0.1);
    const band = shaped(new THREE.CylinderGeometry(0.225, 0.225, 0.16, 14), '#d8342a', mats);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, Y, 0.55);
    const nose = shaped(new THREE.ConeGeometry(0.22, 0.5, 14), '#d8342a', mats);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, Y, 1.2);
    g.add(tube, band, nose);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI;
      const fin = box(0.04, 0.34, 0.4, '#d8342a', mats);
      fin.position.set(Math.sin(a) * 0.3, Y + Math.cos(a) * 0.3, -0.62);
      fin.rotation.z = -a;
      g.add(fin);
    }
    const flame = new THREE.Group();
    flame.name = 'flame';
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.9, 12), new THREE.MeshBasicMaterial({ color: '#ff7a1a' }));
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6, 10), new THREE.MeshBasicMaterial({ color: '#ffe680' }));
    outer.position.y = 0.45;
    inner.position.y = 0.3;
    flame.add(outer, inner);
    // the cone points along +y: turned to point back (−z) from the tail
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, Y, -0.75);
    g.add(flame);
  } else if (kind === 'mop') {
    // a mop held low in front: the handle from the hands down to a gray head on the floor
    const handle = box(0.05, 1.3, 0.05, '#c9935a', mats);
    handle.position.set(0, 0.6, 0.55);
    handle.rotation.x = 0.55;
    const head = box(0.5, 0.1, 0.22, '#d8dde4', mats);
    head.position.set(0, 0.05, 0.86);
    g.add(handle, head);
  } else if (kind === 'fire') {
    // flames off both shoes, trailing back (−z): glowing blocks, flickered as one (`setGear`)
    const flame = new THREE.Group();
    flame.name = 'flame';
    const glow = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false });
    for (const x of [-0.16, 0.16])
      for (const [w, h, d, y, z, col] of [
        [0.3, 0.32, 0.5, 0.16, -0.12, '#ff4a1a'],
        [0.22, 0.42, 0.34, 0.24, -0.38, '#ff8a1a'],
        [0.14, 0.3, 0.24, 0.34, -0.6, '#ffd24a'],
      ] as const) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow(col));
        m.position.set(x, y, z);
        flame.add(m);
      }
    g.add(flame);
  } else {
    const deck = box(0.34, 0.05, 1.0, '#2c3040', mats);
    deck.position.y = 0.1;
    const grip = box(0.3, 0.01, 0.9, '#e63b2e', mats);
    grip.position.y = 0.13;
    g.add(deck, grip);
    for (const x of [-0.12, 0.12])
      for (const z of [-0.34, 0.34]) {
        const w = shaped(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), '#ffcc33', mats);
        w.rotation.z = Math.PI / 2;
        w.position.set(x, 0.05, z);
        g.add(w);
      }
  }
  return g;
}

let tigerFace: THREE.Texture | null = null;
/** The mascot's face, painted: fierce eyes, a white muzzle, a black nose, stripes on the brow, whiskers. */
function tigerFaceTexture(): THREE.Texture {
  if (tigerFace) return tigerFace;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f08a24';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#1a1210';
  for (const [x, w] of [
    [128, 26],
    [84, 18],
    [172, 18],
  ]) {
    g.beginPath();
    g.moveTo(x - w / 2, 0);
    g.lineTo(x + w / 2, 0);
    g.lineTo(x, 62);
    g.closePath();
    g.fill();
  }
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(128 + side * 128, 70);
    g.lineTo(128 + side * 92, 84);
    g.lineTo(128 + side * 128, 96);
    g.fill();
  }
  for (const x of [86, 170]) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(x, 108, 26, 20, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2f8a3a';
    g.beginPath();
    g.arc(x, 110, 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111111';
    g.beginPath();
    g.ellipse(x, 110, 4, 11, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#1a1210';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(56, 80);
  g.lineTo(112, 94);
  g.moveTo(200, 80);
  g.lineTo(144, 94);
  g.stroke();
  g.fillStyle = '#fff6ea';
  g.beginPath();
  g.ellipse(100, 182, 46, 40, 0, 0, Math.PI * 2);
  g.ellipse(156, 182, 46, 40, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e46a7a';
  g.beginPath();
  g.ellipse(128, 216, 22, 16, 0, 0, Math.PI);
  g.fill();
  g.fillStyle = '#1a1210';
  g.beginPath();
  g.moveTo(108, 150);
  g.lineTo(148, 150);
  g.lineTo(128, 176);
  g.closePath();
  g.fill();
  g.lineWidth = 3;
  for (const side of [-1, 1])
    for (const dy of [-8, 4, 16]) {
      g.beginPath();
      g.moveTo(128 + side * 60, 186 + dy * 0.5);
      g.lineTo(128 + side * 118, 178 + dy);
      g.stroke();
    }
  tigerFace = new THREE.CanvasTexture(c);
  tigerFace.colorSpace = THREE.SRGBColorSpace;
  return tigerFace;
}

/** The mascot's head (worn over the head, or held once it is off): a big striped box with ears and a muzzle. */
export function tigerHead(mats = new Map<string, THREE.Material>()): THREE.Group {
  const g = new THREE.Group();
  const W = 0.68;
  const H = 0.64;
  const D = 0.62;
  const cy = -HEAD.h / 2 + 0.06;
  const part = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => {
    const m = box(w, h, d, color, mats);
    m.position.set(x, y, z);
    g.add(m);
  };
  part(W, H, D, '#f08a24', 0, cy, 0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.98, H * 0.98), new THREE.MeshLambertMaterial({ map: tigerFaceTexture() }));
  face.position.set(0, cy, D / 2 + 0.003);
  g.add(face);
  part(0.3, 0.16, 0.12, '#fff6ea', 0, cy - 0.14, D / 2 + 0.06);
  part(0.12, 0.07, 0.04, '#1a1210', 0, cy - 0.08, D / 2 + 0.13);
  for (const x of [-0.24, 0.24]) {
    part(0.18, 0.18, 0.1, '#f08a24', x, cy + H / 2 + 0.07, 0.02);
    part(0.1, 0.1, 0.02, '#1a1210', x, cy + H / 2 + 0.06, 0.08);
  }
  for (const z of [-0.12, 0.08]) part(0.06, 0.02, 0.3, '#1a1210', 0, cy + H / 2 + 0.005, z);
  return g;
}

/** A jersey's number, painted. */
function numberPlane(text: string, color: string): THREE.Mesh {
  return paintedPlane((g, s) => {
    g.font = `900 ${s * 0.75}px Inter, "DejaVu Sans", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(text, s / 2, s * 0.55);
  }, 0.34);
}

/** A see-through square `w` m across with something painted on it: a number, an emblem. */
function paintedPlane(draw: (g: CanvasRenderingContext2D, size: number) => void, w: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  draw(c.getContext('2d')!, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }));
}

let ballTex: THREE.Texture | null = null;
/** A basketball's skin: orange with its black seams. */
export function ballTexture(): THREE.Texture {
  if (ballTex) return ballTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e8742a';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#2a1408';
  g.lineWidth = 5;
  for (const x of [0, 64, 128, 192, 256]) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 128);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, 64);
  g.lineTo(256, 64);
  g.stroke();
  ballTex = new THREE.CanvasTexture(c);
  ballTex.colorSpace = THREE.SRGBColorSpace;
  return ballTex;
}

/** A pawn's promotion hats in the white pieces' colors. */
const SPARE_PAL: Partial<Record<HatKind, { color: string; trim: string }>> = {
  hair: { color: '#1c120c', trim: '#1c120c' },
  king: { color: GOLD, trim: '#c81e3a' },
  queen: { color: GOLD, trim: '#ff4f6d' },
  rook: { color: '#e9e4d6', trim: ORANGE },
  bishop: { color: IVORY, trim: '#3fa7ff' },
  knight: { color: '#f1e6cf', trim: ORANGE },
};

/** A character as a prop: its rig in `userData.rig`. */
/** A character from a look by name (`LOOKS`) or a look of its own. */
export function makeChar(look: string | Look): THREE.Group {
  const l = typeof look === 'string' ? LOOKS[look] : look;
  if (!l) throw new Error(`shorts: no look '${String(look)}' (have ${Object.keys(LOOKS).join(', ')})`);
  const rig = new Rig(l);
  rig.apply(actPose('idle', 0, 0));
  rig.root.userData.rig = rig;
  return rig.root;
}
