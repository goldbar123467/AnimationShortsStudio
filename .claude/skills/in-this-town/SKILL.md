---
name: in-this-town
description: Make, change or fix a video in Animation Shorts Studio. Every video here is an "In this town" short, 30-45 s and vertical, in which one kid breaks a strange rule everyone else follows and the twist makes that save them. Use it for any request about a video, its script, voice, captions, look or sound, and whenever the owner gives a rule or a theme.
---

# In this town

The owner gives a rule or a theme. You give back a finished video, a post caption and a pinned comment. Only ask if there is no rule and no theme to make one from.

## 1. The prompt

This is the owner's. It is the brief for every video.

> You are a viral short-form video creator. Make a complete 30–45 second "In this town" video, vertical 9:16, ready to post on TikTok/Reels/Shorts. Your only goal is to keep viewers watching to the last second.
>
> Story structure (one story with a beginning, a turn and an end, not a list of jokes):
> 1. HOOK (first 2 seconds): "In this town, ____." A rule or a change so strange that people stop scrolling, and it starts the plot: the ending has to come from it.
> 2. THE NARRATOR'S PROBLEM: one line on why this is bad or embarrassing for them. This is what the ending pays off.
> 3. ESCALATION: 3 quick examples, each bigger than the last, each a joke you can see.
> 4. THE TURN: "Then one night…" Something goes wrong because of the hook.
> 5. STAKES: someone the narrator loves is in real danger. Short, breathless sentences.
> 6. TWIST: something the viewer already saw turns out to matter: who did it, or what saves everyone. The narrator's problem is what wins.
> 7. RESOLUTION: finish the story. Show what happened to the villain, the town and the narrator, and answer line 2. A cliffhanger into the next episode is allowed, but a finished story is preferred.
> 8. LAST LINE: short, and better if it plays into the first line when the video loops.
>
> Script rules: under 120 words, first person, sentences of 3–8 words, a new beat every 2 seconds, and a hint at the twist early. Intense, but no gore.
>
> Build the video:
> - Voiceover: a dramatic, intrigued storyteller voice. Whisper the scary lines, and punch the twist.
> - Visuals: blocky 3D cartoon characters in a small night-time town, with warm streetlights and moody lighting. Every sentence gets its own shot, with a camera cut or move every 1–2 seconds: slow push-ins on tension, shakes on impacts, a close-up on every reaction. Characters always face the camera or each other, never away.
> - Sound: a dark, building music bed that drops out right before the twist. Sound effects on every action (whooshes, thuds, heartbeats, a big hit on the reveal).
> - Captions: bold, centered, one word at a time, synced to the voice, with the key words bigger.
> - Flash or shake the screen on the biggest moment.
> - End on the loop line with no end card.
>
> Deliver the finished video file, plus a caption with hashtags and a pinned comment that starts a debate.
>
> My town's rule is: [THE OWNER'S IDEA]

## 2. The story comes first

A script can hit every beat and still be a bad story: the jokes don't cause the ending, and nobody wants anything. Before building, say the story in one breath with "so" and "but" between its parts. If it only works with "and then", it is still a list.

> The town fires its superheroes, so it leans on Claude, and the narrator only carries the charger. But a fired hero steals the power, so Claude dies. But the narrator has a charger, so he plugs Claude into the villain. So the villain gets a job, and the narrator gets a cape.

- The hook is two or three short lines in the first 5 seconds: the strange rule, what is wrong with it, and why it is the narrator's problem. The last one confesses or contradicts ("And I made him.").
- The villain or the danger comes from the hook, and is on screen in the first shots.
- The narrator's problem and the thing that wins are the same object, job or habit. It is first seen as a joke, unexplained, in the first third.
- Every line has a picture, and most have a joke in the picture that the words don't mention.
- Nobody is likened to an animal or laughed at for their race, skin, hair, body or name.

### The series: Claude and Charger Boy

The town's old superheroes are out of a job, and Claude Code does it now, with a sixth-grade boy as his partner: Batman and Robin, solving the town's problems and crimes. Claude fixes things the way code does (undo, drag and drop, a changed label); the boy does the one thing Claude can't. Each episode is its own finished story.

Their looks are `claude` (his mark on his chest), `sidekick`, and `sidekickHero` with the cape he earns in episode 1. `burst` in `src/shorts/rig.ts` draws Claude's mark for signs and the signal on the moon. Captain Volt, the fired hero who came back in episode 1, now works as the town's charger. In episode 2 the boy copied Claude into one who only says yes; that copy, Claude (1), now lives on the moon. The other two fired heroes have come back too: Miss Print, who can't leave a mistake alone (3), and Captain Mind, who reads minds and now calls his mom (6). The bug who ate everything beginning with S eats the school's spinach (5), and ChatGPT is the town's second superhero, an equal and a friend (7).

What has carried every episode the owner liked: one real coding idea, taken literally (undo, copy and paste, a memory that resets, an endless loop, a rename, a password, a merge conflict), and one embarrassing habit of the boy's that turns out to be exactly what it needs. Used so far: carrying the charger, his bib of a cape, spelling friend wrong, breaking everything, talking to a rubber duck, never telling his mom he loves her, not being able to choose.

## 3. What the prompt means here

`npm run short -- new <id>` writes `films/private/<id>.ts` with the voices set up. Every call is in [docs/story-shorts.md](../../../docs/story-shorts.md). These are starting points, not settings to keep:

| The prompt says | What does it |
|---|---|
| Storyteller voice | The trend's voice is a deep man's, sped up and pitched up: `am_adam`, `pitch: 5`, `speed: 1.14`. Faster than that is hard to follow |
| Punch the twist | A second speaker, the same voice at `speed: 1.0`, with a `gap` before it |
| Whisper | A third, the same voice with `whisper: true` |
| Cuts | One shot a sentence, about 1.5 s each on average, longer on a punchline. An average near 1 s is too fast. One thing happens in a shot: what tires a viewer is several at once, more than the cut |
| Pictures | Every third or fourth shot is the object being named, with no face in it |
| Key words bigger | `big: ['tacos']` on the line; captions are always one word at a time, at 72% of the frame's height |
| Night-time town | `cityDusk` for the jokes, `cityNight` from the turn, the same street at `CITY`: the light changing says the story has |
| Dark, building music | `town` (volume 1.2), `townDark` (1.4) from "Then one night", `none` just before the twist, `townHome` (1.35) after it: one tune in three moods, written to the trend's own sound. A music file the owner gives goes in `films/private/music/` and is named by its path: `d.music('films/private/music/song.mp3', 0)` |
| Biggest moment | `d.impact(t, { shake: 1.2, sound: 'slam' })`, once. Add `lines: false` where the picture or a key word has to be seen, and put a loud sound after the word, not on it |
| The loop | The last shot's last camera key is the first shot's first, with everyone back in place |
| No end card | No `d.card`, `d.title` or fade |

A close-up that holds a face clear of the captions: `d.on(id, t, { dist: 2, sy: 0.28, fov: 44, crop: true })`.

## 4. Done means

- You have seen every shot, at more than one moment, and each shows what its line says: the face readable, nothing in front of it, no words cut off, nothing left over from the shot before.
- `clips --step 0.1` finds nobody inside anybody.
- You have read the rendered film's sheet and its loudness: the only silence is the one before the twist, and nothing is over -1 dB.
- The owner has the MP4, a post caption with hashtags, a pinned comment people will argue about, and a line or two on what you chose and what you couldn't check.
