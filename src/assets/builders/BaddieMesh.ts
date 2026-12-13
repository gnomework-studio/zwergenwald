import * as THREE from 'three';

export type BaddieKind =
  | 'krampus'
  | 'frost_percht'
  | 'snow_goblin'
  | 'berggeist'
  | 'schneesturm'
  | 'toy_gremlin'
  | 'ice_sprite';

export interface BaddieRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  animate: (
    dt: number,
    time: number,
    mode: 'PATROL' | 'CHASE' | 'STUNNED' | 'DANCING' | 'FLEEING' | 'SCARED_AWAY',
    flashTimer: number,
  ) => void;
}

const flat = (color: number, roughness = 0.85, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });

/**
 * Procedural low-poly 3D builders for the 4 unique Tyrolean winter folklore baddies:
 * - krampus: Wild Krampus (Zwergenwald)
 * - frost_percht: Frost-Percht (Haldensee)
 * - snow_goblin: Schnee-Kobold (Tannheim Village)
 * - berggeist: Eis-Riese / Alpine Yeti (Vilsalpsee)
 */
export function createBaddieRig(kind: BaddieKind): BaddieRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const track = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    return m;
  };

  let leftArm: THREE.Object3D;
  let rightArm: THREE.Object3D;

  if (kind === 'krampus') {
    // Wild Krampus: shaggy dark brown cloak, curved horns, glowing amber eyes, cowbell & birch switch!
    const fur = track(flat(0x36241f, 0.92));
    const darkFur = track(flat(0x231714, 0.95));
    const hornMat = track(flat(0x1f1916, 0.7));

    const torso = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.55, 8), fur);
    torso.position.y = 0.95;
    torso.castShadow = true;

    const shoulders = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), darkFur);
    shoulders.scale.set(1.2, 0.75, 0.95);
    shoulders.position.y = 1.55;
    shoulders.castShadow = true;

    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), darkFur);
    head.position.set(0, 2.05, 0.08);
    head.castShadow = true;

    // Glowing amber mischievous eyes
    const eyeMat = flat(0xffc947, 0.2, 0xffaa00, 2.8);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), eyeMat);
    eyeL.position.set(-0.14, 2.12, 0.44);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;

    // Cheeky bright red Krampus tongue
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.08), flat(0xd9383a, 0.5));
    tongue.position.set(0.05, 1.86, 0.45);
    tongue.rotation.z = -0.25;

    // Dramatic sweeping curved Krampus horns
    for (const side of [-1, 1]) {
      const hornLower = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 6), hornMat);
      hornLower.position.set(side * 0.26, 2.5, -0.02);
      hornLower.rotation.z = -side * 0.45;
      hornLower.rotation.x = -0.22;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.48, 6), hornMat);
      hornTip.position.set(side * 0.48, 2.86, -0.18);
      hornTip.rotation.z = -side * 0.12;
      hornTip.rotation.x = -0.55;
      bodyPivot.add(hornLower, hornTip);
    }

    // Golden Alpine Cowbell on red collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 5, 10), flat(0xb8292c));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.72;
    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.15, 0.22, 6),
      flat(0xf2c94c, 0.4, 0xd4961a, 0.4),
    );
    bell.position.set(0, 1.56, 0.4);

    // Arms + birch bundle
    const armGeo = new THREE.CapsuleGeometry(0.14, 0.58, 4, 6);
    leftArm = new THREE.Mesh(armGeo, fur);
    leftArm.position.set(-0.62, 1.38, 0.18);
    leftArm.rotation.x = -0.5;

    const rightGroup = new THREE.Group();
    rightGroup.position.set(0.62, 1.38, 0.18);
    const rightLimb = new THREE.Mesh(armGeo, fur);
    rightLimb.rotation.x = -0.5;
    const birch = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 5), flat(0x7c5837));
    birch.position.set(0.05, -0.15, 0.42);
    birch.rotation.x = 0.85;
    rightGroup.add(rightLimb, birch);
    rightArm = rightGroup;

    bodyPivot.add(torso, shoulders, head, eyeL, eyeR, tongue, collar, bell, leftArm, rightArm);
  } else if (kind === 'frost_percht') {
    // Frost-Percht (Haldensee): icy blue spirit with carved alpine Perchten mask & 4 icicle horns
    const cloak = track(flat(0x2a6185, 0.72));
    const frostFur = track(flat(0xb9e6fa, 0.65));
    const iceHornMat = track(flat(0x88e0ff, 0.2, 0x4dbef0, 0.9));

    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.75, 7), cloak);
    skirt.position.y = 1.05;
    skirt.castShadow = true;

    const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.75, 7), frostFur);
    mantle.position.y = 1.65;

    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.52), track(flat(0x634832, 0.8)));
    mask.position.set(0, 2.18, 0.06);
    mask.castShadow = true;

    const eyeMat = flat(0x96f4ff, 0.15, 0x4ae0ff, 3.0);
    const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), eyeMat);
    eyeL.position.set(-0.16, 2.26, 0.34);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;

    // 4 crystalline icicle antlers radiating from the Perchten mask
    for (const [hx, hy, rz] of [
      [-0.24, 2.74, 0.35],
      [0.24, 2.74, -0.35],
      [-0.44, 2.52, 0.82],
      [0.44, 2.52, -0.82],
    ]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.72, 5), iceHornMat);
      horn.position.set(hx, hy, 0.04);
      horn.rotation.z = rz;
      bodyPivot.add(horn);
    }

    const sleeveGeo = new THREE.ConeGeometry(0.22, 0.85, 6);
    leftArm = new THREE.Mesh(sleeveGeo, frostFur);
    leftArm.position.set(-0.62, 1.48, 0.16);
    leftArm.rotation.z = 0.5;
    rightArm = new THREE.Mesh(sleeveGeo, frostFur);
    rightArm.position.set(0.62, 1.48, 0.16);
    rightArm.rotation.z = -0.5;

    bodyPivot.add(skirt, mantle, mask, eyeL, eyeR, leftArm, rightArm);
  } else if (kind === 'snow_goblin') {
    // Schnee-Kobold (Tannheim Village): stocky mischievous cookie-snatching imp in a crooked charcoal cap
    const coat = track(flat(0x4b4254, 0.86));
    const capMat = track(flat(0x2c2933, 0.88));

    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), coat);
    body.scale.set(1.05, 1.1, 0.95);
    body.position.y = 0.82;
    body.castShadow = true;

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.1, 5, 10), flat(0xd9383a));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.32;

    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), track(flat(0xc8d9cf, 0.8)));
    head.position.y = 1.66;
    head.castShadow = true;

    const eyeMat = flat(0xff9436, 0.2, 0xff6b1a, 2.8);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), eyeMat);
    eyeL.position.set(-0.14, 1.72, 0.36);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;

    // Oversized crooked goblin winter cap
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.95, 7), capMat);
    cap.position.set(0.08, 2.25, -0.06);
    cap.rotation.z = -0.34;
    cap.rotation.x = -0.2;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), flat(0xf4f8fc));
    pom.position.set(0.32, 2.66, -0.18);

    // Sack of stolen gingerbread on his back
    const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), flat(0xa67a4e));
    sack.position.set(0, 1.1, -0.58);

    const armGeo = new THREE.CapsuleGeometry(0.13, 0.45, 4, 6);
    leftArm = new THREE.Mesh(armGeo, coat);
    leftArm.position.set(-0.58, 1.1, 0.22);
    rightArm = new THREE.Mesh(armGeo, coat);
    rightArm.position.set(0.58, 1.1, 0.22);

    bodyPivot.add(body, scarf, head, eyeL, eyeR, cap, pom, sack, leftArm, rightArm);
  } else if (kind === 'schneesturm') {
    // Schneesturm-Geist (Neunerköpfle Summit): swirling icy alpine snow-vortex spirit!
    const vortexMat = track(flat(0xdcf5ff, 0.45, 0x62c7f2, 0.45));
    const coreMat = track(flat(0x63c8f5, 0.3, 0x3ba8e6, 0.85));

    const coneBase = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 8), vortexMat);
    coneBase.rotation.x = Math.PI;
    coneBase.position.y = 1.25;
    coneBase.castShadow = true;

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.11, 5, 12), coreMat);
    ring1.rotation.x = Math.PI / 2 + 0.25;
    ring1.position.y = 1.45;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 5, 10), vortexMat);
    ring2.rotation.x = Math.PI / 2 - 0.3;
    ring2.position.y = 2.05;

    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
    crown.position.y = 2.45;

    const eyeMat = flat(0xfff5a8, 0.1, 0xffd84a, 3.2);
    const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), eyeMat);
    eyeL.position.set(-0.16, 2.48, 0.38);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;

    const gustGeo = new THREE.ConeGeometry(0.18, 0.9, 5);
    leftArm = new THREE.Mesh(gustGeo, vortexMat);
    leftArm.position.set(-0.85, 1.75, 0.12);
    leftArm.rotation.z = 0.9;
    rightArm = new THREE.Mesh(gustGeo, vortexMat);
    rightArm.position.set(0.85, 1.75, 0.12);
    rightArm.rotation.z = -0.9;

    bodyPivot.add(coneBase, ring1, ring2, crown, eyeL, eyeR, leftArm, rightArm);
  } else {
    // Eis-Riese / Alpine Yeti (Vilsalpsee): towering fluffy white & glacier-blue mountain spirit
    const snowFur = track(flat(0xe8f4fc, 0.85));
    const iceBelly = track(flat(0x7ac3e6, 0.6));
    const antlerMat = track(flat(0x63c9f5, 0.3, 0x359ed9, 0.8));

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 1), snowFur);
    torso.scale.set(1.12, 1.25, 0.95);
    torso.position.y = 1.38;
    torso.castShadow = true;

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.58, 8, 7), iceBelly);
    belly.position.set(0, 1.18, 0.42);

    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), snowFur);
    head.position.set(0, 2.45, 0.12);
    head.castShadow = true;

    const eyeMat = flat(0x7cf4ff, 0.1, 0x26d9ff, 3.2);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
    eyeL.position.set(-0.16, 2.52, 0.54);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;

    // Glacial antlers
    for (const side of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.82, 5), antlerMat);
      ant.position.set(side * 0.36, 2.95, 0.04);
      ant.rotation.z = -side * 0.45;
      bodyPivot.add(ant);
    }

    const armGeo = new THREE.CapsuleGeometry(0.22, 0.82, 4, 6);
    leftArm = new THREE.Mesh(armGeo, snowFur);
    leftArm.position.set(-0.92, 1.65, 0.2);
    leftArm.castShadow = true;
    rightArm = new THREE.Mesh(armGeo, snowFur);
    rightArm.position.set(0.92, 1.65, 0.2);
    rightArm.castShadow = true;

    bodyPivot.add(torso, belly, head, eyeL, eyeR, leftArm, rightArm);
  }

  let windupKey: THREE.Group | null = null;
  if (kind === 'toy_gremlin') {
    bodyPivot.clear();
    hitFlashMaterials.length = 0;
    const coat = track(flat(0x7c2d6e, 0.72));
    const trim = track(flat(0xf2c94c, 0.45));
    const skin = track(flat(0x63a688, 0.8));

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.25, 7), coat);
    body.position.y = 0.78;
    body.castShadow = true;
    const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 5, 10), trim);
    ruff.rotation.x = Math.PI / 2;
    ruff.position.y = 1.32;
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), skin);
    head.position.set(0, 1.72, 0.05);
    head.castShadow = true;
    const eyeMat = flat(0xffe066, 0.15, 0xffaa00, 2.6);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), eyeMat);
    eyeL.position.set(-0.13, 1.78, 0.36);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.13;

    // Two-pronged Christmas jester cap with golden jingle bells!
    for (const side of [-1, 1]) {
      const prong = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.56, 5),
        side === -1 ? track(flat(0xd9383a, 0.7)) : track(flat(0x217a5c, 0.7)),
      );
      prong.position.set(side * 0.26, 2.18, 0);
      prong.rotation.z = -side * 0.65;
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), trim);
      bell.position.set(side * 0.46, 2.38, 0);
      bodyPivot.add(prong, bell);
    }

    // Giant spinning golden brass wind-up key on its back!
    windupKey = new THREE.Group();
    windupKey.position.set(0, 0.95, -0.45);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 6), trim);
    stem.rotation.x = Math.PI / 2;
    const loopL = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 5, 10), trim);
    loopL.position.set(-0.14, 0, -0.18);
    const loopR = loopL.clone();
    loopR.position.x = 0.14;
    windupKey.add(stem, loopL, loopR);

    const armGeo = new THREE.CapsuleGeometry(0.11, 0.46, 4, 6);
    leftArm = new THREE.Mesh(armGeo, coat);
    leftArm.position.set(-0.52, 1.15, 0.15);
    rightArm = new THREE.Mesh(armGeo, coat);
    rightArm.position.set(0.52, 1.15, 0.15);

    bodyPivot.add(body, ruff, head, eyeL, eyeR, windupKey, leftArm, rightArm);
  } else if (kind === 'ice_sprite') {
    bodyPivot.clear();
    hitFlashMaterials.length = 0;
    const iceBody = track(flat(0x52c7f2, 0.3, 0x1d88c4, 0.5));
    const crystal = track(flat(0xd6f7ff, 0.2, 0x7ae2ff, 0.9));

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), iceBody);
    core.scale.set(0.9, 1.45, 0.9);
    core.position.y = 1.45;
    core.castShadow = true;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.65, 5), crystal);
    crown.position.y = 2.45;
    const eyeMat = flat(0xffffff, 0.1, 0xaef6ff, 3.0);
    const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), eyeMat);
    eyeL.position.set(-0.18, 1.72, 0.44);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.18;

    const armGeo = new THREE.OctahedronGeometry(0.24, 0);
    leftArm = new THREE.Mesh(armGeo, crystal);
    leftArm.position.set(-0.76, 1.45, 0.12);
    rightArm = new THREE.Mesh(armGeo, crystal);
    rightArm.position.set(0.76, 1.45, 0.12);

    bodyPivot.add(core, crown, eyeL, eyeR, leftArm, rightArm);
  }

  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    hitFlashMaterials,
    animate(_dt, time, mode, flashTimer) {
      if (mode === 'SCARED_AWAY') {
        root.visible = false;
        return;
      }
      root.visible = true;
      if (windupKey) {
        windupKey.rotation.z = time * (mode === 'DANCING' ? 9 : 3.5);
      }

      if (mode === 'FLEEING') {
        // Comical frantic arm-waving sprint!
        bodyPivot.position.y = Math.abs(Math.sin(time * 18)) * 0.35;
        bodyPivot.rotation.z = Math.sin(time * 22) * 0.18;
        bodyPivot.rotation.y = 0;
        leftArm.rotation.x = -2.4 + Math.sin(time * 20) * 0.5;
        rightArm.rotation.x = -2.4 - Math.sin(time * 20) * 0.5;
      } else if (mode === 'DANCING') {
        // Goofy alpine jig when Seppi blows the Brass Alpenhorn!
        bodyPivot.position.y = Math.abs(Math.sin(time * 11)) * 0.34;
        bodyPivot.rotation.z = Math.sin(time * 11) * 0.24;
        bodyPivot.rotation.y = Math.sin(time * 5.5) * 0.65;
        leftArm.rotation.x = -2.1 + Math.sin(time * 14) * 0.6;
        rightArm.rotation.x = -2.1 - Math.sin(time * 14) * 0.6;
      } else if (mode === 'STUNNED') {
        bodyPivot.position.y = 0.08;
        bodyPivot.rotation.z = Math.sin(time * 38) * 0.24;
        bodyPivot.rotation.y = 0;
        leftArm.rotation.x = -1.6;
        rightArm.rotation.x = -1.6;
      } else if (mode === 'CHASE') {
        bodyPivot.position.y = Math.abs(Math.sin(time * 8.5)) * 0.16;
        bodyPivot.rotation.z = Math.sin(time * 8.5) * 0.08;
        bodyPivot.rotation.y = 0;
        leftArm.rotation.x = -0.8 + Math.sin(time * 8.5) * 0.45;
        rightArm.rotation.x = -0.8 - Math.sin(time * 8.5) * 0.45;
      } else {
        bodyPivot.position.y = Math.abs(Math.sin(time * 4.2)) * 0.07;
        bodyPivot.rotation.z = Math.sin(time * 4.2) * 0.04;
        bodyPivot.rotation.y = 0;
        leftArm.rotation.x = Math.sin(time * 4.2) * 0.25;
        rightArm.rotation.x = -Math.sin(time * 4.2) * 0.25;
      }

      // White/snowy hit flash when struck by a snowball!
      const isFlashing = flashTimer > 0;
      for (const mat of hitFlashMaterials) {
        if (isFlashing) {
          mat.emissive.setHex(0xd6f3ff);
          mat.emissiveIntensity = 1.6;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
    },
  };
}
