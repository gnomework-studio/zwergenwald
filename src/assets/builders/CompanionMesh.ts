import * as THREE from 'three';
import type { CompanionFormDef } from '../../data/companions';
import { createGlowHalo } from './CozyDetails';

export interface CompanionAnimState {
  dt: number;
  time: number;
  speed: number;
  sitting: boolean;
  napping: boolean;
  droopy: boolean;
  gliding: boolean;
  sledding: boolean;
  crackLevel: 0 | 1 | 2;
  auraColor: number;
  reducedMotion: boolean;
  onScreen: boolean;
}

export interface CompanionRig {
  root: THREE.Group;
  formId: string;
  triggerSquash: (scaleY: number) => void;
  showEmote: (kind: 'heart' | 'zzz' | 'none', duration?: number) => void;
  setCrackLevel: (level: 0 | 1 | 2) => void;
  animate: (state: CompanionAnimState) => void;
  dispose: () => void;
}

const eggTextures = new Map<number, THREE.CanvasTexture>();
let gingerbreadTexture: THREE.CanvasTexture | null = null;
let heartSpriteTex: THREE.CanvasTexture | null = null;
let zzzSpriteTex: THREE.CanvasTexture | null = null;

function getEggTexture(crackLevel: 0 | 1 | 2): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = eggTextures.get(crackLevel);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm cream alpine egg shell
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#fff7e5');
  grad.addColorStop(0.55, '#f2e4c7');
  grad.addColorStop(1, '#dec9a4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Cozy spruce-teal & gold speckles
  const spots: Array<[number, number, number, string]> = [
    [22, 34, 7, '#2c7a66'],
    [54, 28, 5, '#d99e32'],
    [88, 42, 8, '#1f6b58'],
    [108, 26, 5, '#d99e32'],
    [32, 74, 9, '#2c7a66'],
    [72, 68, 6, '#399177'],
    [98, 86, 7, '#d99e32'],
    [16, 98, 6, '#1f6b58'],
    [58, 102, 8, '#2c7a66'],
    [114, 62, 5, '#399177'],
  ];
  for (const [x, y, r, col] of spots) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle crack zigzags as hatch nears
  if (crackLevel >= 1) {
    ctx.strokeStyle = '#3b2919';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(42, 54);
    ctx.lineTo(52, 62);
    ctx.lineTo(62, 55);
    ctx.lineTo(72, 65);
    ctx.stroke();
  }
  if (crackLevel >= 2) {
    ctx.strokeStyle = '#fff1a8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(24, 64);
    ctx.lineTo(42, 54);
    ctx.lineTo(52, 62);
    ctx.lineTo(62, 55);
    ctx.lineTo(72, 65);
    ctx.lineTo(94, 56);
    ctx.stroke();

    ctx.strokeStyle = '#3b2919';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  eggTextures.set(crackLevel, tex);
  return tex;
}

function getGingerbreadTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (gingerbreadTexture) return gingerbreadTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#b46e3c';
  ctx.fillRect(0, 0, 128, 128);

  // Scalloped white sugar icing waves
  ctx.strokeStyle = '#fff8eb';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const rowY of [36, 92]) {
    ctx.beginPath();
    for (let x = 0; x <= 128; x += 8) {
      const y = rowY + Math.sin((x / 128) * Math.PI * 6) * 7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Festive red & gold candy dots
  const dots: Array<[number, number, string]> = [
    [24, 64, '#d9383a'],
    [64, 64, '#f2c94c'],
    [104, 64, '#d9383a'],
  ];
  for (const [x, y, col] of dots) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  gingerbreadTexture = tex;
  return tex;
}

function getEmoteTexture(kind: 'heart' | 'zzz'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (kind === 'heart' && heartSpriteTex) return heartSpriteTex;
  if (kind === 'zzz' && zzzSpriteTex) return zzzSpriteTex;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (kind === 'heart') {
    ctx.fillStyle = '#ff6b8b';
    ctx.strokeStyle = '#fff5f7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(32, 52);
    ctx.bezierCurveTo(10, 38, 10, 18, 22, 16);
    ctx.bezierCurveTo(28, 15, 32, 21, 32, 24);
    ctx.bezierCurveTo(32, 21, 36, 15, 42, 16);
    ctx.bezierCurveTo(54, 18, 54, 38, 32, 52);
    ctx.fill();
    ctx.stroke();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    heartSpriteTex = tex;
    return tex;
  }

  ctx.fillStyle = '#d9f0ff';
  ctx.strokeStyle = '#1b3552';
  ctx.lineWidth = 4;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.strokeText('Z', 24, 48);
  ctx.fillText('Z', 24, 48);
  ctx.font = 'bold 20px Georgia, serif';
  ctx.strokeText('z', 42, 32);
  ctx.fillText('z', 42, 32);
  ctx.font = 'bold 14px Georgia, serif';
  ctx.strokeText('z', 52, 20);
  ctx.fillText('z', 52, 20);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  zzzSpriteTex = tex;
  return tex;
}

function makeEmoteSprite(kind: 'heart' | 'zzz'): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getEmoteTexture(kind),
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.55, 0.55, 1);
  sprite.visible = false;
  return sprite;
}

