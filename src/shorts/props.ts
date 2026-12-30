import * as THREE from 'three';
import { ballTexture, tigerHead } from './rig';
import { CHAIR, TRAMP_TOP, ZIP } from './sets/schoolPlaces';

/**
 * The Shorts' props, placed and moved like the people (`Director.actor` with a look `prop:<name>`): a basketball
 * hoop (its rim at 3.05 m, facing +z), a chess table with two stools (the seats at ±`SEAT` along x, its board in the
 * school's colors, a game in progress on it), and a loose basketball.
 */

/** A seat's distance from a table's middle, m, and the table top's height. */
export const SEAT = 0.85;
export const TABLE_TOP = 0.8;

const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
function block(w: number, h: number, d: number, color: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function hoop(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(0.22, 3.6, 0.22, '#2c3040', 0, 1.8, -0.9));
  g.add(block(0.14, 0.14, 0.9, '#2c3040', 0, 3.5, -0.45));
  const board = block(1.8, 1.05, 0.06, '#ffffff', 0, 3.45, 0);
  g.add(board);
  g.add(block(0.62, 0.46, 0.065, '#ff6c0e', 0, 3.3, 0.002));
  g.add(block(0.5, 0.34, 0.07, '#ffffff', 0, 3.3, 0.003));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 8, 24), lambert('#ff5a1f'));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 3.05, 0.3);
  rim.castShadow = true;
  g.add(rim);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.42, 12, 3, true), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.85 }));
  net.position.set(0, 2.83, 0.3);
  g.add(net);
  return g;
}

let boardTex: THREE.Texture | null = null;
/** A small board in the site's School colors, with a game in progress drawn on it. */
function boardTexture(): THREE.Texture {
  if (boardTex) return boardTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  for (let f = 0; f < 8; f++)
    for (let r = 0; r < 8; r++) {
      g.fillStyle = (f + r) % 2 ? '#8399d2' : '#dce4f6';
      g.fillRect(f * 32, r * 32, 32, 32);
    }
  boardTex = new THREE.CanvasTexture(c);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  return boardTex;
}

function table(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(1.15, 0.07, 1.15, '#8a5a32', 0, TABLE_TOP - 0.035, 0));
  g.add(block(0.14, TABLE_TOP - 0.07, 0.14, '#5c3a20', 0, (TABLE_TOP - 0.07) / 2, 0));
  g.add(block(0.62, 0.05, 0.62, '#5c3a20', 0, 0.025, 0));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), new THREE.MeshLambertMaterial({ map: boardTexture() }));
  board.rotation.x = -Math.PI / 2;
  board.position.y = TABLE_TOP + 0.002;
  board.receiveShadow = true;
  g.add(board);
  // a game in progress: a few pieces of each side
  const sq = 0.105;
  const piece = (file: number, rank: number, white: boolean, tall: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, tall, 8), lambert(white ? '#fbf8ef' : '#23262f'));
    m.position.set((file - 3.5) * sq, TABLE_TOP + tall / 2, (3.5 - rank) * sq);
    m.castShadow = true;
    g.add(m);
  };
  for (const [f, r, w, h] of [
    [0, 0, 1, 0.09], [4, 0, 1, 0.12], [3, 1, 1, 0.07], [5, 1, 1, 0.07], [2, 2, 1, 0.1], [4, 3, 1, 0.07], [6, 0, 1, 0.09],
    [0, 7, 0, 0.09], [4, 7, 0, 0.12], [3, 6, 0, 0.07], [6, 6, 0, 0.07], [5, 5, 0, 0.1], [4, 4, 0, 0.07], [7, 7, 0, 0.09],
  ] as const)
    piece(f, r, !!w, h);
  for (const x of [-SEAT, SEAT]) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.48, 12), lambert('#3d5a80'));
    stool.position.set(x, 0.24, 0);
    stool.castShadow = true;
    g.add(stool);
  }
  return g;
}

function ball(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), new THREE.MeshPhongMaterial({ map: ballTexture(), shininess: 20, specular: '#222222' }));
  m.position.y = 0.13;
  m.castShadow = true;
  g.add(m);
  g.userData.spin = (t: number) => m.rotation.set(t * 11, t * 5, 0);
  return g;
}

/** A school desk, its chair `CHAIR` behind it (−z): a student sits there facing +z, a worksheet and pencil on top. */
function desk(): THREE.Group {
  return deskWith('sheet');
}

let laptopTex: THREE.Texture | null = null;
/** A laptop's screen: block code in bright colors. */
function laptopScreen(): THREE.Texture {
  if (laptopTex) return laptopTex;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 100;
  const g = c.getContext('2d')!;
  g.fillStyle = '#eef3ff';
  g.fillRect(0, 0, 160, 100);
  for (const [x, y, w, col] of [
    [10, 10, 70, '#ffb547'],
    [20, 30, 90, '#4a8cff'],
    [20, 48, 70, '#4a8cff'],
    [20, 66, 80, '#ff8a3c'],
  ] as const) {
    g.fillStyle = col;
    g.fillRect(x, y, w, 14);
  }
  laptopTex = new THREE.CanvasTexture(c);
  laptopTex.colorSpace = THREE.SRGBColorSpace;
  return laptopTex;
}

