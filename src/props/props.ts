import * as THREE from 'three';

/**
 * The story scenes' props, built of boxes like every
 * model: a beam of light, the wedge of light a door lets across a floor, a
 * lantern that lights on a cue, a Court banner, a pedestal, a chest with a
 * glowing seam, a projector disc. Each keeps the parts a scene moves or lights
 * in `userData`, and `glow(v)` sets how lit it is (0–1).
 */

const lambert = (color: THREE.ColorRepresentation, emissive: THREE.ColorRepresentation = 0x000000) => new THREE.MeshLambertMaterial({ color, emissive });

/** A box mesh, its base on y = 0 unless lifted. */
export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export interface Lit extends THREE.Object3D {
  userData: { glow: (v: number) => void; [k: string]: unknown };
}

const lit = (o: THREE.Object3D, glow: (v: number) => void): Lit => {
  o.userData.glow = glow;
  return o as Lit;
};

/** A column of light `height` tall: additive, open-ended, brightest at its core. */
export function beam(color: THREE.ColorRepresentation, height: number, radius: number): Lit {
  const g = new THREE.Group();
  const outer = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const inner = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const a = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.15, height, 16, 1, true), outer);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.35, radius * 0.4, height, 10, 1, true), inner);
  a.position.y = b.position.y = height / 2;
  g.add(a, b);
  for (const m of [a, b]) m.renderOrder = 6;
  return lit(g, (v) => {
    outer.opacity = 0.28 * v;
    inner.opacity = 0.5 * v;
    g.visible = v > 0.01;
  });
}

/** The light a door lets across a floor: a wedge `len` long, `width` wide at the door, fading away from it (+z). */
export function wedge(color: THREE.ColorRepresentation, len: number, width: number): Lit {
  const geo = new THREE.BufferGeometry();
  const w = width / 2;
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, w * 1.6, 0, len, -w * 1.6, 0, len], 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const mat = new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.03;
  m.renderOrder = 5;
  return lit(m, (v) => {
    mat.opacity = v;
    m.visible = v > 0.01;
  });
}

/** A lantern on a post: dark until lit, then warm, with a soft halo. */
export function lantern(height = 2.2, haloR = 0.32): Lit {
  const g = new THREE.Group();
  g.add(box(0.12, height, 0.12, lambert('#3a2c20'), 0, 0, 0));
  const glass = lambert('#3b3026', '#000000');
  const cage = box(0.34, 0.4, 0.34, glass, 0, height, 0);
  g.add(cage, box(0.44, 0.08, 0.44, lambert('#2a2018'), 0, height + 0.4, 0));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(haloR, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffb35a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.y = height + 0.2;
  g.add(halo);
  const warm = new THREE.Color('#ffb35a');
  return lit(g, (v) => {
    glass.emissive.copy(warm).multiplyScalar(v * 1.4);
    glass.color.set(v > 0.05 ? '#ffd9a0' : '#3b3026');
    (halo.material as THREE.MeshBasicMaterial).opacity = 0.22 * v;
  });
}

/** A Court banner: a pole, a crossbar and a cloth of `rows` strips that `sway(t)` ripples. */
export function banner(cloth: THREE.ColorRepresentation, trim: THREE.ColorRepresentation, height = 6): THREE.Group & { userData: { sway: (t: number) => void } } {
  const g = new THREE.Group();
  const wood = lambert('#3b2a1c');
  g.add(box(0.16, height, 0.16, wood));
  g.add(box(1.9, 0.12, 0.12, wood, 0, height - 0.3, 0));
  const strips: THREE.Mesh[] = [];
  const rows = 6;
  const clothMat = lambert(cloth);
  const trimMat = lambert(trim, trim);
  (trimMat.emissive as THREE.Color).multiplyScalar(0.25);
  for (let i = 0; i < rows; i++) {
    const s = box(1.7, 0.5, 0.06, i === rows - 1 || i === 0 ? trimMat : clothMat, 0, height - 0.85 - i * 0.5, 0.1);
    strips.push(s);
    g.add(s);
  }
  // the Court's mark: a block in the trim color at the cloth's heart
  g.add(box(0.5, 0.5, 0.08, trimMat, 0, height - 2.3, 0.15));
  g.userData.sway = (t: number) => {
    strips.forEach((s, i) => {
      s.rotation.x = Math.sin(t * 3.1 - i * 0.6) * 0.06 * (i + 1) * 0.5;
      s.position.z = 0.1 + Math.sin(t * 3.1 - i * 0.6) * 0.03 * i;
    });
  };
  return g as THREE.Group & { userData: { sway: (t: number) => void } };
}

/** A stone pedestal. */
export function pedestal(stone: THREE.ColorRepresentation = '#6d6a72'): THREE.Group {
  const g = new THREE.Group();
  const m = lambert(stone);
  g.add(box(1.4, 0.3, 1.4, m), box(0.9, 0.9, 0.9, m, 0, 0.3, 0), box(1.2, 0.2, 1.2, m, 0, 1.2, 0));
  return g;
}

/** A small chest whose seam glows in `color` (the sealed cache). */
export function chest(color: THREE.ColorRepresentation): Lit {
  const g = new THREE.Group();
  const wood = lambert('#4a3020');
  const band = lambert('#b8964a');
  const seam = lambert('#000000', color);
  g.add(box(0.9, 0.45, 0.6, wood), box(0.95, 0.06, 0.65, band, 0, 0.18, 0));
  const lid = new THREE.Group();
  lid.position.set(0, 0.47, -0.3);
  lid.add(box(0.9, 0.22, 0.6, wood, 0, 0, 0.3));
  g.add(lid, box(0.92, 0.03, 0.62, seam, 0, 0.45, 0));
  g.userData.lid = lid;
  const base = new THREE.Color(color);
  return lit(g, (v) => seam.emissive.copy(base).multiplyScalar(0.4 + v * 1.6));
}

/** A projector disc on a hull: flat, ringed, glowing as it works. */
export function disc(color: THREE.ColorRepresentation): Lit {
  const g = new THREE.Group();
  const metal = lambert('#9aa3ad');
  const ring = lambert('#000000', color);
  g.add(box(0.9, 0.12, 0.9, metal), box(0.6, 0.08, 0.6, ring, 0, 0.12, 0));
  const base = new THREE.Color(color);
  return lit(g, (v) => ring.emissive.copy(base).multiplyScalar(v * 2));
}

/** Free a prop's geometry and materials. */
export function disposeProp(o: THREE.Object3D): void {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mt of mats) mt.dispose();
  });
}

