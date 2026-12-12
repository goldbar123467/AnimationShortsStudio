import { TITLE_LETTER, TITLE_LINE, levelAt, type Caption, type Chapter, type GradeKind, type ShortPlan, type Stamp, type Wipe } from './director';

/**
 * A story short's screen over the picture, drawn into each frame (the player's `FilmParts.overlay`): its tag at the
 * top (a channel's name, if it has one), the opening title, stamps (big words popping in), the captions (a few words at a time
 * in heavy outlined type, the word being said lit, a speaker's name tag over theirs) and the closing card.
 */

const FONT = 'Inter, "DejaVu Sans", sans-serif';
const LIT = '#ffe14a';
const NAVY = '#0b1430';
const ORANGE = '#ff6c0e';

const clamp = (k: number) => Math.max(0, Math.min(1, k));
/** A pop: overshoots a little and settles, over `d` s. */
function pop(u: number, d = 0.16): number {
  const k = clamp(u / d);
  return 1 + Math.sin(k * Math.PI) * 0.18 * (1 - k) + (1 - k) * -0.25;
}

function outlined(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, stroke = '#000000'): void {
  g.lineWidth = size * 0.2;
  g.lineJoin = 'round';
  g.strokeStyle = stroke;
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = size * 0.14;
  g.shadowOffsetY = size * 0.06;
  g.strokeText(text, x, y);
  g.shadowColor = 'transparent';
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

function tag(g: CanvasRenderingContext2D, w: number, h: number, text: string) {
  const px = Math.round(w * 0.028);
  g.font = `900 ${px}px ${FONT}`;
  const tw = g.measureText(text).width;
  const bw = tw + px * 1.6;
  const bh = px * 1.9;
  const x = (w - bw) / 2;
  const y = h * 0.035;
  g.fillStyle = 'rgba(11, 20, 48, 0.72)';
  g.beginPath();
  g.roundRect(x, y, bw, bh, bh / 2);
  g.fill();
  g.strokeStyle = 'rgba(255, 108, 14, 0.9)';
  g.lineWidth = px * 0.14;
  g.stroke();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, y + bh / 2 + px * 0.06);
}

/** The caption on screen at `t`: the last to start, held until the next or a moment past its last word. */
function captionAt(caps: Caption[], t: number): Caption | null {
  let cur: Caption | null = null;
  let next: Caption | null = null;
  for (const c of caps) {
    if (c.at <= t) cur = c;
    else {
      next = c;
      break;
    }
  }
  if (!cur) return null;
  const until = Math.min(next ? next.at : Infinity, cur.end + 0.45);
  return t < until ? cur : null;
}

function drawCaption(g: CanvasRenderingContext2D, c: Caption, w: number, h: number, t: number) {
  const size = Math.round(w * 0.088);
  g.font = `900 ${size}px ${FONT}`;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const words = c.words.map((x) => ({ ...x, text: x.w.toUpperCase() }));
  const space = size * 0.28;
  const max = w * 0.88;
  // wrap into rows
  const rows: (typeof words)[] = [[]];
  let rw = 0;
  for (const x of words) {
    const ww = g.measureText(x.text).width;
    if (rows[rows.length - 1].length && rw + space + ww > max) {
      rows.push([]);
      rw = 0;
    }
    rows[rows.length - 1].push(x);
    rw += (rw ? space : 0) + ww;
  }
  const lineH = size * 1.08;
  const baseY = h * 0.69 - ((rows.length - 1) * lineH) / 2;
  const k = pop(t - c.at, 0.12);
  g.save();
  g.translate(w / 2, baseY);
  g.scale(k, k);
  let lit = -1;
  words.forEach((x, i) => {
    if (x.t <= t) lit = i;
  });
  let idx = 0;
  rows.forEach((row, ri) => {
    const widths = row.map((x) => g.measureText(x.text).width);
    const total = widths.reduce((a, b) => a + b, 0) + space * (row.length - 1);
    let x = -total / 2;
    row.forEach((wd, wi) => {
      const on = idx === lit;
      outlined(g, wd.text, x, ri * lineH, size, on ? LIT : '#ffffff');
      x += widths[wi] + space;
      idx++;
    });
  });
  g.restore();
  // the speaker's name tag over the caption
  if (c.who) {
    const px = Math.round(w * 0.04);
    g.font = `900 ${px}px ${FONT}`;
    const tw = g.measureText(c.who.toUpperCase()).width;
    const bw = tw + px * 1.4;
    const bh = px * 1.6;
    const x = (w - bw) / 2;
    const y = baseY - size * 1.25 - bh;
    g.fillStyle = c.color;
    g.strokeStyle = '#000000';
    g.lineWidth = px * 0.16;
    g.beginPath();
    g.roundRect(x, y, bw, bh, px * 0.4);
    g.fill();
    g.stroke();
    g.fillStyle = NAVY;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(c.who.toUpperCase(), w / 2, y + bh / 2 + px * 0.06);
  }
}

