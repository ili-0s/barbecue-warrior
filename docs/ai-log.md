# AI log

## Phase 1.5 and Phase 2 (Junie, Claude Sonnet 5.5)

**Prompt:** follow `barbecue-warrior-v2.md`; complete Phase 1.5 (guidelines, spawn-exploit fix, roster swap, dual-prop rig, tuning) and Phase 2 (booth loop and local leaderboard).

**Produced:**
- `.junie/guidelines.md`.
- `src/combat/waves.ts`: distance/timer spawning, 5-enemy cap and off-screen recycling as pure functions, with tests.
- India roster of 10 (veg and non-veg) in `src/data/roster.ts`; spawn and cleanup numbers in `src/config.ts`.
- `BrawlerFighter`: fencing sword in the front hand; shoulder skewer for the player only, with ingredient chunks stacked along it.
- `src/services/LeaderboardService.ts` (localStorage, in-memory fallback, sorting, cross-tab `storage` sync) and `src/services/idle.ts` (30 s idle timer, initials entry), with tests.
- `BootScene`, `HomeScene`, `CharacterScene`, `ResultsScene`, `LeaderboardScene`; `?view=board` and `?mode=duel` still work.

**Still to do by hand:** the 20-minute playtest and tuning pass of `src/config.ts` (parry window, cooldown, lane tolerance, wave timing, drop lifetime, off-screen margin).
