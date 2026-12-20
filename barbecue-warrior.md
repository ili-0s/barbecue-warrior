# Project Brief: Barbecue Warrior — Skewer Gauntlet (2.5D Side-Scrolling Brawler)

You are helping me build **Barbecue Warrior: Skewer Gauntlet**, a fast-paced 2.5D side-scrolling street brawler (belt-scroller) for a hackathon's **Event Mini Game** category.

Before writing any code, complete **Step 0** below. Do NOT jump straight into rewriting files.

---

## Step 0: Mandatory Codebase & API Inspection
1. Read `package.json`, `tsconfig.json`, `src/main.ts`, `src/config.ts`, `src/Fighter.ts`, and `src/DuelScene.ts` so you understand what is already built.
2. Inspect `node_modules/phaser` TypeScript definitions before using Phaser APIs. This project uses **Phaser 4** (`^4.3.0`), NOT Phaser 3. Do not assume Phaser 3 method signatures for cameras, particles, input, or graphics.
3. **Safety Net Rule:** Keep the existing 1v1 `DuelScene` intact and runnable as a fallback (accessible via a dev flag like `?mode=duel` or kept registered). Build the new side-scrolling brawler in a separate `BrawlerScene`.

---

## Hackathon & Design Constraints (Non-Negotiable)
- **Session length:** Strict **120-second (2-minute)** timed gauntlet so event booth lines keep moving.
- **Zero-tutorial controls:** Instantly understood by strangers. Keep controls minimal and intuitive.
- **Booth auto-reset:** No Save/Continue. Automatically reset to `HomeScene` after **30 seconds of inactivity** on `ResultsScene`, `LeaderboardScene`, or a paused screen.
- **Offline-first leaderboard:** Use browser `localStorage` with arcade-style **3-letter initials** (no backend or internet required). Support a `?view=board` URL query parameter that opens a live-updating, read-only leaderboard display (via `window.addEventListener('storage', ...)`) for a second monitor.
- **Skill showcase:** Track and display the player's **Average Parry Reaction Time (ms)** and **Max Parry Streak** on the Results screen.
- **Dependencies:** Do NOT add new runtime dependencies. Only `vitest` may be added as a `devDependency` for pure-logic unit tests.

---

## Core Gameplay Specification (`BrawlerScene`)

### 1. 2.5D Street-Brawler Movement & Depth
- Viewport: `960x540` with `Phaser.Scale.FIT`.
- **Controls:**
  - `W` / `S` (or Up/Down arrows): Move up and down the walkable floor band (depth/lanes).
  - `A` / `D` (or Left/Right arrows): Walk left and right.
  - `Left-Click` (or `J` / `Space`): Fencing skewer strike.
  - `Right-Click` (or `K`): Parry (disable browser right-click context menu on the canvas).
  - `Esc`: Pause overlay (auto-exits to Home if idle for 30s).
  - **Drop** jump, crouch, and HIGH/LOW attack splits in `BrawlerScene`—stepping up/down out of an enemy's lane is the dodge.
- **Walkable Floor & Depth Sorting:**
  - Constrain fighter `y` to a floor band (e.g., `floorMinY` to `floorMaxY` in `config.ts`).
  - Set each entity's `depth` to its current `y` every frame so lower entities render in front of higher ones.
  - Player faces right by default and flips cleanly based on horizontal movement or attack direction.

### 2. Combat, Parry & Reaction Time
- **2.5D Hit Detection:** A strike or enemy lunge hits only when:
  - Horizontal distance `Math.abs(attacker.x - target.x) <= reach` (and facing the target), AND
  - Vertical lane distance `Math.abs(attacker.y - target.y) <= laneTolerance`.
- **Parry System:**
  - Enemies telegraph attacks with a clear **red flash windup** (`windup` state) before thrusting (`lunge`).
  - Pressing Parry during the active parry window against an incoming lunge negates damage, stuns the attacker (`stunned`), and increments the player's consecutive parry streak.
  - **Anti-spam:** Parry has a short active window followed by a brief recovery cooldown so mashing right-click fails.
  - **Reaction-Time Tracking:** Record `windupStartMs` when an enemy begins its attack telegraph. When the player successfully parries that attack, record `reactionMs = parryTimeMs - windupStartMs` into the run stats to compute Average Parry Reaction Time.
- **Special Attack:**
  - **3 consecutive parries** without taking damage charges the Special Attack (visual glow on player/skewer + HUD indicator).
  - Next strike unleashes a high-damage, wide-reach **Skewer Lunge** that pierces enemies in the lane and resets the charge.

### 3. Physical Skewer Collection (Core Win Condition)
- When an enemy's HP hits 0, it drops a glowing **ingredient pickup** on the floor at its `(x, y)` position.
- Walking over the pickup collects it:
  - Increments **Skewer Score** (`+1`).
  - Visually threads a mini representation of that ingredient onto the player's skewer weapon (capped visually if needed, with count shown cleanly on HUD).
  - Grants a small heal (configurable in `config.ts`, e.g., heal 1 HP every 3 collected ingredients, up to max HP) to reward aggressive collection.
- **Urgency:** Uncollected pickups blink after 3.5 seconds and vanish after **5 seconds**, forcing risk/reward choices between grabbing drops and advancing.

