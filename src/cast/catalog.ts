/**
 * The cast's tables, taken once from IMSAcraft's data: the bosses' sizes and colors, the dragons' looks, which
 * creatures come in which palette, the Super items' slots, and the looks of the four classes and the town's people
 * (presets for a person). Plain data, so a film, a test or a script reads it with no canvas.
 */

import type { GearSlot, HeroLook, Kit } from './looks';

export type Court = 'thorn' | 'mire' | 'ember' | 'sun' | 'high';
export const COURTS: readonly Court[] = ['thorn', 'mire', 'ember', 'sun', 'high'];

/** A creature's model by its base id, and the palettes it comes in (`none`: its own colors only). */
export const CREATURES: Record<string, readonly (Court | 'none')[]> = {
  elf_archer: ['thorn', 'mire', 'ember', 'sun', 'high'],
  elf_marksman: ['thorn', 'mire', 'ember', 'sun', 'high'],
  elf_duelist: ['thorn', 'mire', 'ember', 'sun', 'high'],
  elf_warden: ['thorn', 'mire', 'ember', 'sun', 'high'],
  elf_mystic: ['thorn', 'mire', 'ember', 'sun', 'high'],
  elf_captain: ['thorn', 'mire', 'ember', 'sun', 'high'],
  skeleton_legionnaire: ['thorn', 'mire', 'ember', 'sun', 'high'],
  skeleton_bowman: ['thorn', 'mire', 'ember', 'sun', 'high'],
  skeleton_standard_bearer: ['thorn', 'mire', 'ember', 'sun', 'high'],
  skeleton_siegebreaker: ['thorn', 'mire', 'ember', 'sun', 'high'],
  zombie: ['thorn', 'mire', 'ember', 'sun', 'high'],
  zombie_crawler: ['thorn', 'mire', 'ember', 'sun', 'high'],
  zombie_spitter: ['thorn', 'mire', 'ember', 'sun', 'high'],
  zombie_hulk: ['thorn', 'mire', 'ember', 'sun', 'high'],
  spiderling: ['thorn', 'mire', 'ember', 'sun', 'high'],
  spider: ['thorn', 'mire', 'ember', 'sun', 'high'],
  web_spinner: ['thorn', 'mire', 'ember', 'sun', 'high'],
  broodmother: ['thorn', 'mire', 'ember', 'sun', 'high'],
  elf_trapper: ['thorn'],
  elf_raiser: ['mire'],
  skeleton_bombardier: ['ember'],
  elf_stormcaster: ['sun'],
  elf_knight: ['high'],
  bramble_stag: ['thorn'],
  bog_maw: ['mire'],
  kiln: ['ember'],
  storm_kite: ['sun'],
  obsidian_eye: ['high'],
  rime_hound: ['mire'],
  frost_wisp: ['mire'],
  shardback: ['mire'],
  shardling: ['mire'],
  sporeling: ['thorn'],
  puffcap: ['thorn'],
  gloomcap_lurker: ['thorn'],
  egg_sac: ['none'],
  wyrm_decoy: ['none'],
  forge_brazier: ['none'],
  wild_totem: ['none'],
  dummy: ['none'],
  shield_dummy: ['none'],
  probe_drone: ['thorn', 'mire', 'ember', 'sun', 'high'],
  trooper_droid: ['thorn', 'mire', 'ember', 'sun', 'high'],
  assault_walker: ['thorn', 'mire', 'ember', 'sun', 'high'],
  laser_turret: ['thorn', 'mire', 'ember', 'sun', 'high'],
  star_knight: ['thorn', 'mire', 'ember', 'sun', 'high'],
};

export interface BossRow {
  id: string;
  name: string;
  scale: number;
  color: string;
  /** Wears this boss's model at its own scale, tinted its color. */
  modelOf?: string;
  court: string;
}

