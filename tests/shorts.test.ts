// Story shorts: each one's lines are voiced by a speaker with a voice, its tracks are in time order and inside its
// length, it asks the mixer (scripts/shorts/mix.py) only for sounds and music the mixer makes, and its people use
// acts, faces and looks that exist. The director's captions and estimates are checked on their own.

import { readFileSync } from 'node:fs';
import type * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Director, MARK_SOUND, estimate, square } from '../src/shorts/director';
import { ACTS, FACES, LOOKS } from '../src/shorts/rig';
import { PROP_NAMES } from '../src/shorts/props';
import { airTrack, foley, isShort, type ShortFilm } from '../src/shorts/short';
import { loadFilms } from '../scripts/lib/films';

const mix = readFileSync('scripts/shorts/mix.py', 'utf8');
const sfxNames = new Set([...[...(/SFX = \{([^}]*)\}/.exec(mix)?.[1] ?? '').matchAll(/"(\w+)"/g)].map((m) => m[1]), ...[...mix.matchAll(/^SFX\["(\w+)"\] =/gm)].map((m) => m[1])]);
const airKinds = new Set([...mix.matchAll(/kind == "(\w+)"/g)].map((m) => m[1]));
const tracks = new Set([...(/TRACKS = \{([^}]*)\}/.exec(mix)?.[1] ?? '').matchAll(/"(\w+)"/g)].map((m) => m[1]));
const VOICES = ['af_alloy', 'af_aoede', 'af_bella', 'af_heart', 'af_jessica', 'af_kore', 'af_nicole', 'af_nova', 'af_river', 'af_sarah', 'af_sky', 'am_adam', 'am_echo', 'am_eric', 'am_fenrir', 'am_liam', 'am_michael', 'am_onyx', 'am_puck', 'am_santa', 'bf_alice', 'bf_emma', 'bf_isabella', 'bf_lily', 'bm_daniel', 'bm_fable', 'bm_george', 'bm_lewis'];

let shorts: ShortFilm[] = [];
beforeAll(async () => {
  shorts = (await loadFilms()).filter(isShort) as ShortFilm[];
});