let ixlTex: THREE.Texture | null = null;
/** A laptop's screen on IXL: its name, a SmartScore of 100, a green check. */
function ixlScreen(): THREE.Texture {
  if (ixlTex) return ixlTex;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 100;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4fbf2';
  g.fillRect(0, 0, 160, 100);
  g.fillStyle = '#3fa94a';
  g.font = '900 34px Inter, "DejaVu Sans", sans-serif';
  g.fillText('IXL', 10, 38);
  g.fillStyle = '#1b2a5e';
  g.font = '800 14px Inter, "DejaVu Sans", sans-serif';
  g.fillText('SmartScore', 10, 64);
  g.font = '900 24px Inter, "DejaVu Sans", sans-serif';
  g.fillText('100', 10, 90);
  g.strokeStyle = '#3fa94a';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(96, 56);
  g.lineTo(114, 76);
  g.lineTo(146, 30);
  g.stroke();
  ixlTex = new THREE.CanvasTexture(c);
  ixlTex.colorSpace = THREE.SRGBColorSpace;
  return ixlTex;
}

/** A desk with what lies on it: a worksheet and pencil, an open book, a laptop, or beakers and a flask (science). */
function deskWith(what: 'sheet' | 'book' | 'laptop' | 'lab' | 'ixl'): THREE.Group {
  const g = new THREE.Group();
  g.add(block(0.9, 0.05, 0.6, '#d8b98a', 0, 0.74, 0));
  for (const [x, z] of [
    [-0.4, -0.25],
    [0.4, -0.25],
    [-0.4, 0.25],
    [0.4, 0.25],
  ])
    g.add(block(0.04, 0.72, 0.04, '#3a3f4b', x, 0.36, z));
  // the seat where a seated student's thighs rest (the rig's sitting height), so no one sinks into it
  g.add(block(0.46, 0.04, 0.42, '#2a4fb8', 0, 0.345, -CHAIR));
  g.add(block(0.46, 0.42, 0.04, '#2a4fb8', 0, 0.58, -CHAIR - 0.21));
  for (const x of [-0.2, 0.2]) for (const z of [-CHAIR - 0.18, -CHAIR + 0.18]) g.add(block(0.03, 0.345, 0.03, '#3a3f4b', x, 0.1725, z));
  if (what === 'sheet') {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), lambert('#fbfbf6'));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set(0.05, 0.767, 0.02);
    g.add(sheet);
    const pencil = block(0.16, 0.014, 0.014, '#ffcc33', 0.24, 0.775, -0.05);
    pencil.rotation.y = 0.5;
    g.add(pencil);
  } else if (what === 'book') {
    g.add(block(0.5, 0.02, 0.34, '#d8342a', 0, 0.775, -0.02));
    for (const side of [-1, 1]) {
      const page = block(0.23, 0.02, 0.31, '#fdfdf8', side * 0.12, 0.79, -0.02);
      page.rotation.z = side * -0.12;
      g.add(page);
    }
  } else if (what === 'lab') {
    // two beakers of something bright and a flask; the worksheet beside them
    const glass = new THREE.MeshPhongMaterial({ color: '#dff4ff', transparent: true, opacity: 0.35, shininess: 90 });
    for (const [x, z, color, h] of [
      [-0.26, 0.08, '#5ad18a', 0.16],
      [-0.1, 0.14, '#b99cff', 0.12],
    ] as const) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 12, 1, true), glass);
      cup.position.set(x, 0.865, z);
      const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, h, 12), new THREE.MeshBasicMaterial({ color }));
      liquid.position.set(x, 0.765 + h / 2, z);
      g.add(cup, liquid);
    }
    const flask = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 12), new THREE.MeshBasicMaterial({ color: '#ff8a3c' }));
    flask.position.set(0.28, 0.845, 0.1);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8), glass);
    neck.position.set(0.28, 0.97, 0.1);
    g.add(flask, neck);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.32), lambert('#fbfbf6'));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set(0.06, 0.767, -0.1);
    g.add(sheet);
  } else {
    g.add(block(0.42, 0.02, 0.3, '#3a3f4b', 0, 0.775, -0.06));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshBasicMaterial({ map: what === 'ixl' ? ixlScreen() : laptopScreen() }));
    const lid = new THREE.Group();
    lid.add(block(0.42, 0.28, 0.02, '#3a3f4b', 0, 0.14, 0));
    screen.position.set(0, 0.14, -0.012);
    screen.rotation.y = Math.PI;
    lid.add(screen);
    lid.position.set(0, 0.785, 0.09);
    lid.rotation.x = 0.25;
    g.add(lid);
  }
  return g;
}

/** The test, handed back: a page with its big red A+ (upright, facing +z). */
export function paper(name = '______'): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 300;
  c.height = 400;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fdfdf8';
  x.fillRect(0, 0, 300, 400);
  x.strokeStyle = '#9ec3e6';
  x.lineWidth = 2;
  for (let y = 90; y < 390; y += 22) {
    x.beginPath();
    x.moveTo(16, y);
    x.lineTo(284, y);
    x.stroke();
  }
  x.fillStyle = '#1b2a5e';
  x.font = '900 28px Inter, "DejaVu Sans", sans-serif';
  x.fillText('MATH TEST', 18, 40);
  x.font = '700 20px Inter, "DejaVu Sans", sans-serif';
  x.fillText(`Name: ${name}`, 18, 70);
  x.fillStyle = '#d81e2a';
  x.strokeStyle = '#d81e2a';
  x.lineWidth = 8;
  x.beginPath();
  x.ellipse(170, 230, 105, 85, -0.1, 0, Math.PI * 2);
  x.stroke();
  x.font = '900 120px Inter, "DejaVu Sans", sans-serif';
  x.textAlign = 'center';
  x.fillText('A+', 170, 272);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.y = 0.28;
  g.add(m);
  return g;
}

