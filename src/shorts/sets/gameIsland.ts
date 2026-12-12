import * as THREE from 'three';
import { Boxes, disposeSet, gradientSky, setLights } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { GAME } from './schoolPlaces';
import { skyLife } from './life';

/**
 * Inside a video game: a grassy island in a bright sea, trees, crates, a few wooden walls and ramps
 * players built, a bush to hide in, and far off a purple storm wall closing in. This film's own look: no game's map.
 */

const c = (x: string) => new THREE.Color(x);

/** A bush to hide in, a crate to stand by, where a player wakes (the island's own space). */
export const ISLAND = { bush: { x: -1.2, z: 0.6 }, wake: { x: 0, z: 2.2 }, crate: { x: 2.4, z: -1.5 } };

export function gameIslandSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(GAME.x, 0, GAME.z);
  const b = new Boxes();
  // a sandy rim round the grass; trees; crates; built walls and a ramp
  for (const [x, z, h] of [
    [-5.5, -4.5, 2.6],
    [4.5, -5.5, 3.0],
    [-8.0, 1.5, 2.4],
    [7.5, 0.5, 2.8],
    [-2.5, -8.5, 3.2],
    [9.5, -8.0, 2.6],
    [-11, -6, 2.8],
  ] as const) {
    b.add(x, h / 2, z, 0.45, h, 0.45, c('#7a5232'));
    b.add(x, h + 0.7, z, 2.2, 1.5, 2.2, c('#3fae4a'));
    b.add(x, h + 1.6, z, 1.3, 0.8, 1.3, c('#57c45e'));
  }
  for (const [x, z] of [
    [ISLAND.crate.x, ISLAND.crate.z],
    [-4.2, -2.0],
    [5.6, -3.2],
  ] as const) {
    b.add(x, 0.4, z, 0.8, 0.8, 0.8, c('#b07a3e'));
    b.add(x, 0.4, z, 0.84, 0.12, 0.84, c('#e0b84a'));
    b.add(x, 0.81, z, 0.84, 0.04, 0.84, c('#e0b84a'));
  }
  // the built walls: planks in a row, a ramp
  for (let i = 0; i < 3; i++) b.add(-6.5 + i * 1.3, 1.1, -7.0, 1.25, 2.2, 0.15, c(i % 2 ? '#c9935a' : '#b8844e'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 3.0), new THREE.MeshLambertMaterial({ color: '#c9935a' }));
  ramp.rotation.x = 0.5;
  ramp.position.set(6.8, 0.75, -6.5);
  ramp.castShadow = true;
  group.add(ramp);
  // the bush (round, so a kid fits behind it)
  const bush = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), new THREE.MeshLambertMaterial({ color: '#2f9a3a' }));
  bush.scale.set(1.2, 0.85, 1.0);
  bush.position.set(ISLAND.bush.x, 0.6, ISLAND.bush.z);
  bush.castShadow = true;
  group.add(bush);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshLambertMaterial({ color: '#7ccf5a' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.005;
  grass.receiveShadow = true;
  const sand = new THREE.Mesh(new THREE.RingGeometry(40, 46, 48), new THREE.MeshLambertMaterial({ color: '#f0dca0' }));
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = -0.004;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: '#2fa6e6' }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.02;
  group.add(grass, sand, sea);
  // the storm wall far off: a purple glassy ring
  const storm = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 60, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#8a3ae0', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  storm.position.set(-8, 30, -10);
  group.add(storm);
  group.add(gradientSky('#3a7ae6', '#8fd2ff', '#f0f8ff', 220));
  const sky = skyLife(group, { flocks: 1 });
  setLights(group, { sky: '#eef8ff', ground: '#6f9a58', fill: 1.25, sun: '#fff1d6', sunI: 1.5, sunAt: [10, 20, 14], shadows: quality === 'high', shadowBox: 16 });
  return { group, fog: { color: '#d6eeff', near: 50, far: 200 }, background: '#9fd6ff', heightAt: () => 0, update: (_dt, t) => sky(t), dispose: () => disposeSet(group) };
}
