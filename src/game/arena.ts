import { MeshBuilder, Scene } from "@babylonjs/core";
import { PhysicsAggregate, PhysicsShapeType } from "@babylonjs/core/Physics/v2";

export function buildGreyboxArena(scene: Scene): void {
  const arenaSize = 40;
  const halfSize = arenaSize / 2; // 20m
  const wallHeight = 5;
  const wallThickness = 1;

  // 1. 40x40m Floor (top surface at y = 0)
  const floor = MeshBuilder.CreateBox(
    "arenaFloor",
    { width: arenaSize, height: 1, depth: arenaSize },
    scene
  );
  floor.position.set(0, -0.5, 0);
  new PhysicsAggregate(floor, PhysicsShapeType.BOX, { mass: 0, friction: 0.8 }, scene);

  // 2. Four Boundary Walls around the 40x40m perimeter
  const walls = [
    { name: "wallNorth", w: arenaSize + wallThickness * 2, d: wallThickness, x: 0, z: halfSize + wallThickness / 2 },
    { name: "wallSouth", w: arenaSize + wallThickness * 2, d: wallThickness, x: 0, z: -halfSize - wallThickness / 2 },
    { name: "wallEast", w: wallThickness, d: arenaSize, x: halfSize + wallThickness / 2, z: 0 },
    { name: "wallWest", w: wallThickness, d: arenaSize, x: -halfSize - wallThickness / 2, z: 0 },
  ];

  for (const w of walls) {
    const mesh = MeshBuilder.CreateBox(
      w.name,
      { width: w.w, height: wallHeight, depth: w.d },
      scene
    );
    mesh.position.set(w.x, wallHeight / 2, w.z);
    new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: 0.5 }, scene);
  }

  // 3. Four Pillars inside the arena
  const pillarOffsets = [
    [-8, -8],
    [8, -8],
    [-8, 8],
    [8, 8],
  ];

  pillarOffsets.forEach(([px, pz], idx) => {
    const pillar = MeshBuilder.CreateBox(
      `pillar_${idx + 1}`,
      { width: 2, height: 6, depth: 2 },
      scene
    );
    pillar.position.set(px, 3, pz);
    new PhysicsAggregate(pillar, PhysicsShapeType.BOX, { mass: 0, friction: 0.6 }, scene);
  });
}