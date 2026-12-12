---
name: story-short
description: Make, change or fix a story short in Animation Shorts Studio: a vertical blocky-avatar story video with Kokoro voices, word-by-word captions, stamped words, sound gags and music, written on a Director (src/shorts, defineShort). Covers writing the lines and the plan, voicing, checking with stills before rendering, rendering and mixing, and reading the finished film's sheet and sound. Use it for any "make a short", "story video", "captions", "voice", "stamp", "the short looks wrong" or "remake this video" request, and before touching src/shorts/ or a film made with defineShort.
---

# Story shorts

The format is [docs/story-shorts.md](../../../docs/story-shorts.md); `films/homework-machine.ts` is a full example. Read both before writing one. An "In this town" (or "In this school", "In this house", "In this world") short always follows [in-this-town-format](../in-this-town-format/SKILL.md): its beat sheet comes before any code.

## 1. Set up (once a machine)

`npm run short -- setup` fetches Kokoro and makes its Python (`~/.cache/shorts-kokoro`). `npm run doctor -- --quick` checks ffmpeg, Playwright's Chromium, the graphics card and the voice, and says what is missing (`npm run review -- check` needs none of them; `stills` needs the browser).

## 2. Write it

1. `npm run short -- new <id>` (or copy the example). A short about real people goes in `films/private/` with its voiced file in `films/private/voiced/`, and its imports one level deeper (`../../src/...`).
2. Speakers: a Kokoro voice each, `pitch` 3 to 5 for a child from an adult voice, a name tag color. The narrator's name is empty.
3. Lines: the caption in `text`, and `say` wherever the caption reads wrong aloud (capitals for shouting, numbers, names spelled oddly). Kokoro reads a line in one breath: a beat that needs its pause ("But me?" before the answer) is its own line, with a `gap` after it. After voicing, read the word times of the lines that matter (`films/voiced/<id>.json`): a word that lasts half a second next to five crammed into a quarter means the times are off, and so is everything cued from them.
4. The plan: put people relative to their set's place (`CLASS`, `GYM`, `CITY`...); time everything from the voices (`line.word('x')`, `line.end`), never by hand.
5. `npm run typecheck` and `npm test`.

## 3. Tell it

A short is a story told in shots, not a reading over pictures. What made the difference in past passes:

