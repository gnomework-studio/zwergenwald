import * as THREE from 'three';
import type { HeightmapTerrain } from '../../world/HeightmapTerrain';

let cachedHaloTex: THREE.CanvasTexture | null = null;

function getGlowHaloTexture(): THREE.CanvasTexture | null {
  if (cachedHaloTex) return cachedHaloTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 184, 76, 0.45)');
  g.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedHaloTex = new THREE.CanvasTexture(c);
  cachedHaloTex.colorSpace = THREE.SRGBColorSpace;
  cachedHaloTex.userData.shared = true;
  return cachedHaloTex;
}

/** Lightweight warm additive glow halo sprite for lanterns, shrines, and chalets. */
export function createGlowHalo(color = 0xffbe55, scale = 2.6, opacity = 0.72): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getGlowHaloTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

/** Draped festive Christmas pine garland with alternating warm gold and red bulbs. */
export function createFestiveGarland(start: THREE.Vector3, end: THREE.Vector3, sag = 1.15): THREE.Group {
  const group = new THREE.Group();
  const steps = 10;
  const bulbGeo = new THREE.SphereGeometry(0.11, 6, 6);
  const pineGeo = new THREE.DodecahedronGeometry(0.16, 0);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1a6958, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xffb830,
    emissiveIntensity: 2.2,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xff5a5a,
    emissive: 0xd9383a,
    emissiveIntensity: 1.8,
  });

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);

    if (i > 0 && i < steps) {
      const tuft = new THREE.Mesh(pineGeo, pineMat);
      tuft.position.copy(p);
      group.add(tuft);

      const bulb = new THREE.Mesh(bulbGeo, i % 2 === 0 ? goldMat : redMat);
      bulb.position.copy(p).add(new THREE.Vector3(0, -0.18, 0));
      group.add(bulb);
    }
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 14, 0.045, 5, false),
    pineMat,
  );
  group.add(cord);
  return group;
}

/** Carved wooden Tyrolean Hiking Trail-Stamp Kiosk (Stempelstelle). */
export function createTrailStampPost(): {
  group: THREE.Group;
  orb: THREE.Mesh;
  halo: THREE.Sprite;
  setStamped: (stamped: boolean) => void;
} {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x734e30, flatShading: true });
  const snow = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, flatShading: true });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.85, 6), wood);
  post.position.y = 0.92;
  post.castShadow = true;

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.56), wood);
  box.position.y = 1.9;
  box.castShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.45, 4), snow);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.48;

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf4d158,
      emissive: 0xffb326,
      emissiveIntensity: 1.8,
      flatShading: true,
    }),
  );
  orb.position.set(0, 1.9, 0.36);

  const halo = createGlowHalo(0xffd266, 2.0, 0.65);
  halo.position.set(0, 1.95, 0.36);

  group.add(post, box, roof, orb, halo);

  return {
    group,
    orb,
    halo,
    setStamped(stamped: boolean) {
      const m = orb.material as THREE.MeshStandardMaterial;
      m.color.setHex(stamped ? 0x72ebaa : 0xf4d158);
      m.emissive.setHex(stamped ? 0x38b874 : 0xffb326);
      m.emissiveIntensity = stamped ? 1.2 : 2.2;
      halo.material.color.setHex(stamped ? 0x72ebaa : 0xffd266);
    },
  };
}

/** Wooden Alpine Sled Launch Ramp with snow trim and festive side pennants. */
export function createWoodenSledRamp(): THREE.Group {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x865933, flatShading: true });
  const red = new THREE.MeshStandardMaterial({ color: 0xd9383a, flatShading: true });
  const snow = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, flatShading: true });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 5.4), wood);
  deck.position.set(0, 0.75, 0);
  deck.rotation.x = 0.24;
  deck.castShadow = true;
  deck.receiveShadow = true;

  const snowTop = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.1, 5.1), snow);
  snowTop.position.set(0, 0.9, 0);
  snowTop.rotation.x = 0.24;

  for (const sx of [-2.05, 2.05]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 5), wood);
    pole.position.set(sx, 1.4, -2.3);
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 3), red);
    flag.rotation.z = -Math.PI / 2;
    flag.position.set(sx + 0.32, 2.25, -2.3);
    group.add(pole, flag);
  }

  group.add(deck, snowTop);
  return group;
}

/** Rising curling chimney smoke plumes for chalets, gnome burrows, and mountain caves. */
export class ChimneySmokeSystem {
  public readonly group = new THREE.Group();
  private puffs: Array<{
    mesh: THREE.Mesh;
    origin: THREE.Vector3;
    age: number;
    maxAge: number;
    phase: number;
  }> = [];

  constructor(origins: THREE.Vector3[]) {
    const geo = new THREE.IcosahedronGeometry(0.32, 0);
    for (const origin of origins) {
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xf2f6fa,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(origin);
        this.group.add(mesh);
        this.puffs.push({
          mesh,
          origin: origin.clone(),
          age: (i / 4) * 3.4,
          maxAge: 3.4,
          phase: i * 1.7 + origin.x,
        });
      }
    }
  }

  update(dt: number, time: number): void {
    for (const p of this.puffs) {
      p.age += dt;
      if (p.age >= p.maxAge) p.age -= p.maxAge;
      const t = p.age / p.maxAge;
      p.mesh.position.set(
        p.origin.x + Math.sin(time * 1.1 + p.phase) * 0.55 * t,
        p.origin.y + t * 4.4,
        p.origin.z + Math.cos(time * 0.9 + p.phase) * 0.45 * t,
      );
      const scale = 0.55 + t * 1.5;
      p.mesh.scale.setScalar(scale);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.42;
    }
  }
}

