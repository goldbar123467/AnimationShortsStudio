import * as THREE from 'three';
import { DaySky, SKY } from './sky';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { BlockWorld, disposeSet, setLights, voxTree } from './kit';
import { HAZE, landBelow } from './landBelow';
import type { CutSet } from '../engine/set';

/**
 * The islands at midday: the menu's own bright sky (`DaySky`: its dome, its block
 * clouds, birds and waterfalls) over five floating islands of the game's
 * blocks: home with its waterfall, a farm, a mine, two groves, high over a
 * country of woods, a river, hamlets and mountains (`landBelow`). The places
 * in `ISLES` are where the welcome's cameras look.
 */

/** Each island's middle (its top's height in y) and radius; the shots aim at these. */
export const ISLES = {
  home: { x: 0, y: 0, z: 0, r: 9 },
  farm: { x: -27, y: 3, z: -12, r: 8 },
  mine: { x: 30, y: -2, z: -19, r: 13 },
  grove: { x: -15, y: 9, z: -38, r: 5 },
  far: { x: 31, y: 8, z: 20, r: 4 },
} as const;

/** The mine's mouth (world), facing +z, and the farm's fence line. */
export const MINE_MOUTH = { x: ISLES.mine.x - 1, y: ISLES.mine.y, z: ISLES.mine.z - 2 };
/** The home island's waterfall: under its +x edge, pouring off it. */
export const FALL = { x: ISLES.home.x + 9.4, y: ISLES.home.y - 0.6, z: ISLES.home.z + 1.5, yaw: Math.PI / 2, w: 3, len: 22 };

/** An island world's grass top (its blocks' local height). */
export const TOP = 14;

/** An island's world: a rough disc of grass on a cone of dirt and stone. */
export function island(r: number, seed: number): BlockWorld {
  const n = Math.ceil(r) * 2 + 4;
  const w = new BlockWorld(n, n, 24);
  const rng = new Rng(seed);
  const c = n / 2;
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) + Math.sin(x * 1.7 + seed) * 0.35 + Math.cos(z * 1.3 + seed) * 0.35;
      if (d > r) continue;
      const depth = Math.min(TOP, 2 + Math.round((r - d) * 1.5 + rng.next() * 1.5));
      for (let y = TOP - depth; y <= TOP; y++) w.set(x, y, z, y === TOP ? B.GRASS : y >= TOP - 2 ? B.DIRT : rng.chance(0.25) ? B.COBBLE : B.STONE);
    }
  return w;
}

/** The island's mesh with its top at world `y`. */
export function place(w: BlockWorld, at: { x: number; y: number; z: number }): THREE.Mesh {
  const m = w.mesh();
  m.position.set(at.x - w.w / 2, at.y - TOP - 1, at.z - w.d / 2);
  return m;
}

/** Local column of a world point on an island. */
const local = (w: BlockWorld, at: { x: number; z: number }, x: number, z: number): [number, number] => [Math.floor(x - at.x + w.w / 2), Math.floor(z - at.z + w.d / 2)];

/**
 * One small island on its own, for another set's sky (the Crossroads tour's "Orbit has the rest"): a grass disc on
 * its cone of earth and stone, a tree on it.
 */
export function farIsland(r: number, seed: number): THREE.Object3D {
  const w = island(r, seed);
  const c = w.w / 2;
  voxTree(w, Math.floor(c - 1), TOP + 1, Math.floor(c), 5, B.LEAVES);
  if (r > 4) voxTree(w, Math.floor(c + 2), TOP + 1, Math.floor(c - 2), 4, B.DARK_LEAVES);
  const m = w.mesh();
  m.position.set(-w.w / 2, -TOP - 1, -w.d / 2);
  const g = new THREE.Group();
  g.add(m);
  return g;
}

