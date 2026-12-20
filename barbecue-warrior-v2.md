# Barbecue Warrior: Skewer Gauntlet (2.5D Side-Scrolling Brawler)

Updated development plan after the Phase 1 review, model-budget check, player equipment update, and Cloudflare Pages hosting choice. Everything not changed here still applies.

**Status:** Phase 1 is done on the `development` branch (builds clean, 38 unit tests pass).
**Hackathon:** Event Mini Game category. Deadline is **12 Jan 2027, 11:00 am Pacific (12:30 am IST on 13 Jan)**.
**Internal dates:** feature freeze **5 Jan**, submit by **10 Jan**, leaving two days of buffer.

---

## 0. Rules for every AI session (Rider AI / Junie / Claude)

1. Before coding, ensure `.junie/guidelines.md` is up to date; read only `package.json`, `tsconfig.json`, `src/config.ts`, `src/data/roster.ts`, and the files the current phase touches.
2. This project uses **Phaser 4** (`^4.3.0`). Check `node_modules/phaser` typings before using any Phaser API. Do not assume Phaser 3 signatures.
3. Keep `DuelScene` intact and runnable (`?mode=duel`) as a fallback.
4. No new runtime dependencies. `vitest` is the only dev dependency.
5. Work one phase at a time. After each phase run `npm run build` and `npm test`, summarise the changes, then stop for review.
6. After each phase, commit and add an entry to `docs/ai-log.md` (prompt used, model used, what the AI produced, what you fixed).

### Model & Credit Budget Routing (35 monthly Rider credits)
- **Routine coding (Phases 1.5, 2, 3 integration, 4):** Use **Claude Sonnet 5.5** (Medium or High effort).
- **Small tweaks (`config.ts` tuning, copy, README, minor UI shifts):** Use **Claude Haiku 5.5** or a lightweight/free tier if available.
- **Hard problems & art passes (tricky Phaser 4 bugs, complex procedural art/parallax, deep reviews):** Use **Claude Opus 5.5** or **Claude Fable 5.2** with **Eco mode ON**.
- Check credit usage after Phase 1.5; if a single session spends more than ~2 credits, step down a model tier so credits remain for Phase 4 polish and Jan 5–7 playtest fixes.

---

## 1. Fixed design constraints

- **Session:** 120-second gauntlet.
- **Controls:** WASD or arrows to move, left click / J / Space to strike, right click / K to parry, Esc to pause. No jump, crouch, or high/low attacks. Stepping out of an enemy's lane is the dodge.
- **Player equipment & silhouette:** The player carries **two props**—a **fencing sword** in the fighting hand (used for strikes, parries, and the 3-parry special thrust) and **one big skewer resting on their shoulder** that holds all collected ingredients. Enemies carry only a fencing sword so the player stays instantly readable in crowds.
- **Booth auto-reset:** no Save/Continue. Return to Home after **30 s of inactivity** on Results, Leaderboard, or Pause. Leaving Pause idle ends the run.
- **Leaderboard:** offline, `localStorage` (with in-memory fallback if storage is blocked in private/restricted browsers), 3-letter initials. `?view=board` shows a live read-only board for a second monitor via cross-tab `storage` events.
- **Skill showcase:** Results screen shows Average Parry Reaction Time (ms) and Max Parry Streak.
- **Win condition:** the most ingredients collected on your shoulder skewer (tie-break by fastest average parry reaction time).
- **Balance:** the player's stats are identical for every ingredient choice. The choice is cosmetic, so the leaderboard stays fair.

---

## 2. India roster (veg and non-veg)

Enemy order is easy to hard. Players may pick any of the 10.

| # | id | Name | Shape | Look | Role |
|---|---|---|---|---|---|
| 1 | `paneer` | Paneer | block | cream cube, golden char marks | easy |
| 2 | `capsicum` | Capsicum | bulb | chunky green, stem | easy |
| 3 | `onion` | Onion | bulb | purple, stripes | easy |
| 4 | `tomato` | Tomato | round | red, green top | medium |
| 5 | `chicken_tikka` | Chicken Tikka | chunky block | orange-red, char marks, irregular edge | medium |
| 6 | `mushroom` | Mushroom | bulb with cap | beige-brown | medium |
| 7 | `seekh_kebab` | Seekh Kebab | long | brown cylinder, grill lines | hard |
| 8 | `tandoori_prawn` | Tandoori Prawn | curved | orange-pink, tail | hard |
| 9 | `fish_tikka` | Fish Tikka | wedge | pale orange, green herb flecks | hard |
| 10 | `green_chilli` | Green Chilli | long, thin | dark bright green | final, fastest |