export const BOSSES: readonly BossRow[] = [
  { id: 'thorn_huntress', name: 'Thorn Huntress', scale: 2, color: '#6ac83a', court: 'thorn' },
  { id: 'thorn_captain', name: 'Thorn Captain', scale: 1.6, color: '#6ac83a', court: 'thorn' },
  { id: 'bone_warchief', name: 'Bone Warchief', scale: 1.8, color: '#6ac83a', court: 'thorn' },
  { id: 'brood_queen', name: 'Brood Queen', scale: 3, color: '#6ac83a', court: 'thorn' },
  { id: 'mire_sorceress', name: 'Mire Sorceress', scale: 2, color: '#8ad8ff', court: 'mire' },
  { id: 'frost_warden', name: 'Frost Warden', scale: 1.6, color: '#8ad8ff', court: 'mire' },
  { id: 'grave_hulk', name: 'Grave Hulk', scale: 2.2, color: '#8ad8ff', court: 'mire' },
  { id: 'bog_giant', name: 'Bog Giant', scale: 3, color: '#8ad8ff', court: 'mire' },
  { id: 'ember_forgemaster', name: 'Ember Forgemaster', scale: 2.1, color: '#ff8a3a', court: 'ember' },
  { id: 'ember_overseer', name: 'Ember Overseer', scale: 1.6, color: '#ff8a3a', court: 'ember' },
  { id: 'great_kiln', name: 'Great Kiln', scale: 2.4, color: '#ff8a3a', court: 'ember' },
  { id: 'bone_colossus', name: 'Bone Colossus', scale: 3.2, color: '#ff8a3a', court: 'ember' },
  { id: 'sun_lancer', name: 'Sun Lancer', scale: 2, color: '#ffe84a', court: 'sun' },
  { id: 'storm_seer', name: 'Storm Seer', scale: 1.6, color: '#ffe84a', court: 'sun' },
  { id: 'dune_broodmother', name: 'Dune Broodmother', scale: 2.4, color: '#ffe84a', court: 'sun' },
  { id: 'sand_wyrm', name: 'Sand Wyrm', scale: 2, color: '#ffe84a', court: 'sun' },
  { id: 'high_king', name: 'High King', scale: 2.2, color: '#c080ff', court: 'high' },
  { id: 'shadow_duelist', name: 'Shadow Duelist', scale: 1.6, color: '#c080ff', court: 'high' },
  { id: 'great_eye', name: 'Great Eye', scale: 2.4, color: '#c080ff', court: 'high' },
  { id: 'obsidian_drake', name: 'Obsidian Drake', scale: 2.8, color: '#c080ff', court: 'high' },
  { id: 'rift_knight', name: 'Rift Knight', scale: 2.2, color: '#e0e0f0', court: 'floor' },
  { id: 'rift_sorcerer', name: 'Rift Sorcerer', scale: 2, color: '#e0e0f0', court: 'floor' },
  { id: 'rift_matriarch', name: 'Rift Matriarch', scale: 3, color: '#e0e0f0', court: 'floor' },
  { id: 'grave_amalgam', name: 'Grave Amalgam', scale: 3, color: '#e0e0f0', court: 'floor' },
  { id: 'briar_huntress', name: 'Briar Huntress', scale: 2, color: '#9ae05a', modelOf: 'thorn_huntress', court: 'thorn' },
  { id: 'creek_matron', name: 'Creek Matron', scale: 3, color: '#5ad0a0', modelOf: 'brood_queen', court: 'thorn' },
  { id: 'terrace_witch', name: 'Terrace Witch', scale: 2, color: '#5ab4ff', modelOf: 'mire_sorceress', court: 'mire' },
  { id: 'hillside_giant', name: 'Hillside Giant', scale: 3, color: '#7a9ab0', modelOf: 'bog_giant', court: 'mire' },
  { id: 'canal_forgemaster', name: 'Canal Forgemaster', scale: 2.1, color: '#ff8a3a', modelOf: 'ember_forgemaster', court: 'ember' },
  { id: 'market_colossus', name: 'Market Colossus', scale: 3.2, color: '#e0c8a0', modelOf: 'bone_colossus', court: 'ember' },
  { id: 'plaza_lancer', name: 'Plaza Lancer', scale: 2, color: '#ffd24a', modelOf: 'sun_lancer', court: 'sun' },
  { id: 'harbor_wyrm', name: 'Harbor Wyrm', scale: 2, color: '#3ac8ff', modelOf: 'sand_wyrm', court: 'sun' },
  { id: 'yard_king', name: 'Yard King', scale: 2.2, color: '#c060ff', modelOf: 'high_king', court: 'high' },
  { id: 'gate_drake', name: 'Gate Drake', scale: 2.8, color: '#ff3a5a', modelOf: 'obsidian_drake', court: 'high' },
  { id: 'glass_regent', name: 'Glass Regent', scale: 2.2, color: '#c080ff', modelOf: 'high_king', court: 'high' },
  { id: 'deep_foreman', name: 'Deep Foreman', scale: 2.1, color: '#ff8a3a', modelOf: 'ember_forgemaster', court: 'ember' },
  { id: 'dune_scorpion', name: 'Dune Scorpion', scale: 3, color: '#ffd24a', court: 'sun' },
  { id: 'frost_hydra', name: 'Frost Hydra', scale: 2.4, color: '#8ad8ff', court: 'mire' },
  { id: 'glacier_drake', name: 'Glacier Drake', scale: 2.8, color: '#8ad8ff', court: 'mire' },
  { id: 'rime_behemoth', name: 'Rime Behemoth', scale: 3, color: '#8ad8ff', court: 'mire' },
  { id: 'sporemother', name: 'Sporemother', scale: 2.8, color: '#e84ac0', court: 'thorn' },
  { id: 'rootwyrm', name: 'Rootwyrm', scale: 2, color: '#5affd8', court: 'thorn' },
  { id: 'siege_walker', name: 'Siege Walker', scale: 1.4, color: '#c8d0d8', court: 'thorn' },
  { id: 'hover_tank', name: 'Hover Tank', scale: 1.4, color: '#7ad8ff', court: 'mire' },
  { id: 'core_drill', name: 'Core Drill', scale: 1.8, color: '#ffb040', court: 'mire' },
  { id: 'forge_titan', name: 'Forge Titan', scale: 2.6, color: '#ff7a2a', court: 'ember' },
  { id: 'dropship', name: 'Dropship', scale: 1.3, color: '#ffe84a', court: 'sun' },
  { id: 'cryo_sentinel', name: 'Cryo Sentinel', scale: 2.6, color: '#aaf0ff', court: 'mire' },
  { id: 'gene_hulk', name: 'Gene Hulk', scale: 2.8, color: '#7aff9a', court: 'thorn' },
  { id: 'war_mech', name: 'War Mech', scale: 2.6, color: '#c080ff', court: 'high' },
  { id: 'sand_crawler', name: 'Sand Crawler', scale: 1.9, color: '#ffd24a', court: 'sun' },
  { id: 'star_regent', name: 'Star Regent', scale: 2.4, color: '#e8e8ff', court: 'high' },
];

