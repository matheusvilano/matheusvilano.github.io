# Content review: redesign on `gabriel/design`

This file lists every piece of copy the redesign added or changed, so Matheus can approve or replace it.
Delete this file before merging the branch into `main`.

## How to run it

```sh
git fetch origin
git switch gabriel/design
python -m http.server 8000
```

Then open http://localhost:8000 (not `file://`, which breaks the fonts and videos).

## New copy (drafts to approve or replace)

| Where | Draft |
| --- | --- |
| Hero title | "Game developer in Vancouver working across technical design and software engineering, focused on audio, asset pipelines, gameplay systems and development tools." |
| Hero line above the title | "49.28°N 123.12°W · Vancouver" plus the local time |
| Baldur's Gate 3 summary | "Architected the core gameplay audio systems and ran the game's Dolby Atmos mixing sessions." |
| Moss summary | "Built a modular audio authoring tool for sound designers and modernized the localization pipeline for audio and text." |
| Until Dawn summary | "Defined the version control workflows, asset pipelines and middleware standards for the technical audio team." |
| Release years | Baldur's Gate 3 · 2023, Moss · 2022, Until Dawn · 2025 |
| Repository languages | PyWwise · Python, OhFi · Wwise plugin, ReaXtension · C/C++ |

## Highlighted phrases in Kind words

Each testimonial highlights one phrase (white at rest, marker on hover).
The text itself is unchanged; only the choice of phrase is new.

- Guy Whitmore: "the result is a unicorn among unicorns."
- Kristen Quinn: "He is one of the most impressive force multipliers that I've ever worked with."
- Todd Helsley: "He's a master at what he does."
- Giorgio Vezzini: "opens up a one-person band for any team needs."
- Sean Soraghan: "There's really not much more one could ask for in a colleague."
- Matthew Rosen: "I think he's the biggest Wwise power-user that I know."

## Needed from Matheus

- **LinkedIn profiles of the six people in Kind words.**
  Each card shows "LinkedIn" without a link for now.
  In `index.html`, replace `<span class="testimonial-link">` with `<a class="testimonial-link" href="…" target="_blank" rel="noopener">`.
- **Interface sounds.** The sounds behind "Sound on" are provisional Web Audio tones; they could be replaced with sounds Matheus designs.

## Content no longer on the page

- The first About paragraph ("I'm Matheus Vilano, a Game Developer based in Vancouver…"): the hero title now does this job.
- The music players with track lists: albums are now covers that open the YouTube playlist.
- The old intro statistics, badges and the animated background.

## Outside the page

- `README.md` still describes the previous design (neon accents, glitch, particles, Orbitron and Rajdhani). It should be updated if the redesign is accepted.
