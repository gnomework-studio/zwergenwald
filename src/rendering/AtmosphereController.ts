import * as THREE from 'three';
import { createAuroraRibbon } from '../assets/builders/AlpineProps';
import { createGlowHalo } from '../assets/builders/CozyDetails';

interface ActLightingPreset {
  name: string;
  skyTop: number;
  skyHorizon: number;
  sunGlow: number;
  cloudColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  starOpacity: number;
}

export const ACT_PRESETS: readonly ActLightingPreset[] = [
  {
    name: 'Act I — Crisp Alpine Afternoon',
    skyTop: 0x3588d1,
    skyHorizon: 0xc2e4fa,
    sunGlow: 0xfff3cf,
    cloudColor: 0xffffff,
    fogColor: 0xcce6f7,
    fogDensity: 0.0048,
    sunColor: 0xfff6e0,
    sunIntensity: 1.9,
    sunPos: [38, 52, 28],
    hemiSky: 0xd8efff,
    hemiGround: 0x5c7288,
    hemiIntensity: 1.08,
    starOpacity: 0.0,
  },
  {
    name: 'Act II — Golden Winter Sunbeams',
    skyTop: 0x4574b5,
    skyHorizon: 0xfac88e,
    sunGlow: 0xffd27a,
    cloudColor: 0xffe8cc,
    fogColor: 0xf0d2ae,
    fogDensity: 0.0052,
    sunColor: 0xffcc7a,
    sunIntensity: 1.7,
    sunPos: [54, 28, 20],
    hemiSky: 0xffe4bd,
    hemiGround: 0x625a78,
    hemiIntensity: 0.98,
    starOpacity: 0.08,
  },
  {
    name: 'Act III — Tyrolean Alpenglow',
    skyTop: 0x263068,
    skyHorizon: 0xea8096,
    sunGlow: 0xff9a8a,
    cloudColor: 0xf4b6c4,
    fogColor: 0x9c688a,
    fogDensity: 0.0058,
    sunColor: 0xff94a5,
    sunIntensity: 1.2,
    sunPos: [-48, 20, -24],
    hemiSky: 0xeaa0b8,
    hemiGround: 0x3d3f64,
    hemiIntensity: 0.88,
    starOpacity: 0.48,
  },
  {
    name: 'Act IV — Starry Christmas Eve',
    skyTop: 0x0a122a,
    skyHorizon: 0x213868,
    sunGlow: 0xa6ccff,
    cloudColor: 0x3a527c,
    fogColor: 0x1a2d54,
    fogDensity: 0.006,
    sunColor: 0xa4c6ff,
    sunIntensity: 0.85,
    sunPos: [-32, 46, -34],
    hemiSky: 0x6284c9,
    hemiGround: 0x1d2740,
    hemiIntensity: 0.8,
    starOpacity: 1.0,
  },
];

export class AtmosphereController {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  private readonly skyMesh: THREE.Mesh;
  private readonly skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunGlowColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  private readonly celestialGroup = new THREE.Group();
  private readonly celestialDiscMat: THREE.MeshBasicMaterial;
  private readonly celestialHalo: THREE.Sprite;
  private readonly cloudsGroup = new THREE.Group();
  private readonly cloudMat: THREE.MeshStandardMaterial;
  private readonly cloudEntries: Array<{ mesh: THREE.Group; baseAngle: number; radius: number; y: number; speed: number }> = [];
  private readonly stars: THREE.Points;
  private readonly aurora = createAuroraRibbon();
  private readonly fog: THREE.FogExp2;

  private targetAct = 0;
  private currentBlend = 0;
  private finaleAuroraBoost = false;