Rules for the art:
- Keep non-veg items cartoon-simple: no meat texture, bones, or blood. A defeated enemy just pops into a pickup.
- No beef or pork.
- Silhouettes must be distinct at small size: round, block, long, curved, wedge.
- Capsicum is chunky, Green Chilli is thin and darker, so the two greens differ.

Each roster entry has: `id`, `name`, `look`, and combat stats (HP, move speed, windup ms, lunge speed, scale).

---

## 3. Phases

### Phase 1: Playable vertical slice (DONE)
Rules module with tests, `AttackTokenManager`, `EnemyBrain`, `BrawlerFighter`, `IngredientPickup`, `BrawlerScene` with placeholders.

### Phase 1.5: Guidelines, spawn-exploit fix, and slice tuning (next, 1 to 2 days)
1. **Commit `.junie/guidelines.md` first** before running any code-generation prompts.
2. **Close the hold-D spawn exploit (including off-screen cap lock):**
   - Spawn the next wave when the player has advanced `N px` past the last wave **or** `T seconds` after the last spawn, even if enemies are alive.
   - Cap alive enemies at 5.
   - **Off-screen cleanup:** Despawn (or relocate ahead of the camera) any enemy that falls behind `camera.scrollX - margin` so running right cannot leave 5 enemies off-screen and freeze future spawns.
   - Add Vitest unit tests covering distance/timer spawning, the 5-enemy cap, and off-screen recycling.
3. **Roster swap:** Update `src/data/roster.ts` to the 10 India ingredients above (placeholder procedural looks are fine for now).
4. **Update player placeholder visuals (lightweight):** Ensure `BrawlerFighter` clearly separates the front fencing blade from the shoulder-mounted trophy skewer placeholder so Phase 3 swaps in cleanly.
5. **Playtest & tune:** Play for 20 minutes yourself and tune `src/config.ts`: parry window, parry cooldown, lane tolerance, wave timing, drop lifetime, and off-screen cleanup margin.

**Done when:** Standing idle and holding D both lose with low score, a skilled player reaches double-digit score, enemies never stall off-screen, and parry timing feels fair.

### Phase 2: Booth loop and local leaderboard (about 3 days)
- `BootScene`, `HomeScene`, `CharacterScene` (pick from the 10), `ResultsScene`, `LeaderboardScene`.
- Results: score, average parry reaction ms, max streak, 3-letter arcade initials entry (keyboard).
- `LeaderboardService`: `localStorage` with safe try/catch in-memory fallback (for private/restricted browsers), sort by score desc then fastest average reaction asc, cross-tab `storage` sync for `?view=board`.
- 30 s idle auto-reset on Results, Leaderboard, and Pause. Leaving Pause idle ends the run.
- Unit tests for `isValidInitials`, sorting, tie-breaks, and storage fallback with a fake storage.

**Done when:** A stranger can pick an ingredient, play a 2-minute run, enter initials, see the board, and watch the game reset cleanly on its own.

### Phase 3: India art and background (about 4 days, art runs in parallel)
- **Procedural baseline + PNG override first:** Build `IngredientArt.ts` (all 10 silhouettes) and the PNG override loader (`public/assets/ingredients/<id>.png` and `public/assets/backgrounds/`) with silent fallback *before* dropping in custom PNGs, so late art never blocks the freeze.
- **Dual-prop player rig:**
  - **Fencing sword** in the front/combat hand: drives lunge extension, parry guard angle, and special-ready blade glow.
  - **Big shoulder skewer** angled across the player's shoulder/back (flips cleanly with facing direction): collected ingredients slide onto the skewer shaft in order, capped visually (e.g., up to 10–12 visible chunks) so it stays readable, with the exact total count on the HUD.
- **Looping parallax night-street tandoor background:** Sky, distant buildings, stall canopy, swaying string lights, glowing embers, rising smoke. Steady 60 fps, pooled particles, zero per-frame object creation.
- Swap in exported PNG art assets as they finish in parallel.

**Done when:** All 10 characters are instantly distinguishable in a 3-enemy crowd, the fencing sword and shoulder skewer both flip cleanly when turning left/right, PNG overrides fall back cleanly if absent, and the scene holds 60 fps.

### Phase 4: Game feel and audio (about 3 days)
- Hit-stop on parries and kills, light camera shake.
- Visual pickup juice: small bounce/pop animation along the shoulder skewer when a newly collected ingredient threads on.
- Floating combat text: `PARRY! 210ms`, `SPECIAL READY!`, `+1 PANEER`.
- Procedural Web Audio in `SoundFX.ts`: parry clang, strike whoosh, hit thwack, pickup chime, special burst. Mute toggle persisted in session/local state.
- Optional music: code-generated or CC0 only, with credits.

