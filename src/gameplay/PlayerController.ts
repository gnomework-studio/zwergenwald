import * as THREE from 'three';
import type { InputSnapshot, SurfaceType } from '../types';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import type { CollisionWorld } from '../world/CollisionWorld';

export type PlayerMode = 'GROUNDED' | 'AIRBORNE' | 'GLIDING' | 'CLIMBING' | 'SLEDDING';

export interface PlayerStepFeedback {
  stepped: boolean;
  surface: SurfaceType;
  jumped: boolean;
  sledStarted: boolean;
  sledEnded: boolean;
  lanternToggled: boolean;
  speed: number;
  trailStamp: boolean;
  iceSlipped?: boolean;
  axeClinked?: boolean;
}

export class PlayerController {
  public readonly position = new THREE.Vector3(0, 0, 0);
  public readonly velocity = new THREE.Vector3(0, 0, 0);
  public yaw = 0;
  public mode: PlayerMode = 'GROUNDED';
  public lanternLit = false;
  public lanternUnlocked = false;
  public sledUnlocked = false;
  public climbingAxeUnlocked = false;

  public maxStamina = 3; // Starts at 3 pips; scales up to 11 with Enchanted Pinecones / Kinderpunsch
  public stamina = 3;
  public companionPerk: 'none' | 'pocket_warmer' | 'flutter_jump' = 'none';
  public currentSurface: SurfaceType = 'snow';
  public hitColliderId: string | null = null;
  public grounded = true;

  public readonly radius = 0.45;
  public readonly height = 1.25;

  private stepAccum = 0;
  private trailAccum = 0;
  private axeClinkAccum = 0;
  private iceSlipCooldown = 0;
  private coyoteTimer = 0;
  private sledBoostCooldown = 0;
  private readonly tmpNormal = new THREE.Vector3();

