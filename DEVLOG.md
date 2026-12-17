# Devlog

## Day 1 (Dec 7, 2026) — Setup, Rename, First Deploy & Figma

- Set up repo branch protectionn, labels, milestones, and initial issue board.
- Created baseline project documentation (`README.md`, `DEVLOG.md`, `docs/GDD.md`, `docs/CREDITS.md`, `IDEAS.md`).
- Scaffolded Vite + TS (`chore/project-setup`), installed Babylon + Havok + Vitest + ESLint + Prettier, set up the `§9.2` folders with `.gitkeep`, got the starter Babylon scene (`feat/hello-arena`) running, and deployed to Vercel.

### Figma Setup – Cursed Cards UI & Cards

![Figma Style Guide and Screens Setup](docs/design/style-guide.png)

Created the `Cursed Cards – UI & Cards` file in Figma with pages: `Style Guide`, `Cards`, and `Screens`.
Sset up a 6-color Jujutsu Kaisen palette (`#120E1A`, `#1E172E`, `#7C3AED`, `#E11D48`, `#D97706`, `#F4EFEA`), two Google Fonts (`Cinzel` and `Inter`), and grade colors from `G4` to `Special`.
Added two `Shift+S` sections (`Menus` and `HUD`) on the `Screens` page to keep menu and gameplay UI apart.
You can check out the design over at (https://www.figma.com/design/cLSYbBVh31j9KZ6uvturyb/Cursed-Cards-%E2%80%93-UI---Cards?node-id=0-1&t=hQCVakwazvBJrw8J-1)

## Day 2 (Dec 8 - 9, 2026) — Game Loop, Input Commands & Moving Capsule

- **Block A (`feat/game-loop`):** Built a fixed 60 Hz sim accumulator loop with frame-time clamping in `sim/` (zero Babylon imports in `sim/`), added a DOM debug overlay showing tick count + `TPS` + `FPS`, and checked that `TPS` stays at 60/s even under Chrome DevTools **4× CPU slowdown**. Committed.
- **Block B (`feat/input-actions`):** Made the action map (`Move`, `Sprint`, `Jump`, `Dash`, `Block`, `M1`, `Skill1–4`, `Awaken`, `Domain`), added pointer lock on canvas click (`Esc` releases it), and had controllers output a command object every sim tick so game/sim code only asks about actions. Committed.
- **Block C (`feat/moving-capsule`):** Capsule player moves with WASD relative to the camera direction with a mouse-orbiting follow camera so `W` always moves away from the camera. Opened PRs.

## Wed 9 - 10 Dec (E1) — Character Controller, Greybox Arena & HUD Sketch

- **Physics & Greybox Arena (`feat/character-controller`):**
  - Hooked up Babylon Physics V2 + Havok (WASM) with gravity, ground check, and free jump (`Space`).
  - Built the 40×40 m greybox arena (floor, boundary walls, and 4 pillars) so you cant escape the arena or fall through the floor.
  - Committed, pushed, and verified Havok loads on the **Vercel Preview**, not just locally.
- **Figma HUD Sketch (`Screens → HUD`):** Sketched out the HUD on `Screens → HUD` (HP 200, stamina, CE, 4 skill slots, Awaken/Domain prompts, bot HP, timer).

## Dev Break (Fri 11 - 14 Decc)

- No work was done over the weekeend.

## Thu 10 - 15 Dec (E2) — Stamina + HUD

- **Stamina (`feat/stamina-system`, issue #1):**
  - Wrote the stamina rules in the GDD (max 100, sprint drain/s, dash chunk cost, block drain while held + per blocked hit, ~1s regen delay after idle, at 0 no sprint/dash and block = guard break).
  - Built it purely in `sim/fighter/` (no Babylon imports) plus Dash (`Q`) burst and an i-frame flag.
  - Ran Vitest tests (drain, regen delay, dash refused when too low, clamped between 0 and max) — 0 errors, committed.
- **HUD (`feat/hud-v0`):**
  - Built the DOM HUD from the Figma sketch (HP 200, stamina, CE bar, 4 skill slots with cooldown circles, bot HP, timer) driven by sim events (`hpChanged`, `staminaChanged`, `ceChanged`, `cooldownChanged`, etc.).
  - Ran into a small error, fixed it, and committed.

## Wed 16 Dec (E2) — Stamina, HUD & Third-Person Camera (Checkpoint 1)

- **Stamina (`feat/stamina-system`, issue #1):**
  - Added stamina rules in the GDD (max 100, sprint drain/s, dash chunk cost, block drain while held + per blocked hit, ~1s regen delay after idle, at 0 no sprint/dash and block = guard break).
  - Built pure stamina & dash (`Q` burst + i-frame flag) logic in `sim/fighter/` with zero Babylon imports, and verified with Vitest tests (0 errors).
- **HUD (`feat/hud-v0`):**
  - Built the DOM HUD from the Figma sketch (HP 200, stamina, CE bar, 4 skill slots with cooldown circles, bot HP, timer) driven by sim events (`hpChanged`, `staminaChanged`, `ceChanged`, `cooldownChanged`, etc.).
- **Third-Person Camera (`feat/third-person-camera`):**
  - Added smooth follow (`lerp`) and wall/pillar collision so the camera doesn't clip out of bounds, plus `sensitivity` and `invertY` controls.
  - Verified running, sprinting, dashing, jumping, and the stamina bar on the live link for **Checkpoint 1**, closed `v0.1 Movement`, and pushed/PR'd the branch.

## Wed 16 – Thu 17 Dec (2026) — Low-Poly Yuji Rig

- **Fighter Looks, Part 1 (`render/yujiMesh.ts`):**
  - Built Yuji from Babylon.js primitives (sphere head `Ø0.78m`, boxy torso `0.64×0.82m`, cylinder collar + back hood, ring of spiky `#E11D48` hair cones, arms/legs, and red shoes) using flat-shaded materials from the Style Guide palette.
  - Parented every part under a root `TransformNode` with separate arm/leg pivots so limbs are ready to animate later, and swapped it in visually while keeping all Havok physics and collisions on the capsule collider.
  - Updated camera raycasts to ignore `yuji_` child meshes and added a `DirectionalLight` + `HemisphericLight` combo so the low-poly planes read cleanly on an 8GB laptop.
  - Tested running, sprinting, dashing, jumping, and orbiting in Chrome — everything moves together cleanly, committed.

## Thu 17 Dec (2026) — Combat Core (`feat/combat-core`)

- **Fighter Basics & Second Yuji:**
  - Gave each fighter its own HP (`200`), max HP, `ATK`, `DEF`, team (`player` / `bot`), and minimal states (`Idle`, `Moving`, `Attacking`, `Hitstun`, `KO`), sketching allowed transitions on paper so `Hitstun` cant attack and `KO` blocks actions.
  - Spawned a second Yuji rig with darker/red-tinted colours across the arena as a stationary training dummy with its own physics capsule so both fighters collide cleanly without walking through each other.
- **3-Hit M1 Punch Combo (Left Click):**
  - Stored data for hits 1, 2, and 3 (`damage`, `startup`, `active`, `recovery`, `reach`, plus stronger knockback on hit 3) and added a once-per-punch hit guard so each swing only deals damage once instead of every tick.
  - Added combo-window chaining when clicking near the end of a punch, returning to `Idle` after hit 3 or when timing runs out, with a small forward lunge and arm swing visual.
- **Damage, Hitstun, Knockback & KO:**
  - Wired the `Base × ATK ÷ (ATK + DEF) × 2` damage formula, clamped HP at `0`, applied hitstun + knockback push (heavier on the 3rd hit), added a brief bright hit-flash, and triggered a `KO` event when HP reaches `0`.
- **HUD Wiring & Mini-Ritual:**
  - Connected HP changes to the existing HUD so punching the dummy drops the `BOT` HP bar and `x / 200` readout, pushed `feat/combat-core`, opened/merged the PR, and verified hitting and KO'ing the dummy on the live link.

## Thu 17 Dec (2026) — Bot, Match Flow & Title Screen (🎯 Lock-In Build)

- **Bot Controller (`feat/bot-match-flow`):**
  - Built a bot controller that outputs the same per-tick command shape as the keyboard/input layer and attached it to the second Yuji rig.
  - Added chase, attack combo pacing, back-off (after combos or low HP), facing toward the player, and a reaction delay so fights feel dynamic and beatable.
- **Match Flow (`Countdown` → `Fight` → `KO` → `Results`):**
  - Added `3 · 2 · 1 · FIGHT!` countdown where fighters cant move until `FIGHT!`, `K.O.` hold on knockout, and match timer handling (`TIME!` on timeout with higher HP win or draw).
  - Built the Results screen (`YOU WIN` / `YOU LOSE` / `DRAW`) with **Rematch** (resetting both HPs to 200, stamina, timer, states, spawn positions, and bot AI) and **Main Menu** buttons, releasing pointer lock on Results.
- **Title Screen & Lock-In Check:**
  - Added the `CURSED CARDS` title screen (`A Jujutsu Kaisen fan fighter`), controls list, and **Play** button to hide the screen, lock pointer, and start countdown.
  - Ran the full `Title → Play → Countdown → Fight → KO → Results → Rematch → Main Menu` loop multiple times without reloading, merged the PR, and tested the live link in incognito (logged around ~1:38 PM).
