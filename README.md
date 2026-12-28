# Barbecue Warrior

**Skewer Gauntlet**: a two-minute, side-scrolling street brawl between barbecue ingredients. Parry, strike, and thread what your enemies drop onto your skewer. Built with Phaser and TypeScript.

The original 1v1 parry duel is still included: add `?mode=duel` to the address.

## Run it

1. Install Node.js (22.12 or newer). Check with `node -v`.
2. In Rider, choose **File > Open** and pick this folder.
3. Open Rider's terminal and run:

       npm install
       npm run dev

The game opens in your browser and reloads each time you save.

## How to play

You have 120 seconds. Your score is the number of ingredients on your skewer.

- **W A S D** or the **arrow keys** to walk. Up and down move you between lanes.
- **Left click** (or **J** / **Space**) to strike. It only hits enemies in your lane.
- **Right click** (or **K**) to parry when an enemy flashes red and thrusts. Or step out of its lane.
- A parried enemy is stunned and takes double damage.
- Parry 3 times without getting hit to charge the **Skewer Lunge**. Your next strike pierces every enemy in the lane.
- Beaten enemies drop an ingredient. Walk over it within 5 seconds. Every third one heals you.
- When **GO →** appears, walk right to meet the next wave.
- **Esc** pauses. **M** mutes or unmutes all sound effects and background music (the choice is remembered).
- Sound effects are generated in code with Web Audio. Background music uses `src/audio/Morning_in_the_Valley.mp3` (AI-generated track), looping seamlessly across screens and ducking softly while paused.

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
| `src/data/roster.ts` | The ten ingredients and the numbers that make each one different |
| `src/combat/rules.ts` | The rules as plain functions: what counts as a hit, the clock, reaction times |
| `src/combat/AttackTokenManager.ts` | Lets at most two enemies attack at once |
| `src/combat/EnemyBrain.ts` | The one AI every enemy shares |
| `src/entities/BrawlerFighter.ts` | One brawler character: ingredient art, state, sword and shoulder skewer |
| `src/entities/IngredientPickup.ts` | A dropped ingredient that blinks, then vanishes |
| `src/art/` | Ingredient SVGs, procedural fallbacks, optional PNG overrides, and the animated mountain-valley background |
| `src/scenes/BrawlerScene.ts` | The brawler: keys and clicks, waves, camera, who hits whom, on-screen text |
| `src/Fighter.ts`, `src/DuelScene.ts` | The original duel |
| `src/main.ts` | Starts the game and sets the screen size |

## Tests

    npm test

Checks combat, leaderboard, spawn, art and override rules. The pure logic and art recipes don't use Phaser, so those tests run without a browser.

## Art overrides

The bundled character art lives in `public/assets/ingredients/` as one SVG per roster ID. `public/assets/props/` contains the fencing sword and shoulder skewer, and `public/assets/ui/` contains the HUD/menu icons. Optional PNGs in `public/assets/ingredients/` override the matching character SVG; `<id>-icon.png` can provide a separate skewer/pickup icon. Selection falls back silently from PNG to SVG to procedural art.

The four tileable valley layers are `sky_mountains.svg`, `mid_hills_trees.svg`, `river_bank.svg` and `road_floor.svg` in `public/assets/backgrounds/`. Matching PNGs with those same names override them. `bird.svg`, `cloud.svg` and `tandoor_stall.svg` in that folder provide the animated scenery art; missing files use procedural fallbacks. The former night-layer PNG names (`sky.png`, `buildings.png`, `stalls.png` and `floor.png`) are not used by the valley.

Home, Character, Results and Leaderboard share the animated daylight valley. Menu screens use a subtle warm veil for text contrast; the tandoor stall remains on Home and along the brawler path.

## Build for submission

    npm run build

Upload the contents of `dist/` to a web host such as itch.io.