function drawStamp(g: CanvasRenderingContext2D, s: Stamp, w: number, h: number, t: number) {
  const u = t - s.at;
  if (u < 0 || u > s.dur) return;
  const size = Math.round(w * (s.size ?? 0.15));
  const out = clamp((s.dur - u) / 0.18);
  const k = pop(u, 0.18);
  const shake = Math.max(0, 1 - u / 0.35) * size * 0.05;
  g.save();
  g.globalAlpha = out;
  g.translate(w / 2 + Math.sin(u * 70) * shake, h * (s.y ?? 0.3) + Math.cos(u * 63) * shake);
  g.rotate(-0.07);
  g.scale(k, k);
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  outlined(g, s.text, 0, 0, size, s.color ?? LIT);
  g.restore();
}

function drawTitle(g: CanvasRenderingContext2D, plan: ShortPlan, w: number, h: number, t: number) {
  const ti = plan.opening;
  if (!ti) return;
  const u = t - ti.at;
  if (u < 0 || u > ti.dur) return;
  const size = Math.round(w * 0.14);
  const out = clamp((ti.dur - u) / 0.25);
  const lines = ti.text.split('\n');
  // the whole title jolts as the last letter lands
  const landed = (lines.length - 1) * TITLE_LINE + lines[lines.length - 1].length * TITLE_LETTER + 0.12;
  const jolt = Math.max(0, 1 - (u - landed) / 0.3) * (u > landed ? 1 : 0) * size * 0.06;
  g.save();
  g.globalAlpha = out;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.translate(Math.sin(u * 80) * jolt, Math.cos(u * 70) * jolt);
  lines.forEach((line, i) => {
    g.font = `900 ${size}px ${FONT}`;
    // a long line shrinks to fit 90% of the frame's width
    const fit = Math.min(size, Math.floor((size * w * 0.9) / Math.max(1, g.measureText(line).width)));
    g.font = `900 ${fit}px ${FONT}`;
    const y = h * 0.25 + i * size * 1.08;
    const tilt = -0.05 + Math.sin(t * 2.4 + i) * 0.012;
    // each letter drops in from big and see-through, one after another, then the line floats
    const widths = [...line].map((ch) => g.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0);
    let x = -total / 2;
    g.save();
    g.translate(w / 2, y);
    g.rotate(tilt);
    [...line].forEach((ch, j) => {
      const k = clamp((u - i * TITLE_LINE - j * TITLE_LETTER) / 0.14);
      const cx = x + widths[j] / 2;
      x += widths[j];
      if (k <= 0 || ch === ' ') return;
      const e = 1 - Math.pow(1 - k, 3);
      const s = 1 + 1.8 * (1 - e) + (k >= 1 ? 0 : Math.sin(k * Math.PI) * 0.12);
      g.save();
      g.globalAlpha = out * Math.min(1, k * 1.6);
      g.translate(cx, -fit * 0.6 * (1 - e) + Math.sin(t * 5 + j * 0.7) * fit * 0.015 * e);
      g.rotate((1 - e) * (j % 2 ? 0.35 : -0.35));
      g.scale(s, s);
      outlined(g, ch, 0, 0, fit, i === 0 ? '#ffffff' : LIT);
      g.restore();
    });
    g.restore();
  });
  g.restore();
}

