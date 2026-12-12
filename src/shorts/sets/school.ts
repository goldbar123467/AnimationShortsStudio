import * as THREE from 'three';
import { Boxes, disposeSet, gradientSky, setLights } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { levelAt, type Key } from '../director';
import { ARENA, BEAM, CLASS, CLUB, PLAY, ROOM, SCHOOL } from './schoolPlaces';
import { surroundings } from './surroundings';
import { windowRow } from './view';
import { skyLife } from './life';

/**
 * The school: a classroom (a whiteboard of equations, windows that go dark for the night, cue
 * `night`), the chess club's room (its banner, a wall board), and the arena (dark, a spotlight on the table, cue
 * `spot`, the boss's colored lights, cue `boss`, and the house lights, cue `house`). The desks and tables are the plan's props, not the sets'.
 */

function canvasPlane(w: number, h: number, draw: (g: CanvasRenderingContext2D, cw: number, ch: number) => void, emissive = false): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 160);
  c.height = Math.round(h * 160);
  draw(c.getContext('2d')!, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = emissive ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ map: tex });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

const FONT = 'Inter, "DejaVu Sans", sans-serif';

/** A room's shell: floor tiles, four walls in two colors, a ceiling with light panels. */
function room(b: Boxes, wall: string, lower: string, floorA: string, floorB: string): void {
  const c = (x: string) => new THREE.Color(x);
  for (let x = -ROOM.w; x < ROOM.w; x += 1)
    for (let z = -ROOM.d; z < ROOM.d; z += 1) b.add(x + 0.5, -0.05, z + 0.5, 1, 0.1, 1, c((Math.floor(x) + Math.floor(z)) % 2 ? floorA : floorB));
  const H = ROOM.h;
  // walls: upper and lower color bands
  for (const [x, z, w, d] of [
    [0, -ROOM.d, ROOM.w * 2, 0.2],
    [0, ROOM.d, ROOM.w * 2, 0.2],
    [-ROOM.w, 0, 0.2, ROOM.d * 2],
    [ROOM.w, 0, 0.2, ROOM.d * 2],
  ]) {
    b.add(x, 0.5, z, w, 1, d, c(lower));
    b.add(x, 1 + (H - 1) / 2, z, w, H - 1, d, c(wall));
  }
  b.add(0, H + 0.05, 0, ROOM.w * 2, 0.1, ROOM.d * 2, c('#eef1f5'));
}

/** The three windows on a room's left wall, the school's grounds out of them. */
const PANES = [-2.8, 0, 2.8].map((z) => ({ z, w: 1.7, h: 1.3 }));

function lightsOf(group: THREE.Group, o: { sky: string; ground: string; fill: number; sun: string; sunI: number; from: [number, number, number]; shadows: boolean }): { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight } {
  const hemi = new THREE.HemisphereLight(o.sky, o.ground, o.fill);
  const sun = new THREE.DirectionalLight(o.sun, o.sunI);
  sun.position.set(...o.from);
  sun.target.position.set(0, 0, 0);
  if (o.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 40 });
    sun.shadow.bias = -0.0008;
  }
  group.add(hemi, sun, sun.target);
  return { hemi, sun };
}

function ceilingPanels(group: THREE.Group): void {
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const x of [-3, 0, 3])
    for (const z of [-2.5, 0.5, 3]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.7), mat);
      p.position.set(x, ROOM.h - 0.02, z);
      group.add(p);
    }
}

/** A classroom's kind, by what its whiteboard says: algebra, first grade, coding, English, fifth-grade math, science, social studies, test results, SEL, study hall (no teacher's desk), homeroom, reading, and IXL math and ELA. */
export type ClassKind = 'algebra' | 'firstGrade' | 'code' | 'english' | 'fifthMath' | 'science' | 'social' | 'checkpoint' | 'sel' | 'studyHall' | 'homeroom' | 'reading' | 'ixlMath' | 'ixlEla';
export const CLASS_KINDS: readonly ClassKind[] = ['algebra', 'firstGrade', 'code', 'english', 'fifthMath', 'science', 'social', 'checkpoint', 'sel', 'studyHall', 'homeroom', 'reading', 'ixlMath', 'ixlEla'];
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** A board's line of writing: its text, (x, y) as shares of the board, a color, a size (a share of its height). */
export type BoardLine = [string, number, number, string, number];

