// Every sound the kit names makes sound, every bed starts and stops, and the cap
// on sounds alive holds. A fake audio context counts the sources started.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioSys, BED_KINDS, SFX_NAMES, VOICE_HARD, VOICE_SOFT } from '../src/fx/Audio';

const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {} });

function fakeCtx() {
  const log = { started: 0, stopped: 0 };
  const node = () => ({ connect: (n: unknown) => n });
  const source = () => ({ ...node(), start: () => void log.started++, stop: () => void log.stopped++, onended: null as null | (() => void) });
  const ctx = {
    state: 'running',
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    createGain: () => ({ ...node(), gain: param() }),
    createOscillator: () => ({ ...source(), type: 'sine', frequency: param() }),
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', frequency: param(), Q: param() }),
    createBufferSource: () => ({ ...source(), buffer: null, loop: false, playbackRate: param() }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param() }),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
    resume: () => Promise.resolve(),
  };
  return { ctx, log };
}

/** A sound system on the fake context, its gains built as `ensure` builds them. */
function system() {
  const { ctx, log } = fakeCtx();
  vi.stubGlobal('window', { AudioContext: function () { return ctx; }, setInterval: () => 1 });
  const a = new AudioSys();
  a.ensure();
  return { a, log };
}

beforeEach(() => vi.spyOn(performance, 'now').mockReturnValue(1e9));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the sound kit', () => {
  it('makes a sound for every name it knows', () => {

    for (const name of SFX_NAMES) {
      const { a, log } = system();
      a.play(name, 0.8);
      expect(log.started, name).toBeGreaterThan(0);
    }
  });

  it('starts and stops every bed', () => {
    for (const kind of BED_KINDS) {
      const { a, log } = system();
      const bed = a.bed(kind, 0.8);
      expect(log.started, `${kind} starts`).toBeGreaterThan(0);
      expect(a.bedsPlaying).toEqual([kind]);
      bed.level(0.3);
      bed.stop();
      expect(a.bedsPlaying).toEqual([]);
      expect(log.stopped, `${kind} stops`).toBeGreaterThan(0);
    }
  });

  it('drops a quiet sound past the soft cap and every sound past the hard cap', () => {
    const { a, log } = system();
    a.alive = VOICE_SOFT;
    a.play('cloth', 0.3);
    expect(log.started, 'a quiet rustle is dropped').toBe(0);
    a.play('boom', 1);
    expect(log.started, 'a boom still plays').toBeGreaterThan(0);
    const before = log.started;
    a.alive = VOICE_HARD;
    a.play('explosion', 1);
    expect(log.started, 'nothing past the hard cap').toBe(before);
  });
});

describe('what plays unasked', () => {
  it('hears a sound whole up close and nothing far off, quieter between', async () => {
    const { HEAR_FAR, HEAR_NEAR, heardAt, stride, STEP_SFX } = await import('../src/engine/sound');
    expect(heardAt(HEAR_NEAR)).toBe(1);
    expect(heardAt(HEAR_FAR)).toBe(0);
    expect(heardAt((HEAR_NEAR + HEAR_FAR) / 2)).toBeGreaterThan(0);
    expect(heardAt((HEAR_NEAR + HEAR_FAR) / 2)).toBeLessThan(0.5);
    expect(stride(6)).toBeGreaterThan(stride(1.5));
    for (const s of Object.values(STEP_SFX)) expect(SFX_NAMES).toContain(s);
  });
});
