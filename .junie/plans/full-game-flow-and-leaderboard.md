---
sessionId: session-261219-153415-uzg3
---

# Requirements

### Overview & Goals
Turn the single-duel prototype into a complete game: menus, nation and ingredient selection, a timed 10-match ladder with keyboard and controller play, ingredient-shaped characters, animated nation backgrounds, and a global leaderboard keyed by a typed username.

Decisions you confirmed:
- Movement: walk and jump (side view).
- Art: drawn in code, replaceable by PNGs later.
- Screens: one Phaser scene per screen.
- Ranking: online, Supabase with a validating Edge Function.
- Ladder: fight all 10 ingredients of your nation; a loss retries the match while the clock keeps running.

### Scope
**In scope**
- Game flow: Home -> Region -> Character -> 10 duels -> Results and username -> Leaderboard.
- Keyboard, mouse and gamepad input in duels and in every menu.
- 4 nations with 10 ingredients each, code-drawn characters, 4 animated backgrounds.
- Run timer, save and continue, Supabase leaderboard.

**Out of scope**
- Sign-in or accounts, sound and music, mobile touch controls, local or online multiplayer, profanity filtering of usernames.

### Functional Requirements
**Flow**
- Home shows the title and a `Lunch Time` menu with `New Game`, `Continue` (disabled when no saved run exists) and `Leaderboard`.
- Region shows the 4 nations; Character shows that nation's 10 ingredients with a live preview of the selected one.
- Back is available on Region and Character.

**Roster** (assumed, all vegetarian to match the prototype; names are easy to change in one data file)
| Nation | Ingredients | Background |
|---|---|---|
| India | Paneer, Capsicum, Onion, Tomato, Potato, Mushroom, Cauliflower, Corn, Pineapple, Green Chilli | Night street tandoor stall: swaying string lights, rising smoke, embers |
| Japan | Tofu, Shiitake, Leek, Shishito, Eggplant, Sweet Potato, Kabocha, Lotus Root, Ginkgo Nut, Mochi | Yakitori alley: swinging paper lanterns, falling petals |
| USA | Corn Cob, Bell Pepper, Portobello, Zucchini, Potato, Red Onion, Jalapeno, Pineapple, Tomato, Marshmallow | Backyard cookout at sunset: drifting clouds, fireflies, grill smoke |
| Brazil | Queijo Coalho, Abacaxi, Plantain, Cassava, Garlic Bread, Heart of Palm, Okra, Pepper, Onion, Corn | Beach churrasco: rolling waves, swaying palms, gulls |

**Controls**
| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move | `A` / `D` | Left stick or D-pad |
| Jump | `W` | `A` (bottom button) |
| Parry | `S`, `K` or right click | `B` or right bumper |
| Strike | `J`, `Space` or left click | `X` |
| Pause | `Esc` | Start |
| Menus | `W`/`S`/`A`/`D` or arrows, `Enter`, `Esc`, mouse | Stick or D-pad, `A`, `B` |

**Duel**
- Strikes and enemy lunges only land when the fighters are within reach.
- Jumping clears an enemy lunge without counting as a parry.
- Parry, stun, streak and special attack keep their current rules.
- The enemy walks to keep fighting distance and backs off after recovering.
- The on-screen help shows the controls for the device last used.

**Ladder and timer**
- The 10 opponents are the nation's 10 ingredients in list order, including a mirror match against your own ingredient.
- Each match is harder than the last: more enemy health, shorter lunge warning, shorter waits.
- Player health refills at the start of every match.
- The timer runs only while a duel is being fought, pauses on pause and between matches, and keeps accumulating across retries.
- A loss shows `Retry`; a win shows the match time and `Next match`.
- Progress is saved after every win; `Continue` resumes at the next match with the accumulated time.

**Results and ranking**
- After match 10 the total time is shown and the player enters a username of 3 to 12 letters, digits, spaces or underscores, by typing or by an on-screen letter grid usable with a controller.
- The score is submitted and the leaderboard shows the top 50 fastest runs with rank, name, nation, ingredient and time, with the player's own row highlighted and their rank shown even if outside the top 50.
- If the network or backend is unavailable, the score is kept on the device, shown in a local list, and resubmitted next time the leaderboard opens.

