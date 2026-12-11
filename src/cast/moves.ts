/**
 * Attack moves: each a named track of key poses that a
 * model plays (`CharModel.play`). A key sets some channels at a point of the
 * move, 0 to 1; a channel glides from the last key that set it to the next,
 * eased by the later key, and from the rest pose (the stand or the walk)
 * before its first key and back to it after its last. The Animation Room's
 * pose editor (`src/app/animRoom.ts`) edits these and copies them back out in
 * this file's format (`moveText`).
 *
 * Moves are looks only (19 D1): the hit's timing, reach and damage stay in
 * `Hero`. `hit` marks the strike frame; a melee move's falls exactly when the
 * hit lands (`strikeDelay`), its time stretched before and after it.
 */
import { clamp } from '../util/math';

/** The pose channels: radians, and tiles for `y`, `f`, `s`. */
export const CHANNELS = ['aR', 'zR', 'yR', 'aL', 'zL', 'yL', 'hR', 'hRy', 'hL', 'hLy', 'ty', 'tx', 'tz', 'y', 'f', 's', 'lL', 'lR', 'sL', 'sR', 'hd'] as const;
export type Channel = (typeof CHANNELS)[number];
export type Pose = Partial<Record<Channel, number>>;

/** What each channel moves, for the editor. */
export const CHANNEL_INFO: Record<Channel, { label: string; min: number; max: number }> = {
  aR: { label: 'weapon arm: raise forward (−) / back', min: -3.4, max: 1.6 },
  zR: { label: 'weapon arm: across (−) / out', min: -2.2, max: 2.2 },
  yR: { label: 'weapon arm: roll', min: -2.2, max: 2.2 },
  aL: { label: 'off arm: raise forward (−) / back', min: -3.4, max: 1.6 },
  zL: { label: 'off arm: out (−) / across', min: -2.2, max: 2.2 },
  yL: { label: 'off arm: roll', min: -2.2, max: 2.2 },
  hR: { label: 'weapon: up the arm (−) / down it (+)', min: -6.4, max: 6.4 },
  hRy: { label: 'weapon: roll', min: -3.2, max: 3.2 },
  hL: { label: 'off hand: up the arm (−) / down it (+)', min: -6.4, max: 6.4 },
  hLy: { label: 'off hand: roll', min: -3.2, max: 3.2 },
  ty: { label: 'body: turn', min: -12.6, max: 12.6 },
  tx: { label: 'body: lean forward', min: -1.2, max: 1.2 },
  tz: { label: 'body: tilt', min: -1, max: 1 },
  y: { label: 'body: lift (tiles)', min: -0.6, max: 1.6 },
  f: { label: 'body: step forward (tiles)', min: -0.8, max: 0.8 },
  s: { label: 'body: step sideways (tiles)', min: -0.8, max: 0.8 },
  lL: { label: 'left leg: forward (−) / back', min: -1.8, max: 1.8 },
  lR: { label: 'right leg: forward (−) / back', min: -1.8, max: 1.8 },
  sL: { label: 'left leg: out', min: -1, max: 1 },
  sR: { label: 'right leg: out', min: -1, max: 1 },
  hd: { label: 'head: nod', min: -0.8, max: 0.8 },
};

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'step';
export const EASES: readonly Ease[] = ['inOut', 'out', 'in', 'linear', 'step'];

export interface Key {
  /** Where in the move, 0 to 1. */
  t: number;
  p: Pose;
  /** How the channels glide into this key (default `inOut`). */
  e?: Ease;
}

/** A strike-frame effect: a flash disc, a ground ring, a burst of sparks or dust, a lightning bolt. */
export interface MoveFx {
  kind: 'flash' | 'ring' | 'burst' | 'dust' | 'bolt';
  /** Radius, tiles. */
  r: number;
  /** A fixed color; else the trail's. */
  color?: string;
  /** How far in front of the hero, tiles. */
  at?: number;
}

export interface MoveDef {
  keys: Key[];
  /** The strike frame, 0 to 1: the blade lands or the shot leaves. */
  hit: number;
  /** How long it would like to run, s (cut to the time between attacks). */
  dur?: number;
  /** A melee move: its strike frame lands when the hit does (0.05–0.16 s, `strikeDelay`). */
  melee?: boolean;
  /** The part of the move the weapon trail follows, 0 to 1, and the hand (both for twin blades). */
  trail?: [number, number];
  hand?: 'R' | 'L' | 'both';
  fx?: MoveFx;
}

/** A melee hit lands this soon after the attack, s (today's window, 19 D1). */
export const STRIKE_MIN = 0.05;
export const STRIKE_MAX = 0.16;

/**
 * The moves. Today's actions came first, as keys of the shapes they drew in
 * code: `swing`, `swing2`, `thrust`, `shoot`, `cast` (elves, skeletons and
 * summons play them too; only heroes draw trails, `CharModel.trails`).
 */
