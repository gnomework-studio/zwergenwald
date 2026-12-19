import * as THREE from 'three';

/**
 * Pure CPU mirror of the fragment shader's camera-to-player sight-corridor visibility factor.
 * Returns 1.0 when completely opaque, or ~0.02..0.99 when between the camera and Seppi.
 */
export function computeOcclusionVisibility(
  point: THREE.Vector3,
  camPos: THREE.Vector3,
  playerChestPos: THREE.Vector3,
): number {
  if (point.y <= playerChestPos.y - 0.85) return 1.0;

  const segX = playerChestPos.x - camPos.x;
  const segY = playerChestPos.y - camPos.y;
  const segZ = playerChestPos.z - camPos.z;
  const segLenSq = Math.max(0.001, segX * segX + segY * segY + segZ * segZ);

  const px = point.x - camPos.x;
  const py = point.y - camPos.y;
  const pz = point.z - camPos.z;
  const t = (px * segX + py * segY + pz * segZ) / segLenSq;
  if (t <= 0.03 || t >= 0.92) return 1.0;

  const cx = camPos.x + segX * t;
  const cy = camPos.y + segY * t;
  const cz = camPos.z + segZ * t;
  const dist = Math.hypot(point.x - cx, point.y - cy, point.z - cz);
  const radius = 1.15 + (2.45 - 1.15) * t;
  if (dist >= radius) return 1.0;

  const smoothstep = (e0: number, e1: number, x: number): number => {
    const u = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-5, e1 - e0)));
    return u * u * (3 - 2 * u);
  };
  const edge = smoothstep(radius * 0.34, radius, dist);
  const minVis = 0.02 + (0.16 - 0.02) * smoothstep(0.18, 0.55, t);
  return minVis + (1.0 - minVis) * edge;
}

const FRAG_COMMON_INJECT = `
#include <common>
varying vec3 vOccWorldPos;
uniform vec3 uOccCamPos;
uniform vec3 uOccPlayerPos;
uniform float uOccEnabled;

float occBayer4(vec2 p) {
  vec2 c = floor(mod(p, 4.0));
  float x = c.x;
  float y = c.y;
  float row0 = (x < 0.5) ? 0.0 : (x < 1.5) ? 8.0 : (x < 2.5) ? 2.0 : 10.0;
  float row1 = (x < 0.5) ? 12.0 : (x < 1.5) ? 4.0 : (x < 2.5) ? 14.0 : 6.0;
  float row2 = (x < 0.5) ? 3.0 : (x < 1.5) ? 11.0 : (x < 2.5) ? 1.0 : 9.0;
  float row3 = (x < 0.5) ? 15.0 : (x < 1.5) ? 7.0 : (x < 2.5) ? 13.0 : 5.0;
  float v = (y < 0.5) ? row0 : (y < 1.5) ? row1 : (y < 2.5) ? row2 : row3;
  return (v + 0.5) / 16.0;
}
`;

const FRAG_CLIP_INJECT = `
#include <clipping_planes_fragment>
if (uOccEnabled > 0.5 && vOccWorldPos.y > uOccPlayerPos.y - 0.85) {
  vec3 occSeg = uOccPlayerPos - uOccCamPos;
  float occSegLenSq = max(0.001, dot(occSeg, occSeg));
  float occT = dot(vOccWorldPos - uOccCamPos, occSeg) / occSegLenSq;
  if (occT > 0.03 && occT < 0.92) {
    vec3 occClosest = uOccCamPos + occSeg * occT;
    float occDist = length(vOccWorldPos - occClosest);
    float occRadius = mix(1.15, 2.45, occT);
    if (occDist < occRadius) {
      float occEdge = smoothstep(occRadius * 0.34, occRadius, occDist);
      float occMinVis = mix(0.02, 0.16, smoothstep(0.18, 0.55, occT));
      float occVis = mix(occMinVis, 1.0, occEdge);
      if (occVis < occBayer4(gl_FragCoord.xy)) {
        discard;
      }
    }
  }
}
`;

