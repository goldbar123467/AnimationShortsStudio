/**
 * Clipping: a body passing into another body, into a prop, or into the ground. Every part of a body is an oriented box
 * (a mesh's own box, turned, scaled and placed as it stands this frame); two boxes overlap by the least push along the
 * fifteen separating axes that would part them, and a part sinks by how far its lowest corner is under the ground.
 *
 * Pure numbers, so the page measures (`window.__studio.bodies()`) and `npm run review -- clips` judges.
 */

export type V3 = [number, number, number];

/** An oriented box: its middle, its three unit axes (x, y, z in a row), its half sizes along them. */
export interface Box {
  c: V3;
  u: [V3, V3, V3];
  h: V3;
}

export interface Part {
  /** Which part: `head`, `armR`, `legL`, `body`, or a prop's mesh. */
  name: string;
  box: Box;
  /** The ground's height under the part's middle. */
  ground: number;
}

export interface Body {
  id: string;
  /** A person (a jointed rig) or a prop (a car, a desk, the monkey bars). */
  kind: 'person' | 'prop';
  parts: Part[];
}

export interface Clip {
  kind: 'ground' | 'person' | 'prop';
  /** The person, and who or what they pass into (`ground` for the ground). */
  a: string;
  b: string;
  /** The parts at the deepest point, `a`'s then `b`'s. */
  parts: string;
  /** Metres in. */
  depth: number;
}

/**
 * How far in before it counts. A person into a person shows at a few centimetres; a hand round a rung or a seat under
 * someone sits a little into the prop on purpose; a shoe's toe dips a little as a leg swings.
 */
export const LIMITS = { ground: 0.06, person: 0.04, prop: 0.09 };

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The box's reach along a unit axis, from its middle. */
const reach = (b: Box, l: V3) => b.h[0] * Math.abs(dot(b.u[0], l)) + b.h[1] * Math.abs(dot(b.u[1], l)) + b.h[2] * Math.abs(dot(b.u[2], l));

/** How deep two boxes overlap (0 when apart): the least overlap along their separating axes. */
export function overlap(a: Box, b: Box): number {
  const d: V3 = [b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]];
  // far apart: nothing to test
  const ra = Math.hypot(...a.h);
  const rb = Math.hypot(...b.h);
  if (Math.hypot(...d) > ra + rb) return 0;
  const axes: V3[] = [...a.u, ...b.u];
  for (const x of a.u)
    for (const y of b.u) {
      const n = cross(x, y);
      const len = Math.hypot(...n);
      // parallel edges give no axis of their own
      if (len > 1e-6) axes.push([n[0] / len, n[1] / len, n[2] / len]);
    }
  let least = Infinity;
  for (const l of axes) {
    const o = reach(a, l) + reach(b, l) - Math.abs(dot(d, l));
    if (o <= 0) return 0;
    least = Math.min(least, o);
  }
  return least;
}

/** The height of the box's lowest corner. */
export const lowest = (b: Box) => b.c[1] - reach(b, [0, 1, 0]);

/**
 * Every clip among these bodies past its limit: each person into the ground, into each other person, and into each
 * prop, at its deepest pair of parts. Props into props are left alone (a car on a road, a desk's chair under it).
 */
export function clipsIn(bodies: Body[], limits = LIMITS): Clip[] {
  const out: Clip[] = [];
  const people = bodies.filter((b) => b.kind === 'person');
  const props = bodies.filter((b) => b.kind === 'prop');
  for (const p of people) {
    let deep = 0;
    let at = '';
    for (const part of p.parts) {
      const d = part.ground - lowest(part.box);
      if (d > deep) [deep, at] = [d, part.name];
    }
    if (deep > limits.ground) out.push({ kind: 'ground', a: p.id, b: 'ground', parts: at, depth: deep });
  }
  const pair = (a: Body, b: Body, kind: 'person' | 'prop') => {
    let deep = 0;
    let at = '';
    for (const x of a.parts)
      for (const y of b.parts) {
        const d = overlap(x.box, y.box);
        if (d > deep) [deep, at] = [d, `${x.name}/${y.name}`];
      }
    if (deep > limits[kind]) out.push({ kind, a: a.id, b: b.id, parts: at, depth: deep });
  };
  people.forEach((a, i) => people.slice(i + 1).forEach((b) => pair(a, b, 'person')));
  for (const a of people) for (const b of props) pair(a, b, 'prop');
  return out;
}
