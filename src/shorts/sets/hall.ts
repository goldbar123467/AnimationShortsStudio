import * as THREE from 'three';
import { Boxes, disposeSet } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { levelAt, type Key } from '../director';
import { CAFE, GYM, HALL, SCHOOL } from './schoolPlaces';

/**
 * More of the school: the gym set for an assembly (a stage with its curtain, banner and
 * podium, rows of chairs facing it, an exit door), the cafeteria (long tables, the serving line with its pans of corn),
 * and a hallway of lockers with the custodian's closet, whose glow is the cue `glow` (light round the door and under
 * it, the inside lit when it opens). The people, the podium's speaker and the closet's door are the plan's.
 */

const FONT = 'Inter, "DejaVu Sans", sans-serif';

function sign(w: number, h: number, bg: string, fg: string, text: string, scale = 0.56): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 160);
  c.height = Math.round(h * 160);
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = c.height * scale;
  g.font = `900 ${size}px ${FONT}`;
  size *= Math.min(1, (c.width * 0.92) / g.measureText(text).width);
  g.font = `900 ${size}px ${FONT}`;
  g.fillText(text, c.width / 2, c.height * 0.54);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex }));
}

function lights(group: THREE.Group, quality: 'low' | 'high', o: { fill: number; sun: number; from: [number, number, number]; box: number }): { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight } {
  const hemi = new THREE.HemisphereLight('#ffffff', '#9a8a74', o.fill);
  const sun = new THREE.DirectionalLight('#fff4e0', o.sun);
  sun.position.set(...o.from);
  sun.target.position.set(0, 0, 0);
  if (quality === 'high') {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -o.box, right: o.box, top: o.box, bottom: -o.box, near: 0.5, far: 50 });
    sun.shadow.bias = -0.0008;
  }
  group.add(hemi, sun, sun.target);
  return { hemi, sun };
}

/** The stage's front edge, its height, and its steps' side (the honoree walks off there). */
export const STAGE = { front: -5.5, back: -9.5, h: 0.9, w: 7, stepsX: 7.6 };
/** The gym's chairs: rows at these z, seats every metre across, the seat's height. */
export const ROWS = { z: [-3.2, -1.8, -0.4, 1.0], x0: -4.5, n: 10, seat: 0.38 };
/** The exit door on the gym's right wall (x), at z. */
export const EXIT = { x: 11.9, z: -3.6 };

