// src/game/characterController.ts
import HavokPhysics from "@babylonjs/havok";
import { MeshBuilder, Scene, Vector3 } from "@babylonjs/core";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import {
  CharacterSupportedState,
  PhysicsCharacterController,
} from "@babylonjs/core/Physics/v2/characterController";
import type { PlayerCommand } from "../sim/actions.ts";

export interface ArenaCharacter {
  mesh: ReturnType<typeof MeshBuilder.CreateCapsule>;
  controller: PhysicsCharacterController;
  velocity: Vector3;
  update: (dt: number, command: PlayerCommand, cameraYaw: number) => void;
}

export async function initHavokPhysics(scene: Scene): Promise<HavokPlugin> {
  // Initializes Havok WebAssembly module
  const havokInstance = await HavokPhysics();
  const plugin = new HavokPlugin(true, havokInstance);
  scene.enablePhysics(new Vector3(0, -9.81, 0), plugin);
  return plugin;
}

export function createArenaCharacter(scene: Scene): ArenaCharacter {
  const height = 2;
  const radius = 0.5;
  const spawnPos = new Vector3(0, 2, 0);

  const mesh = MeshBuilder.CreateCapsule("player", { height, radius }, scene);
  mesh.position.copyFrom(spawnPos);

  const nose = MeshBuilder.CreateBox("nose", { width: 0.25, height: 0.25, depth: 0.5 }, scene);
  nose.parent = mesh;
  nose.position.set(0, 0.35, 0.5);

  const controller = new PhysicsCharacterController(
    spawnPos,
    {
      capsuleHeight: height,
      capsuleRadius: radius,
    },
    scene
  );

  const velocity = Vector3.Zero();
  const gravity = new Vector3(0, -18, 0);
  const down = new Vector3(0, -1, 0);
  const moveSpeed = 6;
  const sprintMult = 1.6;
  const jumpSpeed = 8.5;

  function update(dt: number, command: PlayerCommand, cameraYaw: number) {
    // 1. Ground check via character controller support query
    const support = controller.checkSupport(dt, down);
    const isGrounded = support.supportedState === CharacterSupportedState.SUPPORTED;

    // 2. Camera-relative XZ movement:
    // W (moveZ = +1) moves away from camera (+sin(yaw), 0, +cos(yaw))
    // D (moveX = +1) moves right of camera (+cos(yaw), 0, -sin(yaw))
    const awayX = Math.sin(cameraYaw);
    const awayZ = Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    let dirX = awayX * command.moveZ + rightX * command.moveX;
    let dirZ = awayZ * command.moveZ + rightZ * command.moveX;
    const mag = Math.hypot(dirX, dirZ);

    const speed = moveSpeed * (command.sprint ? sprintMult : 1);
    if (mag > 0.0001) {
      dirX /= mag;
      dirZ /= mag;
      velocity.x = dirX * speed;
      velocity.z = dirZ * speed;
      mesh.rotation.y = Math.atan2(dirX, dirZ);
    } else {
      velocity.x = 0;
      velocity.z = 0;
    }

    // 3. Free jump (Space) + gravity
    if (isGrounded && velocity.y < 0) {
      velocity.y = 0;
    }

    if (command.jumpPressed && isGrounded) {
      velocity.y = jumpSpeed;
    }

    // Apply gravity when airborne
    if (!isGrounded || velocity.y > 0) {
      velocity.addInPlaceFromFloats(
        gravity.x * dt,
        gravity.y * dt,
        gravity.z * dt
      );
    }

    // 4. Integrate & resolve collisions against floor, walls, and pillars
    controller.setVelocity(velocity);
    controller.integrate(dt, support, Vector3.Zero());

    // Keep mesh synced with resolved character controller position
    mesh.position.copyFrom(controller.getPosition());
  }

  return { mesh, controller, velocity, update };
}