const VERT_COMMON_INJECT = `
#include <common>
varying vec3 vOccWorldPos;
`;

const VERT_PROJECT_INJECT = `
#include <project_vertex>
vec4 occWorldPos = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  occWorldPos = instanceMatrix * occWorldPos;
#endif
occWorldPos = modelMatrix * occWorldPos;
vOccWorldPos = occWorldPos.xyz;
`;

/**
 * Screen-space dithered camera occlusion fade (Nintendo / Animal Crossing style).
 * Automatically makes spruce trees (including InstancedMesh forests), chalets,
 * covered bridge roofs, burrows, and props softly transparent whenever they pass
 * between the camera and Seppi, while keeping shadows intact and costing zero raycasts.
 */
export class OcclusionFadeSystem {
  public readonly uniforms = {
    uOccCamPos: { value: new THREE.Vector3() },
    uOccPlayerPos: { value: new THREE.Vector3() },
    uOccEnabled: { value: 1.0 },
  };

  setEnabled(enabled: boolean): void {
    this.uniforms.uOccEnabled.value = enabled ? 1.0 : 0.0;
  }

  update(cameraPos: THREE.Vector3, playerPos: THREE.Vector3): void {
    this.uniforms.uOccCamPos.value.copy(cameraPos);
    this.uniforms.uOccPlayerPos.value.set(playerPos.x, playerPos.y + 1.15, playerPos.z);
  }

  /**
   * Walks a zone scene graph and injects the shared sight-corridor cutout shader
   * into all occludable solid meshes & InstancedMeshes, skipping terrain, sky,
   * characters, particles, and any subtree marked with `userData.noOcclusionFade = true`.
   */
  attachToZone(root: THREE.Object3D): number {
    let patchedCount = 0;
    const visit = (obj: THREE.Object3D) => {
      if (obj.userData?.noOcclusionFade || obj.name === 'terrain') return;

      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (this.patchMaterial(mat)) {
            patchedCount++;
          }
        }
      }

      for (const child of obj.children) {
        visit(child);
      }
    };
    visit(root);
    return patchedCount;
  }

  private patchMaterial(mat: THREE.Material | null | undefined): boolean {
    if (!mat) return false;
    if (mat.userData?.__occFadeApplied) return false;
    // Skip sprites, particle points, lines, or already highly-transparent glow halos/glass
    if (
      !(
        mat instanceof THREE.MeshStandardMaterial ||
        mat instanceof THREE.MeshLambertMaterial ||
        mat instanceof THREE.MeshPhongMaterial ||
        mat instanceof THREE.MeshBasicMaterial
      )
    ) {
      return false;
    }
    if (mat.transparent && mat.opacity < 0.72) return false;

    const prevOnBeforeCompile = mat.onBeforeCompile;
    const prevCacheKey = mat.customProgramCacheKey?.bind(mat);
    const sharedUniforms = this.uniforms;

    mat.userData = { ...(mat.userData ?? {}), __occFadeApplied: true };
    mat.customProgramCacheKey = () => {
      const base = prevCacheKey ? prevCacheKey() : '';
      return base ? `${base}|occ_dither_v1` : 'occ_dither_v1';
    };
    mat.onBeforeCompile = (shader, renderer) => {
      if (prevOnBeforeCompile) {
        prevOnBeforeCompile(shader, renderer);
      }
      shader.uniforms.uOccCamPos = sharedUniforms.uOccCamPos;
      shader.uniforms.uOccPlayerPos = sharedUniforms.uOccPlayerPos;
      shader.uniforms.uOccEnabled = sharedUniforms.uOccEnabled;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', VERT_COMMON_INJECT)
        .replace('#include <project_vertex>', VERT_PROJECT_INJECT);

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', FRAG_COMMON_INJECT)
        .replace('#include <clipping_planes_fragment>', FRAG_CLIP_INJECT);
    };
    mat.needsUpdate = true;
    return true;
  }
}