export const MOVES: Record<string, MoveDef> = {
  swing: { hit: 0.38, melee: true, trail: [0.3, 0.8], keys: [
    { t: 0, p: { aR: 0, ty: 0 } },
    { t: 0.35, e: 'out', p: { aR: -2.6, zR: 0, ty: -0.35 } },
    { t: 0.675, e: 'linear', p: { aR: -1.05, zR: -0.5, ty: 0.45 } },
    { t: 1, e: 'linear', p: { aR: 0.5, zR: 0, ty: 0 } },
  ] },
  swing2: { hit: 0.45, melee: true, trail: [0.2, 0.75], keys: [
    { t: 0, p: { aR: -1.4, zR: -1.2, aL: -1, ty: -0.2 } },
    { t: 0.4, e: 'linear', p: { zR: -0.4 } },
    { t: 0.5, e: 'out', p: { ty: 0.6 } },
    { t: 1, e: 'linear', p: { aR: -1.4, zR: 1.16, aL: -1, ty: -0.2 } },
  ] },
  thrust: { hit: 0.45, melee: true, trail: [0.1, 0.5], keys: [
    { t: 0, p: { aR: 0, ty: 0, f: 0 } },
    { t: 0.17, e: 'out', p: { aR: -1.5 } },
    { t: 0.5, e: 'out', p: { ty: -0.2, f: 0.15 } },
    { t: 0.83, e: 'linear', p: { aR: -1.5 } },
    { t: 1, e: 'in', p: { aR: 0, ty: 0, f: 0 } },
  ] },
  shoot: { hit: 0.05, keys: [
    { t: 0, p: { aL: -1.55, aR: -1.55, zL: -0.25, zR: 0.15 } },
    { t: 0.7, e: 'linear', p: { zR: 0.36 } },
    { t: 1, e: 'step', p: { aL: -1.55, aR: -1.55, zL: -0.25, zR: 0.36 } },
  ] },
  cast: { hit: 0.1, keys: [{ t: 0.5, e: 'out', p: { aL: -2.7, aR: -2.7, zL: 0.3, zR: -0.3 } }] },

  // ---- melee: each type's three moves, played in turn. The weapon arm is on the
  // model's +x side; `hR` near 1.3 lays a blade along the arm, `zR` swings it out or across.

  // Sword: a diagonal cut, a rising backhand, and the finisher's full turn with the blade out
  sw_down: { hit: 0.4, dur: 0.42, melee: true, trail: [0.26, 0.72], keys: [
    { t: 0.28, e: 'out', p: { aR: -2.7, zR: 0.5, hR: 0.4, aL: -0.8, zL: 0.3, ty: 0.45, tx: -0.05, lL: -0.25, lR: 0.2, hd: -0.1 } },
    { t: 0.4, e: 'in', p: { aR: -1.3, zR: -0.2, hR: 0.9, ty: -0.2, tx: 0.15, f: 0.08 } },
    { t: 0.6, e: 'out', p: { aR: -0.5, zR: -0.7, hR: 1.1, aL: -0.9, zL: 0.3, ty: -0.5, tx: 0.2, f: 0.1, lL: -0.35, lR: 0.25 } },
  ] },
  sw_back: { hit: 0.42, dur: 0.42, melee: true, trail: [0.26, 0.72], keys: [
    { t: 0.25, e: 'out', p: { aR: -0.6, zR: -0.8, hR: 1.2, aL: -0.8, zL: 0.3, ty: -0.55, tx: 0.1 } },
    { t: 0.42, e: 'in', p: { aR: -1.7, zR: 0.4, hR: 0.9, ty: 0.15, tx: 0.05 } },
    { t: 0.62, e: 'out', p: { aR: -2.4, zR: 1, hR: 0.6, aL: -0.9, zL: 0.3, ty: 0.4, tx: -0.05, y: 0.03 } },
  ] },
  sw_spin: { hit: 0.4, dur: 0.5, melee: true, trail: [0.2, 0.85], keys: [
    { t: 0.15, e: 'out', p: { aR: -1.45, zR: 1.3, hR: 1.3, aL: -0.5, zL: -0.6, ty: 0.6, tx: 0.1, tz: 0.12, y: -0.05, lL: -0.3, lR: 0.2 } },
    { t: 0.4, e: 'in', p: { ty: -1.57, y: 0.08 } },
    { t: 0.75, e: 'linear', p: { aR: -1.45, zR: 1.3, hR: 1.3, aL: -0.5, zL: -0.6, ty: -5, tz: 0.12, y: 0.04 } },
    { t: 1, e: 'out', p: { ty: -6.28 } },
  ] },

  // Battle Axe: an overhead chop, a flat hack, and a hop into a heavy chop
  axe_chop: { hit: 0.4, dur: 0.5, melee: true, trail: [0.3, 0.7], keys: [
    { t: 0.3, e: 'out', p: { aR: -3, zR: 0.3, hR: -0.3, aL: -0.9, zL: 0.3, ty: 0.3, tx: -0.15, y: 0.03, hd: -0.15 } },
    { t: 0.4, e: 'in', p: { aR: -1, zR: 0, hR: 1, ty: -0.15, tx: 0.25, y: -0.06 } },
    { t: 0.6, e: 'out', p: { aR: -0.2, zR: -0.3, hR: 1.3, aL: -0.9, zL: 0.3, ty: -0.25, tx: 0.35, y: -0.1, lL: -0.35, lR: 0.3 } },
  ] },
  axe_hack: { hit: 0.42, dur: 0.5, melee: true, trail: [0.25, 0.75], keys: [
    { t: 0.25, e: 'out', p: { aR: -1.5, zR: 1.5, hR: 1, aL: -0.9, zL: 0.3, ty: 0.6, tx: 0.05 } },
    { t: 0.42, e: 'in', p: { aR: -1.5, zR: 0.1, hR: 1.1, ty: -0.1, tx: 0.15 } },
    { t: 0.62, e: 'out', p: { aR: -1.4, zR: -0.9, hR: 1.2, aL: -0.9, zL: 0.3, ty: -0.6, tx: 0.15 } },
  ] },
  axe_cleave: { hit: 0.45, dur: 0.55, melee: true, trail: [0.3, 0.72], fx: { kind: 'dust', r: 0.6, at: 1.6 }, keys: [
    { t: 0.3, e: 'out', p: { aR: -3, zR: 0.1, hR: -0.4, aL: -0.5, zL: -0.7, ty: 0.1, tx: -0.2, y: 0.18, lL: -0.4, lR: 0.3, hd: -0.2 } },
    { t: 0.45, e: 'in', p: { aR: -0.7, zR: 0, hR: 1.1, aL: -0.4, zL: -0.8, ty: 0, tx: 0.4, y: -0.12, lL: -0.5, lR: 0.4 } },
    { t: 0.7, e: 'out', p: { aR: -0.4, hR: 1.2, tx: 0.4, y: -0.1 } },
  ] },

  // Claymore: two hands, a wide sweep, the sweep back, and an overhead split with a step in
  cl_sweep: { hit: 0.38, dur: 0.6, melee: true, trail: [0.2, 0.65], keys: [
    { t: 0.2, e: 'out', p: { aR: -1.3, zR: 0.3, hR: 1.25, aL: -1.2, zL: 0.7, ty: 0.9, y: -0.06, lL: -0.3 } },
    { t: 0.38, e: 'in', p: { aR: -1.4, zR: -0.2, hR: 1.3, aL: -1.3, zL: 0.4, ty: -0.3, tx: 0.15 } },
    { t: 0.6, e: 'out', p: { aR: -1.3, zR: -0.5, hR: 1.3, aL: -1.2, zL: 0.2, ty: -1.1, tx: 0.2, lR: 0.3 } },
  ] },
  cl_back: { hit: 0.4, dur: 0.6, melee: true, trail: [0.2, 0.65], keys: [
    { t: 0.2, e: 'out', p: { aR: -1.3, zR: -0.5, hR: 1.3, aL: -1.2, zL: 0.2, ty: -1, tx: 0.1, lR: 0.3 } },
    { t: 0.4, e: 'in', p: { aR: -1.4, zR: 0, hR: 1.3, aL: -1.3, zL: 0.45, ty: 0.2, tx: 0.15 } },
    { t: 0.62, e: 'out', p: { aR: -1.3, zR: 0.4, hR: 1.25, aL: -1.2, zL: 0.7, ty: 0.9, tx: 0.1, lL: -0.3 } },
  ] },
  cl_split: { hit: 0.42, dur: 0.6, melee: true, trail: [0.3, 0.7], fx: { kind: 'dust', r: 0.8, at: 2.4 }, keys: [
    { t: 0.28, e: 'out', p: { aR: -3, zR: -0.2, hR: -0.2, aL: -2.9, zL: 0.25, tx: -0.2, y: 0.05, lL: 0.1, hd: -0.2 } },
    { t: 0.42, e: 'in', p: { aR: -1.1, zR: -0.3, hR: 1, aL: -1, zL: 0.35, tx: 0.35, f: 0.18, y: -0.1, lL: -0.6, lR: 0.45 } },
    { t: 0.7, e: 'out', p: { aR: -0.5, zR: -0.3, hR: 1.25, aL: -0.45, zL: 0.35, tx: 0.4, f: 0.18, y: -0.12, lL: -0.6, lR: 0.45 } },
  ] },

  // Mace: an overhead bash, a backhand hook, and a rising uppercut from a crouch
  mc_bash: { hit: 0.4, dur: 0.5, melee: true, trail: [0.3, 0.7], keys: [
    { t: 0.3, e: 'out', p: { aR: -2.9, zR: 0.15, hR: -0.2, aL: -0.9, zL: 0.3, ty: 0.2, tx: -0.1, hd: -0.1 } },
    { t: 0.4, e: 'in', p: { aR: -1, zR: 0.05, hR: 0.9, ty: -0.05, tx: 0.25 } },
    { t: 0.6, e: 'out', p: { aR: -0.4, hR: 1.1, aL: -0.9, zL: 0.3, tx: 0.25, y: -0.05, lL: -0.3, lR: 0.2 } },
  ] },
  mc_hook: { hit: 0.42, dur: 0.5, melee: true, trail: [0.25, 0.75], keys: [
    { t: 0.25, e: 'out', p: { aR: -1.6, zR: -0.9, hR: 0.6, aL: -0.9, zL: 0.3, ty: -0.6, tx: 0.05 } },
    { t: 0.42, e: 'in', p: { aR: -1.6, zR: 0.5, hR: 0.7, ty: 0.2, tx: 0.1 } },
    { t: 0.62, e: 'out', p: { aR: -1.5, zR: 1.2, hR: 0.8, aL: -0.9, zL: 0.3, ty: 0.5 } },
  ] },
  mc_upper: { hit: 0.42, dur: 0.5, melee: true, trail: [0.25, 0.75], keys: [
    { t: 0.25, e: 'out', p: { aR: 0.3, zR: 0.2, hR: 1.5, aL: -0.9, zL: 0.3, ty: 0.3, tx: 0.2, y: -0.1, lL: -0.3, lR: 0.25 } },
    { t: 0.42, e: 'in', p: { aR: -1.9, zR: 0, hR: 0.7, ty: -0.1, tx: -0.05, y: 0.1 } },
    { t: 0.65, e: 'out', p: { aR: -2.9, zR: -0.1, hR: 0.2, aL: -0.9, zL: 0.3, ty: -0.2, tx: -0.15, y: 0.12, hd: -0.15 } },
  ] },

  // War Hammer: both hands overhead, a sidearm swing, and the finisher's jump and slam
  wh_over: { hit: 0.36, dur: 0.65, melee: true, trail: [0.24, 0.6], fx: { kind: 'dust', r: 0.8, at: 2.6 }, keys: [
    { t: 0.24, e: 'out', p: { aR: -3.1, zR: 0, hR: -0.6, aL: -3, zL: 0.25, ty: 0.15, tx: -0.2, y: 0.04, hd: -0.2 } },
    { t: 0.36, e: 'in', p: { aR: -1, zR: -0.15, hR: 1, aL: -0.95, zL: 0.3, ty: 0, tx: 0.4, y: -0.12, lL: -0.4, lR: 0.35 } },
    { t: 0.6, e: 'out', p: { aR: -0.5, zR: -0.15, hR: 1.3, aL: -0.45, zL: 0.3, tx: 0.45, y: -0.14, lL: -0.4, lR: 0.35 } },
    { t: 0.85, p: { tx: 0.15, y: -0.04 } },
  ] },
  wh_side: { hit: 0.38, dur: 0.65, melee: true, trail: [0.22, 0.65], keys: [
    { t: 0.24, e: 'out', p: { aR: -1.2, zR: 0.5, hR: 1.3, aL: -1.1, zL: 0.8, ty: 1.1, tx: 0.05, y: -0.08, lL: -0.3 } },
    { t: 0.38, e: 'in', p: { aR: -1.35, zR: -0.2, hR: 1.35, aL: -1.25, zL: 0.45, ty: -0.4, tx: 0.2, y: -0.06 } },
    { t: 0.62, e: 'out', p: { aR: -1.3, zR: -0.5, hR: 1.3, aL: -1.2, zL: 0.2, ty: -1.3, tx: 0.25, y: -0.04, lR: 0.35 } },
  ] },
  wh_quake: { hit: 0.42, dur: 0.7, melee: true, trail: [0.3, 0.6], fx: { kind: 'ring', r: 1.6, at: 2.6 }, keys: [
    { t: 0.15, e: 'out', p: { aR: -0.8, zR: 0, hR: 0.6, aL: -0.8, zL: 0.3, tx: 0.2, y: -0.15 } },
    { t: 0.3, e: 'out', p: { aR: -3.1, hR: -0.7, aL: -3, zL: 0.25, tx: -0.2, y: 0.45, lL: -0.5, lR: 0.2, hd: -0.2 } },
    { t: 0.42, e: 'in', p: { aR: -0.9, hR: 1.05, aL: -0.85, zL: 0.3, tx: 0.5, y: -0.15, lL: -0.6, lR: 0.5 } },
    { t: 0.65, e: 'out', p: { aR: -0.6, zR: 0, hR: 1.25, aL: -0.55, zL: 0.3, tx: 0.5, y: -0.16, lL: -0.6, lR: 0.5 } },
    { t: 0.9, p: { tx: 0.15, y: -0.04 } },
  ] },

  // Daggers: a stab with each hand, then both blades crossed in an X
  dg_right: { hit: 0.42, dur: 0.3, melee: true, trail: [0.25, 0.65], keys: [
    { t: 0.2, e: 'out', p: { aR: -0.9, zR: 0.3, hR: 1.4, aL: -1, zL: 0.2, hL: 1.4, ty: 0.35 } },
    { t: 0.42, e: 'in', p: { aR: -1.6, zR: -0.15, hR: 1.55, ty: -0.3, tx: 0.12, f: 0.08 } },
    { t: 0.65, e: 'out', p: { aR: -1.5, zR: -0.1, hR: 1.5, aL: -1, zL: 0.2, hL: 1.4, ty: -0.3, tx: 0.1, f: 0.06 } },
  ] },
  dg_left: { hit: 0.42, dur: 0.3, melee: true, hand: 'L', trail: [0.25, 0.65], keys: [
    { t: 0.2, e: 'out', p: { aL: -0.9, zL: -0.3, hL: 1.4, aR: -1, zR: -0.2, hR: 1.4, ty: -0.35 } },
    { t: 0.42, e: 'in', p: { aL: -1.6, zL: 0.15, hL: 1.55, ty: 0.3, tx: 0.12, f: 0.08 } },
    { t: 0.65, e: 'out', p: { aL: -1.5, zL: 0.1, hL: 1.5, aR: -1, zR: -0.2, hR: 1.4, ty: 0.3, tx: 0.1, f: 0.06 } },
  ] },
  dg_cross: { hit: 0.45, dur: 0.32, melee: true, hand: 'both', trail: [0.2, 0.75], keys: [
    { t: 0.25, e: 'out', p: { aR: -2.4, zR: 0.7, hR: 0.6, aL: -2.4, zL: -0.7, hL: 0.6, tx: -0.1, y: 0.05 } },
    { t: 0.45, e: 'in', p: { aR: -0.9, zR: -0.6, hR: 1.2, aL: -0.9, zL: 0.6, hL: 1.2, tx: 0.25, f: 0.1 } },
    { t: 0.7, e: 'out', p: { aR: -0.5, zR: -0.75, hR: 1.3, aL: -0.5, zL: 0.75, hL: 1.3, tx: 0.25, f: 0.08 } },
  ] },

  // Katana: a draw cut from the hip, a rising cut, and a low lunging cut
  kt_draw: { hit: 0.4, dur: 0.4, melee: true, trail: [0.25, 0.72], keys: [
    { t: 0.22, e: 'out', p: { aR: -0.9, zR: -0.9, hR: 1.4, aL: -0.6, zL: 0.5, ty: -0.5, tx: 0.2, y: -0.08, lL: -0.35, lR: 0.3 } },
    { t: 0.4, e: 'in', p: { aR: -1.5, zR: 0.4, hR: 1.35, ty: 0.25, tx: 0.15, y: -0.06, f: 0.12 } },
    { t: 0.6, e: 'out', p: { aR: -1.5, zR: 1.4, hR: 1.2, aL: -0.4, zL: -0.3, ty: 0.6, tx: 0.1, y: -0.04, f: 0.12, lL: -0.35, lR: 0.3 } },
  ] },
  kt_rise: { hit: 0.42, dur: 0.4, melee: true, trail: [0.25, 0.72], keys: [
    { t: 0.25, e: 'out', p: { aR: -0.3, zR: 0.5, hR: 1.5, aL: -0.5, zL: -0.3, ty: 0.3, tx: 0.25, y: -0.1 } },
    { t: 0.42, e: 'in', p: { aR: -1.8, zR: 0.1, hR: 0.9, ty: 0, tx: 0.05 } },
    { t: 0.62, e: 'out', p: { aR: -2.9, zR: -0.2, hR: 0.3, aL: -0.5, zL: -0.3, ty: -0.15, tx: -0.1, y: 0.05 } },
  ] },
  kt_dash: { hit: 0.45, dur: 0.45, melee: true, trail: [0.15, 0.8], keys: [
    { t: 0.2, e: 'out', p: { aR: -1.3, zR: 1.3, hR: 1.3, aL: -0.6, zL: 0.4, ty: 0.7, tx: 0.1, y: -0.05 } },
    { t: 0.45, e: 'in', p: { aR: -1.4, zR: -0.5, hR: 1.35, aL: 0.4, zL: -0.6, ty: -0.5, tx: 0.4, y: -0.2, f: 0.35, lL: -0.9, lR: 0.7 } },
    { t: 0.7, e: 'out', p: { aR: -1.3, zR: -0.9, hR: 1.3, aL: 0.4, zL: -0.6, ty: -0.7, tx: 0.4, y: -0.2, f: 0.35, lL: -0.9, lR: 0.7 } },
  ] },

  // Sickles: a hook with each hand, then a turn with both arms out
  sk_right: { hit: 0.42, dur: 0.32, melee: true, trail: [0.2, 0.7], keys: [
    { t: 0.2, e: 'out', p: { aR: -1.6, zR: 1.3, hR: 0.9, aL: -1.2, zL: 0.3, ty: 0.5 } },
    { t: 0.42, e: 'in', p: { aR: -1.6, zR: -0.2, hR: 1, ty: -0.2, tx: 0.1 } },
    { t: 0.65, e: 'out', p: { aR: -1.5, zR: -0.8, hR: 1, aL: -1.2, zL: 0.3, ty: -0.45, tx: 0.1 } },
  ] },
  sk_left: { hit: 0.42, dur: 0.32, melee: true, hand: 'L', trail: [0.2, 0.7], keys: [
    { t: 0.2, e: 'out', p: { aL: -1.6, zL: -1.3, hL: 0.9, aR: -1.2, zR: -0.3, ty: -0.5 } },
    { t: 0.42, e: 'in', p: { aL: -1.6, zL: 0.2, hL: 1, ty: 0.2, tx: 0.1 } },
    { t: 0.65, e: 'out', p: { aL: -1.5, zL: 0.8, hL: 1, aR: -1.2, zR: -0.3, ty: 0.45, tx: 0.1 } },
  ] },
  sk_reap: { hit: 0.4, dur: 0.45, melee: true, hand: 'both', trail: [0.2, 0.85], keys: [
    { t: 0.15, e: 'out', p: { aR: -1.5, zR: 1.4, hR: 1, aL: -1.5, zL: -1.4, hL: 1, ty: 0.5, y: -0.05 } },
    { t: 0.4, e: 'in', p: { ty: -1.57, y: 0.06 } },
    { t: 0.8, e: 'linear', p: { aR: -1.5, zR: 1.4, hR: 1, aL: -1.5, zL: -1.4, hL: 1, ty: -5, y: 0.03 } },
    { t: 1, e: 'out', p: { ty: -6.28 } },
  ] },

  // Rapier: side-on, a fencing lunge, a quick thrust, and three thrusts
  rp_lunge: { hit: 0.45, dur: 0.35, melee: true, trail: [0.3, 0.6], keys: [
    { t: 0.2, e: 'out', p: { aR: -1.5, zR: 0.9, hR: 1.3, aL: -2.2, zL: -0.6, ty: -1, sR: 0.2, sL: 0.2 } },
    { t: 0.45, e: 'in', p: { aR: -1.57, zR: 1.2, hR: 1.57, aL: -2.4, zL: -0.9, ty: -1.2, s: 0.3, y: -0.15, sR: 0.65, sL: 0.45 } },
    { t: 0.7, e: 'out', p: { aR: -1.57, zR: 1.2, hR: 1.57, aL: -2.4, zL: -0.9, ty: -1.2, s: 0.28, y: -0.14, sR: 0.6, sL: 0.42 } },
  ] },
  rp_flick: { hit: 0.45, dur: 0.35, melee: true, trail: [0.3, 0.6], keys: [
    { t: 0.2, e: 'out', p: { aR: -1.4, zR: 0.5, hR: 1.2, aL: -2, zL: -0.5, ty: -0.6 } },
    { t: 0.45, e: 'in', p: { aR: -1.6, zR: 0.75, hR: 1.57, ty: -0.8, s: 0.12 } },
    { t: 0.65, e: 'out', p: { aR: -1.5, zR: 0.6, hR: 1.4, aL: -2, zL: -0.5, ty: -0.7 } },
  ] },
  rp_flurry: { hit: 0.45, dur: 0.4, melee: true, trail: [0.1, 0.8], keys: [
    { t: 0.15, e: 'in', p: { aR: -1.6, zR: 0.8, hR: 1.57, aL: -2, zL: -0.5, ty: -0.9, s: 0.1, y: -0.08 } },
    { t: 0.27, e: 'out', p: { aR: -1.3, zR: 0.6, hR: 1.2, s: 0 } },
    { t: 0.45, e: 'in', p: { aR: -1.6, zR: 0.9, hR: 1.57, s: 0.14 } },
    { t: 0.57, e: 'out', p: { aR: -1.3, zR: 0.6, hR: 1.2, s: 0 } },
    { t: 0.72, e: 'in', p: { aR: -1.6, zR: 0.7, hR: 1.57, aL: -2, zL: -0.5, ty: -0.9, s: 0.14, y: -0.08 } },
  ] },

  // Shadow Claws, quick: a right rip from high out to low across, the left mirrored,
  // then both claws crossing down in an X with a hop in
  cw_rip: { hit: 0.42, dur: 0.3, melee: true, trail: [0.18, 0.7], keys: [
    { t: 0.2, e: 'out', p: { aR: -2, zR: 0.9, hR: 1.4, aL: -1.1, zL: 0.35, hL: 1.4, ty: 0.45, tx: 0.02, lL: -0.2, lR: 0.15 } },
    { t: 0.42, e: 'in', p: { aR: -1.3, zR: -0.35, hR: 1.55, ty: -0.3, tx: 0.16, f: 0.1 } },
    { t: 0.68, e: 'out', p: { aR: -0.8, zR: -0.85, hR: 1.45, aL: -1.1, zL: 0.35, hL: 1.4, ty: -0.45, tx: 0.12, f: 0.08, lL: -0.25, lR: 0.2 } },
  ] },
  cw_rake: { hit: 0.42, dur: 0.3, melee: true, hand: 'L', trail: [0.18, 0.7], keys: [
    { t: 0.2, e: 'out', p: { aL: -2, zL: -0.9, hL: 1.4, aR: -1.1, zR: -0.35, hR: 1.4, ty: -0.45, tx: 0.02, lL: 0.15, lR: -0.2 } },
    { t: 0.42, e: 'in', p: { aL: -1.3, zL: 0.35, hL: 1.55, ty: 0.3, tx: 0.16, f: 0.1 } },
    { t: 0.68, e: 'out', p: { aL: -0.8, zL: 0.85, hL: 1.45, aR: -1.1, zR: -0.35, hR: 1.4, ty: 0.45, tx: 0.12, f: 0.08, lL: 0.2, lR: -0.25 } },
  ] },
  cw_cross: { hit: 0.45, dur: 0.34, melee: true, hand: 'both', trail: [0.2, 0.78], keys: [
    { t: 0.22, e: 'out', p: { aR: -2.7, zR: 0.65, hR: 1.2, aL: -2.7, zL: -0.65, hL: 1.2, tx: -0.12, y: 0.1, lL: -0.3, lR: 0.1, hd: -0.15 } },
    { t: 0.45, e: 'in', p: { aR: -1, zR: -0.7, hR: 1.55, aL: -1, zL: 0.7, hL: 1.55, tx: 0.32, y: -0.02, f: 0.16 } },
    { t: 0.74, e: 'out', p: { aR: -0.6, zR: -0.95, hR: 1.5, aL: -0.6, zL: 0.95, hL: 1.5, tx: 0.26, y: -0.04, f: 0.12, lL: -0.35, lR: 0.25 } },
  ] },

  // Shadow Talons, slow: a reaching overhead rake, a crouched sweeping rake with the left,
  // and both talons raised high and slammed down into the ground
  tl_over: { hit: 0.48, dur: 0.75, melee: true, trail: [0.32, 0.66], keys: [
    { t: 0.3, e: 'out', p: { aR: -3, zR: 0.35, hR: 1.25, aL: -1.2, zL: 0.4, hL: 1.3, ty: 0.5, tx: -0.15, y: 0.04, lL: -0.3, lR: 0.2, hd: -0.15 } },
    { t: 0.48, e: 'in', p: { aR: -1, zR: -0.2, hR: 1.65, ty: -0.2, tx: 0.38, y: -0.06, f: 0.2 } },
    { t: 0.72, e: 'out', p: { aR: -0.4, zR: -0.4, hR: 1.6, aL: -1, zL: 0.4, hL: 1.3, ty: -0.3, tx: 0.32, y: -0.08, f: 0.2, lL: -0.45, lR: 0.35 } },
    { t: 0.92, p: { tx: 0.12, y: -0.02 } },
  ] },
  tl_sweep: { hit: 0.46, dur: 0.75, melee: true, hand: 'L', trail: [0.26, 0.72], keys: [
    { t: 0.26, e: 'out', p: { aL: -1.45, zL: -1.35, hL: 1.4, aR: -1.2, zR: 0.35, hR: 1.3, ty: -0.75, tx: 0.2, y: -0.12, lL: -0.35, lR: 0.35 } },
    { t: 0.46, e: 'in', p: { aL: -1.65, zL: 0.5, hL: 1.2, ty: 0.4, tx: 0.3, y: -0.16, f: 0.12 } },
    { t: 0.72, e: 'out', p: { aL: -1.55, zL: 1.15, hL: 1.15, aR: -1.2, zR: 0.35, hR: 1.3, ty: 0.75, tx: 0.24, y: -0.14, f: 0.12, lL: -0.4, lR: 0.4 } },
    { t: 0.92, p: { tx: 0.1, y: -0.03 } },
  ] },
  tl_maul: { hit: 0.5, dur: 0.85, melee: true, hand: 'both', trail: [0.34, 0.62], fx: { kind: 'dust', r: 1.2, at: 1.6 }, keys: [
    { t: 0.32, e: 'out', p: { aR: -3.05, zR: 0.45, hR: 1.15, aL: -3.05, zL: -0.45, hL: 1.15, tx: -0.22, y: 0.22, lL: -0.45, lR: 0.2, hd: -0.2 } },
    { t: 0.5, e: 'in', p: { aR: -1.15, zR: -0.1, hR: 1.3, aL: -1.15, zL: 0.1, hL: 1.3, tx: 0.42, y: -0.12, f: 0.22, lL: -0.6, lR: 0.5 } },
    { t: 0.76, e: 'out', p: { aR: -0.95, zR: -0.1, hR: 1.25, aL: -0.95, zL: 0.1, hL: 1.25, tx: 0.38, y: -0.13, f: 0.22, lL: -0.6, lR: 0.5 } },
    { t: 0.94, p: { tx: 0.14, y: -0.04 } },
  ] },

  // Glaive swings: a windmill twirl, a low sweep, and a hopping turn
  gv_twirl: { hit: 0.42, dur: 0.5, melee: true, trail: [0.15, 0.85], keys: [
    { t: 0.1, e: 'out', p: { aR: -1.3, zR: 0.2, hR: 0.5, aL: -1.1, zL: 0.3, ty: 0.3 } },
    { t: 0.42, e: 'linear', p: { hR: -2, ty: 0, tx: 0.15 } },
    { t: 0.75, e: 'linear', p: { aR: -1.3, zR: 0.2, hR: -5, aL: -1.1, zL: 0.3, ty: -0.3, tx: 0.1 } },
    { t: 1, e: 'out', p: { hR: -6.28 } },
  ] },
  gv_sweep: { hit: 0.42, dur: 0.5, melee: true, trail: [0.2, 0.75], keys: [
    { t: 0.25, e: 'out', p: { aR: -0.7, zR: 1.2, hR: 1.4, aL: -0.9, zL: 0.6, ty: 0.8, tx: 0.25, y: -0.15 } },
    { t: 0.42, e: 'in', p: { aR: -0.7, zR: -0.2, hR: 1.45, ty: -0.2, tx: 0.3, y: -0.2 } },
    { t: 0.65, e: 'out', p: { aR: -0.7, zR: -0.8, hR: 1.4, aL: -0.9, zL: 0.3, ty: -0.8, tx: 0.3, y: -0.18, lL: -0.5, lR: 0.4 } },
  ] },
  gv_vault: { hit: 0.4, dur: 0.55, melee: true, trail: [0.2, 0.85], keys: [
    { t: 0.15, e: 'out', p: { aR: -1.5, zR: 1.3, hR: 1.4, aL: -0.5, zL: -0.6, ty: 0.6, tz: 0.12, y: -0.05 } },
    { t: 0.4, e: 'in', p: { ty: -1.57, y: 0.25, lL: -0.4, lR: 0.3 } },
    { t: 0.75, e: 'linear', p: { aR: -1.5, zR: 1.3, hR: 1.4, aL: -0.5, zL: -0.6, ty: -5, tz: 0.12, y: 0.1 } },
    { t: 1, e: 'out', p: { ty: -6.28 } },
  ] },

  // Greatsword: both hands, a huge cleave, a wide sweep, and a full turn
  gs_cleave: { hit: 0.4, dur: 0.7, melee: true, trail: [0.25, 0.6], fx: { kind: 'dust', r: 1, at: 2.8 }, keys: [
    { t: 0.25, e: 'out', p: { aR: -3.1, zR: -0.2, hR: -0.4, aL: -3, zL: 0.25, tx: -0.25, y: 0.06, hd: -0.2 } },
    { t: 0.4, e: 'in', p: { aR: -0.9, zR: -0.25, hR: 1.1, aL: -0.85, zL: 0.3, tx: 0.45, y: -0.14, f: 0.2, lL: -0.6, lR: 0.5 } },
    { t: 0.7, e: 'out', p: { aR: -0.55, zR: -0.25, hR: 1.3, aL: -0.5, zL: 0.3, tx: 0.45, y: -0.15, f: 0.2, lL: -0.6, lR: 0.5 } },
    { t: 0.9, p: { tx: 0.15, y: -0.04 } },
  ] },
  gs_sweep: { hit: 0.4, dur: 0.7, melee: true, trail: [0.2, 0.65], keys: [
    { t: 0.22, e: 'out', p: { aR: -1.25, zR: 0.35, hR: 1.3, aL: -1.15, zL: 0.75, ty: 1.2, y: -0.1, lL: -0.3 } },
    { t: 0.4, e: 'in', p: { aR: -1.4, zR: -0.2, hR: 1.35, aL: -1.3, zL: 0.4, ty: -0.3, tx: 0.2, y: -0.08 } },
    { t: 0.62, e: 'out', p: { aR: -1.3, zR: -0.5, hR: 1.3, aL: -1.2, zL: 0.2, ty: -1.3, tx: 0.25, y: -0.06, lR: 0.35 } },
  ] },
  gs_round: { hit: 0.4, dur: 0.7, melee: true, trail: [0.18, 0.85], keys: [
    { t: 0.15, e: 'out', p: { aR: -1.4, zR: 0.9, hR: 1.35, aL: -1.3, zL: 1.2, ty: 0.8, tz: 0.15, y: -0.08 } },
    { t: 0.4, e: 'in', p: { ty: -1.57, y: -0.04 } },
    { t: 0.8, e: 'linear', p: { aR: -1.4, zR: 0.9, hR: 1.35, aL: -1.3, zL: 1.2, ty: -5.2, tz: 0.15, y: -0.04 } },
    { t: 1, e: 'out', p: { ty: -6.28 } },
  ] },

  // ---- ranged and magic: the shot leaves on the attack, so each move opens on its
  // release and ends ready for the next. Bows sit in the off hand, turned upright (`hL` 1.57).

  bw_shot: { hit: 0.05, dur: 0.6, keys: [
    { t: 0, p: { aL: -1.57, zL: -1, hL: 1.57, aR: -1.45, zR: 1.35, ty: 1, sL: 0.15, sR: 0.15, hd: -0.05 } },
    { t: 0.15, e: 'out', p: { aR: -1.5, zR: 1.15, hd: 0 } },
    { t: 0.5, p: { aR: -1.57, zR: -0.85 } },
    { t: 0.9, p: { aR: -1.52, zR: 0.95 } },
    { t: 1, e: 'linear', p: { aL: -1.57, zL: -1, hL: 1.57, aR: -1.52, zR: 0.95, ty: 1, sL: 0.15, sR: 0.15 } },
  ] },
  lb_shot: { hit: 0.05, dur: 0.75, keys: [
    { t: 0, p: { aL: -1.75, zL: -1, hL: 1.75, hLy: 0.25, aR: -1.6, zR: 1.5, ty: 1.1, tx: -0.08, sL: 0.2, sR: 0.2, hd: -0.08 } },
    { t: 0.15, e: 'out', p: { aR: -1.62, zR: 1.25, hd: 0 } },
    { t: 0.45, p: { aR: -1.75, zR: -0.85 } },
    { t: 0.88, p: { aR: -1.7, zR: 1.05 } },
    { t: 1, e: 'linear', p: { aL: -1.75, zL: -1, hL: 1.75, hLy: 0.25, aR: -1.7, zR: 1.05, ty: 1.1, tx: -0.08, sL: 0.2, sR: 0.2 } },
  ] },
  tb_shot: { hit: 0.05, dur: 0.5, keys: [
    { t: 0, p: { aL: -1.57, zL: -0.9, hL: 1.57, hLy: 1.4, aR: -1.4, zR: 1.3, ty: 0.9, sL: 0.12, sR: 0.12 } },
    { t: 0.12, e: 'out', p: { aR: -1.5, zR: 1.1 } },
    { t: 0.45, p: { aR: -1.57, zR: -0.75 } },
    { t: 0.85, p: { aR: -1.5, zR: 0.9 } },
    { t: 1, e: 'linear', p: { aL: -1.57, zL: -0.9, hL: 1.57, hLy: 1.4, aR: -1.5, zR: 0.9, ty: 0.9, sL: 0.12, sR: 0.12 } },
  ] },
  sc_blast: { hit: 0.05, dur: 0.7, keys: [
    { t: 0, p: { aL: -0.95, zL: -0.3, hL: 0.95, hLy: 1.57, aR: -0.9, zR: 0.6, ty: 0.6, tx: -0.18, f: -0.18, y: -0.02, sL: 0.2, sR: 0.2 } },
    { t: 0.12, e: 'out', p: { tx: -0.22, f: -0.2 } },
    { t: 0.5, p: { aR: -0.95, zR: -0.6, tx: 0.05, f: 0, y: -0.05 } },
    { t: 0.85, p: { aR: -0.9, zR: 0.5 } },
    { t: 1, e: 'linear', p: { aL: -0.95, zL: -0.3, hL: 0.95, hLy: 1.57, aR: -0.9, zR: 0.5, ty: 0.6, tx: 0.05, y: -0.05, sL: 0.2, sR: 0.2 } },
  ] },
  xb_shot: { hit: 0.05, dur: 0.95, keys: [
    { t: 0, p: { aR: -1.95, zR: -0.3, hR: 1.25, aL: -1.7, zL: 0.5, tx: -0.12, f: -0.06, hd: -0.08 } },
    { t: 0.15, e: 'out', p: { aR: -1.57, hR: 1.57, aL: -1.45, zL: 0.55, tx: 0, f: 0, hd: 0 } },
    { t: 0.45, p: { aR: -0.9, hR: 1, aL: -0.7, zL: 0.7, tx: 0.1, hd: 0.1 } },
    { t: 0.6, p: { aL: -0.3, zL: 0.5 } },
    { t: 0.72, p: { aL: -0.7, zL: 0.7 } },
    { t: 1, p: { aR: -1.55, zR: -0.3, hR: 1.57, aL: -1.45, zL: 0.55, tx: 0, hd: 0 } },
  ] },
  ar_brace: { hit: 0.05, dur: 1, keys: [
    { t: 0, p: { aR: -2.3, zR: -0.3, hR: 1, aL: -2.1, zL: 0.5, tx: -0.25, f: -0.22, y: -0.25, lL: -0.6, lR: 0.9 } },
    { t: 0.3, e: 'out', p: { aR: -1.6, hR: 1.5, aL: -1.45, zL: 0.55, tx: 0.05, f: -0.05 } },
    { t: 0.6, p: { aR: -1.57, hR: 1.57, f: 0 } },
    { t: 1, p: { aR: -1.57, zR: -0.3, hR: 1.57, aL: -1.45, zL: 0.55, tx: 0.05, y: -0.25, lL: -0.6, lR: 0.9 } },
  ] },
  //: a blaster aims down its sights: both hands up, the gun at the eye, the head down to it; a kick, then the settle
  bl_ads: { hit: 0.05, dur: 0.33, keys: [
    { t: 0, p: { aR: -2.12, zR: -0.22, hR: 1.75, aL: -2.02, zL: 0.82, tx: -0.08, f: -0.04, hd: 0.14, y: -0.04, ty: -0.12 } },
    { t: 0.3, e: 'out', p: { aR: -1.98, zR: -0.22, hR: 1.98, aL: -1.92, zL: 0.84, tx: -0.03, f: 0, hd: 0.22, y: -0.04, ty: -0.12 } },
    { t: 1, p: { aR: -1.96, zR: -0.22, hR: 1.97, aL: -1.9, zL: 0.84, tx: -0.03, hd: 0.22, y: -0.04, ty: -0.12 } },
  ] },
  // the rifle: the stock in the shoulder at the cheek, the off hand under the barrel, a wide stance, the head down to the scope
  br_ads: { hit: 0.05, dur: 0.45, keys: [
    { t: 0, p: { aR: -2.02, zR: -0.6, hR: 1.75, aL: -1.95, zL: 1.05, tx: -0.1, f: -0.06, hd: 0.16, y: -0.08, ty: -0.3, sL: 0.22, sR: 0.22 } },
    { t: 0.35, e: 'out', p: { aR: -1.9, zR: -0.58, hR: 1.92, aL: -1.86, zL: 1.05, tx: -0.04, f: 0, hd: 0.24, y: -0.08, ty: -0.3, sL: 0.22, sR: 0.22 } },
    { t: 1, p: { aR: -1.9, zR: -0.58, hR: 1.93, aL: -1.86, zL: 1.05, tx: -0.04, hd: 0.24, y: -0.08, ty: -0.3, sL: 0.22, sR: 0.22 } },
  ] },
  rx_rapid: { hit: 0.1, dur: 0.16, keys: [
    { t: 0, p: { aR: -1.66, zR: -0.3, hR: 1.48, aL: -1.5, zL: 0.55, tx: -0.06, f: -0.03, y: -0.06, sL: 0.25, sR: 0.25 } },
    { t: 0.5, e: 'out', p: { aR: -1.52, hR: 1.62, tx: 0, f: 0 } },
    { t: 1, p: { aR: -1.57, zR: -0.3, hR: 1.57, aL: -1.5, zL: 0.55, tx: -0.02, y: -0.06, sL: 0.25, sR: 0.25 } },
  ] },
  fw_launch: { hit: 0.05, dur: 1, keys: [
    { t: 0, p: { aR: -2.1, zR: -0.15, hR: 1.2, aL: -1.35, zL: 0.5, tx: -0.22, f: -0.15, y: 0.06, hd: -0.1 } },
    { t: 0.25, e: 'out', p: { aR: -1.7, hR: 1.5, tx: -0.05, f: -0.05, y: 0, hd: 0 } },
    { t: 0.5, p: { aR: -1.6, hR: 1.57, tx: 0, f: 0 } },
    { t: 1, p: { aR: -1.6, zR: -0.15, hR: 1.57, aL: -1.35, zL: 0.5 } },
  ] },
  bb_heave: { hit: 0.08, dur: 1, keys: [
    { t: 0, p: { aR: -0.8, hR: 1.3, aL: -0.8, zL: 0.4, y: -0.08 } },
    { t: 0.08, e: 'in', p: { aR: -2.5, hR: 0.5, aL: -2.4, zL: 0.35, tx: -0.2, y: 0.08 } },
    { t: 0.35, e: 'out', p: { aR: -2.2, aL: -2.1, tx: -0.1, y: 0.02 } },
    { t: 0.8, p: { aR: -0.9, hR: 1.3, aL: -0.9, zL: 0.4, tx: 0, y: -0.06 } },
    { t: 1, p: { aR: -0.8, hR: 1.3, aL: -0.8, zL: 0.4, y: -0.08 } },
  ] },
  gv_throw: { hit: 0.12, dur: 0.45, keys: [
    { t: 0, p: { aR: -1.5, zR: -1.2, hR: 1.4, aL: -0.6, zL: -0.5, ty: -0.8 } },
    { t: 0.12, e: 'in', p: { aR: -1.5, zR: 0.6, hR: 1.3, ty: 0.4, tx: 0.1 } },
    { t: 0.4, e: 'out', p: { aR: -1.2, zR: 1.3, aL: -0.6, zL: -0.5, ty: 0.7, tx: 0.05 } },
  ] },
  st_cast: { hit: 0.06, dur: 0.55, keys: [
    { t: 0, p: { aR: -1.45, zR: -0.25, hR: 1.57, aL: -1.5, zL: 0.35, f: 0.1, tx: 0.12 } },
    { t: 0.25, e: 'out', p: { aR: -1.3, f: 0, tx: 0.04 } },
    { t: 0.6, p: { aR: -1.1, zR: -0.2, hR: 1.2, aL: -1, zL: 0.3 } },
  ] },
  st_cast2: { hit: 0.06, dur: 0.55, keys: [
    { t: 0, p: { aR: -1.2, zR: 0.3, hR: 0.2, aL: -1.65, zL: 0.15, ty: -0.2, f: 0.08, tx: 0.1 } },
    { t: 0.25, e: 'out', p: { aL: -1.5, f: 0, tx: 0.03 } },
    { t: 0.6, p: { aR: -1, zR: 0.2, hR: 0.4, aL: -1, zL: 0.2, ty: -0.1 } },
  ] },
  wd_flick: { hit: 0.08, dur: 0.3, keys: [
    { t: 0, p: { aR: -1.75, zR: -0.1, hR: 1.2, ty: -0.15 } },
    { t: 0.08, e: 'in', p: { aR: -1.55, hR: 1.75 } },
    { t: 0.4, e: 'out', p: { aR: -1.6, hR: 1.4, ty: -0.1 } },
  ] },
  wd_snap: { hit: 0.08, dur: 0.3, keys: [
    { t: 0, p: { aR: -1.4, zR: 0.5, hR: 1.5, ty: 0.15 } },
    { t: 0.08, e: 'in', p: { aR: -1.6, zR: -0.3, hR: 1.2 } },
    { t: 0.4, e: 'out', p: { aR: -1.55, zR: -0.2, hR: 1.3, ty: 0.1 } },
  ] },
  tm_fan: { hit: 0.1, dur: 0.6, keys: [
    { t: 0, p: { aL: -1.3, zL: 0.35, hL: 0.2, aR: -1.5, zR: -0.9, ty: -0.2 } },
    { t: 0.1, e: 'in', p: { zR: 0.2, ty: 0 } },
    { t: 0.3, e: 'out', p: { aR: -1.5, zR: 1, aL: -1.3, zL: 0.35, hL: 0.2, ty: 0.2 } },
    { t: 0.6, p: { aR: -1, zR: 0.4 } },
  ] },
  sp_smite: { hit: 0.08, dur: 0.9, keys: [
    { t: 0, p: { aR: -2.7, zR: 0.1, hR: 0.4 } },
    { t: 0.08, e: 'in', p: { aR: -1.35, hR: 1.45, tx: 0.15, f: 0.05 } },
    { t: 0.45, e: 'out', p: { aR: -1.4, hR: 1.4, tx: 0.08, f: 0 } },
    { t: 0.85, p: { aR: -2.5, hR: 0.5, tx: 0 } },
    { t: 1, p: { aR: -2.7, zR: 0.1, hR: 0.4 } },
  ] },
  fo_gather: { hit: 0.5, dur: 0.8, keys: [
    { t: 0, p: { aR: -1.3, zR: -0.45, hR: 1.2, aL: -1.3, zL: 0.55, tx: 0, y: 0, hd: -0.05 } },
    { t: 0.5, p: { aR: -1.35, zR: -0.5, aL: -1.35, zL: 0.6, tx: -0.05, y: 0.04 } },
    { t: 1, p: { aR: -1.3, zR: -0.45, hR: 1.2, aL: -1.3, zL: 0.55, tx: 0, y: 0, hd: -0.05 } },
  ] },
  fo_push: { hit: 0.06, dur: 0.6, keys: [
    { t: 0, p: { aR: -1.6, zR: -0.3, hR: 1.5, aL: -1.6, zL: 0.3, f: 0.15, tx: 0.2 } },
    { t: 0.3, e: 'out', p: { aR: -1.45, aL: -1.45, f: 0.05, tx: 0.05 } },
  ] },

  // ---- subclass signatures: the third melee move, or every third shot or cast

  pal_smite: { hit: 0.42, dur: 0.55, melee: true, trail: [0.25, 0.7], fx: { kind: 'flash', r: 1.8, at: 1.8, color: '#ffe680' }, keys: [
    { t: 0.25, e: 'out', p: { aR: -3.1, zR: 0, hR: -0.5, aL: -3, zL: 0.25, tx: -0.2, y: 0.1, hd: -0.25 } },
    { t: 0.42, e: 'in', p: { aR: -1, hR: 1.1, aL: -1, zL: 0.3, tx: 0.45, y: -0.3, lL: -0.7, lR: 1, hd: 0.1 } },
    { t: 0.75, e: 'out', p: { aR: -0.8, zR: 0, hR: 1.2, aL: -0.8, zL: 0.3, tx: 0.4, y: -0.3, lL: -0.7, lR: 1 } },
  ] },
  brk_frenzy: { hit: 0.45, dur: 0.5, melee: true, trail: [0.08, 0.72], keys: [
    { t: 0.1, e: 'out', p: { aR: -2.8, zR: 0.5, hR: -0.2, aL: -1.3, zL: -0.6, ty: 0.4, tx: 0.1 } },
    { t: 0.22, e: 'in', p: { aR: -0.8, zR: -0.5, hR: 1.1, ty: -0.3, tx: 0.35, f: 0.08 } },
    { t: 0.32, e: 'out', p: { aR: -2.9, zR: -0.3, hR: -0.2, ty: -0.2, tx: 0.15 } },
    { t: 0.45, e: 'in', p: { aR: -0.6, zR: 0.4, hR: 1.2, aL: -1.4, zL: -0.7, ty: 0.3, tx: 0.45, f: 0.15, y: -0.06, lL: -0.4, lR: 0.3 } },
    { t: 0.65, e: 'out', p: { aR: -0.4, zR: 0.3, hR: 1.2, ty: 0.25, tx: 0.4, f: 0.15, y: -0.05, lL: -0.4, lR: 0.3 } },
  ] },
  jug_pound: { hit: 0.42, dur: 0.7, melee: true, trail: [0.25, 0.6], fx: { kind: 'ring', r: 2.2, at: 1.2, color: '#bfe8ff' }, keys: [
    { t: 0.2, e: 'out', p: { aR: -1, zR: 0, hR: 0.8, aL: -1, zL: 0.3, y: -0.12, tx: 0.1 } },
    { t: 0.32, e: 'out', p: { aR: -3.1, hR: -0.6, aL: -3, zL: 0.25, y: 0.12, tx: -0.25, hd: -0.2 } },
    { t: 0.42, e: 'in', p: { aR: -0.5, hR: 1.4, aL: -0.5, zL: 0.3, y: -0.3, tx: 0.55, lL: -0.8, lR: 0.6, hd: 0.1 } },
    { t: 0.7, e: 'out', p: { aR: -0.45, zR: 0, hR: 1.4, aL: -0.45, zL: 0.3, y: -0.3, tx: 0.55, lL: -0.8, lR: 0.6 } },
    { t: 0.9, p: { y: -0.05, tx: 0.1 } },
  ] },
  ss_aim: { hit: 0.05, dur: 0.6, fx: { kind: 'burst', r: 0.4, at: 1, color: '#8ad8ff' }, keys: [
    { t: 0, p: { aL: -1.9, zL: -1, hL: 1.9, aR: -1.6, zR: 1.6, ty: 1.1, tx: -0.15, sL: 0.18, sR: 0.18, hd: -0.1 } },
    { t: 0.2, e: 'out', p: { aL: -1.57, hL: 1.57, aR: -1.5, zR: 1.2, tx: -0.05, hd: 0 } },
    { t: 0.5, p: { aR: -1.57, zR: -0.85, tx: 0 } },
    { t: 0.9, p: { aR: -1.52, zR: 0.95 } },
    { t: 1, e: 'linear', p: { aL: -1.57, zL: -1, hL: 1.57, aR: -1.52, zR: 0.95, ty: 1, sL: 0.15, sR: 0.15 } },
  ] },
  bm_quick: { hit: 0.05, dur: 0.6, keys: [
    { t: 0, p: { aL: -1.3, zL: -0.9, hL: 1.3, hLy: 0.8, aR: -1.2, zR: 1.3, ty: 0.8, tx: 0.15, y: -0.25, lL: -0.6, lR: 0.7 } },
    { t: 0.2, e: 'out', p: { aR: -1.25, zR: 1.1 } },
    { t: 0.5, p: { aR: -1.3, zR: -0.8, y: -0.22 } },
    { t: 1, p: { aL: -1.57, zL: -1, hL: 1.57, hLy: 0, aR: -1.52, zR: 0.95, ty: 1, tx: 0, y: 0, lL: 0, lR: 0 } },
  ] },
  py_palm: { hit: 0.06, dur: 0.6, fx: { kind: 'burst', r: 0.5, at: 0.9, color: '#ff7a1a' }, keys: [
    { t: 0, p: { aL: -1.65, zL: 0.2, hL: 0, aR: -1, zR: 0.4, hR: 0.6, ty: -0.25, f: 0.12, tx: 0.15 } },
    { t: 0.3, e: 'out', p: { aL: -1.4, f: 0.02, tx: 0.04 } },
    { t: 0.6, p: { aL: -1, zL: 0.2, aR: -0.9, zR: 0.3, ty: -0.1 } },
  ] },
  nc_claw: { hit: 0.1, dur: 0.6, fx: { kind: 'burst', r: 0.5, at: 0.8, color: '#5ad88a' }, keys: [
    { t: 0, p: { aL: -2.2, zL: -0.5, aR: -1.2, zR: 0.5, hR: 0.8, ty: -0.2, hd: -0.1 } },
    { t: 0.1, e: 'in', p: { aL: -0.8, zL: 0.6, ty: 0.3, tx: 0.2 } },
    { t: 0.4, e: 'out', p: { aL: -0.6, zL: 0.5, aR: -1.1, zR: 0.4, hR: 0.8, ty: 0.25, tx: 0.1, hd: 0 } },
  ] },
  as_back: { hit: 0.45, dur: 0.4, melee: true, trail: [0.3, 0.65], fx: { kind: 'burst', r: 0.45, at: 1.2, color: '#8a4ad8' }, keys: [
    { t: 0.2, e: 'out', p: { aR: -0.6, zR: 0.5, hR: -1.4, aL: -0.5, zL: -0.4, ty: 0.4, tx: 0.15, y: -0.1 } },
    { t: 0.45, e: 'in', p: { aR: -1.2, zR: -0.2, hR: -1.5, ty: -0.3, tx: 0.5, f: 0.35, y: -0.25, lL: -0.8, lR: 0.7 } },
    { t: 0.7, e: 'out', p: { aR: -1.1, zR: -0.3, hR: -1.5, aL: -0.5, zL: -0.4, ty: -0.3, tx: 0.5, f: 0.35, y: -0.25, lL: -0.8, lR: 0.7 } },
  ] },
  // a front flip about the hips: the lift and step follow the turn so the head clears the ground
  tr_flip: { hit: 0.3, dur: 0.6, melee: true, hand: 'both', trail: [0.12, 0.55], keys: [
    { t: 0.1, e: 'out', p: { aR: -2.6, zR: 0.4, hR: 0.9, aL: -2.6, zL: -0.4, hL: 0.9, tx: -0.1, y: -0.12, f: 0 } },
    { t: 0.15, e: 'linear', p: { tx: 0, y: 0, f: 0 } },
    { t: 0.24, e: 'linear', p: { tx: 0.79, y: 0.42, f: -0.6 } },
    { t: 0.32, e: 'linear', p: { tx: 1.57, y: 1.17, f: -0.85, aR: -1, zR: 0.2, hR: 1.2, aL: -1, zL: -0.2, hL: 1.2, lL: -1, lR: -1 } },
    { t: 0.41, e: 'linear', p: { tx: 2.36, y: 1.87, f: -0.6 } },
    { t: 0.5, e: 'linear', p: { tx: 3.14, y: 2.15, f: 0 } },
    { t: 0.59, e: 'linear', p: { tx: 3.93, y: 1.87, f: 0.6 } },
    { t: 0.67, e: 'linear', p: { tx: 4.71, y: 1.17, f: 0.85, aR: -1.2, aL: -1.2, lL: -1, lR: -1 } },
    { t: 0.76, e: 'linear', p: { tx: 5.5, y: 0.42, f: 0.6 } },
    { t: 0.85, e: 'linear', p: { tx: 6.28, y: 0, f: 0 } },
    { t: 0.92, e: 'out', p: { aR: -1, zR: 0.8, hR: 1.3, aL: -1, zL: -0.8, hL: 1.3, tx: 6.28, y: -0.1, lL: 0, lR: 0 } },
    { t: 1, p: { tx: 6.28, y: 0 } },
  ] },

  // ---- Super weapons: on every attack, or on the perk's trigger

  // Brightline: the finisher rises from a crouch and ends pointing forward as the wave leaves
  brightline: { hit: 0.4, dur: 0.55, melee: true, trail: [0.2, 0.6], fx: { kind: 'flash', r: 1.4, at: 1.6 }, keys: [
    { t: 0.2, e: 'out', p: { aR: 0.2, zR: 0.3, hR: 1.4, aL: -0.9, zL: 0.3, ty: 0.4, tx: 0.25, y: -0.12, lL: -0.3, lR: 0.3 } },
    { t: 0.4, e: 'in', p: { aR: -2, zR: 0, hR: 0.6, ty: -0.1, tx: -0.1, y: 0.15 } },
    { t: 0.55, e: 'out', p: { aR: -1.57, hR: 1.57, tx: 0.15, y: 0.05, f: 0.15 } },
    { t: 0.8, p: { aR: -1.57, zR: 0, hR: 1.57, aL: -0.9, zL: 0.3, tx: 0.15, f: 0.15, lL: -0.3, lR: 0.3 } },
  ] },
  // Bellhammer: a pendulum swing; on Toll the mace whirls overhead and rings down
  bell_swing: { hit: 0.42, dur: 0.5, melee: true, trail: [0.2, 0.75], keys: [
    { t: 0.2, e: 'out', p: { aR: 0.6, zR: 0.1, hR: 1.3, aL: -0.9, zL: 0.3, ty: 0.25, tx: -0.05 } },
    { t: 0.42, e: 'in', p: { aR: -1.2, hR: 1, ty: -0.05, tx: 0.2 } },
    { t: 0.62, e: 'out', p: { aR: -2.2, hR: 0.6, ty: -0.15, tx: 0.1 } },
    { t: 0.85, p: { aR: -1, hR: 1, aL: -0.9, zL: 0.3 } },
  ] },
  bell_toll: { hit: 0.6, dur: 0.75, trail: [0.12, 0.65], fx: { kind: 'ring', r: 2, at: 0.6 }, keys: [
    { t: 0.1, e: 'out', p: { aR: -3, zR: 0.2, hR: -0.2, hRy: 0, aL: -0.9, zL: 0.3, tx: -0.1, hd: -0.25 } },
    { t: 0.45, e: 'linear', p: { aR: -3, zR: 0.2, hR: -0.2, hRy: 12.57, y: 0.06 } },
    { t: 0.6, e: 'in', p: { aR: -0.8, hR: 1.2, tx: 0.35, y: -0.12, lL: -0.4, lR: 0.35, hd: 0.1 } },
    { t: 0.85, e: 'out', p: { aR: -0.7, hR: 1.2, aL: -0.9, zL: 0.3, tx: 0.3, y: -0.1, lL: -0.4, lR: 0.35 } },
    { t: 1, p: { hRy: 12.57 } },
  ] },
  // Hailfeather: on Hail Volley the archer leans back and tips the bow up
  hail_volley: { hit: 0.05, dur: 0.6, fx: { kind: 'burst', r: 0.6, at: 1, color: '#bfe8ff' }, keys: [
    { t: 0, p: { aL: -2.1, zL: -0.9, hL: 2.1, aR: -1.7, zR: 1.5, ty: 0.9, tx: -0.25, y: 0.05, sL: 0.18, sR: 0.18, hd: -0.25 } },
    { t: 0.25, e: 'out', p: { aL: -2, hL: 2, aR: -1.6, zR: 1.3, tx: -0.2 } },
    { t: 0.6, p: { aL: -1.57, hL: 1.57, aR: -1.57, zR: -0.85, tx: 0, y: 0, hd: 0 } },
    { t: 1, p: { aL: -1.57, zL: -1, hL: 1.57, aR: -1.52, zR: 0.95, ty: 1, sL: 0.15, sR: 0.15 } },
  ] },
  // Farglass: every shot from a half-kneel, a long still draw
  farglass: { hit: 0.05, dur: 0.8, keys: [
    { t: 0, p: { aL: -1.75, zL: -1, hL: 1.75, aR: -1.7, zR: 1.6, ty: 1.1, tx: -0.1, y: -0.25, lL: -0.6, lR: 0.9, hd: -0.08 } },
    { t: 0.2, e: 'out', p: { aR: -1.65, zR: 1.25, tx: -0.03, hd: 0 } },
    { t: 0.5, p: { aR: -1.75, zR: -0.85 } },
    { t: 0.95, p: { aR: -1.7, zR: 1.05 } },
    { t: 1, p: { aL: -1.75, zL: -1, hL: 1.75, aR: -1.7, zR: 1.05, ty: 1.1, tx: 0, y: -0.25, lL: -0.6, lR: 0.9 } },
  ] },
  // Cinderfall: on Meteor Bolt the staff points, spins overhead as the meteor comes, and points again as it falls
  meteor_bolt: { hit: 0.08, dur: 0.9, fx: { kind: 'burst', r: 0.6, at: 1, color: '#ff7a1a' }, keys: [
    { t: 0, p: { aR: -1.45, zR: -0.25, hR: 1.57, hRy: 0, aL: -1.5, zL: 0.35, f: 0.1, tx: 0.12 } },
    { t: 0.15, e: 'out', p: { aR: -3, zR: 0.1, hR: 0.4, hRy: 0, aL: -2.6, zL: -0.3, f: 0, tx: -0.15, hd: -0.25 } },
    { t: 0.55, e: 'linear', p: { aR: -3, hR: 0.4, hRy: 12.57, aL: -2.6, tx: -0.15 } },
    { t: 0.68, e: 'in', p: { aR: -1.4, hR: 1.5, aL: -1.2, zL: 0.3, tx: 0.25, f: 0.1, hd: 0.05 } },
    { t: 1, p: { aR: -1.3, zR: -0.2, hR: 1.4, hRy: 12.57, aL: -1, zL: 0.3, tx: 0.1, f: 0 } },
  ] },
  // Gravemark: every cast plants the scepter with a twist; both arms rise as a thrall rises
  grave_mark: { hit: 0.08, dur: 0.9, keys: [
    { t: 0, p: { aR: -2.3, zR: 0, hR: 0.6, hRy: 0 } },
    { t: 0.08, e: 'in', p: { aR: -0.7, hR: 2.27, y: -0.15, tx: 0.3, aL: -0.6, zL: 0.4 } },
    { t: 0.4, e: 'out', p: { hRy: 1.57 } },
    { t: 0.6, p: { aR: -0.7, hR: 2.27, hRy: 1.57, y: -0.15, tx: 0.3, aL: -0.6, zL: 0.4 } },
    { t: 0.85, p: { aR: -2, hR: 0.8, hRy: 0, y: 0, tx: 0 } },
    { t: 1, p: { aR: -2.3, zR: 0, hR: 0.6 } },
  ] },
  grave_raise: { hit: 0.3, dur: 0.8, fx: { kind: 'burst', r: 0.7, color: '#5ad88a' }, keys: [
    { t: 0.3, e: 'out', p: { aL: -2.9, zL: -0.4, aR: -2.9, zR: 0.4, hR: 0.3, tx: -0.2, y: 0.06, hd: -0.3 } },
    { t: 0.7, p: { aL: -2.8, zL: -0.5, aR: -2.8, zR: 0.5, hR: 0.3, tx: -0.15, y: 0.04, hd: -0.25 } },
  ] },
  // Mirrorblade: a quick-draw from the hip every swing; the dodge a low dash with the blade back
  mirror_draw: { hit: 0.35, dur: 0.4, melee: true, trail: [0.2, 0.7], keys: [
    { t: 0.15, e: 'out', p: { aR: -0.6, zR: -1, hR: 1.5, aL: -0.5, zL: 0.6, ty: -0.7, tx: 0.25, y: -0.12, lL: -0.5, lR: 0.45 } },
    { t: 0.35, e: 'in', p: { aR: -1.5, zR: 0.9, hR: 1.3, ty: 0.5, tx: 0.2, f: 0.25 } },
    { t: 0.55, e: 'out', p: { aR: -1.4, zR: 1.6, hR: 1.1, ty: 0.75, f: 0.25 } },
    { t: 0.8, p: { aR: -0.7, zR: -0.9, hR: 1.5, aL: -0.5, zL: 0.6, ty: -0.1, tx: 0.1, f: 0, y: -0.05, lL: -0.2, lR: 0.2 } },
  ] },
  phase_cut: { hit: 0.5, dur: 0.3, trail: [0.1, 0.9], keys: [
    { t: 0.1, e: 'out', p: { aR: 0.6, zR: 0.6, hR: 1.4, aL: -0.3, zL: -0.5, tx: 0.5, y: -0.25, f: 0.1, lL: -0.9, lR: 0.7 } },
    { t: 0.9, p: { aR: 0.7, zR: 0.7, hR: 1.4, aL: -0.3, zL: -0.5, tx: 0.5, y: -0.25, f: 0.1, lL: -0.9, lR: 0.7 } },
  ] },
  // Needlewind: on Knife Storm a spin with both arms flinging
  knife_storm: { hit: 0.4, dur: 0.5, hand: 'both', trail: [0.15, 0.8], keys: [
    { t: 0.1, e: 'out', p: { aR: -1.4, zR: -0.8, hR: 1.4, aL: -1.4, zL: 0.8, hL: 1.4, ty: 0, y: -0.05 } },
    { t: 0.4, e: 'in', p: { aR: -1.5, zR: 1.4, aL: -1.5, zL: -1.4, ty: -3.14, y: 0.12 } },
    { t: 0.75, e: 'linear', p: { aR: -1.5, zR: 1.4, hR: 1.4, aL: -1.5, zL: -1.4, hL: 1.4, ty: -6.28, y: 0.02 } },
    { t: 1, p: { ty: -6.28 } },
  ] },
  // Stormjaw: every shot a blast from the hip with a hop back; on Jawclap a stomp and the bow snapped up
  jaw_blast: { hit: 0.05, dur: 0.7, keys: [
    { t: 0, p: { aL: -0.95, zL: -0.3, hL: 0.95, hLy: 1.57, aR: -0.6, zR: 0.9, ty: 0.6, tx: -0.3, f: -0.3, y: 0.1, sL: 0.2, sR: 0.2, hd: -0.15 } },
    { t: 0.15, e: 'out', p: { tx: -0.25, f: -0.32, y: 0, hd: 0 } },
    { t: 0.5, p: { aR: -0.95, zR: -0.6, tx: 0.05, f: 0, y: -0.05 } },
    { t: 1, p: { aL: -0.95, zL: -0.3, hL: 0.95, hLy: 1.57, aR: -0.9, zR: 0.5, ty: 0.6, tx: 0.05, y: -0.05, sL: 0.2, sR: 0.2 } },
  ] },
  jawclap: { hit: 0.2, dur: 0.5, fx: { kind: 'ring', r: 2, color: '#8ad8ff' }, keys: [
    { t: 0.1, e: 'out', p: { aL: -1, hL: 1, lL: -0.9, y: 0.08, tx: -0.05 } },
    { t: 0.2, e: 'in', p: { aL: -2.6, zL: -0.3, hL: 2.6, aR: -2.4, zR: 0.4, lL: 0, y: -0.12, tx: 0.1, hd: -0.2 } },
    { t: 0.55, e: 'out', p: { aL: -2.5, zL: -0.3, hL: 2.5, aR: -2.3, zR: 0.4, y: -0.08, hd: -0.15 } },
  ] },
  // Longwatch: braced low, a big recoil slide
  long_line: { hit: 0.05, dur: 1, keys: [
    { t: 0, p: { aR: -2.2, zR: -0.3, hR: 1.1, aL: -2, zL: 0.5, tx: -0.3, f: -0.1, y: -0.3, lL: -0.6, lR: 0.9 } },
    { t: 0.15, e: 'out', p: { aR: -1.8, hR: 1.4, aL: -1.7, tx: -0.15, f: -0.45 } },
    { t: 0.6, p: { aR: -1.57, hR: 1.57, aL: -1.45, zL: 0.55, tx: 0.05, f: 0 } },
    { t: 1, p: { aR: -1.57, zR: -0.3, hR: 1.57, aL: -1.45, zL: 0.55, tx: 0.05, y: -0.3, lL: -0.6, lR: 0.9 } },
  ] },
  // Undertow: the orb is gathered overhead, swaying, and hurled down on release
  tide_gather: { hit: 0.5, dur: 0.8, keys: [
    { t: 0, p: { aR: -2.9, zR: -0.2, hR: 0.6, aL: -2.9, zL: 0.2, tx: -0.1, tz: 0.1, hd: -0.2 } },
    { t: 0.25, p: { tx: -0.15, tz: 0 } },
    { t: 0.5, p: { tx: -0.1, tz: -0.1 } },
    { t: 0.75, p: { tx: -0.05, tz: 0 } },
    { t: 1, p: { aR: -2.9, zR: -0.2, hR: 0.6, aL: -2.9, zL: 0.2, tx: -0.1, tz: 0.1, hd: -0.2 } },
  ] },
  undertow: { hit: 0.06, dur: 0.6, keys: [
    { t: 0, p: { aR: -1.2, zR: -0.3, hR: 1.6, aL: -1.2, zL: 0.4, tx: 0.35, y: -0.08, f: 0.12, hd: 0.1 } },
    { t: 0.3, e: 'out', p: { aR: -1.1, aL: -1.1, tx: 0.15, y: -0.04, f: 0.05 } },
  ] },
  // Sunwheel: the throw follows through into a full turn; the catch spins too
  sun_throw: { hit: 0.05, dur: 0.55, trail: [0, 0.5], keys: [
    { t: 0, p: { aR: -1.5, zR: 0.6, hR: 1.3, aL: -0.6, zL: -0.5, ty: 0.4 } },
    { t: 0.3, e: 'linear', p: { ty: -1.5, y: 0.15 } },
    { t: 0.75, e: 'out', p: { aR: -1.2, zR: 1.2, hR: 1.3, aL: -0.6, zL: -0.5, ty: -5.9, y: 0 } },
    { t: 1, p: { ty: -6.28 } },
  ] },
  sun_catch: { hit: 0.3, dur: 0.55, keys: [
    { t: 0.2, e: 'out', p: { aR: -2.6, zR: 0.5, hR: 0.5, ty: 0 } },
    { t: 0.3, e: 'in', p: { aR: -2.2, zR: 0.6, y: 0.05 } },
    { t: 0.8, e: 'linear', p: { aR: -1.5, zR: 1, hR: 1.2, ty: -6.28, y: 0 } },
    { t: 1, p: { ty: -6.28 } },
  ] },
  // Skybloom: a hop back with the launcher on the shoulder
  skybloom: { hit: 0.05, dur: 1, keys: [
    { t: 0, p: { aR: -2.2, zR: -0.15, hR: 1.2, aL: -1.35, zL: 0.5, tx: -0.25, f: -0.25, y: 0.25, lL: -0.5, lR: 0.3 } },
    { t: 0.2, e: 'out', p: { tx: -0.15, f: -0.3, y: 0, lL: 0, lR: 0 } },
    { t: 0.5, p: { aR: -1.6, hR: 1.57, tx: 0, f: 0 } },
    { t: 1, p: { aR: -1.6, zR: -0.15, hR: 1.57, aL: -1.35, zL: 0.5 } },
  ] },
  // Stitcher: a wide stance, the bolts swept left and right in turn
  stitch_l: { hit: 0.1, dur: 0.3, keys: [
    { t: 0, p: { aR: -1.62, zR: -0.3, hR: 1.5, aL: -1.5, zL: 0.55, ty: 0.15, y: -0.12, sL: 0.4, sR: 0.4 } },
    { t: 1, p: { aR: -1.57, zR: -0.3, hR: 1.57, aL: -1.5, zL: 0.55, ty: -0.2, y: -0.12, sL: 0.4, sR: 0.4 } },
  ] },
  stitch_r: { hit: 0.1, dur: 0.3, keys: [
    { t: 0, p: { aR: -1.62, zR: -0.3, hR: 1.5, aL: -1.5, zL: 0.55, ty: -0.2, y: -0.12, sL: 0.4, sR: 0.4 } },
    { t: 1, p: { aR: -1.57, zR: -0.3, hR: 1.57, aL: -1.5, zL: 0.55, ty: 0.15, y: -0.12, sL: 0.4, sR: 0.4 } },
  ] },
  // Cliffbreaker: Leap Strike drops from high with a flip forward into a two-handed slam
  cliff_leap: { hit: 0.5, dur: 0.8, trail: [0.3, 0.55], fx: { kind: 'dust', r: 1.2, at: 1.5 }, keys: [
    { t: 0, p: { aR: -3, zR: 0, hR: -0.4, aL: -2.9, zL: 0.25, tx: -0.2, y: 1.2, lL: -0.6, lR: 0.3 } },
    { t: 0.3, e: 'linear', p: { aR: -1.4, hR: 1, aL: -1.4, tx: 3.14, y: 2, lL: -1, lR: -1 } },
    { t: 0.5, e: 'in', p: { aR: -0.9, hR: 1.1, aL: -0.85, zL: 0.3, tx: 6.78, y: -0.15, f: 0.2, lL: -0.6, lR: 0.5 } },
    { t: 0.8, e: 'out', p: { aR: -0.6, zR: 0, hR: 1.3, aL: -0.55, zL: 0.3, tx: 6.68, y: -0.14, f: 0.2, lL: -0.6, lR: 0.5 } },
    { t: 1, p: { tx: 6.28 } },
  ] },
  // Penumbra's Shade Flurry: a hop with both claws flung wide, two full spins, the claws crossing out of it
  pen_flurry: { hit: 0.3, dur: 0.55, melee: true, hand: 'both', trail: [0.05, 0.95], fx: { kind: 'ring', r: 3, color: '#b060ff' }, keys: [
    { t: 0.08, e: 'out', p: { aR: -1.7, zR: 1.35, hR: 1.45, aL: -1.7, zL: -1.35, hL: 1.45, ty: 0, tx: 0.1, y: 0.12, lL: -0.3, lR: 0.2, hd: -0.1 } },
    { t: 0.3, e: 'linear', p: { aR: -1.2, aL: -2.05, ty: -3.14, y: 0.2 } },
    { t: 0.55, e: 'linear', p: { aR: -2.05, aL: -1.2, ty: -6.28, y: 0.18 } },
    { t: 0.8, e: 'linear', p: { aR: -1.2, aL: -2.05, ty: -9.42, y: 0.1 } },
    { t: 0.96, e: 'out', p: { aR: -1, zR: -0.65, hR: 1.5, aL: -1, zL: 0.65, hL: 1.5, ty: -12.57, tx: 0.26, y: 0, f: 0.1, lL: -0.35, lR: 0.25 } },
  ] },
  // Eclipse's Eclipse Rake: a leap with both talons high, a slam, and a long drag forward as the claw marks tear away
  ecl_rake: { hit: 0.5, dur: 0.9, melee: true, hand: 'both', trail: [0.34, 0.74], fx: { kind: 'burst', r: 1.5, at: 1.8, color: '#ff9a2a' }, keys: [
    { t: 0.28, e: 'out', p: { aR: -3.1, zR: 0.55, hR: 1.1, aL: -3.1, zL: -0.55, hL: 1.1, tx: -0.28, y: 0.42, lL: -0.6, lR: 0.3, hd: -0.25 } },
    { t: 0.5, e: 'in', p: { aR: -1.2, zR: -0.15, hR: 1.25, aL: -1.2, zL: 0.15, hL: 1.25, tx: 0.55, y: -0.12, f: 0.3, lL: -0.7, lR: 0.55, hd: 0.1 } },
    { t: 0.74, e: 'out', p: { aR: -0.75, zR: -0.2, hR: 1.2, aL: -0.75, zL: 0.2, hL: 1.2, tx: 0.48, y: -0.15, f: 0.38, lL: -0.7, lR: 0.55 } },
    { t: 0.92, p: { tx: 0.15, y: -0.04 } },
  ] },
  // Sinkhole: a two-handed toss from behind the head
  sink_lob: { hit: 0.08, dur: 1, keys: [
    { t: 0, p: { aR: -3, hR: -0.4, aL: -2.9, zL: 0.3, tx: -0.25, y: 0.03 } },
    { t: 0.08, e: 'in', p: { aR: -1.6, hR: 1.2, aL: -1.5, zL: 0.35, tx: 0.3, f: 0.1 } },
    { t: 0.4, e: 'out', p: { aR: -1.3, hR: 1.3, aL: -1.2, tx: 0.15, f: 0.05 } },
    { t: 0.85, p: { aR: -2.8, hR: -0.3, aL: -2.7, zL: 0.3, tx: -0.2, f: 0 } },
    { t: 1, p: { aR: -3, hR: -0.4, aL: -2.9, zL: 0.3, tx: -0.25, y: 0.03 } },
  ] },

  // ---- Ultimates and Strikes: cast moves

  u_sky_call: { hit: 0.5, dur: 1.2, fx: { kind: 'flash', r: 2, color: '#ffe680' }, keys: [
    { t: 0.25, e: 'out', p: { aR: -3.1, zR: 0, hR: 0, aL: -2.6, zL: -0.5, tx: -0.2, y: 0.06, hd: -0.35 } },
    { t: 0.5, p: { aR: -3.1, hR: 0, aL: -2.6, zL: -0.5, tx: -0.2, y: 0.06, hd: -0.35 } },
    { t: 0.7, e: 'in', p: { aR: -1.3, hR: 1.57, aL: -0.6, zL: 0.3, tx: 0.3, y: -0.3, lL: -0.7, lR: 1, hd: 0.1 } },
    { t: 0.95, p: { aR: -1.3, zR: 0, hR: 1.57, aL: -0.6, zL: 0.3, tx: 0.3, y: -0.3, lL: -0.7, lR: 1, hd: 0.1 } },
  ] },
  u_rage: { hit: 0.45, dur: 1, fx: { kind: 'burst', r: 1, color: '#ff3a2a' }, keys: [
    { t: 0.2, e: 'out', p: { aR: -0.6, zR: 0.5, hR: 1, aL: -0.6, zL: -0.5, tx: 0.4, y: -0.2, hd: 0.25 } },
    { t: 0.45, e: 'in', p: { aR: -2.4, zR: 1.2, aL: -2.4, zL: -1.2, tx: -0.25, y: 0.1, hd: -0.4 } },
    { t: 0.8, p: { aR: -2.3, zR: 1.2, hR: 1, aL: -2.3, zL: -1.2, tx: -0.2, y: 0.08, hd: -0.35 } },
  ] },
  // the leap's own arc lifts the hero (`channelTick` 'leap'); the slam lands with it, at 0.5 s
  u_avalanche: { hit: 0.77, dur: 0.65, trail: [0.6, 0.8], fx: { kind: 'ring', r: 2.5, color: '#bfe8ff' }, keys: [
    { t: 0.1, e: 'out', p: { aR: -3.1, zR: 0, hR: -0.6, aL: -3, zL: 0.25, tx: -0.3, lL: -0.6, lR: 0.4 } },
    { t: 0.6, e: 'linear', p: { aR: -3.1, hR: -0.6, aL: -3, zL: 0.25, tx: -0.2, lL: -1, lR: -0.6 } },
    { t: 0.77, e: 'in', p: { aR: -0.6, hR: 1.35, aL: -0.55, zL: 0.3, tx: 0.55, y: -0.25, lL: -0.7, lR: 0.6 } },
    { t: 0.95, p: { aR: -0.6, zR: 0, hR: 1.35, aL: -0.55, zL: 0.3, tx: 0.5, y: -0.24, lL: -0.7, lR: 0.6 } },
  ] },
  u_storm_bow: { hit: 0.45, dur: 1, fx: { kind: 'bolt', r: 1, color: '#8ad8ff' }, keys: [
    { t: 0.3, e: 'out', p: { aL: -3, zL: -0.3, hL: 3, aR: -2.6, zR: 0.4, tx: -0.15, y: 0.05, hd: -0.4 } },
    { t: 0.45, p: { aL: -3, zL: -0.3, hL: 3, aR: -2.6, zR: 0.4, tx: -0.15, y: 0.05, hd: -0.4 } },
    { t: 0.75, e: 'out', p: { aL: -1.57, zL: -1, hL: 1.57, aR: -1.52, zR: 0.95, ty: 1, tx: 0, y: 0, hd: 0 } },
    { t: 1, p: { aL: -1.57, zL: -1, hL: 1.57, aR: -1.52, zR: 0.95, ty: 1 } },
  ] },
  u_bear_call: { hit: 0.35, dur: 1.1, fx: { kind: 'dust', r: 1, at: 2 }, keys: [
    { t: 0.25, e: 'out', p: { aR: -2, zR: -1.1, aL: -2, zL: 1.1, tx: -0.15, hd: -0.2 } },
    { t: 0.5, p: { aR: -2, zR: -1.1, aL: -2, zL: 1.1, tx: -0.2, hd: -0.25 } },
    { t: 0.7, e: 'out', p: { aR: -0.6, zR: 0.3, aL: -1.4, zL: -0.4, tx: 0.1, hd: 0 } },
    { t: 0.82, p: { aL: -1 } },
    { t: 0.94, p: { aL: -1.4, zL: -0.4 } },
  ] },
  u_meteor: { hit: 0.55, dur: 1, fx: { kind: 'burst', r: 0.8, color: '#ff7a1a' }, keys: [
    { t: 0.3, e: 'out', p: { aR: -3, zR: 0.4, hR: 0.3, aL: -3, zL: -0.4, tx: -0.2, y: 0.05, hd: -0.35 } },
    { t: 0.55, e: 'in', p: { aR: -1, zR: 0.2, hR: 1.2, aL: -1, zL: -0.2, tx: 0.35, y: -0.15, hd: 0.1 } },
    { t: 0.85, p: { aR: -1, zR: 0.2, hR: 1.2, aL: -1, zL: -0.2, tx: 0.3, y: -0.12 } },
  ] },
  u_soul_rise: { hit: 0.4, dur: 1.2, fx: { kind: 'burst', r: 1, color: '#5affb0' }, keys: [
    { t: 0.35, e: 'out', p: { aR: -2.8, zR: 0.7, aL: -2.8, zL: -0.7, ty: 0.6, tx: -0.15, y: 0.45, lL: 0.3, lR: 0.3, hd: -0.3 } },
    { t: 0.7, e: 'linear', p: { aR: -2.8, zR: 0.7, aL: -2.8, zL: -0.7, ty: -0.6, tx: -0.15, y: 0.5, lL: 0.3, lR: 0.3, hd: -0.3 } },
  ] },
  // each of Thousand Cuts' strikes: both blades crossing
  u_cuts: { hit: 0.5, dur: 0.2, hand: 'both', trail: [0.1, 0.8], keys: [
    { t: 0, p: { aR: -2.3, zR: 0.7, hR: 0.7, aL: -2.3, zL: -0.7, hL: 0.7, tx: -0.1 } },
    { t: 0.5, e: 'in', p: { aR: -0.8, zR: -0.7, hR: 1.3, aL: -0.8, zL: 0.7, hL: 1.3, tx: 0.3, f: 0.1 } },
    { t: 1, p: { aR: -0.7, zR: -0.75, hR: 1.3, aL: -0.7, zL: 0.75, hL: 1.3, tx: 0.3, f: 0.1 } },
  ] },
  u_mirror: { hit: 0.5, dur: 1.1, fx: { kind: 'burst', r: 1, color: '#d0a0ff' }, keys: [
    { t: 0.05, p: { ty: 0 } },
    { t: 0.4, e: 'linear', p: { aR: -1.5, zR: 1.3, aL: -1.5, zL: -1.3, ty: -6.28, y: 0.15 } },
    { t: 0.55, e: 'out', p: { aR: 0.3, zR: 0.4, aL: -1, zL: 0.8, ty: -6.28, tx: 0.6, y: 0, lL: -0.3, hd: 0.2 } },
    { t: 0.85, p: { aR: 0.3, zR: 0.4, aL: -1, zL: 0.8, ty: -6.28, tx: 0.6, lL: -0.3, hd: 0.2 } },
    { t: 1, p: { ty: -6.28 } },
  ] },
  k_bash: { hit: 0.85, dur: 0.35, keys: [
    { t: 0.1, e: 'out', p: { aL: -1.5, zL: 0.6, aR: 0.4, zR: 0.3, hR: 1.2, ty: 0.5, tx: 0.45, y: -0.1, lL: -0.6, lR: 0.5 } },
    { t: 1, p: { aL: -1.5, zL: 0.6, aR: 0.4, zR: 0.3, hR: 1.2, ty: 0.5, tx: 0.45, y: -0.1, lL: -0.6, lR: 0.5 } },
  ] },
  k_volley: { hit: 0.1, dur: 0.45, keys: [
    { t: 0, p: { aL: -1.57, zL: -1.6, hL: 1.57, aR: -1.5, zR: 0.6, ty: 0.9 } },
    { t: 0.35, e: 'linear', p: { aL: -1.57, zL: -0.3, hL: 1.57, aR: -1.5, zR: 0.9, ty: 0.6 } },
    { t: 0.6, e: 'out', p: { aL: -1.4, zL: -0.6, hL: 1.4, aR: -1.2, zR: 0.6, ty: 0.4 } },
  ] },
  k_force: { hit: 0.1, dur: 0.45, fx: { kind: 'flash', r: 1.2, at: 1.5, color: '#c8a0ff' }, keys: [
    { t: 0, p: { aR: -1, zR: -0.3, aL: -1, zL: 0.3, tx: -0.05 } },
    { t: 0.1, e: 'in', p: { aR: -1.6, zR: -0.25, hR: 1, aL: -1.6, zL: 0.25, tx: 0.25, f: 0.15 } },
    { t: 0.45, e: 'out', p: { aR: -1.55, zR: -0.25, hR: 1, aL: -1.55, zL: 0.25, tx: 0.2, f: 0.12 } },
  ] },
  k_knives: { hit: 0.12, dur: 0.4, keys: [
    { t: 0, p: { aR: -1.5, zR: -1, hR: 1.4, aL: -1.5, zL: 1, hL: 1.4, ty: -0.4 } },
    { t: 0.12, e: 'in', p: { aR: -1.5, zR: 1.2, hR: 1.2, aL: -1.5, zL: -1.2, hL: 1.2, ty: 0.3, tx: 0.1 } },
    { t: 0.45, e: 'out', p: { aR: -1.3, zR: 1.4, aL: -1.3, zL: -1.4, ty: 0.25 } },
  ] },

  // ---- a hero in a cutscene: talking with the off hand, a shrug, a nod, the weapon raised
  cs_talk: { hit: 0, dur: 1.6, keys: [
    { t: 0.2, e: 'out', p: { aL: -0.9, zL: 0.3, hd: 0.08, ty: 0.08 } },
    { t: 0.5, p: { aL: -0.7, zL: -0.2, hd: -0.05 } },
    { t: 0.8, p: { aL: -0.85, zL: 0.2, hd: 0.06 } },
  ] },
  cs_shrug: { hit: 0, dur: 1.2, keys: [
    { t: 0.3, e: 'out', p: { aL: -0.5, zL: -0.6, aR: -0.5, zR: 0.6, hd: 0.15, y: 0.03 } },
    { t: 0.7, p: { aL: -0.5, zL: -0.6, aR: -0.5, zR: 0.6, hd: 0.1 } },
  ] },
  cs_nod: { hit: 0, dur: 0.9, keys: [
    { t: 0.3, p: { hd: 0.35 } },
    { t: 0.55, p: { hd: -0.05 } },
  ] },
  cs_ready: { hit: 0, dur: 1.5, keys: [
    { t: 0.3, e: 'out', p: { aR: -1.2, zR: 0.2, hR: 0.6, aL: -0.8, tx: 0.08 } },
    { t: 0.8, p: { aR: -1.2, zR: 0.2, hR: 0.6, aL: -0.8, tx: 0.08 } },
  ] },
  // the Crossroads' people and the story scenes' gestures, on the off hand where the weapon hand is full
  cs_wave: { hit: 0, dur: 1.4, keys: [
    { t: 0.18, e: 'out', p: { aL: -2.75, zL: -0.65, hd: -0.05 } },
    { t: 0.36, p: { aL: -2.75, zL: -0.25 } },
    { t: 0.54, p: { aL: -2.75, zL: -0.65 } },
    { t: 0.72, p: { aL: -2.75, zL: -0.25 } },
    { t: 0.86, p: { aL: -2.6, zL: -0.45 } },
  ] },
  cs_point: { hit: 0, dur: 1.6, keys: [
    { t: 0.22, e: 'out', p: { aL: -1.6, zL: 0.06, ty: -0.18, tx: 0.06, hd: -0.04 } },
    { t: 0.78, p: { aL: -1.55, zL: 0.06, ty: -0.18, tx: 0.06, hd: -0.04 } },
  ] },
  cs_point_up: { hit: 0, dur: 1.8, keys: [
    { t: 0.25, e: 'out', p: { aL: -2.9, zL: -0.15, tx: -0.08, hd: -0.18 } },
    { t: 0.8, p: { aL: -2.85, zL: -0.15, tx: -0.08, hd: -0.18 } },
  ] },
  cs_present: { hit: 0, dur: 1.6, keys: [
    { t: 0.25, e: 'out', p: { aL: -1.05, zL: -0.75, aR: -0.75, zR: 0.45, ty: 0.12, hd: 0.06 } },
    { t: 0.55, p: { aL: -0.95, zL: -0.9, aR: -0.7, zR: 0.55, ty: -0.12 } },
    { t: 0.8, p: { aL: -1.0, zL: -0.8, aR: -0.7, zR: 0.5, ty: -0.05 } },
  ] },
  cs_arms: { hit: 0, dur: 3, keys: [
    { t: 0.08, e: 'out', p: { aL: -1.25, zL: 0.95, yL: 0.4, aR: -1.2, zR: -0.95, yR: -0.4, hR: 1.2, tx: -0.04 } },
    { t: 0.92, p: { aL: -1.25, zL: 0.95, yL: 0.4, aR: -1.2, zR: -0.95, yR: -0.4, hR: 1.2, tx: -0.04 } },
  ] },
  cs_bow: { hit: 0, dur: 1.4, keys: [
    { t: 0.35, e: 'out', p: { tx: 0.5, hd: 0.3, aL: 0.15, aR: 0.15 } },
    { t: 0.6, p: { tx: 0.48, hd: 0.3 } },
  ] },
  cs_salute: { hit: 0, dur: 1.4, keys: [
    { t: 0.22, e: 'out', p: { aL: -2.75, zL: 0.78, yL: 0.5, hd: -0.05 } },
    { t: 0.75, p: { aL: -2.75, zL: 0.78, yL: 0.5 } },
  ] },
  // seated (the Wanderer on his crate): legs out, the body down onto the seat. Each seated move sets the pose
  // from its first frame (a key at 0) and holds it to its last (a key at 1), so one cuts to the next without standing up
  cs_sit: { hit: 0, dur: 4, keys: [
    { t: 0, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -0.4, aR: -0.4, hd: 0.34, tx: 0.08 } },
    { t: 1, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -0.4, aR: -0.4, hd: 0.34, tx: 0.08 } },
  ] },
  // seated, the head comes up
  cs_sit_up: { hit: 0, dur: 2, keys: [
    { t: 0, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -0.4, aR: -0.4, hd: 0.34, tx: 0.08 } },
    { t: 0.35, e: 'out', p: { hd: -0.06, tx: -0.02 } },
    { t: 1, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -0.4, aR: -0.4, hd: -0.04, tx: -0.02 } },
  ] },
  // seated, counting on the off hand
  cs_sit_talk: { hit: 0, dur: 3, keys: [
    { t: 0, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -0.4, zL: 0, aR: -0.4, hd: -0.04, tx: -0.02 } },
    { t: 0.12, e: 'out', p: { aL: -1.05, zL: 0.28, hd: 0.02 } },
    { t: 0.3, p: { aL: -1.2, zL: 0.24 } },
    { t: 0.48, p: { aL: -1.02, zL: 0.3, hd: -0.03 } },
    { t: 0.66, p: { aL: -1.2, zL: 0.24 } },
    { t: 0.84, p: { aL: -1.05, zL: 0.28, hd: 0.02 } },
    { t: 1, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -1.05, zL: 0.28, aR: -0.4, hd: 0.02, tx: -0.02 } },
  ] },
  // seated, a lean and a tap on what lies at his feet
  cs_sit_tap: { hit: 0, dur: 2, keys: [
    { t: 0, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -1.05, zL: 0.28, aR: -0.4, hd: 0.02, tx: -0.02 } },
    { t: 0.25, e: 'out', p: { aR: -0.95, zR: 0.05, tx: 0.34, hd: 0.32, aL: -0.45, zL: 0 } },
    { t: 0.42, p: { aR: -0.8, tx: 0.31 } },
    { t: 0.58, p: { aR: -0.95, tx: 0.34 } },
    { t: 1, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -0.45, zL: 0, aR: -0.55, zR: 0.05, hd: 0.08, tx: 0.12 } },
  ] },
  // both hands up to the head, as if lifting off a helmet (the Tailor, on hiding it)
  cs_helm: { hit: 0, dur: 1.8, keys: [
    { t: 0.22, e: 'out', p: { aL: -2.85, zL: 0.6, aR: -2.85, zR: -0.6, hd: 0.06 } },
    { t: 0.45, p: { aL: -3.05, zL: 0.52, aR: -3.05, zR: -0.52, y: 0.03, hd: -0.04 } },
    { t: 0.7, p: { aL: -3.05, zL: 0.52, aR: -3.05, zR: -0.52, y: 0.03, hd: -0.04 } },
  ] },
  // the trainers: a fist to the chest (the Warrior)
  cs_chest: { hit: 0, dur: 1.4, keys: [
    { t: 0.25, e: 'out', p: { aR: -1.45, zR: -0.95, yR: -0.3, hd: 0.06 } },
    { t: 0.4, p: { aR: -1.35, zR: -1.0, yR: -0.3 } },
    { t: 0.75, p: { aR: -1.4, zR: -0.95, yR: -0.3 } },
  ] },
  // seated, restringing a bow across the knees (the Ranger), held from its first frame to its last
  cs_sit_str: { hit: 0, dur: 4, keys: [
    { t: 0, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -1.05, zL: 0.2, aR: -0.95, zR: -0.3, hd: 0.36, tx: 0.12 } },
    { t: 0.25, p: { aR: -0.7, zR: -0.1 } },
    { t: 0.5, p: { aR: -1.0, zR: -0.35 } },
    { t: 0.75, p: { aR: -0.7, zR: -0.1 } },
    { t: 1, p: { y: -0.5, lL: -1.45, lR: -1.45, sL: 0.06, sR: -0.06, aL: -1.05, zL: 0.2, aR: -0.95, zR: -0.3, hd: 0.36, tx: 0.12 } },
  ] },
  // a palm held up before the chest, a flame on it (the Mage), held to its last frame
  cs_palm: { hit: 0, dur: 4, keys: [
    { t: 0.08, e: 'out', p: { aR: -1.25, zR: -0.3, yR: 1.4, hd: 0.14, tx: 0.02 } },
    { t: 1, p: { aR: -1.25, zR: -0.3, yR: 1.4, hd: 0.14, tx: 0.02 } },
  ] },
  // a dagger tossed up from the hand and caught (the Rogue)
  cs_flip: { hit: 0, dur: 0.8, keys: [
    { t: 0.3, e: 'out', p: { aR: -1.75, zR: -0.1, hd: -0.08 } },
    { t: 0.65, p: { aR: -1.15, zR: -0.1, hd: 0.02 } },
  ] },
  // a throw: the arm back, then through
  cs_throw: { hit: 0, dur: 1, keys: [
    { t: 0.3, e: 'out', p: { aR: -0.3, zR: 0.4, ty: -0.35, tx: -0.06 } },
    { t: 0.45, e: 'in', p: { aR: -1.75, zR: -0.1, ty: 0.3, tx: 0.12 } },
    { t: 0.7, p: { aR: -1.55, zR: -0.05, ty: 0.25, tx: 0.08 } },
  ] },
  // a look down, held (the Rift Keeper on how deep it goes)
  cs_lookdown: { hit: 0, dur: 1.8, keys: [
    { t: 0.3, e: 'out', p: { hd: 0.42, tx: 0.06 } },
    { t: 0.85, p: { hd: 0.4, tx: 0.05 } },
  ] },
  cs_lookup: { hit: 0, dur: 2, keys: [
    { t: 0.25, e: 'out', p: { hd: -0.38, tx: -0.14, y: -0.02 } },
    { t: 0.9, p: { hd: -0.36, tx: -0.13 } },
  ] },
  cs_hammer: { hit: 0.45, dur: 0.9, keys: [
    { t: 0.3, e: 'out', p: { aR: -2.7, zR: 0.25, hR: -0.2, tx: -0.12, hd: 0.1 } },
    { t: 0.45, e: 'in', p: { aR: -0.55, zR: 0.1, hR: 0.4, tx: 0.24, hd: 0.25 } },
    { t: 0.7, p: { aR: -0.6, zR: 0.1, hR: 0.4, tx: 0.2, hd: 0.2 } },
  ] },
  cs_fold: { hit: 0, dur: 1.6, keys: [
    { t: 0.2, e: 'out', p: { aL: -1.0, zL: 0.35, aR: -1.0, zR: -0.35, hd: 0.3, tx: 0.08 } },
    { t: 0.45, p: { aL: -1.1, zL: 0.05, aR: -1.1, zR: -0.05, hd: 0.3, tx: 0.08 } },
    { t: 0.7, p: { aL: -0.95, zL: 0.4, aR: -0.95, zR: -0.4, hd: 0.3, tx: 0.08 } },
    { t: 0.88, p: { aL: -1.05, zL: 0.15, aR: -1.05, zR: -0.15, hd: 0.28 } },
  ] },
  cs_count: { hit: 0, dur: 1.6, keys: [
    { t: 0.15, e: 'out', p: { aL: -0.95, zL: 0.3, hd: 0.35, tx: 0.1 } },
    { t: 0.35, p: { aL: -0.8, zL: 0.38, hd: 0.35, tx: 0.1 } },
    { t: 0.55, p: { aL: -0.95, zL: 0.3, hd: 0.35, tx: 0.1 } },
    { t: 0.75, p: { aL: -0.8, zL: 0.38, hd: 0.33, tx: 0.1 } },
  ] },
  cs_write: { hit: 0, dur: 1.6, keys: [
    { t: 0.15, e: 'out', p: { aL: -0.75, zL: 0.4, aR: -0.85, zR: -0.25, hd: 0.38, tx: 0.12 } },
    { t: 0.35, p: { aL: -0.75, zL: 0.4, aR: -0.9, zR: -0.15, hd: 0.38, tx: 0.12 } },
    { t: 0.55, p: { aL: -0.75, zL: 0.4, aR: -0.82, zR: -0.3, hd: 0.38, tx: 0.12 } },
    { t: 0.75, p: { aL: -0.75, zL: 0.4, aR: -0.9, zR: -0.12, hd: 0.36, tx: 0.12 } },
  ] },
  cs_string: { hit: 0, dur: 1.8, keys: [
    { t: 0.15, e: 'out', p: { aL: -1.35, zL: 0.15, aR: -1.1, zR: -0.35, hd: 0.28, tx: 0.1 } },
    { t: 0.45, p: { aL: -1.35, zL: 0.15, aR: -0.85, zR: -0.1, hd: 0.28, tx: 0.1 } },
    { t: 0.75, p: { aL: -1.35, zL: 0.15, aR: -1.15, zR: -0.38, hd: 0.26, tx: 0.1 } },
  ] },
  cs_cast: { hit: 0, dur: 2, keys: [
    { t: 0.25, e: 'out', p: { aL: -2.45, zL: -0.35, aR: -2.45, zR: 0.35, tx: -0.16, hd: -0.25 } },
    { t: 0.9, p: { aL: -2.5, zL: -0.3, aR: -2.5, zR: 0.3, tx: -0.18, hd: -0.28 } },
  ] },
  cs_kneel: { hit: 0, dur: 2.5, keys: [
    { t: 0.12, e: 'out', p: { y: -0.55, lL: -1.5, lR: 1.0, tx: 0.16, hd: 0.25, aL: -0.2, aR: -0.2 } },
    { t: 0.95, p: { y: -0.55, lL: -1.5, lR: 1.0, tx: 0.16, hd: 0.25, aL: -0.2, aR: -0.2 } },
  ] },
  cs_shade: { hit: 0, dur: 1.6, keys: [
    { t: 0.12, e: 'out', p: { aL: -2.4, zL: 0.55, yL: 0.4, hd: 0.15, tx: -0.08, f: -0.12 } },
    { t: 0.85, p: { aL: -2.35, zL: 0.55, yL: 0.4, hd: 0.12, tx: -0.06 } },
  ] },
};