/** A heap of gold coins (the Trader's stall): a few flat gold boxes, slightly glinting. */
export function coinsProp(): THREE.Object3D {
  const g = new THREE.Group();
  const gold = lambert('#e8b83a', '#5a3a08');
  const at: [number, number, number][] = [[0, 0, 0], [0.09, 0.02, 0.04], [-0.07, 0.02, -0.05], [0.02, 0.04, -0.02], [-0.1, 0, 0.07], [0.13, 0, -0.08]];
  for (const [x, y, z] of at) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.11), gold);
    c.position.set(x, y + 0.012, z);
    c.rotation.y = x * 7;
    g.add(c);
  }
  return g;
}

// ---- a town's furniture: stalls, racks, an anvil, a notice post

/** A low crate to sit on (the Wanderer's). */
export function seat(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = lambert('#8a6438');
  const dark = lambert('#5a3e22');
  g.add(box(0.62, 0.4, 0.56, wood), box(0.66, 0.05, 0.6, dark, 0, 0.4, 0), box(0.66, 0.05, 0.6, dark, 0, 0.12, 0));
  return g;
}

/** A smith's anvil on a stump, a blank on it glowing from the forge (`glow`: how hot). */
export function anvil(): Lit {
  const g = new THREE.Group();
  const iron = lambert('#3c3f46');
  const hot = lambert('#5a2a10', '#ff7a20');
  g.add(box(0.5, 0.45, 0.5, lambert('#5a3e22')), box(0.36, 0.22, 0.24, iron, 0, 0.45, 0), box(0.72, 0.16, 0.3, iron, 0.04, 0.67, 0), box(0.18, 0.1, 0.14, iron, -0.38, 0.72, 0));
  g.add(box(0.34, 0.05, 0.1, hot, 0.06, 0.83, 0));
  return lit(g, (v) => hot.emissive.setRGB(1, 0.48, 0.12).multiplyScalar(0.35 + v * 0.9));
}

