import * as THREE from 'three';
import type { Boxes } from '../../sets/kit';

/**
 * What lies round an outdoor set, so a shot that looks away from its middle still has a place in it instead of flat
 * grass to the horizon: a fence along the front with a gap for a drive, a sidewalk and a street with parked cars, a
 * row of houses and trees across it with a side street through the gap, houses and trees down both sides, hills on
 * the horizon and clouds. In the set's own space, its middle at the origin; the front is +z.
 */
export interface Around {
  /** The front fence's line (z); the street runs past it, the houses face it from across the street. */
  front: number;
  /** The gap in the fence and in the houses for a drive in from the side street (x from, to). */
  gap?: [number, number];
  /** Where the set's own side fences are (x, both sides): the side houses start past them. */
  side: number;
  /** How far down the sides the houses go (z, from and to): clear of the set's own buildings. */
  sideZ: [number, number];
  /** A row of trees and houses behind the set (z), when nothing of its own stands there. */
  back?: number;
  /** Leave out the front fence (the set has its own edge there). */
  noFence?: boolean;
}

const c = (x: string) => new THREE.Color(x);
/** A seeded share in [0, 1) for the i-th thing: the same every frame and every worker. */
const hash = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const WALLS = ['#f2e2c4', '#cfe3f0', '#f4c6b8', '#d9e8c4', '#e8d4f0', '#f6f0b8', '#e0e0e0'];
const ROOFS = ['#7a3b2e', '#4a5060', '#5a4632', '#2f4f6a'];
const CARS = ['#d8342a', '#2a6fe0', '#f2f2f2', '#2c3040', '#3a9d4a', '#ffcc33'];

/** A house `w` wide facing `ry` (0 faces -z, toward the set from the front): walls, a stepped roof, windows, a door. */
function house(b: Boxes, x: number, z: number, w: number, ry: number, i: number): void {
  const d = 6;
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  // an offset in the house's own space (its front toward -z) turned into the set's
  const at = (dx: number, dy: number, dz: number, bw: number, bh: number, bd: number, col: string) =>
    b.add(x + dx * cos + dz * sin, dy, z - dx * sin + dz * cos, bw, bh, bd, c(col), ry);
  const wall = WALLS[Math.floor(hash(i, 1) * WALLS.length)];
  const roof = ROOFS[Math.floor(hash(i, 2) * ROOFS.length)];
  const h = 3.0 + Math.floor(hash(i, 3) * 2) * 2.6;
  at(0, h / 2, 0, w, h, d, wall);
  at(0, h + 0.25, 0, w + 0.4, 0.5, d + 0.4, roof);
  at(0, h + 0.75, 0, w * 0.66, 0.5, d + 0.3, roof);
  at(0, h + 1.2, 0, w * 0.32, 0.4, d + 0.2, roof);
  at(0, 1.0, -d / 2 - 0.03, 0.9, 2.0, 0.08, '#7a4a2a');
  for (const sx of [-1, 1]) for (let f = 0; f * 2.6 + 1.9 < h; f++) at((sx * w) / 4 + sx * 0.3, 1.9 + f * 2.6, -d / 2 - 0.03, 1.0, 0.9, 0.08, '#bfe6ff');
}

function tree(b: Boxes, x: number, z: number, i: number): void {
  const h = 2.0 + hash(i, 4) * 1.4;
  const s = 2.0 + hash(i, 5) * 1.2;
  b.add(x, h / 2, z, 0.45, h, 0.45, c('#7a5232'));
  b.add(x, h + 0.7, z, s, 1.6, s, c(hash(i, 6) > 0.5 ? '#3f9a3a' : '#4aab45'));
  b.add(x, h + 1.7, z, s * 0.6, 0.8, s * 0.6, c('#56b84f'));
}

/** A car parked along a street that runs along x. */
function car(b: Boxes, x: number, z: number, i: number): void {
  const col = c(CARS[Math.floor(hash(i, 7) * CARS.length)]);
  b.add(x, 0.55, z, 4.0, 0.6, 1.8, col);
  b.add(x - 0.2, 1.1, z, 2.2, 0.5, 1.6, c('#2a3240'));
  for (const dx of [-1.3, 1.3]) for (const dz of [-0.85, 0.85]) b.add(x + dx, 0.32, z + dz, 0.64, 0.64, 0.26, c('#15161b'));
}

