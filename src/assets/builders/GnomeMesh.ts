import * as THREE from 'three';
import type { PlayerMode } from '../../gameplay/PlayerController';
import type { HatStyle, ScarfStyle } from '../../types';
import { createGlowHalo } from './CozyDetails';
import { getContactShadowTexture } from '../CanvasTextures';

export interface GnomeMeshOptions {
  hatColor?: number;
  coatColor?: number;
  beardColor?: number;
  isKrampus?: boolean;
  withSled?: boolean;
  withLantern?: boolean;
  withClimbingAxe?: boolean;
  withSnowGoggles?: boolean;
  scale?: number;
}

export interface GnomeRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hatPivot: THREE.Group;
  scarfTail: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  lanternGroup: THREE.Group;
  lanternGlow: THREE.Mesh;
  lanternLight: THREE.PointLight | null;
  sledGroup: THREE.Group;
  setLanternVisible: (visible: boolean, lit: boolean) => void;
  setClimbingAxeVisible: (visible: boolean) => void;
  setCosmetics: (hat: HatStyle, scarf: ScarfStyle) => void;
  triggerSquash: (scaleY: number) => void;
  animate: (dt: number, speed: number, mode: PlayerMode, time: number) => void;
}

export function createGnomeRig(opts: GnomeMeshOptions = {}): GnomeRig {
  const hatColor = opts.hatColor ?? 0xd9383a;
  const coatColor = opts.coatColor ?? 0x1d6b5e;
  const beardColor = opts.beardColor ?? 0xf7f2e8;
  const scale = opts.scale ?? 1;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Soft grounded alpine contact shadow disc beneath every gnome
  const shadowTex = getContactShadowTexture();
  if (shadowTex) {
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 1.12),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.025;
    root.add(contactShadow);
  }

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const flatMat = (color: number, roughness = 0.8) =>
    new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
  const softMat = (color: number, roughness = 0.76) =>
    new THREE.MeshStandardMaterial({ color, roughness, flatShading: false });

  // Cozy snow boots / legs
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.16, 4, 8);
  const bootMat = softMat(0x4b3220, 0.88);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.14, 0.18, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0.14, 0.18, 0);
  rightLeg.castShadow = true;
  bodyPivot.add(leftLeg, rightLeg);

  // Rounded winter coat torso (smooth cozy fabric)
  const coatGeo = new THREE.ConeGeometry(0.37, 0.72, 12);
  const coatMat = softMat(opts.isKrampus ? 0x453533 : coatColor, 0.8);
  const coat = new THREE.Mesh(coatGeo, coatMat);
  coat.position.y = 0.56;
  coat.castShadow = true;
  bodyPivot.add(coat);

  // Cozy scarf collar + fluttering scarf tail (color swappable via Wardrobe!)
  const scarfColor = opts.isKrampus ? 0xd9383a : 0xf2c94c;
  const scarfMat = softMat(scarfColor, 0.72);
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 6, 14), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.85;
  bodyPivot.add(scarfRing);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.42), scarfMat);
  scarfTail.position.set(0, 0.82, -0.28);
  const scarfStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf4c842,
    roughness: 0.5,
    emissive: 0xd99616,
    emissiveIntensity: 0.25,
    flatShading: true,
  });
  const scarfStripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.068, 0.12), scarfStripeMat);
  scarfStripe.position.set(0, 0, -0.05);
  scarfStripe.visible = false;
  scarfTail.add(scarfStripe);
  bodyPivot.add(scarfTail);

  // Mittens
  const mittenGeo = new THREE.SphereGeometry(0.1, 8, 8);
  const mittenMat = softMat(0xc93134, 0.74);
  const leftArm = new THREE.Mesh(mittenGeo, mittenMat);
  leftArm.position.set(-0.32, 0.62, 0.14);
  const rightArm = new THREE.Mesh(mittenGeo, mittenMat);
  rightArm.position.set(0.32, 0.62, 0.14);
  bodyPivot.add(leftArm, rightArm);

  // Rosy round face (smooth storybook cheeks!)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), softMat(0xfbe2c8, 0.72));
  head.position.y = 1.02;
  head.castShadow = true;
  bodyPivot.add(head);

  // Cute button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), softMat(0xf0a58a, 0.68));
  nose.position.set(0, 1.0, 0.23);
  bodyPivot.add(nose);

  // Cheerful eyes
  const eyeGeo = new THREE.SphereGeometry(0.03, 6, 6);
  const eyeMat = softMat(0x1b2320, 0.25);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.085, 1.06, 0.205);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.085, 1.06, 0.205);
  bodyPivot.add(leftEye, rightEye);

  // Pointy beard (echoing the Zwergenwald sign gnome!)
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.28, 8), softMat(beardColor, 0.84));
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.82, 0.18);
  bodyPivot.add(beard);

  // Signature pointy gnome hat pivot (supports live Wardrobe cosmetic swaps!)
  const hatPivot = new THREE.Group();
  hatPivot.position.set(0, 1.16, 0);
  bodyPivot.add(hatPivot);

  const buildHatVariant = (style: HatStyle): THREE.Group => {
    const g = new THREE.Group();
    if (style === 'krampus_horns') {
      const hornMat = flatMat(0x8e6b4a, 0.75);
      const leftHorn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), hornMat);
      leftHorn.position.set(-0.16, 0.18, 0.02);
      leftHorn.rotation.z = 0.42;
      const rightHorn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), hornMat);
      rightHorn.position.set(0.16, 0.18, 0.02);
      rightHorn.rotation.z = -0.42;
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.48, 7), flatMat(0x523934, 0.85));
      hood.position.y = 0.2;
      hood.castShadow = true;
      const festiveBow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.08), flatMat(0xd9383a, 0.6));
      festiveBow.position.set(0, 0.06, 0.22);
      g.add(hood, leftHorn, rightHorn, festiveBow);
    } else if (style === 'edelweiss_baker') {
      const brim = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.56, 8), flatMat(0x1e7563, 0.78));
      brim.position.y = 0.24;
      brim.rotation.x = -0.1;
      brim.castShadow = true;
      const flower = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe999, emissiveIntensity: 0.4 }),
      );
      flower.position.set(0.18, 0.18, 0.2);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), flatMat(0xf4f8fc, 0.8));
      tip.position.set(0, 0.54, -0.05);
      g.add(brim, flower, tip);
    } else if (style === 'golden_star') {
      const brim = new THREE.Mesh(
        new THREE.ConeGeometry(0.35, 0.62, 8),
        new THREE.MeshStandardMaterial({
          color: 0xf4c842,
          emissive: 0xd99616,
          emissiveIntensity: 0.55,
          roughness: 0.4,
          flatShading: true,
        }),
      );
      brim.position.y = 0.27;
      brim.rotation.x = -0.1;
      brim.castShadow = true;
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfff3a6,
          emissive: 0xffd233,
          emissiveIntensity: 2.2,
          flatShading: true,
        }),
      );
      star.position.set(0, 0.68, -0.06);
      star.name = 'wardrobe_star';
      g.add(brim, star);
    } else if (style === 'stargazer') {
      const midnightMat = new THREE.MeshStandardMaterial({
        color: 0x223670,
        emissive: 0x111f4d,
        emissiveIntensity: 0.45,
        roughness: 0.65,
        flatShading: true,
      });
      const brim = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.66, 8), midnightMat);
      brim.position.y = 0.29;
      brim.rotation.x = -0.14;
      brim.castShadow = true;
      const goldBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.31, 0.032, 5, 12),
        new THREE.MeshStandardMaterial({
          color: 0xf4c842,
          emissive: 0xd99a1e,
          emissiveIntensity: 0.65,
          roughness: 0.35,
          flatShading: true,
        }),
      );
      goldBand.rotation.x = Math.PI / 2 - 0.14;
      goldBand.position.set(0, 0.03, 0.02);
      const starMat = new THREE.MeshStandardMaterial({
        color: 0xfff3a6,
        emissive: 0xffcf40,
        emissiveIntensity: 2.1,
        flatShading: true,
      });
      for (const [sx, sy, sz] of [
        [-0.17, 0.22, 0.16],
        [0.18, 0.3, 0.1],
        [0.02, 0.42, 0.14],
      ]) {
        const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), starMat);
        stud.position.set(sx, sy, sz);
        g.add(stud);
      }
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), starMat);
      crest.position.set(0, 0.68, -0.09);
      crest.name = 'wardrobe_star';
      g.add(brim, goldBand, crest);
    } else if (style === 'frost_tiara') {
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0xbef5ff,
        emissive: 0x45d2ff,
        emissiveIntensity: 1.05,
        roughness: 0.18,
        metalness: 0.35,
        flatShading: true,
      });
      const velvetCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.44, 8), flatMat(0x28568f, 0.72));
      velvetCap.position.y = 0.2;
      velvetCap.rotation.x = -0.1;
      velvetCap.castShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 6, 14), iceMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.06;
      const centerSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), iceMat);
      centerSpire.scale.set(0.65, 1.55, 0.55);
      centerSpire.position.set(0, 0.26, 0.29);
      centerSpire.name = 'wardrobe_star';
      for (const sx of [-0.18, 0.18]) {
        const sideSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), iceMat);
        sideSpire.scale.set(0.65, 1.35, 0.55);
        sideSpire.position.set(sx, 0.2, 0.22);
        sideSpire.rotation.z = sx > 0 ? -0.25 : 0.25;
        g.add(sideSpire);
      }
      g.add(velvetCap, band, centerSpire);
    } else {
      const hatBrim = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 8), flatMat(hatColor, 0.78));
      hatBrim.position.y = 0.27;
      hatBrim.rotation.x = -0.14;
      hatBrim.castShadow = true;
      const hatTip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 6), flatMat(hatColor, 0.78));
      hatTip.position.set(0, 0.64, -0.1);
      hatTip.rotation.x = -0.45;
      hatTip.castShadow = true;
      g.add(hatBrim, hatTip);
    }
    return g;
  };

  let activeHatMesh = buildHatVariant(opts.isKrampus ? 'krampus_horns' : 'classic');
  hatPivot.add(activeHatMesh);

  // Cute wooden & frosty-lens Alpine snow goggles strapped across hat brim (for Gipfel-Fritzi!)
  if (opts.withSnowGoggles) {
    const goggleGroup = new THREE.Group();
    goggleGroup.position.set(0, 0.08, 0.25);
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.025, 5, 14),
      flatMat(0x52341c, 0.85),
    );
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0, -0.25);
    const frameMat = flatMat(0xd4a341, 0.42);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x9ceeff,
      emissive: 0x45c8ff,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.35,
    });
    for (const gx of [-0.095, 0.095]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 12), frameMat);
      rim.position.set(gx, 0, 0.02);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.02, 10), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(gx, 0, 0.02);
      goggleGroup.add(rim, lens);
    }
    goggleGroup.add(strap);
    hatPivot.add(goggleGroup);
  }

  // Alpine Climbing Axe (Eispickel): tucked diagonally on Seppi's back when walking, swung in hand while climbing!
  const axeGroup = new THREE.Group();
  const axeShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.72, 6),
    flatMat(0x7c4f2b, 0.84),
  );
  const axeCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.07, 6),
    flatMat(0xd9a738, 0.35),
  );
  axeCollar.position.y = 0.28;
  const axeSteelMat = new THREE.MeshStandardMaterial({
    color: 0xdbe9f6,
    emissive: 0x5bc2f0,
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.6,
    flatShading: true,
  });
  const axePick = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.065, 0.34), axeSteelMat);
  axePick.position.set(0, 0.34, 0.08);
  axePick.rotation.x = 0.24;
  const axeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 5), axeSteelMat);
  axeSpike.position.set(0, -0.4, 0);
  axeSpike.rotation.x = Math.PI;
  axeGroup.add(axeShaft, axeCollar, axePick, axeSpike);
  axeGroup.visible = Boolean(opts.withClimbingAxe);
  axeGroup.position.set(-0.04, 0.64, -0.35);
  axeGroup.rotation.set(0.18, 0.1, -0.58);
  bodyPivot.add(axeGroup);

  // Christmas Lantern held in right mitten + warm additive glow halo
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.38, 0.56, 0.26);
  const lanternFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.08, 0.22, 6),
    flatMat(0x4b331e, 0.7),
  );
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.1, 6), flatMat(0x3a2515, 0.7));
  lanternCap.position.y = 0.14;
  const lanternGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0xffd175,
      emissive: 0xffa833,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    }),
  );
  const lanternHalo = createGlowHalo(0xffba49, 1.5, 0.68);
  lanternHalo.visible = false;
  lanternGroup.add(lanternFrame, lanternCap, lanternGlow, lanternHalo);

  let lanternLight: THREE.PointLight | null = null;
  if (opts.withLantern) {
    lanternLight = new THREE.PointLight(0xffb44c, 0, 12, 1.8);
    lanternLight.position.set(0, 0.05, 0);
    lanternGroup.add(lanternLight);
  }
  lanternGroup.visible = Boolean(opts.withLantern);
  bodyPivot.add(lanternGroup);

  // Wooden Alpine Sled (visible while sledding)
  const sledGroup = new THREE.Group();
  sledGroup.visible = false;
  const woodMat = flatMat(0x8c5a32, 0.85);
  const runnerMat = flatMat(0xc8d4de, 0.35);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.35), woodMat);
  deck.position.set(0, 0.2, 0);
  deck.castShadow = true;

  for (const sx of [-0.28, 0.28]) {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 1.5), runnerMat);
    runner.position.set(sx, 0.07, 0.05);
    const curl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.14), woodMat);
    curl.position.set(sx, 0.2, 0.76);
    curl.rotation.x = 0.5;
    sledGroup.add(runner, curl);
  }
  sledGroup.add(deck);
  if (opts.withSled !== false) {
    root.add(sledGroup);
  }

  let hatWobble = 0;
  let squashY = 1.0;
  let currentHatStyle: HatStyle = opts.isKrampus ? 'krampus_horns' : 'classic';
  let currentScarfStyle: ScarfStyle = 'gold';
  const tmpScarfColor = new THREE.Color();

  return {
    root,
    bodyPivot,
    hatPivot,
    scarfTail,
    leftLeg,
    rightLeg,
    lanternGroup,
    lanternGlow,
    lanternLight,
    sledGroup,
    setLanternVisible(visible: boolean, lit: boolean) {
      lanternGroup.visible = visible;
      const mat = lanternGlow.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = lit ? 2.6 : 0.15;
      lanternHalo.visible = visible && lit;
      if (lanternLight) {
        lanternLight.intensity = visible && lit ? 4.4 : 0;
      }
    },
    setClimbingAxeVisible(visible: boolean) {
      axeGroup.visible = visible;
    },
    setCosmetics(hat: HatStyle, scarf: ScarfStyle) {
      if (hat !== currentHatStyle) {
        hatPivot.remove(activeHatMesh);
        activeHatMesh.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mm) => mm.dispose());
          }
        });
        activeHatMesh = buildHatVariant(hat);
        hatPivot.add(activeHatMesh);
        currentHatStyle = hat;
      }
      currentScarfStyle = scarf;
      const scarfHex =
        scarf === 'frost_ice'
          ? 0x8de2ff
          : scarf === 'holly_red'
            ? 0xd9383a
            : scarf === 'toymaker_stripe'
              ? 0xe84a5f
              : scarf === 'aurora_rainbow'
                ? 0x6ff5d2
                : 0xf2c94c;
      scarfMat.color.setHex(scarfHex);
      scarfMat.emissive.setHex(
        scarf === 'frost_ice' ? 0x3596c4 : scarf === 'aurora_rainbow' ? 0x3cd4b8 : 0x000000,
      );
      scarfMat.emissiveIntensity =
        scarf === 'frost_ice' ? 0.35 : scarf === 'aurora_rainbow' ? 0.55 : 0;
      scarfStripe.visible = scarf === 'toymaker_stripe';
    },
    triggerSquash(scaleY: number) {
      squashY = scaleY;
    },
    animate(dt: number, speed: number, mode: PlayerMode, time: number) {
      const isSledding = mode === 'SLEDDING';
      sledGroup.visible = isSledding;

      // Smooth spring return for squash-and-stretch jump/land juice
      squashY += (1.0 - squashY) * Math.min(1, dt * 11);
      const invXZ = 1 / Math.sqrt(Math.max(0.5, squashY));
      bodyPivot.scale.set(invXZ, squashY, invXZ);

      if (isSledding) {
        bodyPivot.position.y = 0.18;
        bodyPivot.rotation.x = -0.18;
        leftLeg.rotation.x = -1.1;
        rightLeg.rotation.x = -1.1;
        hatWobble = -0.25 - Math.min(0.35, speed * 0.03);
      } else if (mode === 'GLIDING') {
        bodyPivot.position.y = Math.sin(time * 8) * 0.04;
        bodyPivot.rotation.x = 0.22;
        leftLeg.rotation.x = 0.4;
        rightLeg.rotation.x = -0.2;
        hatWobble = -0.35 + Math.sin(time * 12) * 0.08;
      } else if (mode === 'CLIMBING') {
        bodyPivot.position.y = 0;
        bodyPivot.rotation.x = 0.12;
        const climbPhase = Math.sin(time * 11);
        leftLeg.rotation.x = climbPhase * 0.6;
        rightLeg.rotation.x = -climbPhase * 0.6;
        hatWobble = 0.1;
      } else if (speed > 0.35) {
        const stride = time * (5.5 + speed * 0.9);
        bodyPivot.position.y = Math.abs(Math.sin(stride)) * 0.12;
        bodyPivot.rotation.x = Math.min(0.16, speed * 0.02);
        leftLeg.rotation.x = Math.sin(stride) * 0.7;
        rightLeg.rotation.x = -Math.sin(stride) * 0.7;
        hatWobble = Math.sin(stride - 0.5) * 0.16;
      } else {
        bodyPivot.position.y = Math.sin(time * 2.4) * 0.025;
        bodyPivot.rotation.x = 0;
        leftLeg.rotation.x *= Math.exp(-10 * dt);
        rightLeg.rotation.x *= Math.exp(-10 * dt);
        hatWobble = Math.sin(time * 2.2) * 0.04;
      }

      // Climbing Axe position & rhythmic ice-pick swing during CLIMBING
      if (axeGroup.visible) {
        if (mode === 'CLIMBING') {
          const swing = Math.sin(time * 13);
          rightArm.position.set(0.34, 0.78 + swing * 0.12, 0.24);
          leftArm.position.set(-0.34, 0.76 - swing * 0.12, 0.24);
          axeGroup.position.set(0.36, 0.88 + swing * 0.12, 0.34);
          axeGroup.rotation.set(0.55 + swing * 0.68, 0.0, -0.18);
        } else {
          rightArm.position.set(0.32, 0.62, 0.14);
          leftArm.position.set(-0.32, 0.62, 0.14);
          axeGroup.position.set(-0.04, 0.64, -0.35);
          axeGroup.rotation.set(0.18, 0.1, -0.58);
        }
      }

      hatPivot.rotation.x += (hatWobble - hatPivot.rotation.x) * Math.min(1, dt * 10);
      const star = activeHatMesh.getObjectByName('wardrobe_star');
      if (star) star.rotation.y = time * 2.4;

      if (currentScarfStyle === 'aurora_rainbow') {
        tmpScarfColor.setHSL((time * 0.18) % 1, 0.8, 0.62);
        scarfMat.color.copy(tmpScarfColor);
        scarfMat.emissive.copy(tmpScarfColor);
      }

      scarfTail.rotation.x =
        mode === 'GLIDING' || isSledding
          ? 0.25 + Math.sin(time * 16) * 0.18
          : -0.2 + Math.sin(time * 4 + speed) * 0.12;

      if (lanternLight && lanternLight.intensity > 0) {
        lanternLight.intensity = 4.2 + Math.sin(time * 9) * 0.35;
      }
    },
  };
}