  constructor(scene: THREE.Scene) {
    this.fog = new THREE.FogExp2(ACT_PRESETS[0].fogColor, ACT_PRESETS[0].fogDensity);
    scene.fog = this.fog;

    this.hemiLight = new THREE.HemisphereLight(
      ACT_PRESETS[0].hemiSky,
      ACT_PRESETS[0].hemiGround,
      ACT_PRESETS[0].hemiIntensity,
    );
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(ACT_PRESETS[0].sunColor, ACT_PRESETS[0].sunIntensity);
    this.sunLight.position.set(...ACT_PRESETS[0].sunPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 140;
    // Tighter shadow frustum around Seppi for noticeably crisper character & chalet shadows!
    const d = 30;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Rich storybook sky dome shader with warm sun/moon atmospheric scatter
    const initSunDir = new THREE.Vector3(...ACT_PRESETS[0].sunPos).normalize();
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(ACT_PRESETS[0].skyTop) },
      uHorizonColor: { value: new THREE.Color(ACT_PRESETS[0].skyHorizon) },
      uSunGlowColor: { value: new THREE.Color(ACT_PRESETS[0].sunGlow) },
      uSunDir: { value: initSunDir },
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(210, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = position;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunGlowColor;
          uniform vec3 uSunDir;
          varying vec3 vWorldPos;
          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = clamp(dir.y * 1.45, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.72));
            float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
            float glow = pow(sunAmt, 7.0) * 0.32 + pow(sunAmt, 42.0) * 0.25;
            col = mix(col, uSunGlowColor, clamp(glow, 0.0, 0.55));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    scene.add(this.skyMesh);

    // Glowing Alpine Sun / Christmas Eve Moon disc + soft atmospheric halo
    this.celestialDiscMat = new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      fog: false,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(new THREE.SphereGeometry(7.2, 14, 12), this.celestialDiscMat);
    this.celestialHalo = createGlowHalo(0xffe69c, 42, 0.65);
    this.celestialHalo.material.fog = false;
    this.celestialGroup.add(disc, this.celestialHalo);
    scene.add(this.celestialGroup);

    // Fluffy drifting stylized alpine clouds high over Tannheimer Tal
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      flatShading: false,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    const puffGeo = new THREE.SphereGeometry(1, 8, 7);
    const cloudCount = 10;
    for (let i = 0; i < cloudCount; i++) {
      const c = new THREE.Group();
      const puffs: Array<[number, number, number, number, number, number]> = [
        [0, 0.6, 0, 4.8, 2.5, 3.4],
        [-3.6, 0.1, 0.6, 3.4, 2.0, 2.6],
        [3.7, 0.2, -0.4, 3.6, 2.1, 2.7],
        [1.1, 1.4, 0.4, 3.0, 1.9, 2.4],
      ];
      for (const [px, py, pz, sx, sy, sz] of puffs) {
        const p = new THREE.Mesh(puffGeo, this.cloudMat);
        p.position.set(px, py, pz);
        p.scale.set(sx, sy, sz);
        c.add(p);
      }
      const scale = 0.85 + ((i * 17) % 6) * 0.14;
      c.scale.setScalar(scale);
      this.cloudsGroup.add(c);
      this.cloudEntries.push({
        mesh: c,
        baseAngle: (i / cloudCount) * Math.PI * 2 + (i % 3) * 0.22,
        radius: 82 + ((i * 23) % 44),
        y: 44 + ((i * 7) % 14),
        speed: 0.006 + (i % 4) * 0.0025,
      });
    }
    scene.add(this.cloudsGroup);

    // Twinkling Christmas Eve starfield
    const starCount = 440;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 185;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xfff6d4,
        size: 1.7,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    scene.add(this.stars);
    scene.add(this.aurora.mesh);
  }

  setFinaleAuroraBoost(enabled: boolean): void {
    this.finaleAuroraBoost = enabled;
  }

  setAct(actIndex: number, immediate = false): void {
    this.targetAct = Math.max(0, Math.min(ACT_PRESETS.length - 1, actIndex));
    if (immediate) {
      this.currentBlend = this.targetAct;
      this.applyBlend(this.currentBlend);
    }
  }

  getActName(): string {
    return ACT_PRESETS[this.targetAct].name;
  }

