/**
 * The cast as a film names it: a person by a few fields (a preset look, changes to it, what they hold, what armor
 * they wear), a creature by its model and palette, a boss, an animal, a dragon. `buildCast` turns one into a model.
 */
import type { CharModel } from './Model';
import { buildBoss, buildEnemy, buildHero, buildSummon, type SummonModel } from './Model';
import { CLASS_LOOKS, CREATURES, DRAGONS, SUPERS, TOWNSFOLK, bossRow, type Court } from './catalog';
import { lookOf } from './dragonArt';
import { GEAR_SLOTS, KITS, type GearLook, type GearSetId, type GearSlot, type GearTier, type HeroLook, type Kit, type SlotLook } from './looks';

/** Every kind of weapon a person can hold (`gearArt.ts` draws each); `none` for empty hands. */
export const WEAPONS = ['none', 'sword', 'axe', 'claymore', 'greatsword', 'mace', 'war_hammer', 'katana', 'rapier', 'glaive', 'sickles', 'daggers', 'shadow_claws', 'shadow_talons', 'bow', 'longbow', 'twin_bow', 'crossbow', 'repeating_crossbow', 'arbalest', 'scatterbow', 'blaster', 'blaster_rifle', 'firework_launcher', 'bombard', 'staff', 'wand', 'tome', 'scepter', 'focus_orb'] as const;
export type WeaponKind = (typeof WEAPONS)[number];

/** Animals and summoned helpers (`buildSummon`), apart from the dragons. */
export const ANIMALS: readonly SummonModel[] = ['wolf', 'bear', 'hawk', 'skeleton_ally', 'skeleton_archer', 'storm_totem', 'fire_spirit', 'iron_golem'];

export interface PersonSpec {
  /** Where the look starts: a class (`warrior`, `ranger`, `mage`, `rogue`) or one of the town's people (`TOWNSFOLK`). */
  preset?: Kit | string;
  /** A class preset's subclass regalia over it (`paladin`, `berserker`, `juggernaut`, …). */
  regalia?: string;
  /** Any part of the look changed (skin, hair, hairStyle, face, eyes, shirt, pants, boots, accent, hat, cape, robe, mask, noHat). */
  look?: Partial<HeroLook>;
  /** What they hold; the preset's weapon if not given. */
  weapon?: WeaponKind | string;
  /** Armor on all five armor slots in one set, and its tier (0 plain to 3 full; 4 is a Super's). None by default. */
  armor?: GearSetId;
  tier?: GearTier;
  /** Super items worn, each in its own slot (`SUPERS`): a Super weapon replaces what they hold. */
  supers?: string[];
  /** The held weapon's element glow: `fire`, `frost`, `storm`, `shadow`. */
  element?: string;
}

export interface Resolved {
  look: HeroLook;
  weapon: string;
  gear: GearLook | null;
}

/** A person's full look, weapon and gear from their spec. */
export function resolvePerson(p: PersonSpec): Resolved {
  const preset = p.preset ?? 'warrior';
  const cls = (KITS as readonly string[]).includes(preset) ? CLASS_LOOKS[preset as Kit] : null;
  const town = cls ? null : TOWNSFOLK[preset];
  if (!cls && !town) throw new Error(`no preset '${preset}' (classes ${KITS.join(', ')}; town ${Object.keys(TOWNSFOLK).join(', ')})`);
  const base: HeroLook = cls ? cls.look : town!.look;
  const regalia = cls && p.regalia ? cls.subclasses[p.regalia] : undefined;
  if (p.regalia && !regalia) throw new Error(`no regalia '${p.regalia}' for '${preset}'`);
  const look: HeroLook = { ...base, ...(regalia ?? {}), ...(p.look ?? {}) };
  let weapon = p.weapon ?? (cls ? cls.weapon : town!.weapon);
  const supers = p.supers ?? [];
  for (const id of supers) if (!SUPERS[id]) throw new Error(`no Super '${id}'`);
  const superWeapon = supers.find((id) => SUPERS[id].type);
  if (superWeapon && !p.weapon) weapon = SUPERS[superWeapon].type!;
  if (!p.armor && !supers.length && !p.element) return { look, weapon, gear: null };
  const tier = p.tier ?? 3;
  const slot = (s: GearSlot): SlotLook => {
    const sup = supers.find((id) => SUPERS[id].slot === s);
    if (sup) return { item: sup, set: 'super', tier: 4, sup, type: SUPERS[sup].type ?? undefined, element: p.element ?? SUPERS[sup].element };
    if (s === 'primary') return { item: `${weapon}:${p.armor ?? 'steel'}:${tier}`, set: p.armor ?? 'steel', tier: p.armor ? tier : 1, sup: null, type: weapon, element: p.element ?? null };
    if (s === 'special' || s === 'heavy') return { item: `${s}:steel`, set: 'steel', tier: 1, sup: null };
    return p.armor ? { item: `${s}:${p.armor}:${tier}`, set: p.armor, tier, sup: null } : { item: `${s}:steel`, set: 'steel', tier: 1, sup: null };
  };
  return { look, weapon, gear: Object.fromEntries(GEAR_SLOTS.map((s) => [s, slot(s)])) as GearLook };
}

/** What stands in a film: one of these per actor (with `prop` and `rig` handled by the player). */
export type CastSpec =
  | { person: PersonSpec }
  | { creature: string; court?: Court; scale?: number }
  | { boss: string }
  | { animal: SummonModel }
  | { dragon: string; trim?: string; mythic?: boolean };

/** A model for a cast spec, baked into one draw call where it can be. */
export function buildCast(c: CastSpec, low = false): CharModel {
  let m: CharModel;
  if ('person' in c) {
    const r = resolvePerson(c.person);
    m = buildHero(r.look, r.weapon, low, r.gear);
  } else if ('creature' in c) {
    const courts = CREATURES[c.creature];
    if (!courts) throw new Error(`no creature '${c.creature}' (${Object.keys(CREATURES).join(', ')})`);
    m = buildEnemy({ baseId: c.creature, court: c.court ?? (courts[0] === 'none' ? 'none' : courts[0]), scale: c.scale ?? 1 });
  } else if ('boss' in c) {
    if (!bossRow(c.boss)) throw new Error(`no boss '${c.boss}'`);
    m = buildBoss(c.boss);
  } else if ('animal' in c) {
    m = buildSummon(c.animal);
  } else {
    const row = DRAGONS[c.dragon];
    if (!row) throw new Error(`no dragon '${c.dragon}' (${Object.keys(DRAGONS).join(', ')})`);
    m = buildSummon('dragon', undefined, undefined, lookOf(row, { trim: c.trim, mythic: c.mythic }));
  }
  return m;
}
