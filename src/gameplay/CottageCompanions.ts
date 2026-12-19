import * as THREE from 'three';
import { createCompanionRig, type CompanionRig } from '../assets/builders/CompanionMesh';
import { getCompanionForm } from '../data/companions';
import { getCompanionLeaning, getEggCrackLevel } from './CompanionManager';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import type { QuestManager } from './QuestManager';
import type { Interactable } from '../types';

interface LoungeSlot {
  companionId: string;
  formId: string;
  rig: CompanionRig;
  position: THREE.Vector3;
  baseYaw: number;
  interactable: Interactable;
  heartCooldown: number;
  phase: number;
}

const COTTAGE_LOUNGE_SPOTS: readonly { x: number; z: number; yaw: number }[] = [
  { x: -7.2, z: 0.8, yaw: 1.15 },
  { x: -12.6, z: 5.2, yaw: 0.65 },
  { x: -13.8, z: -0.8, yaw: 1.95 },
  { x: -8.6, z: -1.8, yaw: 2.3 },
  { x: -10.5, z: 6.4, yaw: 0.25 },
];

/**
 * Displays non-active owned Waldfreunde (up to 5) peacefully lounging around
 * Opa Wastl's Tree-Stump Cottage in Zwergenwald, with live accessories and
 * interactable swap-to-follow support.
 */
export class CottageCompanions {
  public readonly group = new THREE.Group();
  private readonly terrain: HeightmapTerrain;
  private readonly quests: QuestManager;
  private readonly interactables: Interactable[];
  private slots: LoungeSlot[] = [];

  constructor(
    terrain: HeightmapTerrain,
    quests: QuestManager,
    interactables: Interactable[],
  ) {
    this.terrain = terrain;
    this.quests = quests;
    this.interactables = interactables;
    this.group.userData.noOcclusionFade = true;
    this.refresh();
  }

  refresh(): void {
    const resting = this.quests.companions.getCottageCompanions();
    const playerScarf = this.quests.getState().equippedScarf;

    // Remove existing interactables & rigs if roster or forms changed
    const nextSignature = resting.map((c) => `${c.id}:${c.formId}`).join('|');
    const prevSignature = this.slots.map((s) => `${s.companionId}:${s.formId}`).join('|');

    if (nextSignature === prevSignature) {
      // Just sync accessories and labels in place
      for (let i = 0; i < this.slots.length; i++) {
        const rec = resting[i];
        const slot = this.slots[i];
        if (rec.stage === 'egg') {
          slot.rig.setCrackLevel(getEggCrackLevel(rec.eggCarrySeconds));
        } else {
          slot.rig.setAccessory(rec.accessory, playerScarf);
        }
        slot.interactable.label = `🐾 Walk with ${rec.name}`;
      }
      return;
    }

    this.clearSlots();

    for (let i = 0; i < resting.length && i < COTTAGE_LOUNGE_SPOTS.length; i++) {
      const rec = resting[i];
      const spot = COTTAGE_LOUNGE_SPOTS[i];
      const form = getCompanionForm(rec.formId);
      const rig = createCompanionRig(form);
      if (rec.stage === 'egg') {
        rig.setCrackLevel(getEggCrackLevel(rec.eggCarrySeconds));
      } else {
        rig.setAccessory(rec.accessory, playerScarf);
      }

      const y = this.terrain.getHeight(spot.x, spot.z);
      const position = new THREE.Vector3(spot.x, y, spot.z);
      rig.root.position.copy(position);
      rig.root.rotation.y = spot.yaw;
      this.group.add(rig.root);

      const interactable: Interactable = {
        id: `cottage_companion:${rec.id}`,
        label: `🐾 Walk with ${rec.name}`,
        position: position.clone().add(new THREE.Vector3(0, 0.7, 0)),
        radius: 2.6,
        enabled: true,
        priority: 12,
        onInteract: () => {
          this.quests.companions.setActiveCompanion(rec.id);
        },
      };
      this.interactables.push(interactable);

      this.slots.push({
        companionId: rec.id,
        formId: rec.formId,
        rig,
        position,
        baseYaw: spot.yaw,
        interactable,
        heartCooldown: 0,
        phase: i * 1.9,
      });
    }
  }

  update(dt: number, time: number, playerPos: THREE.Vector3): void {
    if (this.slots.length === 0) return;
    const resting = this.quests.companions.getCottageCompanions();

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const rec = resting.find((c) => c.id === slot.companionId);
      if (!rec) continue;

      const distSq = slot.position.distanceToSquared(playerPos);
      // Gently turn toward Seppi when close and show happy hearts!
      if (distSq < 5.5 * 5.5) {
        const targetYaw = Math.atan2(
          playerPos.x - slot.position.x,
          playerPos.z - slot.position.z,
        );
        let diff = targetYaw - slot.rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        slot.rig.root.rotation.y += diff * Math.min(1, dt * 4.5);

        if (slot.heartCooldown <= 0) {
          slot.rig.showEmote('heart', 2.0);
          slot.heartCooldown = 10;
        }
      } else {
        let diff = slot.baseYaw - slot.rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        slot.rig.root.rotation.y += diff * Math.min(1, dt * 2.5);
      }
      if (slot.heartCooldown > 0) {
        slot.heartCooldown -= dt;
      }

      const leaning = getCompanionLeaning(rec);
      const onScreen = distSq < 38 * 38;
      slot.rig.animate({
        dt,
        time: time + slot.phase,
        speed: 0,
        sitting: true,
        napping: false,
        droopy: false,
        gliding: false,
        sledding: false,
        crackLevel: getEggCrackLevel(rec.eggCarrySeconds),
        auraColor: leaning.auraColor,
        reducedMotion: false,
        onScreen,
      });
    }
  }

  private clearSlots(): void {
    for (const slot of this.slots) {
      this.group.remove(slot.rig.root);
      slot.rig.dispose();
      const idx = this.interactables.indexOf(slot.interactable);
      if (idx >= 0) {
        this.interactables.splice(idx, 1);
      }
    }
    this.slots = [];
  }

  dispose(): void {
    this.clearSlots();
  }
}
