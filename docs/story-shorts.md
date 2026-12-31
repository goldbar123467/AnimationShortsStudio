# Story shorts

A story short is a vertical video told like the blocky-avatar story videos on Shorts and TikTok: a narrator and voiced characters, captions one word at a time with the key words bigger, a speaker's name tag, big words stamped over the picture, quick cuts, sound gags and music. `films/homework-machine.ts` is a complete one.

It is a film like any other (the Studio plays it, `npm run review` checks it), with three differences: it is written on a `Director` instead of as raw tracks, its people are the shorts' own rig (faces that change, mouths that move with their words), and its sound is made apart from the frames.

## Making one

```bash
npm run short -- setup
```

Once per machine: downloads the Kokoro-82M voice model (Apache-2.0) and its 28 English voices through npm, checks them against their SHA-256 sums, and makes a Python venv that runs it, in `~/.cache/shorts-kokoro` (`KOKORO_DIR` to move it). Needs `python3` and `ffmpeg`.

```bash
npm run short -- new my-short
```

Writes `films/private/my-short.ts`, an "In this town" short with its beats laid out, and an empty `films/private/voiced/my-short.json`. Git ignores that folder; move both up to `films/` (and the imports one level) for a short you want to commit.

```bash
npm run short -- voice my-short
```

Speaks every line, a WAV each, and writes when each word is heard into the short's `voiced/my-short.json`. The plan reads those times, so run it again after changing any line. Before a line is voiced the director estimates it at about three words a second, so you can block a short before voicing it.

```bash
npm run short -- render my-short
npm run short -- mix my-short
npm run short -- sheet my-short
```

`render` steps the frames at 720×1280, 30 fps. `mix` lays the voices, the effects and the music (all synthesized in `scripts/shorts/mix.py`) under them, ducks the music under speech, brings it to -14 LUFS and writes `out/shorts/my-short.mp4`. `sheet` puts the finished film on one image at a frame a second and prints its loudness, second by second. `npm run short -- all my-short` runs voice, render and mix.

## Checking it

Look before rendering. A render takes a couple of minutes; stills take seconds.

```bash
npm run review -- shots my-short
npm run review -- stills my-short --at 1.3,2.9,3.9 --cols 7
npm run review -- clips my-short --step 0.1
```

`shots` lists every shot's start, length and lens. `stills` draws any moments with each shot's name and time stamped on. `clips` measures every moment for anyone inside anyone, inside a prop or sunk into the ground, and prints each with its time, shot and the parts; it should print `no clips`. A good first pass is the middle of every shot on one sheet. Look for: a face hidden behind a prop or another person, a camera inside a wall or a body, words on a board or sign cut off by the narrow frame, a stamp still up over the next shot, a title or stamp running off the edge.

After the render, `npm run short -- sheet my-short` and read the sheet frame by frame against the lines.

## The file

```ts
import { Director, type ShortLine, type Speaker, type Voiced } from '../src/shorts/director';
import { defineShort } from '../src/shorts/short';
import voiced from './voiced/my-short.json';

const SPEAKERS: Record<string, Speaker> = {
  narr: { name: '', voice: 'af_bella', lang: 'en-us', pitch: 3, color: '#ffffff' },
  sam: { name: 'Sam', voice: 'am_puck', lang: 'en-us', pitch: 4, color: '#7fd0ff' },
};
const LINES: ShortLine[] = [
  { id: 'N01', who: 'narr', text: 'In this school, nobody runs in class.' },
  { id: 'S01', who: 'sam', text: 'Except me.' },
];

export default defineShort({
  id: 'my-short',
  title: 'My Short',
  speakers: SPEAKERS,
  lines: LINES,
  voiced: voiced as Voiced,
  plan(v) {
    const d = new Director('my-short', 'My Short', SPEAKERS, LINES, v, { sam: 'sam' });
    // the classroom stands at the origin (CLASS); its walls are 6 m off each side and 5 m front and back
    d.useSet('classroom');
    d.actor('sam', 'kid4', -3, 2, Math.PI / 2);
    const rule = d.say('N01', { at: 0.3 });
    d.stamp('NO RUNNING', rule.word('runs'), 1.2, { y: 0.2, size: 0.14, color: '#ff6a5a' });
    d.shot('A1 the class', [d.from(0, [2.5, 1.8, 4.2], [0, 1.2, 0], 50)]);
    const me = d.say('S01');
    d.act('sam', 'sprint', me.at).mood('sam', 'laugh', me.at);
    d.walk('sam', 3, 2, 1.2, { at: me.at, e: 'linear' });
    d.shot('A2 Sam', [d.on('sam', me.at, { dist: 2, side: 0.3, fov: 44 })]);
    return d.plan(d.t + 1);
  },
});
```

