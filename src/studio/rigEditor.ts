/**
 * The jointed rig's clip editor: one of Tanek's clips, one of its keys, one joint's three turns and the rig's
 * scalars as sliders. Edits change the clip in the page at once; Copy writes it as `tanekClips.ts` does, to paste
 * into the file. The Studio poses the rig in a plain room at the selected key, or plays the clip through.
 */
import { JOINTS, SCALARS, forget, type ClipDef, type JointId, type KeyPose } from '../anim/clip';
import { TANEK_CLIPS } from '../cast/tanekClips';
import { h } from '../util/dom';

/** One clip as `tanekClips.ts` writes it: the keys spelled out. */
export function clipText(id: string, def: ClipDef): string {
  const num = (n: number) => String(Math.round(n * 1000) / 1000);
  const pose = (p: KeyPose) =>
    Object.entries(p)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}: ${typeof v === 'number' ? num(v) : `[${(v as number[]).map(num).join(', ')}]`}`)
      .join(', ');
  const head = [`dur: ${def.dur}`, def.loop ? 'loop: true' : '', def.hold ? 'hold: true' : '', def.mask ? `mask: '${def.mask}'` : '', def.hits ? `hits: [${def.hits.join(', ')}]` : '']
    .filter(Boolean)
    .join(', ');
  const keys = def.keys.map((k) => `    { t: ${num(k.t)}${k.e ? `, e: '${k.e}'` : ''}, p: { ${pose(k.p)} } },`).join('\n');
  return `const ${id}: ClipDef = {\n  ${head},\n  keys: [\n${keys}\n  ],\n};\n`;
}

export interface RigEditor {
  /** The clip and key being edited. */
  st: { clip: string; key: number; joint: JointId; playing: boolean };
  draw(): void;
}

export function openRigEditor(mount: HTMLElement, onPlay: () => void): RigEditor {
  const st: RigEditor['st'] = { clip: 'c_slash1', key: 0, joint: 'shR', playing: false };
  const sel = (opts: string[], v: string, on: (v: string) => void) => {
    const s = h<HTMLSelectElement>('select', { onchange: () => on(s.value) }, ...opts.map((o) => h('option', { value: o, selected: o === v }, o)));
    return s;
  };
  const slider = (label: string, v: number, min: number, max: number, set: (n: number) => void, def: ClipDef) => {
    const out = h('b', null, v.toFixed(2));
    const r = h<HTMLInputElement>('input', {
      type: 'range',
      min: String(min),
      max: String(max),
      step: '0.01',
      value: String(v),
      oninput: () => {
        set(Number(r.value));
        out.textContent = Number(r.value).toFixed(2);
        forget(def);
      },
    });
    return h('label.slider', null, h('span', null, label), r, out);
  };
  const draw = () => {
    const def = TANEK_CLIPS[st.clip];
    st.key = Math.min(st.key, def.keys.length - 1);
    const key = def.keys[st.key];
    const jv = (key.p[st.joint] as number[] | undefined) ?? [];
    const setAxis = (i: number) => (n: number) => {
      const a = [...((key.p[st.joint] as number[] | undefined) ?? [])];
      while (a.length <= i) a.push(0);
      a[i] = n;
      (key.p as Record<string, unknown>)[st.joint] = a;
    };
    const text = h<HTMLTextAreaElement>('textarea', { readOnly: true, rows: 8 });
    mount.replaceChildren(
      h('h4', null, 'Rig clip editor'),
      h('div.hint', null, `Tanek's ${Object.keys(TANEK_CLIPS).length} clips on the jointed rig. ${def.dur} s${def.loop ? ', loops' : ''}${def.hits ? `, hits at ${def.hits.join(', ')}` : ''}.`),
      h(
        'div.row',
        null,
        sel(Object.keys(TANEK_CLIPS), st.clip, (v) => ((st.clip = v), (st.key = 0), draw())),
        h('button', { onclick: () => ((st.playing = true), onPlay()) }, 'Play'),
        h('button', { onclick: () => ((st.playing = false), draw()) }, 'Hold key'),
      ),
      h('h4', null, 'Key'),
      h('div.row', null, ...def.keys.map((k, i) => h(`button${i === st.key ? '.on' : ''}`, { onclick: () => ((st.key = i), (st.playing = false), draw()) }, k.t.toFixed(2)))),
      h('h4', null, 'Joint'),
      h('div.row', null, sel([...JOINTS], st.joint, (v) => ((st.joint = v as JointId), draw()))),
      ...['x', 'y', 'z'].map((ax, i) => slider(`${st.joint}.${ax}`, jv[i] ?? 0, -Math.PI * 2, Math.PI * 2, setAxis(i), def)),
      h('h4', null, 'Scalars'),
      ...SCALARS.map((sc) => {
        const offset = sc === 'px' || sc === 'py' || sc === 'pz';
        return slider(sc, (key.p[sc] as number | undefined) ?? (sc === 'claws' || sc === 'glow' ? 1 : 0), offset ? -1.5 : 0, offset ? 1.5 : 1, (n) => ((key.p as Record<string, number>)[sc] = n), def);
      }),
      h('h4', null, 'Copy into tanekClips.ts'),
      h(
        'div.row',
        null,
        h('button', {
          onclick: () => {
            text.value = clipText(st.clip, def);
            text.select();
            void navigator.clipboard?.writeText(text.value).catch(() => {});
          },
        }, 'Copy'),
      ),
      text,
      h('div.hint', null, 'Edits live in this page only until you paste them into the file.'),
    );
  };
  return { st, draw };
}
