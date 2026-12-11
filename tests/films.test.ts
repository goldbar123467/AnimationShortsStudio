// Every film in films/ is whole before anything renders: its tracks in order and inside its length, its actors cast,
// its lines said by someone, every gesture and clip one that exists, and every person spec one the cast can dress.

import { beforeAll, describe, expect, it } from 'vitest';
import { filmProblems, type FilmDef } from '../src/engine/define';
import { MOVES } from '../src/cast/moves';
import { EMOTES } from '../src/cast/Model';
import { TANEK_CLIPS } from '../src/cast/tanekClips';
import { resolvePerson } from '../src/cast/cast';
import { loadFilms } from '../scripts/lib/films';

let films: FilmDef[] = [];
beforeAll(async () => {
  await import('./shims');
  films = await loadFilms();
});

/** A creature's own actions (`CharModel.play` takes these on any model). */
const ACTIONS = ['swing', 'swing2', 'thrust', 'shoot', 'cast', 'slam', 'spin', 'whirl'];

describe('films', () => {
  it('finds the films', () => {
    expect(films.length).toBeGreaterThan(0);
    expect(new Set(films.map((f) => f.id)).size).toBe(films.length);
  });

  it('has no problems the checker names', () => {
    for (const f of films) expect(filmProblems(f), f.id).toEqual([]);
  });

  it('plays only gestures and clips that exist, each on a cast that can play it', () => {
    for (const f of films)
      for (const a of f.script.actors) {
        const entry = a.prop ? null : f.cast[a.cast ?? a.id];
        for (const c of a.clips) {
          const ok = entry && 'rig' in entry ? !!TANEK_CLIPS[c.clip] : !!MOVES[c.clip] || (EMOTES as readonly string[]).includes(c.clip) || ACTIONS.includes(c.clip);
          expect(ok, `${f.id}: ${a.id} plays '${c.clip}'`).toBe(true);
        }
      }
  });

  it('dresses every person', () => {
    for (const f of films) for (const [id, c] of Object.entries(f.cast)) if ('person' in c) expect(() => resolvePerson(c.person), `${f.id}: ${id}`).not.toThrow();
  });
});

describe('the checker', () => {
  it('names each kind of mistake', () => {
    const bad = {
      id: 'bad',
      title: 'Bad',
      cast: { a: { animal: 'wolf' } },
      lines: { l1: { by: 'nobody', text: 'Hi.' } },
      script: {
        id: 'bad',
        dur: 5,
        shots: [{ at: 1, name: 'S1', cam: [] }, { at: 0.5, name: 'S2', set: 'moon', cam: [{ t: 0, p: [0, 1, NaN], l: [0, 0, 0] }] }],
        actors: [{ id: 'a', path: [{ t: 0, x: 0, z: 0, face: 'ghost' }], clips: [] }, { id: 'b', path: [], clips: [] }],
        lines: [{ at: 1, id: 'l2' }],
        fx: [{ at: 9, kind: 'burst', actor: 'zed' }],
        sfx: [],
        warps: [],
        fades: [],
        music: [],
      },
      build: () => ({ sets: {} }),
    } as unknown as FilmDef;
    const p = filmProblems(bad, ['glade']).join('\n');
    for (const want of ['shots out of order', 'first shot starts at 1', 'S1 has no camera key', 'not a number', "set 'moon'", "faces 'ghost'", "actor b has no cast entry 'b'", 'b has no path', 'fx at 9 is outside', "names actor 'zed'", 'line l2 at 1', "said by 'nobody'"]) expect(p).toContain(want);
  });
});

describe('real length', () => {
  it('lengthens each slow-motion stretch by its speed, clipped to the film', async () => {
    const { realLength } = await import('../scripts/lib/films');
    expect(realLength({ dur: 10, warps: [] })).toBe(10);
    expect(realLength({ dur: 10, warps: [{ from: 2, to: 4, speed: 0.5 }] })).toBeCloseTo(12, 6);
    expect(realLength({ dur: 10, warps: [{ from: 8, to: 14, speed: 0.25 }] })).toBeCloseTo(16, 6);
    expect(realLength({ dur: 10, warps: [{ from: 1, to: 3, speed: 2 }] })).toBeCloseTo(9, 6);
  });
});