export const bossRow = (id: string): BossRow | undefined => BOSSES.find((b) => b.id === id);

export interface DragonRow {
  name: string;
  color: string;
  accent: string;
  size: number;
  shape: 'horns' | 'crest' | 'fins' | 'wisps' | 'frill' | 'plates' | 'aurora' | 'chrome';
  /** A slimmer support dragon with whiskers and a longer tail. */
  wyrm: boolean;
}

export const DRAGONS: Record<string, DragonRow> = {
  ember_drake: { name: 'Ember Drake', color: '#d8341e', accent: '#ffc23a', size: 1, shape: 'horns', wyrm: false },
  cinder_wyrm: { name: 'Cinder Wyrm', color: '#f07a1e', accent: '#ffe08a', size: 0.9, shape: 'frill', wyrm: true },
  frost_drake: { name: 'Frost Drake', color: '#5ab4f0', accent: '#e8f8ff', size: 1, shape: 'crest', wyrm: false },
  rime_wyrm: { name: 'Rime Wyrm', color: '#e4eef8', accent: '#7ac8ff', size: 0.9, shape: 'crest', wyrm: true },
  storm_drake: { name: 'Storm Drake', color: '#f0c828', accent: '#4a5ad8', size: 1, shape: 'fins', wyrm: false },
  volt_wyrm: { name: 'Volt Wyrm', color: '#1ab0a0', accent: '#c8fff0', size: 0.9, shape: 'fins', wyrm: true },
  shade_drake: { name: 'Shade Drake', color: '#7a3ad0', accent: '#e8b8ff', size: 1, shape: 'wisps', wyrm: false },
  gloom_wyrm: { name: 'Gloom Wyrm', color: '#1c1c24', accent: '#5affb0', size: 0.9, shape: 'wisps', wyrm: true },
  stone_drake: { name: 'Stone Drake', color: '#8a8a8e', accent: '#e0d0b0', size: 1.1, shape: 'plates', wyrm: false },
  moss_wyrm: { name: 'Moss Wyrm', color: '#4aa83a', accent: '#e0ff9a', size: 0.9, shape: 'frill', wyrm: true },
  aurora_wyrm: { name: 'Aurora Wyrm', color: '#f4f0ff', accent: '#ff9ae8', size: 1.15, shape: 'aurora', wyrm: false },
  meteor_drake: { name: 'Meteor Drake', color: '#8a3a1a', accent: '#ff9a3a', size: 1.1, shape: 'chrome', wyrm: false },
  ion_drake: { name: 'Ion Drake', color: '#2a6aff', accent: '#5ae8ff', size: 1, shape: 'chrome', wyrm: false },
  chrome_wyrm: { name: 'Chrome Wyrm', color: '#a8b4c4', accent: '#7affc0', size: 0.9, shape: 'chrome', wyrm: true },
  plasma_drake: { name: 'Plasma Drake', color: '#e0207a', accent: '#ff5ad0', size: 1, shape: 'chrome', wyrm: false },
  pulsar_wyrm: { name: 'Pulsar Wyrm', color: '#a8d040', accent: '#ffd23a', size: 0.9, shape: 'chrome', wyrm: true },
  cryo_drake: { name: 'Cryo Drake', color: '#7ae8e0', accent: '#3ab0ff', size: 1, shape: 'chrome', wyrm: false },
  nebula_wyrm: { name: 'Nebula Wyrm', color: '#c060c0', accent: '#ff7ae0', size: 0.9, shape: 'chrome', wyrm: true },
  void_drake: { name: 'Void Drake', color: '#404a5a', accent: '#8a5aff', size: 1, shape: 'chrome', wyrm: false },
  comet_wyrm: { name: 'Comet Wyrm', color: '#f0f0a0', accent: '#e8f8ff', size: 0.9, shape: 'chrome', wyrm: true },
  solar_wyrm: { name: 'Solar Wyrm', color: '#ff8a8a', accent: '#fff6c0', size: 0.9, shape: 'chrome', wyrm: true },
};

