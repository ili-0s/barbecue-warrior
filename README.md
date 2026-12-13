# Barbecue Warrior

A parry-and-strike duel between barbecue ingredients. Built with Phaser and TypeScript.

## Run it

1. Install Node.js (22.12 or newer). Check with `node -v`.
2. In Rider, choose **File > Open** and pick this folder.
3. Open Rider's terminal and run:

       npm install
       npm run dev

The game opens in your browser and reloads each time you save.

## How to play

- **Right click** to parry when the opponent flashes red.
- **Left click** to strike while it is stunned.
- Parry 3 times without getting hit to charge the special attack.

## Where things are

| File | What it does |
|---|---|
| `src/config.ts` | All timings and health. Start your experiments here |
| `src/Fighter.ts` | One character: its shapes and its current state |
| `src/DuelScene.ts` | Clicks, the game loop, who hits whom, on-screen text |
| `src/main.ts` | Starts the game and sets the screen size |

## Build for submission

    npm run build

Upload the contents of `dist/` to a web host such as itch.io.
