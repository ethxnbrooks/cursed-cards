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
import {
  createYujiVisual,
  syncYujiToCapsule,
  type YujiVisualRig,
} from "./render/yujiMesh.ts";
import { InputController } from "./sim/input/inputController.ts";
import { buildPlayerCommand } from "./sim/command.ts";
import { createSimLoop } from "./sim/loop.ts";
import { createInitialState, stepSimulation } from "./sim/state.ts";
import { SimEventBus } from "./sim/events.ts";
import {
  checkM1Hit,
  createFighter,
  M1_COMBO,
  stepFighterCombat,
  tryTriggerM1,
  type FighterSimData,
} from "./sim/fighter/combat.ts";
import { HudController } from "./ui/hudController.ts";
import "./ui/hud.css";

const overlayEL = document.getElementById("debug-overlay");
const events = new SimEventBus();
const state = createInitialState(events);
new HudController(events);

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const input = new InputController(canvas);

function hideMeshHierarchy(rootMesh: { isVisible: boolean; getChildMeshes: () => Array<{ isVisible: boolean }> }) {
  rootMesh.isVisible = false;
  rootMesh.getChildMeshes().forEach((child) => {
    child.isVisible = false;
  });
}

function animatePunchArm(rig: YujiVisualRig, fighter: FighterSimData) {
  rig.rightArmPivot.rotation.x = 0;
  rig.leftArmPivot.rotation.x = 0;

  if (fighter.state !== "Attacking" || fighter.attackStep === 0) return;

  const move = M1_COMBO[fighter.attackStep - 1];
  const activeEnd = move.startupSec + move.activeSec;
  const isActive =
    fighter.attackTimer >= move.startupSec && fighter.attackTimer <= activeEnd;
  const swingAngle = isActive ? -1.45 : -0.45;

  if (fighter.attackStep === 2) {
    rig.leftArmPivot.rotation.x = swingAngle;
  } else {
    rig.rightArmPivot.rotation.x = swingAngle;
  }
}

