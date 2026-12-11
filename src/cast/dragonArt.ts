/**
 * The companion dragon's model: chibi, so it reads
 * as cute at the camera's distance. A head about as big as the body, two big
 * eyes with a white shine, a snout with nostrils, blushing cheeks, a round
 * belly, stubby legs, small beating wings and a tail that curls up. Each
 * species adds its element's feature (`dragons.csv` `shape`); support dragons
 * (wyrms) are slimmer with whiskers and a longer tail. Plain boxes only, so
 * the browser bakes it into one draw call like every model.
 */
import type { DragonRow } from './catalog';
import type * as THREE from 'three';
import type { CharModel } from './Model';

export type DragonShape = 'horns' | 'crest' | 'fins' | 'wisps' | 'frill' | 'plates' | 'aurora' | 'chrome';

/** The four elements an Aurora Wyrm's breath cycles, and their colors. */
export const AURORA_CYCLE = [
  { type: 'fire', color: '#ff5a2a' },
  { type: 'frost', color: '#6ad0ff' },
  { type: 'storm', color: '#ffe84a' },
  { type: 'shadow', color: '#b060ff' },
] as const;

/** A dragon's look: its species' colors, size and shape, and whether it is a wyrm (a support dragon). */
export interface DragonLook {
  color: string;
  accent: string;
  size: number;
  shape?: DragonShape;
  wyrm?: boolean;
  /** Its rarity's color for the trim; none for Common. */
  trim?: string;
  /** A Super dragon's mythical look: a turning crown, an aura ring, glowing wings. */
  mythic?: boolean;
}

/** A dragon's look from its row; `trim` edges it in a color, `mythic` adds the crown, aura and glowing wings. */
export function lookOf(row: DragonRow, o: { size?: number; trim?: string; mythic?: boolean } = {}): DragonLook {
  return { color: row.color, accent: row.accent, size: row.size * (o.size ?? 1), shape: row.shape, wyrm: row.wyrm, ...(o.trim ? { trim: o.trim } : {}), ...(o.mythic ? { mythic: true } : {}) };
}

const EYE_WHITE = '#fbfbff';
const PUPIL = '#141018';

