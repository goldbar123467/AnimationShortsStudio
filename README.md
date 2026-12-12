# Animation Shorts Studio

Short films with blocky 3D characters. You write a film as a TypeScript file, watch and frame it in the browser, and render it to an MP4 with its sound.

Two kinds: films (any shape, any set, typed lines, a synthesized score) and story shorts (vertical story videos with real voices, word-by-word captions, stamped words and sound gags).

There are no asset files. The characters, sets, textures, sound effects and music are all generated in code; the shorts' voices come from Kokoro, an open text-to-speech model.

<table>
<tr>
<td><img src="docs/img/glade.gif" alt="The Glade: Holt walks into a glade where Wren waits by a campfire" width="100%"></td>
<td><img src="docs/img/duel.gif" alt="Frost Duel: Tanek dashes through skeletons in a snowy pass" width="100%"></td>
<td rowspan="2" width="18%"><img src="docs/img/hatchling.gif" alt="Hatchling: a vertical film in which a dragon hatches on a sky island" width="100%"></td>
<td rowspan="2" width="18%"><img src="docs/img/homework.gif" alt="The Homework Machine: a story short in a classroom, with voiced captions and stamped words" width="100%"></td>
</tr>
<tr>
<td>The Glade, 16:9</td>
<td>Frost Duel, 2.39:1</td>
</tr>
</table>

The four examples in `films/`, recorded with `npm run record` and `npm run short`. The last two are vertical; the last is a story short.

