# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Static portfolio site for Matheus Vilano: `index.html`, `styles.css` and `script.js` in vanilla HTML/CSS/JS.
There is no build step, package manager, linter or test suite.
`main` is published by GitHub Pages at https://www.matheusvilano.com/.

## Local preview

Serve the repo over HTTP with `python -m http.server 8000` and open http://localhost:8000.
Do not open `index.html` via `file://`: the YouTube embeds (Games, Reels) and the YouTube IFrame API used by the music players fail without an HTTP origin.
Validate every UI change on both mobile and desktop viewports, covering the breakpoints used in the CSS (1024px, 768px, 480px).

## Code conventions

- All media queries live in the "RESPONSIVE DESIGN" section near the end of `styles.css`, grouped by breakpoint. Add responsive rules there, not next to the section's base styles.
- Every `:hover` rule goes in the `@media (hover: hover) and (pointer: fine)` block (grouped by section), so hover never sticks after a tap. Anything that moves needs a counterpart in the `@media (prefers-reduced-motion: reduce)` block; JS-driven motion checks `prefersReducedMotion` in `script.js`.
- Font sizes come from the `--font-size-*` role scale (12px floor; the 11px `micro` step is only for small uppercase labels). Fluid phone sizes are set by overriding those tokens in the 768px `:root` block, not per selector. Line heights use `--line-height-*`.
- Transitions name their properties (never `transition: all`), use the `--duration-*` and `--ease-*` tokens, and animate only `transform` and `opacity` for movement.
- Use the design tokens in `:root` instead of hardcoded values. Token names are category-first (`--color-*`, `--font-*`, `--spacing-*`, `--radius-*`, `--shadow-*`).
- Colors are oklch in two layers: primitives (`--gray-*`, `--indigo-*`, `--cyan-*`, `--pink-*`) are referenced only inside `:root`; components use the semantic `--color-*` roles. Transparent variants are defined once in `:root` with `color-mix(in oklch, …, transparent)`, never as `rgba()` in component rules.
- `styles.css` and `script.js` are organized in `/* ==== SECTION ==== */` and `// ==== SECTION ====` banner blocks that mirror the page sections. Keep new code in the matching block.
- Carousels and galleries are driven by the reusable `initCarousel(selector)` and `initGallery(el)` in `script.js`, configured through CSS classes (`responsive-group`, `testimonials-carousel`, `games-carousel`). Extend these instead of writing new carousel logic.
- Music album players are generated from the `ALBUMS` object in `script.js` (YouTube playlist ID + track list) mapped to `.album-player` containers in the HTML.

## Content ownership

Site copy, projects, testimonials and media belong to Matheus.
Do not rewrite or reword content unless explicitly asked; changes here are about UI and code.

## Git workflow

- Never commit directly to `main`, since it deploys immediately. Work on a separate branch and open a PR to `main`.
- Personal work branches use the `<name>/<topic>` pattern. Gabriel's design, UI and frontend work all happens on the long-lived `gabriel/design` branch. Keep it in sync with `main` before opening a PR.
- Commit messages follow the existing history: a short English sentence in past tense, not Conventional Commits (e.g. `Adjusted gaps between sections on mobile.`).
