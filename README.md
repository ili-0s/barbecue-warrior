# Barbecue Warrior

**Skewer Gauntlet**: a two-minute, side-scrolling night-jungle brawler. Play as a katana-wielding camper battling evil charred barbecue ingredients, chaining parry streaks for skill points, and stacking defeated trophies onto your shoulder skewer. Built with Phaser and TypeScript.

The original 1v1 parry duel is still included: add `?mode=duel` to the address.

## Run it

1. Install Node.js (22.12 or newer). Check with `node -v`.
2. In Rider, choose **File > Open** and pick this folder.
3. Open Rider's terminal and run:

       npm install
       npm run dev

The game opens in your browser and reloads each time you save.

## How to play

You have 120 seconds. Leaderboard rank is determined by your **Skill Score** (earned from parry reflex speed, unbroken streak multipliers up to `×3.0`, tougher late-wave enemies, stun finishers, multi-kills, skewered ingredients, and survival/no-hit bonuses) along with a Skill Grade (`S+` to `D`).

- **W A S D** or the **arrow keys** to walk. Up and down move you between lanes.
- **Left click** (or **J** / **Space**) to slash with your katana. It only hits enemies in your lane.
- **Right click** (or **K**) to parry when an enemy flashes crimson and lunges. Or step out of its lane.
- A parried enemy is stunned, takes double damage, boosts your streak multiplier, and awards speed-scaled parry points.
- Parry 3 times without getting hit to charge **Katana Slash**. Your next strike cleaves through every enemy in the lane with a multi-hit skill bonus.
- Beaten enemies drop their ingredient. Walk over it within 5 seconds to thread it onto your shoulder skewer. Every third one heals you.
- When **ADVANCE →** appears, walk right to meet the next wave.
- **Esc** pauses. **M** mutes or unmutes all sound effects and background music (the choice is remembered).
- Sound effects are generated in code with Web Audio. Background music currently loops `src/audio/Morning_in_the_Valley.mp3` (swap in a night track in `src/audio/SoundFX.ts` whenever ready), ducking softly while paused.

### The duel (`?mode=duel`)

- **A / D** to move, **W** to jump, **Shift** or **S** to crouch.
- **Right click** to parry as the opponent thrusts. This works against both heights.
- Duck a **HIGH** thrust, jump a **LOW** one, or back out of range.
- **Left click** to strike while the opponent has a yellow outline.
- Parry 3 times without getting hit to charge the special attack.

## Where things are

| File | What it does |
|---|---|
| `src/config.ts` | All timings, speeds, distances and health. Start your experiments here. `BRAWLER` is the brawler, `TUNING` the duel |
| `src/data/warriors.ts` | The two playable camping warriors (Arjun — Male, Maya — Female; identical combat stats) |
| `src/data/roster.ts` | The ten evil ingredient enemies, stats, and per-tier skill point values |
| `src/combat/rules.ts` | Hit detection, clock formatting, reaction averaging, pickup and name rules |
| `src/combat/scoring.ts` | Pure skill scoring, streak multipliers, end-of-run bonuses, and Skill Grade (`S+`–`D`) |
| `src/combat/AttackTokenManager.ts` | Lets at most two enemies attack at once |
| `src/combat/EnemyBrain.ts` | The one AI every enemy shares |
| `src/entities/BrawlerFighter.ts` | Fighter rig: warrior/enemy art, katana + slash arcs, shoulder skewer, and telegraph states |
| `src/entities/IngredientPickup.ts` | A dropped ingredient that blinks, then vanishes |
| `src/art/` | Warrior & evil ingredient SVGs, procedural fallbacks, PNG overrides, and the midnight jungle parallax |
| `src/scenes/BrawlerScene.ts` | The brawler: keys and clicks, waves, camera, who hits whom, on-screen text |
| `src/Fighter.ts`, `src/DuelScene.ts` | The original duel |
| `src/main.ts` | Starts the game and sets the screen size |

## Tests

    npm test

Checks combat, leaderboard, spawn, art and override rules. The pure logic and art recipes don't use Phaser, so those tests run without a browser.

## Art overrides

Playable camper art lives in `public/assets/warriors/` (`male.svg`, `female.svg`), evil enemy ingredient art lives in `public/assets/ingredients/`, `public/assets/props/` contains `katana.svg` and `shoulder_skewer.svg`, and `public/assets/ui/` contains the dark modern HUD/menu icons. Optional PNGs in `public/assets/warriors/` and `public/assets/ingredients/` override matching SVGs; `<id>-icon.png` can provide a separate skewer/pickup icon. Selection falls back silently from PNG to SVG to procedural art.

The four tileable midnight jungle-mountain layers are `sky_mountains.svg`, `mid_hills_trees.svg`, `river_bank.svg` and `road_floor.svg` in `public/assets/backgrounds/`. Matching PNGs with those same names override them. `bird.svg` (flapping night bats), `cloud.svg` and `camper_van.svg` (overland van + stone-ring campfire) in that folder provide the animated scenery art; missing files use procedural fallbacks.

Home, Character, Results and Leaderboard share the animated midnight jungle backdrop with pooled fireflies, drifting clouds, flapping bats, and dark glass UI panels; the camper van and crackling campfire appear on Home and recur along the brawler road.

## Build for submission

    npm run build

Upload the contents of `dist/` to a web host such as itch.io.