/** A pawn's outline, the campaign's mark, `s` tall with its base at (x, y). */
function pawnShape(g: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string) {
  g.fillStyle = fill;
  g.strokeStyle = '#000000';
  g.lineWidth = s * 0.05;
  g.beginPath();
  g.moveTo(x - s * 0.38, y);
  g.lineTo(x + s * 0.38, y);
  g.quadraticCurveTo(x + s * 0.4, y - s * 0.16, x + s * 0.22, y - s * 0.2);
  g.quadraticCurveTo(x + s * 0.14, y - s * 0.45, x + s * 0.12, y - s * 0.58);
  g.lineTo(x + s * 0.22, y - s * 0.6);
  g.quadraticCurveTo(x + s * 0.22, y - s * 0.66, x + s * 0.12, y - s * 0.68);
  g.arc(x, y - s * 0.8, s * 0.17, Math.PI * 0.32, Math.PI * 0.68, true);
  g.quadraticCurveTo(x - s * 0.22, y - s * 0.66, x - s * 0.22, y - s * 0.6);
  g.lineTo(x - s * 0.12, y - s * 0.58);
  g.quadraticCurveTo(x - s * 0.14, y - s * 0.45, x - s * 0.22, y - s * 0.2);
  g.quadraticCurveTo(x - s * 0.4, y - s * 0.16, x - s * 0.38, y);
  g.closePath();
  g.fill();
  g.stroke();
}

function drawCard(g: CanvasRenderingContext2D, plan: ShortPlan, w: number, h: number, t: number) {
  const c = plan.card;
  if (!c || t < c.at) return;
  const u = t - c.at;
  const k = clamp(u / 0.45);
  g.save();
  g.globalAlpha = k * 0.92;
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0b1430');
  grad.addColorStop(0.55, '#13245c');
  grad.addColorStop(1, '#0b1430');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = k;
  // a soft orange glow behind the mark
  const glow = g.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.3, w * 0.5);
  glow.addColorStop(0, 'rgba(255,108,14,0.45)');
  glow.addColorStop(1, 'rgba(255,108,14,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  // the rank track (`ladder`): 8 steps, the pawn climbing to the top; the words move up without it
  const ladder = !!c.ladder;
  const steps = ladder ? 8 : 0;
  const top = h * 0.12;
  const bottom = h * 0.44;
  const climb = clamp((u - 0.3) / 1.6);
  for (let i = 0; i < steps; i++) {
    const y = bottom - (i / (steps - 1)) * (bottom - top);
    const done = i / (steps - 1) <= climb + 1e-6;
    g.fillStyle = done ? ORANGE : 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.roundRect(w * 0.3, y - h * 0.012, w * 0.4, h * 0.024, h * 0.012);
    g.fill();
    g.font = `900 ${Math.round(w * 0.032)}px ${FONT}`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillStyle = done ? '#ffffff' : 'rgba(255,255,255,0.5)';
    g.fillText(String(i + 1), w * 0.27, y);
  }
  const py = bottom - climb * (bottom - top);
  if (ladder) pawnShape(g, w / 2, py - h * 0.016, w * 0.16, '#fbf8ef');
  const wordsY = ladder ? 0.55 : 0.38;
  // the words
  const size = Math.round(w * 0.1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${size}px ${FONT}`;
  const tk = pop(u - 0.2, 0.2);
  c.title.split('\n').forEach((line, i) => {
    g.save();
    g.translate(w / 2, h * wordsY + i * size * 1.05);
    g.scale(tk, tk);
    outlined(g, line, 0, 0, size, i === 0 ? '#ffffff' : LIT);
    g.restore();
  });
  const sub = Math.round(w * 0.05);
  g.font = `800 ${sub}px ${FONT}`;
  g.fillStyle = '#dce4f6';
  g.fillText(c.sub, w / 2, h * wordsY + size * (c.title.split('\n').length + 0.3));
  // the way there, as a button
  if (!c.foot) {
    g.restore();
    return;
  }
  const fpx = Math.round(w * 0.042);
  g.font = `900 ${fpx}px ${FONT}`;
  const fw = g.measureText(c.foot).width + fpx * 2;
  const fh = fpx * 2.2;
  const fy = h * 0.82;
  g.fillStyle = ORANGE;
  g.beginPath();
  g.roundRect((w - fw) / 2, fy, fw, fh, fh / 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillText(c.foot, w / 2, fy + fh / 2 + fpx * 0.05);
  g.restore();
}

/** A boss's health bar under the tag: its name, BOSS, and a red bar that drains as it loses. */
function drawBoss(g: CanvasRenderingContext2D, plan: ShortPlan, w: number, h: number, t: number) {
  const b = plan.boss;
  if (!b || t < b.from || t > b.until) return;
  const k = clamp(Math.min((t - b.from) / 0.3, (b.until - t) / 0.3));
  const hp = clamp(levelAt(plan.cues.bossHp, t, 0.35));
  const bw = w * 0.82;
  const bh = h * 0.026;
  const x = (w - bw) / 2;
  const y = h * 0.115;
  g.save();
  g.globalAlpha = k;
  const px = Math.round(w * 0.042);
  g.font = `900 ${px}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  outlined(g, b.name, w / 2, y - px * 0.25, px, '#ffffff');
  g.fillStyle = 'rgba(10, 10, 16, 0.85)';
  g.fillRect(x - 4, y - 4, bw + 8, bh + 8);
  g.fillStyle = '#4a0d12';
  g.fillRect(x, y, bw, bh);
  const fill = g.createLinearGradient(0, y, 0, y + bh);
  fill.addColorStop(0, '#ff5a5a');
  fill.addColorStop(1, '#c4161c');
  g.fillStyle = fill;
  g.fillRect(x, y, bw * hp, bh);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  g.strokeRect(x - 4, y - 4, bw + 8, bh + 8);
  g.font = `900 ${Math.round(px * 0.72)}px ${FONT}`;
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText(`${Math.round(hp * 100)} / 100`, w / 2, y + bh / 2 + 1);
  g.restore();
}

/** Everything over the picture at `t`. */
/**
 * An old film over the picture already drawn: its colour taken out (the composite's `saturation` with a grey), a
 * warm tint, a dark edge, a flicker, dust and scratches that change every frame (from `t`, so a seek draws the same).
 */
function drawOldFilm(g: CanvasRenderingContext2D, w: number, h: number, t: number, a: number): void {
  g.save();
  g.globalAlpha = a;
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = '#808080';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = 'rgb(255, 240, 214)';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  const edge = g.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.72);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.7)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  const frame = Math.floor(t * 24);
  const rnd = (k: number) => {
    const x = Math.sin(frame * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  g.fillStyle = `rgba(255,248,230,${0.05 + 0.06 * rnd(1)})`;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = rnd(i + 10) > 0.5 ? 'rgba(20,16,10,0.55)' : 'rgba(255,250,235,0.5)';
    const r = 1 + rnd(i + 40) * 3.5;
    g.beginPath();
    g.arc(rnd(i + 20) * w, rnd(i + 30) * h, r * (w / 720), 0, Math.PI * 2);
    g.fill();
  }
  if (rnd(99) > 0.55) {
    g.strokeStyle = 'rgba(255,250,235,0.35)';
    g.lineWidth = 1.5 * (w / 720);
    const x = rnd(98) * w;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + (rnd(97) - 0.5) * 20, h);
    g.stroke();
  }
  g.restore();
}