### 4. Endless Left-to-Right Scroll & Crowd AI
- **Scrolling World:**
  - Camera smoothly follows the player rightward across a **seamless looping background** (do not build a giant static level; recycle/tile layers endlessly).
  - Prevent the player from walking off the left edge of the camera (`x >= camera.scrollX + leftMargin`).
- **Wave Spawner & Pacing:**
  - Enemies spawn ahead in groups of **2–3** as the player advances.
  - When a wave is cleared, show a pulsing **`GO →`** indicator on the right edge of the HUD nudging the player to keep moving right.
  - Difficulty ramps smoothly over the 120 seconds (slightly faster windups, tougher ingredients appearing later).
- **Attack-Token Crowd AI (`EnemyBrain.ts`):**
  - Use **one parameterized AI controller** for all 10 ingredients (differentiated by stats in `roster.ts`: HP, move speed, windup duration, lunge speed, scale/look).
  - **Max 2 Attackers Rule:** Maintain an attack-token pool (max 2 active tokens at once). Only enemies holding a token move into strike range and wind up attacks. Enemies without a token circle/flank at a safe distance so parry cues remain readable in a crowd.
- **Run End:** The run ends when the 120-second timer hits `0:00` OR player HP reaches `0`, transitioning to `ResultsScene`.

---

## Scope & Content (1 Nation Fully Polished)
Focus strictly on **India** with 10 vegetarian ingredients in `src/data/roster.ts`:
`Paneer`, `Capsicum`, `Onion`, `Tomato`, `Potato`, `Mushroom`, `Cauliflower`, `Corn`, `Pineapple`, `Green Chilli`.
- **Background:** Animated night-time Indian street tandoor stall (looping parallax layers: night sky, distant buildings, stall canopy, swaying string lights, glowing tandoor embers, rising smoke particles).
- **Art Strategy:** Code-drawn procedural characters using reusable shape archetypes (`src/art/IngredientArt.ts`) with a PNG override hook (`public/assets/ingredients/<id>.png`) that falls back cleanly to code-drawn art if no PNG exists.

---

## Target Architecture & File Layout
Keep Phaser-free game rules in pure TypeScript modules so they are unit-testable with Vitest:
- `src/config.ts` — All tuning constants (speeds, floor bounds, lane tolerance, parry window/cooldown, drop despawn time, round duration = 120000ms).
- `src/data/roster.ts` — India's 10 ingredients (id, name, combat stats, procedural visual look).
- `src/combat/rules.ts` & `rules.test.ts` — Pure functions: `inBrawlerReach`, `computeAvgReactionMs`, `waveDifficulty`, `isValidInitials`, `formatTimer`.
- `src/combat/AttackTokenManager.ts` — Manages max-2-attackers token assignment.
- `src/combat/EnemyBrain.ts` — Single parameterized AI for flanking, approaching, winding up, lunging, recovering.
- `src/entities/BrawlerFighter.ts` — 2.5D fighter state machine, depth sorting, visual skewer stack.
- `src/entities/IngredientPickup.ts` — Floor drop with blink + 5s despawn.
- `src/scenes/`: `BootScene.ts`, `HomeScene.ts`, `CharacterScene.ts`, `BrawlerScene.ts`, `ResultsScene.ts`, `LeaderboardScene.ts` (keep existing `DuelScene.ts` intact).
- `src/services/LeaderboardService.ts` — `localStorage` persistence, sorting (by Skewer Score desc, tie-break by fastest Avg Parry Reaction Time), cross-tab sync for `?view=board`.
- `src/audio/SoundFX.ts` — Procedural Web Audio API sound effects (parry clang, strike whoosh, hit thwack, pickup chime, special burst) so zero copyrighted audio is needed.

---

## Phased Execution Plan (Work One Phase at a Time)
After completing each phase, run `npm run build` and `npm test`, summarize what changed, and **stop for my review** before starting the next phase.

- **Phase 1 — Playable Brawler Vertical Slice (Placeholders):**
  Set up `Vitest`, `src/combat/rules.ts` (+ unit tests), `AttackTokenManager`, `EnemyBrain`, `BrawlerFighter`, `IngredientPickup`, and `BrawlerScene` using simple colored shapes. Must have: WASD 2.5D movement, depth sorting, scrolling camera, 2–3 enemy waves with max-2-attackers AI, parry + reaction time tracking, 3-parry special, 5s floor drops stacking on skewer, `GO →` prompt, and 120s timer.
- **Phase 2 — Booth Loop & Local Leaderboard:**
  Add `BootScene`, `HomeScene`, `CharacterScene` (select from India's 10 ingredients), `ResultsScene` (score, avg parry reaction ms, max streak, 3-letter arcade initials), `LeaderboardScene` (`localStorage` + `?view=board` live sync), and 30-second idle auto-reset.
- **Phase 3 — India Art & Looping Tandoor Background:**
  Implement `IngredientArt.ts` for all 10 ingredients (plus PNG override fallback), visual skewer stacking on the player's weapon, and the looping parallax night street tandoor background with subtle embers/smoke at steady 60 fps.
- **Phase 4 — Game Feel & Procedural Audio:**
  Add brief hit-stop on parries/kills, light camera shake, floating combat text (`PARRY! 210ms`, `SPECIAL READY!`, `+1 PANEER`), and procedural Web Audio SFX in `SoundFX.ts` with a mute toggle.

**Start now with Step 0 (inspect the repo and Phaser 4 typings) and implement ONLY Phase 1.**