### Phase 5: Playtest and submission (5 Jan to 10 Jan)
- **Feature freeze on 5 Jan.** After that, bug fixes and tuning only.
- Playtest with at least 5 people who have never seen the game. Explain nothing; fix what trips them up.
- **Hosted HTML5 build on Cloudflare Pages:** Connect the public GitHub repo (`npm run build` -> `dist`, `NODE_VERSION=22`). Verify gameplay, `localStorage`, `?view=board` live cross-tab sync, and `?mode=duel` on the live `*.pages.dev` URL in both a clean browser and a private window.
- Public GitHub repo with open-source licence, `.idea` committed (not `workspace.xml`), clear README (including the live Cloudflare Pages link).
- Demo video, up to 3 minutes, on YouTube. No copyrighted music, no Cloud9 or Riot logos.
- Write-up: approach, JetBrains tools used (Rider, Junie, JetBrains AI) with screenshots, and the AI workflow from `docs/ai-log.md` (feeds the extra AI-workflow prize).
- Disclose AI-assisted code and art.

---

## 4. Art asset list (done in parallel, in a separate chat)

**Characters (10):**
- One body image each, about 128 x 160 px, feet at bottom-centre, transparent background.
- A shared face set: neutral, angry (windup), stunned, hurt.
- A 24 px icon per ingredient, used for floor pickups and stacking along the player's shoulder skewer.

**Equipment props (2 distinct sprites):**
- **Fencing sword** (guard + slim blade, transparent background): fixed hand attach point agreed up front. Used by both player and enemies (optional subtle hilt tint for player vs. enemies).
- **Big shoulder skewer** (player-only, thick metal/wooden rod with handle, angled over the shoulder): fixed shoulder attach point plus a defined start/end stacking axis where 24 px collected ingredient icons thread onto the shaft.

**Animation done in code (no extra art):** idle bob, squash and stretch on lunge, fencing-sword guard tilt on parry and glow on special-ready, lean back with red tint on windup, white flash on hit, wobble when stunned, pop on death, and subtle shoulder-skewer bounce when collecting a pickup.

**Background layers (tiling horizontally, seamless):** sky and moon, distant buildings, stall canopy and counter, string lights, tandoor prop, floor texture.

**Effects:** embers, smoke puff, spark, ring, stun stars. Generated in code.

**UI:** title logo, heart and special icons, `GO ->` arrow, one open-licence font bundled in `public/`.

**Workflow:**
1. Create one style-anchor character first (Paneer or Chicken Tikka) together with the fencing sword and big shoulder skewer, and review how all three align when flipped left/right.
2. Lock the template: canvas size, feet position, sword-hand attach point, and shoulder-skewer attach point + stacking axis.
3. Batch the remaining nine characters with the anchor in the prompt.
4. Commit SVG sources, export 2x PNGs, and load the PNGs.
5. Models: Opus 5.5 (or Fable 5.2 for the hardest anchor pass) for art, Sonnet 5.5 for Phaser integration and tests, Haiku 5.5 for small tweaks.

---

## 5. Schedule

| Dates | Work |
|---|---|
| 20 to 22 Dec | Commit `.junie/guidelines.md`, Phase 1.5 (spawn/off-screen fix, roster swap, dual-prop placeholder, tuning), style-anchor character + sword & skewer props |
| 23 to 27 Dec | Phase 2 booth loop and leaderboard; art batch in parallel |
| 28 Dec to 1 Jan | Phase 3 integration: procedural fallback + PNG loader, dual-prop rig (sword + shoulder skewer stack), parallax background |
| 2 to 4 Jan | Phase 4 game feel and procedural audio |
| 5 Jan | **Feature freeze** |
| 5 to 7 Jan | Playtest with new people, fix issues |
| 8 to 10 Jan | Cloudflare Pages deploy, README, video, write-up |
| 11 to 12 Jan | Buffer. Final deadline 12 Jan, 11:00 am Pacific |

**Cut order if a phase slips by more than a day:** optional music → extra effects → smoke particles → second-monitor `?view=board`. Never cut parry feel tuning, the reaction-time stat, or submission work.

---

## 6. Submission checklist

- [ ] Registered on Devpost and JetBrains trial codes requested
- [ ] Public repo with open-source licence
- [ ] `.idea` folder committed, `workspace.xml` ignored
- [ ] `.junie/guidelines.md` committed (good evidence of structured JetBrains AI workflow)
- [ ] Playable hosted build on Cloudflare Pages (`*.pages.dev`) tested on a clean browser (`?view=board` and `?mode=duel` verified)
- [ ] Demo video, 3 minutes or less, uploaded to YouTube
- [ ] Write-up with JetBrains tool evidence (screenshots of Rider and Junie use)
- [ ] `docs/ai-log.md` complete and linked
- [ ] AI-assisted art and code disclosed
- [ ] All music and sound original, CC0, or procedural
- [ ] Submitted at least two days before the deadline