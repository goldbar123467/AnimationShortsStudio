/**
 * The move editor: one move of `moves.ts` (a person's gestures and attacks) on a
 * person in a plain room. A scrubber holds them at any point of the move; its
 * keys are buttons; each channel of the selected key has a slider and a box
 * saying whether the key sets it. Edits change the move in the page at once
 * (Play shows it); Copy puts it, as `moves.ts` writes it, on the clipboard and
 * in the box below to paste into the file.
 */
import { CHANNELS, CHANNEL_INFO, EASES, MOVES, isMove, moveText, type Channel, type Ease, type Key, type MoveDef } from '../cast/moves';

export interface PoseEditorCtx {
  st: { move: string; scrub: number | null };
  holdAt(id: string, u: number): void;
  release(): void;
  play(id: string): void;
  moves(): string[];
}

const css = `
.pose-ed { font: 12px ui-monospace, monospace; }
.pose-ed h4 { margin: 8px 0 4px; font: 600 12px system-ui; color: #ffd24a; text-transform: uppercase; letter-spacing: .04em; }
.pose-ed .row { display: flex; align-items: center; gap: 6px; margin: 3px 0; flex-wrap: wrap; }
.pose-ed input[type=range] { flex: 1; min-width: 0; }
.pose-ed input[type=number] { width: 62px; background: #0a0e14; border: 1px solid #364456; border-radius: 3px; }
.pose-ed select { max-width: 170px; }
.pose-ed button.on { background: #ffd24a; color: #111; }
.pose-ed .ch { display: grid; grid-template-columns: 18px 34px 1fr 42px; align-items: center; gap: 4px; margin: 2px 0; }
.pose-ed .ch.off { opacity: .45; }
.pose-ed .val { text-align: right; }
.pose-ed textarea { width: 100%; height: 120px; background: #0a0e14; color: #bfe8ff; border: 1px solid #364456; font: 11px ui-monospace, monospace; }
.pose-ed .hint { color: #8796a8; font-size: 11px; }
`;

const r2 = (v: number) => Math.round(v * 100) / 100;

