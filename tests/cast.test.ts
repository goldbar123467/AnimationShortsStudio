// Every member of the cast builds: a person from each preset and in every armor set, each Super worn, every
// creature in every palette it comes in, every boss, animal and dragon. A bad table row or a renamed model fails here.

import { beforeAll, describe, expect, it } from 'vitest';
import { BOSSES, CLASS_LOOKS, CREATURES, DRAGONS, SUPERS, TOWNSFOLK } from '../src/cast/catalog';
import { GEAR_SETS, KITS } from '../src/cast/looks';
import type * as Cast from '../src/cast/cast';

let cast: typeof Cast;
beforeAll(async () => {
  await import('./shims');
  cast = await import('../src/cast/cast');
});

describe('the cast', () => {
  it('dresses a person from each class and townsperson, with each regalia', () => {
    for (const k of KITS) {
      expect(cast.buildCast({ person: { preset: k } }).root.children.length).toBeGreaterThan(0);
      for (const r of Object.keys(CLASS_LOOKS[k].subclasses)) cast.buildCast({ person: { preset: k, regalia: r } });
    }
    for (const id of Object.keys(TOWNSFOLK)) cast.buildCast({ person: { preset: id } });
  });

  it('holds every weapon and wears every armor set at every tier', () => {
    for (const w of cast.WEAPONS) expect(cast.resolvePerson({ weapon: w }).weapon).toBe(w);
    for (const w of cast.WEAPONS) cast.buildCast({ person: { preset: 'ranger', weapon: w } });
    for (const set of GEAR_SETS) for (const tier of [0, 1, 2, 3] as const) cast.buildCast({ person: { preset: 'warrior', armor: set, tier } });
  });

  it('wears each Super in its own slot, and a Super weapon replaces the one held', () => {
    for (const [id, s] of Object.entries(SUPERS)) {
      const r = cast.resolvePerson({ preset: 'mage', supers: [id] });
      expect(r.gear![s.slot].sup, id).toBe(id);
      if (s.type) expect(r.weapon, id).toBe(s.type);
      cast.buildCast({ person: { preset: 'mage', supers: [id] } });
    }
  });

  it('builds every creature in every palette, every boss, animal and dragon', () => {
    for (const [id, courts] of Object.entries(CREATURES)) for (const c of courts) cast.buildCast(c === 'none' ? { creature: id } : { creature: id, court: c });
    for (const b of BOSSES) expect(cast.buildCast({ boss: b.id }).height, b.id).toBeGreaterThan(0);
    for (const a of cast.ANIMALS) cast.buildCast({ animal: a });
    for (const d of Object.keys(DRAGONS)) cast.buildCast({ dragon: d, mythic: d === 'aurora_wyrm' });
  });

  it('names what it does not have', () => {
    expect(() => cast.resolvePerson({ preset: 'bard' })).toThrow(/no preset 'bard'/);
    expect(() => cast.buildCast({ creature: 'goblin' })).toThrow(/no creature 'goblin'/);
    expect(() => cast.resolvePerson({ supers: ['excalibur'] })).toThrow(/no Super/);
  });
});
