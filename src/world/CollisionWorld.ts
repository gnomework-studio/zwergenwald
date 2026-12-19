import * as THREE from 'three';
import type { StaticCollider } from '../types';

export interface CollisionResult {
  position: THREE.Vector3;
  groundedOnCollider: boolean;
  supportY: number;
  touchingClimbable: boolean;
  touchingIceClimbable: boolean;
  wallNormal: THREE.Vector3;
  hitColliderId: string | null;
}

export class CollisionWorld {
  private colliders: StaticCollider[] = [];
  private halfBound: number;

  constructor(worldSize: number) {
    this.halfBound = worldSize * 0.5 - 3.5;
  }

  clear(): void {
    this.colliders = [];
  }

  add(collider: StaticCollider): void {
    this.colliders.push(collider);
  }

  getAll(): readonly StaticCollider[] {
    return this.colliders;
  }

  resolve(
    pos: THREE.Vector3,
    playerRadius: number,
    playerHeight: number,
    terrainY: number,
  ): CollisionResult {
    const out = pos.clone();
    let supportY = terrainY;
    let groundedOnCollider = false;
    let touchingClimbable = false;
    let touchingIceClimbable = false;
    const wallNormal = new THREE.Vector3();
    let hitColliderId: string | null = null;

    // World bounds clamp
    if (out.x < -this.halfBound) {
      out.x = -this.halfBound;
      wallNormal.set(1, 0, 0);
    } else if (out.x > this.halfBound) {
      out.x = this.halfBound;
      wallNormal.set(-1, 0, 0);
    }
    if (out.z < -this.halfBound) {
      out.z = -this.halfBound;
      wallNormal.set(0, 0, 1);
    } else if (out.z > this.halfBound) {
      out.z = this.halfBound;
      wallNormal.set(0, 0, -1);
    }

    const playerBottom = out.y;
    const playerTop = out.y + playerHeight;

    for (const c of this.colliders) {
      if (c.type === 'cylinder') {
        const dx = out.x - c.x;
        const dz = out.z - c.z;
        const distSq = dx * dx + dz * dz;
        const minDist = playerRadius + c.radius;

        if (distSq < minDist * minDist) {
          // Check standing on top
          if (playerBottom >= c.maxY - 0.45 && playerBottom <= c.maxY + 0.35) {
            if (c.maxY > supportY) {
              supportY = c.maxY;
              groundedOnCollider = true;
            }
            continue;
          }
          // Vertical overlap check
          if (playerTop > c.minY && playerBottom < c.maxY - 0.2) {
            const dist = Math.sqrt(distSq) || 0.001;
            const nx = dx / dist;
            const nz = dz / dist;
            const push = minDist - dist;
            out.x += nx * push;
            out.z += nz * push;
            wallNormal.set(nx, 0, nz);
            hitColliderId = c.id ?? null;
            if (c.climbable) touchingClimbable = true;
            if (c.iceClimbable) touchingIceClimbable = true;
          }
        } else if ((c.climbable || c.iceClimbable) && distSq < (minDist + 0.35) * (minDist + 0.35)) {
          if (playerTop > c.minY && playerBottom < c.maxY) {
            const dist = Math.sqrt(distSq) || 0.001;
            wallNormal.set(dx / dist, 0, dz / dist);
            if (c.climbable) touchingClimbable = true;
            if (c.iceClimbable) touchingIceClimbable = true;
          }
        }
      } else {
        // Axis-aligned box
        const closestX = Math.max(c.minX, Math.min(out.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(out.z, c.maxZ));
        const dx = out.x - closestX;
        const dz = out.z - closestZ;
        const distSq = dx * dx + dz * dz;

        const withinFootprint =
          out.x >= c.minX - playerRadius * 0.7 &&
          out.x <= c.maxX + playerRadius * 0.7 &&
          out.z >= c.minZ - playerRadius * 0.7 &&
          out.z <= c.maxZ + playerRadius * 0.7;

        if (
          c.standableTop !== false &&
          withinFootprint &&
          playerBottom >= c.maxY - 0.55 &&
          playerBottom <= c.maxY + 0.35
        ) {
          if (c.maxY > supportY) {
            supportY = c.maxY;
            groundedOnCollider = true;
          }
          continue;
        }

        if (distSq < playerRadius * playerRadius && playerTop > c.minY && playerBottom < c.maxY - 0.15) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            const push = playerRadius - dist;
            out.x += nx * push;
            out.z += nz * push;
            wallNormal.set(nx, 0, nz);
          } else {
            // Inside box center — push out along shallowest axis
            const dMinX = Math.abs(out.x - c.minX);
            const dMaxX = Math.abs(c.maxX - out.x);
            const dMinZ = Math.abs(out.z - c.minZ);
            const dMaxZ = Math.abs(c.maxZ - out.z);
            const m = Math.min(dMinX, dMaxX, dMinZ, dMaxZ);
            if (m === dMinX) {
              out.x = c.minX - playerRadius;
              wallNormal.set(-1, 0, 0);
            } else if (m === dMaxX) {
              out.x = c.maxX + playerRadius;
              wallNormal.set(1, 0, 0);
            } else if (m === dMinZ) {
              out.z = c.minZ - playerRadius;
              wallNormal.set(0, 0, -1);
            } else {
              out.z = c.maxZ + playerRadius;
              wallNormal.set(0, 0, 1);
            }
          }
          hitColliderId = c.id ?? null;
          if (c.climbable) touchingClimbable = true;
          if (c.iceClimbable) touchingIceClimbable = true;
        } else if (
          (c.climbable || c.iceClimbable) &&
          distSq < (playerRadius + 0.38) * (playerRadius + 0.38) &&
          playerTop > c.minY &&
          playerBottom < c.maxY
        ) {
          const dist = Math.sqrt(distSq) || 0.001;
          wallNormal.set(dx / dist, 0, dz / dist);
          if (c.climbable) touchingClimbable = true;
          if (c.iceClimbable) touchingIceClimbable = true;
        }
      }
    }

    return {
      position: out,
      groundedOnCollider,
      supportY,
      touchingClimbable,
      touchingIceClimbable,
      wallNormal,
      hitColliderId,
    };
  }
}