/** The mascot's head, off and held. */
function tigerHeadProp(): THREE.Group {
  const g = new THREE.Group();
  const h = tigerHead();
  h.position.y = 0.3;
  g.add(h);
  return g;
}

/** A small plane, its nose to +z: a white body with a red stripe, red wings and tail, a propeller that spins. */
function plane(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(1.0, 1.0, 5.2, '#f3efe4', 0, 0, 0));
  g.add(block(1.02, 0.18, 5.22, '#d8342a', 0, -0.1, 0));
  g.add(block(0.8, 0.8, 0.5, '#d8342a', 0, 0, 2.75));
  g.add(block(8.2, 0.14, 1.4, '#d8342a', 0, 0.2, 0.5));
  g.add(block(0.14, 1.3, 1.0, '#d8342a', 0, 1.0, -2.2));
  g.add(block(2.8, 0.12, 0.8, '#d8342a', 0, 0.35, -2.25));
  for (const x of [-0.51, 0.51]) for (const z of [-0.6, 0.4, 1.4]) g.add(block(0.03, 0.32, 0.5, '#1b2a5e', x, 0.18, z));
  g.add(block(0.7, 0.4, 0.6, '#7fd0ff', 0, 0.55, 1.9));
  // the door open on its left side, where the jumpers go out
  g.add(block(0.04, 0.7, 0.6, '#1f222b', 0.51, 0.0, -0.9));
  const prop = new THREE.Group();
  prop.add(block(0.14, 2.2, 0.08, '#2c3040', 0, 0, 0));
  prop.position.set(0, 0, 3.05);
  g.add(prop);
  g.userData.spin = (t: number) => (prop.rotation.z = t * 38);
  return g;
}

/** A circus cannon on two wheels, its barrel up toward +z (`CANNON_MOUTH` is where it fires from). */
function cannon(): THREE.Group {
  const g = new THREE.Group();
  const barrel = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 2.2, 16), new THREE.MeshPhongMaterial({ color: '#2c3040', shininess: 60 }));
  tube.castShadow = true;
  barrel.add(tube);
  for (const y of [-0.7, 0.2, 0.95]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.39 - y * 0.03, 0.4 - y * 0.03, 0.12, 16), lambert('#f0c23c'));
    ring.position.y = y;
    barrel.add(ring);
  }
  barrel.position.set(0, 0.95, 0.2);
  // from up (+y) tipped over toward +z
  barrel.rotation.x = Math.PI / 2 - 0.62;
  g.add(barrel);
  for (const x of [-0.55, 0.55]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.14, 16), lambert('#d8342a'));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.6, 0);
    wheel.castShadow = true;
    const hub = block(0.18, 0.2, 0.2, '#f0c23c', x * 1.14, 0.6, 0);
    g.add(wheel, hub);
  }
  g.add(block(0.9, 0.2, 1.4, '#7a5232', 0, 0.35, -0.3));
  return g;
}

/** A model volcano on its board, for the teacher's desk (its foot on the desk's top, 0.845 m up). */
function volcano(): THREE.Group {
  const g = new THREE.Group();
  const top = 0.845;
  g.add(block(0.8, 0.04, 0.6, '#3a7d44', 0, top + 0.02, 0));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 10, 1, true), lambert('#7a5232'));
  cone.position.y = top + 0.25;
  cone.castShadow = true;
  const lava = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 10), new THREE.MeshBasicMaterial({ color: '#ff5a1f' }));
  lava.position.y = top + 0.41;
  g.add(cone, lava);
  return g;
}

/** A rod from a to b. */
function rodBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, color: string): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), lambert(color));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true;
  return m;
}

/** The zipline off the school's roof, in the playground's own space (placed at its middle), between `ZIP`'s ends. */
function zipline(): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Vector3(...ZIP.top);
  const foot = new THREE.Vector3(...ZIP.foot);
  g.add(rodBetween(top, foot, 0.025, '#2c3040'));
  g.add(rodBetween(new THREE.Vector3(foot.x - 0.15, 0, foot.z - 0.15), new THREE.Vector3(foot.x - 0.15, foot.y + 0.3, foot.z - 0.15), 0.08, '#d8342a'));
  g.add(block(0.5, 0.4, 0.5, '#d8342a', top.x, top.y - 0.2, top.z - 0.3));
  return g;
}

/** A round trampoline (its mat `TRAMP_TOP` up). */
function trampoline(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.04, 24), lambert('#1f222b'));
  mat.position.y = TRAMP_TOP - 0.02;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.09, 8, 28), lambert('#2a6fe0'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = TRAMP_TOP;
  g.add(mat, rim);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(block(0.07, TRAMP_TOP, 0.07, '#9aa3ad', Math.sin(a) * 1.15, TRAMP_TOP / 2, Math.cos(a) * 1.15));
  }
  return g;
}