/** A board's lines of writing, each at (x, y) shares of it, in a color and size (shares of its height). */
function writing(g: CanvasRenderingContext2D, w: number, h: number, lines: BoardLine[]): void {
  g.fillStyle = '#fbfdff';
  g.fillRect(0, 0, w, h);
  for (const [text, x, y, color, size] of lines) {
    g.fillStyle = color;
    g.font = `800 ${h * size}px ${FONT}`;
    g.fillText(text, w * x, h * y);
  }
}

/** The whiteboard for each kind. */
const BOARDS: Record<ClassKind, Draw> = {
  algebra: (g, w, h) => {
    g.fillStyle = '#fbfdff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f3f8a';
    g.font = `700 ${h * 0.17}px ${FONT}`;
    g.fillText('2x + 5 = 17', w * 0.05, h * 0.27);
    g.fillText('x = 6', w * 0.05, h * 0.5);
    g.fillStyle = '#b8322a';
    g.fillText('y = mx + b', w * 0.05, h * 0.78);
    g.fillStyle = '#1a6b3a';
    g.fillText('a² + b² = c²', w * 0.5, h * 0.27);
    g.fillText('√144 = 12', w * 0.5, h * 0.5);
    g.strokeStyle = '#1f3f8a';
    g.lineWidth = h * 0.02;
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const x = w * (0.55 + u * 0.38);
      const y = h * (0.92 - 0.3 * (1 - (2 * u - 1) ** 2));
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  },
  firstGrade: (g, w, h) => {
    g.fillStyle = '#fbfdff';
    g.fillRect(0, 0, w, h);
    g.font = `800 ${h * 0.2}px ${FONT}`;
    g.fillStyle = '#d8342a';
    g.fillText('2 + 3 = 5', w * 0.05, h * 0.3);
    g.fillStyle = '#1f3f8a';
    g.fillText('10 − 4 = 6', w * 0.05, h * 0.62);
    g.fillStyle = '#1a6b3a';
    g.fillText('A B C', w * 0.55, h * 0.3);
    g.fillStyle = '#8a4fc0';
    g.fillText('c a t', w * 0.55, h * 0.62);
    // stars along the bottom
    g.fillStyle = '#ffcc33';
    for (let i = 0; i < 7; i++) {
      const cx = w * (0.08 + i * 0.14);
      const cy = h * 0.86;
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? h * 0.035 : h * 0.08;
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      g.fill();
    }
  },
  code: (g, w, h) => {
    g.fillStyle = '#fbfdff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2a5e';
    g.font = `900 ${h * 0.2}px ${FONT}`;
    g.fillText("LET'S CODE!", w * 0.05, h * 0.26);
    // block code, as first graders write it
    const blocks: [string, string, number][] = [
      ['when clicked', '#ffb547', 0],
      ['move 10 steps', '#4a8cff', 1],
      ['turn right', '#4a8cff', 1],
      ['repeat 4', '#ff8a3c', 1],
    ];
    blocks.forEach(([text, color, indent], i) => {
      const x = w * (0.06 + indent * 0.04);
      const y = h * (0.36 + i * 0.15);
      g.fillStyle = color;
      g.fillRect(x, y, w * 0.34, h * 0.12);
      g.fillStyle = '#ffffff';
      g.font = `800 ${h * 0.08}px ${FONT}`;
      g.fillText(text, x + w * 0.015, y + h * 0.09);
    });
    g.fillStyle = '#1a6b3a';
    g.font = `800 ${h * 0.12}px ${FONT}`;
    g.fillText('CODE CLUB', w * 0.6, h * 0.5);
  },
  english: (g, w, h) =>
    writing(g, w, h, [
      ['ENGLISH', 0.05, 0.24, '#6b2d5c', 0.18],
      ['noun · verb · adjective', 0.05, 0.47, '#1f3f8a', 0.12],
      ['The fox jumps quickly.', 0.05, 0.68, '#1a6b3a', 0.12],
      ['Room 12', 0.62, 0.24, '#b8322a', 0.12],
    ]),
  fifthMath: (g, w, h) => {
    writing(g, w, h, [
      ['3/4 + 1/4 = 1', 0.05, 0.28, '#1f3f8a', 0.17],
      ['12 × 12 = 144', 0.05, 0.56, '#b8322a', 0.17],
      ['0.5 = 1/2', 0.05, 0.84, '#1a6b3a', 0.17],
      ['Room 14', 0.66, 0.24, '#3a7d44', 0.14],
    ]);
    // a pie in quarters, three shaded
    const cx = w * 0.76;
    const cy = h * 0.62;
    const r = h * 0.24;
    g.fillStyle = '#ffb547';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, r, -Math.PI / 2, Math.PI);
    g.fill();
    g.strokeStyle = '#1b2a5e';
    g.lineWidth = h * 0.02;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.moveTo(cx - r, cy);
    g.lineTo(cx + r, cy);
    g.moveTo(cx, cy - r);
    g.lineTo(cx, cy + r);
    g.stroke();
  },
  science: (g, w, h) => {
    writing(g, w, h, [
      ['SCIENCE', 0.05, 0.25, '#1a6b3a', 0.18],
      ['H₂O = water', 0.05, 0.5, '#1f3f8a', 0.13],
      ['solid → liquid → gas', 0.05, 0.72, '#b8322a', 0.11],
      ['Lab 3', 0.64, 0.25, '#1b2a5e', 0.12],
    ]);
    // an atom
    const cx = w * 0.8;
    const cy = h * 0.62;
    g.strokeStyle = '#3fa7ff';
    g.lineWidth = h * 0.015;
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      g.beginPath();
      g.ellipse(cx, cy, h * 0.24, h * 0.08, a, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = '#d8342a';
    g.beginPath();
    g.arc(cx, cy, h * 0.045, 0, Math.PI * 2);
    g.fill();
  },
  social: (g, w, h) => {
    // a map of the world: blue sea, green lands in blocks
    g.fillStyle = '#7fc4ef';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#5aa84a';
    for (const [x, y, bw, bh] of [
      [0.06, 0.18, 0.2, 0.28],
      [0.14, 0.46, 0.1, 0.34],
      [0.4, 0.14, 0.14, 0.2],
      [0.42, 0.36, 0.13, 0.36],
      [0.56, 0.12, 0.3, 0.3],
      [0.78, 0.62, 0.14, 0.16],
    ])
      g.fillRect(w * x, h * y, w * bw, h * bh);
    g.fillStyle = '#ffffff';
    g.font = `800 ${h * 0.12}px ${FONT}`;
    g.fillText('SOCIAL STUDIES', w * 0.03, h * 0.12);
  },
  checkpoint: (g, w, h) => {
    // the checkpoint's colors, lowest to highest; the rainbow above blue is the plan's (it isn't there yet)
    g.fillStyle = '#fbfdff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2a5e';
    g.font = `900 ${h * 0.16}px ${FONT}`;
    g.fillText('CHECKPOINT 2', w * 0.04, h * 0.2);
    const bands = ['#d8342a', '#ff8a3c', '#ffd24a', '#3fa94a', '#2a6fe0'];
    bands.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(w * (0.05 + i * 0.12), h * (0.85 - (i + 1) * 0.1), w * 0.1, h * (i + 1) * 0.1);
    });
    g.fillStyle = '#1b2a5e';
    g.font = `800 ${h * 0.08}px ${FONT}`;
    g.fillText('HIGHEST: BLUE', w * 0.05, h * 0.95);
    g.strokeStyle = '#9aa3ad';
    g.lineWidth = h * 0.01;
    g.strokeRect(w * 0.7, h * 0.3, w * 0.24, h * 0.55);
    g.fillStyle = '#9aa3ad';
    g.font = `800 ${h * 0.07}px ${FONT}`;
    g.fillText('AMOS', w * 0.76, h * 0.27);
  },
  sel: (g, w, h) => {
    writing(g, w, h, [
      ['SEL', 0.05, 0.26, '#8a4fc0', 0.2],
      ['How do you feel today?', 0.05, 0.5, '#1f3f8a', 0.12],
    ]);
    // a row of feelings' faces
    const faces = ['#ffd24a', '#7fd0ff', '#ff8a7a', '#5ad18a', '#d9a0ff'];
    faces.forEach((col, i) => {
      const cx = w * (0.1 + i * 0.13);
      const cy = h * 0.76;
      const r = h * 0.1;
      g.fillStyle = col;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#231710';
      g.fillRect(cx - r * 0.4, cy - r * 0.3, r * 0.18, r * 0.25);
      g.fillRect(cx + r * 0.22, cy - r * 0.3, r * 0.18, r * 0.25);
      g.strokeStyle = '#231710';
      g.lineWidth = h * 0.012;
      g.beginPath();
      g.arc(cx, cy + (i % 2 ? r * 0.55 : 0), r * 0.45, i % 2 ? Math.PI * 1.2 : 0.2 * Math.PI, i % 2 ? Math.PI * 1.8 : 0.8 * Math.PI);
      g.stroke();
    });
  },
  ixlMath: (g, w, h) =>
    writing(g, w, h, [
      ['MATH', 0.05, 0.27, '#1f3f8a', 0.18],
      ['IXL: 20 skills today', 0.05, 0.52, '#1a6b3a', 0.13],
      ['3/4 + 1/4 = 1', 0.05, 0.76, '#b8322a', 0.13],
    ]),
  ixlEla: (g, w, h) =>
    writing(g, w, h, [
      ['ELA', 0.05, 0.27, '#6b2d5c', 0.18],
      ['IXL: read, then write', 0.05, 0.52, '#1a6b3a', 0.13],
      ['noun · verb · adjective', 0.05, 0.76, '#1f3f8a', 0.12],
    ]),
  reading: (g, w, h) =>
    writing(g, w, h, [
      ['READING', 0.05, 0.27, '#b8322a', 0.18],
      ['Reading: pages 12 to 20', 0.05, 0.52, '#1f3f8a', 0.12],
      ['Be kind. Do your best.', 0.05, 0.74, '#1a6b3a', 0.12],
    ]),
  homeroom: (g, w, h) =>
    writing(g, w, h, [
      ['HOMEROOM', 0.05, 0.27, '#5a4f80', 0.18],
      ['Quiet, please.', 0.05, 0.52, '#1f3f8a', 0.13],
      ['No brainrot.', 0.05, 0.74, '#b8322a', 0.13],
    ]),
  studyHall: (g, w, h) =>
    writing(g, w, h, [
      ['STUDY HALL', 0.05, 0.27, '#b8322a', 0.2],
      ['Goal: 100 skills on IXL', 0.05, 0.52, '#1a6b3a', 0.12],
      ['Do not stop.', 0.05, 0.72, '#1f3f8a', 0.12],
    ]),
};