export function isMove(id: string | null | undefined): boolean {
  return !!id && Object.prototype.hasOwnProperty.call(MOVES, id);
}

export function ease(e: Ease, x: number): number {
  switch (e) {
    case 'linear':
      return x;
    case 'in':
      return x * x;
    case 'out':
      return 1 - (1 - x) * (1 - x);
    case 'step':
      return x < 1 ? 0 : 1;
    default:
      return x * x * (3 - 2 * x);
  }
}

/** One channel at `u` (0–1) of a move: from the keys that set it, from and back to `rest` at the ends. */
export function channelAt(def: MoveDef, c: Channel, u: number, rest: number): number {
  let t0 = 0;
  let v0 = rest;
  for (const k of def.keys) {
    const v = k.p[c];
    if (v === undefined) continue;
    if (k.t >= u) {
      if (k.t <= t0) return v;
      return v0 + (v - v0) * ease(k.e ?? 'inOut', (u - t0) / (k.t - t0));
    }
    t0 = k.t;
    v0 = v;
  }
  if (t0 >= 1) return v0;
  return v0 + (rest - v0) * ease('inOut', (u - t0) / (1 - t0));
}

/**
 * Every channel of a move at `u` into `out` (no allocation): `rest` holds the
 * rest pose's values (the walk's arms and legs; 0 for the others).
 */
