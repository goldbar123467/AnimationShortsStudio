/**
 * The Studio's timeline: a ruler in seconds, then a track each for the shots, the lines, every actor's gestures,
 * the effects and sounds, and the score; slow-motion stretches shaded. Click or drag anywhere to seek.
 */
import type { FilmDef } from '../engine/define';
import { lineTime } from '../engine/script';
import { MOVES } from '../cast/moves';
import { TANEK_CLIPS } from '../cast/tanekClips';
import { h } from '../util/dom';

/** What a story short's plan holds that the timeline shows (`src/shorts/director.ts` ShortPlan). */
interface ShortTracks {
  captions: { at: number; end: number; who: string; words: { w: string }[] }[];
  acts: Record<string, { t: number; v: string }[]>;
  faces: Record<string, { t: number; v: string }[]>;
  stamps: { at: number; text: string }[];
  sounds: { at: number; name: string }[];
  music: { at: number; track: string }[];
}

export interface Timeline {
  el: HTMLElement;
  setTime(t: number): void;
}

const hue = (i: number) => `hsl(${(i * 47) % 360} 42% 30%)`;

export function timeline(def: FilmDef, seek: (t: number) => void): Timeline {
  const S = def.script;
  const pct = (t: number) => `${(Math.max(0, Math.min(S.dur, t)) / S.dur) * 100}%`;
  const head = h('div.head');
  const lane = () => h('div.lane');
  const track = (name: string, fill: (l: HTMLElement) => void) => {
    const l = lane();
    fill(l);
    return h('div.track', null, h('div.name', { title: name }, name), l);
  };

  const ruler = lane();
  const step = S.dur > 120 ? 10 : S.dur > 40 ? 5 : 1;
  for (let t = 0; t <= S.dur + 1e-6; t += step) {
    ruler.append(h('i', { style: { left: pct(t) } }));
    if (t % (step * (S.dur > 40 ? 1 : 2)) === 0) ruler.append(h('span', { style: { left: pct(t) } }, `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`));
  }
  const rows: HTMLElement[] = [h('div.track.ruler-row', { style: { height: '16px' } }, h('div.name'), ruler)];
  rows.push(
    track('shots', (l) =>
      S.shots.forEach((s, i) => {
        const to = S.shots[i + 1]?.at ?? S.dur;
        l.append(h('div.seg', { title: `${s.name}  ${s.at.toFixed(2)}–${to.toFixed(2)} s${s.set ? `  on ${s.set}` : ''}`, style: { left: pct(s.at), width: `calc(${pct(to - s.at)} - 1px)`, background: hue(i) } }, s.name.split(' ')[0]));
      }),
    ),
  );
  // a story short keeps its captions, acts, sounds, stamps and music in its plan
  const plan = (def as { short?: { planned: ShortTracks } }).short?.planned;
  if (plan) {
    rows.push(
      track('captions', (l) =>
        plan.captions.forEach((c) => {
          const text = c.words.map((w) => w.w).join(' ');
          l.append(h('div.seg', { title: `${c.who ? `${c.who}: ` : ''}${text}  (${c.at.toFixed(2)}–${c.end.toFixed(2)} s)`, style: { left: pct(c.at), width: pct(Math.max(0.05, c.end - c.at)), background: c.who ? '#1e4a58' : '#2a3442' } }, text));
        }),
      ),
    );
    for (const [id, keys] of Object.entries(plan.acts)) {
      if (keys.length < 2 && !(plan.faces[id]?.length > 1)) continue;
      rows.push(
        track(id, (l) => {
          keys.forEach((k, i) => {
            const to = keys[i + 1]?.t ?? S.dur;
            l.append(h('div.seg', { title: `${id}: ${k.v}  ${k.t.toFixed(2)} s`, style: { left: pct(k.t), width: pct(Math.max(0.05, to - k.t)), background: '#3a3458' } }, k.v));
          });
          for (const f of plan.faces[id] ?? []) l.append(h('div.mark', { title: `${id} looks ${f.v} at ${f.t.toFixed(2)} s`, style: { left: pct(f.t), background: '#ff9ac8', top: '12px', bottom: '1px', width: '2px' } }));
        }),
      );
    }
    rows.push(
      track('stamps · sfx', (l) => {
        for (const st of plan.stamps) l.append(h('div.mark', { title: `stamp ${st.text}  ${st.at.toFixed(2)} s`, style: { left: pct(st.at), background: '#ffd24a' } }));
        for (const c of plan.sounds) l.append(h('div.mark', { title: `sfx ${c.name}  ${c.at.toFixed(2)} s`, style: { left: pct(c.at), background: '#7affc0', top: '9px' } }));
      }),
    );
    rows.push(track('music', (l) => plan.music.forEach((c, i) => l.append(h('div.seg', { title: `${c.track} from ${c.at.toFixed(2)} s`, style: { left: pct(c.at), width: pct((plan.music[i + 1]?.at ?? S.dur) - c.at), background: c.track === 'none' ? '#1c2430' : '#4a2a58' } }, c.track)))));
  }
  if (!plan) rows.push(
    track('lines', (l) =>
      S.lines.forEach((c) => {
        const text = def.lines?.[c.id]?.text ?? '';
        const dur = c.dur ?? lineTime(text);
        const who = def.lines?.[c.id]?.by ?? '';
        l.append(h('div.seg', { title: `${who}: ${text.split('|').join('')}  (${c.at.toFixed(2)} s, ${dur.toFixed(1)} s)`, style: { left: pct(c.at), width: pct(dur), background: '#1e4a58' } }, who));
      }),
    ),
  );
  for (const a of plan ? [] : S.actors) {
    if (!a.clips.length && !a.fall) continue;
    const rig = !a.prop && 'rig' in (def.cast[a.cast ?? a.id] ?? {});
    rows.push(
      track(a.id, (l) => {
        for (const c of a.clips) {
          const dur = c.dur ?? (rig ? TANEK_CLIPS[c.clip]?.dur : MOVES[c.clip]?.dur) ?? 0.5;
          l.append(h('div.seg', { title: `${a.id}: ${c.clip}  ${c.t.toFixed(2)} s, ${dur.toFixed(2)} s`, style: { left: pct(c.t), width: pct(dur), background: '#3a3458' } }, c.clip.replace(/^cs_/, '')));
        }
        if (a.fall) l.append(h('div.mark', { title: `${a.id} falls at ${a.fall.t}`, style: { left: pct(a.fall.t), background: '#ff5a5a' } }));
      }),
    );
  }
  if (!plan) rows.push(
    track('fx · sfx', (l) => {
      for (const f of S.fx) l.append(h('div.mark', { title: `fx ${f.kind}${f.actor ? ` at ${f.actor}` : ''}  ${f.at.toFixed(2)} s`, style: { left: pct(f.at), background: '#ffd24a' } }));
      for (const f of S.sfx) l.append(h('div.mark', { title: `sfx ${f.name}  ${f.at.toFixed(2)} s`, style: { left: pct(f.at), background: '#7affc0', top: '9px' } }));
    }),
  );
  if (!plan) rows.push(
    track('score', (l) => {
      for (const c of S.score ?? []) l.append(h('div.mark', { title: `${c.spec ? 'spec ' : ''}${c.sting ? `sting ${c.sting} ` : ''}${c.motif ? 'motif ' : ''}${c.silence ? 'silence ' : ''}${c.at.toFixed(2)} s`, style: { left: pct(c.at), background: '#c080ff' } }));
      for (const c of S.music) l.append(h('div.mark', { title: `intensity ${c.v} from ${c.at} s`, style: { left: pct(c.at), background: '#ff9a5a', top: '9px', width: '2px' } }));
    }),
  );
  const box = h('div.tl', null, ...rows);
  // the playhead and the warps sit over the lanes
  const over = h('div', { style: { position: 'absolute', left: '88px', right: '0', top: '0', bottom: '0', pointerEvents: 'none' } }, head, ...S.warps.map((w) => h('div.warp', { title: `${w.speed}× from ${w.from} to ${w.to}`, style: { left: pct(w.from), width: pct(w.to - w.from) } })));
  box.append(over);
  const at = (e: PointerEvent) => {
    const r = over.getBoundingClientRect();
    return Math.max(0, Math.min(S.dur, ((e.clientX - r.left) / r.width) * S.dur));
  };
  let dragging = false;
  box.addEventListener('pointerdown', (e) => {
    dragging = true;
    box.setPointerCapture(e.pointerId);
    seek(at(e));
  });
  box.addEventListener('pointermove', (e) => dragging && seek(at(e)));
  box.addEventListener('pointerup', () => (dragging = false));
  return {
    el: box,
    setTime(t: number) {
      head.style.left = pct(t);
    },
  };
}