### Needed From You
- A free Supabase project.
- Run the SQL file the plan adds, in the Supabase SQL editor.
- Deploy the `submit-score` function with the Supabase CLI (`supabase functions deploy submit-score`).
- Put the project URL and anon key into `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Until that is done the game is fully playable with the local fallback list.
- Optional: changes to the nation or ingredient names above.

### Non-Functional Requirements
- Steady 60 fps at 960x540: backgrounds use a small fixed number of tweened shapes and pooled particles, no per-frame object creation.
- No new runtime dependency: Phaser 4 handles input, scenes and drawing; Supabase is called with `fetch`.
- The service-role key lives only in the Edge Function, never in the browser bundle.

# Technical Design

### Current Implementation
- Phaser `^4.3.0`, TypeScript `~5.9`, Vite `^8.4.2`; no tests, no assets, no `public/` folder.
- `src/main.ts` creates a 960x540 game with `Scale.FIT` and one scene, `DuelScene`.
- `src/DuelScene.ts` holds everything: pointer input (left strike, right parry), the enemy state loop (`nextEnemyState`), hit resolution (`resolvePlayerHit`, `resolveEnemyHit`), HUD text, and click-to-restart. Fighters never move apart, so range does not exist.
- `src/Fighter.ts` is a timed state machine (`ready`, `windup`, `lunge`, `recover`, `parry`, `cooldown`, `stunned`) drawn as a rectangle, an eye and a skewer in a `Container` pinned to `homeX`.
- `src/config.ts` exports `TUNING` with all timings and health.

### Key Decisions
- **Keep Phaser 4.** It already provides keyboard, gamepad (`input: { gamepad: true }`), scenes, tweens and particles; switching engines would discard working combat code for no performance gain at this scale.
- **Scene per screen with a shared `RunState`** stored in `game.registry`, so scenes stay small and never pass long parameter lists.
- **One `Controls` class** merges keyboard, mouse and gamepad into actions; scenes never read devices directly, so menus and duel get controller support from the same code.
- **Custom movement, no physics engine.** Two fighters on a flat floor need only x velocity, a jump arc and a distance check; Arcade Physics would add collision bodies the state machine does not need.
- **Data-driven art.** Each ingredient is a `look` record rendered by one builder from a few shape archetypes, rather than 40 hand-written draw functions. A PNG override manifest replaces any character or background individually.
- **Pure rules module.** Range, difficulty, timer and score validation are plain functions without Phaser imports, so they can be unit-tested with Vitest (new dev dependency).
- **Supabase without the SDK.** Reads use the REST endpoint with the anon key; writes go only through the Edge Function, and the table has no insert policy for anon.
- **Username entry inside Phaser** (typed keys plus letter grid) rather than an HTML input, so it works with a controller and matches the chosen scene-only architecture.

### Proposed Changes
**Flow.** `BootScene` loads override images and the saved run, then starts `HomeScene`. Menu scenes write the chosen nation and ingredient into `RunState` and start `DuelScene`. `DuelScene` reads the current match from `RunState`, and on a win either restarts itself for the next match or starts `ResultsScene` after match 10. `ResultsScene` collects the username, calls `LeaderboardService.submit`, and starts `LeaderboardScene`.

**Duel.** `DuelScene` keeps its state-transition methods but:
- replaces the `pointerdown` handler with `Controls` polling in `update`;
- moves the player by `TUNING.moveSpeed` while in `ready`, and starts a jump on the jump action;
- gates `resolvePlayerHit` and `resolveEnemyHit` on `inReach(...)`, and treats an airborne player as missed by a lunge;
- delegates enemy walking to `EnemyBrain`, which approaches to `TUNING.enemyPreferredGap` before winding up and steps back during `recover`;
- takes enemy health and timings from `difficultyFor(matchIndex)` instead of `TUNING` directly;
- adds elapsed `delta` to `RunState.elapsedMs` only while started, not over and not paused.

**Fighter.** `homeX` becomes a mutable `x`, clamped to the arena and to not pass the opponent; `y` follows a jump arc; the lunge and recover offsets are applied relative to the current `x`. The body rectangle is replaced by the container from `buildIngredient`, and the state outline colours (red lunge, blue parry, yellow stun) are applied to an outline shape the builder returns.

**Backgrounds.** Each nation module builds static layers once behind the fighters and starts looping tweens and a capped particle emitter for its moving elements. `DuelScene` and the Character preview call `buildBackground(scene, nationId)`.

**Leaderboard.** `submit` posts to the Edge Function, which validates and inserts with the service role and returns the rank. On any failure the entry is appended to a pending list in `localStorage` and retried by `flushPending()` when `LeaderboardScene` opens. When env vars are missing the service works in local-only mode.

### Data Models / Contracts
```ts
// data/roster.ts
type NationId = 'india' | 'japan' | 'usa' | 'brazil';
interface Look { shape: 'block' | 'round' | 'long' | 'bulb' | 'cob' | 'cap' | 'ring'; base: number; accent: number; detail?: 'seeds' | 'stem' | 'leaves' | 'grill' | 'spots'; }
interface Ingredient { id: string; name: string; look: Look; }
interface Nation { id: NationId; name: string; ingredients: Ingredient[]; } // exactly 10