/** A cloud: three white blocks. */
function cloud(b: Boxes, x: number, y: number, z: number, i: number): void {
  const s = 0.7 + hash(i, 8) * 0.8;
  b.add(x, y, z, 14 * s, 3 * s, 6 * s, c('#ffffff'));
  b.add(x + 3 * s, y + 1.6 * s, z, 8 * s, 3 * s, 5 * s, c('#ffffff'));
  b.add(x - 4 * s, y + 0.6 * s, z + s, 6 * s, 2.4 * s, 4 * s, c('#f4f8ff'));
}

export function surroundings(b: Boxes, o: Around): void {
  const F = o.front;
  const gap = o.gap ?? [Infinity, -Infinity];
  const inGap = (x: number, pad: number) => x > gap[0] - pad && x < gap[1] + pad;
  // the front fence: posts and two rails, open at the gap
  if (!o.noFence) {
    for (let x = -o.side; x <= o.side + 1e-6; x += 2) if (!inGap(x, 0.1)) b.add(x, 0.75, F, 0.08, 1.5, 0.08, c('#8c939c'));
    const runs: [number, number][] = isFinite(gap[0]) ? [[-o.side, gap[0]], [gap[1], o.side]] : [[-o.side, o.side]];
    for (const [a, z] of runs) for (const y of [0.75, 1.45]) b.add((a + z) / 2, y, F, z - a, 0.06, 0.06, c('#8c939c'));
  }
  // the sidewalk, the curb, the street with its dashes, the far sidewalk
  b.add(0, 0.03, F + 1.6, 140, 0.06, 1.6, c('#c9c9c4'));
  b.add(0, 0.06, F + 2.45, 140, 0.12, 0.1, c('#a8a8a2'));
  b.add(0, 0.02, F + 6, 140, 0.04, 7, c('#3d4048'));
  for (let x = -66; x <= 66; x += 3) b.add(x, 0.045, F + 6, 1.5, 0.01, 0.12, c('#f2d04a'));
  b.add(0, 0.03, F + 10.4, 140, 0.06, 1.6, c('#c9c9c4'));
  if (isFinite(gap[0])) {
    // the drive in through the gap, and the side street going away across the far sidewalk
    const gw = gap[1] - gap[0];
    const gx = (gap[0] + gap[1]) / 2;
    b.add(gx, 0.035, F + 1.2, gw, 0.07, 2.6, c('#3d4048'));
    b.add(gx, 0.035, F + 40, gw + 2, 0.07, 60, c('#3d4048'));
  }
  // parked cars along the near lane, clear of the drive
  [-32, -21, -13, 9, 18, 29].forEach((x, i) => {
    if (!inGap(x, 3)) car(b, x, F + 3.7, i);
  });
  // across the street: trees on the far sidewalk, then houses, with the side street between
  for (let x = -44, i = 0; x <= 44; x += 8, i++) {
    if (!inGap(x, 2)) tree(b, x + 2, F + 12.3, i);
    const w = 5 + hash(i, 9) * 2;
    if (!inGap(x, w / 2 + 2)) house(b, x, F + 17, w, 0, i);
  }
  // down both sides, past the set's own fences: houses facing in, trees between
  for (const sx of [-1, 1])
    for (let z = o.sideZ[0], i = 0; z >= o.sideZ[1]; z -= 8, i++) {
      house(b, sx * (o.side + 9), z, 5.5 + hash(i, 10) * 1.5, (sx * Math.PI) / 2, 40 + i + (sx > 0 ? 20 : 0));
      tree(b, sx * (o.side + 4), z - 4, 60 + i + (sx > 0 ? 20 : 0));
    }
  if (o.back !== undefined)
    for (let x = -40, i = 0; x <= 40; x += 8, i++) {
      tree(b, x + 3, o.back, 90 + i);
      house(b, x, o.back - 6, 5 + hash(i, 11) * 2, Math.PI, 100 + i);
    }
  // hills on the horizon all round, and clouds
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + hash(i, 12) * 0.3;
    const r = 95 + hash(i, 13) * 25;
    b.add(Math.sin(a) * r, 4 + hash(i, 14) * 6, Math.cos(a) * r, 40 + hash(i, 15) * 30, 8 + hash(i, 14) * 12, 26, c(['#5fa04a', '#6aad52', '#57944a'][i % 3]), a);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + hash(i, 16);
    const r = 70 + hash(i, 17) * 60;
    cloud(b, Math.sin(a) * r, 30 + hash(i, 18) * 14, Math.cos(a) * r, i);
  }
}
