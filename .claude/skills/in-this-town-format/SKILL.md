---
name: in-this-town-format
description: Always use it for an "In this town", "In this school", "In this house" or "In this world" short (the blocky-avatar story format from TikTok and Shorts, late 2026). It is a first-person kid narrator, the rule as the first line ("In this town, everyone X... except me"), a roll call of townspeople, "But me?", the trigger, a plan that escalates, the whole town watching, and a flip in the last line. Shorts run 60-90 s, with one literal shot per sentence and big captions of one or two words. Write the beat sheet with it before any code; the story-short skill then covers voicing, checking and rendering.
---

# The "In this town" format

"In this town" is a real format with a fixed shape, not a sketch, a mystery or a cast trading lines. **One kid tells their own
story about one absurd rule.** Every short made under this name follows the beats below. If a script does not, rewrite the
script, not the format. "In this school", "In this house" and "In this world" work the same way with a different place.

Use the format, never another creator's story: write your own rule, kid, town and jokes.

## 1. The seven beats

1. **The rule is the first words.** "In this town, <rule>, except me." No greeting, no setup, and never "imagine if". The other way
   in: **open on the result**, the craziest moment, in one line ("I'm the only person in town who can move right now."), then
   "You see, in this town, ..." within the first two sentences.
2. **The roll call.** "You see..." Three to five stock townspeople (the baker, the mailman, grandma, the mayor, the gym teacher,
   the dog) live with the rule, one line and one gag each, sillier every time, ending on "even the ...". This is the part first
   attempts skip, and the part that makes the town feel real.
3. **"But me?"** The narrator is the exception: the one kid the rule doesn't work for, the underdog. A deadpan close-up.
4. **The trigger.** "Then one day..." Something breaks the routine: a contest, a breakdown, a threat, the mayor's announcement.
5. **The plan.** "Plan one... Plan two... Plan three..." or "Day one... Day ten...". Each try fails funnier than the last. This
   is where the random character turns up, the one nobody saw coming.
6. **The whole town watches.** A big public moment in the square, the stands or on stage. The narrator wins **with the rule
   itself**, or the thing that made them the exception turns out to be the power.
7. **The flip.** The last line turns the rule around ("Now everyone in town ..., except me.") or calls back the roll call's best
   gag. Or it opens a new problem that asks for part 2. "And we all learned to be kind" is not a flip.

On top of the beats, a **running gag**: a sound or chant the narrator repeats at the funniest moments. Also **one roll-call gag
called back in the last line**.

## 2. The rule

- Under ten words, on an everyday thing (breakfast, music, birthdays, homework, stairs), with a price for breaking it.
- **Shown in one shot.** If you can't picture the shot, the video can't show it. "Your emotions affect the economy" is an essay.
  "Every time you burp, it rains on you and only you" is a picture.
- **Hard on the narrator.** "Everyone ... except me" puts the underdog in line one.
- Not explained. Never stop to say why the rule exists, unless that is the twist.
- Comedy leads the format. Spooky and tearjerker versions use the same beats.

## 3. Picture and sound

- **One shot per sentence, shown literally.** "Grandma's car radio broke in 2009" is Grandma at a red light under cobwebs, not a
  street. A line over a picture that doesn't show it is the fastest way to lose a viewer. Cut every 1-2 s in the roll call; let
  the reveal and the flip breathe.
- **The narrator** is one kid voice, first person ("I", "me", "my mom"), a little fast (Kokoro speed about 1.15-1.25). Trim the
  gaps between sentences to almost nothing. Put a `gap` only before a punchline that needs it. Townspeople speak rarely, briefly,
  and each in their own voice, which stays the same in every episode.
- **Captions:** one to three words a page, big, centred, thick outline, off the faces and out of the bottom of the frame where
  the app's buttons sit. Stamps go on a few key words only.
- **Faces toward the camera on the lines that matter.** Close shots for reactions, wides for the town. Each character gets one
  trait you can read in a split second (a hat, a colour, a prop).
- **Sound:** a small effect on every gag (pop, whoosh, gasp, boing), just after the word rather than on top of it. Music stays
  quiet under the voice. When a rule is about sound (music, silence, singing), its cuts are the jokes: hard and exact.
- **Length 60-90 s,** vertical. The roll call and the big moment need the room.

## 4. The beat sheet (write this before any code)

```
HOOK      (optional) the craziest moment, one line          → shot
RULE      "In this town, ... except me."                     → shot that shows it
ROLL CALL "You see, the <baker> ..."  x3-5, "even the ..."   → one gag shot each
BUT ME    "But me? ..."                                      → close-up, then the proof
TRIGGER   "Then one day, ..."                                → the event
PLAN      "Plan one: ..." / "Plan two: ..." / "Plan three: ..." (random character here) → each try, failing bigger
TOWN      the whole town watches; the win uses the rule      → wide crowd, then close
FLIP      "Now, in this town, ..." + the callback            → the new normal, the callback shot, hold
```

A full example of the shape: "No Rhythm" (about 75 s).
- **Hook:** "I'm the only person in town who can move right now." *The narrator walks through a frozen town square and waves at
  the frozen mayor.*
- **Rule:** "You see, in this town, you can only move when music is playing."
- **Roll call:**
  - The mailman only delivers during the ice-cream-truck song. *He freezes mid-leap over a dog when it stops.*
  - The baker only bakes to elevator music.
  - Grandma's car radio broke in 2009. "She's still at that red light."
  - "Even the pigeons only fly to techno."
- **But me:** "But me? I have no rhythm. Zero. When the music stops, everyone freezes. Me? I trip."
- **Trigger:** the music tower on the square goes silent, and the whole town freezes. "Except... me."
- **Plan:**
  - Plan one: he hums, and everyone moves exactly as badly as he does.
  - Plan two: he kicks Grandma's radio. "Thank y—" and she freezes again.
  - Plan three: he climbs the tower. Inside is the town DJ, asleep in a hammock: "Sixty years. I just wanted a nap. You do it."
- **Town:** the frozen town below; he hums "doot, doot, doot" into the microphone, and the whole town does his terrible dance.
- **Flip:** "Now, in this town, you can only move when I'm humming. I haven't slept in nine days. And Grandma? ...Still at that
  red light."

## 5. Checklist (before the voice; the story-short skill covers the rest)

- Line 1 is "In this town, ..." (or a result hook, then "You see, in this town, ...").
- First person all the way through: no third-person narrator, no cast trading sketch lines, nothing a new viewer has to know from
  another episode.
- A roll call of 3-5 townspeople, each a real joke, escalating, ending on "even the ...".
- "But me?": the narrator is the exception.
- A trigger, then three escalating tries, with the random character in them.
- The whole town watches, and the win uses the rule or the narrator's exception.
- The flip is the last line, with a callback.
- A shot list with one literal shot per sentence. Read the stills against it; a generic shot fails.
- 60-90 s.
