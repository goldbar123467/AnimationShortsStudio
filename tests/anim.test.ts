// The jointed rig's clips and mixer: eases, how a channel glides from the base and back,
// loops and holds, masks, crossfades and the scarf's springs.

import { describe, expect, it } from 'vitest';
import { EASES, UPPER_MASK, blendPose, channel, compile, ease, newPose, restPose, sampleClip, scalarAt, type ClipDef } from '../src/anim/clip';
import { Mixer, type Locomotion } from '../src/anim/mixer';

const at = (c: ClipDef, u: number, base = restPose()) => sampleClip(compile(c), u, base, newPose());
const sh = channel('shR.x');

describe('clips', () => {
  it('every ease starts at 0 and ends at 1', () => {
    for (const e of EASES) {
      expect(ease(e, 0)).toBeCloseTo(0);
      expect(ease(e, 1)).toBeCloseTo(1);
    }
    expect(ease('back', 0.7)).toBeGreaterThan(1);
  });

  it('a channel glides from the base to its keys and back, and hits each key exactly', () => {
    const c: ClipDef = { dur: 1, keys: [{ t: 0.25, p: { shR: [-2] } }, { t: 0.75, p: { shR: [-1] } }] };
    const base = restPose();
    base[sh] = 0.3;
    expect(at(c, 0, base)[sh]).toBeCloseTo(0.3);
    expect(at(c, 0.25, base)[sh]).toBeCloseTo(-2);
    expect(at(c, 0.75, base)[sh]).toBeCloseTo(-1);
    expect(at(c, 1, base)[sh]).toBeCloseTo(0.3);
    // channels it does not name stay the base's
    expect(at(c, 0.5, base)[channel('shL.x')]).toBe(0);
    expect(at(c, 0.5, base)[scalarAt('claws')]).toBe(1);
  });

  it('a key sets only the axes it gives', () => {
    const c: ClipDef = { dur: 1, keys: [{ t: 0, p: { elR: [-1.2] } }, { t: 1, p: { elR: [-1.2] } }] };
    const p = at(c, 0.5);
    expect(p[channel('elR.x')]).toBeCloseTo(-1.2);
    expect(p[channel('elR.y')]).toBe(0);
  });

  it('holds its last key when asked, and wraps when it loops', () => {
    const hold: ClipDef = { dur: 1, hold: true, keys: [{ t: 0.5, p: { py: -0.8 } }] };
    expect(at(hold, 1)[scalarAt('py')]).toBeCloseTo(-0.8);
    const loop: ClipDef = { dur: 1, loop: true, keys: [{ t: 0, p: { hipL: [-0.6] } }, { t: 0.5, p: { hipL: [0.6] } }] };
    const ch = channel('hipL.x');
    expect(at(loop, 0)[ch]).toBeCloseTo(-0.6);
    expect(at(loop, 0.5)[ch]).toBeCloseTo(0.6);
    expect(at(loop, 1)[ch]).toBeCloseTo(-0.6);
    expect(at(loop, 1.25)[ch]).toBeCloseTo(at(loop, 0.25)[ch]);
    // smooth through the wrap: no jump either side of it
    expect(Math.abs(at(loop, 0.999)[ch] - at(loop, 0.001)[ch])).toBeLessThan(0.02);
  });

  it('a stepped key jumps, a linear one is half way at half time', () => {
    const c: ClipDef = { dur: 1, hold: true, keys: [{ t: 0, p: { propS: 0 } }, { t: 0.5, e: 'step', p: { propS: 1 } }, { t: 1, e: 'linear', p: { propS: 0 } }] };
    expect(at(c, 0.49)[scalarAt('propS')]).toBe(0);
    expect(at(c, 0.5)[scalarAt('propS')]).toBe(1);
    expect(at(c, 0.75)[scalarAt('propS')]).toBeCloseTo(0.5);
  });

  it('the upper mask leaves the legs and the hips alone', () => {
    const a = restPose();
    const b = restPose();
    b[channel('hipL.x')] = 1;
    b[channel('hips.y')] = 1;
    b[scalarAt('py')] = 1;
    b[channel('shR.x')] = 1;
    const o = blendPose(a, b, 1, UPPER_MASK, newPose());
    expect(o[channel('hipL.x')]).toBe(0);
    expect(o[channel('hips.y')]).toBe(0);
    expect(o[scalarAt('py')]).toBe(0);
    expect(o[channel('shR.x')]).toBe(1);
  });
});

