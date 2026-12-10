import * as THREE from 'three';
import { createAuroraRibbon } from '../assets/builders/AlpineProps';

interface ActLightingPreset {
  name: string;
  skyTop: number;
  skyHorizon: number;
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
    skyTop: 0x3b8fd4,
    skyHorizon: 0xbde0f7,
    fogColor: 0xc8e3f5,
    fogDensity: 0.0052,
    sunColor: 0xfff6e0,
    sunIntensity: 1.85,
    sunPos: [38, 52, 28],
    hemiSky: 0xd4ecff,
    hemiGround: 0x5c7288,
    hemiIntensity: 1.05,
    starOpacity: 0.0,
  },
  {
    name: 'Act II — Golden Winter Sunbeams',
    skyTop: 0x4d7cb8,
    skyHorizon: 0xf7c58c,
    fogColor: 0xeed0ad,
    fogDensity: 0.0056,
    sunColor: 0xffcc7a,
    sunIntensity: 1.65,
    sunPos: [54, 28, 20],
    hemiSky: 0xffe2b8,
    hemiGround: 0x615975,
    hemiIntensity: 0.95,
    starOpacity: 0.08,
  },
  {
    name: 'Act III — Tyrolean Alpenglow',
    skyTop: 0x2b346b,
    skyHorizon: 0xe67c92,
    fogColor: 0x9b6687,
    fogDensity: 0.0062,
    sunColor: 0xff8ea0,
    sunIntensity: 1.15,
    sunPos: [-48, 18, -24],
    hemiSky: 0xe69ab5,
    hemiGround: 0x3b3d61,
    hemiIntensity: 0.85,
    starOpacity: 0.45,
  },
  {
    name: 'Act IV — Starry Christmas Eve',
    skyTop: 0x0b132b,
    skyHorizon: 0x223866,
    fogColor: 0x1a2c52,
    fogDensity: 0.0065,
    sunColor: 0x9ec0ff,
    sunIntensity: 0.78,
    sunPos: [-32, 46, -34],
    hemiSky: 0x5d7ec2,
    hemiGround: 0x1d2740,
    hemiIntensity: 0.75,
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
  };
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
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 150;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Gradient sky dome shader
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(ACT_PRESETS[0].skyTop) },
      uHorizonColor: { value: new THREE.Color(ACT_PRESETS[0].skyHorizon) },
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(210, 20, 14),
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
          varying vec3 vWorldPos;
          void main() {
            float h = clamp(normalize(vWorldPos).y * 1.45, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.72));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    scene.add(this.skyMesh);

    // Twinkling Christmas Eve starfield
    const starCount = 420;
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
        size: 1.65,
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
    const size = quality === 'high' ? 1024 : 512;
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
    this.skyMesh.position.set(focusPos.x, 0, focusPos.z);
    this.stars.position.set(focusPos.x, 0, focusPos.z);
    this.stars.rotation.y = time * 0.005;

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
