import * as THREE from 'three';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { BlockWorld, disposeSet, gradientSky, setLights, stars, voxTree } from './kit';
import type { CutSet } from '../engine/set';

/**
 * Whispering Woods in the game's blocks: at dusk for the
 * Host's march (W6–W15) and at morning for the hero at its edge (W24–W30).
 * A road runs along x through the trees at z 0; north of it (−z) a hill the
 * horde pours down; a clearing by the road where the Courts' banners stand.
 */

export const ROAD_Z = 0;
/** The hill's crown: the zombies pour from it toward the road (+z). */
export const HILL = { x: -22, z: -30 };
/** The banners' clearing, north of the road. */
export const CLEARING = { x0: -22, x1: -6, z0: -11, z1: -3 };
/** The woods' edge for the morning: the hero stands in the open meadow south of the tree line. */
export const EDGE = { x: 0, z: 14, treeLine: 8 };

const SIZE = 104;

export function woodsSet(quality: 'low' | 'high', time: 'dusk' | 'morning'): CutSet {
  const group = new THREE.Group();
  const rng = new Rng(time === 'dusk' ? 601 : 602);
  const w = new BlockWorld(SIZE, SIZE, 36);
  const h = (x: number, z: number) => {
    // the hill north of the road, sloping down to it
    const d = Math.hypot(x - HILL.x, (z - HILL.z) * 0.8);
    return Math.max(0, Math.round(7.5 - d * 0.34));
  };
  for (let cz = 0; cz < SIZE; cz++)
    for (let cx = 0; cx < SIZE; cx++) {
      const x = cx - SIZE / 2 + 0.5;
      const z = cz - SIZE / 2 + 0.5;
      const top = h(x, z) - 1;
      const road = Math.abs(z - ROAD_Z) < 1.6;
      const meadow = time === 'morning' && z > EDGE.treeLine;
      const block = road ? (rng.chance(0.2) ? B.COARSE : B.PATH) : meadow ? B.GRASS : rng.chance(0.18) ? B.PODZOL : rng.chance(0.06) ? B.COARSE : B.GRASS;
      w.column(cx, cz, top, block, B.DIRT, B.STONE, -4);
    }
  // the trees: dark oaks off the road, out of the clearing, thinning on the hill so the horde shows; none in the morning meadow
  const clear = (x: number, z: number) =>
    Math.abs(z - ROAD_Z) < 7.5 ||
    (x > CLEARING.x0 - 2 && x < CLEARING.x1 + 2 && z > CLEARING.z0 - 2 && z < CLEARING.z1 + 1) ||
    (time === 'morning' && z > EDGE.treeLine - 1) ||
    // the slope the horde pours down, seen from the road: open, with a few trees left standing
    (x > HILL.x - 11 && x < HILL.x + 11 && z > HILL.z - 6 && z < ROAD_Z && rng.chance(0.88));
  for (let i = 0; i < 420; i++) {
    const x = (rng.next() - 0.5) * (SIZE - 8);
    const z = (rng.next() - 0.5) * (SIZE - 8);
    if (clear(x, z)) continue;
    const [cx, cz] = w.col(x, z);
    if (w.grid.get(cx, h(x, z), cz)) continue;
    voxTree(w, cx, h(x, z), cz, 5 + Math.floor(rng.next() * 4), rng.chance(0.75) ? B.DARK_LEAVES : B.LEAVES, rng.chance(0.15) ? B.BIRCH_LOG : B.LOG);
  }
  group.add(w.mesh());

  if (time === 'dusk') {
    group.add(gradientSky('#141a34', '#4a3e6c', '#ec8048'));
    group.add(stars(220, 280, 31, 0.5));
    // a low orange sun from the west (−x), through the trunks; a cold sky fill; a violet rim
    setLights(group, { sky: '#7a78ac', ground: '#2c2e40', fill: 0.88, sun: '#ff9a52', sunI: 1.85, sunAt: [-90, 13, -14], target: [0, 0, 0], rim: '#7a86c8', rimI: 0.35, shadows: quality === 'high', shadowBox: 56 });
  } else {
    group.add(gradientSky('#5aa6f0', '#a8d4f6', '#ffd9a0'));
    // a low gold sun behind the tree line (north), lighting the hero from behind; a soft blue fill
    setLights(group, { sky: '#d8ecff', ground: '#5a7a4a', fill: 0.85, sun: '#ffd08a', sunI: 1.45, sunAt: [20, 16, -90], target: [0, 0, 8], rim: '#fff0d0', rimI: 0.4, shadows: quality === 'high', shadowBox: 40 });
  }
  return {
    group,
    fog: time === 'dusk' ? { color: '#463f62', density: 0.016 } : { color: '#d6e4ee', density: 0.024 },
    background: time === 'dusk' ? '#141a34' : '#a8d4f6',
    // the Host's march at dusk under crickets; the woods' edge at morning under birds
    air: [{ kind: time === 'dusk' ? 'night' : 'forest', vol: 1 }],
    groundAt: () => 'grass',
    heightAt: (x, z) => w.heightAt(x, z),
    update() {},
    dispose: () => disposeSet(group),
  };
}

/** A black set: nothing but a dim colored light (the officer's eyes opening, W5). */
export function darkSet(color: THREE.ColorRepresentation): CutSet & { light: THREE.PointLight } {
  const group = new THREE.Group();
  group.add(new THREE.HemisphereLight('#20242c', '#000000', 0.25));
  const light = new THREE.PointLight(color, 0, 6, 2);
  group.add(light);
  return { group, light, fog: null, background: '#000000', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}
