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
import {
  createBotAIState,
  resetBotAI,
  stepBotController,
} from "./sim/botController.ts";
import {
  createMatchFlow,
  startMatchCountdown,
  stepMatchFlow,
  triggerMatchKO,
} from "./sim/matchFlow.ts";
import { HudController } from "./ui/hudController.ts";
import { ScreenController } from "./ui/screens.ts";
import "./ui/hud.css";
import "./ui/screens.css";

const overlayEL = document.getElementById("debug-overlay");
const events = new SimEventBus();
const state = createInitialState(events);
new HudController(events);

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const input = new InputController(canvas);

const PLAYER_SPAWN = { x: 0, y: 1.2, z: -8 };
const BOT_SPAWN = { x: 0, y: 1.2, z: 8 };
const CAPSULE_HALF_HEIGHT = 1; // capsule height is 2 => half-height is 1

function hideMeshHierarchy(rootMesh: {
  isVisible: boolean;
  getChildMeshes: () => Array<{ isVisible: boolean }>;
}) {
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
  character.mesh.position.set(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  character.controller.setPosition(character.mesh.position);

  const playerFighter = createFighter("player_1", "player", { ...PLAYER_SPAWN }, 0);
  const yujiRig = createYujiVisual(scene, "yuji_player", "player");

  // Second Yuji (bot) on opposite side of arena with its own physics capsule
  const botCharacter = createArenaCharacter(scene);
  hideMeshHierarchy(botCharacter.mesh);
  botCharacter.mesh.position.set(BOT_SPAWN.x, BOT_SPAWN.y, BOT_SPAWN.z);
  botCharacter.controller.setPosition(botCharacter.mesh.position);

  const botFighter = createFighter("bot_fighter", "bot", { ...BOT_SPAWN }, Math.PI);
  const botRig = createYujiVisual(scene, "yuji_bot", "bot");
  const botAI = createBotAIState({ x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z });

  const matchFlow = createMatchFlow(90);

  function resetFighter(f: FighterSimData, spawn: { x: number; y: number; z: number }, yaw: number) {
    f.hp = f.maxHp;
    f.state = "Idle";
    f.attackStep = 0;
    f.attackTimer = 0;
    f.hasHitThisSwing = false;
    f.queuedNextHit = false;
    f.hitstunTimer = 0;
    f.hitFlashTimer = 0;
    f.pendingKnockback = { x: 0, z: 0 };
    f.pos = { ...spawn };
    f.yaw = yaw;
  }

  function resetMatch(toPhase: "Title" | "Countdown") {
    resetFighter(playerFighter, PLAYER_SPAWN, 0);
    resetFighter(botFighter, BOT_SPAWN, Math.PI);

    character.mesh.position.set(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
    character.controller.setPosition(character.mesh.position);
    character.velocity.set(0, 0, 0);

    botCharacter.mesh.position.set(BOT_SPAWN.x, BOT_SPAWN.y, BOT_SPAWN.z);
    botCharacter.controller.setPosition(botCharacter.mesh.position);
    botCharacter.velocity.set(0, 0, 0);

    resetBotAI(botAI, { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z });

    state.stamina.current = state.stamina.max;
    state.stamina.regenCooldownRemaining = 0;
    state.stamina.guardBroken = false;
    state.stamina.guardBreakRemaining = 0;

    state.player.pos.x = PLAYER_SPAWN.x;
    state.player.pos.y = PLAYER_SPAWN.y;
    state.player.pos.z = PLAYER_SPAWN.z;
    state.player.yaw = 0;

    events.emit("hpChanged", { hp: playerFighter.hp, maxHp: playerFighter.maxHp });
    events.emit("botHpChanged", { botHp: botFighter.hp, botMaxHp: botFighter.maxHp });
    events.emit("staminaChanged", {
      stamina: state.stamina.current,
      maxStamina: state.stamina.max,
      guardBroken: false,
    });
    events.emit("timerChanged", { remainingSec: matchFlow.matchDurationSec });

    if (toPhase === "Countdown") {
      startMatchCountdown(matchFlow);
      canvas.requestPointerLock?.();
    } else {
      matchFlow.phase = "Title";
      matchFlow.banner = "NONE";
      matchFlow.outcome = null;
      matchFlow.koWinnerTeam = null;
      matchFlow.timeRemainingSec = matchFlow.matchDurationSec;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }

  const screens = new ScreenController({
    onPlay: () => resetMatch("Countdown"),
    onRematch: () => resetMatch("Countdown"),
    onMainMenu: () => resetMatch("Title"),
  });

  events.on("ko", ({ team }) => {
    triggerMatchKO(matchFlow, team);
  });

  // Sync initial positions & HUD values
  state.player.pos.x = character.mesh.position.x;
  state.player.pos.y = character.mesh.position.y;
  state.player.pos.z = character.mesh.position.z;

  events.emit("hpChanged", { hp: playerFighter.hp, maxHp: playerFighter.maxHp });
  events.emit("botHpChanged", { botHp: botFighter.hp, botMaxHp: botFighter.maxHp });
  events.emit("timerChanged", { remainingSec: matchFlow.timeRemainingSec });

  syncYujiToCapsule(
    yujiRig,
    character.mesh.position,
    CAPSULE_HALF_HEIGHT,
    playerFighter.yaw,
    playerFighter.state === "KO"
  );
  syncYujiToCapsule(
    botRig,
    botCharacter.mesh.position,
    CAPSULE_HALF_HEIGHT,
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

    const prevTimeSec = Math.ceil(matchFlow.timeRemainingSec);
    const flowStep = stepMatchFlow(matchFlow, dt, playerFighter.hp, botFighter.hp);
    const curTimeSec = Math.ceil(matchFlow.timeRemainingSec);

    if (prevTimeSec !== curTimeSec || matchFlow.phase === "Fight") {
      events.emit("timerChanged", { remainingSec: matchFlow.timeRemainingSec });
    }

    if (flowStep.enteredResults && document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    // Camera look can still update in-game; gameplay actions only occur during Fight
    const isFighting = flowStep.canAct && matchFlow.phase === "Fight";
    const activeCommand = isFighting
      ? command
      : {
          ...command,
          moveX: 0,
          moveZ: 0,
          sprint: false,
          jumpPressed: false,
          dashPressed: false,
          blockHeld: false,
          attackPressed: false,
          skillPressed: null,
          awakenPressed: false,
          domainPressed: false,
        };

    // Step pure sim (camera orbit, stamina, cooldowns & command tracking)
    stepSimulation(state, dt, activeCommand, events);

    // Bot produces per-tick command only during active Fight
    const botCommand = stepBotController(
      totalTicks,
      dt,
      botAI,
      botFighter,
      playerFighter,
      isFighting
    );

    // Trigger M1 combos for player & bot
    if (isFighting) {
      const m1Pressed = Boolean(
        (activeCommand as { m1Pressed?: boolean }).m1Pressed ||
          activeCommand.m1Pressed ||
          (snapshot as { m1JustPressed?: boolean }).m1JustPressed
      );
      if (m1Pressed) {
        tryTriggerM1(playerFighter);
      }

      if (botCommand.m1Pressed) {
        tryTriggerM1(botFighter);
      }
    }

    // Step combat timers & hitstun
    stepFighterCombat(playerFighter, dt);
    stepFighterCombat(botFighter, dt);

    // Active M1 hit checks (once per punch)
    if (isFighting) {
      const playerHit = checkM1Hit(playerFighter, botFighter);
      if (playerHit) {
        events.emit("botHpChanged", {
          botHp: playerHit.targetHp,
          botMaxHp: playerHit.targerMaxHp,
        });
        if (playerHit.ko) {
          events.emit("ko", {
            winnerId: playerFighter.id,
            loserId: botFighter.id,
            team: botFighter.team,
          });
        }
      }

      const botHit = checkM1Hit(botFighter, playerFighter);
      if (botHit) {
        events.emit("hpChanged", {
          hp: botHit.targetHp,
          maxHp: botHit.targerMaxHp,
        });
        if (botHit.ko) {
          events.emit("ko", {
            winnerId: botFighter.id,
            loserId: playerFighter.id,
            team: playerFighter.team,
          });
        }
      }
    }

    // Player movement & M1 lunge
    const canMovePlayer =
      isFighting &&
      playerFighter.state !== "KO" &&
      playerFighter.state !== "Hitstun" &&
      playerFighter.state !== "Attacking";

    let moveX = canMovePlayer ? activeCommand.moveX : 0;
    let moveZ = canMovePlayer ? activeCommand.moveZ : 0;
    let jumpPressed = canMovePlayer ? Boolean(activeCommand.jumpPressed) : false;

    if (isFighting && playerFighter.state === "Attacking" && playerFighter.attackStep > 0) {
      const move = M1_COMBO[playerFighter.attackStep - 1];
      if (playerFighter.attackTimer < move.startupSec) {
        const lungeScale = playerFighter.attackStep === 3 ? 1.25 : 0.75;
        moveX = Math.sin(playerFighter.yaw) * lungeScale;
        moveZ = Math.cos(playerFighter.yaw) * lungeScale;
      }
    }

    // Bot movement & M1 lunge
    const canMoveBot =
      isFighting &&
      botFighter.state !== "KO" &&
      botFighter.state !== "Hitstun" &&
      botFighter.state !== "Attacking";

    let botMoveX = canMoveBot ? botCommand.moveX : 0;
    let botMoveZ = canMoveBot ? botCommand.moveZ : 0;

    if (isFighting && botFighter.state === "Attacking" && botFighter.attackStep > 0) {
      const move = M1_COMBO[botFighter.attackStep - 1];
      if (botFighter.attackTimer < move.startupSec) {
        const lungeScale = botFighter.attackStep === 3 ? 1.15 : 0.65;
        botMoveX = Math.sin(botFighter.yaw) * lungeScale;
        botMoveZ = Math.cos(botFighter.yaw) * lungeScale;
      }
    }

    // Apply knockback impulses onto capsules
    for (const [f, charCtrl] of [
      [playerFighter, character],
      [botFighter, botCharacter],
    ] as const) {
      if (Math.abs(f.pendingKnockback.x) > 0.01 || Math.abs(f.pendingKnockback.z) > 0.01) {
        charCtrl.velocity.x += f.pendingKnockback.x;
        charCtrl.velocity.z += f.pendingKnockback.z;
        f.pendingKnockback.x *= Math.pow(0.05, dt);
        f.pendingKnockback.z *= Math.pow(0.05, dt);
        if (Math.hypot(f.pendingKnockback.x, f.pendingKnockback.z) < 0.05) {
          f.pendingKnockback.x = 0;
          f.pendingKnockback.z = 0;
        }
      }
    }

    // Step Havok character controllers
    character.update(
      dt,
      {
        ...activeCommand,
        moveX,
        moveZ,
        jumpPressed,
        sprint: canMovePlayer ? activeCommand.sprint : false,
      },
      state.camera.yaw
    );

    // Bot moves directly in world XZ (yaw = 0 in bot controller space)
    botCharacter.update(
      dt,
      {
        ...activeCommand,
        moveX: botMoveX,
        moveZ: botMoveZ,
        jumpPressed: false,
        sprint: false,
      },
      0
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

    if (
      playerFighter.state !== "Attacking" &&
      playerFighter.state !== "Hitstun" &&
      playerFighter.state !== "KO"
    ) {
      playerFighter.state = Math.hypot(moveX, moveZ) > 0.01 ? "Moving" : "Idle";
    }

    if (
      botFighter.state !== "Attacking" &&
      botFighter.state !== "Hitstun" &&
      botFighter.state !== "KO"
    ) {
      botFighter.state = Math.hypot(botMoveX, botMoveZ) > 0.01 ? "Moving" : "Idle";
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

    // 2. Sync DOM screens & banners
    screens.sync(matchFlow.phase, matchFlow.banner, matchFlow.outcome);

    // 3. Sync Yuji visual rigs to physics capsules, animate punches & hit flash
    syncYujiToCapsule(
      yujiRig,
      character.mesh.position,
      CAPSULE_HALF_HEIGHT,
      playerFighter.yaw,
      playerFighter.state === "KO"
    );
    syncYujiToCapsule(
      botRig,
      botCharacter.mesh.position,
      CAPSULE_HALF_HEIGHT,
      botFighter.yaw,
      botFighter.state === "KO"
    );

    animatePunchArm(yujiRig, playerFighter);
    animatePunchArm(botRig, botFighter);

    yujiRig.setHitFlash(playerFighter.hitFlashTimer > 0);
    botRig.setHitFlash(botFighter.hitFlashTimer > 0);

    followCam.update(frameTime, state, character.mesh.position);
    scene.render();

    // 4. Measure FPS cleanly over 1-second windows
    framesThisSecond++;
    fpsTimer += frameTime;
    if (fpsTimer >= 1.0) {
      measuredFps = Math.round(framesThisSecond / fpsTimer);
      framesThisSecond = 0;
      fpsTimer = 0;
    }

    // 5. Update DOM debug overlay
    const { totalTicks, tps } = simLoop.getStats();
    if (overlayEL) {
      overlayEL.textContent = `Ticks: ${totalTicks} | TPS: ${tps}/s | FPS: ${measuredFps} | ${matchFlow.phase} | P: ${playerFighter.hp} | Bot: ${botFighter.hp}`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);

  window.addEventListener("resize", () => {
    engine.resize();
  });
}

start();