// state/RunState.ts
interface RunState { nationId: NationId; ingredientId: string; matchIndex: number; elapsedMs: number; }
const MATCH_COUNT = 10;
function saveRun(run: RunState): void; function loadRun(): RunState | null; function clearRun(): void;

// input/Controls.ts
type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'strike' | 'parry' | 'confirm' | 'back' | 'pause';
class Controls { constructor(scene: Phaser.Scene); isDown(a: Action): boolean; justPressed(a: Action): boolean; moveX(): number; lastDevice: 'keyboard' | 'gamepad'; }

// combat/rules.ts (no Phaser)
function inReach(attackerX: number, targetX: number, reach: number): boolean;
function difficultyFor(matchIndex: number): { enemyHealth: number; enemyLungeMs: number; enemyWaitMs: Range; enemyWindupMs: Range };
function isValidUsername(name: string): boolean; // /^[A-Za-z0-9_ ]{3,12}$/ after trim
function formatTime(ms: number): string; // m:ss.cc

// art
function buildIngredient(scene, ingredient, facing): { root: Container; outline: Shape };
function buildBackground(scene, nationId): void;

// services/LeaderboardService.ts
interface ScoreEntry { username: string; nationId: NationId; ingredientId: string; timeMs: number; createdAt?: string; }
submit(entry): Promise<{ rank: number | null; online: boolean }>;
top(limit = 50): Promise<{ entries: ScoreEntry[]; online: boolean }>;
flushPending(): Promise<void>;
```

New `TUNING` keys: `moveSpeed`, `jumpMs`, `jumpHeight`, `strikeReach`, `lungeReach`, `enemyPreferredGap`, `enemyMoveSpeed`, `arenaMinX`, `arenaMaxX`, `difficultyStep`.

Supabase:
```sql
create table scores (
  id bigint generated always as identity primary key,
  username text not null check (username ~ '^[A-Za-z0-9_ ]{3,12}$'),
  nation_id text not null, ingredient_id text not null,
  time_ms integer not null check (time_ms > 0),
  created_at timestamptz not null default now());
create index scores_time_idx on scores (time_ms);
alter table scores enable row level security;
create policy "public read" on scores for select using (true); -- no insert policy
```
Edge Function `submit-score`: `POST { username, nationId, ingredientId, timeMs }`; rejects with 400 unless the username matches the pattern, the nation and ingredient ids are in an allow-list, and `MIN_RUN_MS <= timeMs <= MAX_RUN_MS`; inserts with the service role; returns `{ rank }` computed as the count of rows with smaller `time_ms` plus one; sends CORS headers.

### File Structure
```
src/
  main.ts                    (modified: gamepad enabled, scene list)
  config.ts                  (modified: new TUNING keys)
  data/roster.ts             (new)
  state/RunState.ts          (new)
  input/Controls.ts          (new)
  combat/rules.ts            (new)
  combat/rules.test.ts       (new)
  combat/EnemyBrain.ts       (new)
  entities/Fighter.ts        (moved from src/Fighter.ts, modified)
  art/IngredientArt.ts       (new)
  art/overrides.ts           (new: ids that have a PNG in public/assets)
  art/backgrounds/{index,india,japan,usa,brazil}.ts (new)
  ui/Menu.ts                 (new: focusable list or grid driven by Controls and mouse)
  scenes/BootScene.ts HomeScene.ts RegionScene.ts CharacterScene.ts
         ResultsScene.ts LeaderboardScene.ts (new)
  scenes/DuelScene.ts        (moved from src/DuelScene.ts, modified)
  services/LeaderboardService.ts (new)
  vite-env.d.ts              (new: env var types)