export function gymSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(GYM.x, 0, GYM.z);
  const b = new Boxes();
  const c = (x: string) => new THREE.Color(x);
  // a wood floor, its boards in two tones, a court line
  for (let x = -12; x < 12; x += 0.8) b.add(x + 0.4, -0.05, 0, 0.8, 0.1, 24, c(Math.round(x / 0.8) % 2 ? '#d9a868' : '#cf9c5c'));
  b.add(0, 0.002, 4.5, 24, 0.004, 0.1, c('#1b3a8a'));
  // walls
  for (const [x, z, w, d] of [
    [0, -12, 24, 0.3],
    [-12, 0, 0.3, 24],
    [12, 0, 0.3, 24],
    [0, 12, 24, 0.3],
  ] as const) {
    b.add(x, 1, z, w, 2, d, c('#1b3a8a'));
    b.add(x, 4.5, z, w, 5, d, c('#efe6d4'));
  }
  b.add(0, 7.05, 0, 24, 0.1, 24, c('#d8dde4'));
  // the stage, its front skirt, the steps down on the right
  const midZ = (STAGE.front + STAGE.back) / 2;
  b.add(0, STAGE.h / 2, midZ, STAGE.w * 2, STAGE.h, STAGE.back - STAGE.front, c('#8a5a32'));
  b.add(0, STAGE.h + 0.02, midZ, STAGE.w * 2 + 0.05, 0.04, -(STAGE.back - STAGE.front) + 0.05, c('#a8743f'));
  b.add(0, STAGE.h / 2, STAGE.front + 0.03, STAGE.w * 2, STAGE.h, 0.06, c('#1b2a5e'));
  for (let i = 0; i < 3; i++) b.add(STAGE.stepsX - 0.2 + i * 0.35, (STAGE.h * (3 - i)) / 4, midZ + 0.8, 0.4, (STAGE.h * (3 - i)) / 2, 1.4, c('#7a4e2a'));
  // the curtain, in folds
  for (let x = -STAGE.w; x < STAGE.w; x += 0.5) b.add(x + 0.25, 3.4, STAGE.back + 0.1 + (Math.round(x * 2) % 2 ? 0.12 : 0), 0.5, 5.2, 0.12, c(Math.round(x * 2) % 2 ? '#a3192d' : '#b51f35'));
  b.add(0, 6.1, STAGE.back + 0.35, STAGE.w * 2 + 0.4, 0.6, 0.3, c('#8f1426'));
  // rows of chairs facing the stage
  for (const z of ROWS.z)
    for (let i = 0; i < ROWS.n; i++) {
      const x = ROWS.x0 + i;
      b.add(x, ROWS.seat - 0.03, z, 0.46, 0.06, 0.44, c('#2a4fb8'));
      b.add(x, ROWS.seat + 0.22, z + 0.2, 0.46, 0.44, 0.05, c('#2a4fb8'));
      for (const dx of [-0.19, 0.19]) for (const dz of [-0.17, 0.17]) b.add(x + dx, (ROWS.seat - 0.06) / 2, z + dz, 0.04, ROWS.seat - 0.06, 0.04, c('#3a3f4b'));
    }
  // the exit, and bleachers folded against the left wall
  b.add(EXIT.x - 0.1, 1.15, EXIT.z, 0.08, 2.3, 1.5, c('#3a3f4b'));
  for (let i = 0; i < 5; i++) b.add(-11.4 + i * 0.25, 0.4 + i * 0.5, 2, 0.4, 0.8 + i * 1.0, 14, c('#c9cdd4'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const banner = sign(9, 1.3, '#1b3a8a', '#ff6c0e', `${SCHOOL.name} ${SCHOOL.assembly}`);
  banner.position.set(0, 5.2, STAGE.back + 0.3);
  group.add(banner);
  const exit = sign(1.1, 0.4, '#d8342a', '#ffffff', 'EXIT');
  exit.position.set(EXIT.x - 0.16, 2.6, EXIT.z);
  exit.rotation.y = -Math.PI / 2;
  group.add(exit);
  for (const x of [-6, -2, 2, 6])
    for (const z of [-6, 0, 6]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 1.4), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      p.position.set(x, 7.0, z);
      group.add(p);
    }
  lights(group, quality, { fill: 1.15, sun: 1.1, from: [3, 12, 9], box: 13 });
  // a warm light on the stage
  const spot = new THREE.SpotLight('#fff2d6', 60, 20, 0.6, 0.5, 1.2);
  spot.position.set(0, 6.8, 0);
  spot.target.position.set(0, 1, -7.2);
  group.add(spot, spot.target);
  return { group, fog: null, background: '#efe6d4', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}

/** The cafeteria's serving line: its counter's front (z), and where the lunch lady stands behind it. */
export const LINE = { z: -3.2, lady: -4.1 };

export function cafeteriaSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(CAFE.x, 0, CAFE.z);
  const b = new Boxes();
  const c = (x: string) => new THREE.Color(x);
  for (let x = -8; x < 8; x += 1) for (let z = -6; z < 6; z += 1) b.add(x + 0.5, -0.05, z + 0.5, 1, 0.1, 1, c((x + z) % 2 ? '#e8e2d2' : '#d6cdb8'));
  for (const [x, z, w, d] of [
    [0, -6, 16, 0.2],
    [-8, 0, 0.2, 12],
    [8, 0, 0.2, 12],
  ] as const) {
    b.add(x, 0.6, z, w, 1.2, d, c('#2f8f8a'));
    b.add(x, 2.3, z, w, 2.2, d, c('#f3ead8'));
  }
  b.add(0, 3.45, 0, 16, 0.1, 12, c('#eef1f5'));
  // the serving line: a steel counter, a sneeze guard, pans (the corn's yellow), trays
  b.add(0, 0.45, LINE.z - 0.35, 6, 0.9, 0.7, c('#b8c0cc'));
  b.add(0, 0.92, LINE.z - 0.35, 6.1, 0.04, 0.75, c('#d8dde4'));
  b.add(0, 1.35, LINE.z - 0.35, 6, 0.04, 0.5, c('#dff4ff'));
  for (const [x, col] of [
    [-2, '#e8c33a'],
    [-0.9, '#7a3b2a'],
    [0.2, '#ffd84a'],
    [1.3, '#5ad18a'],
    [2.4, '#f3efe4'],
  ] as const)
    b.add(x, 0.96, LINE.z - 0.35, 0.9, 0.06, 0.45, c(col));
  for (let i = 0; i < 6; i++) b.add(-2.6 + i * 0.12, 0.98 + i * 0.02, LINE.z + 0.05, 0.4, 0.02, 0.3, c('#ff8a3c'));
  // the kitchen behind
  b.add(0, 1.0, -5.6, 7, 2.0, 0.6, c('#9aa3ad'));
  // long tables and benches
  for (const z of [0.5, 3.2])
    for (const x of [-4, 0, 4]) {
      b.add(x, 0.7, z, 3.2, 0.06, 0.9, c('#3fa7ff'));
      for (const dx of [-1.4, 1.4]) b.add(x + dx, 0.35, z, 0.08, 0.7, 0.7, c('#3a3f4b'));
      for (const dz of [-0.7, 0.7]) b.add(x, 0.4, z + dz, 3.0, 0.06, 0.3, c('#2a4fb8'));
    }
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const menu = sign(4, 0.8, '#1b2a5e', '#ffd24a', 'TODAY: CORN');
  menu.position.set(0, 2.6, -5.88);
  group.add(menu);
  lights(group, quality, { fill: 1.15, sun: 1.1, from: [4, 9, 6], box: 9 });
  return { group, fog: null, background: '#f3ead8', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}

/** The custodian's closet: its door's hinge (the plan's door turns on it) and its width. */
export const CLOSET = { x: -0.55, z: -2.0, w: 1.1 };

export function hallwaySet(quality: 'low' | 'high', cues: Record<string, Key<number>[]>): CutSet {
  const group = new THREE.Group();
  group.position.set(HALL.x, 0, HALL.z);
  const b = new Boxes();
  const c = (x: string) => new THREE.Color(x);
  for (let x = -12; x < 12; x += 1) for (let z = -2; z < 3; z += 1) b.add(x + 0.5, -0.05, z + 0.5, 1, 0.1, 1, c((x + z) % 2 ? '#e6e9ee' : '#cfd5dd'));
  // the back wall with lockers, the front wall low (the camera's side), the ceiling
  b.add(0, 1.6, -2.1, 24, 3.2, 0.2, c('#f3ead8'));
  b.add(0, 0.15, -2.0, 24, 0.3, 0.05, c('#1b3a8a'));
  for (let x = -11; x <= 11; x += 0.55) {
    if (Math.abs(x - CLOSET.x - CLOSET.w / 2) < 1.0) continue;
    b.add(x, 1.05, -1.82, 0.5, 1.8, 0.35, c('#2a6fe0'));
    b.add(x, 1.6, -1.64, 0.3, 0.03, 0.01, c('#1b3a8a'));
    b.add(x + 0.16, 1.0, -1.63, 0.04, 0.16, 0.02, c('#d8dde4'));
  }
  b.add(0, 3.25, 0.4, 24, 0.1, 5, c('#eef1f5'));
  // the closet's frame (its door is the plan's), dark inside
  const cx = CLOSET.x + CLOSET.w / 2;
  b.add(cx, 2.25, -1.95, CLOSET.w + 0.24, 0.12, 0.14, c('#7a5232'));
  for (const dx of [-CLOSET.w / 2 - 0.06, CLOSET.w / 2 + 0.06]) b.add(cx + dx, 1.1, -1.95, 0.12, 2.2, 0.14, c('#7a5232'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const label = sign(1.0, 0.28, '#1f222b', '#ffffff', 'CUSTODIAN');
  label.position.set(cx, 2.5, -1.99);
  group.add(label);
  // the glow: light round the door, under it, and from inside once it opens
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(CLOSET.w, 2.15), new THREE.MeshBasicMaterial({ color: '#2a2418' }));
  inside.position.set(cx, 1.08, -2.0);
  group.add(inside);
  const insideGlow = new THREE.Mesh(new THREE.PlaneGeometry(CLOSET.w, 2.15), glowMat);
  insideGlow.position.set(cx, 1.08, -1.99);
  group.add(insideGlow);
  const edge = new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0, depthWrite: false });
  for (const [w, h, x, y] of [
    [CLOSET.w, 0.05, cx, 0.03],
    [0.04, 2.1, cx - CLOSET.w / 2, 1.08],
    [0.04, 2.1, cx + CLOSET.w / 2, 1.08],
    [CLOSET.w, 0.04, cx, 2.15],
  ] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), edge);
    m.position.set(x, y, -1.86);
    group.add(m);
  }
  const lamp = new THREE.PointLight('#ffe9a0', 0, 7, 1.4);
  lamp.position.set(cx, 1.3, -1.2);
  group.add(lamp);
  const { hemi } = lights(group, quality, { fill: 1.1, sun: 0.9, from: [2, 8, 8], box: 8 });
  return {
    group,
    fog: null,
    background: '#eef1f5',
    heightAt: () => 0,
    update(_dt, t) {
      const g = levelAt(cues.glow, t, 0.5);
      const open = levelAt(cues.open, t, 0.25);
      const pulse = 0.85 + 0.15 * Math.sin(t * 6);
      edge.opacity = Math.min(1, g) * pulse;
      glowMat.opacity = open * pulse;
      lamp.intensity = (3 * g + 14 * open) * pulse;
      hemi.intensity = 1.1 * (1 - 0.35 * Math.min(1, g));
    },
    dispose: () => disposeSet(group),
  };
}
