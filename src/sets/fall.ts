import * as THREE from 'three';
import { B } from '../world/blocks';
import { Rng } from '../util/rng';
import { cloudSea, disposeSet, glowTexture, gradientSky, setLights, stars, voxTree } from './kit';
import { TOP, island, place } from './islands';
import type { CutSet } from '../engine/set';

/**
 * The Fall's islands at dawn: the hero's island with a stone ridge on its east edge, a
 * lower wooded island north-east where the Courts watch and withdraw, more islands round them, the cloud sea far
 * below where the Mothership's pieces sink; the sun low in the east, rising, its gold key sweeping the islands.
 */

/** The hero's ridge top (where they stand), and the islands' middles (their tops' heights). */
export const FALL_ISLES = {
  ridge: { x: 0, y: 6, z: 0, r: 8 },
  woods: { x: 34, y: -4, z: -30, r: 12 },
  west: { x: -30, y: 2, z: -14, r: 7 },
  south: { x: 10, y: -2, z: 32, r: 6 },
  far: { x: -14, y: 10, z: -44, r: 5 },
} as const;
/** The ridge's stones rise this far over the hero's island, along its east edge. */
export const RIDGE_H = 3;
export const RIDGE_AT = { x: FALL_ISLES.ridge.x + 5, z: FALL_ISLES.ridge.z };
/** The cloud sea, far below. */
export const SEA = -26;
/** The sun's place in the east, low, and how high it climbs by the scene's sunrise. */
export const SUN_FROM: [number, number, number] = [220, -6, -30];
export const SUN_TO: [number, number, number] = [220, 22, -30];

/** The ground's height on the islands; open air elsewhere, measured from 0 (a path's height off the islands is its own). */
export function heightOf(x: number, z: number): number {
  const r = FALL_ISLES.ridge;
  if (Math.hypot(x - r.x, z - r.z) < r.r - 0.5) {
    const ridge = Math.max(0, 1 - Math.abs(x - RIDGE_AT.x) / 2.2) * (Math.abs(z - RIDGE_AT.z) < 5 ? 1 : 0);
    return r.y + Math.round(ridge * RIDGE_H);
  }
  for (const k of ['woods', 'west', 'south', 'far'] as const) {
    const s = FALL_ISLES[k];
    if (Math.hypot(x - s.x, z - s.z) < s.r - 0.5) return s.y;
  }
  return 0;
}

export interface FallCue {
  /** When the sun clears the horizon (F14): the key rises in strength and turns from gold to day. */
  sunrise: number;
  /** Where and when each piece of the ship goes into the cloud sea: the clouds glow there from under, then dim. */
  sinks: { t: number; x: number; z: number }[];
}