describe('story shorts', () => {
  it('finds the example short', () => {
    expect(shorts.some((s) => s.id === 'homework-machine')).toBe(true);
  });

  it('voices every line with a speaker who has a Kokoro voice', () => {
    for (const s of shorts)
      for (const l of s.short.lines) {
        const sp = s.short.speakers[l.who];
        expect(sp, `${s.id} ${l.id}`).toBeDefined();
        expect(VOICES, `${s.id} ${l.id}`).toContain(sp.voice);
      }
  });

  it('keeps its tracks in time order and inside its length', () => {
    const sorted = (xs: number[]) => xs.every((x, i) => i === 0 || x >= xs[i - 1]);
    for (const s of shorts) {
      const p = s.short.planned;
      expect(p.script.shots[0].at, s.id).toBe(0);
      expect(sorted(p.script.shots.map((x) => x.at)), s.id).toBe(true);
      expect(sorted(p.voices.map((v) => v.at)), s.id).toBe(true);
      expect(sorted(p.captions.map((c) => c.at)), s.id).toBe(true);
      const last = p.voices.at(-1)!;
      expect(last.at + last.dur, s.id).toBeLessThanOrEqual(p.dur);
      for (const a of p.script.actors) expect(sorted(a.path.map((k) => k.t)), `${s.id} ${a.id}`).toBe(true);
    }
  });

  it('asks the mixer only for sounds and music it makes', () => {
    expect(sfxNames.size).toBeGreaterThan(40);
    expect(tracks.size).toBeGreaterThan(10);
    for (const s of shorts) {
      for (const c of s.short.planned.sounds) expect(sfxNames.has(c.name), `${s.id}: sound ${c.name}`).toBe(true);
      for (const c of s.short.planned.music) expect(c.track === 'none' || tracks.has(c.track) || /\.(mp3|m4a|wav|ogg)$/.test(c.track), `${s.id}: music ${c.track}`).toBe(true);
    }
  });

  it('lays a bed of air the mixer makes under every shot, and a swish where the place changes', () => {
    expect(airKinds.size).toBeGreaterThan(8);
    for (const s of shorts) {
      const { air, swishes } = airTrack(s.short);
      expect(air[0]?.at, s.id).toBe(0);
      for (const a of air) expect(airKinds.has(a.kind), `${s.id}: air ${a.kind}`).toBe(true);
      for (let i = 1; i < air.length; i++) expect(air[i].kind, s.id).not.toBe(air[i - 1].kind);
      const sets = s.short.planned.script.shots.map((sh) => sh.set);
      const changes = sets.filter((x, i) => i > 0 && x !== sets[i - 1]).length;
      expect(swishes.length, s.id).toBeLessThanOrEqual(changes);
      for (const w of swishes) expect(sfxNames.has(w.name), s.id).toBe(true);
    }
  });

  it('makes footsteps and whooshes the mixer has, in order, inside the short', () => {
    expect(Object.values(MARK_SOUND).every((n) => n === null || sfxNames.has(n))).toBe(true);
    for (const s of shorts) {
      const cues = foley(s.short);
      for (const c of cues) {
        expect(sfxNames.has(c.name), `${s.id}: ${c.name}`).toBe(true);
        expect(c.at, s.id).toBeGreaterThanOrEqual(0);
        expect(c.at, s.id).toBeLessThanOrEqual(s.short.planned.dur);
      }
      expect(cues.every((c, i) => i === 0 || c.at >= cues[i - 1].at), s.id).toBe(true);
    }
  });

  it('uses acts, faces, looks and props that exist', () => {
    for (const s of shorts) {
      const p = s.short.planned;
      for (const keys of Object.values(p.acts)) for (const k of keys) expect(ACTS[k.v], `${s.id}: act ${k.v}`).toBeDefined();
      for (const keys of Object.values(p.faces)) for (const k of keys) expect(FACES, `${s.id}: face ${k.v}`).toContain(k.v);
      for (const [id, spec] of Object.entries(p.looks)) {
        if (typeof spec.look !== 'string') continue;
        if (spec.look.startsWith('prop:')) expect(PROP_NAMES.includes(spec.look.slice(5)) || !!s.short.props?.[spec.look.slice(5)], `${s.id}: ${id} ${spec.look}`).toBe(true);
        else expect(LOOKS[spec.look], `${s.id}: ${id} look ${spec.look}`).toBeDefined();
      }
    }
  });
});