export function openMoveEditor(ctx: PoseEditorCtx, mount: HTMLElement): { show(on: boolean): void; refresh(): void } {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  const panel = document.createElement('div');
  panel.className = 'pose-ed';
  panel.style.display = 'none';
  mount.append(panel);
  // the panel's keys are its own, not the Studio's
  panel.addEventListener('keydown', (e) => e.stopPropagation());

  let key = 0;
  let u = 0;
  const def = (): MoveDef | null => (isMove(ctx.st.move) ? MOVES[ctx.st.move] : null);
  const hold = () => ctx.holdAt(ctx.st.move, u);

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
    const n = Object.assign(document.createElement(tag), attrs);
    n.append(...kids);
    return n;
  };
  const num = (value: number, step: number, set: (v: number) => void) => {
    const i = el('input', { type: 'number', step: String(step), value: String(r2(value)) });
    i.addEventListener('change', () => {
      const v = Number(i.value);
      if (Number.isFinite(v)) set(v);
    });
    return i;
  };
  const button = (text: string, onClick: () => void, on = false) => {
    const b = el('button', { textContent: text });
    if (on) b.classList.add('on');
    b.addEventListener('click', onClick);
    return b;
  };

  const draw = () => {
    panel.replaceChildren();
    const ids = ctx.moves();
    const pick = el('select');
    for (const id of ids) pick.append(el('option', { value: id, textContent: id, selected: id === ctx.st.move }));
    pick.addEventListener('change', () => {
      ctx.st.move = pick.value;
      key = 0;
      u = 0;
      hold();
      draw();
    });
    panel.append(el('h4', { textContent: 'Move editor' }), el('div', { className: 'row' }, 'move', pick, button('Play', () => ctx.play(ctx.st.move)), button('Hold', hold)));
    const d = def();
    if (!d) {
      panel.append(el('div', { className: 'hint', textContent: 'Drawn in code (Model.ts): play only.' }));
      return;
    }
    panel.append(
      el('div', { className: 'row' }, 'hit', num(d.hit, 0.01, (v) => ((d.hit = v), draw())), 'dur', num(d.dur ?? 0, 0.01, (v) => ((d.dur = v > 0 ? v : undefined), draw()))),
      el('div', { className: 'row' }, 'trail', num(d.trail?.[0] ?? 0, 0.05, (v) => ((d.trail = [v, d.trail?.[1] ?? 1]), draw())), num(d.trail?.[1] ?? 0, 0.05, (v) => ((d.trail = [d.trail?.[0] ?? 0, v]), draw())), button(d.melee ? 'melee' : 'shot', () => ((d.melee = !d.melee || undefined), draw()), !!d.melee)),
    );
    // the scrubber: where the person is held, in the move's own time
    const scrub = el('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(u) });
    const at = el('span', { className: 'val', textContent: u.toFixed(2) });
    scrub.addEventListener('input', () => {
      u = Number(scrub.value);
      at.textContent = u.toFixed(2);
      hold();
    });
    panel.append(el('h4', { textContent: 'Scrub' }), el('div', { className: 'row' }, scrub, at));
    // the keys
    const keys = el('div', { className: 'row' });
    d.keys.forEach((k, i) =>
      keys.append(
        button(k.t.toFixed(2), () => {
          key = i;
          u = k.t;
          hold();
          draw();
        }, i === key),
      ),
    );
    keys.append(
      button('+', () => {
        const k: Key = { t: r2(u), p: {} };
        d.keys.push(k);
        d.keys.sort((a, b) => a.t - b.t);
        key = d.keys.indexOf(k);
        draw();
      }),
      button('−', () => {
        if (d.keys.length <= 1) return;
        d.keys.splice(key, 1);
        key = Math.min(key, d.keys.length - 1);
        hold();
        draw();
      }),
    );
    panel.append(el('h4', { textContent: 'Keys (+ adds one at the scrubber)' }), keys);
    const k = d.keys[Math.min(key, d.keys.length - 1)];
    const ease = el('select');
    for (const e of EASES) ease.append(el('option', { value: e, textContent: e, selected: (k.e ?? 'inOut') === e }));
    ease.addEventListener('change', () => {
      k.e = ease.value === 'inOut' ? undefined : (ease.value as Ease);
      hold();
    });
    panel.append(
      el('div', { className: 'row' }, 't', num(k.t, 0.01, (v) => {
        k.t = Math.max(0, Math.min(1, v));
        d.keys.sort((a, b) => a.t - b.t);
        key = d.keys.indexOf(k);
        u = k.t;
        hold();
        draw();
      }), 'ease in', ease),
    );
    // a slider per channel; the box says whether this key sets it
    for (const c of CHANNELS) panel.append(channelRow(k, c));
    // Copy
    const out = el('textarea', { readOnly: true });
    panel.append(
      el('h4', { textContent: 'Copy into moves.ts' }),
      el('div', { className: 'row' }, button('Copy', () => {
        out.value = moveText(ctx.st.move, d);
        out.select();
        void navigator.clipboard?.writeText(out.value).catch(() => {});
      })),
      out,
      el('div', { className: 'hint', textContent: 'Edits live in this page only.' }),
    );
  };

  const channelRow = (k: Key, c: Channel): HTMLElement => {
    const info = CHANNEL_INFO[c];
    const set = k.p[c] !== undefined;
    const row = el('div', { className: `ch${set ? '' : ' off'}`, title: info.label });
    const box = el('input', { type: 'checkbox', checked: set });
    const val = el('span', { className: 'val', textContent: set ? String(r2(k.p[c]!)) : '—' });
    const slide = el('input', { type: 'range', min: String(info.min), max: String(info.max), step: '0.01', value: String(k.p[c] ?? 0) });
    box.addEventListener('change', () => {
      if (box.checked) k.p[c] = Number(slide.value);
      else delete k.p[c];
      hold();
      draw();
    });
    slide.addEventListener('input', () => {
      k.p[c] = Number(slide.value);
      box.checked = true;
      row.classList.remove('off');
      val.textContent = String(r2(k.p[c]!));
      hold();
    });
    row.append(box, el('span', { textContent: c }), slide, val);
    return row;
  };

  return {
    show(open: boolean) {
      panel.style.display = open ? '' : 'none';
      if (open) {
        u = ctx.st.scrub ?? 0;
        hold();
        draw();
      } else ctx.release();
    },
    refresh() {
      if (panel.style.display === 'none') return;
      key = 0;
      u = 0;
      hold();
      draw();
    },
  };
}
