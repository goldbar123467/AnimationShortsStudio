// Where the overlay puts its text in each frame shape, and who a line is said by.

import { describe, expect, it } from 'vitest';
import { layoutOf } from '../src/engine/overlay';
import { filmLines, frameSize, type FilmDef } from '../src/engine/define';

describe('the overlay', () => {
  it('keeps a Short’s captions above the bottom fifth, where phone apps put their text', () => {
    const [w, h] = frameSize('9:16');
    const L = layoutOf(w, h);
    expect(L.tall).toBe(true);
    expect(L.boxBottom).toBeGreaterThan(h * 0.2);
    // narrower than the frame, so the right edge's buttons stay clear
    expect(L.boxW).toBeLessThanOrEqual(w * 0.84);
  });

  it('keeps a wide frame’s line box inside the letterbox', () => {
    const [w, h] = frameSize('16:9');
    const L = layoutOf(w, h);
    expect(L.tall).toBe(false);
    expect(L.boxBottom).toBeGreaterThan(L.barH);
  });

  it('renders every shape at an even size, and 1080p at scale 1.5', () => {
    for (const a of ['16:9', '9:16', '1:1', '2.39:1'] as const) for (const n of frameSize(a, 1.5)) expect(n % 2).toBe(0);
    expect(frameSize('16:9', 1.5)).toEqual([1920, 1080]);
    expect(frameSize('9:16', 1.5)).toEqual([1080, 1920]);
  });
});

describe('lines', () => {
  it('takes a speaker’s name and voice from the speakers, else the cast, else the id', () => {
    const f = {
      cast: { ana: { animal: 'wolf', name: 'Ana', voice: 230, gold: true } },
      speakers: { radio: { name: 'Radio', voice: 120 } },
      lines: { a: { by: 'ana', text: 'Hi.' }, b: { by: 'radio', text: 'Copy.' }, c: { by: 'nobody', text: '?' } },
    } as unknown as FilmDef;
    const l = filmLines(f);
    expect(l.get('a')).toMatchObject({ who: 'Ana', voice: 230, gold: true });
    expect(l.get('b')).toMatchObject({ who: 'Radio', voice: 120, gold: false });
    expect(l.get('c')?.who).toBe('nobody');
  });
});