/** Words painted on a canvas plane `w` × `h` m: each line [text, y share, size share of the height, color, weight]. */
function painted(w: number, h: number, bg: string, lines: [string, number, number, string][], basic = false): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 200);
  c.height = Math.round(h * 200);
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [text, y, size, color] of lines) {
    let px = c.height * size;
    g.font = `900 ${px}px Inter, "DejaVu Sans", sans-serif`;
    px *= Math.min(1, (c.width * 0.9) / g.measureText(text).width);
    g.font = `900 ${px}px Inter, "DejaVu Sans", sans-serif`;
    g.fillStyle = color;
    g.fillText(text, c.width / 2, c.height * y);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ map: tex }));
  return m;
}

/** A podium with a seal on its front (two lines) and a microphone, facing +z. */
export function podium(words: [string, string] = ['OUR', 'SCHOOL']): THREE.Group {
  const g = new THREE.Group();
  g.add(block(0.75, 1.1, 0.5, '#7a4e2a', 0, 0.55, 0));
  const top = block(0.85, 0.06, 0.6, '#5c3a20', 0, 1.14, -0.02);
  top.rotation.x = -0.18;
  g.add(top);
  const seal = painted(0.5, 0.5, '#1b3a8a', [
    [words[0], 0.42, 0.26, '#ff6c0e'],
    [words[1], 0.68, 0.2, '#ffffff'],
  ]);
  seal.position.set(0, 0.66, 0.252);
  g.add(seal);
  const stem = block(0.025, 0.36, 0.025, '#2c3040', 0.12, 1.3, 0.12);
  stem.rotation.x = 0.5;
  g.add(stem, block(0.07, 0.07, 0.1, '#1f222b', 0.12, 1.45, 0.22));
  return g;
}

/** The key to the school, gold, held across the chest (its middle 1.0 m up, 0.35 m in front of who holds it). */
function bigKey(): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshPhongMaterial({ color: '#f0c23c', shininess: 90, specular: '#fff2c0' });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 24), gold);
  ring.position.set(-0.62, 1.0, 0.35);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.09, 0.09), gold);
  shaft.position.set(0.0, 1.0, 0.35);
  g.add(ring, shaft);
  for (const [x, h] of [
    [0.36, 0.2],
    [0.46, 0.14],
  ]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.08), gold);
    t.position.set(x, 1.0 - h / 2, 0.35);
    g.add(t);
  }
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** A big check on an easel, facing +z: `amount` to `to`, signed by `from`, under a header. */
export function bigCheck(to = 'YOU', from = 'The Principal', amount = '1,000,000 COINS', header = 'OUR SCHOOL'): THREE.Group {
  const g = new THREE.Group();
  const face = painted(1.9, 0.9, '#e9f4ff', [
    [header, 0.14, 0.11, '#1b3a8a'],
    [`PAY TO: ${to}`, 0.36, 0.13, '#1b2a5e'],
    [amount, 0.62, 0.2, '#1a8a3a'],
    [from, 0.86, 0.11, '#5a3a22'],
  ]);
  face.position.set(0, 1.55, 0.06);
  g.add(face, block(1.96, 0.96, 0.04, '#3fa94a', 0, 1.55, 0.03));
  for (const x of [-0.7, 0.7]) {
    const leg = block(0.06, 1.6, 0.06, '#7a4e2a', x, 0.8, -0.1);
    leg.rotation.x = -0.08;
    g.add(leg);
  }
  return g;
}

/** The checkpoint's rainbow above blue, for the board (its middle 1.63 m up), glowing. */
function rainbowBar(): THREE.Group {
  const g = new THREE.Group();
  const colors = ['#e8302a', '#ff8a1c', '#ffd21c', '#3fc84a', '#2a8cff', '#5a3ad8', '#b04ae0'];
  colors.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.88 / colors.length), new THREE.MeshBasicMaterial({ color: c }));
    m.position.set(0, 1.63 + 0.44 - (i + 0.5) * (0.88 / colors.length), 0);
    g.add(m);
  });
  return g;
}

/** The custodian's closet's door: its hinge at the origin, the door along +x, facing +z (it opens toward +z). */
function closetDoor(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(1.08, 2.14, 0.06, '#8a5a32', 0.55, 1.07, 0));
  g.add(block(0.9, 0.9, 0.02, '#7a4e2a', 0.55, 1.5, 0.035));
  g.add(block(0.9, 0.7, 0.02, '#7a4e2a', 0.55, 0.55, 0.035));
  g.add(block(0.06, 0.06, 0.08, '#d8dde4', 0.95, 1.05, 0.06));
  return g;
}

