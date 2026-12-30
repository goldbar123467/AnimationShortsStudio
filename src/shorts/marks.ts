import * as THREE from 'three';
import type { Mark, MarkKind } from './director';
import { HAND_Y } from './rig';

/**
 * The reaction marks a cartoon puts by a head (`Director.mark`): a "!" of surprise, a "?", an anger vein, a sweat
 * drop, sparkles, hearts, sleep's Z's, an idea's bulb, dizzy stars, gloom lines, music notes. Each is a few sprites
 * hung from the person's neck, so it follows the head as it bobs, sits or turns; it pops in, moves its own way and
 * fades. Drawn over everything (a mark is a drawing on the picture, not a thing in the room), and placed by `t`
 * alone.
 */

/** A name on a tag, for a `sigil` over someone's head: `d.mark(id, 'sigil', at, dur, { draw: nameTag('Mayor'), size: 0.8, glow: '#000000' })`. */
export const nameTag = (text: string, bg = '#ffffff', fg = '#1f222b') => (g: CanvasRenderingContext2D, s: number): void => {
  const fit = (px: number) => (g.font = `900 ${px}px Inter, "DejaVu Sans", sans-serif`);
  fit(s * 0.2);
  const px = Math.min(s * 0.2, (s * 0.2 * s * 0.84) / g.measureText(text).width);
  fit(px);
  const w = Math.min(s * 0.98, g.measureText(text).width + px * 0.9);
  g.fillStyle = bg;
  g.strokeStyle = '#0b0d14';
  g.lineWidth = s * 0.025;
  g.beginPath();
  g.roundRect((s - w) / 2, s / 2 - px * 0.85, w, px * 1.7, px * 0.5);
  g.fill();
  g.stroke();
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, s / 2, s / 2 + px * 0.05);
};

const tex = new Map<string, THREE.Texture>();