/** A poster of a small line over a big word. */
const sign =
  (bg: string, fg: string, big: string, small: string): Draw =>
  (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textAlign = 'center';
    // each line as big as asked, or smaller to fit the poster's width
    const fit = (text: string, size: number, y: number) => {
      g.font = `900 ${size}px ${FONT}`;
      const k = Math.min(1, (w * 0.88) / g.measureText(text).width);
      g.font = `900 ${size * k}px ${FONT}`;
      g.fillText(text, w / 2, y);
    };
    fit(small, h * 0.12, h * 0.26);
    fit(big, h * 0.2, h * 0.62);
  };

/** The poster on the right wall for each kind. */
const POSTERS: Record<ClassKind, Draw> = {
  algebra: (g, w, h) => {
    g.fillStyle = '#ff6c0e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `900 ${h * 0.36}px ${FONT}`;
    g.fillText('π', w / 2, h * 0.5);
    g.font = `900 ${h * 0.1}px ${FONT}`;
    g.fillText('3.14159…', w / 2, h * 0.8);
  },
  firstGrade: (g, w, h) => {
    g.fillStyle = '#4a8cff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `900 ${h * 0.24}px ${FONT}`;
    g.fillText('ABC', w / 2, h * 0.42);
    g.font = `900 ${h * 0.13}px ${FONT}`;
    g.fillText('READ!', w / 2, h * 0.75);
  },
  code: (g, w, h) => {
    g.fillStyle = '#1b2a5e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7fd0ff';
    g.textAlign = 'center';
    g.font = `900 ${h * 0.22}px ${FONT}`;
    g.fillText('</>', w / 2, h * 0.45);
    g.font = `900 ${h * 0.1}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText('CODE', w / 2, h * 0.72);
  },
  english: sign('#6b2d5c', '#ffffff', 'LOCK IN', 'WORD OF THE DAY'),
  fifthMath: sign('#3a7d44', '#ffffff', '× ÷', 'MATH'),
  science: sign('#1b2a5e', '#7fd0ff', 'LAB', 'SAFETY FIRST'),
  social: sign('#7a3b2a', '#ffd24a', 'MAPS', 'SOCIAL STUDIES'),
  checkpoint: sign('#2a6fe0', '#ffffff', 'BLUE', 'GOAL'),
  sel: sign('#8a4fc0', '#ffffff', 'BE KIND', 'SEL'),
  studyHall: sign('#b8322a', '#ffffff', 'FOCUS', 'STUDY HALL'),
  homeroom: sign('#5a4f80', '#ffffff', 'QUIET', 'HOMEROOM'),
  reading: sign('#b8322a', '#ffffff', 'READ', 'READING'),
  ixlMath: sign('#1a6b3a', '#ffffff', 'IXL', 'SKILLS'),
  ixlEla: sign('#6b2d5c', '#ffffff', 'READ', 'IXL'),
};

/**
 * A classroom (`kind` its board and poster, or `board` lines of your own: `[text, x, y, color, size]`, shares of the
 * board) at `at`. Its cues: `night` (dark windows, a desk lamp), `dim` (the room's
 * lights down, quick: a flicker or a glare) and `mog` (a red light from below in front of the middle front desk, where
 * a teacher stands over the student in it).
 */

export function classroomSet(quality: 'low' | 'high', cues: Record<string, Key<number>[]>, kind: ClassKind = 'algebra', at: { x: number; z: number } = CLASS, board?: BoardLine[]): CutSet {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  const b = new Boxes();
  room(b, '#f3ead8', '#5b7fb8', '#e6e9ee', '#d8dde4');
  // the teacher's desk at the front (not in study hall: the room's front is open)
  if (kind !== 'studyHall') {
    b.add(0, 0.4, -3.7, 1.8, 0.8, 0.8, new THREE.Color('#8a5a32'));
    b.add(0, 0.82, -3.7, 1.9, 0.05, 0.9, new THREE.Color('#6b4426'));
  }
  // the whiteboard's frame and tray
  b.add(0, 1.75, -ROOM.d + 0.12, 5.3, 1.75, 0.05, new THREE.Color('#9aa3ad'));
  b.add(0, 0.86, -ROOM.d + 0.2, 5.0, 0.05, 0.12, new THREE.Color('#9aa3ad'));
  // window frames on the left wall
  for (const z of [-2.8, 0, 2.8]) b.add(-ROOM.w + 0.12, 1.9, z, 0.06, 1.5, 1.9, new THREE.Color('#ffffff'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const glass = windowRow(group, -ROOM.w + 0.16, 1.9, PANES);
  const boardMesh = canvasPlane(5.1, 1.6, board ? (g, w, h) => writing(g, w, h, board) : BOARDS[kind]);
  boardMesh.position.set(0, 1.75, -ROOM.d + 0.15);
  group.add(boardMesh);
  // a clock and a poster on the right wall
  const clock = canvasPlane(0.6, 0.6, (g, w) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(w / 2, w / 2, w * 0.46, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#222';
    g.lineWidth = w * 0.05;
    g.stroke();
    g.beginPath();
    g.moveTo(w / 2, w / 2);
    g.lineTo(w / 2, w * 0.18);
    g.moveTo(w / 2, w / 2);
    g.lineTo(w * 0.72, w * 0.58);
    g.stroke();
  });
  clock.position.set(ROOM.w - 0.12, 2.6, -1.5);
  clock.rotation.y = -Math.PI / 2;
  group.add(clock);
  const poster = canvasPlane(1.3, 1.6, POSTERS[kind]);
  poster.position.set(ROOM.w - 0.12, 1.7, 1.5);
  poster.rotation.y = -Math.PI / 2;
  group.add(poster);
  ceilingPanels(group);
  const { hemi, sun } = lightsOf(group, { sky: '#ffffff', ground: '#9aa6b4', fill: 1.15, sun: '#fff4e0', sunI: 1.2, from: [-9, 7, 2], shadows: quality === 'high' });
  // the night: dark windows, the room dim, a lamp at the desk (the plan puts someone there)
  const lamp = new THREE.PointLight('#ffd9a0', 0, 5, 1.5);
  lamp.position.set(0.4, 1.6, -0.2);
  group.add(lamp);
  const glare = new THREE.PointLight('#ff4a3a', 0, 4.5, 1.2);
  glare.position.set(0.15, 0.55, -1.25);
  group.add(glare);
  // the light from the sky (cue `holy`): a gold beam through a glowing hole in the ceiling, and the room warmed
  const holyMat = new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, ROOM.h, 24, 1, true), holyMat);
  beam.position.set(BEAM.x, ROOM.h / 2, BEAM.z);
  const holeMat = new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0 });
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), holeMat);
  hole.rotation.x = Math.PI / 2;
  hole.position.set(BEAM.x, ROOM.h - 0.03, BEAM.z);
  const holy = new THREE.PointLight('#ffd98a', 0, 8, 1.2);
  holy.position.set(BEAM.x, 2.4, BEAM.z + 0.4);
  group.add(beam, hole, holy);
  const day = new THREE.Color('#ffffff');
  const night = new THREE.Color('#1b2450');
  return {
    group,
    fog: null,
    background: '#eef1f5',
    heightAt: () => 0,
    update(_dt, t) {
      const n = levelAt(cues.night, t, 0.5);
      const dim = levelAt(cues.dim, t, 0.06);
      glass.color.copy(day).lerp(night, Math.max(n, dim * 0.8));
      hemi.intensity = 1.15 * (1 - 0.7 * n) * (1 - 0.8 * dim);
      sun.intensity = 1.2 * (1 - 0.95 * n) * (1 - 0.9 * dim);
      lamp.intensity = 7 * n;
      glare.intensity = 8 * levelAt(cues.mog, t, 0.3);
      const hl = levelAt(cues.holy, t, 0.8);
      holyMat.opacity = 0.22 * hl * (0.9 + 0.1 * Math.sin(t * 3));
      holeMat.opacity = hl;
      holy.intensity = 7 * hl;
    },
    dispose: () => disposeSet(group),
  };
}

export function clubroomSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(CLUB.x, 0, CLUB.z);
  const b = new Boxes();
  room(b, '#e9eef8', '#1b3a8a', '#d9c6a5', '#cdb895');
  for (const z of [-2.8, 0, 2.8]) b.add(-ROOM.w + 0.12, 1.9, z, 0.06, 1.5, 1.9, new THREE.Color('#ffffff'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  windowRow(group, -ROOM.w + 0.16, 1.9, PANES);
  const banner = canvasPlane(5.2, 1.0, (g, w, h) => {
    g.fillStyle = '#ff6c0e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff';
    g.lineWidth = h * 0.06;
    g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${h * 0.46}px ${FONT}`;
    g.fillText(SCHOOL.club, w / 2, h * 0.54);
  });
  banner.position.set(0, 2.35, -ROOM.d + 0.13);
  group.add(banner);
  const wallBoard = canvasPlane(1.8, 1.8, (g, w) => {
    const s = w / 8;
    for (let f = 0; f < 8; f++)
      for (let r = 0; r < 8; r++) {
        g.fillStyle = (f + r) % 2 ? '#8399d2' : '#dce4f6';
        g.fillRect(f * s, r * s, s, s);
      }
  });
  wallBoard.position.set(ROOM.w - 0.12, 1.7, -1.0);
  wallBoard.rotation.y = -Math.PI / 2;
  group.add(wallBoard);
  ceilingPanels(group);
  lightsOf(group, { sky: '#fff6ea', ground: '#a08a6a', fill: 1.1, sun: '#ffe9c8', sunI: 1.1, from: [-9, 7, 3], shadows: quality === 'high' });
  return { group, fog: null, background: '#eef1f5', heightAt: () => 0, update() {}, dispose: () => disposeSet(group) };
}

