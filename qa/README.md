# Mobile menu QA

Browser QA for the compact mobile menu (`src/components/mobile-menu.tsx`).

Run:

```bash
pnpm exec next build --webpack   # out/ (see note below)
PORT=4183 node scripts/preview-export.mjs
node qa/mobile-menu-qa.mjs
```

The harness launches headless Edge over CDP with touch emulation, a fresh
profile, and drives the real exported site at `http://localhost:4183`.

Coverage: 390x844 and 768x1024, dark and light, ru and en (screenshots
`open-*.png` / `closed-*.png`), plus interaction checks in one scenario.

Key results (full numbers in `report.json`):

- Open animation: panel opacity 0 -> 1 and left 74 -> 38 (26 px slide, scale
  0.97 -> 1) across 10-13 distinct sampled frames; overlay 0 -> 1. Not instant.
- Close animation (Esc): 14 frames, 12 distinct opacities, left 38 -> 109,
  gone from the DOM after ~245 ms.
- Swipe right: 48 px raw travel -> 26 px panel travel (0.55 resistance),
  springs back to 38 px and stays open; 150 px swipe closes it.
- Vertical pan at 390x480: menu stays open and the internal list scrolls
  (scrollTop 0 -> 59, 344 px content in 285 px viewport).
- Esc closes and focus returns to the trigger; overlay tap closes.
- Background scroll locked (scrollY 420 -> 420 with a 480 px wheel).
- No horizontal overflow in any of the 8 matrix combinations.
- Reduced motion (minimal mode, and system mode with emulated
  `prefers-reduced-motion: reduce`): fade only, no slide.
- Language select inside the panel opens and switches ru -> en; section rows
  scroll and close the menu.

`pnpm build` (Turbopack) cannot run in this worktree because node_modules is
junction-linked to a store outside the workspace root; `next build --webpack`
is the working equivalent and is what produced `out/` for this QA.

Screenshots stay local artifacts (left untracked in this worktree).

No component test was added: Vitest runs in a node environment and the
project has no DOM/testing-library harness, so this browser QA is the proof
for the menu behavior.
