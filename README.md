# Cursed Cards — Jujutsu Kaisen Fan Game

**Work in Progress** — A fast-paced 3D Jujutsu Kaisen arena fighter in the browser where you move with camera-relative controls, chain 3-hit combos, and fight a bot inside a 40×40m arena.

**Live Link:** [https://cursed-card.vercel.app/](https://cursed-card.vercel.app/)

## Controls

- `WASD` — Move (always relative to where your camera is is facing)
- `Shift` — Sprint
- `Space` — Jump
- `Q` — Dash (with brief invulnerability frames)
- `Left Click` — 3-hit punch combo
- `Mouse` (or right-click drag) — Orbit camera around the the character
- `Esc` — Unlock mouse cursor

## What's Working Right Now

- Fixed 60 Hz simulation loop with Havok WASM physics, character controller, and a 40×40m greybox arena with boundary walls and pillars.
- Low-poly primitive Yuji fighter rig synced to a physics capsule, plus a a bot opponent.
- 3-hit punch combo with hitstun, knockback, and KO states.
- Full match loop (`Title → Countdown → Fight → KO / Time → Results → Rematch / Main Menu`) and a live HUD for HP, stamina, cursed energy, cooldowns, bot HP, and the timer.

## Design & Docs

- **Figma (UI & Cards):** [Cursed Cards – UI & Cards](https://www.figma.com/design/cLSYbBVh31j9KZ6uvturyb/Cursed-Cards-%E2%80%93-UI---Cards?node-id=0-1&t=hQCVakwazvBJrw8J-1)
- **Game Design Doc:** `docs/GDD.md`
- **Devlog:** `DEVLOG.md`

**NOTE:** AI was used in this project for research and educational purposes + debugging errors and issues only!!

> **Fan Disclaimer:** Jujutsu Kaisen © Gege Akutami / Shueisha / MAPPA – fan project, not affiliated.
