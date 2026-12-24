import type { InputSnapshot } from '../types';

export interface FocusElementLike {
  tagName?: string;
  getAttribute?: (name: string) => string | null;
  isContentEditable?: boolean;
}

const TEXT_INPUT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const INTERACTIVE_UI_TAGS = new Set(['BUTTON', 'INPUT', 'TEXTAREA', 'SELECT', 'A']);

export function isUiControlFocused(el?: FocusElementLike | null): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  if (tag && INTERACTIVE_UI_TAGS.has(tag)) return true;
  return el.getAttribute?.('role') === 'button';
}

export function shouldPreventDefaultForKey(
  code: string,
  activeEl?: FocusElementLike | null,
): boolean {
  if (code === 'Space') {
    return !isUiControlFocused(activeEl);
  }
  if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
    if (!activeEl) return true;
    if (activeEl.isContentEditable) return false;
    const tag = activeEl.tagName?.toUpperCase();
    return !(tag && TEXT_INPUT_TAGS.has(tag));
  }
  return false;
}

export class InputManager {
  private keys = new Set<string>();
  private queuedPresses = new Set<string>();
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchJumpHeld = false;
  private touchAimHeld = false;
  private rightMouseHeld = false;
  private aimMouseDeltaX = 0;
  private aimMouseDeltaY = 0;
  private mouseNdcX = 0;
  private mouseNdcY = 0;
  private mouseAimMoved = false;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private wasAimHeld = false;
  private cameraDragDelta = 0;
  private cameraPitchDragDelta = 0;
  private bellKeyQueued = 0;
  private prevGamepadButtons: boolean[] = [];

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundBlur: () => void;