/**
 * Builds a procedural, low-poly flat-shaded Waldfreund rig parameterized purely
 * from CompanionFormDef (Speckled Egg, Baby Tatzelwurm, 6 Young forms, 12 Grown forms).
 */
export function createCompanionRig(form: CompanionFormDef): CompanionRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const flatMat = (color: number, roughness = 0.78, emissive = 0x000000, emissiveIntensity = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      flatShading: true,
      emissive,
      emissiveIntensity,
    });

  // Subtle leaning sparkle aura around the companion
  const auraHalo = createGlowHalo(form.accentColor, 1.55 * form.scale, 0.42);
  auraHalo.position.set(0, 0.42 * form.scale, 0);
  root.add(auraHalo);

  const heartSprite = makeEmoteSprite('heart');
  heartSprite.position.set(0, 1.15 * form.scale, 0);
  const zzzSprite = makeEmoteSprite('zzz');
  zzzSprite.position.set(0.22, 0.95 * form.scale, 0);
  root.add(heartSprite, zzzSprite);

  let emoteTimer = 0;
  let activeEmote: 'heart' | 'zzz' | 'none' = 'none';
  let squashY = 1.0;

  const disposeAll = () => {
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mm of mats) {
          // Do not dispose shared cached textures
          mm.dispose();
        }
      }
    });
  };

  // --- SPECKLED EGG RIG ---
  if (form.stage === 'egg') {
    const nestMat = flatMat(0x2a694f, 0.92);
    const nest = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 10), nestMat);
    nest.rotation.x = Math.PI / 2;
    nest.position.y = 0.09;
    bodyPivot.add(nest);

    let currentCrack: 0 | 1 | 2 = 0;
    const eggMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getEggTexture(0),
      roughness: 0.55,
      flatShading: true,
      emissive: form.emissiveColor,
      emissiveIntensity: form.emissiveIntensity,
    });
    const eggMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), eggMat);
    eggMesh.scale.set(0.86, 1.18, 0.86);
    eggMesh.position.y = 0.42;
    eggMesh.castShadow = true;
    bodyPivot.add(eggMesh);

    return {
      root,
      formId: form.id,
      triggerSquash(scaleY: number) {
        squashY = scaleY;
      },
      showEmote(kind, duration = 2.0) {
        activeEmote = kind;
        emoteTimer = kind === 'none' ? 0 : duration;
      },
      setCrackLevel(level) {
        if (level === currentCrack) return;
        currentCrack = level;
        eggMat.map = getEggTexture(level);
        eggMat.emissiveIntensity = level === 2 ? 0.42 : level === 1 ? 0.24 : 0.14;
        eggMat.needsUpdate = true;
      },
      animate(st) {
        if (!st.onScreen) return;
        squashY += (1 - squashY) * Math.min(1, st.dt * 10);
        const inv = 1 / Math.sqrt(Math.max(0.6, squashY));
        bodyPivot.scale.set(inv, squashY, inv);

        const wobbleAmp = st.reducedMotion ? 0.03 : 0.06 + st.crackLevel * 0.08;
        const wobbleFreq = 2.8 + st.crackLevel * 2.2;
        eggMesh.rotation.z = Math.sin(st.time * wobbleFreq) * wobbleAmp;
        eggMesh.rotation.x = Math.cos(st.time * wobbleFreq * 0.7) * wobbleAmp * 0.6;
        bodyPivot.position.y = Math.sin(st.time * 2.6) * (st.reducedMotion ? 0.02 : 0.07);

        (auraHalo.material as THREE.SpriteMaterial).color.setHex(st.auraColor);
        auraHalo.visible = !st.reducedMotion;

        if (emoteTimer > 0) {
          emoteTimer -= st.dt;
          heartSprite.visible = activeEmote === 'heart';
          heartSprite.position.y = 0.92 + Math.sin(st.time * 6) * 0.08;
        } else {
          heartSprite.visible = false;
          zzzSprite.visible = false;
        }
      },
      dispose: disposeAll,
    };
  }

  // --- PARAMETERIZED TATZELWURM RIG (Baby, 6 Young, 12 Grown) ---
  root.scale.setScalar(form.scale);

  const isGingerbread = form.feature === 'gingerbread';
  const bodyMat = isGingerbread
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getGingerbreadTexture(),
        roughness: 0.72,
        flatShading: true,
        emissive: form.emissiveColor,
        emissiveIntensity: form.emissiveIntensity,
      })
    : flatMat(form.bodyColor, 0.72, form.emissiveColor, form.emissiveIntensity);

  const bellyMat = flatMat(form.bellyColor, 0.82);
  const accentMat = flatMat(
    form.accentColor,
    form.feature === 'crystals' ? 0.3 : 0.68,
    form.feature === 'aurora' || form.feature === 'crystals' ? form.accentColor : 0x000000,
    form.feature === 'aurora' ? 0.65 : form.feature === 'crystals' ? 0.35 : 0,
  );

  // Chubby segmented lizard torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 9, 7), bodyMat);
  torso.scale.set(form.chubbiness, 0.88 * Math.sqrt(form.chubbiness), 1.32 / Math.sqrt(form.chubbiness));
  torso.position.set(0, 0.34, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Cozy light belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), bellyMat);
  belly.scale.set(form.chubbiness * 0.92, 0.68, 1.12);
  belly.position.set(0, 0.25, 0.06);
  bodyPivot.add(belly);

  // 4 stubby cat-lizard paws
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.12, 4, 6);
  const pawPositions: Array<[number, number, number]> = [
    [-0.22 * form.chubbiness, 0.14, 0.24],
    [0.22 * form.chubbiness, 0.14, 0.24],
    [-0.21 * form.chubbiness, 0.14, -0.22],
    [0.21 * form.chubbiness, 0.14, -0.22],
  ];
  const legs: THREE.Mesh[] = [];
  for (const [lx, ly, lz] of pawPositions) {
    const leg = new THREE.Mesh(legGeo, bodyMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    bodyPivot.add(leg);
    legs.push(leg);
  }

  // 3-segment wagging Tatzelwurm tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.3, -0.34);
  bodyPivot.add(tailPivot);

  const tailSeg1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 6), bodyMat);
  tailSeg1.scale.set(0.95, 0.85, 1.2 * form.tailLength);
  tailSeg1.position.set(0, 0.02, -0.14 * form.tailLength);
  tailSeg1.castShadow = true;

  const tailSeg2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.44 * form.tailLength, 7), bodyMat);
  tailSeg2.rotation.x = -Math.PI * 0.45;
  tailSeg2.position.set(0, 0.08, -0.38 * form.tailLength);
  tailSeg2.castShadow = true;

  const tailTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentMat);
  tailTip.position.set(0, 0.15, -0.58 * form.tailLength);
  tailPivot.add(tailSeg1, tailSeg2, tailTip);

  // Cat-like head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0.36);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), bodyMat);
  head.scale.set(1.06, 0.94, 0.96);
  head.castShadow = true;
  headPivot.add(head);

  // Soft muzzle & cute pink button nose
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 6), bellyMat);
  muzzle.scale.set(1.2, 0.78, 0.82);
  muzzle.position.set(0, -0.05, 0.2);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), flatMat(0xf08c8c, 0.5));
  nose.position.set(0, -0.01, 0.28);
  headPivot.add(muzzle, nose);

  // Pointy cat ears with rosy inner triangles
  const earGeo = new THREE.ConeGeometry(0.095, 0.22, 4);
  const innerEarMat = flatMat(0xf7b6ba, 0.7);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, bodyMat);
    ear.position.set(side * 0.16, 0.22, 0.01);
    ear.rotation.z = -side * 0.32;
    ear.castShadow = true;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 4), innerEarMat);
    inner.position.set(side * 0.16, 0.2, 0.055);
    inner.rotation.z = -side * 0.32;
    headPivot.add(ear, inner);
  }

  // Bright expressive eyes + shine dots + sleepy eyelids
  const eyeMat = flatMat(0x18201e, 0.2);
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyelids: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 6), eyeMat);
    eye.position.set(side * 0.105, 0.05, 0.21);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 5), shineMat);
    shine.position.set(side * 0.092, 0.07, 0.252);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), flatMat(0xf49ba1, 0.8));
    cheek.scale.set(1.1, 0.65, 0.5);
    cheek.position.set(side * 0.165, -0.04, 0.18);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.07, 0.05), bodyMat);
    lid.position.set(side * 0.105, 0.11, 0.225);
    lid.visible = false;
    eyelids.push(lid);
    headPivot.add(eye, shine, cheek, lid);
  }

  // Cute cat whiskers
  const whiskerMat = flatMat(0xfdf5e4, 0.6);
  for (const side of [-1, 1]) {
    for (const wy of [-0.02, -0.06]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.012), whiskerMat);
      w.position.set(side * 0.21, wy, 0.19);
      w.rotation.z = side * (wy === -0.02 ? 0.12 : -0.1);
      headPivot.add(w);
    }
  }

  // --- DATA-DRIVEN ELEMENTAL FEATURES ---
  let leftWing: THREE.Group | null = null;
  let rightWing: THREE.Group | null = null;

  if (form.feature === 'moss') {
    for (let i = 0; i < 3; i++) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095 - i * 0.014, 0), accentMat);
      tuft.position.set(0, 0.56 - i * 0.04, 0.1 - i * 0.2);
      bodyPivot.add(tuft);
    }
    const sprout = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 5), flatMat(0x28784d, 0.8));
    sprout.position.set(0, 0.68, 0.08);
    bodyPivot.add(sprout);
  } else if (form.feature === 'crystals') {
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 - i * 0.012, 0), accentMat);
      spike.scale.set(0.6, 1.5, 0.7);
      spike.position.set(0, 0.58 - i * 0.04, 0.14 - i * 0.17);
      spike.rotation.x = -0.25;
      bodyPivot.add(spike);
    }
  } else if (form.feature === 'fins') {
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), accentMat);
    dorsal.scale.set(0.32, 1, 1.6);
    dorsal.position.set(0, 0.58, -0.04);
    dorsal.rotation.x = -0.35;
    bodyPivot.add(dorsal);

    const tailFan = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.28, 5), accentMat);
    tailFan.scale.set(1.2, 1, 0.28);
    tailFan.rotation.x = -Math.PI * 0.5;
    tailFan.position.set(0, 0.14, -0.58 * form.tailLength);
    tailPivot.add(tailFan);
  } else if (form.feature === 'wings') {
    const wingGeo = new THREE.BoxGeometry(0.38, 0.05, 0.24);
    for (const side of [-1, 1]) {
      const wp = new THREE.Group();
      wp.position.set(side * 0.26 * form.chubbiness, 0.48, 0.04);
      const blade = new THREE.Mesh(wingGeo, bellyMat);
      blade.position.set(side * 0.18, 0, -0.02);
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), accentMat);
      feather.rotation.z = -side * Math.PI * 0.5;
      feather.position.set(side * 0.36, 0, -0.05);
      wp.add(blade, feather);
      bodyPivot.add(wp);
      if (side === -1) leftWing = wp;
      else rightWing = wp;
    }
  } else if (form.feature === 'gingerbread') {
    const buttonColors = [0xd9383a, 0xf2c94c, 0x2a8268];
    buttonColors.forEach((hex, idx) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), flatMat(hex, 0.45));
      btn.position.set(0, 0.57 - idx * 0.03, 0.12 - idx * 0.18);
      bodyPivot.add(btn);
    });
  } else if (form.feature === 'aurora') {
    for (let i = 0; i < 3; i++) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.095 - i * 0.012, 0), accentMat);
      star.position.set(0, 0.6 - i * 0.03, 0.1 - i * 0.2);
      bodyPivot.add(star);
    }
  }

  const tmpColor = new THREE.Color();

  return {
    root,
    formId: form.id,
    triggerSquash(scaleY: number) {
      squashY = scaleY;
    },
    showEmote(kind, duration = 2.2) {
      activeEmote = kind;
      emoteTimer = kind === 'none' ? 0 : duration;
    },
    setCrackLevel() {
      // Only applies to egg stage
    },
    animate(st) {
      if (!st.onScreen) return;

      squashY += (1 - squashY) * Math.min(1, st.dt * 10);
      const invXZ = 1 / Math.sqrt(Math.max(0.55, squashY));
      bodyPivot.scale.set(invXZ, squashY, invXZ);

      // Aurora color-shifting shimmer
      if (form.feature === 'aurora' && !st.reducedMotion) {
        const hue = (st.time * 0.09) % 1;
        tmpColor.setHSL(hue, 0.65, 0.62);
        bodyMat.emissive.copy(tmpColor);
        tmpColor.setHSL((hue + 0.22) % 1, 0.8, 0.68);
        accentMat.color.copy(tmpColor);
        accentMat.emissive.copy(tmpColor);
      }

      // Subtle leaning sparkle aura
      (auraHalo.material as THREE.SpriteMaterial).color.setHex(st.auraColor);
      auraHalo.visible = !st.reducedMotion;
      if (!st.reducedMotion) {
        const pulse = 1.45 + Math.sin(st.time * 3.1) * 0.15;
        auraHalo.scale.set(pulse * form.scale, pulse * form.scale, 1);
      }

      // Eyelids for napping or droopy/sleepy mood
      for (const lid of eyelids) {
        if (st.napping) {
          lid.visible = true;
          lid.position.y = 0.055;
        } else if (st.droopy) {
          lid.visible = true;
          lid.position.y = 0.088;
        } else {
          lid.visible = false;
        }
      }

      if (st.napping) {
        bodyPivot.position.y = -0.06;
        bodyPivot.rotation.x = 0.12;
        headPivot.rotation.x = 0.35;
        headPivot.rotation.z = 0.18;
        tailPivot.rotation.y = 0.72;
        for (const leg of legs) leg.rotation.x = -0.8;
      } else if (st.gliding) {
        bodyPivot.position.y = 0.22 + Math.sin(st.time * 8) * 0.06;
        bodyPivot.rotation.x = -0.15;
        headPivot.rotation.x = -0.1;
        headPivot.rotation.z = 0;
        tailPivot.rotation.y = Math.sin(st.time * 10) * 0.35;
        for (const leg of legs) leg.rotation.x = 0.55;
      } else if (st.sledding) {
        bodyPivot.position.y = 0.05;
        bodyPivot.rotation.x = -0.12;
        headPivot.rotation.x = -0.08;
        headPivot.rotation.z = Math.sin(st.time * 6) * 0.08;
        tailPivot.rotation.y = Math.sin(st.time * 12) * 0.35;
        for (const leg of legs) leg.rotation.x = -0.6;
      } else if (st.speed > 0.3) {
        const freq = st.droopy ? 5.5 : 8.5 + st.speed * 0.65;
        const hopAmp = st.reducedMotion ? 0.05 : st.droopy ? 0.08 : 0.18;
        bodyPivot.position.y = Math.abs(Math.sin(st.time * freq)) * hopAmp;
        bodyPivot.rotation.x = 0.1;
        headPivot.rotation.x = -0.06;
        headPivot.rotation.z = Math.sin(st.time * freq) * 0.06;
        tailPivot.rotation.y = Math.sin(st.time * freq) * 0.42;
        legs[0].rotation.x = Math.sin(st.time * freq) * 0.75;
        legs[1].rotation.x = -Math.sin(st.time * freq) * 0.75;
        legs[2].rotation.x = -Math.sin(st.time * freq) * 0.75;
        legs[3].rotation.x = Math.sin(st.time * freq) * 0.75;
      } else if (st.sitting) {
        bodyPivot.position.y = -0.02 + Math.sin(st.time * 2.2) * 0.018;
        bodyPivot.rotation.x = -0.22;
        headPivot.rotation.x = st.droopy ? 0.22 : 0.14;
        headPivot.rotation.z = Math.sin(st.time * 1.5) * 0.07;
        tailPivot.rotation.y = Math.sin(st.time * 3.0) * 0.28;
        legs[0].rotation.x = 0.2;
        legs[1].rotation.x = 0.2;
        legs[2].rotation.x = -0.9;
        legs[3].rotation.x = -0.9;
      } else {
        bodyPivot.position.y = Math.sin(st.time * 2.8) * 0.025;
        bodyPivot.rotation.x = 0;
        headPivot.rotation.x = st.droopy ? 0.18 : 0;
        headPivot.rotation.z = Math.sin(st.time * 1.8) * 0.05;
        tailPivot.rotation.y = Math.sin(st.time * 4.2) * 0.34;
        for (const leg of legs) leg.rotation.x *= Math.exp(-10 * st.dt);
      }

      if (leftWing && rightWing) {
        const flapFreq = st.gliding ? 16 : st.speed > 0.3 ? 11 : 3.2;
        const flapAmp = st.reducedMotion ? 0.12 : st.gliding ? 0.65 : st.speed > 0.3 ? 0.42 : 0.18;
        const angle = Math.sin(st.time * flapFreq) * flapAmp + 0.15;
        leftWing.rotation.z = -angle;
        rightWing.rotation.z = angle;
      }

      // Floating hearts / Zzz emotes
      if (st.napping) {
        zzzSprite.visible = true;
        zzzSprite.position.y = 0.88 + ((st.time * 0.45) % 0.55);
        heartSprite.visible = false;
      } else if (emoteTimer > 0) {
        emoteTimer -= st.dt;
        heartSprite.visible = activeEmote === 'heart';
        zzzSprite.visible = activeEmote === 'zzz';
        heartSprite.position.y = 1.05 + Math.sin(st.time * 6) * 0.1;
      } else {
        heartSprite.visible = false;
        zzzSprite.visible = false;
      }
    },
    dispose: disposeAll,
  };
}
