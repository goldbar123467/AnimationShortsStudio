import * as THREE from 'three';

/**
 * What a room's windows look out on, instead of flat blue glass: one wide picture of the outside (a sky with clouds,
 * the school's other wing or a street of houses, trees, a fence and grass) shared by a row of panes, each pane showing
 * its own stretch of it, so the windows read as one view of one place. The panes' material is returned: tint its
 * color toward a night blue to darken the view.
 */
export type ViewKind = 'school' | 'houses';

const hash = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Pixels to a meter of the view. */
const PX = 220;

function drawView(g: CanvasRenderingContext2D, w: number, h: number, kind: ViewKind): void {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.75);
  sky.addColorStop(0, '#4f9fe8');
  sky.addColorStop(1, '#cdeeff');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // clouds: flat-bottomed blocks, as in the outdoor sets
  for (let i = 0; i < Math.ceil(w / (h * 1.6)); i++) {
    const x = (i + 0.2 + hash(i, 1) * 0.6) * h * 1.6;
    const y = h * (0.1 + hash(i, 2) * 0.16);
    const s = h * (0.07 + hash(i, 3) * 0.05);
    g.fillStyle = '#ffffff';
    g.fillRect(x - s * 3, y, s * 6, s * 1.1);
    g.fillRect(x - s * 1.2, y - s * 0.8, s * 3.2, s * 1.0);
    g.fillStyle = '#e4eef9';
    g.fillRect(x - s * 3, y + s * 0.8, s * 6, s * 0.3);
  }
  // hills and a far tree line
  g.fillStyle = '#8cc477';
  for (let x = 0; x < w; x += h * 0.5) {
    const top = h * (0.5 + hash(Math.round(x), 4) * 0.06);
    g.fillRect(x, top, h * 0.52, h);
  }
  g.fillStyle = '#4f9a48';
  for (let x = 0, i = 0; x < w; x += h * 0.12, i++) {
    const top = h * (0.55 + hash(i, 5) * 0.05);
    g.fillRect(x, top, h * 0.13, h);
  }
  if (kind === 'school') {
    // the school's other wing across the field: brick, two rows of windows, a flat roof
    const x0 = w * 0.06;
    const x1 = w * 0.46;
    g.fillStyle = '#b5543c';
    g.fillRect(x0, h * 0.4, x1 - x0, h * 0.4);
    g.fillStyle = '#8f3f2c';
    g.fillRect(x0 - h * 0.02, h * 0.38, x1 - x0 + h * 0.04, h * 0.04);
    for (let x = x0 + h * 0.06; x < x1 - h * 0.1; x += h * 0.16)
      for (const y of [0.47, 0.62]) {
        g.fillStyle = '#d9f0ff';
        g.fillRect(x, h * y, h * 0.09, h * 0.08);
        g.fillStyle = '#ffffff';
        g.fillRect(x, h * (y + 0.035), h * 0.09, h * 0.008);
      }
    // a flagpole on the roof
    g.fillStyle = '#c9cdd4';
    g.fillRect(x1 - h * 0.12, h * 0.16, h * 0.012, h * 0.22);
    g.fillStyle = '#d8342a';
    g.fillRect(x1 - h * 0.108, h * 0.165, h * 0.09, h * 0.06);
  } else {
    // a row of houses across the street
    for (let i = 0, x = w * 0.04; x < w * 0.95; i++) {
      const hw = h * (0.32 + hash(i, 6) * 0.14);
      const hh = h * (0.18 + hash(i, 7) * 0.08);
      const base = h * 0.78;
      g.fillStyle = ['#f2e2c4', '#cfe3f0', '#f4c6b8', '#d9e8c4', '#e8d4f0'][i % 5];
      g.fillRect(x, base - hh, hw, hh);
      g.fillStyle = ['#7a3b2e', '#4a5060', '#5a4632'][i % 3];
      for (let k = 0; k < 3; k++) g.fillRect(x - h * 0.02 + k * hw * 0.17, base - hh - (k + 1) * h * 0.035, hw + h * 0.04 - k * hw * 0.34, h * 0.036);
      g.fillStyle = '#bfe6ff';
      g.fillRect(x + hw * 0.15, base - hh * 0.75, hw * 0.2, hh * 0.3);
      g.fillRect(x + hw * 0.62, base - hh * 0.75, hw * 0.2, hh * 0.3);
      x += hw + h * (0.25 + hash(i, 8) * 0.5);
    }
  }
  // near trees: a trunk and a crown of blocks
  for (let i = 0; i < Math.ceil(w / (h * 1.9)); i++) {
    const x = (i + 0.55 + hash(i, 9) * 0.3) * h * 1.9;
    const s = h * (0.2 + hash(i, 10) * 0.08);
    g.fillStyle = '#7a5232';
    g.fillRect(x - s * 0.1, h * 0.55, s * 0.2, h * 0.3);
    g.fillStyle = '#3f9a3a';
    g.fillRect(x - s * 0.7, h * 0.55 - s * 0.9, s * 1.4, s * 1.0);
    g.fillStyle = '#56b84f';
    g.fillRect(x - s * 0.4, h * 0.55 - s * 1.35, s * 0.8, s * 0.5);
  }
  // the grass and a fence along it
  g.fillStyle = '#78c25a';
  g.fillRect(0, h * 0.82, w, h * 0.18);
  g.fillStyle = '#8c939c';
  g.fillRect(0, h * 0.8, w, h * 0.012);
  g.fillRect(0, h * 0.87, w, h * 0.012);
  for (let x = 0; x < w; x += h * 0.14) g.fillRect(x, h * 0.78, h * 0.012, h * 0.12);
}

/** A pane of the window row: where it is on the wall (z, along the row) and how big. */
export interface Pane {
  z: number;
  w: number;
  h: number;
}

/**
 * A row of window panes on a wall at `x`, facing +x (into a room whose wall is on its left as seen from the front),
 * at height `y`; the view runs across them all.
 */
export function windowRow(group: THREE.Object3D, x: number, y: number, panes: Pane[], kind: ViewKind = 'school', facing = Math.PI / 2): THREE.MeshBasicMaterial {
  const lo = Math.min(...panes.map((p) => p.z - p.w / 2));
  const hi = Math.max(...panes.map((p) => p.z + p.w / 2));
  const span = hi - lo;
  const tall = Math.max(...panes.map((p) => p.h));
  const c = document.createElement('canvas');
  c.width = Math.round(span * PX);
  c.height = Math.round(tall * PX);
  drawView(c.getContext('2d')!, c.width, c.height, kind);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  // facing +x, a pane's left (as seen from the room) is toward +z: the view's left edge is at the row's high z
  const dir = Math.sign(Math.sin(facing)) || 1;
  for (const p of panes) {
    const geo = new THREE.PlaneGeometry(p.w, p.h);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const lx = (uv.getX(i) - 0.5) * p.w;
      const along = dir > 0 ? hi - (p.z - lx) : p.z + lx - lo;
      const ly = (uv.getY(i) - 0.5) * p.h;
      uv.setXY(i, along / span, 0.5 + ly / tall);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, p.z);
    mesh.rotation.y = facing;
    group.add(mesh);
  }
  return mat;
}
