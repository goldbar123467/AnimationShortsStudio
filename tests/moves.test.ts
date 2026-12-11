import { describe, expect, it } from 'vitest';
import { CHANNELS, CHANNEL_INFO, MOVES, STRIKE_MAX, STRIKE_MIN, blankPose, channelAt, moveText, moveTime, samplePose, strikeDelay, type MoveDef } from '../src/cast/moves';
import { CLASS_LOOKS } from '../src/cast/catalog';

const def: MoveDef = {
  hit: 0.4,
  melee: true,
  keys: [
    { t: 0.2, p: { aR: -2 } },
    { t: 0.6, e: 'linear', p: { aR: 1, ty: 1 } },
  ],
};

describe('keyed moves', () => {
  it('glides from the rest pose into the first key and back to it after the last', () => {
    expect(channelAt(def, 'aR', 0, 0.3)).toBeCloseTo(0.3);
    expect(channelAt(def, 'aR', 0.2, 0.3)).toBeCloseTo(-2);
    expect(channelAt(def, 'aR', 1, 0.3)).toBeCloseTo(0.3);
    // a channel no key sets stays at rest
    expect(channelAt(def, 'zL', 0.5, -0.4)).toBeCloseTo(-0.4);
  });

  it('eases each channel by the key it glides into', () => {
    // linear into the key at 0.6: halfway is the middle
    expect(channelAt(def, 'aR', 0.4, 0)).toBeCloseTo(-0.5);
    // ty is set only at 0.6: from rest at 0, smoothstep
    expect(channelAt(def, 'ty', 0.3, 0)).toBeCloseTo(0.5);
  });

  it('samples every channel into a reused pose', () => {
    const rest = blankPose();
    const out = blankPose();
    expect(samplePose(def, 0.6, rest, out)).toBe(out);
    expect(out.aR).toBeCloseTo(1);
    expect(out.ty).toBeCloseTo(1);
  });

  it('lands a melee strike frame in the 0.05–0.16 s window, a shot on its own frame', () => {
    expect(strikeDelay('swing', 0.42)).toBeCloseTo(0.16);
    expect(strikeDelay('swing', 0.3)).toBeCloseTo(0.114);
    expect(strikeDelay('swing', 0.05)).toBeCloseTo(STRIKE_MIN);
    expect(strikeDelay('whirl', 1.2)).toBeCloseTo(STRIKE_MAX);
    expect(strikeDelay('shoot', 0.4)).toBeCloseTo(0.4 * MOVES.shoot.hit);
  });

  it('keeps the hits where they were (19 D1): the swing at 38%, the rest at 45%, in the window', () => {
    for (const dur of [0.1, 0.25, 0.3, 0.42, 1]) {
      const clamp = (v: number) => Math.min(STRIKE_MAX, Math.max(STRIKE_MIN, v));
      expect(strikeDelay('swing', dur)).toBeCloseTo(clamp(dur * 0.38));
      expect(strikeDelay('swing2', dur)).toBeCloseTo(clamp(dur * 0.45));
      expect(strikeDelay('thrust', dur)).toBeCloseTo(clamp(dur * 0.45));
    }
  });

  it('stretches the move round its strike frame so the frame falls on the strike', () => {
    const strike = 0.16;
    const dur = 0.42;
    expect(moveTime(def, strike, dur, strike)).toBeCloseTo(def.hit);
    expect(moveTime(def, 0, dur, strike)).toBeCloseTo(0);
    expect(moveTime(def, dur, dur, strike)).toBeCloseTo(1);
    expect(moveTime(def, dur / 2, dur, null)).toBeCloseTo(0.5);
  });

  it('writes a move as moves.ts does', () => {
    const t = moveText('demo', def);
    expect(t).toContain("demo: { hit: 0.4, melee: true, keys: [");
    expect(t).toContain("{ t: 0.6, e: 'linear', p: { aR: 1, ty: 1 } },");
  });

  it('describes every channel for the editor, and every move keys known channels in order', () => {
    for (const c of CHANNELS) expect(CHANNEL_INFO[c].min).toBeLessThan(CHANNEL_INFO[c].max);
    for (const [id, m] of Object.entries(MOVES)) {
      expect(m.keys.length, id).toBeGreaterThan(0);
      expect(m.hit, id).toBeGreaterThanOrEqual(0);
      expect(m.hit, id).toBeLessThan(1);
      for (let i = 0; i < m.keys.length; i++) {
        const k = m.keys[i];
        expect(k.t, id).toBeGreaterThanOrEqual(i ? m.keys[i - 1].t : 0);
        expect(k.t, id).toBeLessThanOrEqual(1);
        for (const c of Object.keys(k.p)) expect(CHANNELS as readonly string[], `${id}: ${c}`).toContain(c);
      }
      if (m.trail) expect(m.trail[0], id).toBeLessThan(m.trail[1]);
    }
  });

  it('turns a hero model through a move and leaves the rest pose after it', async () => {
    // the server's canvas stand-ins, so a hero's painted skin builds outside a browser
    await import('./shims');
    const { buildHero } = await import('../src/cast/Model');
    const m = buildHero(CLASS_LOOKS.warrior.look, 'sword');
    expect(m.handR).not.toBeNull();
    expect(m.reachR).toBeGreaterThan(0.8);
    m.update(0, 0);
    const rest = m.armR!.rotation.x;
    m.play('swing', 0.42, strikeDelay('swing', 0.42));
    m.update(0.16, 0);
    // at the strike frame the arm is coming down from overhead
    expect(m.moveAt()).toBeCloseTo(MOVES.swing.hit, 2);
    expect(m.armR!.rotation.x).toBeLessThan(-1);
    m.update(0.5, 0);
    expect(m.action).toBeNull();
    expect(m.armR!.rotation.x).toBeCloseTo(rest);
    expect(m.body.position.z).toBe(0);
  });

  it('turns the weapon hands of the low-detail hero too', async () => {
    await import('./shims');
    const { buildHero } = await import('../src/cast/Model');
    const m = buildHero(CLASS_LOOKS.rogue.look, 'daggers', true);
    expect(m.handR).not.toBeNull();
    expect(m.handL).not.toBeNull();
    m.play('dg_cross', 0.32, strikeDelay('dg_cross', 0.32));
    m.update(strikeDelay('dg_cross', 0.32), 0);
    expect(m.handR!.rotation.x).toBeGreaterThan(1);
    expect(m.handL!.rotation.x).toBeGreaterThan(1);
  });
});