describe('the director', () => {
  it('captions a line one word at a time, its key words big', () => {
    const d = new Director('t', 'T', { narr: { name: '', voice: 'am_adam', lang: 'en-us', color: '#ffffff' } }, [{ id: 'L1', who: 'narr', text: 'Everyone clicks Accept, always.', big: ['accept'] }], {}, {});
    d.say('L1');
    d.shot('A1', [{ t: 0, p: [0, 1.5, 5], l: [0, 1.5, 0], fov: 50 }]);
    const c = d.plan(5).captions;
    expect(c.map((x) => x.word)).toEqual(['Everyone', 'clicks', 'Accept,', 'always.']);
    expect(c.map((x) => x.big)).toEqual([false, false, true, false]);
  });

  it('estimates a line before it is voiced, words in order', () => {
    const v = estimate('Ten worksheets. Ten seconds.');
    expect(v.words).toHaveLength(4);
    for (let i = 1; i < v.words.length; i++) expect(v.words[i].t).toBeGreaterThanOrEqual(v.words[i - 1].e);
    expect(v.dur).toBeGreaterThan(v.words.at(-1)!.e);
  });

  it('moves a still shot in toward what it looks at, keeping the top of the frame, unless held', () => {
    const d = new Director('t', 'T', { narr: { name: '', voice: 'am_puck', lang: 'en-us', speed: 1, pitch: 0, color: '#ffffff' } }, [{ id: 'L1', who: 'narr', text: 'One two three.' }], {}, {});
    d.shot('A1 still', [{ t: 0, p: [0, 1.5, 5], l: [0, 1.5, 0], fov: 50 }]);
    d.shot('A2 held', [{ t: 3, p: [0, 1.5, 5], l: [0, 1.5, 0], fov: 50 }], 0, { move: 'hold' });
    const [a, b] = d.plan(5).script.shots;
    expect(a.cam.length).toBeGreaterThan(2);
    expect(a.cam[0].t).toBe(0);
    const first = a.cam[0].p;
    const last = a.cam.at(-1)!.p;
    expect(Math.hypot(last[0], last[2])).toBeLessThan(Math.hypot(first[0], first[2]) - 0.1);
    expect(last[1]).toBeGreaterThan(first[1]);
    expect(b.cam).toHaveLength(1);
  });

  it('plans chapter cards, held props and sigils', () => {
    const d = new Director('t', 'T', { narr: { name: '', voice: 'am_puck', lang: 'en-us', speed: 1, pitch: 0, color: '#ffffff' } }, [{ id: 'L1', who: 'narr', text: 'One two three.' }], {}, {});
    const draw = (g: CanvasRenderingContext2D, size: number) => g.fillRect(0, 0, size, size);
    d.chapter(1, 2, 'Chapter one', 'TWO SIDES').hold('a', 'staff', 2, 5, { at: [0, -0.7, 0.1] }).mark('a', 'sigil', 3, 1, { draw, on: 'handR', glow: '#ff8a2a' });
    d.shot('A1', [{ t: 0, p: [0, 1.5, 5], l: [0, 1.5, 0], fov: 50 }]);
    const p = d.plan(6);
    expect(p.chapters?.[0]).toMatchObject({ at: 1, num: 'Chapter one', name: 'TWO SIDES' });
    expect(p.sounds.some((c) => c.name === 'swish' && c.at === 1)).toBe(true);
    expect(p.holds?.[0]).toMatchObject({ id: 'a', prop: 'staff', from: 2, until: 5, hand: 'R' });
    expect(p.marks?.[0]).toMatchObject({ kind: 'sigil', on: 'handR', draw });
  });

  it('places a board square by its name', () => {
    expect(square('a1')).toEqual({ x: -10.5, z: 10.5 });
    expect(square('h8')).toEqual({ x: 10.5, z: -10.5 });
  });
});

describe('the shorts’ pieces', () => {
  it('builds every look, prop and set', async () => {
    await import('./shims');
    const { makeChar, LOOKS: L } = await import('../src/shorts/rig');
    const { makeProp, PROP_NAMES: P } = await import('../src/shorts/props');
    const { SHORT_SETS } = await import('../src/shorts/short');
    for (const id of Object.keys(L)) expect(makeChar(id).userData.rig, id).toBeDefined();
    for (const name of P) expect(makeProp(name).children.length, name).toBeGreaterThan(0);
    const plan = shorts[0].short.planned;
    for (const [name, make] of Object.entries(SHORT_SETS)) {
      const set = make('low', plan);
      expect(Number.isFinite(set.heightAt(0, 0)), name).toBe(true);
      set.dispose();
    }
  });
  it('builds a Blender model from its JSON, its geometry shared by every copy', async () => {
    const { model } = await import('../src/shorts/models');
    const tri = { color: '#e8b84a', p: [0, 0, 0, 1, 0, 0, 0, 1, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1] };
    const data = { parts: [tri, { ...tri, color: '#2aa8ff', emissive: 1 }] };
    const a = model(data);
    const b = model(data);
    expect(a.children).toHaveLength(2);
    expect((a.children[0] as THREE.Mesh).geometry).toBe((b.children[0] as THREE.Mesh).geometry);
    // the glowing part glows, and the clips check passes over it
    expect(a.children[1].userData.glow).toBe(true);
    expect(a.children[0].userData.glow).toBeUndefined();
  });

  it('draws the sky the same at the same time, whatever came before', async () => {
    const THREE = await import('three');
    const { skyLife } = await import('../src/shorts/sets/life');
    const look = (t: number, before: number[]) => {
      const g = new THREE.Group();
      const update = skyLife(g);
      for (const b of before) update(b);
      update(t);
      return g.children.map((o) => (o instanceof THREE.InstancedMesh ? Array.from(o.instanceMatrix.array) : [...o.position.toArray(), ...o.rotation.toArray().slice(0, 3)]));
    };
    expect(look(12.3, [])).toEqual(look(12.3, [40, 3.1]));
    expect(look(12.3, [])).not.toEqual(look(20, []));
  });
});