The last argument to `Director` says which actor speaks for each speaker, so their mouth moves through their words; the narrator has none.

### Speakers

`voice` is one of Kokoro's: `af_alloy`, `af_aoede`, `af_bella`, `af_heart`, `af_jessica`, `af_kore`, `af_nicole`, `af_nova`, `af_river`, `af_sarah`, `af_sky`, `am_adam`, `am_echo`, `am_eric`, `am_fenrir`, `am_liam`, `am_michael`, `am_onyx`, `am_puck`, `am_santa` (`lang: 'en-us'`), `bf_alice`, `bf_emma`, `bf_isabella`, `bf_lily`, `bm_daniel`, `bm_fable`, `bm_george`, `bm_lewis` (`lang: 'en-gb'`). `pitch` raises it in semitones (3 to 5 makes a child's voice from an adult one); `speed` slows or quickens it; `whisper: true` takes the hum out of it and leaves the breath. One voice said two ways is two speakers (a narrator, and the same narrator whispering). `name` and `color` make the tag over their captions; an empty name shows none.

### Lines

`text` is the caption. `say` is what the voice reads, where the caption reads wrong aloud: `{ text: 'WHO DID THIS?', say: 'Who did this?' }`, `{ text: 'Mr. Lee', say: 'Mister Lee' }`, a name spelled for how it sounds. Captions show one word at a time, as it is said, without its comma or full stop; the words in `big` are half as big again, and yellow: `{ text: 'Nine thousand tacos.', big: ['tacos'] }`.

### The director

Time moves as you go: `d.t` is now, `say` moves it to the line's end, `at(t)` and `wait(s)` set it.