export function samplePose(def: MoveDef, u: number, rest: Readonly<Record<Channel, number>>, out: Record<Channel, number>): Record<Channel, number> {
  for (const c of CHANNELS) out[c] = channelAt(def, c, u, rest[c]);
  return out;
}

/** A pose of all zeros, to fill. */
export function blankPose(): Record<Channel, number> {
  return Object.fromEntries(CHANNELS.map((c) => [c, 0])) as Record<Channel, number>;
}

/**
 * When a move's strike frame comes, s after it starts, for a play of `dur` s:
 * `dur × hit`, a melee move's held to 0.05–0.16 s. An action
 * without keys (`slam`, `whirl` …) strikes at 45% of its swing in that window.
 */
export function strikeDelay(id: string, dur: number): number {
  const def = isMove(id) ? MOVES[id] : null;
  if (def && !def.melee) return dur * def.hit;
  return clamp(dur * (def ? def.hit : 0.45), STRIKE_MIN, STRIKE_MAX);
}

/**
 * Where a move is, 0 to 1, at `t` s into a play of `dur` s whose strike frame
 * comes at `strike` s: the move's own time is stretched before and after its
 * strike frame so the frame falls exactly there.
 */
export function moveTime(def: MoveDef, t: number, dur: number, strike: number | null): number {
  const e = clamp(t / dur, 0, 1);
  if (strike === null || dur <= 0) return e;
  const s = clamp(strike / dur, 0.001, 0.999);
  const h = clamp(def.hit, 0.001, 0.999);
  return e < s ? (h * e) / s : h + ((1 - h) * (e - s)) / (1 - s);
}

