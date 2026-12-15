// src/main.ts
import {
  Color4,
  Engine,
  FreeCamera,
  HemisphericLight,
  Scene,
  Vector3,
} from "@babylonjs/core";
import { buildGreyboxArena } from "./game/arena.ts";
import { createArenaCharacter, initHavokPhysics } from "./game/characterController.ts";
import { InputController } from "./sim/input/inputController.ts";
import { buildPlayerCommand } from "./sim/command.ts";
import { createSimLoop } from "./sim/loop.ts";
import { createInitialState, stepSimulation, type SimState } from "./sim/state.ts";
import { SimEventBus } from "./sim/events.ts";
import { HudController } from "./ui/hudController.ts";
import "./ui/hud.css"

const overlayEL = document.getElementById("debug-overlay");
const events = new SimEventBus();
const state = createInitialState(events);
new HudController(events);

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const input = new InputController(canvas);

async function start() {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.08, 0.06, 0.14, 1);

  await initHavokPhysics(scene);
  buildGreyboxArena(scene);

  const character = createArenaCharacter(scene);
  state.player.pos.x = character.mesh.position.x;
  state.player.pos.y = character.mesh.position.y;
  state.player.pos.z = character.mesh.position.z;

  const camera = new FreeCamera("followCamera", new Vector3(0, 5, -8), scene);

  const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  const simLoop = createSimLoop((dt: number, totalTicks: number) => {
    const snapshot = input.consumeTickSnapshot();
    const command = buildPlayerCommand(totalTicks, snapshot);

    // Step pure sim (camera orbit & command tracking)
    stepSimulation(state, dt, command, events);

    // Step Havok character controller & sync sim player position
    character.update(dt, command, state.camera.yaw);
    state.player.pos.x = character.mesh.position.x;
    state.player.pos.y = character.mesh.position.y;
    state.player.pos.z = character.mesh.position.z;
  });

  function syncRenderFromState(sim: SimState) {
    const target = new Vector3(
      sim.player.pos.x,
      sim.player.pos.y + sim.camera.heightOffset,
      sim.player.pos.z
    );

    const horizDist = Math.cos(sim.camera.pitch) * sim.camera.distance;
    const vertDist = Math.sin(sim.camera.pitch) * sim.camera.distance;

    const camX = sim.player.pos.x - Math.sin(sim.camera.yaw) * horizDist;
    const camZ = sim.player.pos.z - Math.cos(sim.camera.yaw) * horizDist;
    const camY = target.y + vertDist;

    camera.position.set(camX, camY, camZ);
    camera.setTarget(target);
  }

  let lastTime = performance.now();
  let framesThisSecond = 0;
  let fpsTimer = 0;
  let measuredFps = 0;

  function frame() {
    const now = performance.now();
    const frameTime = Math.min((now - lastTime) / 1000, 0.25);
    lastTime = now;

    // 1. Step simulation at fixed 60 Hz
    simLoop.advance(frameTime);

    // 2. Render reads current sim state
    syncRenderFromState(state);
    scene.render();

    // 3. Measure FPS cleanly over 1-second windows
    framesThisSecond++;
    fpsTimer += frameTime;
    if (fpsTimer >= 1.0) {
      measuredFps = Math.round(framesThisSecond / fpsTimer);
      framesThisSecond = 0;
      fpsTimer = 0;
    }

    // 4. Update DOM debug overlay
    const { totalTicks, tps } = simLoop.getStats();
    if (overlayEL) {
      overlayEL.textContent = `Ticks: ${totalTicks} | TPS: ${tps}/s | FPS: ${measuredFps}`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);

  window.addEventListener("resize", () => {
    engine.resize();
  });
}

start();