/** Cozy hopping snow hares & fluttering alpine robins that playfully scatter when Seppi nears. */
export class AlpineWildlifeSystem {
  public readonly group = new THREE.Group();
  private critters: Array<{
    kind: 'hare' | 'robin';
    mesh: THREE.Group;
    home: THREE.Vector3;
    pos: THREE.Vector3;
    yaw: number;
    phase: number;
    scaredTimer: number;
  }> = [];

  constructor(
    terrain: HeightmapTerrain,
    spawns: Array<{ kind: 'hare' | 'robin'; x: number; z: number }>,
  ) {
    const white = new THREE.MeshStandardMaterial({ color: 0xfafcff, flatShading: true });
    const brown = new THREE.MeshStandardMaterial({ color: 0x7b5638, flatShading: true });
    const redBreast = new THREE.MeshStandardMaterial({ color: 0xd9483b, flatShading: true });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, flatShading: true });

    spawns.forEach((s, idx) => {
      const y = terrain.getHeight(s.x, s.z);
      const g = new THREE.Group();
      if (s.kind === 'hare') {
        const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), white);
        body.scale.set(0.9, 0.85, 1.25);
        body.position.y = 0.22;
        const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), white);
        head.position.set(0, 0.36, 0.22);
        const earL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.06), white);
        earL.position.set(-0.06, 0.52, 0.18);
        const earR = earL.clone();
        earR.position.x = 0.06;
        const tail = new THREE.Mesh(new THREE.SphereGeometry(0.08, 5, 5), white);
        tail.position.set(0, 0.22, -0.28);
        g.add(body, head, earL, earR, tail);
      } else {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), brown);
        body.position.y = 0.2;
        const breast = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), redBreast);
        breast.position.set(0, 0.19, 0.08);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), beakMat);
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 0.22, 0.2);
        g.add(body, breast, beak);
      }
      g.position.set(s.x, y, s.z);
      this.group.add(g);
      this.critters.push({
        kind: s.kind,
        mesh: g,
        home: new THREE.Vector3(s.x, y, s.z),
        pos: new THREE.Vector3(s.x, y, s.z),
        yaw: idx * 1.4,
        phase: idx * 1.9,
        scaredTimer: 0,
      });
    });
  }

  update(dt: number, time: number, playerPos: THREE.Vector3, terrain: HeightmapTerrain): void {
    for (const c of this.critters) {
      const dist = c.pos.distanceTo(playerPos);
      if (dist < 4.5) {
        c.scaredTimer = 1.6;
        c.yaw = Math.atan2(c.pos.x - playerPos.x, c.pos.z - playerPos.z);
      }

      if (c.scaredTimer > 0) {
        c.scaredTimer -= dt;
        const spd = c.kind === 'robin' ? 5.2 : 3.6;
        c.pos.x += Math.sin(c.yaw) * spd * dt;
        c.pos.z += Math.cos(c.yaw) * spd * dt;
        const gy = terrain.getHeight(c.pos.x, c.pos.z);
        const hop =
          c.kind === 'robin'
            ? 0.9 + Math.abs(Math.sin(time * 16 + c.phase)) * 0.7
            : Math.abs(Math.sin(time * 12 + c.phase)) * 0.45;
        c.pos.y = gy + hop;
      } else {
        // Gently wander back near home
        const dx = c.home.x + Math.cos(time * 0.4 + c.phase) * 2.5 - c.pos.x;
        const dz = c.home.z + Math.sin(time * 0.4 + c.phase) * 2.5 - c.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.4) {
          c.pos.x += (dx / d) * 0.8 * dt;
          c.pos.z += (dz / d) * 0.8 * dt;
          c.yaw = Math.atan2(dx, dz);
        }
        const gy = terrain.getHeight(c.pos.x, c.pos.z);
        c.pos.y = gy + Math.abs(Math.sin(time * 4.5 + c.phase)) * 0.14;
      }
      c.mesh.position.copy(c.pos);
      c.mesh.rotation.y = c.yaw;
    }
  }
}

/** Expressive floating gnome emote icon (!, ♥, 🎵) gently bobbing overhead. */
export function createEmoteSprite(symbol: string, bgColor = '#d9383a'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  ctx.beginPath();
  ctx.arc(48, 44, 34, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffe599';
  ctx.stroke();

  // Speech bubble pointer
  ctx.beginPath();
  ctx.moveTo(38, 74);
  ctx.lineTo(48, 90);
  ctx.lineTo(58, 74);
  ctx.closePath();
  ctx.fillStyle = '#ffe599';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillStyle = '#fff9ec';
  ctx.fillText(symbol, 48, 45);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  sp.scale.set(0.72, 0.72, 1);
  return sp;
}