/** A mark's picture, drawn once: `glyph` names one of the drawings below. */
function picture(glyph: string): THREE.Texture {
  const have = tex.get(glyph);
  if (have) return have;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const ink = (fill: string, stroke = '#111111', w = 18) => {
    g.lineWidth = w;
    g.strokeStyle = stroke;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
  };
  const text = (t: string, fill: string, size: number, x = S / 2, y = S / 2) => {
    g.font = `900 ${size}px Inter, "DejaVu Sans", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = size * 0.16;
    g.strokeStyle = '#111111';
    g.strokeText(t, x, y);
    g.fillStyle = fill;
    g.fillText(t, x, y);
  };
  const star = (x: number, y: number, r: number, inner: number, points: number) => {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * inner : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  };
  switch (glyph) {
    case 'exclaim':
      // the "!" and three short lines of surprise round it
      for (const a of [-2.3, -1.57, -0.84]) {
        g.beginPath();
        g.moveTo(S / 2 + Math.cos(a) * 92, S * 0.56 + Math.sin(a) * 92);
        g.lineTo(S / 2 + Math.cos(a) * 118, S * 0.56 + Math.sin(a) * 118);
        g.lineWidth = 14;
        g.strokeStyle = '#111111';
        g.stroke();
      }
      text('!', '#ff3b30', 200, S / 2, S * 0.58);
      break;
    case 'question':
      text('?', '#3fa7ff', 200, S / 2, S * 0.55);
      break;
    case 'anger':
      // the cross-popping vein: four arcs bulging out from a middle
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(S / 2, S / 2);
        g.rotate((i * Math.PI) / 2 + Math.PI / 4);
        g.beginPath();
        g.moveTo(-22, -26);
        g.quadraticCurveTo(0, -110, 22, -26);
        g.quadraticCurveTo(0, -60, -22, -26);
        g.closePath();
        ink('#e0242a', '#111111', 12);
        g.restore();
      }
      break;
    case 'sweat':
      g.beginPath();
      g.moveTo(S / 2, S * 0.12);
      g.bezierCurveTo(S * 0.5, S * 0.12, S * 0.82, S * 0.58, S * 0.72, S * 0.74);
      g.arc(S / 2, S * 0.68, S * 0.23, 0.25, Math.PI - 0.25);
      g.bezierCurveTo(S * 0.18, S * 0.58, S * 0.5, S * 0.12, S / 2, S * 0.12);
      ink('#8fd8ff', '#1a3a5a', 12);
      g.beginPath();
      g.ellipse(S * 0.42, S * 0.62, 14, 30, 0.3, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
      break;
    case 'sparkle':
      star(S / 2, S / 2, 110, 0.22, 4);
      ink('#fff6b0', '#d89a00', 10);
      break;
    case 'heart':
      g.beginPath();
      g.moveTo(S / 2, S * 0.84);
      g.bezierCurveTo(S * 0.1, S * 0.56, S * 0.08, S * 0.2, S * 0.32, S * 0.2);
      g.bezierCurveTo(S * 0.44, S * 0.2, S / 2, S * 0.3, S / 2, S * 0.36);
      g.bezierCurveTo(S / 2, S * 0.3, S * 0.56, S * 0.2, S * 0.68, S * 0.2);
      g.bezierCurveTo(S * 0.92, S * 0.2, S * 0.9, S * 0.56, S / 2, S * 0.84);
      ink('#ff5a8a', '#5a0a24', 12);
      break;
    case 'z':
      text('Z', '#ffffff', 190);
      break;
    case 'idea':
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        g.beginPath();
        g.moveTo(S / 2 + Math.cos(a) * 92, S * 0.42 + Math.sin(a) * 92);
        g.lineTo(S / 2 + Math.cos(a) * 120, S * 0.42 + Math.sin(a) * 120);
        g.lineWidth = 12;
        g.strokeStyle = '#ffcf26';
        g.stroke();
      }
      g.beginPath();
      g.arc(S / 2, S * 0.42, 62, Math.PI * 0.8, Math.PI * 2.2);
      g.lineTo(S * 0.6, S * 0.68);
      g.lineTo(S * 0.4, S * 0.68);
      g.closePath();
      ink('#fff27a', '#111111', 12);
      g.beginPath();
      g.rect(S * 0.39, S * 0.68, S * 0.22, S * 0.12);
      ink('#9aa3ad', '#111111', 10);
      break;
    case 'star':
      star(S / 2, S / 2, 110, 0.45, 5);
      ink('#ffe14a', '#7a5a00', 12);
      break;
    case 'gloom':
      // vertical lines hanging down over the face, darkest at the top
      for (let i = 0; i < 7; i++) {
        const x = S * (0.12 + i * 0.127);
        const len = S * (0.6 + ((i * 37) % 5) * 0.08);
        const gr = g.createLinearGradient(0, 0, 0, len);
        gr.addColorStop(0, 'rgba(70,40,150,1)');
        gr.addColorStop(0.6, 'rgba(70,40,150,0.7)');
        gr.addColorStop(1, 'rgba(70,40,150,0)');
        g.fillStyle = gr;
        g.fillRect(x - 9, 0, 18, len);
      }
      break;
    case 'note':
      g.beginPath();
      g.ellipse(S * 0.38, S * 0.74, 46, 34, -0.4, 0, Math.PI * 2);
      g.moveTo(S * 0.5, S * 0.72);
      g.lineTo(S * 0.5, S * 0.16);
      g.quadraticCurveTo(S * 0.66, S * 0.3, S * 0.78, S * 0.42);
      g.quadraticCurveTo(S * 0.66, S * 0.26, S * 0.56, S * 0.3);
      g.lineTo(S * 0.56, S * 0.72);
      g.closePath();
      ink('#111111', '#ffffff', 10);
      break;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  tex.set(glyph, t);
  return t;
}

/** The sprites each kind is made of (their pictures) and how high above the neck its middle sits (m, at scale 1). */
const PARTS: Record<MarkKind, string[]> = {
  exclaim: ['exclaim'],
  question: ['question'],
  anger: ['anger'],
  sweat: ['sweat'],
  sparkle: ['sparkle', 'sparkle', 'sparkle'],
  hearts: ['heart', 'heart', 'heart'],
  zzz: ['z', 'z', 'z'],
  idea: ['idea'],
  dizzy: ['star', 'star', 'star'],
  gloom: ['gloom'],
  notes: ['note', 'note', 'note'],
  // its glow behind it, then its own picture
  sigil: ['glow', 'own'],
};

const own = new WeakMap<NonNullable<Mark['draw']>, THREE.Texture>();
const glows = new Map<string, THREE.Texture>();

/** A sigil's picture as the short draws it, drawn once. */
function drawn(draw: NonNullable<Mark['draw']>): THREE.Texture {
  const have = own.get(draw);
  if (have) return have;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d')!, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  own.set(draw, t);
  return t;
}

/** A soft round glow in `color`. */
function glowOf(color: string): THREE.Texture {
  const have = glows.get(color);
  if (have) return have;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, color);
  gr.addColorStop(0.35, color + '99');
  gr.addColorStop(1, color + '00');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  glows.set(color, t);
  return t;
}

/** The top of the head above the neck. */
const TOP = 0.5;

/** Past this far from the camera a mark grows with the distance, so it reads on someone small in a wide shot. */
const NEAR = 6.5;
const at = new THREE.Vector3();

/** A mark's sprites, hung from a neck (or, a sigil, from an arm: its group at the hand, a little past it). */
export function makeMark(m: Mark): THREE.Group {
  const g = new THREE.Group();
  if (m.on === 'handL' || m.on === 'handR') g.position.set(0, HAND_Y - 0.26, 0.05);
  // just before each sprite is drawn: the whole mark's size from the camera's distance, its matrices brought up to date
  const keep = (_r: THREE.WebGLRenderer, _s: THREE.Scene, camera: THREE.Camera) => {
    g.getWorldPosition(at);
    const k = Math.max(1, camera.position.distanceTo(at) / NEAR);
    if (Math.abs(g.scale.x - k) < 1e-4) return;
    g.scale.setScalar(k);
    g.updateMatrixWorld(true);
  };
  for (const p of PARTS[m.kind]) {
    const map = p === 'own' ? (m.draw ? drawn(m.draw) : picture('sparkle')) : p === 'glow' ? glowOf(m.glow ?? '#ffffff') : picture(p);
    const mat = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, blending: p === 'glow' ? THREE.AdditiveBlending : THREE.NormalBlending });
    const s = new THREE.Sprite(mat);
    s.renderOrder = 20;
    s.onBeforeRender = keep;
    g.add(s);
  }
  g.visible = false;
  return g;
}

const backOut = (u: number) => {
  const c = 2.2;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
};

/** Where a mark's sprites are at `t`: shown from its start to its end, popping in and fading out. */
export function poseMark(g: THREE.Group, m: Mark, t: number): void {
  const u = t - m.at;
  g.visible = u >= 0 && u <= m.dur;
  if (!g.visible) return;
  const pop = u < 0.16 ? backOut(u / 0.16) : 1;
  const fade = Math.min(1, (m.dur - u) / 0.22, u / 0.05);
  const side = m.side ?? 1;
  g.children.forEach((o, i) => {
    const s = o as THREE.Sprite;
    const mat = s.material as THREE.SpriteMaterial;
    mat.opacity = fade;
    let x = 0;
    let y = TOP + 0.3;
    let z = 0;
    let size = 0.42;
    let rot = 0;
    switch (m.kind) {
      case 'exclaim':
        x = 0.2 * side;
        y = TOP + 0.32 + 0.02 * Math.sin(u * 30) * Math.exp(-u * 4);
        size = 0.5 * pop;
        rot = -0.18 * side;
        break;
      case 'question':
        x = 0.22 * side;
        y = TOP + 0.3;
        size = 0.48 * pop;
        rot = 0.25 * side * Math.sin(u * 3);
        break;
      case 'anger': {
        // at the temple, throbbing
        x = 0.26 * side;
        y = TOP - 0.05;
        z = 0.12;
        size = 0.3 * pop * (1 + 0.14 * Math.max(0, Math.sin(u * 14)));
        break;
      }
      case 'sweat':
        // beside the head, sliding slowly down
        x = 0.3 * side;
        y = TOP - 0.08 - 0.12 * Math.min(1, u / Math.max(0.5, m.dur));
        z = 0.1;
        size = 0.24 * pop;
        rot = 0.25 * side;
        break;
      case 'sparkle': {
        // round the top of the head (beside it and over it), never over the face
        const a = 0.35 + i * 1.22;
        x = Math.cos(a) * 0.4;
        y = TOP - 0.12 + Math.sin(a) * 0.32;
        z = 0.1;
        const tw = 0.5 + 0.5 * Math.sin(u * 9 + i * 2.1);
        size = 0.26 * pop * (0.45 + 0.75 * tw);
        rot = u * 1.5 + i;
        break;
      }
      case 'hearts':
      case 'zzz':
      case 'notes': {
        // one after another, rising and drifting to the side, growing
        const period = m.kind === 'zzz' ? 1.3 : 1.0;
        const k = (u / period + i / 3) % 1;
        const born = u >= (i / 3) * period * 0.4;
        x = (0.18 + k * 0.32) * side + (m.kind === 'zzz' ? 0 : 0.06 * Math.sin(u * 5 + i * 2));
        y = TOP + 0.05 + k * 0.6;
        size = (m.kind === 'zzz' ? 0.14 + k * 0.22 : 0.2 + k * 0.1) * (born ? 1 : 0);
        mat.opacity = fade * Math.min(1, k / 0.15, (1 - k) / 0.3);
        rot = m.kind === 'zzz' ? -0.3 * side : 0.3 * Math.sin(u * 4 + i);
        break;
      }
      case 'idea':
        x = 0.05 * side;
        y = TOP + 0.38 + 0.03 * Math.sin(u * 4);
        size = 0.5 * pop * (u < 0.3 ? (Math.floor(u * 20) % 2 ? 0.85 : 1) : 1);
        break;
      case 'dizzy': {
        // round the head, the near one bigger
        const a = u * 4.2 + (i / 3) * Math.PI * 2;
        x = Math.cos(a) * 0.36;
        z = Math.sin(a) * 0.36;
        y = TOP + 0.08 + 0.04 * Math.sin(a * 2);
        size = 0.2 * pop * (1 + 0.25 * Math.sin(a));
        rot = u * 3;
        break;
      }
      case 'sigil': {
        // the symbol glowing past the hand (or over the head), breathing, its glow behind it pulsing
        const big = m.size ?? 0.36;
        const breathe = 1 + 0.06 * Math.sin(u * 5);
        if (m.on !== 'handL' && m.on !== 'handR') y = TOP + 0.34;
        else y = 0;
        z = i === 0 ? -0.01 : 0;
        size = (i === 0 ? big * 2.4 * (1 + 0.15 * Math.sin(u * 7)) : big * breathe) * pop;
        mat.opacity = fade * (i === 0 ? 0.75 : 1);
        rot = i === 0 ? 0 : 0.08 * Math.sin(u * 2);
        break;
      }
      case 'gloom':
        // a curtain of lines from the brow down over the eyes, falling in
        y = TOP - 0.25 - 0.1 * (1 - Math.min(1, u / 0.35));
        z = 0.28;
        size = 0.52;
        mat.opacity = fade * Math.min(1, u / 0.35);
        break;
    }
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    mat.rotation = rot;
  });
}
