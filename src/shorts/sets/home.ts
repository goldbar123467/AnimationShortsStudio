import * as THREE from 'three';
import { Boxes, disposeSet, gradientSky, setLights } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { HOME, STREET } from './schoolPlaces';
import { skyLife } from './life';

/**
 * A family's home (seen in black and white, `Director.grade`): the family's living room at night (a
 * sofa facing the camera's side, a lamp, a TV, a window on the dark, pictures on the wall), and the street outside: his
 * house and the one next door, where new neighbors move in (a moving truck, boxes on the lawn).
 */

export function homeSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(HOME.x, 0, HOME.z);
  const b = new Boxes();
  const c = (x: string) => new THREE.Color(x);
  // floorboards, a rug, the walls (wallpaper's stripes), the ceiling
  for (let x = -5; x < 5; x += 0.5) b.add(x + 0.25, -0.05, 0, 0.5, 0.1, 9, c(Math.round(x * 2) % 2 ? '#9a6a3e' : '#8a5c34'));
  b.add(0, 0.01, 0.4, 4.2, 0.02, 2.8, c('#a83a3a'));
  b.add(0, 0.02, 0.4, 3.6, 0.02, 2.2, c('#d8b46a'));
  for (let x = -5; x < 5; x += 0.4) b.add(x + 0.2, 1.5, -3, 0.4, 3, 0.15, c(Math.round(x * 2.5) % 2 ? '#e8dcc0' : '#d6c6a2'));
  for (const x of [-5, 5]) b.add(x, 1.5, 0, 0.15, 3, 9, c('#e0d2b2'));
  b.add(0, 0.12, -2.9, 10, 0.24, 0.08, c('#6b4426'));
  b.add(0, 3.05, 0, 10, 0.1, 9, c('#f0ead8'));
  // the sofa (its back against the far wall), a lamp, the TV on its stand to one side
  b.add(0, 0.25, -2.25, 3.0, 0.5, 0.9, c('#3a6a8a'));
  b.add(0, 0.75, -2.65, 3.0, 0.7, 0.25, c('#335f7c'));
  for (const x of [-1.6, 1.6]) b.add(x, 0.5, -2.25, 0.25, 0.6, 0.9, c('#335f7c'));
  b.add(-2.5, 0.6, -2.4, 0.08, 1.2, 0.08, c('#2c3040'));
  b.add(-2.5, 1.35, -2.4, 0.5, 0.4, 0.5, c('#f3e0b0'));
  b.add(2.7, 0.3, -2.3, 1.0, 0.6, 0.5, c('#5c3a20'));
  b.add(2.7, 0.9, -2.35, 1.1, 0.7, 0.3, c('#1f222b'));
  b.add(2.7, 0.9, -2.19, 0.95, 0.55, 0.02, c('#7fb2e6'));
  // pictures on the wall and the window on the night
  for (const [x, w] of [
    [-0.9, 0.5],
    [0.2, 0.7],
    [1.2, 0.45],
  ] as const) {
    b.add(x, 2.0, -2.9, w + 0.08, 0.58, 0.04, c('#5c3a20'));
    b.add(x, 2.0, -2.88, w, 0.5, 0.02, c('#c9cdd4'));
  }
  b.add(-3.8, 1.7, -2.9, 1.3, 1.2, 0.04, c('#ffffff'));
  b.add(-3.8, 1.7, -2.88, 1.15, 1.05, 0.02, c('#141a30'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  // evening light: the lamp's warm glow, a dim room
  const hemi = new THREE.HemisphereLight('#fff1d8', '#6a5a44', 0.85);
  const lamp = new THREE.PointLight('#ffd9a0', 8, 9, 1.3);
  lamp.position.set(-2.5, 1.6, -1.8);
  const key = new THREE.DirectionalLight('#fff4e0', 0.9);
  key.position.set(3, 6, 6);
  key.target.position.set(0, 0.5, -1.5);
  if (quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 });
    key.shadow.bias = -0.0008;
  }
  group.add(hemi, lamp, key, key.target);
  return { group, fog: null, background: '#e0d2b2', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}