/**
 * A wipe over a cut, by its time alone: closing until the cut, opening after it. An iris is the frame going black round
 * a shrinking circle (on the middle of the picture); a swipe is a slanted panel crossing from left to right.
 */
function drawWipe(g: CanvasRenderingContext2D, wipe: Wipe, w: number, h: number, t: number): void {
  const half = wipe.dur / 2;
  const u = (t - (wipe.at - half)) / wipe.dur;
  if (u <= 0 || u >= 1) return;
  // 0 → 1 → 0 across it: how covered the picture is, eased in and out
  const cover = u < 0.5 ? u * 2 : (1 - u) * 2;
  const k = cover * cover * (3 - 2 * cover);
  g.save();
  g.fillStyle = wipe.color;
  if (wipe.kind === 'iris') {
    const r = Math.hypot(w, h) * 0.55 * (1 - k);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.arc(w / 2, h * 0.42, Math.max(0, r), 0, Math.PI * 2, true);
    g.fill('evenodd');
  } else {
    // the panel's leading edge runs across while closing, its trailing edge after the cut
    const slant = w * 0.35;
    const lead = u < 0.5 ? -slant + (w + slant * 2) * k : w + slant;
    const trail = u < 0.5 ? -slant * 2 : -slant + (w + slant * 2) * (1 - k);
    g.beginPath();
    g.moveTo(trail, 0);
    g.lineTo(lead + slant, 0);
    g.lineTo(lead, h);
    g.lineTo(trail - slant, h);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** Each grade as layers over the picture: a blend mode, a color, how strong. */
const GRADES: Record<GradeKind, [GlobalCompositeOperation, string, number][]> = {
  none: [],
  warm: [['soft-light', '#ffa040', 0.5], ['screen', '#ff9a50', 0.05]],
  cool: [['soft-light', '#3f7aff', 0.5]],
  night: [['multiply', '#7080c8', 0.45], ['soft-light', '#20307a', 0.35]],
  dream: [['soft-light', '#d070ff', 0.45], ['screen', '#ffd0f4', 0.16]],
  gloom: [['saturation', '#808080', 0.6], ['multiply', '#7a80a0', 0.35]],
  hot: [['soft-light', '#ff3a1a', 0.55], ['multiply', '#ffb0a0', 0.15]],
  gold: [['soft-light', '#ffc840', 0.5], ['screen', '#ffe0a0', 0.1]],
};

function layers(g: CanvasRenderingContext2D, w: number, h: number, kind: GradeKind, a: number) {
  for (const [op, color, k] of GRADES[kind]) {
    g.globalCompositeOperation = op;
    g.globalAlpha = k * a;
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
  }
}

/** The grade at `t`, crossfading from the one before. */
function drawGrade(g: CanvasRenderingContext2D, plan: ShortPlan, w: number, h: number, t: number) {
  const ts = plan.tints ?? [];
  let i = -1;
  for (let j = 0; j < ts.length; j++) if (ts[j].at <= t) i = j;
  if (i < 0) return;
  const now = ts[i];
  const k = clamp((t - now.at) / Math.max(1e-3, now.fade));
  g.save();
  if (k < 1 && i > 0) layers(g, w, h, ts[i - 1].kind, 1 - k);
  layers(g, w, h, now.kind, k);
  g.restore();
}

/** The corners darkened, drawing the eye to the middle. */
function drawVignette(g: CanvasRenderingContext2D, w: number, h: number, v: number) {
  if (v <= 0) return;
  const r = Math.hypot(w, h) / 2;
  const gr = g.createRadialGradient(w / 2, h * 0.45, r * 0.45, w / 2, h * 0.45, r * 1.05);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, `rgba(0,0,0,${v})`);
  g.save();
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** A seeded share in [0, 1) for the i-th line of a frame's set of them. */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Thin wedges in from the edges toward a clear middle: `n` of them, redrawn every other frame. */
function focusLines(g: CanvasRenderingContext2D, w: number, h: number, seed: number, n: number, color: string, a: number, thick: number, clear: number) {
  const cx = w / 2;
  const cy = h * 0.42;
  const R = Math.hypot(w, h) * 0.6;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const ang = rnd(i, seed) * Math.PI * 2;
    const inner = clear * (1 + rnd(i, seed + 1) * 0.7);
    const half = (0.003 + rnd(i, seed + 2) * 0.012) * thick;
    const ex = Math.cos(ang);
    const ey = Math.sin(ang);
    // an ellipse's clear middle: wider than tall on a tall frame looks round
    const ix = cx + ex * inner * w * 0.55;
    const iy = cy + ey * inner * h * 0.4;
    g.beginPath();
    g.moveTo(ix, iy);
    g.lineTo(cx + Math.cos(ang - half) * R, cy + Math.sin(ang - half) * R);
    g.lineTo(cx + Math.cos(ang + half) * R, cy + Math.sin(ang + half) * R);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawSpeed(g: CanvasRenderingContext2D, plan: ShortPlan, w: number, h: number, t: number) {
  for (const sp of plan.speeds ?? []) {
    if (t < sp.from || t > sp.until) continue;
    const a = Math.min(1, (t - sp.from) / 0.15, (sp.until - t) / 0.15);
    focusLines(g, w, h, Math.floor(t * 15), 90, sp.color, 0.75 * a, 1, 0.62);
  }
}

function drawImpact(g: CanvasRenderingContext2D, plan: ShortPlan, w: number, h: number, t: number) {
  for (const im of plan.impacts ?? []) {
    const u = t - im.at;
    if (u < 0 || u > im.dur) continue;
    // a white frame, gone in a few frames
    const flash = Math.max(0, 1 - u / 0.09);
    if (flash > 0) {
      g.save();
      g.globalAlpha = 0.85 * flash;
      g.fillStyle = im.color;
      g.fillRect(0, 0, w, h);
      g.restore();
    }
    // black focus lines with white between, closing in, then thinning out
    const k = u / im.dur;
    const a = Math.min(1, (1 - k) / 0.4);
    focusLines(g, w, h, Math.floor(im.at * 100) + Math.floor(u * 15), 60, '#ffffff', 0.9 * a, 2.2, 0.5 - 0.1 * k);
    focusLines(g, w, h, Math.floor(im.at * 100) + 7 + Math.floor(u * 15), 70, '#0b0d14', 0.85 * a, 1.6, 0.52 - 0.1 * k);
  }
}

/** A chapter's card: the picture darkened, a small spaced line with rules either side, the name big under it. */
function drawChapter(g: CanvasRenderingContext2D, c: Chapter, w: number, h: number, t: number) {
  const u = t - c.at;
  if (u < 0 || u > c.dur) return;
  const a = clamp(Math.min(u / 0.35, (c.dur - u) / 0.35));
  g.save();
  // the picture held back behind a band of dark
  const band = g.createLinearGradient(0, h * 0.3, 0, h * 0.7);
  band.addColorStop(0, 'rgba(5,6,12,0)');
  band.addColorStop(0.3, 'rgba(5,6,12,0.8)');
  band.addColorStop(0.7, 'rgba(5,6,12,0.8)');
  band.addColorStop(1, 'rgba(5,6,12,0)');
  g.globalAlpha = a;
  g.fillStyle = 'rgba(5,6,12,0.25)';
  g.fillRect(0, 0, w, h);
  g.fillStyle = band;
  g.fillRect(0, h * 0.3, w, h * 0.4);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const small = Math.round(w * 0.04);
  const rise = (1 - clamp(u / 0.5)) * h * 0.02;
  g.font = `800 ${small}px ${FONT}`;
  // letters spread apart as it comes in
  const spaced = [...c.num.toUpperCase()].join('\u2009'.repeat(1 + Math.round(clamp(u / 0.6) * 2)));
  g.fillStyle = c.color;
  g.fillText(spaced, w / 2, h * 0.445 + rise);
  const tw = g.measureText(spaced).width;
  g.fillRect(w / 2 - tw / 2 - w * 0.16, h * 0.445 + rise - 1.5, w * 0.12, 3);
  g.fillRect(w / 2 + tw / 2 + w * 0.04, h * 0.445 + rise - 1.5, w * 0.12, 3);
  const big = Math.round(w * 0.1);
  g.font = `900 ${big}px ${FONT}`;
  const fit = Math.min(big, Math.floor((big * w * 0.88) / Math.max(1, g.measureText(c.name).width)));
  g.font = `900 ${fit}px ${FONT}`;
  outlined(g, c.name, w / 2, h * 0.515 + rise * 1.6, fit, '#ffffff');
  g.restore();
}

export function drawShort(plan: ShortPlan, g: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  // the picture's finish: its grade, its corners, then the speed lines and hits over it
  drawGrade(g, plan, w, h, t);
  drawVignette(g, w, h, plan.vignette ?? 0);
  drawSpeed(g, plan, w, h, t);
  drawImpact(g, plan, w, h, t);
  // a flashback's old film goes under the words (they stay in colour), easing in and out over a fifth of a second
  for (const r of plan.grades ?? []) {
    const a = Math.min(1, (t - r.from) / 0.2, (r.until - t) / 0.2);
    if (a > 0) drawOldFilm(g, w, h, t, a);
  }
  // wipes go over the picture and under the words
  for (const wp of plan.wipes ?? []) drawWipe(g, wp, w, h, t);
  for (const c of plan.chapters ?? []) drawChapter(g, c, w, h, t);
  g.save();
  drawTitle(g, plan, w, h, t);
  drawBoss(g, plan, w, h, t);
  for (const s of plan.stamps) drawStamp(g, s, w, h, t);
  const carded = plan.card && t >= plan.card.at;
  if (!carded) {
    const c = captionAt(plan.captions, t);
    if (c) drawCaption(g, c, w, h, t);
  }
  // the card says what its narration says: no captions over it
  drawCard(g, plan, w, h, t);
  if (plan.tag) tag(g, w, h, plan.tag);
  g.restore();
}
