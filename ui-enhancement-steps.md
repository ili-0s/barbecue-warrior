# Visual, UI & Name-Input Overhaul — Barbecue Warrior: Skewer Gauntlet

Before editing any code, inspect `package.json`, `tsconfig.json`, `.junie/guidelines.md`, `src/main.ts`, `src/config.ts`, `src/data/roster.ts`, and the existing scenes (`HomeScene`, `CharacterScene`, `BrawlerScene`, `ResultsScene`, `LeaderboardScene`).
Remember: this project uses **Phaser 4 (`^4.3.0`)**—verify all Phaser 4 signatures (especially `load.svg`, Scale Manager, Text resolution, Cameras, and Graphics) against `node_modules/phaser` typings before writing code. Keep `DuelScene` (`?mode=duel`) intact and add zero new runtime dependencies.

---

## 1. Fix Pixelation & Lock Crisp 16:9 Full HD Rendering (1920 × 1080)
The game currently looks pixelated and rough. Upgrade the rendering pipeline for crisp vector-quality visuals:
- **16:9 Full HD Canvas:** Set the game resolution to **1920 × 1080** (landscape 16:9) with `Phaser.Scale.FIT` and `Phaser.Scale.CENTER_BOTH` so it fills widescreen displays cleanly and scales down smoothly on smaller laptops.
- **Anti-aliased Rendering:** Set `pixelArt: false`, `antialias: true`, and `roundPixels: false` in the Phaser config.
- **Sharp Text:** Render all Phaser text objects at high resolution (`resolution: Math.min(window.devicePixelRatio || 2, 2)`) with proportionally sized fonts for 1080p (e.g., 28–36px HUD text, 64–84px titles).
- **2× Scale & Gameplay Parity:** Because `1920 × 1080` is 2× the original `960 × 540` layout, scale all spatial constants in `src/config.ts` (`moveSpeed`, enemy speeds, `strikeReach`, `lungeReach`, `laneTolerance`, `floorMinY`/`floorMaxY`, spawn X offsets, off-screen margins, and character display scales) proportionally so combat timing and game feel remain identical—not slower or smaller. Update any affected unit tests in `rules.test.ts` to match.

---

## 2. Write High-Quality SVG Asset Files (`public/assets/`)
Replace rough placeholder shapes with clean, cohesive, **cute 2D vector cartoon SVG files** (warm outlines, soft shading gradients, expressive faces, consistent stroke weights). Load them cleanly in `BootScene` at crisp 2× rasterization via Phaser 4's SVG loader (with procedural fallback if any file fails to load).

Create organized `.svg` files under `public/assets/`:

### A. Cute Characters (`public/assets/ingredients/<id>.svg`)
Create 10 distinct, cute, expressive vector characters (`viewBox="0 0 128 160"`, feet anchored at bottom-center `(64, 152)`, transparent background, thick dark-brown cartoon outlines, glossy highlights, cute eyes & rosy cheeks):
1. `paneer.svg` — golden-charred cream cube
2. `capsicum.svg` — chunky bright-green bell pepper with cute top stem
3. `onion.svg` — glossy purple bulb with subtle vertical stripes
4. `tomato.svg` — plump red tomato with leafy green crown
5. `chicken_tikka.svg` — cartoon-simple roasted orange-red cube with char marks (no realistic meat texture/bones/blood)
6. `mushroom.svg` — cute beige-brown capped button mushroom
7. `seekh_kebab.svg` — tall toasted brown cylinder with grill marks
8. `tandoori_prawn.svg` — cute curved orange-pink prawn with fan tail
9. `fish_tikka.svg` — pale-orange cartoon wedge with tiny green herb flecks
10. `green_chilli.svg` — slim, darker bright-green chilli with curved stem (clearly distinct from chunky Capsicum)

### B. Props & UI Icons (`public/assets/props/` & `public/assets/ui/`)
- `fencing_sword.svg` — sleek silver fencing foil with curved handguard (fixed hand pivot, used by both player and enemies).
- `shoulder_skewer.svg` — oversized wooden/metal trophy skewer resting diagonally over the player's shoulder (player-only; collected ingredient icons stack visibly along its shaft).
- `heart.svg`, `heart_empty.svg`, `special_badge.svg`, `go_arrow.svg`, `sound_on.svg`, `sound_off.svg` — crisp vector UI elements.
- Ensure the player's **fencing sword** (front hand) and **big shoulder skewer** (back/shoulder) both flip cleanly when facing left or right.

### C. Serene Mountain-Valley Background Layers (`public/assets/backgrounds/`)
Replace the night-street background with a **serene, vibrant daylight Himalayan/mountain-valley riverside barbecue** setting built from **horizontally seamless, tileable SVG parallax layers** (`viewBox="0 0 1920 1080"`):
- `sky_mountains.svg` — warm sunlit golden-hour sky, soft drifting cloud shapes, distant misty mountain ridges.
- `mid_hills_trees.svg` — lush pine-covered green mountain slopes and distant wooden bridge.
- `river_bank.svg` — sparkling blue-teal mountain river with gentle whitewater curves and wildflower banks.
- `road_floor.svg` — warm sunlit dirt-and-cobblestone walking path (clearly defines the 2.5D walkable floor band so fighters and pickups pop with high contrast).
- `bird.svg` — simple 2-frame or winged silhouette SVG for birds gliding across the sky.
- `tandoor_stall.svg` — charming rustic wooden riverside barbecue/tandoor stall prop with clay tandoor, colorful string flags, and warm hanging lanterns (used as a hero landmark on the Home screen and periodically along the valley path).