  resetTo(x: number, z: number, terrain: HeightmapTerrain, yaw = 0): void {
    const y = terrain.getHeight(x, z);
    this.position.set(x, y + 0.05, z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.mode = 'GROUNDED';
    this.grounded = true;
    this.stamina = this.maxStamina;
    this.coyoteTimer = 0;
    this.axeClinkAccum = 0;
    this.iceSlipCooldown = 0;
  }

  setMaxStamina(pips: number): void {
    const next = Math.max(3, pips);
    if (next > this.maxStamina) {
      this.stamina = Math.min(next, this.stamina + (next - this.maxStamina));
    }
    this.maxStamina = next;
  }

  update(
    dt: number,
    input: InputSnapshot,
    cameraYaw: number,
    terrain: HeightmapTerrain,
    collisions: CollisionWorld,
    frozenInput = false,
  ): PlayerStepFeedback {
    const fb: PlayerStepFeedback = {
      stepped: false,
      surface: this.currentSurface,
      jumped: false,
      sledStarted: false,
      sledEnded: false,
      lanternToggled: false,
      speed: 0,
      trailStamp: false,
    };

    if (this.sledBoostCooldown > 0) this.sledBoostCooldown -= dt;
    if (this.iceSlipCooldown > 0) this.iceSlipCooldown -= dt;

    if (frozenInput) {
      if (this.mode === 'CLIMBING') {
        // Frozen climber stays safely latched without losing stamina or slipping
        this.velocity.set(0, 0, 0);
      } else if (this.grounded) {
        this.velocity.x = 0;
        this.velocity.z = 0;
      } else {
        this.velocity.x *= Math.pow(0.05, dt);
        this.velocity.z *= Math.pow(0.05, dt);
        if (this.mode === 'GLIDING') {
          this.mode = 'AIRBORNE';
        }
        this.velocity.y -= (this.mode === 'SLEDDING' ? 21 : 22.5) * dt;
      }

      this.position.x += this.velocity.x * dt;
      this.position.y += this.velocity.y * dt;
      this.position.z += this.velocity.z * dt;

      const newTerrainY = terrain.getHeight(this.position.x, this.position.z);
      const col = collisions.resolve(this.position, this.radius, this.height, newTerrainY);
      this.position.copy(col.position);
      this.hitColliderId = col.hitColliderId;
      this.currentSurface = terrain.getSurface(this.position.x, this.position.z);
      fb.surface = this.currentSurface;

      if (this.mode !== 'CLIMBING' && this.position.y <= col.supportY + 0.06 && this.velocity.y <= 0.1) {
        this.position.y = col.supportY;
        this.velocity.y = 0;
        this.grounded = true;
        if (this.mode !== 'SLEDDING') {
          this.mode = 'GROUNDED';
        }
      } else if (this.position.y > col.supportY + 0.18) {
        this.grounded = false;
      }

      fb.speed = Math.hypot(this.velocity.x, this.velocity.z);
      return fb;
    }

    const staminaDrainMult = this.companionPerk === 'pocket_warmer' ? 0.7 : 1.0;
    const jumpBoostMult = this.companionPerk === 'flutter_jump' ? 1.14 : 1.0;

    // Lantern toggle
    if (input.lanternPressed && this.lanternUnlocked) {
      this.lanternLit = !this.lanternLit;
      fb.lanternToggled = true;
    }

    // Sled toggle
    if (input.sledPressed && this.sledUnlocked) {
      if (this.mode === 'SLEDDING') {
        this.mode = this.grounded ? 'GROUNDED' : 'AIRBORNE';
        fb.sledEnded = true;
      } else if (this.mode !== 'CLIMBING') {
        this.mode = 'SLEDDING';
        fb.sledStarted = true;
        // Small forward launch nudge on sled mount
        const boost = 2.6 + (this.maxStamina - 3) * 0.25;
        this.velocity.x += Math.sin(this.yaw) * boost;
        this.velocity.z += Math.cos(this.yaw) * boost;
      }
    }

    // Camera-relative desired direction
    const cosY = Math.cos(cameraYaw);
    const sinY = Math.sin(cameraYaw);
    const wishX = input.moveX * cosY + input.moveZ * sinY;
    const wishZ = -input.moveX * sinY + input.moveZ * cosY;
    const wishMag = Math.hypot(wishX, wishZ);

    const terrainY = terrain.getHeight(this.position.x, this.position.z);
    this.currentSurface = terrain.getSurface(this.position.x, this.position.z);
    fb.surface = this.currentSurface;
    terrain.getNormal(this.position.x, this.position.z, this.tmpNormal);

    if (this.grounded) {
      this.coyoteTimer = 0.14;
      const regen = this.companionPerk === 'pocket_warmer' ? 3.4 : 2.8;
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * regen);
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }

    // Mode-specific movement physics
    if (this.mode === 'SLEDDING') {
      // Slope gravity pulls sled downhill
      const slopePull = 17.5;
      this.velocity.x += this.tmpNormal.x * slopePull * dt;
      this.velocity.z += this.tmpNormal.z * slopePull * dt;

      const isIce = this.currentSurface === 'ice';
      const steerAccel = isIce ? 9.5 : 13.5;
      const maxSledSpeed = isIce ? 14.5 : 13.0 + (this.maxStamina - 3) * 0.35;

      if (wishMag > 0.05) {
        this.velocity.x += (wishX / wishMag) * steerAccel * dt;
        this.velocity.z += (wishZ / wishMag) * steerAccel * dt;
      }

      // Snow friction vs slick ice glide
      const drag = isIce ? 0.45 : 1.55;
      const damp = Math.exp(-drag * dt);
      this.velocity.x *= damp;
      this.velocity.z *= damp;

      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed > maxSledSpeed) {
        const s = maxSledSpeed / horizSpeed;
        this.velocity.x *= s;
        this.velocity.z *= s;
      }
      if (horizSpeed > 0.5) {
        const targetYaw = Math.atan2(this.velocity.x, this.velocity.z);
        this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 8));
      }

      // Sled hop or boost!
      if (input.jumpPressed && this.coyoteTimer > 0) {
        this.velocity.y = 7.4 * jumpBoostMult;
        this.grounded = false;
        this.coyoteTimer = 0;
        fb.jumped = true;
      } else if (input.jumpPressed && this.stamina >= 0.8 && this.sledBoostCooldown <= 0) {
        this.stamina -= 0.8 * staminaDrainMult;
        this.sledBoostCooldown = 0.6;
        this.velocity.x += Math.sin(this.yaw) * 5.2;
        this.velocity.z += Math.cos(this.yaw) * 5.2;
      }

      if (!this.grounded) {
        this.velocity.y -= 21 * dt;
      }
    } else if (this.mode === 'CLIMBING') {
      // Climbing cliff / icy faces using Warmth Stamina (Climbing Axe boosts speed 1.6x & halves drain!)
      const hasAxe = this.climbingAxeUnlocked;
      const climbSpeed = hasAxe ? 6.6 : 4.3;
      const drainRate = hasAxe ? 0.42 : 0.85;
      this.velocity.y = input.jumpHeld ? climbSpeed : wishMag > 0.1 ? climbSpeed * 0.82 : -0.35;
      this.velocity.x = wishX * (hasAxe ? 3.0 : 2.4);
      this.velocity.z = wishZ * (hasAxe ? 3.0 : 2.4);
      this.stamina -= dt * drainRate * staminaDrainMult;

      if (hasAxe && this.velocity.y > 1.2) {
        this.axeClinkAccum += dt;
        if (this.axeClinkAccum >= 0.34) {
          this.axeClinkAccum = 0;
          fb.axeClinked = true;
        }
      }

      if (input.jumpPressed) {
        // Hop up & slightly away
        this.velocity.y = 8.4 * jumpBoostMult;
        this.mode = 'AIRBORNE';
        fb.jumped = true;
      } else if (this.stamina <= 0) {
        this.stamina = 0;
        this.mode = 'AIRBORNE';
      }
    } else {
      // Walk / Run / Airborne / Scarf-Glide
      const isIce = this.grounded && this.currentSurface === 'ice';
      const moveSpeed = 6.6;
      const accel = this.grounded ? (isIce ? 5.5 : 28.0) : 13.0;
      const targetVX = wishX * moveSpeed;
      const targetVZ = wishZ * moveSpeed;
      const factor = Math.min(1, accel * dt);
      this.velocity.x += (targetVX - this.velocity.x) * factor;
      this.velocity.z += (targetVZ - this.velocity.z) * factor;

      if (wishMag > 0.08) {
        const targetYaw = Math.atan2(wishX, wishZ);
        this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 12));
      }

      if (input.jumpPressed && this.coyoteTimer > 0) {
        this.velocity.y = 8.6 * jumpBoostMult;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.mode = 'AIRBORNE';
        fb.jumped = true;
      }

      if (!this.grounded) {
        // Scarf-glide when falling and holding jump with stamina
        if (input.jumpHeld && this.velocity.y < -0.5 && this.stamina > 0.05) {
          this.mode = 'GLIDING';
          this.stamina = Math.max(0, this.stamina - dt * 0.45 * staminaDrainMult);
          const glideFallCap = this.companionPerk === 'flutter_jump' ? -1.72 : -2.4;
          const glideGrav = this.companionPerk === 'flutter_jump' ? 4.8 : 6.5;
          this.velocity.y = Math.max(this.velocity.y - glideGrav * dt, glideFallCap);
          // Extra horizontal glide lift
          const glideSpeed = this.companionPerk === 'flutter_jump' ? 8.1 : 7.4;
          this.velocity.x += (wishX * glideSpeed - this.velocity.x) * Math.min(1, 5 * dt);
          this.velocity.z += (wishZ * glideSpeed - this.velocity.z) * Math.min(1, 5 * dt);
        } else {
          this.mode = 'AIRBORNE';
          this.velocity.y -= 22.5 * dt;
        }
      }
    }

    // Integrate position
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Resolve collisions & terrain support
    const newTerrainY = terrain.getHeight(this.position.x, this.position.z);
    const col = collisions.resolve(this.position, this.radius, this.height, newTerrainY);
    this.position.copy(col.position);
    this.hitColliderId = col.hitColliderId;

    // Can climb regular rock walls anytime, or shimmering Icy Cliff Walls with the Climbing Axe!
    const canClimbWall =
      col.touchingClimbable || (col.touchingIceClimbable && this.climbingAxeUnlocked);

    if (
      col.touchingIceClimbable &&
      !this.climbingAxeUnlocked &&
      (input.jumpHeld || wishMag > 0.3) &&
      this.iceSlipCooldown <= 0
    ) {
      this.iceSlipCooldown = 2.6;
      fb.iceSlipped = true;
      this.velocity.x += col.wallNormal.x * 3.2;
      this.velocity.z += col.wallNormal.z * 3.2;
    }

    // Enter climbing when pressing into a climbable wall while jumping/moving
    if (
      canClimbWall &&
      this.stamina > 0.25 &&
      (input.jumpHeld || (wishMag > 0.3 && (!this.grounded || this.climbingAxeUnlocked))) &&
      this.mode !== 'SLEDDING'
    ) {
      if (this.mode !== 'CLIMBING') {
        this.velocity.y = Math.max(this.velocity.y, this.climbingAxeUnlocked ? 3.2 : 2.2);
      }
      this.mode = 'CLIMBING';
      this.grounded = false;
    } else if (this.mode === 'CLIMBING' && !canClimbWall) {
      // Mantle cleanly up onto top of ledge!
      this.velocity.y = Math.max(this.velocity.y, 5.4);
      this.mode = 'AIRBORNE';
    }

    // Ground snap (do not stomp CLIMBING when latching onto a cliff or ice wall from the ground!)
    if (this.mode !== 'CLIMBING' && this.position.y <= col.supportY + 0.06 && this.velocity.y <= 0.1) {
      this.position.y = col.supportY;
      this.velocity.y = 0;
      this.grounded = true;
      if (this.mode !== 'SLEDDING') {
        this.mode = 'GROUNDED';
      }
    } else if (this.position.y > col.supportY + 0.18) {
      this.grounded = false;
    }

    // Steep rock slope auto-climb support
    if (!this.grounded && this.mode !== 'SLEDDING') {
      const slopeSteepness = 1 - this.tmpNormal.y;
      if (
        slopeSteepness > 0.35 &&
        this.position.y <= newTerrainY + 0.8 &&
        input.jumpHeld &&
        this.stamina > 0.2
      ) {
        this.mode = 'CLIMBING';
      }
    }

    // Footstep & snow trail cadence
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    fb.speed = horizSpeed;
    if (this.grounded && horizSpeed > 0.8) {
      this.stepAccum += horizSpeed * dt;
      this.trailAccum += horizSpeed * dt;
      if (this.mode === 'GROUNDED' && this.stepAccum >= 2.15) {
        this.stepAccum = 0;
        fb.stepped = true;
      }
      if (this.trailAccum >= (this.mode === 'SLEDDING' ? 0.45 : 0.75)) {
        this.trailAccum = 0;
        fb.trailStamp = true;
      }
    }

    return fb;
  }
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