/** A sports car (yellow, or `paint`), its nose to +z: low and wide, black glass, a wing at the back. */
function car(paint = '#ffcc00'): THREE.Group {
  const g = new THREE.Group();
  g.add(block(1.9, 0.42, 4.3, paint, 0, 0.42, 0));
  const nose = block(1.88, 0.2, 1.2, paint, 0, 0.6, 1.5);
  nose.rotation.x = 0.12;
  g.add(nose);
  const cabin = block(1.5, 0.4, 1.7, '#1f222b', 0, 0.82, -0.25);
  g.add(cabin);
  const screen = block(1.48, 0.05, 0.75, '#2c3040', 0, 0.85, 0.75);
  screen.rotation.x = 0.55;
  g.add(screen);
  g.add(block(1.9, 0.06, 0.4, '#1f222b', 0, 1.0, -2.05));
  for (const x of [-0.7, 0.7]) g.add(block(0.06, 0.3, 0.06, '#1f222b', x, 0.82, -2.05));
  for (const x of [-0.6, 0.6]) {
    g.add(block(0.35, 0.1, 0.04, '#fff6d0', x, 0.5, 2.16));
    g.add(block(0.35, 0.1, 0.04, '#e8302a', x, 0.5, -2.16));
  }
  for (const x of [-0.95, 0.95])
    for (const z of [-1.4, 1.35]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.28, 16), lambert('#111318'));
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.35, z);
      w.castShadow = true;
      g.add(w, block(0.3, 0.2, 0.2, '#c9cdd4', x * 1.05, 0.35, z));
    }
  return g;
}

/** A plain chair (its seat 0.38 m up, its back toward −z), facing +z. */
function chair(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(0.46, 0.06, 0.44, '#2a4fb8', 0, 0.35, 0), block(0.46, 0.44, 0.05, '#2a4fb8', 0, 0.6, -0.2));
  for (const x of [-0.19, 0.19]) for (const z of [-0.17, 0.17]) g.add(block(0.04, 0.32, 0.04, '#3a3f4b', x, 0.16, z));
  return g;
}

/** A roller coaster's car for one (its seat 0.38 m up), its front to +z. */
function coasterCar(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(0.8, 0.35, 1.0, '#ffd24a', 0, 0.2, 0), block(0.8, 0.5, 0.12, '#ff4a3a', 0, 0.5, -0.45), block(0.8, 0.3, 0.12, '#ff4a3a', 0, 0.45, 0.45));
  for (const x of [-0.42, 0.42]) g.add(block(0.06, 0.35, 0.9, '#ff4a3a', x, 0.45, 0));
  return g;
}

/** A big TV on a low stand, its screen (a game on it) to +z. */
function gameTv(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(1.6, 0.45, 0.5, '#5c3a20', 0, 0.225, 0), block(1.9, 1.1, 0.1, '#1f222b', 0, 1.05, 0));
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 180;
  const x = c.getContext('2d')!;
  const sky = x.createLinearGradient(0, 0, 0, 180);
  sky.addColorStop(0, '#3fa7ff');
  sky.addColorStop(1, '#bfe6ff');
  x.fillStyle = sky;
  x.fillRect(0, 0, 320, 180);
  x.fillStyle = '#3fa94a';
  x.fillRect(0, 130, 320, 50);
  for (const [bx, by, col] of [
    [40, 100, '#ff4a3a'],
    [150, 80, '#ffd24a'],
    [240, 110, '#7a5232'],
  ] as const) {
    x.fillStyle = col;
    x.fillRect(bx, by, 30, 30);
  }
  x.fillStyle = '#ffffff';
  x.font = '900 20px Inter, "DejaVu Sans", sans-serif';
  x.fillText('LEVEL 56', 10, 24);
  x.fillText('★ 9999', 220, 24);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.98), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(0, 1.05, 0.056);
  g.add(screen);
  return g;
}

/** A small table with a bowl of salad, an apple and water, facing +z. */
function saladTable(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(1.0, 0.05, 0.7, '#8a5a32', 0, 0.74, 0));
  for (const x of [-0.42, 0.42]) for (const z of [-0.28, 0.28]) g.add(block(0.05, 0.72, 0.05, '#5c3a20', x, 0.36, z));
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.12, 14), lambert('#f3efe4'));
  bowl.position.set(-0.1, 0.83, 0);
  g.add(bowl);
  for (const [x, z, col] of [
    [-0.15, -0.05, '#3fa94a'],
    [-0.05, 0.05, '#5ad18a'],
    [-0.12, 0.06, '#d8342a'],
    [-0.02, -0.06, '#3fa94a'],
  ] as const)
    g.add(block(0.09, 0.06, 0.09, col, x, 0.9, z));
  const apple = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), lambert('#d8342a'));
  apple.position.set(0.25, 0.83, 0.1);
  g.add(apple, block(0.07, 0.24, 0.07, '#bfe6ff', 0.3, 0.89, -0.12));
  return g;
}

/** A scoreboard on a stand, facing +z: two rows (a name and a score each), glowing. */
export function scoreboard(home = 'HOME   3', away = 'AWAY   0'): THREE.Group {
  const g = new THREE.Group();
  const face = painted(2.4, 1.2, '#111318', [
    [home, 0.33, 0.24, '#ffd24a'],
    [away, 0.7, 0.2, '#ff4a3a'],
  ], true);
  face.position.set(0, 2.6, 0.07);
  g.add(face, block(2.5, 1.3, 0.1, '#2c3040', 0, 2.6, 0), block(0.12, 2.0, 0.12, '#2c3040', 0, 1.0, -0.05));
  return g;
}