const LOCO: Locomotion = {
  idle: { dur: 2, loop: true, keys: [{ t: 0, p: { shR: [0.1] } }, { t: 0.5, p: { shR: [0.15] } }] },
  walk: { dur: 1, loop: true, keys: [{ t: 0, p: { hipL: [-0.5] } }, { t: 0.5, p: { hipL: [0.5] } }] },
  run: { dur: 1, loop: true, keys: [{ t: 0, p: { hipL: [-1] } }, { t: 0.5, p: { hipL: [1] } }] },
  walkStride: 1.6,
  runStride: 3.2,
  walkAt: 2,
  runAt: 6,
};
const still = { speed: 0, accel: 0, turn: 0, look: null };

describe('the mixer', () => {
  it('cycles the gait by distance: twice the speed, twice the phase', () => {
    const a = new Mixer({}, LOCO);
    const b = new Mixer({}, LOCO);
    for (let i = 0; i < 10; i++) {
      a.update(0.01, { ...still, speed: 7 });
      b.update(0.005, { ...still, speed: 7 });
    }
    expect(a.phase).toBeCloseTo(2 * b.phase, 5);
    expect(a.phase).toBeCloseTo((7 * 0.1) / 3.2, 5);
  });

  it('plays an action, fades it in, and fades back to the base when it ends', () => {
    const swing: ClipDef = { dur: 0.4, keys: [{ t: 0.5, p: { shR: [-2.5] } }] };
    const m = new Mixer({ swing }, LOCO);
    for (let i = 0; i < 30; i++) m.update(1 / 60, still);
    const before = m.pose[sh];
    m.play('swing', { fade: 0.1 });
    m.update(1 / 60, still);
    // one frame in, mostly the old pose still
    expect(Math.abs(m.pose[sh] - before)).toBeLessThan(0.5);
    for (let i = 0; i < 11; i++) m.update(1 / 60, still);
    expect(m.pose[sh]).toBeLessThan(-2.2);
    expect(m.action?.id).toBe('swing');
    for (let i = 0; i < 40; i++) m.update(1 / 60, still);
    expect(m.action).toBeNull();
    expect(m.pose[sh]).toBeGreaterThan(-0.3);
  });

  it('an upper-body clip keeps the legs running', () => {
    const slash: ClipDef = { dur: 1, mask: 'upper', hold: true, keys: [{ t: 0, p: { shR: [-2], hipL: [1.5] } }] };
    const m = new Mixer({ slash }, LOCO);
    m.play('slash', { fade: 0 });
    const legs: number[] = [];
    for (let i = 0; i < 30; i++) legs.push(m.update(1 / 30, { ...still, speed: 7 })[channel('hipL.x')]);
    expect(Math.max(...legs) - Math.min(...legs)).toBeGreaterThan(0.5);
    expect(m.pose[sh]).toBeCloseTo(-2, 1);
  });

  it('the scarf streams back at a run and settles still', () => {
    const m = new Mixer({}, LOCO);
    const s1 = channel('scarf1.x');
    for (let i = 0; i < 120; i++) m.update(1 / 60, still);
    const rest = m.pose[s1];
    for (let i = 0; i < 120; i++) m.update(1 / 60, { ...still, speed: 8 });
    expect(m.pose[s1]).toBeGreaterThan(rest + 0.5);
    for (let i = 0; i < 240; i++) m.update(1 / 60, still);
    expect(m.pose[s1]).toBeCloseTo(rest, 1);
  });
});