  setShadowQuality(quality: 'low' | 'medium' | 'high'): void {
    this.sunLight.castShadow = quality !== 'low';
    this.cloudsGroup.visible = quality !== 'low';
    const size = quality === 'high' ? 1536 : 768;
    if (this.sunLight.shadow.mapSize.x !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  update(dt: number, focusPos: THREE.Vector3, time: number): void {
    if (Math.abs(this.targetAct - this.currentBlend) > 0.001) {
      this.currentBlend += (this.targetAct - this.currentBlend) * Math.min(1, dt * 1.15);
      this.applyBlend(this.currentBlend);
    }

    const idxA = Math.floor(this.currentBlend);
    const idxB = Math.min(ACT_PRESETS.length - 1, idxA + 1);
    const t = this.currentBlend - idxA;
    const pA = ACT_PRESETS[idxA].sunPos;
    const pB = ACT_PRESETS[idxB].sunPos;
    const sx = THREE.MathUtils.lerp(pA[0], pB[0], t);
    const sy = THREE.MathUtils.lerp(pA[1], pB[1], t);
    const sz = THREE.MathUtils.lerp(pA[2], pB[2], t);

    this.sunLight.target.position.set(focusPos.x, focusPos.y, focusPos.z);
    this.sunLight.position.set(focusPos.x + sx, focusPos.y + sy, focusPos.z + sz);

    // Keep celestial Sun/Moon & sky scatter synced with the directional light
    const sunDir = this.skyUniforms.uSunDir.value.set(sx, sy, sz).normalize();
    this.celestialGroup.position.set(
      focusPos.x + sunDir.x * 165,
      Math.max(18, sunDir.y * 165),
      focusPos.z + sunDir.z * 165,
    );

    this.skyMesh.position.set(focusPos.x, 0, focusPos.z);
    this.stars.position.set(focusPos.x, 0, focusPos.z);
    this.stars.rotation.y = time * 0.005;

    // Slowly drift fluffy alpine clouds across the valley sky
    if (this.cloudsGroup.visible) {
      this.cloudsGroup.position.set(focusPos.x, 0, focusPos.z);
      for (const ce of this.cloudEntries) {
        const ang = ce.baseAngle + time * ce.speed;
        ce.mesh.position.set(Math.cos(ang) * ce.radius, ce.y, Math.sin(ang) * ce.radius);
        ce.mesh.rotation.y = -ang + Math.PI / 2;
      }
    }

    this.aurora.mesh.position.set(focusPos.x, 58, focusPos.z);
    const baseAurora = Math.max(0, (this.currentBlend - 2.15) * 0.75);
    this.aurora.update(time, this.finaleAuroraBoost ? 0.85 : baseAurora);
  }

  private applyBlend(blend: number): void {
    const idxA = Math.floor(blend);
    const idxB = Math.min(ACT_PRESETS.length - 1, idxA + 1);
    const t = blend - idxA;
    const a = ACT_PRESETS[idxA];
    const b = ACT_PRESETS[idxB];

    this.skyUniforms.uTopColor.value
      .setHex(a.skyTop)
      .lerp(new THREE.Color(b.skyTop), t);
    this.skyUniforms.uHorizonColor.value
      .setHex(a.skyHorizon)
      .lerp(new THREE.Color(b.skyHorizon), t);
    this.skyUniforms.uSunGlowColor.value
      .setHex(a.sunGlow)
      .lerp(new THREE.Color(b.sunGlow), t);

    this.celestialDiscMat.color.copy(this.skyUniforms.uSunGlowColor.value).lerp(new THREE.Color(0xffffff), 0.45);
    (this.celestialHalo.material as THREE.SpriteMaterial).color.copy(this.skyUniforms.uSunGlowColor.value);
    this.cloudMat.color.setHex(a.cloudColor).lerp(new THREE.Color(b.cloudColor), t);
    this.cloudMat.opacity = THREE.MathUtils.lerp(0.92, 0.42, Math.max(0, (blend - 2) / 1));

    this.fog.color.setHex(a.fogColor).lerp(new THREE.Color(b.fogColor), t);
    this.fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);

    this.sunLight.color.setHex(a.sunColor).lerp(new THREE.Color(b.sunColor), t);
    this.sunLight.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);

    this.hemiLight.color.setHex(a.hemiSky).lerp(new THREE.Color(b.hemiSky), t);
    this.hemiLight.groundColor.setHex(a.hemiGround).lerp(new THREE.Color(b.hemiGround), t);
    this.hemiLight.intensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);

    const starMat = this.stars.material as THREE.PointsMaterial;
    starMat.opacity = THREE.MathUtils.lerp(a.starOpacity, b.starOpacity, t);
  }
}