/** A Super item: the slot it fills, a weapon's kind, its element. Its look is drawn by `gearArt.ts`. */
export interface SuperRow {
  name: string;
  slot: GearSlot;
  type: string | null;
  element: string | null;
}

export const SUPERS: Record<string, SuperRow> = {
  brightline: { name: 'Brightline', slot: 'primary', type: 'sword', element: 'fire' },
  bellhammer: { name: 'Bellhammer', slot: 'primary', type: 'mace', element: 'storm' },
  frostquake: { name: 'Frostquake', slot: 'primary', type: 'war_hammer', element: 'frost' },
  hailfeather: { name: 'Hailfeather', slot: 'primary', type: 'bow', element: 'frost' },
  farglass: { name: 'Farglass', slot: 'primary', type: 'longbow', element: 'storm' },
  cinderfall: { name: 'Cinderfall', slot: 'primary', type: 'staff', element: 'fire' },
  gravemark: { name: 'Gravemark', slot: 'primary', type: 'scepter', element: 'shadow' },
  mirrorblade: { name: 'Mirrorblade', slot: 'primary', type: 'katana', element: 'physical' },
  needlewind: { name: 'Needlewind', slot: 'primary', type: 'daggers', element: 'frost' },
  stormjaw: { name: 'Stormjaw', slot: 'special', type: 'scatterbow', element: 'storm' },
  longwatch: { name: 'Longwatch', slot: 'special', type: 'arbalest', element: 'frost' },
  undertow: { name: 'Undertow', slot: 'special', type: 'focus_orb', element: 'shadow' },
  sunwheel: { name: 'Sunwheel', slot: 'special', type: 'glaive', element: 'fire' },
  skybloom: { name: 'Skybloom', slot: 'heavy', type: 'firework_launcher', element: 'fire' },
  stitcher: { name: 'Stitcher', slot: 'heavy', type: 'repeating_crossbow', element: 'storm' },
  cliffbreaker: { name: 'Cliffbreaker', slot: 'heavy', type: 'greatsword', element: 'physical' },
  sinkhole: { name: 'Sinkhole', slot: 'heavy', type: 'bombard', element: 'shadow' },
  grillmaster: { name: 'Grillmaster', slot: 'primary', type: 'mace', element: 'fire' },
  skewer: { name: 'Skewer', slot: 'primary', type: 'bow', element: 'physical' },
  simmer: { name: 'Simmer', slot: 'primary', type: 'staff', element: 'fire' },
  carvers: { name: 'Carvers', slot: 'primary', type: 'daggers', element: 'storm' },
  lunch_lady: { name: 'The Lunch Lady', slot: 'primary', type: 'sword', element: 'physical' },
  starfall: { name: 'Starfall', slot: 'special', type: 'blaster', element: 'storm' },
  ion_lance: { name: 'Ion Lance', slot: 'heavy', type: 'blaster_rifle', element: 'storm' },
  nova: { name: 'Nova', slot: 'primary', type: 'crossbow', element: 'storm' },
  penumbra: { name: 'Penumbra', slot: 'primary', type: 'shadow_claws', element: 'shadow' },
  eclipse: { name: 'Eclipse', slot: 'primary', type: 'shadow_talons', element: 'shadow' },
  photon_edge: { name: 'Photon Edge', slot: 'primary', type: 'sword', element: 'storm' },
  pulse_carbine: { name: 'Pulse Carbine', slot: 'special', type: 'blaster', element: 'storm' },
  graviton: { name: 'Graviton', slot: 'heavy', type: 'bombard', element: 'shadow' },
  fusion_maul: { name: 'Fusion Maul', slot: 'primary', type: 'war_hammer', element: 'fire' },
  railspike: { name: 'Railspike', slot: 'special', type: 'arbalest', element: 'storm' },
  zero_point: { name: 'Zero Point', slot: 'special', type: 'focus_orb', element: 'frost' },
  quasar: { name: 'Quasar', slot: 'heavy', type: 'blaster_rifle', element: 'storm' },
  void_rake: { name: 'Void Rake', slot: 'primary', type: 'shadow_talons', element: 'shadow' },
  comet_glaive: { name: 'Comet Glaive', slot: 'special', type: 'glaive', element: 'frost' },
  singularity: { name: 'Singularity', slot: 'heavy', type: 'firework_launcher', element: 'fire' },
  wishbone: { name: 'Wishbone', slot: 'primary', type: 'claymore', element: 'frost' },
  the_carver: { name: 'The Carver', slot: 'primary', type: 'sword', element: 'fire' },
  cornpopper: { name: 'Cornpopper', slot: 'primary', type: 'crossbow', element: 'storm' },
  the_gobbler: { name: 'The Gobbler', slot: 'primary', type: 'crossbow', element: 'physical' },
  ironvow: { name: 'Ironvow', slot: 'chest', type: null, element: null },
  emberclasp: { name: 'Emberclasp', slot: 'arms', type: null, element: null },
  stormcrown: { name: 'Stormcrown', slot: 'head', type: null, element: null },
  packleader: { name: 'Packleader', slot: 'arms', type: null, element: null },
  twostep: { name: 'Twostep', slot: 'legs', type: null, element: null },
  farsight: { name: 'Farsight', slot: 'head', type: null, element: null },
  ashcrown: { name: 'Ashcrown', slot: 'head', type: null, element: null },
  bonebinder: { name: 'Bonebinder', slot: 'arms', type: null, element: null },
  spellweave: { name: 'Spellweave', slot: 'chest', type: null, element: null },
  nightveil: { name: 'Nightveil', slot: 'head', type: null, element: null },
  rimehand: { name: 'Rimehand', slot: 'arms', type: null, element: null },
  blinkstep: { name: 'Blinkstep', slot: 'legs', type: null, element: null },
};