export function arenaSet(quality: 'low' | 'high', cues: Record<string, Key<number>[]>): CutSet {
  const group = new THREE.Group();
  group.position.set(ARENA.x, 0, ARENA.z);
  const b = new Boxes();
  for (let x = -12; x < 12; x += 1.5) b.add(x + 0.75, -0.05, 0, 1.5, 0.1, 30, new THREE.Color(Math.round(x / 1.5) % 2 ? '#3a2a1c' : '#33251a'));
  // bleachers in the dark behind, and a banner
  for (let i = 0; i < 6; i++) b.add(0, 0.4 + i * 0.5, -9 - i * 0.7, 22, 0.5, 0.7, new THREE.Color('#1c2030'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const banner = canvasPlane(7, 1.4, (g, w, h) => {
    g.fillStyle = '#0b1430';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff6c0e';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${h * 0.55}px ${FONT}`;
    g.fillText(SCHOOL.team, w / 2, h * 0.54);
  });
  banner.position.set(0, 5.4, -12.5);
  group.add(banner);
  const hemi = new THREE.HemisphereLight('#8a96c0', '#20160e', 0.3);
  group.add(hemi);
  // a soft fill from the front, so faces under the spotlight read
  const fill = new THREE.PointLight('#ffd9b0', 0, 12, 1.2);
  fill.position.set(0, 2.2, 3.6);
  group.add(fill);
  const spot = new THREE.SpotLight('#fff2d6', 0, 18, 0.42, 0.45, 1.2);
  spot.position.set(0, 9, 0.5);
  spot.target.position.set(0, 0.8, 0);
  if (quality === 'high') {
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
  }
  group.add(spot, spot.target);
  const coneMat = new THREE.MeshBasicMaterial({ color: '#fff2d6', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 3.2, 9, 24, 1, true), coneMat);
  cone.position.set(0, 4.5, 0.25);
  group.add(cone);
  const orange = new THREE.PointLight('#ff6c0e', 0, 14, 1.6);
  orange.position.set(-5, 3, -2);
  const purple = new THREE.PointLight('#8a4fff', 0, 14, 1.6);
  purple.position.set(5, 3, -2);
  group.add(orange, purple);
  return {
    group,
    fog: { color: '#05060c', density: 0.05 },
    background: '#05060c',
    heightAt: () => 0,
    update(_dt, t) {
      const k = levelAt(cues.spot, t, 0.15);
      spot.intensity = 90 * k;
      // the house lights, up for the reveal
      const house = levelAt(cues.house, t, 0.8);
      hemi.intensity = 0.3 + 1.1 * house;
      fill.intensity = 9 * k + 8 * house;
      coneMat.opacity = 0.07 * k;
      const bo = levelAt(cues.boss, t, 0.4);
      orange.intensity = bo * (14 + 6 * Math.sin(t * 5));
      purple.intensity = bo * (14 + 6 * Math.sin(t * 5 + 2));
    },
    dispose: () => disposeSet(group),
  };
}

/**
 * Recess: a playground in the sun behind the school: blacktop with a four-square court and hopscotch, a climbing
 * frame with a slide, swings, the school's brick wall with its sign and door, a fence, trees.
 */
export function playgroundSet(quality: 'low' | 'high'): CutSet {
  const group = new THREE.Group();
  group.position.set(PLAY.x, 0, PLAY.z);
  const b = new Boxes();
  const c = (x: string) => new THREE.Color(x);
  b.add(0, 0.02, 0, 18, 0.04, 13, c('#50555f'));
  // the four-square court and the hopscotch, painted
  const line = (x: number, z: number, w: number, d: number) => b.add(x, 0.045, z, w, 0.01, d, c('#f4f4f0'));
  line(-4, 2, 4, 0.08);
  line(-4, 0, 4, 0.08);
  line(-4, 4, 4, 0.08);
  line(-6, 2, 0.08, 4);
  line(-4, 2, 0.08, 4);
  line(-2, 2, 0.08, 4);
  for (let i = 0; i < 5; i++) {
    line(4.5, 1 + i * 0.8, 0.8, 0.06);
    line(4.1, 1.4 + i * 0.8, 0.06, 0.8);
    line(4.9, 1.4 + i * 0.8, 0.06, 0.8);
  }
  // the climbing frame and its slide
  for (const [x, z] of [
    [-6.6, -5.2],
    [-4.4, -5.2],
    [-6.6, -3.0],
    [-4.4, -3.0],
  ])
    b.add(x, 1.3, z, 0.18, 2.6, 0.18, c('#d8342a'));
  b.add(-5.5, 1.4, -4.1, 2.4, 0.15, 2.4, c('#ffcc33'));
  b.add(-5.5, 2.75, -4.1, 2.6, 0.12, 2.6, c('#2a4fb8'));
  b.add(-5.5, 3.0, -4.1, 1.8, 0.4, 1.8, c('#2a4fb8'));
  b.add(-3.3, 0.75, -4.1, 0.9, 0.08, 2.8, c('#ffcc33'), 0, 0.53);
  for (let i = 0; i < 5; i++) b.add(-7.0, 0.25 + i * 0.28, -4.1, 0.1, 0.06, 0.8, c('#3a9d4a'));
  // swings
  for (const x of [4.0, 7.0]) {
    b.add(x, 1.25, -4.6, 0.14, 2.6, 0.14, c('#ff6c0e'), 0, 0, 0.25);
    b.add(x, 1.25, -3.4, 0.14, 2.6, 0.14, c('#ff6c0e'), 0, 0, -0.25);
  }
  b.add(5.5, 2.5, -4.0, 3.4, 0.14, 0.14, c('#ff6c0e'));
  for (const x of [4.8, 6.2]) {
    b.add(x - 0.18, 1.6, -4.0, 0.03, 1.8, 0.03, c('#9aa3ad'));
    b.add(x + 0.18, 1.6, -4.0, 0.03, 1.8, 0.03, c('#9aa3ad'));
    b.add(x, 0.7, -4.0, 0.5, 0.06, 0.22, c('#2c3040'));
  }
  // the school: a brick wall with windows and a door
  b.add(0, 3.5, -13, 40, 7, 4, c('#b5543c'));
  for (let x = -18; x <= 18; x += 3)
    for (const y of [2.2, 5.0])
      if (!(Math.abs(x - 3) < 1.5 && y < 3)) {
        // the glass with the sky in its top half, a white cross of bars, a sill
        b.add(x, y, -10.98, 1.6, 1.4, 0.06, c('#7fa6c4'));
        b.add(x, y + 0.35, -10.96, 1.6, 0.7, 0.06, c('#cfeefc'));
        b.add(x, y, -10.93, 0.08, 1.4, 0.06, c('#f4f4f0'));
        b.add(x, y + 0.05, -10.93, 1.6, 0.08, 0.06, c('#f4f4f0'));
        b.add(x, y - 0.76, -10.9, 1.8, 0.1, 0.2, c('#e6e2da'));
      }
  b.add(3, 1.25, -10.97, 1.6, 2.5, 0.08, c('#3a2a20'));
  b.add(0, 7.1, -13, 40.4, 0.3, 4.4, c('#8f3f2c'));
  // the fence and trees round the edge
  for (let z = -10; z <= 9; z += 1.5) for (const x of [-11, 11]) b.add(x, 0.75, z, 0.08, 1.5, 0.08, c('#8c939c'));
  for (const x of [-11, 11]) b.add(x, 1.45, -0.5, 0.06, 0.06, 19, c('#8c939c'));
  for (const [x, z] of [
    [-14, -6],
    [-15, 2],
    [14, -5],
    [15, 3],
    [-13, 8],
    [13, 9],
  ]) {
    b.add(x, 1.2, z, 0.5, 2.4, 0.5, c('#7a5232'));
    b.add(x, 3.0, z, 2.6, 1.8, 2.6, c('#3f9a3a'));
  }
  // the neighborhood past the fences, so a shot looking away from the school still has a place in it; the gap lets a
  // car drive in from the side street (the films bring one in at x 1 to 4)
  surroundings(b, { front: 8, gap: [0, 4.6], side: 11, sideZ: [4, -6] });
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: '#78c25a' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.005;
  grass.receiveShadow = true;
  group.add(grass);
  const sign = canvasPlane(4.6, 1.0, (g, w, h) => {
    g.fillStyle = '#1b3a8a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff6c0e';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${h * 0.58}px ${FONT}`;
    g.fillText(SCHOOL.name, w / 2, h * 0.54);
  });
  sign.position.set(3, 3.5, -10.95);
  group.add(sign);
  group.add(gradientSky('#2f86e6', '#8fd2ff', '#e8f7ff', 200));
  const sky = skyLife(group);
  setLights(group, { sky: '#eef8ff', ground: '#6f9a58', fill: 1.2, sun: '#fff1d6', sunI: 1.5, sunAt: [10, 20, 14], shadows: quality === 'high', shadowBox: 16 });
  return { group, fog: { color: '#d6eeff', near: 50, far: 200 }, background: '#9fd6ff', heightAt: () => 0, update: (_dt, t) => sky(t), dispose: () => disposeSet(group) };
}