/** The Tailor's table: three folded cloths in three dyes and one laid out. */
export function dyeTable(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = lambert('#7a5530');
  g.add(box(0.96, 0.07, 0.46, wood, 0, 0.8, 0), box(0.08, 0.8, 0.08, wood, -0.4, 0, -0.16), box(0.08, 0.8, 0.08, wood, 0.4, 0, -0.16), box(0.08, 0.8, 0.08, wood, -0.4, 0, 0.16), box(0.08, 0.8, 0.08, wood, 0.4, 0, 0.16));
  const dyes = ['#c0392b', '#1f9a8a', '#e0a82e'];
  dyes.forEach((c, i) => {
    for (let k = 0; k < 2 + (i % 2); k++) g.add(box(0.24, 0.045, 0.3, lambert(c), -0.3 + i * 0.3, 0.87 + k * 0.05, -0.04));
  });
  g.add(box(0.5, 0.02, 0.2, lambert('#6a4aa8'), 0.05, 0.87, 0.17));
  return g;
}

/** The Squad Board's cards: squads posted on its face, each a color and a line of writing. */
export function boardCards(): THREE.Object3D {
  const g = new THREE.Group();
  const paper = lambert('#efe6cc');
  const ink = lambert('#3a3028');
  const tags = ['#c0392b', '#2e86c1', '#27ae60', '#e0a82e', '#8e44ad'];
  const at: [number, number][] = [[-0.22, 1.45], [0.2, 1.52], [-0.18, 2.05], [0.22, 2.1], [0.0, 2.6]];
  at.forEach(([x, y], i) => {
    g.add(box(0.3, 0.36, 0.02, paper, x, y - 0.18, 0));
    g.add(box(0.3, 0.07, 0.025, lambert(tags[i]), x, y + 0.11, 0));
    g.add(box(0.2, 0.025, 0.025, ink, x - 0.02, y - 0.02, 0), box(0.16, 0.025, 0.025, ink, x - 0.04, y - 0.09, 0));
  });
  return g;
}

// ---- the trainers' alcoves: dressing in the cutscene's town only

/** An armor stand: a post and crossbar, a breastplate and a helm on it, plates that catch the light. */
export function armorStand(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = lambert('#5a3e22');
  const steel = lambert('#9aa4b0', '#1a1e24');
  g.add(box(0.36, 0.08, 0.36, wood), box(0.08, 1.6, 0.08, wood, 0, 0.08, 0), box(0.62, 0.07, 0.07, wood, 0, 1.36, 0));
  g.add(box(0.5, 0.56, 0.3, steel, 0, 0.9, 0), box(0.62, 0.14, 0.32, steel, 0, 1.36, 0), box(0.32, 0.3, 0.32, steel, 0, 1.62, 0), box(0.06, 0.12, 0.33, lambert('#b0303a'), 0, 1.84, 0));
  return g;
}

/** A rack of weapons against the wall: two great blades and a hammer. */
export function weaponRack(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = lambert('#5a3e22');
  const steel = lambert('#b8c0cc');
  g.add(box(0.9, 0.08, 0.2, wood, 0, 0.35, 0), box(0.9, 0.08, 0.2, wood, 0, 1.25, 0), box(0.08, 1.4, 0.08, wood, -0.42, 0, 0), box(0.08, 1.4, 0.08, wood, 0.42, 0, 0));
  g.add(box(0.1, 1.3, 0.04, steel, -0.2, 0.2, 0.06), box(0.1, 1.2, 0.04, steel, 0.02, 0.25, 0.06), box(0.08, 1.0, 0.08, wood, 0.24, 0.3, 0.06), box(0.26, 0.2, 0.18, lambert('#555c66'), 0.24, 1.2, 0.06));
  return g;
}

/** A rack of bows on the wall. */
export function bowRack(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = lambert('#6a4a28');
  const bow = lambert('#8a5a2a');
  const str = lambert('#e8e0c8');
  g.add(box(0.9, 0.06, 0.12, wood, 0, 1.5, 0), box(0.9, 0.06, 0.12, wood, 0, 0.6, 0));
  for (const x of [-0.25, 0.2]) g.add(box(0.06, 1.1, 0.08, bow, x, 0.45, 0.06), box(0.015, 1.0, 0.015, str, x + 0.12, 0.5, 0.06));
  return g;
}

