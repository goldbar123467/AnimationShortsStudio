// Clipping: oriented boxes overlap by their least push apart, turned boxes that only look close don't, a part under the
// ground sinks by its lowest corner, and the judge reports people into people, props and the ground past their limits.

import { describe, expect, it } from 'vitest';
import { clipsIn, lowest, overlap, type Body, type Box, type V3 } from '../src/engine/clips';

const AXES: [V3, V3, V3] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const box = (c: V3, h: V3, u = AXES): Box => ({ c, h, u });
/** Axes turned `a` radians about y. */
const turned = (a: number): [V3, V3, V3] => [
  [Math.cos(a), 0, -Math.sin(a)],
  [0, 1, 0],
  [Math.sin(a), 0, Math.cos(a)],
];
const person = (id: string, c: V3, h: V3 = [0.2, 0.5, 0.2], ground = 0): Body => ({ id, kind: 'person', parts: [{ name: 'body', box: box(c, h), ground }] });

describe('clips', () => {
  it('measures the least push apart of two overlapping boxes', () => {
    expect(overlap(box([0, 0, 0], [0.5, 0.5, 0.5]), box([0.8, 0, 0], [0.5, 0.5, 0.5]))).toBeCloseTo(0.2);
    expect(overlap(box([0, 0, 0], [0.5, 0.5, 0.5]), box([1.2, 0, 0], [0.5, 0.5, 0.5]))).toBe(0);
  });

  it('parts boxes that are near but turned away from each other', () => {
    // a thin box turned 45 degrees beside a cube: its corner points away, the gap stays
    const cube = box([0, 0, 0], [0.5, 0.5, 0.5]);
    const slab = box([0.95, 0, 0.95], [0.6, 0.5, 0.05], turned(Math.PI / 4));
    expect(overlap(cube, slab)).toBe(0);
    const into = box([0.55, 0, 0.55], [0.6, 0.5, 0.05], turned(-Math.PI / 4));
    expect(overlap(cube, into)).toBeGreaterThan(0.1);
  });

  it('finds the lowest corner of a tipped box', () => {
    expect(lowest(box([0, 1, 0], [0.5, 0.5, 0.5]))).toBeCloseTo(0.5);
    const tipped: [V3, V3, V3] = [
      [1, 0, 0],
      [0, Math.SQRT1_2, Math.SQRT1_2],
      [0, -Math.SQRT1_2, Math.SQRT1_2],
    ];
    expect(lowest(box([0, 1, 0], [0.5, 0.5, 0.5], tipped))).toBeCloseTo(1 - Math.SQRT2 / 2);
  });

  it('reports people sunk into the ground, into each other and into props', () => {
    const bodies: Body[] = [
      person('a', [0, 0.5, 0]),
      person('b', [0.3, 0.5, 0]),
      person('c', [5, 0.3, 0]),
      { id: 'car', kind: 'prop', parts: [{ name: 'car', box: box([5, 0.5, 0.1], [1, 0.5, 0.1]), ground: 0 }] },
    ];
    const found = clipsIn(bodies);
    expect(found.find((x) => x.kind === 'person')).toMatchObject({ a: 'a', b: 'b' });
    expect(found.find((x) => x.kind === 'ground')).toMatchObject({ a: 'c' });
    expect(found.find((x) => x.kind === 'prop')).toMatchObject({ a: 'c', b: 'car' });
  });

  it('lets a hand rest on a prop and a shoe dip a little', () => {
    const bodies: Body[] = [
      person('a', [0, 0.47, 0]),
      { id: 'bar', kind: 'prop', parts: [{ name: 'rung', box: box([0, 1.0, 0.2], [0.5, 0.03, 0.03]), ground: 0 }] },
    ];
    expect(clipsIn(bodies)).toEqual([]);
  });
});