export function buildDragon(m: CharModel, d: DragonLook): void {
  const s = d.size;
  const wyrm = !!d.wyrm;
  m.kind = 'flyer';
  m.floatHeight = 2.2;
  const hide = m.mat(d.color);
  const belly = m.mat(d.accent);
  const glow = m.mat(d.accent, { emissive: d.accent });
  const white = m.mat(EYE_WHITE, { emissive: '#3a3a40' });
  const pupil = m.mat(PUPIL);
  const shine = m.mat('#ffffff', { emissive: '#ffffff' });
  const b = m.body;
  const box = (w: number, h: number, dd: number, mat: Parameters<CharModel['box']>[3], x: number, y: number, z: number, parent: THREE.Object3D = b) => m.box(w * s, h * s, dd * s, mat, parent, x * s, y * s, z * s);

  // the body: round and short, a slimmer one for a wyrm, the belly in front
  const bw = wyrm ? 0.46 : 0.56;
  box(bw, 0.48, wyrm ? 0.7 : 0.6, hide, 0, 0, 0);
  box(bw - 0.12, 0.36, 0.08, belly, 0, -0.04, wyrm ? 0.36 : 0.31);
  box(bw - 0.1, 0.06, (wyrm ? 0.7 : 0.6) - 0.14, belly, 0, -0.25, 0.02);

  // the head: big, up and forward on a short neck
  const head = m.pivot(b, 0, 0.42 * s, (wyrm ? 0.46 : 0.4) * s);
  m.head = head;
  box(0.62, 0.54, 0.54, hide, 0, 0.06, 0.08, head);
  // the snout, its nostrils and the mouth's glow (the breath)
  box(0.36, 0.22, 0.2, hide, 0, -0.06, 0.42, head);
  box(0.3, 0.06, 0.18, belly, 0, -0.16, 0.42, head);
  for (const x of [-1, 1]) box(0.05, 0.03, 0.03, pupil, x * 0.08, 0.04, 0.52, head);
  m.glow = box(0.16, 0.04, 0.06, glow, 0, -0.12, 0.53, head);
  // the eyes: big, white, a dark pupil looking a little in, a shine in the corner
  for (const x of [-1, 1]) {
    box(0.18, 0.2, 0.04, white, x * 0.16, 0.12, 0.36, head);
    box(0.12, 0.15, 0.03, pupil, x * 0.16, 0.09, 0.385, head);
    box(0.05, 0.05, 0.02, shine, x * 0.13, 0.14, 0.4, head);
    // blushing cheeks under them
    box(0.09, 0.05, 0.02, glow, x * 0.22, -0.03, 0.355, head);
  }
  // a wyrm's whiskers from its snout
  if (wyrm) for (const x of [-1, 1]) box(0.24, 0.025, 0.025, belly, x * 0.27, -0.08, 0.46, head);

  // stubby legs, the front pair a little forward
  for (const x of [-1, 1]) for (const z of [-0.18, 0.2]) box(0.15, 0.16, 0.15, hide, x * (bw / 2 - 0.05), -0.3, z);

  // small wings that beat: a bone and a membrane each
  for (const side of [-1, 1]) {
    const w = m.pivot(b, side * (bw / 2) * s, 0.2 * s, -0.04 * s);
    box(0.5, 0.05, 0.08, hide, side * 0.25, 0.04, 0.12, w);
    box(0.46, 0.03, 0.32, belly, side * 0.27, 0.02, -0.06, w);
    box(0.08, 0.05, 0.08, glow, side * 0.5, 0.06, 0.14, w);
    w.userData.flap = -side;
    m.wings.push(w);
  }

  // a tail that curls up toward its tip
  const segs = wyrm ? 5 : 4;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const w = 0.28 - t * 0.16;
    box(w, w, 0.24, hide, 0, -0.08 + t * t * 0.26, -0.38 - i * 0.2 + t * t * 0.06);
  }
  const tipY = -0.08 + 0.26;
  const tipZ = -0.38 - (segs - 1) * 0.2 + 0.06;

  // its element's feature
  switch (d.shape ?? 'horns') {
    case 'horns':
      // two curved horns with bright tips, back on the head
      for (const x of [-1, 1]) {
        box(0.08, 0.16, 0.08, belly, x * 0.18, 0.38, -0.02, head);
        box(0.07, 0.1, 0.07, belly, x * 0.21, 0.48, -0.08, head);
        box(0.05, 0.06, 0.05, glow, x * 0.23, 0.55, -0.13, head);
      }
      // and a flame on the tail's tip
      box(0.12, 0.16, 0.12, glow, 0, tipY + 0.1, tipZ - 0.06);
      break;
    case 'crest':
      // a row of ice spikes over the head and down the back
      for (const [i, z] of [0.12, -0.02, -0.16].entries()) box(0.06, 0.18 - i * 0.03, 0.08, glow, 0, 0.4 - i * 0.02, z, head);
      for (const z of [0.1, -0.12]) box(0.06, 0.14, 0.1, glow, 0, 0.3, z);
      box(0.14, 0.14, 0.14, glow, 0, tipY + 0.04, tipZ - 0.06);
      break;
    case 'fins':
      // ear fins and a back fin, their edges sparking
      for (const x of [-1, 1]) {
        box(0.04, 0.2, 0.16, belly, x * 0.33, 0.24, -0.04, head);
        box(0.04, 0.05, 0.05, glow, x * 0.34, 0.36, -0.1, head);
      }
      box(0.04, 0.18, 0.3, belly, 0, 0.32, -0.06);
      box(0.06, 0.06, 0.06, glow, 0, 0.42, -0.16);
      box(0.04, 0.2, 0.14, glow, 0, tipY + 0.08, tipZ - 0.04);
      break;
    case 'wisps':
      // floating motes round the head and a wisp of a tail tip
      for (const [x, y, z] of [
        [-0.42, 0.38, 0.1],
        [0.44, 0.3, -0.08],
        [0.1, 0.56, -0.2],
      ])
        box(0.08, 0.08, 0.08, glow, x, y, z, head);
      box(0.06, 0.06, 0.06, glow, -0.24, 0.48, 0.02, head);
      box(0.1, 0.22, 0.06, glow, 0, tipY + 0.12, tipZ - 0.04);
      break;
    case 'frill':
      // a fan of plates behind the head
      for (const [i, a] of [-0.6, -0.2, 0.2, 0.6].entries()) box(0.1, 0.2 + (i === 1 || i === 2 ? 0.06 : 0), 0.04, i % 2 ? glow : belly, Math.sin(a) * 0.32, 0.3 + Math.cos(a) * 0.08, -0.2, head);
      box(0.16, 0.06, 0.16, belly, 0, tipY + 0.02, tipZ - 0.04);
      break;
    case 'aurora': {
      // the Aurora Wyrm: swept horns and a frill, a second, rear pair of wings, each membrane an element's color,
      // and a heart gem on its chest that takes the color of the element it breathes next
      for (const x of [-1, 1]) {
        box(0.08, 0.2, 0.08, belly, x * 0.18, 0.4, -0.04, head);
        box(0.06, 0.12, 0.06, glow, x * 0.22, 0.54, -0.12, head);
      }
      for (const [i, a] of [-0.5, 0, 0.5].entries()) box(0.08, 0.22, 0.04, m.mat(AURORA_CYCLE[i + 1].color, { emissive: AURORA_CYCLE[i + 1].color }), Math.sin(a) * 0.3, 0.3, -0.24, head);
      const membranes = m.wings.map((w, i) => ({ w, c: AURORA_CYCLE[i % 4].color }));
      for (const side of [-1, 1]) {
        const w = m.pivot(b, side * (bw / 2) * s, 0.16 * s, -0.26 * s);
        box(0.42, 0.04, 0.07, hide, side * 0.21, 0.03, 0.08, w);
        membranes.push({ w, c: AURORA_CYCLE[side < 0 ? 2 : 3].color });
        w.userData.flap = side;
        m.wings.push(w);
      }
      for (const { w, c } of membranes) {
        const side = w.position.x < 0 ? -1 : 1;
        box(0.4, 0.035, 0.24, m.mat(c, { emissive: c }), side * 0.24, 0.0, -0.08, w);
      }
      const heart = box(0.14, 0.14, 0.06, m.mat(AURORA_CYCLE[0].color, { emissive: AURORA_CYCLE[0].color }), 0, 0.06, (wyrm ? 0.41 : 0.36));
      m.elementParts.push(heart);
      box(0.14, 0.18, 0.14, glow, 0, tipY + 0.08, tipZ - 0.06);
      break;
    }
    case 'chrome': {
      // the Star Siege's dragons: a glowing visor band across the eyes, an antenna with a light,
      // chrome plates down the spine, and thruster vents on the tail's tip
      const chrome = m.mat('#d8dce4');
      box(0.62, 0.08, 0.06, glow, 0, 0.12, 0.34, head);
      box(0.04, 0.22, 0.04, chrome, 0.16, 0.44, -0.08, head);
      box(0.07, 0.07, 0.07, glow, 0.16, 0.58, -0.08, head);
      for (const [i, z] of [0.16, -0.04, -0.24].entries()) box(0.22 - i * 0.03, 0.06, 0.15, chrome, 0, 0.27, z);
      for (const x of [-1, 1]) box(0.08, 0.08, 0.06, glow, x * 0.07, tipY, tipZ - 0.1);
      box(0.16, 0.12, 0.12, chrome, 0, tipY, tipZ - 0.02);
      break;
    }
    case 'plates':
      // stone plates along the spine and a club tail
      for (const [i, z] of [0.16, -0.04, -0.24].entries()) box(0.2 - i * 0.03, 0.08, 0.14, belly, 0, 0.28, z);
      box(0.08, 0.1, 0.1, belly, 0, 0.34, -0.06, head);
      box(0.2, 0.18, 0.18, belly, 0, tipY + 0.02, tipZ - 0.06);
      break;
  }
  // its rarity's trim: a collar, the wings' leading edges and a gem on the brow
  if (d.trim) {
    const trim = m.mat(d.trim, { emissive: d.trim });
    box(0.5, 0.06, 0.06, trim, 0, 0.3, 0.42);
    for (const x of [-1, 1]) box(0.06, 0.06, 0.34, trim, x * 0.25, 0.3, 0.26);
    box(0.1, 0.1, 0.04, trim, 0, 0.3, 0.36, head);
    for (const w of m.wings) {
      const side = w.position.x < 0 ? -1 : 1;
      box(0.5, 0.03, 0.04, trim, side * 0.27, 0.05, 0.18, w);
    }
  }
  // the mythical Super: a crown of gems that turns over the head, an aura ring under the body, and wings that
  // glow through in gold (see-through, so they stay out of the baked mesh: two draw calls more)
  if (d.mythic) {
    const gold = d.trim ?? '#f0c030';
    const crown = m.pivot(head, 0, 0.52 * s, 0.04 * s);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      box(0.08, i % 2 ? 0.1 : 0.16, 0.08, m.mat(i % 2 ? d.accent : gold, { emissive: i % 2 ? d.accent : gold }), Math.sin(a) * 0.28, 0.06, Math.cos(a) * 0.28, crown);
    }
    m.glow = crown;
    const ring = m.mat(gold, { emissive: gold });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 0.56;
      const seg = box(0.18, 0.025, 0.04, ring, Math.sin(a) * r, -0.42, Math.cos(a) * r);
      seg.rotation.y = a + Math.PI / 2;
    }
    const veil = m.mat(gold, { emissive: gold, transparent: true, opacity: 0.45 });
    for (const w of m.wings.slice(0, 2)) {
      const side = w.position.x < 0 ? -1 : 1;
      box(0.62, 0.02, 0.46, veil, side * 0.33, 0.07, -0.06, w);
    }
  }
  m.height = 2.4 * s;
}