/**
 * A sign on an easel (its board 1.4 m up, 1.3 × 0.9 m), facing +z: its lines painted, each `[text, y, size, color]`
 * with `y` and `size` as shares of the board's height (centered across it). `sign` in a short's own props.
 */
export function easel(bg: string, lines: [string, number, number, string][]): THREE.Group {
  const g = new THREE.Group();
  const face = painted(1.3, 0.9, bg, lines);
  face.position.set(0, 1.4, 0.04);
  g.add(face, block(1.36, 0.96, 0.05, '#5c3a20', 0, 1.4, 0.0));
  for (const x of [-0.5, 0.5]) {
    const leg = block(0.06, 1.5, 0.06, '#7a4e2a', x, 0.75, -0.12);
    leg.rotation.x = -0.1;
    g.add(leg);
  }
  return g;
}

/** A street's trash bin: a wide gray drum, a lid tipped off to one side (someone is stuck in it, legs first out). */
function trashCan(): THREE.Group {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.46, 0.95, 18, 1, true), new THREE.MeshLambertMaterial({ color: '#7d8691', side: THREE.DoubleSide }));
  drum.position.y = 0.475;
  drum.castShadow = true;
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.5, 18), lambert('#1f222b'));
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = 0.6;
  for (const y of [0.2, 0.75]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 4, 18), lambert('#5c646e'));
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    g.add(band);
  }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 18), lambert('#6b737d'));
  lid.position.set(0.75, 0.05, 0.25);
  lid.rotation.set(0.15, 0, 0.1);
  g.add(drum, inside, lid);
  return g;
}

/** A blue mailbox on legs, facing +z: a rounded top, a slot; `eyes` shows two eyes looking out of the slot. */
function mailbox(eyes = false): THREE.Group {
  const g = new THREE.Group();
  g.add(block(0.62, 0.8, 0.55, '#1f4fb8', 0, 0.75, 0));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.62, 16, 1, false, 0, Math.PI), lambert('#1f4fb8'));
  top.rotation.z = Math.PI / 2;
  top.rotation.y = Math.PI / 2;
  top.position.y = 1.15;
  top.castShadow = true;
  g.add(top);
  for (const x of [-0.25, 0.25]) for (const z of [-0.2, 0.2]) g.add(block(0.06, 0.36, 0.06, '#1b2a5e', x, 0.18, z));
  g.add(block(0.4, 0.08, 0.02, '#0e1430', 0, 1.02, 0.28));
  g.add(block(0.5, 0.3, 0.02, '#f6f6f6', 0, 0.6, 0.28));
  g.add(block(0.4, 0.05, 0.022, '#d8342a', 0, 0.66, 0.29), block(0.4, 0.05, 0.022, '#1f4fb8', 0, 0.55, 0.29));
  if (eyes)
    for (const x of [-0.08, 0.08]) {
      const e = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      e.position.set(x, 1.02, 0.292);
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), new THREE.MeshBasicMaterial({ color: '#111318' }));
      p.position.set(x + 0.008, 1.02, 0.294);
      g.add(e, p);
    }
  return g;
}

/**
 * A lava tsunami, its front at the origin facing +z and 24 m wide (x): a wall of lava with a curling crest and bright
 * foam, and behind it (−z) a sea of lava 120 m long that covers what the wave has passed. It glows (unlit colors and an
 * orange light on the town).
 */
function lava(): THREE.Group {
  const g = new THREE.Group();
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color });
  const part = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow(color));
    m.position.set(x, y, z);
    m.rotation.x = rx;
    g.add(m);
  };
  const W = 24;
  part(W, 3.2, 6, '#c8300e', 0, 1.6, -3);
  part(W, 2.0, 3.4, '#ff4a1a', 0, 4.0, -2.2);
  part(W, 1.1, 2.2, '#ff8a1a', 0, 5.4, -1.0, -0.35);
  part(W, 0.7, 1.4, '#ffb830', 0, 6.0, 0.2, -0.7);
  part(W, 0.45, 0.8, '#ffe066', 0, 6.05, 0.9, -1.1);
  // lumps along the face and the crest so it is not one flat wall
  for (let x = -W / 2 + 1; x < W / 2; x += 2.3) {
    part(1.4, 1.2, 0.8, '#ff6a1a', x, 2.0 + (Math.abs(Math.sin(x * 1.7)) * 1.4), 0.2);
    part(1.0, 0.6, 0.8, '#ffd24a', x + 0.8, 6.25 + Math.sin(x) * 0.25, 0.5);
  }
  // the sea behind, with brighter patches
  part(W + 8, 0.3, 120, '#c8300e', 0, 0.15, -64);
  for (let z = -8; z > -120; z -= 6) for (let x = -10; x <= 10; x += 7) part(2.4, 0.05, 1.6, z % 12 ? '#ff8a1a' : '#ffb830', x + ((z * 3) % 5), 0.32, z);
  const light = new THREE.PointLight('#ff6a1a', 60, 40, 1.2);
  light.position.set(0, 5, 3);
  g.add(light);
  return g;
}

