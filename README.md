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
- **Esc** pauses. **M** mutes or unmutes the sound (the choice is remembered).
- All sound effects are generated in code with Web Audio, so there are no audio files and no credits to list.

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
| `src/art/` | Procedural ingredient silhouettes, optional PNG overrides, and the parallax street |
| `src/scenes/BrawlerScene.ts` | The brawler: keys and clicks, waves, camera, who hits whom, on-screen text |
| `src/Fighter.ts`, `src/DuelScene.ts` | The original duel |
| `src/main.ts` | Starts the game and sets the screen size |

## Tests

    npm test

Checks combat, leaderboard, spawn, art and override rules. The pure logic and art recipes don't use Phaser, so those tests run without a browser.

## Art overrides

Optional PNGs in `public/assets/ingredients/` override the procedural art when their filenames match a roster ID, such as `paneer.png`; `<id>-icon.png` can provide a separate skewer/pickup icon. Optional `sky.png`, `buildings.png`, `stalls.png` and `floor.png` files in `public/assets/backgrounds/` replace the matching night-street layer. Missing files fall back silently to the built-in art.

## Build for submission

    npm run build

Upload the contents of `dist/` to a web host such as itch.io.