![The Studio on The Glade: the frame, a typed line, and a timeline with a track for each actor's gestures](docs/img/studio.jpg)

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173. You get the list of films, each with a thumbnail drawn from the film itself; open one to play it.

![The film list](docs/img/films.jpg)

Node 20.19 or newer, on Windows or Linux (a Mac should work too; nobody has tried it). Rendering MP4s also needs `ffmpeg` on your PATH and Playwright's Chromium (`npx playwright install chromium`). `npm run doctor` checks all of it and says what is missing. Setting up a Windows PC with an NVIDIA card: [docs/rendering.md](docs/rendering.md).

## A film is a file

This is a trimmed version of what `npm run new -- my-film` writes:

```ts
import { defineFilm } from '../src/engine/define';
import { cam, framing, shotOn, walk } from '../src/engine/frame';
import { lineTime } from '../src/engine/script';
import { biomeSet } from '../src/sets/biome';

const F = framing('16:9');
const shot = shotOn('set');
const ANA = { x: -1.4, z: 0 };
const BO = { x: 1.4, z: 0 };
const LINES = {
  hello: { by: 'ana', text: 'You took your time.' },
  reply: { by: 'bo', text: 'I brought the lantern.| Didn’t I?' },
};
const L2 = 5.5 + lineTime(LINES.hello.text) + 0.3;

export default defineFilm({
  id: 'my-film',
  title: 'My Film',
  cast: {
    ana: { person: { preset: 'rogue', look: { noHat: true, hairStyle: 'ponytail' } }, name: 'Ana', voice: 230 },
    bo: { person: { preset: 'mage', weapon: 'none' }, name: 'Bo', voice: 150 },
  },
  lines: LINES,
  script: {
    id: 'my-film',
    dur: L2 + 4,
    shots: [
      shot(0, 'S1 wide', [cam(0, [6, 4, 10], [0, 1, 0], 45), cam(5, [4, 3, 8], [0, 1.2, 0], 42)]),
      shot(5.5, 'S2 Ana', [{ t: 5.5, ...F.single(ANA, BO, ANA, 32), fov: 32 }]),
      shot(L2, 'S3 over Ana onto Bo', [{ t: L2, ...F.ots(ANA, BO, 34), fov: 34 }]),
    ],
    actors: [
      { id: 'ana', path: [{ t: 0, x: ANA.x, z: ANA.z, face: 'bo' }], clips: [{ t: 5.7, clip: 'cs_shrug' }] },
      { id: 'bo', path: [...walk(0.5, 5, { x: 8, z: -10 }, BO), { t: 5.2, x: BO.x, z: BO.z, face: 'ana' }], clips: [] },
    ],
    lines: [{ at: 5.5, id: 'hello' }, { at: L2, id: 'reply' }],
    fx: [], sfx: [], warps: [], music: [{ at: 0, v: 0 }],
    fades: [{ at: 0, dur: 1, to: 0 }, { at: L2 + 2.8, dur: 1.2, to: 1 }],
  },
  build: (quality) => ({
    sets: { set: biomeSet('woods', quality, { size: 60, ground: () => 0, growth: { count: 120, clear: (x, z) => Math.hypot(x, z) < 10 } }) },
  }),
});
```

A film has a cast (people, creatures, bosses, animals, dragons, a rigged character), lines, a script of timed tracks (shots, actor paths and gestures, lines, effects, sounds, slow motion, fades, music), and a `build()` that makes its sets and props. Times are plain numbers, so a film can compute them: `lineTime(text)` is how long a line stays up, and the cuts above move when a line is edited.

The whole format, field by field: [docs/film-format.md](docs/film-format.md).

## The Studio

Open a film and you can play it, step it a frame at a time, scrub the timeline, and slow it down. The timeline has a track for the shots, the lines, each actor's gestures, the effects and sounds, and the score. Edit the film's file and the page reloads at the same moment.

**Director's view** (`D`). A free camera over the set. It shows the shot camera's path, keys and frustum, every actor's path on the ground, and every actor by name. Put the camera where you want it and press `C` to copy a camera key for the script. Double-click the ground to copy a path key at that spot. `F` composes in the film's own frame shape through the director's lens.

![The director's view: the shot camera's frustum and keys, each actor's path in its own color, the actors list](docs/img/director.jpg)

**Vertical Shorts.** A film can be 16:9, 9:16, square or 2.39:1. The overlay lays out for the shape: on a Short, captions sit above the bottom fifth and clear of the right edge, where phone apps put their own buttons. `G` shows those areas, the thirds and title-safe. `look: { captions: 'bold' }` gives the large outlined captions Shorts use.

<p>
<img src="docs/img/short.jpg" alt="Hatchling in the Studio at 9:16 with guides on" width="49%">
<img src="docs/img/duel.jpg" alt="Frost Duel in the Studio at 2.39:1 during the slowed hammer slam" width="49%">
</p>

**Move and clip editors.** `M` opens the move editor on a person from the film's cast: pick any of the 142 gestures and moves, scrub through it, change any key's channels with sliders, and copy it back in the format of `src/cast/moves.ts`. `P` does the same for Tanek, the character on the jointed rig, and his 26 clips.

<p>
<img src="docs/img/moves.jpg" alt="The move editor holding Wren halfway through cs_point_up" width="49%">
<img src="docs/img/rig.jpg" alt="The rig clip editor on Tanek's hammer slam" width="49%">
</p>

`S` plays with sound. `R` records a WebM in the browser at the size on screen, with sound if it's on; `npm run record` makes the full-size MP4. `?` lists every key.

**Galleries.** The film list links to a cast gallery, every model a film can use drawn with the cast entry that makes it (click to copy), and a sets gallery.

<p>
<img src="docs/img/cast.jpg" alt="The cast gallery: people presets and their regalia" width="49%">
<img src="docs/img/sets.jpg" alt="The sets gallery" width="49%">
</p>

## Story shorts

A story short is a vertical video told like the blocky-avatar story videos on Shorts and TikTok: a narrator and voiced characters, captions a few words at a time with the spoken word lit, a speaker's name tag, big words stamped over the picture, quick cuts, sound gags and music.

![The Homework Machine in the Studio: a classroom, the caption with its lit word, the speaker's tag, a stamped word](docs/img/story.jpg)

You write the lines and a plan on a `Director`; the timing comes from the real voices, so a stamp lands on the word it repeats:

```ts
const due = d.say('N01', { at: 0.4 });                       // 'In this school, homework was due every single day.'
d.stamp('EVERY DAY', due.word('every'), 1.3, { y: 0.2, color: '#ff6a5a' });
const who = d.say('T01');                                     // the teacher: 'WHO WROTE THIS?'
d.act('teacher', 'stomp', who.at).mood('teacher', 'angry', who.at);
d.shot('D1 who wrote this', [d.on('teacher', who.at, { dist: 1.7, side: -0.3, fov: 44 })], 0.25);
d.sfx('slam', who.at, 0.7);
```

```bash
npm run short -- setup
```

```bash
npm run short -- new my-short
```

```bash
npm run short -- all my-short
```

`setup` fetches the Kokoro-82M voice model (Apache-2.0) and its 28 English voices once, checked against their SHA-256 sums, with a Python venv to run it. `all` speaks every line (and works out when each word is heard), renders the frames at 720×1280, and mixes the voices, 52 synthesized effects and 12 music tracks under them at -14 LUFS into `out/shorts/my-short.mp4`. `npm run short -- sheet my-short` puts the finished film on one image at a frame a second, with its loudness each second:

![A finished short at a frame a second](docs/img/story-sheet.jpg)

People come from 78 ready looks or your own (skin, clothes, hair or a hat, glasses, a jersey, a crown to change into), with 107 acts and 17 faces; their mouths move through their words. There are 38 sets (classrooms with whiteboards that say what you write, a gym, a cafeteria, a city street, a beach, a basement, a UFO and more) and 40 props, with signs, news boards and scoreboards that carry your own words. The whole format: [docs/story-shorts.md](docs/story-shorts.md).

Keep shorts about real people in `films/private/`. Git ignores it and the Studio still lists it.

## Rendering

```bash
npm run record -- --film the-glade
```

That writes `out/the-glade.mp4` at the film's shape (1280×720, or 720×1280 for a Short). The Studio runs in headless Chromium and is stepped one frame at a time, so a slow renderer still gives a smooth film. Then the film plays once in real time with its sound on; that is recorded, brought to -16 LUFS and laid under the frames.

Chromium draws on the graphics card when one answers (Direct3D 11 on Windows, Vulkan on Linux, Metal on a Mac) and in software otherwise. The frames are split between workers, each its own Chromium that skips ahead to its stretch. Random numbers are seeded by the frame, so the stretches meet without a seam: a render with four workers is byte for byte the render with one. On an NVIDIA card ffmpeg encodes with NVENC.

| Flag | |
|---|---|
| `--scale 1.5` | 1080p (1920×1080; a Short 1080×1920) |
| `--fps 24` | any frame rate (30 by default) |
| `--burn` | each frame stamped with its shot name and timecode, for review |
| `--no-audio` | frames only |
| `--sound-only` | redo the sound over frames already rendered |
| `--resume 300` | keep frames before 300 and render on from there |
| `--from 10 --to 20` | a stretch |
| `--gpu auto` | `on`: the card or fail; `off`: software only |
| `--workers 3` | how many Chromiums share the frames (by default one a CPU thread in software, one per two on a card; at most 6) |
| `--encoder auto` | `nvenc` or `x264` |

In software on a 4-thread machine with no graphics card, one worker renders about 14 seconds of film a minute and four render about 45; a card is faster, and `npm run doctor` times this machine. The sound pass then takes the film's own length. Frames stay in `out/<id>-frames/` until you delete them.

## Reviewing

```bash
npm run review -- cuts the-glade
```

`npm run review -- <command>`:

| Command | |
|---|---|
| `check` | every film's problems: tracks out of order, an actor with no cast, a line nobody says |
| `shots <film>` | the cut list: each shot's start, length and lens, each line's time and text |
| `cuts <film>` | each shot's first, middle and last frame on one sheet (`--from G3 --to G5` for some) |
| `stills <film> --at 2,12.5` | any moments on one sheet |
| `bench <film> --at 2,12` | draw calls, triangles and milliseconds a frame |
| `film out/x.mp4 --at 3,10` | frames pulled from a rendered film |
| `sound out/x.mp4` | loudness and peak each second, with silence and clipping flagged |
| `srt <film>` | the lines as an SRT subtitle file |
| `poster <film>` | a full-size frame for an upload's thumbnail |
| `gif out/x.mp4 --from 10 --to 14` | a looping GIF of a stretch |

`npm test` checks every film without a browser, builds every model and set in Node, and tests the clock, the rig and the sound kit. `npm run smoke` drives the Studio on every film in headless Chromium, every key and the director's mouse actions, and fails on any page error.

## With a coding agent

`CLAUDE.md` and the skills in `.claude/skills/` (`story-short`, `film`, `in-this-town-format` for the "In this town" story format) tell a coding agent how work goes here: write the film, run `npm test`, take stills of the middle of every shot and read them, fix what they show, render in the background, then read the finished film's sheet and its loudness before calling it done. Each tool prints the path of the image it made, so an agent can look at every step.

## What's in it

- People: 4 class looks with 9 subclass regalia, 15 townsfolk, 21 armor sets at 4 tiers, 29 weapons, 53 Super items, and faces, hair, hats and colors to mix.
- 46 creature models (elves, skeletons, zombies, spiders, war machines, tundra and fungus creatures) in up to 5 palettes, 52 bosses, 8 animals and summons, 21 dragons.
- Tanek on a jointed rig with a mixer, crossfades, a scarf on springs and 26 clips.
- 142 keyed gestures and moves for people.
- 11 sets and a set builder for 7 biomes on a ground you lay out. 40 props, from lanterns to a mothership.
- 54 synthesized sounds, 7 ambience beds, generated music with stingers and motifs, steps on four grounds.
- Effects: slashes, shockwaves, frost, sparks, bursts, afterimages. A color grade, grain and filters.
- Story shorts: 78 looks, 107 acts, 17 faces, 38 sets, 40 props, 28 voices, 52 effects, 12 music tracks, word-timed captions, stamps, title and closing cards, an old-film flashback, a boss health bar.

## Layout

| Path | |
|---|---|
| `films/` | the films; any `.ts` here that exports `defineFilm()` shows up |
| `src/engine/` | the script format and clock, the film player, the overlay, the framing helpers, sound rules |
| `src/cast/` | models: people, gear, creatures, bosses, dragons, the rig and its clips, the keyed moves |
| `src/shorts/` | story shorts: the director, their people, captions, props, sets, `defineShort` |
| `src/sets/`, `src/props/` | sets, the biome builder, props |
| `src/world/`, `src/fx/` | voxels and the texture atlas; particles, effects, the synth, the color grade |
| `src/studio/` | the Studio, the film list and galleries |
| `scripts/` | `record`, `review`, `short`, `new`, `shots`, `smoke`, `doctor`; `scripts/shorts/` the voice setup and the voice and mix (Python) |
| `tests/` | vitest |

## Where it came from

This is the cutscene studio from IMSAcraft, a browser game, taken out so films can be made without the game around it, with the game's story shorts system beside it. The game's item, enemy and boss catalogs were cut down to one table (`src/cast/catalog.ts`); the rest of the engine, the models, the sets and the tools came over with small changes. The vertical and square shapes, the director's blocking tools, the galleries and the film format are new here.

The blocky character mesh comes from Kenney's Blocky Characters (CC0). The caption font is Pixelify Sans (SIL Open Font License 1.1), bundled through `@fontsource/pixelify-sans`.

## License

MIT. See [LICENSE](LICENSE).
