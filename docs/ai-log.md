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

## Phase 3 (Junie)

**Prompt:** implement the Phase 3 art, override and night-street steps in `barbecue-warrior-v2.md`.

**Produced:**
- Ten Phaser-free procedural ingredient silhouettes, validated against body/icon texture bounds, and helpers for silent optional PNG overrides.
- A Vite virtual manifest for recognized art assets; `BootScene` loads available PNGs and bakes fallback textures.
- Texture-based fighter bodies, picker portraits, pickups and skewer stacks; a parry-lit sword, expression states and a flipping shoulder-skewer rig.
- `NightStreet`: repeating parallax sky/buildings/stalls/floor, tandoor lights, precreated swaying bulbs, and pooled ember/smoke effects tuned in `src/config.ts`.

**Still to do by hand:** the 20-minute playtest and tuning pass of `src/config.ts` (parry window, cooldown, lane tolerance, wave timing, drop lifetime, off-screen margin).

## Phase 4 (Junie, Claude Sonnet 5.5)

**Prompt:** implement Phase 4 (game feel and audio) from `barbecue-warrior-v2.md`.

**Produced:**
- `src/combat/feel.ts` (Phaser-free): `HitStop` timer (overlapping stops keep the longer one), float-label easing and the `PARRY! 210ms` / `+1 PANEER` text, with tests.
- `src/services/mutePref.ts`: mute choice saved in `localStorage` with an in-memory fallback, with tests.
- `src/audio/SoundFX.ts`: parry clang, strike whoosh, hit thwack, hurt, pickup chime, special burst and special-ready jingle, all made with Web Audio oscillators and one reusable noise buffer. `M` toggles mute. The audio context is created and resumed on the first key press or click.
- `src/entities/FloatingText.ts`: a fixed pool of 10 labels, nothing created while playing.
- `BrawlerScene`: hit-stop on parry, kill, hit and player hurt; light camera shake; floating `PARRY! <ms>`, `SPECIAL READY!` and `+1 <NAME>`; sounds on every action. `BrawlerFighter.addToSkewer` pops the new chunk on and bobs the skewer. All numbers are in the new `FEEL` block of `src/config.ts`.

**Decisions:**
- Reaction time keeps counting during a hit-stop (the clock reference only moves on frames where the game advances), so the freeze cannot flatter the stat.
- Music was left out: it is the first item in the plan's cut order.

**Still to do by hand:** listen to the sounds and tune the volumes and freeze lengths in `FEEL`.
