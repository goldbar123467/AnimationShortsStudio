# Animation Shorts Studio

This studio turns a one-line idea into a finished "In this town" short: vertical, 30-45 s, blocky 3D characters, one kid telling a story about a strange rule. The owner gives the idea and wants back an MP4 worth posting, with its voice, music and sound in it. The only measure is whether someone scrolling stops and watches to the last second.

The owner's prompt is in the `in-this-town` skill, `.claude/skills/in-this-town/SKILL.md`. It is the brief for every video. How you get there is yours to decide.

## Use your judgment

- Go from the idea to the finished video without stopping for approval. Pick the story, the cast, the jokes and the shots yourself, and say what you chose. Ask only when an answer would change the whole video and you can't tell which way.
- Make videos yourself, inline, one at a time, without subagents. The owner would rather wait than spend the usage.
- The sets, acts, looks and sounds are a starting kit, not a menu. When a story needs something the Studio doesn't have (a prop, a place, a move, a camera trick, a sound, a piece of the engine), build it.
- Numbers in the docs and the skill (distances, speeds, lens sizes) are what worked before. Change them when the picture is better for it.

## What isn't obvious from the code

- Timing comes from the voices. `line.word('tacos')` is when that word is heard, so cuts and sounds hung on it survive a rewrite; hand-typed seconds don't.
- Frames are rendered by several browsers at once and joined, so a frame can depend only on the film, the seed and its own number. Wall-clock time or state left from the last frame shows as a jump at the joins.
- Stills take seconds and a render takes minutes, so problems are cheapest found in stills. They come out as image files to look at.
- A render loads `src/` and `films/` as it goes. Editing either while one runs gives half of each version.
- People standing close pass through each other, and a still of the middle of a shot rarely shows it. `npm run review -- clips <id> --step 0.1` measures it over the whole film.
- `src/shorts/` makes the shorts, on the player in `src/engine/`. The rest of `src/cast/`, `src/sets/` and `src/props/` belongs to an older kind of film (`defineFilm`). Every Director call is in `docs/story-shorts.md`.

## Limits

- This repository is public. The owner's videos and anything made from them stay in `films/private/` and `out/`, which git ignores, and so does any real person's name or likeness.
- Kids watch these. Nobody is likened to an animal or laughed at for their race, skin, hair, body or name.
- Say what is true about the result: what you checked, what you couldn't.
- Commits read `Area: what changed`, then why, authored by the owner alone: no co-author, session or tool lines. The repository's text is plain, with no emoji or marketing words.

## Commands

| | |
|---|---|
| `npm run short -- setup` | Once a machine: the voice model and its Python |
| `npm run short -- new <id>` | A new short in `films/private/` |
| `npm run short -- all <id> --scale 1.5` | Voices, frames and sound into `out/shorts/<id>.mp4` at 1080×1920; `voice`, `render`, `mix` run one part |
| `npm run short -- sheet <id>` | The finished film on one image, and its loudness |
| `npm run review -- shots\|stills\|clips <id>` | The cut list, any moments as pictures, who passes through what |
| `npm run typecheck`, `npm test`, `npm run smoke` | Checks; `smoke` drives the Studio's own page |
| `npm run doctor` | What this machine is missing |