export function islandsSet(quality: 'low' | 'high', cue: { darkFrom: number; darkTo: number } | null): CutSet {
  const group = new THREE.Group();
  // under the horizon, the haze over the land far below rather than the menu's open sky
  const sky = new DaySky(11, { below: HAZE, deep: HAZE, lowClouds: false });
  group.add(sky.group);
  setLights(group, { sky: '#e8f4ff', ground: '#6a8a5a', fill: 1.1, sun: SKY.sun, sunI: 1.6, sunAt: [40, 60, 30], rim: '#cfe6ff', rimI: 0.35, shadows: quality === 'high', shadowBox: 50 });
  // each light's own strength, so the storm can dim them all together
  const lights = group.children.filter((o): o is THREE.Light => o instanceof THREE.Light).map((l) => ({ l, i: l.intensity }));

  // home: a grove on the far side, the waterfall's lip on the +x edge
  const home = island(ISLES.home.r, 3);
  const hc = home.w / 2;
  for (const [x, z, h] of [[-4, -3, 5], [-2, -6, 4], [3, -5, 6], [-6, 1, 4]] as const) voxTree(home, Math.floor(hc + x), TOP + 1, Math.floor(hc + z), h);
  for (let z = -2; z <= 4; z++) home.set(Math.floor(hc + 8), TOP, Math.floor(hc + z), B.PATH);
  group.add(place(home, ISLES.home));

  // the farm: rows of tilled earth and grass, hay, a fence of posts, a barn
  const farm = island(ISLES.farm.r, 8);
  const fc = farm.w / 2;
  for (let x = -5; x <= 5; x++)
    for (let z = -4; z <= 3; z++) if (Math.hypot(x, z) < ISLES.farm.r - 1.5) farm.set(Math.floor(fc + x), TOP, Math.floor(fc + z), x % 2 === 0 ? B.DIRT : B.GRASS);
  for (const [x, z] of [[-2, 1], [2, -2], [4, 2]] as const) farm.set(Math.floor(fc + x), TOP + 1, Math.floor(fc + z), B.HAY);
  // the fence along its near (+z) edge
  for (let x = -6; x <= 6; x += 2) farm.set(Math.floor(fc + x), TOP + 1, Math.floor(fc + 5), B.LOG);
  for (let x = -6; x <= 6; x++) farm.set(Math.floor(fc + x), TOP + 2, Math.floor(fc + 5), B.PLANKS);
  // the barn on its far side
  for (let x = -2; x <= 2; x++)
    for (let z = -7; z <= -4; z++)
      for (let y = TOP + 1; y <= TOP + 4; y++) {
        const wall = x === -2 || x === 2 || z === -7 || z === -4;
        const corner = (x === -2 || x === 2) && (z === -7 || z === -4);
        if (wall && !(z === -4 && x === 0 && y < TOP + 3)) farm.set(Math.floor(fc + x), y, Math.floor(fc + z), corner ? B.LOG : B.PLANKS);
      }
  // a pitched roof: each course one in from the last
  for (let k = 0; k < 3; k++) for (let x = -3 + k; x <= 3 - k; x++) for (let z = -8; z <= -3; z++) farm.set(Math.floor(fc + x), TOP + 5 + k, Math.floor(fc + z), B.DARK_PLANKS);
  group.add(place(farm, ISLES.farm));

  // the mine: a stone hill over the island's back, sloping off its edge, a cliff face with a log-framed mouth facing
  // +z whose flanks curl forward round it, a roofed tunnel dark a step inside, rails out of it
  const mine = island(ISLES.mine.r, 13);
  const [mx, mz] = local(mine, ISLES.mine, MINE_MOUTH.x, MINE_MOUTH.z);
  const mc = mine.w / 2;
  const face = mz - 1;
  for (let cz = 0; cz < mine.d; cz++)
    for (let cx = 0; cx < mine.w; cx++) {
      if (!mine.grid.get(cx, TOP, cz)) continue;
      const rim = ISLES.mine.r - Math.hypot(cx + 0.5 - mc, cz + 0.5 - mc);
      const side = Math.abs(cx - mx - 0.5);
      // the face's line wanders a row back away from the mouth; behind it the hill climbs to a crown and falls away
      // to the sides, and in front its flanks curl forward low round the mouth
      const ahead = cz - face + (side > 3 ? Math.round(Math.sin(cx * 0.9) + 0.4) : 0);
      const crown = 11 - side * 0.75 - Math.max(0, -ahead - 5) * 0.6;
      let h = ahead <= 0 ? Math.min(crown, 5.2 - ahead * 1.3) : side > 3.5 ? 3.6 - ahead * 1.4 - (side - 3.5) * 0.2 : 0;
      if (h > 0) h += Math.sin(cx * 1.3 + cz * 0.4) * 0.7 + Math.cos(cz * 0.9) * 0.5;
      // down to nothing at the island's edge, so the hill slopes off it rather than standing sheer
      const top = Math.max(0, Math.round(Math.min(h, (rim - 0.8) * 2.2)));
      for (let y = TOP + 1; y <= TOP + top; y++) mine.set(cx, y, cz, y === TOP + top ? B.MOSSY_COBBLE : (cx + y) % 3 ? B.STONE : B.COBBLE);
    }
  // the tunnel, two wide and three high, six deep: walls, a roof and a back wall wherever the hill left none
  for (let z = face - 6; z <= face; z++)
    for (let x = -1; x <= 2; x++)
      for (let y = TOP + 1; y <= TOP + 4; y++) {
        const inside = (x === 0 || x === 1) && y <= TOP + 3 && z > face - 6;
        mine.set(mx + x, y, z, inside ? 0 : mine.grid.get(mx + x, y, z) || ((x + y) % 3 ? B.STONE : B.COBBLE));
      }
  for (const x of [-1, 2]) for (let y = TOP + 1; y <= TOP + 3; y++) mine.set(mx + x, y, face, B.LOG);
  for (let x = -1; x <= 2; x++) mine.set(mx + x, TOP + 4, face, B.LOG);
  // rails: a plank bed out of the mouth and along to the right
  for (let z = face - 5; z <= face; z++) mine.set(mx, TOP, z, B.PLANKS);
  for (let x = 0; x <= 5; x++) mine.set(mx + x, TOP, mz, B.PLANKS);
  // the dark from the frame's face in (the cart rolls out of it), hiding the lintel's underside
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2.99, 5.9), new THREE.MeshBasicMaterial({ color: 0x050403, fog: false }));
  box.position.set(MINE_MOUTH.x + 1, MINE_MOUTH.y + 1.495, MINE_MOUTH.z - 0.04 - 2.95);
  group.add(box);
  group.add(place(mine, ISLES.mine));

  // two groves further out
  for (const [at, seed] of [[ISLES.grove, 21], [ISLES.far, 34]] as const) {
    const g = island(at.r, seed);
    const c = g.w / 2;
    voxTree(g, Math.floor(c), TOP + 1, Math.floor(c), 5, B.LEAVES);
    if (at.r > 4) voxTree(g, Math.floor(c + 2), TOP + 1, Math.floor(c - 2), 4, B.LEAVES);
    group.add(place(g, at));
  }

  // the country far below, under its own clouds; it darkens with the sky
  const land = landBelow(quality, { cx: 0, cz: -10, y: -175, span: 700 });
  group.add(land.group);
  const white = new THREE.Color('#ffffff');
  const slate = new THREE.Color('#4c566a');
  const falls = [FALL];
  return {
    group,
    fog: { color: HAZE, near: 90, far: 360 },
    background: SKY.top,
    air: [{ kind: 'wind', vol: 1 }],
    groundAt: () => 'grass',
    heightAt: () => 0,
    update(dt, t) {
      sky.update(dt, falls);
      const k = cue ? Math.max(0, Math.min(1, (t - cue.darkFrom) / (cue.darkTo - cue.darkFrom))) : 0;
      sky.shade(k);
      land.clouds.color.copy(white).lerp(slate, k);
      for (const { l, i } of lights) l.intensity = i * (1 - 0.5 * k);
    },
    dispose: () => disposeSet(group),
  };
}
