# The film format

A film is one TypeScript file in `films/` whose default export is `defineFilm({...})`. The Studio lists every such file; `npm test` checks every one; `npm run record -- --film <id>` renders it.

The three films in `films/` are the best reference. Each one is commented and uses a different part of the format:

| File | Shape | What it uses |
|---|---|---|
| `the-glade.ts` | 16:9 | a biome set with its own ground and path, a walk-in, a conversation framed with `ots` and `single`, a hawk circling on a path with height, a campfire prop with its own flicker |
| `frost-duel.ts` | 2.39:1 | the jointed rig (Tanek) and its clips, creatures, falls, slow motion, `orbit`, `crane`, a custom color grade, music intensity rising through a fight |
| `hatchling.ts` | 9:16 | a vertical Short, bold captions, `lens()` for a tall frame, a prop animated from the film's `animate`, a dragon |

`npm run new -- my-film` (or `--short`) writes a working starting point.

## Units and directions

- Distances are meters (one block is one meter). A person is 1.85 m tall; their face is at about 1.62 m standing, 1.12 m seated, 1.05 m kneeling.
- `y` is up. `x` and `z` are the ground plane.
- A facing angle is radians from `+z`, turning toward `+x`: `0` faces `+z`, `Math.PI / 2` faces `+x`, `Math.PI` faces `-z`. `faceTo(a, b)` gives the angle from `a` to `b`.
- Times are story seconds from the start. Slow motion (`warps`) stretches real time, not story time.

## `defineFilm` fields