- Open on the most striking picture the story has (the gold car, the boss, the whole class), then say where we are. The first two seconds decide whether anyone keeps watching.
- A new place opens wide enough to see what it is, for a beat, before the close shots. Between worlds (a dream, another town, years later) a wipe: `d.wipe(at, 'swipe', 0.6, color)` or `d.wipe(at, 'iris')`; plain cuts within one place.
- Talk is medium and close. `d.two(a, b, t)` frames two people face to face from the side and lifts or turns until nobody stands in the way; `d.ots(from, to, t)` looks over one's shoulder at the other. Listeners turn their heads to whoever is talking without being told.
- Cut to the face that hears the news: a reaction after a line often does more than the line. Give it a mark (`d.mark(id, 'exclaim' | 'question' | 'sweat' | 'anger' | 'gloom' | 'hearts' | 'dizzy' ...)`): a cartoon reads a feeling off the head before the face. Only on someone in the shot: a mark you can't see still makes its sound.
- Every still shot already pushes in slowly with a handheld sway; `{ move: 'pull' }` reveals, `'drift'` slides past, `'hold'` is for a held beat (a joke's deadpan).
- Hits hit: `d.impact(at)` on the big beat (a slam, a jam, a teleport), `d.speed(from, until)` under a chant or a rush. One or two a scene; every line an impact is no impact.
- Color says the mood: `d.grade('night' | 'cool' | 'gloom' | 'warm' | 'dream', at)` where the story turns, `'none'` to come back.
- Give a payoff room: a pause before it (`gap` on the line before), a sound on it, a stamp on its word, then a hold.
- Lore is shown, never written out: no paragraph on screen for anyone to read. A rule is people obeying it (both sides turning their backs on the bridge at sunset), a history is a flashback, a power is what it does (a wisp's light pulled into an empty mark), a loss is the thing failing (marks flickering out). A chapter's name or a single word may go on screen; an explanation goes in a scene or a line.
- Show what the line says. Someone who vanishes goes in a puff of smoke (`d.effect({ at, kind: 'poof', actor })`), not a caption over them standing there.
- End on a button (a last look, a last word, a last joke), then the card.
- Each place sounds like itself: the mix lays a bed of air under every set (a room's hum, a class's murmur, wind and birds outside, traffic in a town) and a swish where the place changes. A short's own sets name theirs in `air`, e.g. `air: { office: 'hum', town: 'city' }`.
- A story's landmark and its hero props deserve real models: build them in Blender (`npm run model`, docs/story-shorts.md "Models from Blender"), look at each with `--look` before using it, and keep a private story's models beside it in `films/private/models/`.
- A long story gets acts: `d.chapter` cards between them, a cold open before the title, flashbacks on old film (`d.oldFilm`), the same line or shot echoed when the story comes back round.
- Each place looks lived in: outdoor sets have drifting clouds and birds (`skyLife`), the school's rooms a view out of the windows (`windowRow`), the playground and park a town round them (`surroundings`). A short's own sets use the same helpers (`src/shorts/sets/`).

## 4. Voice, then look

1. `npm run short -- voice <id>`. Again after any change to a line.
2. `npm run review -- shots <id>`: the cut list.
3. Clipping: `npm run review -- clips <id>` until it prints `no clips`, then once more with `--step 0.1`. The anti-lazy skill (`.claude/skills/anti-lazy/SKILL.md`) has what clipped before and the fixes.
4. Stills of the middle of every shot on one sheet: `npm run review -- stills <id> --at <mids> --cols 7` (the mids are each shot's start plus its end, halved). Read the image.
5. Fix what the checklist below names, and take the stills again. Repeat until a pass finds nothing.

## 5. Make it

1. `npm run short -- all <id>` in the background (a 20 s short's frames take about 30 s in software with 4 workers, less on a graphics card; then the mix). `--scale 1.5` renders 1080×1920.
2. `npm run short -- sheet <id>`: read `out/shorts/<id>-sheet.jpg` frame by frame against the lines, and the loudness it prints: no silent second the short doesn't mean, nothing over -1 dB.
3. Give the owner `out/shorts/<id>.mp4` and the sheet, and say what changed between passes.

## 6. Checklist (faults past passes found)

- A face behind a prop (a machine on the desk in front of them) or behind another person (the teacher standing where the camera is).
- A camera inside a wall, a desk or a body: the frame is one flat color.
- Words on a board or sign cut off: a vertical frame is narrow; pull the camera back and widen the lens, or aim at the part that matters.
- A title or stamp running off the edge, or two stamps up at once: end one stamp at its line's end before the next begins.
- A stamp still up over the next shot.
- The crown, hat or prop of a moment missing from the shot that is about it.
- Mouths: the actor who speaks for a speaker is in the Director's last argument; a chorus moves more mouths with `also`.
- A seated act (`sit…`) on someone standing, or a standing act at a desk.
- The closing card over the shot that pays off the story: give the payoff a beat first.
- People inside each other, inside a prop or sunk into the ground: `clips` finds it; seeing it on a still is too late.
- A line that likens a person to an animal, or laughs at their race, skin, hair, body or name. Out, whoever's story it is.
- Flat grass to the horizon or a bare sky behind a shot: the outdoor sets have surroundings; aim at them.
- A shot left on an empty spot after everyone in it has run off.
- Two people talking and one of them only a back of a head: `d.two` or `d.ots`.
- A two-shot in a room with its camera outside the wall (the frame one flat color): give `d.two` its `far` (the distance to the wall) and stand them closer.
- A mark on someone outside the frame, or a stamp sitting on a face in a close-up: move it to the shot that shows them, or end it at the cut.
- A short's own set with no `air`: the bed is guessed from its name, often wrongly.

## 7. Rules

- Never edit `src/` or `films/` while a render, review or smoke run is going.
- Nothing about a real person in `films/` or anywhere committed: `films/private/`.
- The repository's shorts system has no real names: a look, sign or set named after a real person belongs in the short's own file, in `films/private/`.