---

## 3. Animated, Polished Home / Menu Screen (`HomeScene`)
Make `HomeScene` look like a finished indie game title screen:
- **Living Serene Scene:** Layer the mountain sky, lush hills, sparkling river, and rustic riverside tandoor stall across the 16:9 canvas.
- **Smooth Ambient Motion (steady 60 fps, pooled objects, no per-frame allocation):**
  - Slowly drifting clouds across the sky.
  - Small flock of birds gliding smoothly across the valley at varied speeds/depths.
  - Subtle animated water shimmer/ripples along the river.
  - Gently rising soft smoke puffs and warm ember flicker from the tandoor.
  - Lightly swaying colorful flags/lanterns on the stall.
  - Playable cute character mascot (e.g., Paneer with fencing sword + shoulder skewer) doing a gentle idle bob on the path.
- **Clean Menu UI:** Stylized game title banner (**BARBECUE WARRIOR: Skewer Gauntlet**) with soft drop shadow, clean rounded pill buttons (`Play`, `Leaderboard`, mute toggle) with hover/focus scale animations, and a compact, uncluttered control hint strip at the bottom.

---

## 4. Clean, Consistent UI Across All Scenes
Unify the visual language across `CharacterScene`, `BrawlerScene` HUD, `Pause` overlay, `ResultsScene`, and `LeaderboardScene`:
- Semi-transparent warm dark/cream rounded panels with crisp borders and generous padding (no raw unstyled text floating over noisy art).
- Clean gameplay HUD: vector hearts, big readable `2:00` countdown timer, Skewer Count badge, 3-pip Parry Streak / `SPECIAL READY!` meter, and sleek `GO →` arrow indicator.
- `CharacterScene`: clean 2×5 card grid with crisp SVG previews, selected-card highlight, and a large live preview of the chosen ingredient holding the fencing sword and shoulder skewer.

---

## 5. Flexible Player Name Input (Up to 20 Characters)
Replace the 3-letter arcade initials restriction with full custom player names:
- **Validation (`src/combat/rules.ts`):** Replace `isValidInitials` with `isValidPlayerName(name: string)` (or update it consistently across the codebase):
  - Trim leading/trailing whitespace.
  - Accept **1 to 20 characters** (letters, numbers, spaces, underscores, hyphens: `/^[A-Za-z0-9 _-]{1,20}$/`).
  - Preserve the player's typed casing (do not force 3 uppercase letters).
- **Clean Name Entry (`ResultsScene`):**
  - Allow smooth direct keyboard typing (including `Backspace`, `Space`, `Enter` to submit) with a visible blinking cursor, live character counter (`7 / 20`), and clear inline validation hint if empty.
  - Keep the 30-second idle auto-reset timer (resetting the idle timer on every keystroke).
- **Leaderboard Layout (`LeaderboardScene` & `?view=board`):**
  - Widen the Name column so 20-character names display cleanly without overlapping Rank, Ingredient icon, Skewer Score, or Avg Parry Reaction (ms).
  - Keep `localStorage` persistence (with safe in-memory fallback), tie-breaking (Score desc → fastest Avg Parry Reaction asc), and live cross-tab sync for `?view=board`.
- **Unit Tests:** Update and expand Vitest unit tests for 1–20 char name validation (valid names, spaces/hyphens, empty/whitespace-only rejection, >20 char rejection) and leaderboard sorting/storage.

---

## Execution Order (Do One Step at a Time & Stop for Review)
To keep quality high and diffs clean, execute in **3 sequential passes**—run `npm run build` and `npm test`, summarize changes, and wait for my approval after each pass:
1. **Pass 1 (HD 16:9 + 20-Char Name + Clean UI System):** Upgrade to crisp `1920 × 1080`, fix text/canvas anti-aliasing, update player name logic/UI/tests to 1–20 characters, and polish panels/HUD/CharacterScene/Leaderboard layout.
2. **Pass 2 (Cute Character & Prop SVGs):** Write all 10 cute ingredient SVGs + `fencing_sword.svg` + `shoulder_skewer.svg` + UI icon SVGs, wire them in `BootScene` with clean fallback, and verify left/right flipping + skewer stacking.
3. **Pass 3 (Serene Mountain-River Parallax & Animated Home Screen):** Write the seamless mountain/river/bird/tandoor SVGs, wire the animated `HomeScene` (clouds, birds, river shimmer, smoke, swaying flags) and scrolling 16:9 `BrawlerScene` parallax at steady 60 fps.

**Start now with Pass 1 only.**