  constructor() {
    this.boundKeyDown = (e: KeyboardEvent) => {
      const activeEl =
        typeof document !== 'undefined' ? (document.activeElement as FocusElementLike | null) : null;
      if (shouldPreventDefaultForKey(e.code, activeEl)) {
        e.preventDefault();
      }
      // When a menu button or text field has focus, let the DOM handle Enter/Space natively
      // so one key press never triggers both a button click and a gameplay/modal action.
      const suppressUiActivationKey =
        (e.code === 'Space' || e.code === 'Enter') && isUiControlFocused(activeEl);
      if (!this.keys.has(e.code)) {
        if (!suppressUiActivationKey) {
          this.queuedPresses.add(e.code);
        }
        if (e.code === 'Digit1') this.bellKeyQueued = 1;
        if (e.code === 'Digit2') this.bellKeyQueued = 2;
        if (e.code === 'Digit3') this.bellKeyQueued = 3;
        if (e.code === 'Digit4') this.bellKeyQueued = 4;
      }
      this.keys.add(e.code);
    };

    this.boundKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    this.boundMouseDown = (e: MouseEvent) => {
      this.updateMouseNdc(e.clientX, e.clientY);
      if (e.button === 2) {
        this.rightMouseHeld = true;
        this.mouseAimMoved = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      } else if (e.button === 0 && (this.keys.has('KeyF') || this.rightMouseHeld)) {
        this.queuedPresses.add('AimFireClick');
      }
    };

    this.boundMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        this.rightMouseHeld = false;
      }
    };

    this.boundMouseMove = (e: MouseEvent) => {
      this.updateMouseNdc(e.clientX, e.clientY);
      if (this.keys.has('KeyF') || this.rightMouseHeld) {
        this.mouseAimMoved = true;
        if (this.lastMouseX !== null && this.lastMouseY !== null) {
          this.aimMouseDeltaX += e.clientX - this.lastMouseX;
          this.aimMouseDeltaY += e.clientY - this.lastMouseY;
        }
      }
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    };

    this.boundContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    this.boundBlur = () => {
      this.keys.clear();
      this.touchMoveX = 0;
      this.touchMoveZ = 0;
      this.touchJumpHeld = false;
      this.touchAimHeld = false;
      this.rightMouseHeld = false;
      this.wasAimHeld = false;
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.boundKeyDown);
      window.addEventListener('keyup', this.boundKeyUp);
      window.addEventListener('mousedown', this.boundMouseDown);
      window.addEventListener('mouseup', this.boundMouseUp);
      window.addEventListener('mousemove', this.boundMouseMove);
      window.addEventListener('contextmenu', this.boundContextMenu);
      window.addEventListener('blur', this.boundBlur);
    }
  }

  private updateMouseNdc(clientX: number, clientY: number): void {
    if (typeof window === 'undefined') return;
    this.mouseNdcX = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.mouseNdcY = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
  }

  setTouchStick(x: number, z: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveZ = Math.max(-1, Math.min(1, z));
  }

  setTouchJump(held: boolean): void {
    if (held && !this.touchJumpHeld) {
      this.queuedPresses.add('TouchJump');
    }
    this.touchJumpHeld = held;
  }

  setTouchAim(held: boolean): void {
    this.touchAimHeld = held;
  }

  triggerAction(action: 'interact' | 'sled' | 'lantern' | 'alpenhorn' | 'snowball' | 'pause'): void {
    this.queuedPresses.add(`Touch:${action}`);
  }

  addCameraYawDrag(deltaRadians: number): void {
    this.cameraDragDelta += deltaRadians;
  }

  addCameraPitchDrag(deltaRadians: number): void {
    this.cameraPitchDragDelta += deltaRadians;
  }

  triggerCameraRecenter(): void {
    this.queuedPresses.add('Touch:recenter');
  }

  clearQueuedPresses(): void {
    this.queuedPresses.clear();
  }

  /** Returns true while any accept or cancel key/gamepad button is currently held down. */
  isConfirmActionHeld(): boolean {
    if (
      this.keys.has('Enter') ||
      this.keys.has('Space') ||
      this.keys.has('KeyE') ||
      this.keys.has('Escape') ||
      this.keys.has('KeyM')
    ) {
      return true;
    }
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[0];
    if (gp) {
      if (
        Boolean(gp.buttons[0]?.pressed) ||
        Boolean(gp.buttons[1]?.pressed) ||
        Boolean(gp.buttons[2]?.pressed) ||
        Boolean(gp.buttons[9]?.pressed)
      ) {
        return true;
      }
    }
    return false;
  }

  sample(): InputSnapshot {
    let moveX = this.touchMoveX;
    let moveZ = this.touchMoveZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    let cameraYawDelta = this.cameraDragDelta;
    this.cameraDragDelta = 0;
    let cameraPitchDelta = this.cameraPitchDragDelta;
    this.cameraPitchDragDelta = 0;
    if (this.keys.has('KeyQ')) cameraYawDelta += 0.032;
    if (this.keys.has('KeyC')) cameraYawDelta -= 0.032;

    let jumpHeld = this.keys.has('Space') || this.touchJumpHeld;
    let jumpPressed = this.consume('Space') || this.consume('TouchJump');
    let interactPressed =
      this.consume('KeyE') || this.consume('Enter') || this.consume('Touch:interact');
    let sledPressed =
      this.consume('ShiftLeft') || this.consume('ShiftRight') || this.consume('Touch:sled');
    let lanternPressed =
      this.consume('KeyR') || this.consume('KeyL') || this.consume('Touch:lantern');
    let alpenhornPressed =
      this.consume('KeyH') || this.consume('KeyB') || this.consume('Touch:alpenhorn');
    let snowballPressed =
      this.consume('KeyT') || this.consume('AimFireClick') || this.consume('Touch:snowball');
    let pausePressed =
      this.consume('Escape') || this.consume('KeyM') || this.consume('Touch:pause');
    let cameraRecenterPressed = this.consume('KeyV') || this.consume('Touch:recenter');

    let aimHeld = this.keys.has('KeyF') || this.rightMouseHeld || this.touchAimHeld;

    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[0];
    if (gp) {
      const dead = 0.18;
      const lx = Math.abs(gp.axes[0] ?? 0) > dead ? gp.axes[0] : 0;
      const ly = Math.abs(gp.axes[1] ?? 0) > dead ? gp.axes[1] : 0;
      if (lx !== 0 || ly !== 0) {
        moveX += lx;
        moveZ += ly;
      }
      const rx = Math.abs(gp.axes[2] ?? 0) > dead ? gp.axes[2] : 0;
      if (rx !== 0) {
        cameraYawDelta -= rx * 0.036;
      }
      const ry = Math.abs(gp.axes[3] ?? 0) > dead ? gp.axes[3] : 0;
      if (ry !== 0) {
        cameraPitchDelta += ry * 0.024;
      }

      const btnDown = (i: number) => Boolean(gp.buttons[i]?.pressed);
      const btnEdge = (i: number) => btnDown(i) && !this.prevGamepadButtons[i];

      if (btnDown(0)) jumpHeld = true;
      if (btnEdge(0)) jumpPressed = true;
      if (btnEdge(2)) interactPressed = true;
      if (btnEdge(1)) sledPressed = true;
      if (btnEdge(3)) lanternPressed = true;
      if (btnEdge(8)) alpenhornPressed = true;
      if (btnDown(6)) aimHeld = true;
      if (btnEdge(7)) snowballPressed = true;
      if (btnEdge(9)) pausePressed = true;
      if (btnEdge(11)) cameraRecenterPressed = true;
      if (btnDown(4)) cameraYawDelta += 0.032;
      if (btnDown(5)) cameraYawDelta -= 0.032;

      this.prevGamepadButtons = gp.buttons.map((b) => Boolean(b.pressed));
    }

    const aimReleased = this.wasAimHeld && !aimHeld;
    this.wasAimHeld = aimHeld;

    const aimMouseDeltaX = this.aimMouseDeltaX;
    const aimMouseDeltaY = this.aimMouseDeltaY;
    const mouseAimMoved = this.mouseAimMoved;
    this.aimMouseDeltaX = 0;
    this.aimMouseDeltaY = 0;
    this.mouseAimMoved = false;

    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      moveX /= mag;
      moveZ /= mag;
    }

    const bellKey = this.bellKeyQueued;
    this.bellKeyQueued = 0;

    return {
      moveX,
      moveZ,
      jumpHeld,
      jumpPressed,
      interactPressed,
      sledPressed,
      lanternPressed,
      alpenhornPressed,
      snowballPressed,
      aimHeld,
      aimReleased,
      aimMouseDeltaX,
      aimMouseDeltaY,
      mouseNdcX: this.mouseNdcX,
      mouseNdcY: this.mouseNdcY,
      mouseAimMoved,
      pausePressed,
      cameraYawDelta,
      cameraPitchDelta,
      cameraRecenterPressed,
      bellKey,
    };
  }

  private consume(code: string): boolean {
    if (this.queuedPresses.has(code)) {
      this.queuedPresses.delete(code);
      return true;
    }
    return false;
  }

  dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.boundKeyDown);
      window.removeEventListener('keyup', this.boundKeyUp);
      window.removeEventListener('mousedown', this.boundMouseDown);
      window.removeEventListener('mouseup', this.boundMouseUp);
      window.removeEventListener('mousemove', this.boundMouseMove);
      window.removeEventListener('contextmenu', this.boundContextMenu);
      window.removeEventListener('blur', this.boundBlur);
    }
  }
}
