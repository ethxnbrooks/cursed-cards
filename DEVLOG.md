# Devlog

## Day 1 (Dec 7, 2026)

- Set up repository branch protection, labels, milestones, and initial issue board.
- Created baseline project documentation (`README.md`, `DEVLOG.md`, `docs/GDD.md`, `docs/CREDITS.md`, `IDEAS.md`).

### Figma Setup – Cursed Cards UI & Cards

![Figma Style Guide and Screens Setup](docs/design/style-guide.png)

Created the `Cursed Cards – UI & Cards` file in Figma with the 3 free-tier pages: `Style Guide`, `Cards`, and `Screens`.
Set up a 6-color Jujutsu Kaisen palette (`#120E1A`, `#1E172E`, `#7C3AED`, `#E11D48`, `#D97706`, `#F4EFEA`), two Google Fonts (`Cinzel` and `Inter`), and grade colors from `G4` to `Special`.
Added two separate `Shift+S` sections (`Menus` and `HUD`) on the `Screens` page to keep menu and gameplay UI organized.
You can check out the design over at (https://www.figma.com/design/cLSYbBVh31j9KZ6uvturyb/Cursed-Cards-%E2%80%93-UI---Cards?node-id=0-1&t=hQCVakwazvBJrw8J-1)

## Day 2 Devlog — Game Loop, Input Commands & Camera-Relative Capsule

### Completed Today

**Block A (`feat/game-loop`):** Built a fixed 60 Hz simulation accumulator loop with frame-time clamping (`src/sim/loop.ts`), kept `sim/` free of `@babylonjs/*` imports, added a DOM debug overlay tracking total ticks, `TPS`, and `FPS`, and verified `TPS` stays steady at ~60/s under Chrome DevTools **4× CPU slowdown**.

- **Block B (`feat/input-actions`):** Defined an action map (`MoveForward/Backward/Left/Right`, `Sprint`, `Jump`, `Dash`, `Block`, `M1`, `Skill1–4`, `Awaken`, `Domain`), implemented pointer lock on canvas click (`Esc` to release) in `InputController`, and built per-tick `PlayerCommand` objects consumed by the simulation loop.
- **Block C (`feat/moving-capsule`):** Replaced the static test box with a player capsule mesh, implemented mouse-driven camera orbit (`yaw` and `pitch`) and camera-relative `WASD` movement so `W` always moves away from the camera, and synced `ArcRotateCamera` + mesh transforms from simulation state each frame.
