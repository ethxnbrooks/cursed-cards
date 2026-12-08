import {
  ArcRotateCamera,
  Color4,
  Engine,
  HemisphericLight,
  MeshBuilder,
  Scene,
  Vector3,
} from "@babylonjs/core";
import { createSimLoop } from "./sim/loop.ts";
import { createInitialState, stepSimulation } from "./sim/state.ts";
import { InputController } from "./sim/input/inputController.ts";
import { buildPlayerCommand } from "./sim/command.ts";

const overlayEL = document.getElementById("debug-overlay");
const state = createInitialState();

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const input = new InputController(canvas);
const engine = new Engine(canvas, true);

const simLoop = createSimLoop((dt: number, totalTicks: number) => {
  const snapshot = input.consumeTickSnapshot();
  const command = buildPlayerCommand(totalTicks, snapshot);
  stepSimulation(state, dt, command);
});

const createScene = () => {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.08, 0.06, 0.14, 1);

  const camera = new ArcRotateCamera(
    "camera",
    -Math.PI / 2,
    Math.PI / 3,
    8,
    Vector3.Zero(),
    scene
  );
  camera.attachControl(canvas, true);

  const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  MeshBuilder.CreateGround("ground", { width: 10, height: 10 }, scene);

  const box = MeshBuilder.CreateBox("box", { size: 1 }, scene);
  box.position.y = 0.5;

  return scene;
};

const scene = createScene();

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

  // 2. Render scene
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
  const cmd = state.lastCommand;
  const locked = document.pointerLockElement === canvas;

  if (overlayEL) {
    overlayEL.textContent = cmd
      ? `Ticks: ${totalTicks} | TPS: ${tps}/s | FPS: ${measuredFps} | Lock: ${locked ? "ON" : "OFF"} | Move:(${cmd.moveX},${cmd.moveZ})`
      : `Ticks: ${totalTicks} | TPS: ${tps}/s | FPS: ${measuredFps} | Lock: ${locked ? "ON" : "OFF"}`;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener("resize", () => {
  engine.resize();
});