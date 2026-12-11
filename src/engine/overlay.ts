/**
 * What is drawn over a film's frame: letterbox bars, the title card, the line being typed with its speaker's name,
 * fades to and from black, and the closing card. One canvas draws it for the Studio and for the recorder alike, so a
 * render shows exactly what the Studio showed. The layout follows the frame's shape: a vertical Short keeps its text
 * above the bottom fifth and clear of the right edge, where phone apps put their own buttons.
 */

export interface OverlayState {
  /** The bars' share in, 0–1 (0 when the film has none). */
  bars: number;
  title: { text: string; a: number } | null;
  /** The line: the text typed so far, and all of it (`full`, so a caption lays out where it will end). */
  line: { who: string; gold: boolean; text: string; comms: boolean; full?: string } | null;
  end: { text: string; a: number } | null;
  /** How black the screen is, 0–1. */
  black: number;
  /** How the line shows. */
  captions?: 'box' | 'bold';
}

export const FONT = "'Pixelify Sans', 'Trebuchet MS', system-ui, sans-serif";

/** Words into lines no wider than `max` on `ctx`. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Where a frame keeps its text, as shares of its size. */
export function layoutOf(w: number, h: number): { tall: boolean; unit: number; barH: number; boxW: number; boxBottom: number; titleY: number; titleX: number } {
  const tall = h > w * 1.2;
  // a unit that reads the same on every shape: the short side's 1/720
  const unit = Math.min(w, h) / 720;
  return {
    tall,
    unit,
    barH: h * 0.11,
    boxW: tall ? w * 0.8 : Math.min(900 * unit * (w / h > 2 ? 1.2 : 1), w * 0.84),
    // a Short's captions sit over its lower third, above the app's own text
    boxBottom: tall ? h * 0.27 : h * 0.13,
    titleY: tall ? h * 0.1 : h * 0.15,
    titleX: tall ? w * 0.08 : w * 0.05,
  };
}

/** Draw the overlay over a frame already on `ctx` (w × h). */
export function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, o: OverlayState, font = FONT): void {
  const L = layoutOf(w, h);
  const px = (n: number) => Math.round(n * L.unit * (L.tall ? 1.15 : 1));
  if (o.bars > 0) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, -L.barH + o.bars * L.barH, w, L.barH);
    ctx.fillRect(0, h - o.bars * L.barH, w, L.barH);
  }
  if (o.title && o.title.a > 0) {
    ctx.globalAlpha = o.title.a;
    ctx.font = `${px(40)}px ${font}`;
    ctx.fillStyle = '#e8f4ff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = px(10);
    ctx.textBaseline = 'top';
    for (const [i, l] of wrap(ctx, o.title.text, w - L.titleX * 2).entries()) ctx.fillText(l, L.titleX, L.titleY + i * px(46));
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  if (o.line && o.captions === 'bold') {
    // large outlined words, centered over the lower third, the speaker's name small over them
    const size = px(L.tall ? 34 : 30);
    const body = `600 ${o.line.comms ? 'italic ' : ''}${size}px ${font}`;
    ctx.font = body;
    const max = L.tall ? w * 0.82 : Math.min(w * 0.7, 1000 * L.unit);
    // wrap the whole line, so words don't jump from row to row as it types
    const full = wrap(ctx, o.line.full ?? o.line.text, max);
    let left = o.line.text.length;
    const rows = full.map((r) => {
      const shown = r.slice(0, Math.max(0, left));
      left -= r.length + 1;
      return shown;
    });
    const lh = size * 1.18;
    const by = h - L.boxBottom - full.length * lh;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    if (o.line.who) {
      ctx.font = `600 ${px(15)}px ${font}`;
      ctx.lineWidth = px(4);
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(o.line.who.toUpperCase(), w / 2, by - px(24));
      ctx.fillStyle = o.line.gold ? '#ffd27a' : '#8ff4ff';
      ctx.fillText(o.line.who.toUpperCase(), w / 2, by - px(24));
    }
    ctx.font = body;
    ctx.lineWidth = Math.max(3, size * 0.2);
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.fillStyle = '#ffffff';
    rows.forEach((r, i) => {
      if (!r) return;
      // centered as the full row is, so the text grows from where it will end up
      const x = w / 2 - ctx.measureText(full[i]).width / 2 + ctx.measureText(r).width / 2;
      ctx.strokeText(r, x, by + i * lh);
      ctx.fillText(r, x, by + i * lh);
    });
    ctx.textAlign = 'left';
  } else if (o.line) {
    const bw = L.boxW;
    const bx = (w - bw) / 2;
    const body = `${o.line.comms ? 'italic ' : ''}${px(21)}px ${font}`;
    ctx.font = body;
    const lines = wrap(ctx, o.line.text, bw - px(36));
    const bh = px(48) + lines.length * px(30);
    const by = h - L.boxBottom - bh;
    ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
    ctx.strokeStyle = 'rgba(143, 244, 255, 0.35)';
    ctx.lineWidth = px(2);
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, px(6));
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'top';
    if (o.line.who) {
      ctx.font = `${px(14)}px ${font}`;
      ctx.fillStyle = o.line.gold ? '#ffd27a' : '#8ff4ff';
      ctx.fillText(o.line.who.toUpperCase(), bx + px(18), by + px(12));
    }
    ctx.font = body;
    ctx.fillStyle = '#f2f6fb';
    lines.forEach((l, i) => ctx.fillText(l, bx + px(18), by + px(36) + i * px(30)));
  }
  if (o.black > 0) {
    ctx.fillStyle = `rgba(0,0,0,${o.black})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (o.end && o.end.a > 0) {
    ctx.globalAlpha = o.end.a;
    ctx.font = `${px(24)}px ${font}`;
    ctx.fillStyle = '#e8f4ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    wrap(ctx, o.end.text, Math.min(px(760), w * 0.86)).forEach((l, i, a) => ctx.fillText(l, w / 2, h / 2 + (i - (a.length - 1) / 2) * px(34)));
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}