| Field | Type | Notes |
|---|---|---|
| `id` | string | The file's name is a good id. Used in URLs and output file names. |
| `title` | string | Shown in the film list. |
| `aspect` | `'16:9'` · `'9:16'` · `'1:1'` · `'2.39:1'` | Defaults to `'16:9'`. Renders at 1280×720, 720×1280, 720×720, 1280×536; `--scale 1.5` for 1080p. |
| `letterbox` | boolean | Black bars in and out. Defaults to on for 16:9 only. |
| `cast` | `Record<id, CastEntry>` | What each actor is. See [The cast](#the-cast). |
| `speakers` | `Record<id, Speaker>` | Voices with no body: a narrator, a radio. `{ name, voice?, gold? }`. |
| `lines` | `Record<id, { by, text }>` | `by` is a speaker's or cast entry's id. `|` in `text` is a beat: typing pauses 0.45 s. |
| `script` | `CutsceneScript` | The timed tracks. See [The script](#the-script). |
| `build(quality)` | function | Makes the sets and props, in the browser. See [build()](#build). |
| `look` | `{ grade?, grain?, captions? }` | See [Look](#look). |
| `poster` | number | The moment its thumbnail shows. A third of the way in by default. |

## The cast

A cast entry is one of:

```ts
{ person: PersonSpec }                                // a person
{ creature: 'spider', court: 'mire', scale: 1 }      // one of 46 creature models, in a palette
{ boss: 'obsidian_drake' }                            // one of 52 bosses, at its own size
{ animal: 'wolf' }                                    // wolf, bear, hawk, skeleton_ally, skeleton_archer, storm_totem, fire_spirit, iron_golem
{ dragon: 'frost_drake', trim: '#ffd24a', mythic: false }
{ rig: 'tanek' }                                      // the jointed rig and its 26 clips
```

Add `name`, `voice` (Hz; 0 for no blips) and `gold` (a gold name over its lines) to any entry that speaks.

`npm run dev`, then **Cast** on the film list (`/?gallery=cast`), shows every option drawn, with the entry that makes it. Clicking a card copies the entry.

### PersonSpec

| Field | Notes |
|---|---|
| `preset` | `warrior`, `ranger`, `mage`, `rogue`, or one of the 15 townsfolk ids (`warrior_trainer`, `weaponsmith`, `trader`, ...). Defaults to `warrior`. |
| `regalia` | A class preset's subclass look: `paladin`, `berserker`, `juggernaut`, `sharpshooter`, `beastmaster`, `pyromancer`, `necromancer`, `assassin`, `trickster`. |
| `look` | Any part of the look changed: `skin`, `hair`, `hairStyle` (`bald` `buzz` `short` `swept` `long` `ponytail` `braids` `mohawk`), `face` (`plain` `freckles` `beard` `moustache` `scar` `warpaint`), `eyes`, `shirt`, `pants`, `boots`, `accent`, `hat` (`helmet` `hood` `wizard` `cowl` `horned` `crown` `feather` `fur` `skull` `jester` `hat`), `hatColor`, `cape`, `robe`, `mask`, `noHat`, `kit` (whose clothes the skin shows). Colors are hex strings. |
| `weapon` | One of 29 kinds or `none`: `sword`, `axe`, `claymore`, `greatsword`, `mace`, `war_hammer`, `katana`, `rapier`, `glaive`, `sickles`, `daggers`, `shadow_claws`, `shadow_talons`, `bow`, `longbow`, `twin_bow`, `crossbow`, `repeating_crossbow`, `arbalest`, `scatterbow`, `blaster`, `blaster_rifle`, `firework_launcher`, `bombard`, `staff`, `wand`, `tome`, `scepter`, `focus_orb`. |
| `armor` | An armor set on all five armor slots: `iron`, `steel`, `heartwood`, `bog_iron`, `ember_ore`, `sunstone`, `obsidian`, `thorn_court`, `mire_court`, `ember_court`, `sun_court`, `high_court`, `rift`, `cafeteria`, `bastion`, `hivewarden`, `starweave`, `duskrunner`, `orbital`, `turkey`, `heritage`. |
| `tier` | `0` plain, `1` everyday, `2` the set's colors, `3` its full look with glow (the default when `armor` is set). |
| `supers` | Super item ids, each worn in its own slot. A Super weapon replaces the held weapon unless `weapon` is set. |
| `element` | The held weapon's glow: `fire`, `frost`, `storm`, `shadow`. |

## The script

```ts
script: {
  id, dur,
  title?: { at, dur, text },
  shots: Shot[],
  actors: ActorDef[],
  lines: LineCue[],
  fx: FxCue[],
  sfx: SfxCue[],
  warps: Warp[],
  fades: Fade[],
  music: { at, v }[],
  score?: ScoreCue[],
  air?: { at, vol }[],
  end?: { at, text },
}
```

Every track must be in time order and inside `0..dur`. The first shot starts at 0. `npm test` and the Studio both say when it isn't.

### Shots

```ts
{ at: 12, name: 'G4 OTS on Holt', set: 'glade', cam: [CamKey, ...], shake?: 0..1 }
CamKey = { t, p: [x, y, z], l: [x, y, z], fov? }   // where the lens stands, what it looks at, its vertical lens in degrees (40 by default)
```

A shot plays until the next one cuts in. With two keys the camera eases from one to the other; with more it glides through all of them. Before its first key and after its last it holds. The name's first word is its id in `npm run review -- cuts --from G3 --to G5`.

### Actors

```ts
{
  id: 'holt',
  cast?: 'holt',                 // a key of cast (the actor's own id by default)
  prop?: 'fire',                 // or a prop from build().props
  path: PathKey[],
  clips: { t, clip, dur? }[],
  set?, scale?, holo?: '#7affc0', from?, until?, fall?: { t, from: 'tanek' }, ghosts?: [t, ...],
}
PathKey = { t, x, z, y?, face?, e? }
```

- `path`: where it is over time. Between keys it eases (`e: 'ease'`, the default), moves at a steady speed (`'linear'`, for walks and runs), jumps there as soon as the key before has passed (`'snap'`), or holds where it was until this key's time and then jumps (`'cut'`, for a move between two shots). `y` lifts it off the ground (a bird, a dragon). Actors stand on the set's ground on their own.
- `face`: from this key on, an angle, another actor's id (it keeps turning to face them), or `'walk'` (it faces the way it moves). Actors turn the short way round, quickly; at dash speed they turn at once.
- `clips`: gestures and moves. People play any of the 31 gestures (`cs_talk`, `cs_shrug`, `cs_nod`, `cs_ready`, `cs_wave`, `cs_point`, `cs_point_up`, `cs_present`, `cs_arms`, `cs_bow`, `cs_salute`, `cs_sit`, `cs_sit_up`, `cs_sit_talk`, `cs_sit_tap`, `cs_helm`, `cs_chest`, `cs_sit_str`, `cs_palm`, `cs_flip`, `cs_throw`, `cs_lookdown`, `cs_lookup`, `cs_hammer`, `cs_fold`, `cs_count`, `cs_write`, `cs_string`, `cs_cast`, `cs_kneel`, `cs_shade`), the emotes (`wave`, `cheer`, `dance`, `sit`, `point`, `bow`) and 111 weapon moves (`swing`, `sw_spin`, `kt_draw`, `bw_shot`, ...). Creatures play `swing`, `thrust`, `shoot`, `cast`, `slam`, `spin`, `whirl`. The rig plays its own clips: `c_slash1` to `c_slash4`, `c_dash`, `c_flip`, `q_draw`, `q_whirl`, `q_slam`, `q_stow`, `down`, `rise`, `win`, `kneel`, `look_up`, `extend`, `deflect`, `arms_cross`, `point`, `talk_a`, `talk_b`, `turn_away`, `blink_out`. `dur` stretches a clip. The Studio's **Moves** and **Rig** tabs play and edit any of them.
- `fall`: struck down at `t`, falling away from another actor, sinking and fading.
- `from` and `until`: not shown before and after. `set`: shown only on that set.
- `ghosts`: afterimages of the rig at these times (a dash).
- `holo`: a flickering see-through projection in this color.

### Lines

```ts
lines: [{ at: 10.1, id: 'smoke', dur?, comms?, who? }]
```

A line types at 34 letters a second, pauses at each `|`, then holds long enough to read. `lineTime(text)` is how long that is and `wordAt(text, word)` is when a word appears, so a film can time its cuts and gestures from its lines and keep them when a line changes (see `the-glade.ts`). `comms` shows it in italics with a radio click and a lower voice; `who` overrides the name shown (`''` for none).

### Effects and sounds

```ts
fx:  [{ at, kind, actor?, hand?, x?, z?, y?, r?, to?, dur?, facing?, color? }]
sfx: [{ at, name, vol? }]
```

`kind` is one of `slash`, `cross`, `burst`, `frost`, `shatter`, `ring`, `blink`, `sparks`, `arrow` (from `actor` to `to` over `dur`), `flash`, `snowblast`. An effect sits at an actor's feet, or at `x`, `z` (and `y`).

`name` is one of the synth's sounds: `swing`, `swingHeavy`, `hit`, `crit`, `arrow`, `magic`, `explosion`, `hurt`, `die`, `emerald`, `item`, `unique`, `levelup`, `potion`, `dodge`, `blink`, `lightning`, `fire`, `freeze`, `click`, `gate`, `chest`, `roar`, `spawn`, `heal`, `denied`, `summon`, `break`, `fuse`, `shout`, `victory`, `defeat`, `key`, `whistle`, `laser`, `stepGrass`, `stepStone`, `stepWood`, `stepGravel`, `cloth`, `whoosh`, `kneel`, `clank`, `knock`, `creak`, `coins`, `scratch`, `paper`, `draw`, `twang`, `thunk`, `chime`, `boom`, `swell`.

Some sound needs no cue: footsteps (on the set's ground, every stride, quieter the further off), each gesture's own sounds (a hand on a chest, coins counted), the rig's clips, a prop's own sounds, each set's air (its ambience beds: `wind`, `forest`, `night`, `fire`, `water`, `town`, `cave`) and a voice blip for every other letter of a line. A line ducks the music and the air while it is up.

### Music

```ts
music: [{ at: 0, v: 0 }, { at: 9, v: 1 }]              // intensity 0..1: it quickens and its beat comes in as it rises
score: [{ at, spec?, sting?: 'reveal' | 'dark', motif?: true | [[degree, eighths], ...], silence?, vol? }]
air:   [{ at, vol }]                                    // the set's ambience level; 0 is silence
```

The music is generated from a `MusicSpec`: `{ root: 45, scale: [0, 2, 3, 5, 7, 8, 10], tempo: 72, style?: 'synth' }` (a MIDI root note, the scale's steps, beats a minute). `build()` sets the first one; a score cue's `spec` changes it from the next bar. A `sting` lands on the nearest beat. A `motif` plays a phrase over the music (`true` for the default one).

### Time

```ts
warps: [{ from: 12.2, to: 14.6, speed: 0.3 }]          // slow motion: story time runs at 0.3× real time
fades: [{ at: 0, dur: 1.2, to: 0 }, { at: 25, dur: 1.4, to: 1 }]   // from black, to black
end:   { at: 23, text: '...' }                          // a closing card over the last frames
```

## build()

```ts
build(quality) {
  return {
    sets: { glade: biomeSet('woods', quality, plan) },  // every set a shot or actor names
    props: { fire: flame },                              // factories for prop actors
    score: { root: 50, scale: [0, 2, 4, 5, 7, 9, 11], tempo: 76 },   // or null for no music
    animate(t, dt, prop) { /* move the film's own pieces: prop('fire').userData.glow(...) */ },
  };
}
```

`quality` is `'high'` for renders and the Studio, `'low'` for thumbnails. Sets are built once per Studio visit and kept while you scrub.

### Sets

`npm run dev`, then **Sets** on the film list (`/?gallery=sets`), shows every set with the call that builds it.

| Call | What it is |
|---|---|
| `biomeSet(biome, quality, plan)` | Any of `woods`, `swamp`, `mines`, `desert`, `spire`, `tundra`, `glowcap` on a ground you lay out: `{ size?, ground(x, z), top?(x, z, rng), water?: { level, at(x, z), color? }, growth?: { count, clear(x, z), seed? }, dress?(world, group, rng), light?: { sky, fog, sun, sunI, sunAt, fill, hemi, stars, target }, air?, footing? }`. It carries its biome's color grade. |
| `woodsSet(quality, 'dusk' \| 'morning')` | A road through woods, a hill to the north, a clearing. `ROAD_Z`, `HILL`, `CLEARING`, `EDGE`. |
| `darkSet(color)` | Black with one point light (`.light`). |
| `crashSet(quality, { impact, wind })` | Night woods, a ridge with a camp and a campfire, a crash site. `CAMP`, `CAMPFIRE`, `CRASH`, `RIDGE`, `GLADE`. |
| `landingSet(quality, { shade })` | A desert landing field with pads and rock stacks. `MAIN_PAD`, `PADS`, `DUNE`, `BEACON`. |
| `spireSet(quality)` | A platform atop a spire over a cloud sea, a stair round it. `TOP`, `PLATFORM_R`, `stairPoint(theta)`. |
| `islandsSet(quality, null)` | Sky islands at day over the land far below. `ISLES`. |
| `gateSet(quality, cue, color)`, `vaultSet(quality, cue)` | A rune gate whose doors swing shut on cue, and the vault behind it. |
| `fallSet(quality, { sunrise, sinks })` | Islands over a cloud sea at dawn. |
| `passSet(quality)` | Rimeheart Pass: a frozen pass at dusk with aurora and snow; flashes with frost effects. |

Each set file exports its landmarks, so a film can place people by them.

### Props

`src/props/props.ts`: `lantern`, `banner`, `pedestal`, `chest`, `disc`, `beam`, `wedge`, `coinsProp`, `seat`, `anvil`, `dyeTable`, `boardCards`, `armorStand`, `weaponRack`, `bowRack`, `wallSheet`, `robeRack`, `flame`, `runeLight`, `motes`, `notePost`, `dagger`. A prop that lights has `userData.glow(v)`; a banner has `userData.sway(t)`.

`src/props/ships.ts`: `crashingShip`, `mothership`, `dropPod`, `fighter`, `projector`, `fireColumn`, `blast`, `scanCone`, `dropship`, `sandRing`, `plate`, `spireBeam`, `hullSection`.

`src/props/mission.ts`: `eggs` (with `userData.hatch(k)`), `webBetween`, `oreCart`, `bonePile`, `orbitalStrike`.

A prop is any function that returns a `THREE.Object3D`, so a film can make its own.

## Look

```ts
look: {
  grade: 'set' | 'vivid' | 'soft' | 'mono' | 'warm' | 'cool' | 'none' | Grade,
  grain: 0..1,
  captions: 'box' | 'bold',
}
Grade = { lift: [r, g, b], gain: [r, g, b], warmth, saturation, contrast, vignette }
```

`'set'` uses the set's own grade (biome sets carry one). A named look goes over the set's grade. `captions: 'bold'` shows lines as large outlined words with no box, as Shorts and reels caption them.

## Framing helpers

`src/engine/frame.ts`. `framing(aspect)` gives the helpers for a frame of that shape, since where a face lands across the frame depends on its width:

```ts
const F = framing('9:16');
F.lens(32)                                       // a lens that covers about what 32° covers in a wide frame
F.aim(p, face, sx, sy, fov)                      // the look point that puts `face` at (sx, sy) on screen, each -1..1
F.ots(hero, other, fov, { back, side, y, sx, sy, faceY })      // over hero's right shoulder onto other
F.single(subject, toward, hero, fov, { dist, side, y, sx, sy, faceY })  // a single from hero's side of the line
F.onFace(t, subject, faceY, lookingAt, dist, fov, side, sx, camY)       // a close shot of a face
F.lowUp(t, subject, ground, height, from, dist, fov, side)              // low, looking up at something tall
```

And for any frame:

```ts
cam(t, p, l, fov)                                // a camera key
shotOn('glade')(at, name, keys, shake?)          // a shot on one set
walk(t0, t1, from, to)                           // path keys walking from one mark to another
orbit(t0, t1, center, r, y, a0, a1, fov, n)      // keys round a point
dolly(t0, t1, center, bearing, y, d0, d1, fov0, fov1)
crane(t0, t1, from, to, y0, y1, lookAt, fov0, fov1)
follow(t0, t1, path, { back, side, height, lookY, ahead, fov, every })   // track an actor along its path
loop(clip, from, to, every)                      // a gesture repeated (someone at work in the background)
```

The usual rule for a conversation holds in the helpers: keep the camera on one side of the line between two people, so one stays screen left and the other screen right in every cut. `ots(a, b)` and `single(b, a, a)` both stay on `a`'s right.

In the Studio's director view (`D`), **Copy camera key** (`C`) copies a `cam(...)` for wherever you have put the director's camera, and a double-click on the ground copies a path key there.