/** A giant hamster sitting up, facing +z, about 3.4 m tall: its front paws held out at `HAMSTER_PAWS` to carry someone. */
function hamster(): THREE.Group {
  const g = new THREE.Group();
  const fur = '#d9954a';
  const belly = '#f6ead8';
  g.add(block(2.2, 2.0, 1.8, fur, 0, 1.0, 0), block(1.5, 1.6, 0.1, belly, 0, 1.0, 0.92));
  g.add(block(1.8, 1.4, 1.5, fur, 0, 2.6, 0.1), block(1.2, 0.6, 0.1, belly, 0, 2.3, 0.86));
  // cheeks, ears, eyes (a shine in each), a pink nose, whiskers
  for (const x of [-0.75, 0.75]) {
    g.add(block(0.5, 0.5, 0.5, '#e8a860', x, 2.35, 0.65));
    g.add(block(0.45, 0.45, 0.15, fur, x * 0.85, 3.45, 0.1), block(0.3, 0.3, 0.05, '#f2a6b4', x * 0.85, 3.45, 0.2));
    g.add(block(0.28, 0.32, 0.05, '#111318', x * 0.48, 2.85, 0.86), block(0.09, 0.09, 0.02, '#ffffff', x * 0.48 - 0.06, 2.93, 0.89));
    for (const dy of [-0.06, 0.08]) g.add(block(0.6, 0.025, 0.025, '#3a2a1e', x * 1.25, 2.45 + dy, 0.8));
  }
  g.add(block(0.22, 0.16, 0.1, '#f28aa0', 0, 2.55, 0.9));
  // front paws held out, feet, a stub of a tail
  for (const x of [-0.45, 0.45]) {
    g.add(block(0.35, 0.3, 0.9, fur, x, 1.85, 1.2), block(0.3, 0.2, 0.25, '#f2a6b4', x, 1.82, 1.7));
    g.add(block(0.5, 0.25, 0.7, '#f2a6b4', x * 1.6, 0.12, 0.8));
  }
  g.add(block(0.3, 0.3, 0.3, fur, 0, 0.4, -0.95));
  // a light on its front, so it shows in the dark it comes in
  const glow = new THREE.PointLight('#ffe0b0', 18, 9, 1.4);
  glow.position.set(0, 2.6, 3.0);
  g.add(glow);
  return g;
}

/** A beam of light from above (someone taken away): two glowing see-through columns and a light. */
function beam(): THREE.Group {
  const g = new THREE.Group();
  const col = (r: number, color: string, opacity: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 12, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    m.position.y = 6;
    return m;
  };
  g.add(col(0.75, '#fff6d0', 0.35), col(0.4, '#ffffff', 0.5));
  const glow = new THREE.PointLight('#fff1c0', 25, 6, 1.4);
  glow.position.set(0, 2.2, 0);
  g.add(glow);
  return g;
}

/** The party's snack table, facing +z: a cake (candles lit), a tub of ice cream, two pizzas. */
function snackTable(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(2.2, 0.08, 0.9, '#f6f6f6', 0, 0.76, 0));
  for (const x of [-1.0, 1.0]) for (const z of [-0.38, 0.38]) g.add(block(0.06, 0.74, 0.06, '#9aa3ad', x, 0.37, z));
  // the cake: three layers, frosting, candles
  g.add(block(0.62, 0.16, 0.62, '#7a4a2a', -0.5, 0.88, 0), block(0.5, 0.14, 0.5, '#ff9ac8', -0.5, 1.03, 0), block(0.38, 0.12, 0.38, '#f6f6f6', -0.5, 1.16, 0));
  for (const dx of [-0.1, 0, 0.1]) {
    g.add(block(0.03, 0.12, 0.03, '#7fd0ff', -0.5 + dx, 1.28, 0));
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.035), new THREE.MeshBasicMaterial({ color: '#ffd24a' }));
    f.position.set(-0.5 + dx, 1.36, 0);
    g.add(f);
  }
  g.add(block(0.28, 0.2, 0.28, '#f3efe4', 0.1, 0.9, 0.15), block(0.24, 0.06, 0.24, '#ffe0f0', 0.1, 1.02, 0.15));
  // pizzas: crust, cheese, pepperoni
  for (const [x, z] of [
    [0.7, -0.15],
    [0.75, 0.25],
  ] as const) {
    const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16), lambert('#d8a050'));
    crust.position.set(x, 0.815, z);
    const cheese = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 16), lambert('#ffd24a'));
    cheese.position.set(x, 0.835, z);
    g.add(crust, cheese);
    for (const [px, pz] of [
      [0.08, 0.05],
      [-0.07, 0.08],
      [0.02, -0.1],
    ])
      g.add(block(0.06, 0.015, 0.06, '#c8301e', x + px, 0.85, z + pz));
  }
  return g;
}

/** Fire on a roof, 9 m along x: flames (glowing, unlit colors) and smoke rising above them. */
function roofFire(): THREE.Group {
  const g = new THREE.Group();
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color });
  for (let x = -4; x <= 4; x += 0.9) {
    const h = 0.9 + Math.abs(Math.sin(x * 2.3)) * 0.9;
    for (const [w, hh, y, col] of [
      [0.8, h, h / 2, '#ff4a1a'],
      [0.55, h * 0.7, h * 0.35 + 0.2, '#ff8a1a'],
      [0.3, h * 0.45, h * 0.25 + 0.35, '#ffd24a'],
    ] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), glow(col));
      m.position.set(x, y, 0);
      g.add(m);
    }
    const smoke = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 1.0), new THREE.MeshLambertMaterial({ color: '#5a5f6a', transparent: true, opacity: 0.7 }));
    smoke.position.set(x + 0.2, h + 1.0 + Math.abs(Math.sin(x * 1.3)) * 1.2, -0.3);
    g.add(smoke);
  }
  return g;
}