/** The four classes' default looks and starting weapons; `kit` paints that class's clothes on the skin. */
export const CLASS_LOOKS: Record<Kit, { look: HeroLook; weapon: string; subclasses: Record<string, Partial<HeroLook>> }> = {
  warrior: { look: { skin: '#e0ac84', hair: '#5a3a1a', shirt: '#9aa0b0', pants: '#4a4a5a', boots: '#3a2a1a', accent: '#d8463a', hat: 'helmet', hatColor: '#a8acb8', cape: '#b8302a', kit: 'warrior' }, weapon: 'sword', subclasses: { paladin: { cape: '#f4f0e0', accent: '#ffd24a', hat: 'crown', hatColor: '#d8d8e0', shirt: '#c8ccd8' }, berserker: { hat: 'horned', hatColor: '#6a6a72', cape: '#8a1a1a', shirt: '#6a3a2a', accent: '#c82a2a' }, juggernaut: { hat: 'helmet', hatColor: '#8a96a8', shirt: '#3a5a8a', accent: '#8ad8ff', cape: '#22344e' } } },
  ranger: { look: { skin: '#f0c098', hair: '#8a5a2a', shirt: '#4a7a2a', pants: '#5a4a2a', boots: '#3a2a1a', accent: '#8ac83a', hat: 'hood', hatColor: '#3a6a2a', kit: 'ranger' }, weapon: 'bow', subclasses: { sharpshooter: { hat: 'feather', hatColor: '#3a6a2a', accent: '#8ad8ff', cape: '#2a4a6a' }, beastmaster: { hat: 'fur', hatColor: '#8a6a4a', shirt: '#6a5a3a', accent: '#c8945a' } } },
  mage: { look: { skin: '#f0c8a0', hair: '#c8c8d0', shirt: '#5a3aa8', pants: '#3a2a6a', boots: '#2a1a3a', accent: '#ffd24a', hat: 'wizard', hatColor: '#5a3aa8', robe: '#5a3aa8', kit: 'mage' }, weapon: 'staff', subclasses: { pyromancer: { robe: '#a8281a', hatColor: '#c8381a', accent: '#ffb02e', shirt: '#c8381a' }, necromancer: { robe: '#1a1a22', hat: 'skull', hatColor: '#e8e4d4', accent: '#5ad88a', shirt: '#2a2a32' } } },
  rogue: { look: { skin: '#d8a078', hair: '#1a1a1a', shirt: '#2a2a4a', pants: '#1a1a2a', boots: '#121218', accent: '#4a5ad8', hat: 'cowl', hatColor: '#22223a', mask: '#1a1a2a', kit: 'rogue' }, weapon: 'daggers', subclasses: { assassin: { mask: '#8a1a2a', hatColor: '#1a1a22', shirt: '#2a1a22', accent: '#d82a4a', cape: '#3a0a12' }, trickster: { hat: 'jester', hatColor: '#6a2a8a', shirt: '#4a2a6a', accent: '#d8a0ff' } } },
};

