// src/render/yujiMesh.ts
import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

export type YujiTintVariant = "player" | "bot";

export interface YujiVisualRig {
  root: TransformNode;
  leftArmPivot: TransformNode;
  rightArmPivot: TransformNode;
  leftLegPivot: TransformNode;
  rightLegPivot: TransformNode;
  setHitFlash: (flashing: boolean) => void;
  dispose: () => void;
}

function makeFlatMat(
  scene: Scene,
  name: string,
  hex: string,
  specularHex = "#1a1822"
): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.diffuseColor = Color3.FromHexString(hex);
  mat.specularColor = Color3.FromHexString(specularHex);
  mat.specularPower = 24;
  return mat;
}

export function createYujiVisual(
  scene: Scene,
  name = "yuji",
  variant: YujiTintVariant = "player"
): YujiVisualRig {
  const root = new TransformNode(`${name}_root`, scene);
  const createdMeshes: Mesh[] = [];
  const createdMaterials: StandardMaterial[] = [];

  const trackMesh = (m: Mesh) => {
    m.convertToFlatShadedMesh();
    createdMeshes.push(m);
    return m;
  };
  const trackMat = (mat: StandardMaterial) => {
    createdMaterials.push(mat);
    return mat;
  };

  const isBot = variant === "bot";

  const uniformDarkHex = isBot ? "#2A0B14" : "#120E1A";
  const uniformMidHex = isBot ? "#451120" : "#1E172E";
  const accentHex = isBot ? "#F97316" : "#7C3AED";
  const hairMainHex = isBot ? "#991B1B" : "#E11D48";
  const hairAltHex = isBot ? "#7F1D1D" : "#BE123C";
  const shoeHex = isBot ? "#7F1D1D" : "#DC2626";

  const uniformDarkMat = trackMat(makeFlatMat(scene, `${name}_uniform_dark`, uniformDarkHex));
  const uniformMidMat = trackMat(makeFlatMat(scene, `${name}_uniform_mid`, uniformMidHex));
  const accentMat = trackMat(makeFlatMat(scene, `${name}_accent`, accentHex));
  const hairCrimsonMat = trackMat(makeFlatMat(scene, `${name}_hair_crimson`, hairMainHex));
  const hairDeepMat = trackMat(makeFlatMat(scene, `${name}_hair_deep`, hairAltHex));
  const skinMat = trackMat(makeFlatMat(scene, `${name}_skin`, "#E8B89A"));
  const eyeDarkMat = trackMat(makeFlatMat(scene, `${name}_eye_dark`, "#18121E"));
  const eyeWhiteMat = trackMat(makeFlatMat(scene, `${name}_eye_white`, "#F4EFEA"));
  const shoeRedMat = trackMat(makeFlatMat(scene, `${name}_shoe_red`, shoeHex));
  const shoeSoleMat = trackMat(makeFlatMat(scene, `${name}_shoe_sole`, "#181520"));

  // 1. Torso
  const torso = trackMesh(
    MeshBuilder.CreateBox(`${name}_torso`, { width: 0.64, height: 0.82, depth: 0.36 }, scene)
  );
  torso.parent = root;
  torso.position.set(0, 1.18, 0);
  torso.material = uniformDarkMat;

  const placket = trackMesh(
    MeshBuilder.CreateBox(`${name}_placket`, { width: 0.035, height: 0.78, depth: 0.02 }, scene)
  );
  placket.parent = torso;
  placket.position.set(0.08, 0.0, 0.185);
  placket.material = accentMat;

  // 2. Hood / Collar
  const collar = trackMesh(
    MeshBuilder.CreateCylinder(
      `${name}_collar`,
      { height: 0.22, diameterTop: 0.56, diameterBottom: 0.66, tessellation: 14 },
      scene
    )
  );
  collar.parent = root;
  collar.position.set(0, 1.63, 0.01);
  collar.material = uniformMidMat;

  const collarTrim = trackMesh(
    MeshBuilder.CreateTorus(
      `${name}_collar_trim`,
      { diameter: 0.57, thickness: 0.025, tessellation: 16 },
      scene
    )
  );
  collarTrim.parent = collar;
  collarTrim.rotation.x = Math.PI / 2;
  collarTrim.position.set(0, 0.09, 0);
  collarTrim.material = accentMat;

  const hoodBack = trackMesh(
    MeshBuilder.CreateSphere(`${name}_hood_back`, { diameter: 0.46, segments: 10 }, scene)
  );
  hoodBack.parent = root;
  hoodBack.scaling.set(1.05, 0.9, 0.75);
  hoodBack.position.set(0, 1.56, -0.2);
  hoodBack.material = uniformMidMat;

  // 3. Head + Face Details
  const headPivot = new TransformNode(`${name}_head_pivot`, scene);
  headPivot.parent = root;
  headPivot.position.set(0, 2.04, 0.02);

  const head = trackMesh(
    MeshBuilder.CreateSphere(`${name}_head`, { diameter: 0.78, segments: 14 }, scene)
  );
  head.parent = headPivot;
  head.scaling.set(0.96, 1.0, 0.98);
  head.material = skinMat;

  for (const side of [-1, 1] as const) {
    const eyeWhite = trackMesh(
      MeshBuilder.CreateBox(`${name}_eye_w_${side}`, { width: 0.11, height: 0.075, depth: 0.02 }, scene)
    );
    eyeWhite.parent = head;
    eyeWhite.position.set(side * 0.135, -0.02, 0.375);
    eyeWhite.rotation.z = side * -0.08;
    eyeWhite.material = eyeWhiteMat;

    const pupil = trackMesh(
      MeshBuilder.CreateBox(`${name}_pupil_${side}`, { width: 0.065, height: 0.07, depth: 0.025 }, scene)
    );
    pupil.parent = head;
    pupil.position.set(side * 0.13, -0.02, 0.38);
    pupil.material = eyeDarkMat;

    const brow = trackMesh(
      MeshBuilder.CreateBox(`${name}_brow_${side}`, { width: 0.13, height: 0.025, depth: 0.025 }, scene)
    );
    brow.parent = head;
    brow.position.set(side * 0.135, 0.045, 0.378);
    brow.rotation.z = side * 0.14;
    brow.material = hairCrimsonMat;

    for (let m = 0; m < 2; m++) {
      const mark = trackMesh(
        MeshBuilder.CreateBox(`${name}_mark_${side}_${m}`, { width: 0.014, height: 0.055, depth: 0.015 }, scene)
      );
      mark.parent = head;
      mark.position.set(side * (0.21 + m * 0.03), -0.095 - m * 0.012, 0.325);
      mark.rotation.y = side * 0.65;
      mark.rotation.z = side * -0.2;
      mark.material = eyeDarkMat;
    }
  }

  // 4. Spiky Hair Cones
  const spikeSpecs: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    h: number;
    rBot: number;
    alt?: boolean;
  }> = [
    { pos: [-0.22, 0.18, 0.31], rot: [0.65, 0.25, 0.35], h: 0.26, rBot: 0.11 },
    { pos: [-0.08, 0.21, 0.34], rot: [0.75, 0.08, 0.12], h: 0.28, rBot: 0.11, alt: true },
    { pos: [0.07, 0.21, 0.34], rot: [0.75, -0.08, -0.12], h: 0.27, rBot: 0.11 },
    { pos: [0.22, 0.18, 0.31], rot: [0.65, -0.25, -0.35], h: 0.26, rBot: 0.11, alt: true },

    { pos: [0, 0.42, 0.04], rot: [0.05, 0, 0], h: 0.34, rBot: 0.13 },
    { pos: [-0.22, 0.36, 0.12], rot: [0.35, 0.2, 0.48], h: 0.3, rBot: 0.12 },
    { pos: [0.22, 0.36, 0.12], rot: [0.35, -0.2, -0.48], h: 0.3, rBot: 0.12 },
    { pos: [-0.34, 0.24, 0.0], rot: [0.1, 0, 0.85], h: 0.28, rBot: 0.11, alt: true },
    { pos: [0.34, 0.24, 0.0], rot: [0.1, 0, -0.85], h: 0.28, rBot: 0.11 },

    { pos: [0, 0.35, -0.22], rot: [-0.45, 0, 0], h: 0.31, rBot: 0.12, alt: true },
    { pos: [-0.22, 0.3, -0.2], rot: [-0.4, 0.3, 0.45], h: 0.28, rBot: 0.11 },
    { pos: [0.22, 0.3, -0.2], rot: [-0.4, -0.3, -0.45], h: 0.28, rBot: 0.11, alt: true },
    { pos: [-0.14, 0.16, -0.33], rot: [-0.75, 0.2, 0.25], h: 0.25, rBot: 0.11 },
    { pos: [0.14, 0.16, -0.33], rot: [-0.75, -0.2, -0.25], h: 0.25, rBot: 0.11 },
  ];

  spikeSpecs.forEach((s, idx) => {
    const cone = trackMesh(
      MeshBuilder.CreateCylinder(
        `${name}_hair_spike_${idx}`,
        {
          height: s.h,
          diameterTop: 0.015,
          diameterBottom: s.rBot * 2,
          tessellation: 5,
        },
        scene
      )
    );
    cone.parent = headPivot;
    cone.position.set(s.pos[0], s.pos[1], s.pos[2]);
    cone.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
    cone.material = s.alt ? hairDeepMat : hairCrimsonMat;
  });

  // 5. Arms & Hands
  function buildArm(side: -1 | 1): TransformNode {
    const pivot = new TransformNode(`${name}_arm_pivot_${side}`, scene);
    pivot.parent = root;
    pivot.position.set(side * 0.43, 1.5, 0);

    const sleeve = trackMesh(
      MeshBuilder.CreateBox(`${name}_sleeve_${side}`, { width: 0.22, height: 0.56, depth: 0.22 }, scene)
    );
    sleeve.parent = pivot;
    sleeve.position.set(side * 0.02, -0.26, 0);
    sleeve.rotation.z = side * -0.06;
    sleeve.material = uniformDarkMat;

    const hand = trackMesh(
      MeshBuilder.CreateBox(`${name}_hand_${side}`, { width: 0.16, height: 0.18, depth: 0.16 }, scene)
    );
    hand.parent = sleeve;
    hand.position.set(0, -0.35, 0);
    hand.material = skinMat;

    return pivot;
  }

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  // 6. Legs & Shoes
  function buildLeg(side: -1 | 1): TransformNode {
    const pivot = new TransformNode(`${name}_leg_pivot_${side}`, scene);
    pivot.parent = root;
    pivot.position.set(side * 0.17, 0.76, 0);

    const leg = trackMesh(
      MeshBuilder.CreateBox(`${name}_leg_${side}`, { width: 0.24, height: 0.56, depth: 0.25 }, scene)
    );
    leg.parent = pivot;
    leg.position.set(0, -0.28, 0);
    leg.material = uniformDarkMat;

    const shoeUpper = trackMesh(
      MeshBuilder.CreateBox(`${name}_shoe_${side}`, { width: 0.25, height: 0.14, depth: 0.36 }, scene)
    );
    shoeUpper.parent = pivot;
    shoeUpper.position.set(0, -0.68, 0.05);
    shoeUpper.material = shoeRedMat;

    const shoeSole = trackMesh(
      MeshBuilder.CreateBox(`${name}_sole_${side}`, { width: 0.26, height: 0.05, depth: 0.38 }, scene)
    );
    shoeSole.parent = pivot;
    shoeSole.position.set(0, -0.735, 0.05);
    shoeSole.material = shoeSoleMat;

    return pivot;
  }

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);

  const flashColor = new Color3(0.95, 0.25, 0.25);

  function setHitFlash(flashing: boolean): void {
    for (const mat of createdMaterials) {
      if (flashing) {
        mat.emissiveColor.copyFrom(flashColor);
      } else {
        mat.emissiveColor.set(0, 0, 0);
      }
    }
  }

  return {
    root,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    setHitFlash,
    dispose: () => {
      for (const m of createdMeshes) m.dispose();
      for (const mat of createdMaterials) mat.dispose();
      root.dispose();
    },
  };
}

export function syncYujiToCapsule(
  rig: YujiVisualRig,
  capsuleCenter: Vector3,
  capsuleHalfHeight: number,
  facingYaw: number,
  isKo = false
): void {
  rig.root.position.set(
    capsuleCenter.x,
    capsuleCenter.y - capsuleHalfHeight,
    capsuleCenter.z
  );
  rig.root.rotation.y = facingYaw;
  rig.root.rotation.x = isKo ? -Math.PI / 2.2 : 0;
}
