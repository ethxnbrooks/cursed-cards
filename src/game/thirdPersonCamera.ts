import {
    ArcRotateCamera,
    Mesh,
    Ray,
    Scene,
    Vector3,
} from "@babylonjs/core";
import type { SimState } from "../sim/state.ts";

export interface ThirdPersonCameraController {
    camera: ArcRotateCamera;
    update: (dt: number, sim: SimState, playerPos: Vector3) => void;
}

export function createThirdPersonCamera(
    scene: Scene,
    sim: SimState,
    playerPos: Vector3
): ThirdPersonCameraController {
    const initialTarget = new Vector3(
        playerPos.x,
        playerPos.y + sim.camera.heightOffset,
        playerPos.z
    );

    const camera = new ArcRotateCamera(
        "followCamera",
        -Math.PI / 2,
        Math.PI / 3,
        sim.camera.distance,
        initialTarget,
        scene
    );

    const smoothedTarget = initialTarget.clone();
    const smoothedCamPos = new Vector3(
        playerPos.x,
        playerPos.y + sim.camera.heightOffset + 2,
        playerPos.z - sim.camera.distance
    );

    const desiredCamPos = Vector3.Zero();
    const rayDir = Vector3.Zero();

    function isArenaObstacle(mesh: Mesh | null): boolean {
        if (!mesh) return false;
        if (mesh.name == "player" || mesh.name === "nose" || mesh.name === "arenaFloor") {
            return false;
        }
        return mesh.isPickable && mesh.isEnabled();
    }

    function update(dt: number, currentSim: SimState, currentPlayerPos: Vector3) {
        const desiredTarget = new Vector3(
            currentPlayerPos.x,
            currentPlayerPos.y + currentSim.camera.heightOffset,
            currentPlayerPos.z
        );

        const horizDist = Math.cos(currentSim.camera.pitch) * currentSim.camera.distance;
        const vertDist = Math.sin(currentSim.camera.pitch) * currentSim.camera.distance;

        desiredCamPos.set(
            currentPlayerPos.x - Math.sin(currentSim.camera.yaw) * horizDist,
            desiredTarget.y + vertDist,
            currentPlayerPos.z - Math.cos(currentSim.camera.yaw) * horizDist
         );

         const toCam = desiredCamPos.subtract(desiredTarget);
         const desiredDist = toCam.length();
         let finalCamPos = desiredCamPos.clone();

         if (desiredDist > 0.001) {
            rayDir.copyFrom(toCam).normalize();
            const ray = new Ray(desiredTarget, rayDir, desiredDist);
            const hit = scene.pickWithRay(ray, (mesh) => isArenaObstacle(mesh as Mesh));

            if (hit && hit.hit && hit.pickedPoint) {
                const safeDist = Math.max(0.6, hit.distance - 0.35);
                finalCamPos = desiredTarget.add(rayDir.scale(safeDist));
            }
         }

         const targetLerp = 1 - Math.exp(-16 * dt);
         const posLerp = 1 - Math.exp(-14 * dt);

         Vector3.LerpToRef(smoothedTarget, desiredTarget, targetLerp, smoothedTarget);
         Vector3.LerpToRef(smoothedCamPos, finalCamPos, posLerp, smoothedCamPos);

         camera.setTarget(smoothedTarget);
         camera.position.copyFrom(smoothedCamPos);
    }

    return { camera, update };
}