/** The town's people from IMSAcraft's hub, as presets: a look and what they hold. */
export const TOWNSFOLK: Record<string, { name: string; look: HeroLook; weapon: string }> = {
  warrior_trainer: { name: 'Holt', look: { skin: '#c08460', hair: '#3a2a1a', hairStyle: 'buzz', face: 'beard', shirt: '#7a2a2a', pants: '#3a3a42', boots: '#2a2018', accent: '#c8945a', hat: 'helmet', hatColor: '#8a8f9a', noHat: false, cape: '#7a2a2a', kit: 'warrior' }, weapon: 'claymore' },
  ranger_trainer: { name: 'Wren', look: { skin: '#e0ac84', hair: '#6a3a1a', hairStyle: 'braids', face: 'freckles', shirt: '#3a5a2a', pants: '#4a3a2a', boots: '#3a2a1a', accent: '#a8c86a', hat: 'hood', hatColor: '#2f4a26', noHat: false, cape: '#2f4a26', kit: 'ranger' }, weapon: 'longbow' },
  mage_trainer: { name: 'Isla', look: { skin: '#f0c098', hair: '#e8e0d0', hairStyle: 'long', face: 'plain', shirt: '#3a3a8a', pants: '#2a2a4a', boots: '#2a2030', accent: '#8ac8ff', hat: 'wizard', hatColor: '#2a2a6a', noHat: false, robe: '#3a3a8a', kit: 'mage' }, weapon: 'staff' },
  rogue_trainer: { name: 'Nell', look: { skin: '#a06a48', hair: '#1a1a1a', hairStyle: 'ponytail', face: 'scar', shirt: '#2a2a32', pants: '#1e1e26', boots: '#141418', accent: '#c84a6a', hat: 'cowl', hatColor: '#1e1e26', noHat: false, mask: '#2a2a32', kit: 'rogue' }, weapon: 'daggers' },
  weaponsmith: { name: 'Dunn', look: { skin: '#c08460', hair: '#1a1a1a', hairStyle: 'bald', face: 'moustache', shirt: '#5a3a2a', pants: '#3a3a42', boots: '#2a1a10', accent: '#ff9a40', hat: 'helmet', hatColor: '#5a5a62', noHat: true }, weapon: 'mace' },
  commander: { name: 'Hale', look: { skin: '#e0ac84', hair: '#3a2a1a', hairStyle: 'short', face: 'scar', shirt: '#2a4a6a', pants: '#3a3a42', boots: '#2a2a2a', accent: '#ffd24a', hat: 'helmet', hatColor: '#9aa0b0', noHat: false, cape: '#2a4a6a' }, weapon: 'sword' },
  vault_keeper: { name: 'Tomas', look: { skin: '#a06a48', hair: '#c8c8d0', hairStyle: 'short', face: 'moustache', shirt: '#6a5a3a', pants: '#3a3a3a', boots: '#3a2a1a', accent: '#c8945a', hat: 'hood', hatColor: '#4a3a2a', noHat: false }, weapon: 'none' },
  trader: { name: 'Marla', look: { skin: '#e0ac84', hair: '#8a5a2a', hairStyle: 'ponytail', face: 'plain', shirt: '#3a6a2a', pants: '#5a4a3a', boots: '#3a2a1a', accent: '#ffd24a', hat: 'hat', hatColor: '#6a4a2a', noHat: false }, weapon: 'tome' },
  tailor: { name: 'Pip', look: { skin: '#f6d2b4', hair: '#c8945a', hairStyle: 'swept', face: 'freckles', shirt: '#e85a9a', pants: '#f4f0e0', boots: '#3a2a1a', accent: '#ffd24a', hat: 'feather', hatColor: '#e85a9a', noHat: false }, weapon: 'none' },
  rift_keeper: { name: 'Orin', look: { skin: '#d8a078', hair: '#f4e8c8', hairStyle: 'long', face: 'plain', shirt: '#4a2a6a', pants: '#2a1a3a', boots: '#1a1020', accent: '#c060ff', hat: 'hood', hatColor: '#3a1a5a', noHat: false, robe: '#4a2a6a' }, weapon: 'scepter' },
  arena_keeper: { name: 'Ada', look: { skin: '#e0ac84', hair: '#1a1a1a', hairStyle: 'ponytail', face: 'scar', shirt: '#2a3a5a', pants: '#2a2a32', boots: '#1a1a1a', accent: '#f0903a', hat: 'helmet', hatColor: '#c8945a', noHat: false, cape: '#f0903a' }, weapon: 'rapier' },
  wanderer_spot_1: { name: 'Sorrel', look: { skin: '#e0ac84', hair: '#2a2a2a', hairStyle: 'short', face: 'plain', shirt: '#3a3a3a', pants: '#2a2a2a', boots: '#1a1a1a', accent: '#f0c030', hat: 'hood', hatColor: '#2a2a2a', noHat: false, cape: '#3a3a3a' }, weapon: 'none' },
  wanderer_spot_2: { name: 'Sorrel', look: { skin: '#e0ac84', hair: '#2a2a2a', hairStyle: 'short', face: 'plain', shirt: '#3a3a3a', pants: '#2a2a2a', boots: '#1a1a1a', accent: '#f0c030', hat: 'hood', hatColor: '#2a2a2a', noHat: false, cape: '#3a3a3a' }, weapon: 'none' },
  wanderer_spot_3: { name: 'Sorrel', look: { skin: '#e0ac84', hair: '#2a2a2a', hairStyle: 'short', face: 'plain', shirt: '#3a3a3a', pants: '#2a2a2a', boots: '#1a1a1a', accent: '#f0c030', hat: 'hood', hatColor: '#2a2a2a', noHat: false, cape: '#3a3a3a' }, weapon: 'none' },
  wanderer_spot_4: { name: 'Sorrel', look: { skin: '#e0ac84', hair: '#2a2a2a', hairStyle: 'short', face: 'plain', shirt: '#3a3a3a', pants: '#2a2a2a', boots: '#1a1a1a', accent: '#f0c030', hat: 'hood', hatColor: '#2a2a2a', noHat: false, cape: '#3a3a3a' }, weapon: 'none' },
};