public/assets/{ingredients,backgrounds}/  (new, empty with a README)
supabase/migrations/0001_scores.sql      (new)
supabase/functions/submit-score/index.ts (new, Deno; excluded from tsconfig)
.env.example                 (new)
package.json                 (modified: vitest, `test` script)
README.md                    (modified: controls, flow, Supabase setup, art overrides)
```

### Architecture Diagram
```mermaid
graph LR
  Boot --> Home --> Region --> Character --> Duel
  Duel -->|win, more matches| Duel
  Duel -->|match 10 won| Results --> Leaderboard --> Home
  Home --> Leaderboard
  RunState -.-> Duel
  Controls -.-> Duel
  Controls -.-> Menu
  Duel --> Fighter --> IngredientArt
  Duel --> EnemyBrain
  Duel --> Backgrounds
  Results --> LeaderboardService
  Leaderboard --> LeaderboardService
  LeaderboardService --> EdgeFunction --> ScoresTable[(scores)]
  LeaderboardService -.-> LocalStorage
```

### Risks
- **Phaser 4 API differences.** The gamepad plugin, particle emitter and `Graphics` signatures will be checked against the installed `node_modules/phaser` typings before use, since most online examples target Phaser 3.
- **Gamepad needs a button press** before browsers expose it; Home shows a `Press any button` hint and `Controls` handles late connection.
- **Movement can break the parry feel.** Reach and speeds live in `TUNING`, and the enemy only winds up when in reach, so the red-flash cue still means a real threat.
- **Scores can still be forged** by replaying a plausible request; the function blocks only impossible values. Stronger anti-cheat is out of scope.
- **40 code-drawn characters may look alike.** Seven archetypes times colours and details give variety; the PNG override path is the escape hatch.
- **`tsc` must not compile the Deno function.** `tsconfig.json` will be checked and `supabase/` excluded if its `include` would cover it.

# Testing

### Validation Approach
- `npm run build` (runs `tsc` then `vite build`) must pass after every stage.
- `npm test` runs Vitest on the Phaser-free modules.
- Each stage is checked in the running dev server through the IDE browser: walk the flow, read on-screen text, press keys. Gamepad behaviour is verified through `Controls` unit tests with a faked pad, since no physical controller is available to the agent.
- The Edge Function and SQL cannot be executed without your Supabase project; the client is verified against the local-only mode and against a mocked `fetch`.

### Key Scenarios
- New Game -> India -> Paneer starts match 1 of 10 against the first Indian ingredient on the India background.
- `A`/`D` move the player, `W` jumps, a strike out of reach does nothing, a strike on a stunned enemy in reach removes a heart.
- Winning match 1 shows the match time and advances to match 2 with higher enemy health.
- Losing shows Retry, and the total timer after the retry is larger than before the loss.
- Reloading the page after a win enables Continue, which resumes at the correct match and time.
- After match 10 a valid username leads to the leaderboard with the new row highlighted.
- All menus can be operated with the keyboard alone.

### Edge Cases
- Continue is disabled with no save, and a corrupted save is discarded rather than crashing.
- Usernames shorter than 3, longer than 12, or with other symbols are rejected with a visible message.
- With no env vars or a failing `fetch`, the score is stored as pending and the local list is shown with an offline note.
- The player cannot walk through the enemy or out of the arena.
- The timer does not advance while paused, on the win or loss overlay, or before the match starts.
- An ingredient listed in `overrides.ts` without a matching PNG falls back to the code-drawn version.

### Test Changes
- Add `src/combat/rules.test.ts`: `inReach`, `difficultyFor` monotonic over 10 matches, `isValidUsername`, `formatTime`.
- Add tests for `RunState` save, load and clear with a fake storage, and for roster integrity (4 nations, 10 unique ingredients each).
- Add tests for `LeaderboardService` with mocked `fetch`: success, failure queues pending, `flushPending` clears the queue.

# Delivery Steps

###   Step 1: Build the scene flow, shared state and unified controls
The game boots to a Home menu and can be navigated Home -> Region -> Character -> the existing duel with keyboard, mouse or controller.

- Add `src/data/roster.ts` with the 4 nations and 10 ingredients each.
- Add `src/state/RunState.ts` with `saveRun`, `loadRun`, `clearRun` and `MATCH_COUNT`.
- Add `src/input/Controls.ts` mapping keyboard, mouse and gamepad to actions; enable `input: { gamepad: true }` in `src/main.ts` after checking the Phaser 4 typings.
- Add `src/ui/Menu.ts`, a focusable list or grid driven by `Controls` and pointer hover.
- Add `BootScene`, `HomeScene` (`Lunch Time`: New Game, Continue, Leaderboard), `RegionScene` and `CharacterScene` under `src/scenes/`.
- Move `DuelScene.ts` to `src/scenes/` and `Fighter.ts` to `src/entities/`, and register all scenes in `main.ts`.
- Add Vitest with a `test` script, plus tests for roster integrity and `RunState`.

###   Step 2: Add walk, jump and range-based combat to the duel
The player moves and jumps with W/A/S/D or a controller, hits depend on distance, and the enemy walks to fight.

- Add movement, reach and arena keys to `TUNING` in `src/config.ts`.
- Change `Fighter` from a fixed `homeX` to a movable `x` with a jump arc and arena and opponent clamping.
- Replace the `pointerdown` handler in `DuelScene` with `Controls` polling for move, jump, strike, parry and pause.
- Add `src/combat/rules.ts` with `inReach`, and gate `resolvePlayerHit` and `resolveEnemyHit` on it; an airborne player avoids a lunge.
- Add `src/combat/EnemyBrain.ts` so the enemy approaches before winding up and backs off while recovering.
- Show control hints for the last used device and add a pause overlay.
- Add unit tests for `inReach`.

###   Step 3: Implement the 10-match ladder, timer, retry and continue
A run consists of 10 increasingly hard matches against the nation's ingredients with a running total time that survives reloads.

- Add `difficultyFor(matchIndex)` and `formatTime` to `rules.ts` and use them in `DuelScene` instead of fixed `TUNING` enemy values.
- Pick the opponent from the nation's list by `RunState.matchIndex` and show `Match n/10` and the timer in the HUD.
- Accumulate `elapsedMs` only during active fighting, including retries.
- Add win and loss overlays with `Next match` and `Retry`, saving the run after each win.
- Wire `Continue` on Home to the saved run and clear the save when the run ends.
- Add `ResultsScene` showing the total time after match 10.
- Add tests for difficulty monotonicity and time formatting.

###   Step 4: Draw ingredient characters with a PNG override path
Every fighter and every Character-screen preview looks like its ingredient instead of a rectangle.

- Add `src/art/IngredientArt.ts` with `buildIngredient`, rendering the seven shape archetypes with colours, details, eyes and a skewer.
- Fill in the `look` record for all 40 ingredients in `roster.ts`.
- Use the builder in `Fighter`, applying state outline colours to the returned outline shape, and add a light idle bob and hit squash.
- Use the builder for the selection grid and large preview in `CharacterScene`.
- Add `src/art/overrides.ts` and loading in `BootScene` so an image in `public/assets/ingredients/` replaces the drawn version, with fallback when missing.

###   Step 5: Add animated nation backgrounds
Each duel plays in front of its nation's scene with gently moving elements at a steady frame rate.

- Add `src/art/backgrounds/` with `buildBackground` and one module each for India, Japan, USA and Brazil.
- Build static layers once and animate with looping tweens and a capped particle emitter (smoke and embers, lanterns and petals, clouds and fireflies, waves and palms).
- Call `buildBackground` from `DuelScene` in place of the plain ground rectangle, and show a thumbnail or tint per nation in `RegionScene`.
- Support a PNG background override from `public/assets/backgrounds/` through `overrides.ts`.
- Give Home its own simple animated grill backdrop.

###   Step 6: Add username entry and the Supabase leaderboard
Finishing a run lets the player enter a name, submits the time through a validating function, and shows the global ranking with an offline fallback.

- Add `supabase/migrations/0001_scores.sql` and `supabase/functions/submit-score/index.ts`, and make sure `tsconfig.json` does not compile the function.
- Add `src/services/LeaderboardService.ts` using `fetch`, with `submit`, `top`, `flushPending` and local-only mode when env vars are absent.
- Add `.env.example` and `src/vite-env.d.ts`.
- Extend `ResultsScene` with username entry by typing and by a controller-navigable letter grid, validated with `isValidUsername`.
- Add `LeaderboardScene` listing the top 50 with the player's row and rank highlighted, plus an offline note.
- Add tests for username validation and for the service with mocked `fetch`.
- Update `README.md` with controls, game flow, Supabase setup steps and how to replace art with PNGs.