| Call | |
|---|---|
| `say(id, { at, gap, keep, caption, also })` | A line: its voice, captions and the speaker's mouth. Returns `{ at, end, words, word(w, n) }`; `word('cringe')` is when that word is heard, for cutting and stamping on it. `keep` leaves time where it was (a chorus); `caption: false` voices it without captions; `also` moves more mouths. |
| `actor(id, look, x, z, face, { scale, from, until, y })` | Someone or something on the set: a look by name, a `Look` of your own, or `'prop:<name>'`. |
| `place`, `face`, `walk`, `hop`, `arc`, `glide`, `fly` | Moving them: at once, turning, walking, hopping, flying a curve, gliding, flying off struck. |
| `act(id, act, at)` | A pose or motion: one of the 112 acts below. One blends into the next. |
| `mood(id, face, at)` | Their face: `happy`, `sad`, `shock`, `smug`, `angry`, `determined`, `confused`, `laugh`, `deadpan`, `wow`, `worried`, `proud`, `sleepy`, `sweat`, `snore`, `stare`, `jaw`, `evil` (glowing violet eyes, a crooked grin). |
| `hat(id, hat, at)` | Change hats (one of their look's `spare`): a crown, a promotion. |
| `bib(id, on, at)` | Their cape swung round to the front, where it hangs like a bib, or back behind them. |
| `useSet(name)` | The set the next shots are on. |
| `shot(name, keys, shake, { move })` | A shot from its first key's time. The name's first word is its id. A camera that stands still is given a move: a slow `push` in (the default), a `pull` out to the framing, a `drift` sideways, or `hold`; with a faint handheld sway. |
| `camera({ push, max, sway })` | How still shots move: the share of the distance pushed a second, the most in all, the sway's size (0 for none). |
| `on(id, t, { dist, side, h, fov, sy, ly, face, crop })` | A camera key framed on someone's eyes: `dist` m off, `side` radians round from their front, their eyes `sy` of the half-frame above the middle, `ly` lower to show more body. It keeps a hat in frame unless `crop`. |
| `from(t, p, at, fov, sy)` | A camera key from a point, with `at` placed `sy` above the middle. |
| `track(name, id, t0, t1, o)` | A shot that follows someone. |
| `two(a, b, t, { fov, margin, h, ly, sy, turn })` | A camera key on two people talking: from the side both face, far enough to hold both, turned or lifted until nobody stands in the way. |
| `ots(from, to, t, { fov, back, side, h, sy })` | A camera key over `from`'s shoulder onto `to`'s face. |
| `wipe(at, kind, dur, color)` | A wipe over a cut to another place: `iris` (a closing circle) or `swipe` (a slanted panel across). |
| `stamp(text, at, dur, { color, y, size })` | Big outlined words popping in over the picture. |
| `mark(id, kind, at, dur, { side, sound })` | A reaction mark by someone's head, with its sound: `exclaim` (!), `question` (?), `anger` (a vein), `sweat` (a drop), `sparkle`, `hearts`, `zzz`, `idea` (a bulb), `dizzy` (stars round the head), `gloom` (lines down the face), `notes`. It stays readable on someone far off. `sigil` is a symbol of the short's own (`draw` paints it on a square canvas), glowing past a hand (`on: 'handR'`) or over the head: a side's mark, a spell's rune, or a name (`nameTag('Mayor')` from `marks.ts`). |
| `hold(id, prop, from, until, { hand, at, rot, scale })` | A prop in someone's hand (a staff, a phone, a trophy), placed from the hand's middle in the arm's own space. |
| `chapter(at, dur, num, name, color)` | A chapter's card: a small spaced line over the chapter's name, the picture dimmed behind. For a short long enough to have acts. |
| `impact(at, { dur, color, shake, sound, lines })` | A hit: a white flash, focus lines in from the edges, the camera jolted, a smack. `lines: false` keeps the flash and the jolt and leaves the picture clear. |
| `captionSize(word, key)` | The captions' letters, a share of the frame's width: 0.115 for a word and 0.175 for a key word unless set. |
| `speed(from, until, color)` | Speed lines streaming in from the edges: a rush, a chant, a big moment. |
| `grade(kind, at, fade)` | The picture's color from `at`, crossfading: `warm`, `cool`, `night`, `dream`, `gloom` (grey and low), `hot`, `gold`, or `none`. |
| `vignette(v)` | How dark the corners are (0.3 unless set; 0 for none). |
| `sfx(name, at, vol)` | A sound: `rimshot`, `siren`, `cough`, `snore`, `scream`, `glitch`, `rumble`, `fire`, `zip`, `creak`, `choir`, `engine`, `magic`, `plane`, `rocket`, `skate`, `fwump`, `thunder`, `bell`, `typing`, `page`, `scribble`, `crickets`, `clack`, `gasp`, `heartbeat`, `roar`, `lightsOff`, `hit`, `victory`, `sting`, `dribble`, `buzzer`, `slam`, `cheer`, `boom`, `whoosh`, `boing`, `trombone`, `pop`, `step`, `stomp`, `thud`, `click`, `door`, `knock`, `slide`, `crash`, `bonk`, `chime`, `drumroll`, `scratch`, `swish`, `smack`, `toll` (a tower bell), `fizzle` (a spell that fizzles), `splash`, `bubbles`, `crack`, `shatter` (china), `burp`, `yell` (someone shouting, no words), `mute` (the sound switched off), `shrink` (something huge made small), `squeak` (a tiny foot), `snip` (scissors), and the marks' own (`ding`, `huh`, `vein`, `drip`, `twinkle`, `aww`, `bulb`, `tweet`, `gloom`). |
| `music(track, at, vol)` | Music from here until the next cue: `town`, `townDark`, `townHome` (the "In this town" score: one music-box tune, plain, at night, and come right), `quirky` (a deadpan storyteller's lo-fi loop), `bouncy`, `hype`, `tense`, `suspense`, `sad`, `warm`, `march`, `epic`, `grind`, `boss`, `holy`, `oldtime`, or `none`; or a music file of your own, by its path from the repository's root (`'films/private/music/song.mp3'`), brought to the same loudness. |
| `title(text, at, dur)` | The opening title (lines split by `\n`): its letters slam in one by one with a rush and a hit. |
| `card(at, title, sub, foot, { ladder })` | The closing card; `foot` is a button's words, `ladder` a pawn climbing eight ranks. |
| `tag(text)` | A small tag over the top all through (a channel's name). |
| `cue(name, v, at)` | A level for a set's or the short's own timed pieces (`levelAt(plan.cues.name, t)`). |
| `oldFilm(from, until)` | That stretch as an old black-and-white film (a flashback). |
| `boss(name, from, until)` | A boss's health bar (its level the cue `bossHp`). |
| `sing(ids, at, dur)` | Mouths moving with no voice (a choir over the music). |
| `effect(fx)`, `fade(at, dur, to)` | The player's effects (`poof` is a puff of smoke where someone vanishes or appears); fades to and from black. |
| `plan(dur)` | Done: the plan, `dur` s long. |

### Acts

`idle`, `talk`, `talk2`, `point`, `pointLaugh`, `laugh`, `sad`, `shock`, `gasp`, `shrug`, `confused`, `lookAround`, `hop`, `land`, `spin`, `celebrate`, `wave`, `determined`, `deadpan`, `royal`, `stern`, `lean`, `slide`, `tumble`, `legsUp`, `zoom`, `lookUp`, `stomp`, `welcome`, `flex`, `dribble`, `crossover`, `crossback`, `hold`, `dunk`, `fall`, `sit`, `sitThink`, `sitTalk`, `slam`, `sitShock`, `crutch`, `crutchSad`, `crutchCheer`, `scribble`, `sleepWrite`, `paperUp`, `sitStill`, `sitSweat`, `sitClap`, `clap`, `roar`, `liftHead`, `holdHead`, `sixSeven`, `freeze`, `read`, `type`, `nod`, `sitSix`, `sitLook`, `shrink`, `write`, `mog`, `clown`, `sitLaugh`, `mew`, `owl`, `hussStand`, `sing`, `descend`, `crown`, `gaming`, `lie`, `restless`, `rideUp`, `lift`, `eat`, `hang`, `chute`, `ride`, `skate`, `sitNod`, `spinBall`, `sprint`, `sprintFire`, `wallRun`, `pushup`, `flip`, `kneeSlide`, `tie`, `stuck`, `cling`, `emote`, `stare`, `faceplant`, `tpose`, `pretty`, `sitCough`, `sitPoint`, `crossed`, `sitChill`, `rip`, `sitRaise`, `bow`, `mop`, `tow` (hauling on a rope over the shoulder), `photo` (a phone held up in the left hand), `pinch` (two hands making something smaller), `thin` (hiding behind a post), `reach` (both arms up for something too high), `dive`.

`sit…` acts are seated: put the actor at a desk's chair.

### Looks

By name: `claude`, `sidekick`, `sidekickHero` (the series' heroes), `pawn`, `pawnMom`, `queen`, `rook`, `knight`, `bishop`, `king`, `pawnW`, `pawnB`, `pawnB2`, `kid1` to `kid8`, `kidGlasses`, `kidBand`, `partyKid`, `foodKid`, `orangeKid`, `friend1` to `friend3`, `uni1` to `uni5` (uniform polos), `sweater1` to `sweater3`, `teacher`, `teacherGlasses`, `teacherLongHair`, `teacherBun`, `teacherBun2`, `mathTeacher`, `principal`, `lunchLady`, `mom`, `dad`, `bigBro`, `neighborDad`, `neighborMom`, `neighborKid`, `partyKing`, `baller`, `ballerHurt`, `hooper`, `hooper2`, `hooper3`, `jersey6`, `jersey7`, `skater`, `parachuter`, `rocketKid`, `fireKid`, `mopper`, `agent`, `tiger`, `alien`, `alien2`, `alien3`, `choirA` to `choirC`, `angel`, `ogSkin`, `bot`, `rival`, `noob`, `townA` to `townD`.

Or your own:

```ts
const JAMIE: Look = { skin: '#c88f68', torso: '#3a9d6a', trim: '#ffffff', legs: '#2c3040', shoes: '#f6f6f6', hat: 'hair', hatColor: '#2a1a12', hatTrim: '#2a1a12', glasses: '#111111', spare: ['king'] };
```

`hat` is `hair`, `puffs`, `long`, `bun`, `band`, `party`, `antenna`, `tiger`, `hood`, `chef`, `cap`, `none`, or a chess piece's (`pawn`, `king`, `queen`, `rook`, `bishop`, `knight`). Also `skirt`, `cape`, `beard`, `glasses`, `jersey`, `emblem` (a painter for the chest: `burst` is Claude's mark), `ball`, `cast`, `stripes`, `gear` (`board`, `chute`, `rocket`, `fire`, `mop`, each shown in its act).

### Sets

`useSet(name)`: `town` (Chess Town, a giant board), `classroom`, `clubroom`, `arena`, `firstGrade`, `lab`, `playground`, `english`, `math`, `science`, `algebra`, `social`, `checkpoint`, `sel`, `studyHall`, `homeroom`, `reading`, `ixlMath`, `ixlEla`, `gym`, `cafeteria`, `hallway`, `home`, `street`, `winter`, `beach`, `park`, `amusement`, `bedroom`, `court`, `party`, `partyBright`, `city`, `cityDusk`, `cityNight`, `nap`, `gameIsland`, `basement`, `ufoInside`.

Each stands at its own place (`src/shorts/sets/schoolPlaces.ts`: `CLASS`, `GYM`, `CITY`...); put people relative to it. A classroom's whiteboard can say anything:

```ts
sets: { classroom: (q, p) => classroomSet(q, p.cues, 'algebra', CLASS, [['HOMEWORK', 0.05, 0.27, '#b8322a', 0.2]]) },
school: { name: 'MAPLE MIDDLE', club: 'MAPLE CHESS CLUB', team: 'OWLS' },
```

`school` puts your names on the school's signs, banners and arena.

Every set has a bed of air under it in the mix, and a swish plays where the place changes. People walking near the camera get footsteps (a step as each foot comes down), someone rushing past a whoosh, and a hop lands with a puff of dust and a thud; none of these need writing. The built-in sets know theirs; a short's own sets say theirs in `air`, one of `room`, `class`, `hall`, `outdoor`, `city`, `night`, `rain`, `storm`, `sea`, `crowd`, `hum`, `cave`, `none`:

```ts
air: { office: 'hum', town: 'city', backyard: 'outdoor' },
```

A set of your own can use the built-in sets' pieces (`src/shorts/sets/`): `surroundings` (a street, houses, trees and hills round an outdoor set), `skyLife` (drifting clouds and circling birds; call its update from the set's), `windowRow` (windows with a view out of them).

### Props

`'prop:<name>'`: `hoop`, `table`, `ball`, `desk`, `deskBook`, `deskLaptop`, `deskLab`, `deskIxl`, `plane`, `cannon`, `volcano`, `zipline`, `trampoline`, `podium`, `bigKey`, `bigCheck`, `fish`, `trashCan`, `hamster`, `beam`, `snackTable`, `roofFire`, `newsBoard`, `saucer`, `mailbox`, `mailboxEyes`, `lava`, `carRed`, `carBlue`, `carGreen`, `saladTable`, `scoreboard`, `rainbowBar`, `closetDoor`, `car`, `chair`, `coasterCar`, `gameTv`, `paper`, `tigerHead`.

Props with words are makers you call in `props` with your own words: `bigScreen(pages)` (a lit screen for a building's front; `userData.show(n)` turns its page), `easel(bg, lines)` (a sign), `newsBoard(lines, header)`, `bigCheck(to, from, amount, header)`, `scoreboard(home, away)`, `podium([line1, line2])`, `paper(name)`. Any function that returns a `THREE.Object3D` is a prop; `animate` moves it:

```ts
props: { rules: () => easel('#ffffff', [['THE RULES', 0.2, 0.15, '#1b2a5e'], ['NO RUNNING', 0.5, 0.24, '#d8342a']]), machine },
animate: (t, _dt, prop, plan) => prop('machine')?.userData.glow?.(levelAt(plan.cues.machine, t)),
```

### Models from Blender

A prop or a set can use models made in Blender. A model's script is Python that builds its scene with `bpy` and the helpers in `scripts/blender/studio.py`, then exports it:

```python
import bpy
import studio as s

s.reset()
gold = s.mat("gold", "#e8b84a")
glow = s.mat("gem", "#2aa8ff", emit=0.9)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.2, location=(0, 0, 0.4))
s.give(bpy.context.object, glow)
bpy.ops.mesh.primitive_cylinder_add(radius=0.12, depth=0.2, location=(0, 0, 0.1))
s.give(bpy.context.object, gold)
s.export()  # gem.json beside the script
s.look()    # with --look: out/models/gem.png, to check it
```

`npm run model -- setup` puts Blender's Python module in a venv once (`~/.cache/blender-venv`); `npm run model -- gem.py --look` runs a script. Blender is z up with its front toward -y; the export turns it to the Studio's y up, front toward +z, so model it standing on the origin facing Blender's front. The JSON is triangles grouped by color, imported like any JSON and built at once:

```ts
import gem from './models/gem.json';
props: { gem: () => model(gem as ModelData) },
```

Glowing parts (`emit`) keep their glow and are not counted by `clips`. Booleans, bevels and other modifiers are applied at export. A color's parts are one mesh, so `clips` measures one box round all of them; for something a person sits in or stands among (a chair, a fence, a cart), build it with `model(data, { pieces: true })`, and each separate piece is its own mesh and its own box.

The helpers build the usual pieces in a line each: `s.box(x, y, z, w, d, h, m, soft=0.04)` (a box standing on z, its edges bevelled so they catch the light), `s.cyl(x, y, z, r, h, m)` (a cylinder, or a cone with `r2`), `s.gable(x0, x1, y0, y1, z, h, m)` and `s.hip(...)` (roofs), `s.bevel(ob)`, `s.smooth(ob)`. A bevel is what most lifts a model from a stack of boxes: give every solid one, a few centimetres wide.

## Shorts about real people

`films/private/` is listed in `.gitignore` and the Studio lists the films in it too. Keep shorts about real people (classmates, teachers, family) there, with their voiced files in `films/private/voiced/`, so they never reach a public repository.
