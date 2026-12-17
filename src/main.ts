// src/main.ts
import {
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Scene,
  Vector3,
} from "@babylonjs/core";
import { buildGreyboxArena } from "./game/arena.ts";
import { createArenaCharacter, initHavokPhysics } from "./game/characterController.ts";
import { createThirdPersonCamera } from "./game/thirdPersonCamera.ts";
import { createYujiVisual, syncYujiToCapsule } from "./render/yujiMesh.ts";
import { InputController } from "./sim/input/inputController.ts";
import { buildPlayerCommand } from "./sim/command.ts";
import { createSimLoop } from "./sim/loop.ts";
import { createInitialState, stepSimulation } from "./sim/state.ts";
import { SimEventBus } from "./sim/events.ts";
import { HudController } from "./ui/hudController.ts";
import "./ui/hud.css";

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

  // Physics stays on the capsule; hide the raw capsule visual once Yuji is mounted
  const character = createArenaCharacter(scene);
  character.mesh.isVisible = false;
  character.mesh.getChildMeshes().forEach((child) => {
    child.isVisible = false;
  });

  const yujiRig = createYujiVisual(scene, "yuji");
  // Capsule height is 2 => half-height is 1
  const capsuleHalfHeight = 1;

  state.player.pos.x = character.mesh.position.x;
  state.player.pos.y = character.mesh.position.y;
  state.player.pos.z = character.mesh.position.z;
  syncYujiToCapsule(yujiRig, character.mesh.position, capsuleHalfHeight, character.mesh.rotation.y);

  const followCam = createThirdPersonCamera(scene, state, character.mesh.position);

  const hemiLight = new HemisphericLight("hemiLight", new Vector3(0, 1, 0), scene);
  hemiLight.intensity = 0.75;

  const dirLight = new DirectionalLight("dirLight", new Vector3(-0.5, -1, -0.6), scene);
  dirLight.position = new Vector3(12, 20, 12);
  dirLight.intensity = 0.85;

  const simLoop = createSimLoop((dt: number, totalTicks: number) => {
    const snapshot = input.consumeTickSnapshot();
    const command = buildPlayerCommand(totalTicks, snapshot);

    // Step pure sim (camera orbit, stamina, cooldowns & command tracking)
    stepSimulation(state, dt, command, events);

    // Step Havok character controller & sync sim player position
    character.update(dt, command, state.camera.yaw);
    state.player.pos.x = character.mesh.position.x;
    state.player.pos.y = character.mesh.position.y;
    state.player.pos.z = character.mesh.position.z;
  });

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

    // 2. Sync Yuji visual rig to physics capsule, update camera & render scene
    syncYujiToCapsule(
      yujiRig,
      character.mesh.position,
      capsuleHalfHeight,
      character.mesh.rotation.y
    );
    followCam.update(frameTime, state, character.mesh.position);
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
