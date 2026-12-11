// The script's clock: typed lines and their beats, a word's time, which set a moment is shot on, the camera's path
// through its keys and an actor's place along its path.

import { describe, expect, it } from 'vitest';
import { BEAT, TYPE_CPS, camAt, faceAt, lineTime, placeAt, setAt, shotAt, typedAt, warpSpeed, wordAt, type CutsceneScript, type Shot } from '../src/engine/script';

describe('beats and words', () => {
  it('a beat pauses the typing and lengthens the line by its pause', () => {
    const line = 'Five lanterns.| Then none.';
    expect(lineTime(line) - lineTime('Five lanterns. Then none.')).toBeCloseTo(BEAT, 5);
    const first = 'Five lanterns.'.length / TYPE_CPS;
    expect(typedAt(line, first + 0.01)).toBe(14);
    expect(typedAt(line, first + BEAT - 0.01)).toBe(14);
    expect(typedAt(line, first + BEAT + 0.1)).toBeGreaterThan(14);
    expect(typedAt(line, 99)).toBe('Five lanterns. Then none.'.length);
  });

  it('places a word where it starts to show, after the beats before it', () => {
    const line = 'One.| Two.| Three.';
    expect(wordAt(line, 'One')).toBe(0);
    expect(wordAt(line, 'Two')).toBeCloseTo(5 / TYPE_CPS + BEAT, 5);
    expect(wordAt(line, 'Three')).toBeGreaterThan(wordAt(line, 'Two'));
    expect(typedAt(line, wordAt(line, 'Three') + 0.001)).toBeGreaterThanOrEqual(10);
    expect(wordAt(line, 'missing')).toBe(0);
  });
});

describe('shots and sets', () => {
  const s = { shots: [{ at: 0, name: 'a', cam: [], set: 'x' }, { at: 5, name: 'b', cam: [] }, { at: 9, name: 'c', cam: [], set: 'y' }], warps: [{ from: 2, to: 3, speed: 0.25 }] } as unknown as CutsceneScript;

  it('shoots each moment on its shot’s set, else the first set named', () => {
    expect(setAt(s, 1)).toBe('x');
    expect(setAt(s, 6)).toBe('x');
    expect(setAt(s, 10)).toBe('y');
    expect(shotAt(s, 5).name).toBe('b');
  });

  it('slows the clock only inside a warp', () => {
    expect(warpSpeed(s, 1.9)).toBe(1);
    expect(warpSpeed(s, 2.5)).toBe(0.25);
    expect(warpSpeed(s, 3)).toBe(1);
  });
});

describe('the camera and the actors', () => {
  it('eases a two-key shot from one key to the other and holds past its ends', () => {
    const sh: Shot = { at: 0, name: 'a', cam: [{ t: 0, p: [0, 1, 0], l: [0, 1, 5], fov: 30 }, { t: 2, p: [4, 1, 0], l: [0, 1, 5], fov: 50 }] };
    expect(camAt(sh, -1).p[0]).toBe(0);
    expect(camAt(sh, 1).p[0]).toBeCloseTo(2, 5);
    expect(camAt(sh, 0.5).p[0]).toBeLessThan(1);
    expect(camAt(sh, 1).fov).toBeGreaterThan(30);
    expect(camAt(sh, 9).p[0]).toBe(4);
  });

  it('glides a longer shot through every key', () => {
    const sh: Shot = { at: 0, name: 'a', cam: [0, 1, 2, 3].map((t) => ({ t, p: [t * 2, 1, 0] as const, l: [0, 0, 0] as const })) };
    for (const k of sh.cam) expect(camAt(sh, k.t).p[0]).toBeCloseTo(k.p[0], 5);
  });

  it('moves along a path by each key’s ease, and a cut holds until its own time', () => {
    const path = [
      { t: 0, x: 0, z: 0 },
      { t: 2, x: 2, z: 0, e: 'linear' as const },
      { t: 4, x: 10, z: 0, e: 'cut' as const, face: 'walk' },
    ];
    expect(placeAt(path, 1).x).toBeCloseTo(1, 5);
    expect(placeAt(path, 3.9).x).toBe(2);
    expect(placeAt(path, 4.01).x).toBe(10);
    expect(faceAt(path, 3)).toBeNull();
    expect(faceAt(path, 4)).toBe('walk');
  });
});

describe('framing', () => {
  it('keeps a wide lens as it is and widens it for a tall frame', async () => {
    const { framing } = await import('../src/engine/frame');
    expect(framing('16:9').lens(32)).toBe(32);
    expect(framing('2.39:1').lens(32)).toBe(32);
    const tall = framing('9:16').lens(32);
    expect(tall).toBeGreaterThan(48);
    expect(tall).toBeLessThan(62);
    expect(framing('1:1').lens(32)).toBeGreaterThan(32);
    expect(framing('1:1').lens(32)).toBeLessThan(tall);
  });

  it('aims so a face lands where it is asked, in any frame', async () => {
    const { framing } = await import('../src/engine/frame');
    const { PerspectiveCamera, Vector3 } = await import('three');
    for (const [aspect, ar] of [['16:9', 16 / 9], ['9:16', 9 / 16]] as const) {
      const F = framing(aspect);
      const p = [0, 1.7, 6] as const;
      const face = [0.4, 1.62, 0] as const;
      const l = F.aim(p, face, 0.3, 0.2, 40);
      const c = new PerspectiveCamera(40, ar, 0.1, 100);
      c.position.set(...p);
      c.lookAt(...l);
      c.updateMatrixWorld();
      const v = new Vector3(...face).project(c);
      expect(v.x).toBeCloseTo(0.3, 1);
      expect(v.y).toBeCloseTo(0.2, 1);
    }
  });
});
