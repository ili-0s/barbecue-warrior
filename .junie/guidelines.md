# Barbecue Warrior: Skewer Gauntlet — Junie Guidelines

## Project Snapshot
- **Genre:** 2.5D side-scrolling street brawler (120-second booth gauntlet), `960x540` with `Phaser.Scale.FIT`.
- **Stack:** Phaser 4 (`^4.3.0`), TypeScript, Vite, Vitest.
- **Hard constraints:**
  - **No new runtime dependencies.** `vitest` is the only dev dependency.
  - **Keep `DuelScene` intact and runnable** via `?mode=duel` as a fallback. Do not delete or break it.
  - **Offline-first:** No backend, accounts, or Save/Continue. Leaderboard uses `localStorage` (with in-memory fallback if blocked in an iframe) and cross-tab `storage` sync for `?view=board`.
  - **Booth UX:** 30-second idle auto-reset to `HomeScene` on Results, Leaderboard, and Pause. Leaving Pause idle ends the run.
  - **Cosmetic roster balance:** Player stats are identical across all 10 playable ingredients.

## Phaser 4 Rules (Read Before Writing Phaser Code)
- This repo uses **Phaser 4**, NOT Phaser 3. Never guess Phaser 3 signatures for particles, cameras, graphics, tweens, or input.
- Verify exact method names and types against `node_modules/phaser` `.d.ts` files before editing scene or entity code.
- Disable the browser context menu on the game canvas so Right-Click cleanly triggers Parry.
- Target steady **60 fps**: pool particles and avoid per-frame object allocation inside `update()`.

## Architecture & Conventions
- **Pure logic stays Phaser-free:** Keep combat math, wave spawning rules, difficulty curves, timers, initials validation, and leaderboard sorting in plain TypeScript modules (`src/combat/`, `src/data/`, `src/services/`) with zero Phaser imports so Vitest can test them directly.
- **Dual-prop player rig:** The player fights with a **fencing sword** in the front hand and carries a **big shoulder skewer** on the back/shoulder where collected ingredient pickups stack (capped visually, full count on HUD). Enemies only carry a fencing sword. Both props must flip cleanly with facing direction.
- **Single tuning source:** Put all timings, speeds, lane tolerances, floor bounds, spawn thresholds, and drop lifetimes in `src/config.ts`. Avoid magic numbers in scenes.
- **2.5D depth & lanes:** Constrain movement to the floor Y band (`floorMinY`–`floorMaxY`) and update `entity.depth = entity.y` each frame. Stepping out of a lane dodges attacks; there is no jump, crouch, or high/low split in `BrawlerScene`.
- **Crowd combat:** All 10 enemies share one parameterized AI (`EnemyBrain`) driven by `src/data/roster.ts`. Use `AttackTokenManager` to cap simultaneous attackers at 2.
- **Off-screen enemy cleanup:** Any enemy that falls behind `camera.scrollX - margin` must despawn or relocate ahead of the player so the alive-enemy cap never stalls wave spawning.
- **Art override pattern:** Code-drawn procedural art in `src/art/` is the baseline. Optional PNGs in `public/assets/ingredients/<id>.png` and `public/assets/backgrounds/` override it automatically with a silent fallback when missing.

## Agent Workflow (Save Credits & Keep Diffs Clean)
1. **Read targeted files only:** Inspect `package.json`, `src/config.ts`, `src/data/roster.ts`, and the files directly touched by the current task—do not scan the entire repo unnecessarily.
2. **One phase or task at a time:** Implement only what was requested. Do not refactor unrelated scenes or rewrite working code in `DuelScene`.
3. **Verify before stopping:** Always run `npm run build` and `npm test`, fix any TypeScript or test failures, then summarize changed files and stop for human review.
4. **Update tests with behavior changes:** Any rule change (spawning, hit detection, reaction time, leaderboard sorting, validation) requires a matching Vitest unit test.
5. **Preserve git hygiene:** Never commit `workspace.xml` or secrets. Keep `.idea` project config intact.
