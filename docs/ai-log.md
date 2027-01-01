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

## UI overhaul, Pass 1: HD 16:9, player names, clean UI (Junie, Claude Sonnet 5.5)

**Prompt:** do Pass 1 of `ui-enhancement-steps.md`: crisp 1920x1080, 1-20 character player names, a clean shared UI system.

**Produced:**
- Canvas is now 1920x1080 (`CANVAS` in `src/config.ts`) with `Phaser.Scale.FIT` + `CENTER_BOTH`, `pixelArt: false`, `antialias: true`, `roundPixels: false`. Text uses `resolution = min(devicePixelRatio, 2)` and a clean sans stack (`src/scenes/ui.ts`).
- Gameplay parity: every distance and speed in `BRAWLER` and `roster.ts` was doubled (the old layout was 960x540), and fighters, pickups and procedural art are drawn at `WORLD_SCALE = 2` and baked at 2x. Timings are unchanged. `DuelScene` is untouched apart from a 2x camera zoom and sharper text, so `?mode=duel` still works.
- `isValidPlayerName` / `cleanPlayerName` (`src/combat/rules.ts`) replace `isValidInitials`: 1-20 of letters, numbers, space, `_`, `-`, trimmed, casing kept. `applyNameKey` (`src/services/idle.ts`) handles typing. Leaderboard entries now store `name`; old `initials` saves are still read.
- New UI kit in `ui.ts` (panels, pill buttons with hover/focus, backdrop). Rebuilt Home, Character (2x5 grid + live preview with sword and stacked skewer), the gameplay HUD (vector hearts, timer, skewer badge, 3-pip special meter, GO arrow, pause panel), Results (name entry with cursor, `n / 20` counter, empty-name hint) and Leaderboard (wide Name column, icon column).
- Tests: 97 pass (name validation, name typing, legacy saves, rescaled EnemyBrain test).

**Not done yet:** Pass 2 (SVG art) and Pass 3 (mountain-river background and animated Home).

## UI overhaul, Pass 2: SVG characters, props and icons (Junie)

**Prompt:** implement Pass 2 of `ui-enhancement-steps.md`.

**Produced:**
- Added ten individual ingredient SVG characters with a shared outline, gradients, gloss, rosy cheeks and tagged eyes, plus sword/skewer props and six UI icons under `public/assets/`.
- Extended the Vite virtual art manifest and Phaser 4 loader to rasterize available SVGs at the appropriate scale. Art selection now prefers PNG overrides, then bundled SVGs, then the existing procedural art.
- Replaced fighter, picker, pickup, skewer, leaderboard and sound/HUD icon rendering with aspect-preserving SVG-aware helpers; baked faces support the existing windup and hurt expressions, and all props remain inside the facing flip.
- Added tests for SVG asset dimensions, tag balance, face-coordinate agreement, asset inventories, override precedence and SVG name validation.

## UI overhaul, Pass 3: daylight valley and living Home (Junie)

**Prompt:** implement Pass 3 of `ui-enhancement-steps.md`.

**Produced:**
- Added four tileable mountain-valley SVG layers plus pooled bird/cloud art and a tandoor stall scene under `public/assets/backgrounds/`.
- Added `Valley` for parallax layers, clouds, birds, river shimmer, the recurring stall, swaying flags/lanterns and pooled smoke/embers; `BrawlerScene` now uses it instead of `NightStreet`.
- Rebuilt Home around the shared daylight valley with a bobbing Paneer mascot, skewer stack, readable text panels and a sound icon that updates for both click and `M`.
- Added Phaser-free valley layout tests and extended SVG inventory/override tests. Updated all valley animation and placement tuning in `src/config.ts`.

**Not changed:** `DuelScene` remains untouched. The old night-layer PNG override names are no longer recognized.

## UI overhaul, Pass 4: shared valley on booth screens (Junie)

**Prompt:** implement Pass 4 of `ui-enhancement-steps.md`.

**Produced:**
- Added `home`, `menu` and `path` stall placement modes; the menu valley hides the tandoor and does not create or spawn its smoke and ember pools.
- Replaced the Character, Results and Leaderboard dusk backdrops with the animated valley and a configurable warm veil. The update listener is removed on scene shutdown, including for the read-only `?view=board` screen.
- Added valley placement coverage and documented the shared booth backdrop.

## Performance optimization (1280×720) & background music (Junie)

**Prompt:** benchmark for lag and switch to 1280×720 if lagging; add `src/audio/Morning_in_the_Valley.mp3` (AI-generated) as background music.

