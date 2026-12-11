import * as THREE from 'three';
import { Boxes, disposeSet } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { UFO } from './schoolPlaces';

/**
 * Inside the aliens' ship: a round room of purple metal, consoles of blinking buttons round the wall, a big window on
 * the stars and the Earth, and a round table in the middle for the peace talks.
 */

const c = (x: string) => new THREE.Color(x);

/** The table's middle; the window's middle (z) on the far wall. */
export const SHIP = { table: { x: 0, z: 0 }, window: -4.6 };

export function ufoInsideSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(UFO.x, 0, UFO.z);
  const b = new Boxes();
  // the walls, a ring of panels; a window gap at the back
  const R = 5;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.sin(a) * R;
    const z = Math.cos(a) * R;
    if (z < -3.8 && Math.abs(x) < 2.2) continue;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 4.2, 0.2), new THREE.MeshLambertMaterial({ color: i % 2 ? '#4a3a7a' : '#55458a' }));
    panel.position.set(x, 2.1, z);
    panel.rotation.y = a;
    group.add(panel);
    // a console under each panel but the window's, its buttons glowing
    if (z < 3.5) {
      const con = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.6), new THREE.MeshLambertMaterial({ color: '#2c2450' }));
      con.position.set(Math.sin(a) * (R - 0.55), 0.45, Math.cos(a) * (R - 0.55));
      con.rotation.y = a;
      group.add(con);
      for (let k = 0; k < 4; k++) {
        const btn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: ['#ff4af0', '#7fffd4', '#ffd24a', '#ff4a3a'][(i + k) % 4] }));
        const off = (k - 1.5) * 0.3;
        btn.position.set(Math.sin(a) * (R - 0.62) + Math.cos(a) * off, 0.93, Math.cos(a) * (R - 0.62) - Math.sin(a) * off);
        btn.rotation.y = a;
        group.add(btn);
      }
    }
  }
  // the floor, the ceiling with a ring of lights, the round table
  b.add(0, -0.05, 0, 12, 0.1, 12, c('#2a2440'));
  b.add(0, 4.25, 0, 12, 0.1, 12, c('#3a3060'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 24), new THREE.MeshPhongMaterial({ color: '#c9cdd4', shininess: 60 }));
  table.position.set(SHIP.table.x, 0.78, SHIP.table.z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 0.75, 12), new THREE.MeshLambertMaterial({ color: '#9aa3ad' }));
  stem.position.set(SHIP.table.x, 0.38, SHIP.table.z);
  group.add(table, stem);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), new THREE.MeshBasicMaterial({ color: '#d8c8ff' }));
    l.position.set(Math.sin(a) * 3, 4.18, Math.cos(a) * 3);
    group.add(l);
  }
  // the window: space, stars and the Earth
  const space = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), new THREE.MeshBasicMaterial({ color: '#05060c' }));
  space.position.set(0, 2.1, SHIP.window - 0.4);
  group.add(space);
  const stars = new THREE.Group();
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.01), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    s.position.set(((i * 37) % 44) / 10 - 2.2, ((i * 53) % 30) / 10 + 0.6, SHIP.window - 0.38);
    stars.add(s);
  }
  group.add(stars);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 16), new THREE.MeshBasicMaterial({ color: '#2f86e6' }));
  earth.position.set(0.9, 1.6, SHIP.window - 0.9);
  const land = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 8, 0, 1.6, 0.6, 1.2), new THREE.MeshBasicMaterial({ color: '#5ad18a' }));
  land.position.copy(earth.position);
  group.add(earth, land);
  const hemi = new THREE.HemisphereLight('#d8ccff', '#4a3a70', 2.0);
  const sun = new THREE.DirectionalLight('#e8e0ff', 0.9);
  sun.position.set(2, 6, 5);
  const glow = new THREE.PointLight('#7fffd4', 10, 10, 1.4);
  glow.position.set(0, 3.2, 0);
  group.add(hemi, sun, sun.target, glow);
  return { group, fog: null, background: '#120c24', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}