async function start() {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.08, 0.06, 0.14, 1);

  await initHavokPhysics(scene);
  buildGreyboxArena(scene);

  // Player physics capsule + Yuji visual
  const character = createArenaCharacter(scene);
  hideMeshHierarchy(character.mesh);
  character.mesh.position.set(0, 1.2, -8);
  character.controller.setPosition(character.mesh.position);

  const playerFighter = createFighter("player_1", "player", {
    x: character.mesh.position.x,
    y: character.mesh.position.y,
    z: character.mesh.position.z,
  });

  const yujiRig = createYujiVisual(scene, "yuji_player", "player");
  const capsuleHalfHeight = 1; // capsule height is 2 => half-height is 1

  // Second Yuji (training dummy) on opposite side of arena with its own physics capsule
  const botCharacter = createArenaCharacter(scene);
  hideMeshHierarchy(botCharacter.mesh);
  botCharacter.mesh.position.set(0, 1.2, 8);
  botCharacter.controller.setPosition(botCharacter.mesh.position);

  const botFighter = createFighter(
    "bot_dummy",
    "bot",
    {
      x: botCharacter.mesh.position.x,
      y: botCharacter.mesh.position.y,
      z: botCharacter.mesh.position.z,
    },
    Math.PI
  );

  const botRig = createYujiVisual(scene, "yuji_bot", "bot");

  // Sync initial positions & HUD HP values
  state.player.pos.x = character.mesh.position.x;
  state.player.pos.y = character.mesh.position.y;
  state.player.pos.z = character.mesh.position.z;

  events.emit("hpChanged", { hp: playerFighter.hp, maxHp: playerFighter.maxHp });
  events.emit("botHpChanged", { botHp: botFighter.hp, botMaxHp: botFighter.maxHp });

  syncYujiToCapsule(
    yujiRig,
    character.mesh.position,
    capsuleHalfHeight,
    playerFighter.yaw,
    playerFighter.state === "KO"
  );
  syncYujiToCapsule(
    botRig,
    botCharacter.mesh.position,
    capsuleHalfHeight,
    botFighter.yaw,
    botFighter.state === "KO"
  );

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

    // Left-click / M1 combo input
    const m1Pressed = Boolean(
      (command as { m1Pressed?: boolean }).m1Pressed ||
        (snapshot as { m1JustPressed?: boolean }).m1JustPressed
    );
    if (m1Pressed) {
      tryTriggerM1(playerFighter);
    }

    // Step combat timers & hitstun
    stepFighterCombat(playerFighter, dt);
    stepFighterCombat(botFighter, dt);

    // Active M1 hit check against dummy (once per punch)
    const result = checkM1Hit(playerFighter, botFighter);
    if (result) {
      events.emit("botHpChanged", {
        botHp: result.targetHp,
        botMaxHp: result.targerMaxHp,
      });

      if (result.ko) {
        events.emit("ko", {
          winnerId: playerFighter.id,
          loserId: botFighter.id,
          team: botFighter.team,
        });
      }
    }

    // Build movement command for player (blocked during Hitstun or KO; slight lunge during M1 startup)
    const canMovePlayer =
      playerFighter.state !== "KO" &&
      playerFighter.state !== "Hitstun" &&
      playerFighter.state !== "Attacking";

    let moveX = canMovePlayer ? command.moveX : 0;
    let moveZ = canMovePlayer ? command.moveZ : 0;
    let jumpPressed = canMovePlayer ? Boolean(command.jumpPressed) : false;

    if (playerFighter.state === "Attacking" && playerFighter.attackStep > 0) {
      const move = M1_COMBO[playerFighter.attackStep - 1];
      if (playerFighter.attackTimer < move.startupSec) {
        const lungeScale = playerFighter.attackStep === 3 ? 1.25 : 0.75;
        moveX = Math.sin(playerFighter.yaw) * lungeScale;
        moveZ = Math.cos(playerFighter.yaw) * lungeScale;
      }
    }

    // Apply knockback impulse onto bot capsule velocity if hit
    if (
      Math.abs(botFighter.pendingKnockback.x) > 0.01 ||
      Math.abs(botFighter.pendingKnockback.z) > 0.01
    ) {
      botCharacter.velocity.x += botFighter.pendingKnockback.x;
      botCharacter.velocity.z += botFighter.pendingKnockback.z;
      botFighter.pendingKnockback.x *= Math.pow(0.05, dt);
      botFighter.pendingKnockback.z *= Math.pow(0.05, dt);
      if (
        Math.hypot(botFighter.pendingKnockback.x, botFighter.pendingKnockback.z) < 0.05
      ) {
        botFighter.pendingKnockback.x = 0;
        botFighter.pendingKnockback.z = 0;
      }
    }

    // Step Havok character controllers (both capsules collide with each other & arena)
    character.update(
      dt,
      {
        ...command,
        moveX,
        moveZ,
        jumpPressed,
        sprint: canMovePlayer ? command.sprint : false,
      },
      state.camera.yaw
    );

    botCharacter.update(
      dt,
      {
        ...command,
        moveX: 0,
        moveZ: 0,
        jumpPressed: false,
        sprint: false,
      },
      Math.PI
    );

    // Sync fighter positions & facing
    playerFighter.pos.x = character.mesh.position.x;
    playerFighter.pos.y = character.mesh.position.y;
    playerFighter.pos.z = character.mesh.position.z;
    if (canMovePlayer && Math.hypot(moveX, moveZ) > 0.01) {
      playerFighter.yaw = Math.atan2(
        Math.sin(state.camera.yaw) * moveZ + Math.cos(state.camera.yaw) * moveX,
        Math.cos(state.camera.yaw) * moveZ - Math.sin(state.camera.yaw) * moveX
      );
    }

    botFighter.pos.x = botCharacter.mesh.position.x;
    botFighter.pos.y = botCharacter.mesh.position.y;
    botFighter.pos.z = botCharacter.mesh.position.z;

    if (playerFighter.state !== "Attacking" && playerFighter.state !== "Hitstun" && playerFighter.state !== "KO") {
      playerFighter.state = Math.hypot(moveX, moveZ) > 0.01 ? "Moving" : "Idle";
    }

    state.player.pos.x = playerFighter.pos.x;
    state.player.pos.y = playerFighter.pos.y;
    state.player.pos.z = playerFighter.pos.z;
    state.player.yaw = playerFighter.yaw;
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

    // 2. Sync Yuji visual rigs to physics capsules, animate punches & hit flash
    syncYujiToCapsule(
      yujiRig,
      character.mesh.position,
      capsuleHalfHeight,
      playerFighter.yaw,
      playerFighter.state === "KO"
    );
    syncYujiToCapsule(
      botRig,
      botCharacter.mesh.position,
      capsuleHalfHeight,
      botFighter.yaw,
      botFighter.state === "KO"
    );

    animatePunchArm(yujiRig, playerFighter);
    animatePunchArm(botRig, botFighter);

    yujiRig.setHitFlash(playerFighter.hitFlashTimer > 0);
    botRig.setHitFlash(botFighter.hitFlashTimer > 0);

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
      overlayEL.textContent = `Ticks: ${totalTicks} | TPS: ${tps}/s | FPS: ${measuredFps} | Bot HP: ${botFighter.hp}/${botFighter.maxHp} (${botFighter.state})`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);

  window.addEventListener("resize", () => {
    engine.resize();
  });
}

start();