/** A hero's weapon trail by subclass and class: the colors its swing slashes have. */
export function heroTrailColor(cls: string, sub: string | null): string {
  return sub === 'paladin' ? '#ffe680' : sub === 'berserker' ? '#ff6a4a' : sub === 'juggernaut' ? '#bfe8ff' : cls === 'rogue' ? '#c8c8ff' : '#ffffff';
}

const r2 = (v: number) => String(Math.round(v * 100) / 100);

/** A move as this file writes it (the pose editor's Copy). */
export function moveText(id: string, def: MoveDef): string {
  const head = [`hit: ${r2(def.hit)}`];
  if (def.dur !== undefined) head.push(`dur: ${r2(def.dur)}`);
  if (def.melee) head.push('melee: true');
  if (def.trail) head.push(`trail: [${def.trail.map(r2).join(', ')}]`);
  if (def.hand) head.push(`hand: '${def.hand}'`);
  if (def.fx) head.push(`fx: { ${Object.entries(def.fx).map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : r2(v as number)}`).join(', ')} }`);
  const keys = def.keys.map((k) => {
    const p = CHANNELS.filter((c) => k.p[c] !== undefined).map((c) => `${c}: ${r2(k.p[c]!)}`);
    return `    { t: ${r2(k.t)}${k.e ? `, e: '${k.e}'` : ''}, p: { ${p.join(', ')} } },`;
  });
  return `  ${/^[a-z_][a-z0-9_]*$/.test(id) ? id : `'${id}'`}: { ${head.join(', ')}, keys: [\n${keys.join('\n')}\n  ] },`;
}