**Produced:**
- Confirmed lag at 1920×1080 in Chrome (Home ~28 FPS, scrolling Brawler ~18.4 FPS, 74.2 MB texture memory).
- Switched the base canvas to 1280×720 (`WORLD_SCALE = 4/3`) across `src/config.ts`, `src/data/roster.ts`, and all scenes while preserving full-viewport `Phaser.Scale.EXPAND` and gameplay parity.
- Cropped the four bundled valley parallax TileSprites to their visible vertical bands (`ART.layerBands`), skipped baking unused fallback layers/textures when SVGs are present, and dirty-checked HUD updates (`BrawlerScene.ts`), fighter tint/stroke/health updates (`BrawlerFighter.ts`), and bird wing frames (`Valley.ts`).
- Integrated `src/audio/Morning_in_the_Valley.mp3` (AI-generated music) in `src/audio/SoundFX.ts` with seamless cross-scene looping, first-gesture auto-unlock, unified `M`/button mute sync, pause ducking, and silent read-only `?view=board` mode; added unit tests in `src/audio/SoundFX.test.ts`.
- Re-benchmarked in Chrome: Home jumped to ~103 FPS, scrolling Brawler to ~76 FPS (0 frames >33 ms), HUD CPU dropped from 0.98 ms to 0.04 ms/frame, and texture memory dropped to 17.6 MB.

## Mature Night Overhaul: Skill Scoring, Human Campers + Katana, Midnight Jungle & Dark UI (Junie)

**Prompt:** Make the game feel more mature rather than for kids: (1) skill-based leaderboard scoring, (2) two playable human characters (male, female) in camping gear wielding a katana instead of a fencing sword, (3) night-theme jungle & mountain background with a camper van and evil/dangerous ingredient enemies, and (4) dark modern Home/menu UI (background music to be supplied later).

**Produced:**
- **Skill scoring & leaderboard v2:** Added Phaser-free `src/combat/scoring.ts` (+ `scoring.test.ts`) and `SCORING` tuning in `src/config.ts` rewarding parry reflex speed, unbroken streak multipliers (up to `×3.0`), enemy tier difficulty, stun finishers, Katana Slash multi-hits, survival/remaining hearts, untouchable no-hit runs, and Skill Grades (`S+`–`D`). Upgraded `LeaderboardService.ts` (`v2` key) with score → reflex → streak sorting and legacy parse fallback; added full itemized score breakdown on `ResultsScene` and Grade/Hunter/Score columns on `LeaderboardScene`.
- **Playable campers & katana:** Added `src/data/warriors.ts` (`male` Arjun, `female` Maya; identical stats) and `public/assets/warriors/{male,female}.svg` in rugged camping attire; replaced `fencing_sword.svg` with forged curved `katana.svg`, refreshed `shoulder_skewer.svg`, added crescent katana slash arcs in `BrawlerFighter.ts`, and rebuilt `CharacterScene` as a two-warrior dark showcase.
- **Midnight jungle, camper van & evil ingredients:** Generated four seamless midnight jungle & moonlit mountain parallax SVGs (`sky_mountains`, `mid_hills_trees`, `river_bank`, `road_floor`), replaced `tandoor_stall.svg` with `camper_van.svg` (overland van, glowing windows/headlights, awning string bulbs, crackling campfire) plus night clouds, flapping bats, and pooled jungle fireflies in `Valley.ts`. Redrew all 10 ingredient SVGs under `public/assets/ingredients/` as menacing, fanged, charred monsters.
- **Dark modern UI:** Overhauled `src/scenes/ui.ts`, all 6 UI icon SVGs, Home, Character, Brawler HUD, Results, and Leaderboard with obsidian glass panels, sleek dark tactical buttons, and crimson-ember/cyan accents while keeping `?view=board` and `?mode=duel` intact.

## Resolution, Walking Animation, Weapon Rig, Parry Rewards & Leaderboard Polish (Junie)

**Prompt:** Improve text & overall resolution with minimal frame drops; add walking animation instead of sliding; fix katana hand grip and shoulder skewer positioning; reward parrying more points; show a player's score distribution when clicked on the leaderboard; fix the bug where clicking anywhere on the leaderboard starts the game.

**Produced:**
- **Crisp 1080p resolution with fast frame times:** Kept 1280×720 logical design units while rendering to a `1920×1080` WebGL canvas (`RENDER_SCALE = 1.5`) via `camera.setOrigin(0, 0).setZoom(1.5)`, supersampled `TEXT_RESOLUTION` (`2×–3×`), 1:1 native-res SVG tiling over cropped `ART.layerBands`, and dirty-checked HUD/fighter updates.
- **Walking stride & weapon rig:** Added Phaser-free `src/combat/locomotion.ts` (+ tests), camping backpacks and clean shoulder caps on `male.svg`/`female.svg`, articulated walking legs for warriors, stepping feet & swagger for evil ingredients, shoulder-pivoted gripping katana arm (with foreground gloved fist over the hilt), enemy claw grips, backpack-strapped skewer inside `pose`, and pooled footstep dust + parry sparks.
- **Higher parry payouts & clickable score distribution:** Boosted parry base/reflex/finisher/streak rewards in `SCORING`, split combat scoring into `parryPoints`/`killPoints`/`skewerPoints`/`specialPoints`, persisted `distribution` in `LeaderboardService.ts`, replaced `LeaderboardScene`'s global click-to-start listener with explicit `PLAY AGAIN` / `HOME` buttons, and added an interactive Score Distribution modal with proportion bars when clicking any ranked player row.