export function fallSet(quality: 'low' | 'high', cue: FallCue): CutSet {
  const group = new THREE.Group();
  const rng = new Rng(1010);
  // the hero's island and its ridge of stone along the east edge
  const home = island(FALL_ISLES.ridge.r, 21);
  const hc = home.w / 2;
  for (let z = -5; z <= 5; z++)
    for (let x = 3; x <= 7; x++) {
      const h = Math.round(Math.max(0, 1 - Math.abs(x - 5) / 2.2) * RIDGE_H);
      if (Math.hypot(x, z) > FALL_ISLES.ridge.r - 0.5) continue;
      for (let y = 1; y <= h; y++) home.set(Math.floor(hc + x), TOP + y, Math.floor(hc + z), y === h ? B.MOSSY_COBBLE : B.STONE);
    }
  for (const [x, z, h] of [[-4, -3, 5], [-3, 4, 4], [-6, 0, 6]] as const) voxTree(home, Math.floor(hc + x), TOP + 1, Math.floor(hc + z), h);
  group.add(place(home, FALL_ISLES.ridge));
  // the woods the Courts go back into: thick on the island's north half
  const woods = island(FALL_ISLES.woods.r, 22);
  const wc = woods.w / 2;
  for (let i = 0; i < 26; i++) {
    const x = (rng.next() - 0.5) * 2 * (FALL_ISLES.woods.r - 2);
    const z = -rng.next() * (FALL_ISLES.woods.r - 2);
    if (Math.hypot(x, z) > FALL_ISLES.woods.r - 2) continue;
    voxTree(woods, Math.floor(wc + x), TOP + 1, Math.floor(wc + z), 5 + Math.floor(rng.next() * 3), rng.chance(0.6) ? B.DARK_LEAVES : B.LEAVES);
  }
  group.add(place(woods, FALL_ISLES.woods));
  for (const [k, seed] of [['west', 23], ['south', 24], ['far', 25]] as const) {
    const w = island(FALL_ISLES[k].r, seed);
    const c = w.w / 2;
    voxTree(w, Math.floor(c), TOP + 1, Math.floor(c - 1), 5);
    group.add(place(w, FALL_ISLES[k]));
  }

  // dawn: the sky deep blue overhead going gold at the horizon, the last stars, the sun's disc low in the east
  group.add(gradientSky('#1a2a5a', '#c88a6a', '#ffcf96'));
  const starField = stars(quality === 'high' ? 220 : 140, 280, 17, 0.5);
  group.add(starField);
  const sunMat = new THREE.MeshBasicMaterial({ color: '#ffe8b0', fog: false });
  const sunDisc = new THREE.Mesh(new THREE.BoxGeometry(18, 18, 18), sunMat);
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd8a0', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glare.scale.setScalar(150);
  group.add(sunDisc, glare);
  const sea = cloudSea(SEA, 220, 41, '#f0c8a8');
  group.add(sea);
  const sun = setLights(group, { sky: '#b8c8f0', ground: '#806050', fill: 0.7, sun: '#ffb070', sunI: 0.9, sunAt: SUN_FROM, target: [0, 0, 0], rim: '#7a8ac8', rimI: 0.3, shadows: quality === 'high', shadowBox: 60 });
  const fill = group.children.find((c): c is THREE.HemisphereLight => c instanceof THREE.HemisphereLight)!;
  // where the pieces sink the clouds glow from under (set by the scene: `glowAt`, `glow`)
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ff8a40', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 1, 32), glowMat);
  glow.position.y = SEA + 3;
  group.add(glow);
  group.userData.glow = (x: number, z: number, v: number) => {
    glow.position.set(x, SEA + 3, z);
    glowMat.opacity = 0.5 * v;
    glow.visible = v > 0.01;
  };
  const from = new THREE.Vector3(...SUN_FROM);
  const to = new THREE.Vector3(...SUN_TO);
  const day = new THREE.Color('#fff2d8');
  const dawn = new THREE.Color('#ffb070');

  return {
    group,
    fog: { color: '#d8a888', density: 0.004 },
    background: '#1a2a5a',
    air: [{ kind: 'wind', vol: 0.8 }],
    groundAt: () => 'grass',
    heightAt: (x, z) => heightOf(x, z),
    update(_dt, t) {
      // the sun climbs into the sky; its light grows and whitens from the moment it clears the horizon
      const k = Math.max(0, Math.min(1, (t - cue.sunrise + 4) / 8));
      const pos = from.clone().lerp(to, k);
      sun.position.copy(pos);
      sunDisc.position.copy(pos.clone().normalize().multiplyScalar(250));
      glare.position.copy(sunDisc.position);
      sun.intensity = 0.9 + 1.0 * k;
      sun.color.copy(dawn).lerp(day, k);
      fill.intensity = 0.7 + 0.4 * k;
      (starField.material as THREE.PointsMaterial).opacity = 0.5 * (1 - k);
      sea.position.x = Math.sin(t * 0.03) * 8;
      // the glow under the clouds where the last piece went in, swelling and dying over a few seconds
      let lit = 0;
      for (const s of cue.sinks) {
        const k = t - s.t;
        if (k < -0.3 || k > 6) continue;
        const v = k < 0.6 ? Math.max(0, (k + 0.3) / 0.9) : 1 - (k - 0.6) / 5.4;
        if (v > lit) {
          lit = v;
          (group.userData.glow as (x: number, z: number, v: number) => void)(s.x, s.z, v);
        }
      }
      if (lit === 0) (group.userData.glow as (x: number, z: number, v: number) => void)(0, 0, 0);
    },
    dispose: () => {
      glare.material.map?.dispose();
      disposeSet(group);
    },
  };
}
