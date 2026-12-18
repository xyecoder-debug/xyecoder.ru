---
title: "The hero terminal: typing commands and respecting reduced motion"
date: 2026-12-18
tags: [Next.js, UI, Framer Motion]
description: "How the home page terminal works: character-by-character typing, skip, replay and disabling the animation with prefers-reduced-motion."
tldr: "Animation should be an effect, not an obstacle: the terminal can be skipped, replayed and disabled through a system setting."
---

The first thing a visitor sees is a headline and a terminal that types commands by itself. The effect is built on plain `setTimeout`, without heavy libraries.

## States

The cursor has four modes: `idle`, `typing`, `streaming` and `none`. Commands are typed character by character with a small random delay, while responses appear faster. Pauses between lines make the text feel like a live dialogue.

## Skip and replay

The terminal should never trap the user. A `skip` button appears after a second and a half, and any key completes the output instantly. Once the last line is done, `replay` restarts the animation.

The container scrolls down as lines appear, so a long response stays inside the window.

## Reduced motion

With `prefers-reduced-motion` enabled, all text is rendered immediately, without typing or a blinking cursor. This is not a compromise but part of normal interface behavior: the effect must not get in the way of people who find animation unpleasant or harmful.

The terminal remains a terminal even without animation: same lines, same monospace font, same structure.