/** A sheet pinned to a wall (a class bounty): paper, a colored tag, lines of writing. */
export function wallSheet(tag: THREE.ColorRepresentation = '#c0392b'): THREE.Object3D {
  const g = new THREE.Group();
  const ink = lambert('#3a3028');
  g.add(box(0.5, 0.62, 0.02, lambert('#efe6cc'), 0, 0, 0), box(0.5, 0.08, 0.025, lambert(tag), 0, 0.54, 0));
  for (let i = 0; i < 4; i++) g.add(box(0.34 - (i % 2) * 0.08, 0.025, 0.025, ink, -0.04, 0.42 - i * 0.1, 0));
  return g;
}

/** A rail of robes whose trims light (`glow`). */
export function robeRack(): Lit {
  const g = new THREE.Group();
  const wood = lambert('#4a3020');
  const trim = lambert('#2a1a40', '#8a5aff');
  g.add(box(0.08, 1.7, 0.08, wood, -0.45, 0, 0), box(0.08, 1.7, 0.08, wood, 0.45, 0, 0), box(1.0, 0.06, 0.06, wood, 0, 1.64, 0));
  ['#3a2a6a', '#5a1a3a'].forEach((c, i) => g.add(box(0.36, 1.0, 0.16, lambert(c), -0.2 + i * 0.4, 0.62, 0), box(0.36, 0.06, 0.17, trim, -0.2 + i * 0.4, 0.62, 0)));
  return lit(g, (v) => trim.emissive.setRGB(0.55, 0.35, 1).multiplyScalar(0.1 + v * 1.4));
}

/** A small flame (a Mage's, on her palm): its color set by `tint`, its size and light by `glow`. */
export function flame(): Lit {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#ff9a40' });
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), mat);
  core.position.y = 0.08;
  const light = new THREE.PointLight('#ff9a40', 1.2, 3.2, 1.6);
  light.position.y = 0.12;
  g.add(core, light);
  // it whooshes alight and out
  g.userData.sounds = { on: 'whoosh', off: 'whoosh' };
  g.userData.tint = (c: THREE.ColorRepresentation) => {
    mat.color.set(c);
    light.color.set(c);
  };
  return lit(g, (v) => {
    core.scale.setScalar(Math.max(0.001, v));
    light.intensity = 1.6 * v;
  });
}

/** The Rift obelisk's rune light thrown on a face (the tour's C8): only a violet light, no mesh; `glow(v)` sets it. */
export function runeLight(): Lit {
  const g = new THREE.Group();
  const light = new THREE.PointLight('#b070ff', 0, 4.5, 1.4);
  g.add(light);
  g.userData.sounds = { on: 'magic' };
  return lit(g, (v) => {
    light.intensity = 3 * v;
  });
}

/** Motes of light drifting in the air (the Mage's alcove): `drift(t)` moves them. */
export function motes(): THREE.Object3D {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#c8b0ff', transparent: true, opacity: 0.8 });
  const geo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
  const seeds = Array.from({ length: 18 }, (_, i) => ({ x: Math.sin(i * 12.9) * 1.1, y: 0.6 + ((i * 0.37) % 1.6), z: Math.cos(i * 7.3) * 0.7, s: 0.3 + ((i * 0.53) % 0.5), p: i * 1.7 }));
  const parts = seeds.map(() => new THREE.Mesh(geo, mat));
  g.add(...parts);
  g.userData.drift = (t: number) =>
    parts.forEach((m, i) => {
      const q = seeds[i];
      m.position.set(q.x + Math.sin(t * q.s + q.p) * 0.2, q.y + Math.sin(t * q.s * 0.7 + q.p) * 0.25, q.z + Math.cos(t * q.s + q.p) * 0.2);
    });
  g.userData.drift(0);
  return g;
}

/** A post with a bounty note on it, where a thrown dagger lands. */
export function notePost(): THREE.Object3D {
  const g = new THREE.Group();
  g.add(box(0.14, 1.9, 0.14, lambert('#4a3020')), box(0.32, 0.4, 0.02, lambert('#efe6cc'), 0, 1.2, 0.08), box(0.32, 0.06, 0.025, lambert('#6a3a8a'), 0, 1.55, 0.08));
  return g;
}

/** A dagger (the Rogue's: flipped, caught, thrown). */
export function dagger(): THREE.Object3D {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.015), lambert('#d8dee8', '#20242a'));
  blade.position.y = 0.13;
  const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), lambert('#3a2a1a'));
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), lambert('#2a1a10'));
  grip.position.y = -0.05;
  g.add(blade, hilt, grip);
  return g;
}