/**
 * A news screen (a smart board in front of a classroom's board, facing +z), glowing: a header in gold and its lines
 * under it, each `[text, y, size, color]` as on an easel.
 */
export function newsBoard(lines: [string, number, number, string][] = [['HEADLINE', 0.45, 0.19, '#ffffff']], header = 'BREAKING NEWS'): THREE.Group {
  const g = new THREE.Group();
  const face = painted(3.2, 1.6, '#0e1f4a', [[header, 0.14, 0.11, '#ffd24a'], ...lines], true);
  face.position.set(0, 1.75, 0.03);
  g.add(face, block(3.3, 1.7, 0.05, '#1f222b', 0, 1.75, 0));
  return g;
}

/** One picture of a `bigScreen`: its color, its lines (`[text, y, size, color]`), and anything drawn over them. */
export interface Page {
  bg: string;
  lines: [string, number, number, string][];
  draw?: (g: CanvasRenderingContext2D, w: number, h: number) => void;
  /** The light it throws on the street, if any. */
  glow?: string;
}

/** A lit screen 4 × 2.7 m, its middle at the origin, for the front of a building: `userData.show(n)` puts up its nth page. */
export function bigScreen(pages: Page[]): THREE.Group {
  const g = new THREE.Group();
  g.add(block(4.3, 3.0, 0.2, '#1b1f2b', 0, 0, -0.12));
  const faces = pages.map((p) => {
    const m = painted(4, 2.7, p.bg, p.lines, true);
    if (p.draw) {
      const c = ((m.material as THREE.MeshBasicMaterial).map as THREE.CanvasTexture).image as HTMLCanvasElement;
      p.draw(c.getContext('2d')!, c.width, c.height);
    }
    return m;
  });
  const light = new THREE.PointLight('#ffffff', 0, 16, 1.2);
  light.position.set(0, -0.6, 2.2);
  g.add(...faces, light);
  g.userData.show = (n: number) => {
    faces.forEach((f, i) => (f.visible = i === n));
    light.color.set(pages[n]?.glow ?? '#000000');
    light.intensity = pages[n]?.glow ? 11 : 0;
  };
  g.userData.show(0);
  return g;
}

/** A flying saucer, 8 m across: a silver disc, a glass dome, lights round the rim, a glow underneath. */
function saucer(): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 2.6, 0.9, 32), new THREE.MeshPhongMaterial({ color: '#c9cdd4', shininess: 60 }));
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.0, 0.5, 32), new THREE.MeshPhongMaterial({ color: '#9aa3ad', shininess: 40 }));
  rim.position.y = -0.65;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.7, shininess: 90 }));
  dome.position.y = 0.4;
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.05, 24), new THREE.MeshBasicMaterial({ color: '#fff6d0' }));
  glow.position.y = -0.92;
  g.add(disc, rim, dome, glow);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ff4af0', '#ffd24a', '#7fffd4', '#ff6c0e'][i % 4] }));
    l.position.set(Math.sin(a) * 3.8, -0.05, Math.cos(a) * 3.8);
    g.add(l);
  }
  return g;
}

/** A plate of fish (a blocky fish on a white plate), for a desk's top 0.65 m up. */
function fish(): THREE.Group {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.02, 16), lambert('#f6f6f6'));
  plate.position.y = 0.66;
  g.add(plate, block(0.24, 0.07, 0.1, '#8ab0c8', 0, 0.7, 0), block(0.08, 0.1, 0.02, '#8ab0c8', -0.15, 0.7, 0), block(0.02, 0.02, 0.105, '#111318', 0.08, 0.72, 0));
  return g;
}

/** The props a short names as `prop:<name>`. Props with words on them are makers (`easel`, `newsBoard`, …): a short builds its own in its `props`. */
const PROPS: Record<string, () => THREE.Group> = {
  hoop, table, ball, desk, deskBook: () => deskWith('book'), deskLaptop: () => deskWith('laptop'), deskLab: () => deskWith('lab'), deskIxl: () => deskWith('ixl'),
  plane, cannon, volcano, zipline, trampoline, podium: () => podium(), bigKey, bigCheck: () => bigCheck(), fish, trashCan, hamster, beam, snackTable, roofFire,
  newsBoard: () => newsBoard(), saucer, mailbox: () => mailbox(), mailboxEyes: () => mailbox(true), lava, carRed: () => car('#d8342a'), carBlue: () => car('#2a6fe0'),
  carGreen: () => car('#3a9d4a'), saladTable, scoreboard: () => scoreboard(), rainbowBar, closetDoor, car: () => car(), chair, coasterCar, gameTv, paper: () => paper(), tigerHead: tigerHeadProp,
};

/** Every prop name `makeProp` knows. */
export const PROP_NAMES: readonly string[] = Object.keys(PROPS);

export function makeProp(name: string): THREE.Group {
  const make = PROPS[name];
  if (!make) throw new Error(`shorts: no prop '${name}'`);
  return make();
}
