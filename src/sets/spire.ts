import * as THREE from 'three';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { BlockWorld, cloudSea, disposeSet, gradientSky, setLights, stars } from './kit';
import type { CutSet } from '../engine/set';

/**
 * The Signal's spire at night: the High Court's spire of obsidian rising out of a cloud
 * sea; its top platform (a ring of the Star Knights' marks inlaid in it, consoles at its rim, a crystal dish at its
 * heart); a stair winding up its outside to the platform's south rim. A cold violet key from above, the dish's white
 * light, stars; the clouds drifting below.
 */

/** The platform's top (where actors stand on it), its radius, and the marks' ring. */
export const TOP = 30;
export const PLATFORM_R = 9;
export const RING_R = 6;
/** The cloud sea's height. */
export const CLOUDS = 4;
/** The stair: round the outside from `from` (radians from +z, toward +x) up to the south rim at 0, `R_IN` to `R_OUT` out. */
export const STAIR = { from: -5.5, to: 0, low: 9, high: TOP - 1, rIn: 9.1, rOut: 11 };
/** The stair's tread height at an angle along it. */
export function stairAt(theta: number): number {
  const u = (theta - STAIR.from) / (STAIR.to - STAIR.from);
  return Math.floor(STAIR.low + (STAIR.high - STAIR.low) * Math.max(0, Math.min(1, u))) + 1;
}
/** A point on the stair's middle at an angle, at its tread. */
export function stairPoint(theta: number): { x: number; y: number; z: number } {
  const r = (STAIR.rIn + STAIR.rOut) / 2;
  return { x: Math.sin(theta) * r, y: stairAt(theta), z: Math.cos(theta) * r };
}

/** Where an actor stands at (x, z): the platform, the stair, or (nowhere else) the clouds far below. */
export function heightOf(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= PLATFORM_R + 0.2) return TOP;
  if (r <= STAIR.rOut + 0.3) {
    let theta = Math.atan2(x, z);
    if (theta > 0.05) theta -= Math.PI * 2;
    if (theta >= STAIR.from - 0.05) return stairAt(theta);
  }
  return 0;
}

const SIZE = 40;

export function spireSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  const rng = new Rng(909);
  const w = new BlockWorld(SIZE, SIZE, 40);
  for (let cz = 0; cz < SIZE; cz++)
    for (let cx = 0; cx < SIZE; cx++) {
      const x = cx - SIZE / 2 + 0.5;
      const z = cz - SIZE / 2 + 0.5;
      const r = Math.hypot(x, z);
      // the spire's body, narrowing as it rises, veined with crying obsidian
      for (let y = 0; y < TOP - 1; y++) {
        const body = 7.5 - (y / TOP) * 1.5 + Math.sin(y * 0.7 + Math.atan2(x, z) * 3) * 0.3;
        if (r <= body) w.set(cx, y, cz, rng.chance(0.08) ? B.CRYING : r > body - 1 && rng.chance(0.35) ? B.BLACKSTONE : B.OBSIDIAN);
      }
      // the platform: polished, the marks' ring in amethyst, its rim in blackstone
      if (r <= PLATFORM_R) {
        const ring = Math.abs(r - RING_R) < 0.6;
        w.set(cx, TOP - 1, cz, ring ? B.AMETHYST : r > PLATFORM_R - 1 ? B.BLACKSTONE : B.POLISHED);
      }
      // the stair: a ledge two blocks deep round the outside, rising to the south rim
      if (r >= STAIR.rIn && r <= STAIR.rOut) {
        let theta = Math.atan2(x, z);
        if (theta > 0.05) theta -= Math.PI * 2;
        if (theta >= STAIR.from - 0.05) {
          const h = stairAt(theta) - 1;
          w.set(cx, h, cz, B.POLISHED);
          w.set(cx, h - 1, cz, B.BLACKSTONE);
        }
      }
    }
  // consoles at the rim: four blackstone blocks with a lit top
  for (const a of [Math.PI * 0.75, -Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.25]) {
    const [cx, cz] = w.col(Math.sin(a) * 8, Math.cos(a) * 8);
    w.set(cx, TOP, cz, B.BLACKSTONE);
    w.set(cx, TOP + 1, cz, B.AMETHYST);
  }
  group.add(w.mesh());

  // the crystal dish at the platform's heart: a ring of crystal boxes round a white core
  const crystal = new THREE.MeshLambertMaterial({ color: '#c8a8ff', emissive: '#6a3ac0', emissiveIntensity: 0.6 });
  const dish = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), crystal);
    c.position.set(Math.sin(a) * 1.5, 0.55, Math.cos(a) * 1.5);
    c.rotation.set(Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45);
    dish.add(c);
  }
  const coreMat = new THREE.MeshBasicMaterial({ color: '#f4eaff' });
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), coreMat);
  core.position.y = 0.6;
  dish.add(core);
  dish.position.set(0, TOP, 0);
  const dishLight = new THREE.PointLight('#e8d8ff', 2, 16, 1.4);
  dishLight.position.set(0, TOP + 1.5, 0);
  group.add(dish, dishLight);

  // the night: deep violet over the clouds, stars, a cold key from high above
  group.add(gradientSky('#04020a', '#140a26', '#3a2860'));
  group.add(stars(quality === 'high' ? 560 : 340, 280, 63, 0.9));
  setLights(group, { sky: '#7a5ab0', ground: '#140a20', fill: 0.95, sun: '#c8b0ff', sunI: 1.1, sunAt: [-30, 90, 20], target: [0, TOP, 0], rim: '#6a5ab8', rimI: 0.4, shadows: quality === 'high', shadowBox: 30 });
  const clouds = cloudSea(CLOUDS, 160, 31, '#8a7ab8');
  group.add(clouds);

  return {
    group,
    fog: { color: '#1a1030', density: 0.004 },
    background: '#04020a',
    // high wind round the spire
    air: [{ kind: 'wind', vol: 1 }],
    groundAt: () => 'stone',
    heightAt: (x, z) => heightOf(x, z),
    update(_dt, t) {
      // the clouds drift; the dish breathes
      clouds.position.x = Math.sin(t * 0.05) * 6 + t * 0.6;
      dishLight.intensity = 2 + 0.6 * Math.sin(t * 3.1);
      core.rotation.y = t * 0.8;
    },
    dispose: () => disposeSet(group),
  };
}