/** The two houses' doors (the plan's people come and go there): the family's on the left, the neighbors' on the right. */
export const HOUSES = { his: { x: -4.5, z: -4.3 }, next: { x: 4.5, z: -4.3 } };

export function streetSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(STREET.x, 0, STREET.z);
  const b = new Boxes();
  const c = (x: string) => new THREE.Color(x);
  // the road in front, the sidewalk, two lawns
  b.add(0, 0.01, 3.5, 30, 0.02, 4, c('#50555f'));
  for (let x = -14; x < 15; x += 3) b.add(x, 0.025, 3.5, 1.4, 0.01, 0.15, c('#f4f4f0'));
  b.add(0, 0.04, 1.0, 30, 0.08, 1.2, c('#c9cdd4'));
  for (const hx of [HOUSES.his.x, HOUSES.next.x]) {
    // a house: walls, a pitched roof in steps, a door, two windows, a path to the door
    b.add(hx, 1.6, -7, 6, 3.2, 5, c(hx < 0 ? '#e8d6b0' : '#c9cdd4'));
    for (let i = 0; i < 5; i++) b.add(hx, 3.35 + i * 0.32, -7, 6.4 - i * 1.25, 0.32, 5.4, c(hx < 0 ? '#7a3b2a' : '#3a3f4b'));
    b.add(hx, 1.0, -4.48, 1.0, 2.0, 0.06, c('#5c3a20'));
    for (const dx of [-1.8, 1.8]) {
      b.add(hx + dx, 1.8, -4.48, 1.1, 0.9, 0.05, c('#ffffff'));
      b.add(hx + dx, 1.8, -4.46, 0.95, 0.75, 0.03, c('#9fc8e6'));
    }
    b.add(hx, 0.03, -2.0, 1.0, 0.04, 4.6, c('#d8d0c0'));
  }
  // a fence between the two yards
  for (let z = -4; z <= 0.2; z += 0.5) b.add(0, 0.5, z, 0.08, 1.0, 0.08, c('#f3efe4'));
  b.add(0, 0.85, -1.9, 0.06, 0.08, 4.4, c('#f3efe4'));
  // the moving truck at the curb, boxes on the lawn next door
  b.add(7.5, 1.3, 3.0, 5.0, 2.2, 2.2, c('#f3efe4'));
  b.add(4.4, 0.9, 3.0, 1.4, 1.4, 2.1, c('#d8342a'));
  for (const [x, z] of [
    [6.0, 2.0],
    [7.0, 2.0],
    [9.0, 2.0],
    [5.0, 3.0],
  ])
    b.add(x, 0.45, z + 1.5, 0.8, 0.9, 0.8, c('#2c3040'));
  for (const [x, z, s] of [
    [2.6, -1.2, 0.6],
    [3.2, -0.6, 0.5],
    [6.4, -1.0, 0.7],
    [6.6, -0.2, 0.45],
  ])
    b.add(x, s / 2, z, s, s, s, c('#b08a5a'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshLambertMaterial({ color: '#6fae52' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.005;
  grass.receiveShadow = true;
  group.add(grass);
  group.add(gradientSky('#2f86e6', '#8fd2ff', '#e8f7ff', 200));
  const sky = skyLife(group);
  setLights(group, { sky: '#eef8ff', ground: '#6f9a58', fill: 1.2, sun: '#fff1d6', sunI: 1.4, sunAt: [8, 18, 14], shadows: quality === 'high', shadowBox: 14 });
  return { group, fog: { color: '#d6eeff', near: 50, far: 200 }, background: '#9fd6ff', heightAt: () => 0, update: (_dt, t) => sky(t), dispose: () => disposeSet(group) };
}
