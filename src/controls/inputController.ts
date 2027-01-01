// Unified Keyboard + Mobile Touch input sampler matching MOBILE_CONTROLS.md.
// Implements edge latching, charge-to-shoot, and camera-relative vector mapping.

import { InputButtons, PlayerInput, createEmptyInput } from '../sim/contracts';

export class InputController {
  private keys = new Set<string>();
  private latchedPressed = 0;
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchHeld = 0;
  private chargeButton: 'shoot' | 'loft' | null = null;
  private chargeStartTime = 0;
  private currentCharge = 0;

  onPauseToggle?: () => void;
  onCameraCycle?: () => void;

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (e.repeat) return;

    if (code === 'Escape' || code === 'KeyP') {
      this.onPauseToggle?.();
      return;
    }
    if (code === 'KeyV') {
      this.onCameraCycle?.();
      return;
    }

    this.keys.add(code);

    // Rising edge latching so quick taps never miss a tick
    if (code === 'KeyJ' || code === 'KeyZ' || code === 'Space') {
      this.latchedPressed |= InputButtons.ShortPass | InputButtons.StandingTackle;
    } else if (code === 'KeyK' || code === 'KeyX') {
      this.latchedPressed |= InputButtons.ThroughPass | InputButtons.SlidingTackle;
    } else if (code === 'KeyL' || code === 'KeyC') {
      this.chargeButton = 'loft';
      this.chargeStartTime = performance.now();
    } else if (code === 'KeyI' || code === 'Enter') {
      this.chargeButton = 'shoot';
      this.chargeStartTime = performance.now();
    } else if (code === 'KeyE' || code === 'KeyQ') {
      this.latchedPressed |= InputButtons.SwitchPlayer;
    } else if (code === 'KeyT') {
      this.latchedPressed |= InputButtons.SkillMove;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.delete(code);

    if ((code === 'KeyI' || code === 'Enter') && this.chargeButton === 'shoot') {
      this.latchedPressed |= InputButtons.Shoot;
      this.currentCharge = Math.min(1, (performance.now() - this.chargeStartTime) / 500);
      this.chargeButton = null;
    } else if ((code === 'KeyL' || code === 'KeyC') && this.chargeButton === 'loft') {
      this.latchedPressed |= InputButtons.LoftedPass;
      this.currentCharge = Math.min(1, (performance.now() - this.chargeStartTime) / 500);
      this.chargeButton = null;
    }
  };

  attach(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
  }

  detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.keys.clear();
  }

  // Called by React virtual joystick component
  setTouchMove(x: number, y: number): void {
    this.touchMoveX = x;
    this.touchMoveZ = y;
  }

  pressTouchButton(btn: 'pass' | 'through' | 'loft' | 'shoot' | 'switch' | 'skill' | 'tackle' | 'slide'): void {
    if (btn === 'pass') this.latchedPressed |= InputButtons.ShortPass;
    else if (btn === 'through') this.latchedPressed |= InputButtons.ThroughPass;
    else if (btn === 'switch') this.latchedPressed |= InputButtons.SwitchPlayer;
    else if (btn === 'skill') this.latchedPressed |= InputButtons.SkillMove;
    else if (btn === 'tackle') this.latchedPressed |= InputButtons.StandingTackle;
    else if (btn === 'slide') this.latchedPressed |= InputButtons.SlidingTackle;
    else if (btn === 'shoot') {
      this.chargeButton = 'shoot';
      this.chargeStartTime = performance.now();
    } else if (btn === 'loft') {
      this.chargeButton = 'loft';
      this.chargeStartTime = performance.now();
    }
  }

  releaseTouchButton(btn: 'shoot' | 'loft'): void {
    if (btn === 'shoot' && this.chargeButton === 'shoot') {
      this.latchedPressed |= InputButtons.Shoot;
      this.currentCharge = Math.min(1, (performance.now() - this.chargeStartTime) / 500);
      this.chargeButton = null;
    } else if (btn === 'loft' && this.chargeButton === 'loft') {
      this.latchedPressed |= InputButtons.LoftedPass;
      this.currentCharge = Math.min(1, (performance.now() - this.chargeStartTime) / 500);
      this.chargeButton = null;
    }
  }

  setTouchHeld(btn: 'sprint' | 'pressure', active: boolean): void {
    const bit = btn === 'sprint' ? InputButtons.Sprint : InputButtons.Pressure;
    if (active) this.touchHeld |= bit;
    else this.touchHeld &= ~bit;
  }

  getLiveCharge(): number {
    if (!this.chargeButton) return 0;
    return Math.min(1, (performance.now() - this.chargeStartTime) / 500);
  }

  /**
   * Consume latched inputs for one 60 Hz simulation tick and convert stick
   * coordinates from screen space to world pitch axes using cameraYaw.
   */
  sample(cameraYaw: number): PlayerInput {
    const input = createEmptyInput();

    let sx = this.touchMoveX;
    let sy = this.touchMoveZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) sy += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) sy -= 1;

    const len = Math.hypot(sx, sy);
    if (len > 1) {
      sx /= len;
      sy /= len;
    }

    // Camera-relative mapping: screen right & screen forward rotated by camera yaw
    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    input.moveX = sx * cosY + sy * sinY;
    input.moveZ = -sx * sinY + sy * cosY;

    input.held = this.touchHeld;
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) {
      input.held |= InputButtons.Sprint;
    }
    if (this.keys.has('KeyF')) {
      input.held |= InputButtons.Pressure;
    }

    input.pressed = this.latchedPressed;
    this.latchedPressed = 0;

    const liveCharge = this.getLiveCharge();
    if (this.currentCharge > 0) {
      input.charge = this.currentCharge;
      input.aimPower = this.currentCharge;
      this.currentCharge = 0;
    } else if (liveCharge > 0) {
      input.charge = liveCharge;
      input.aimPower = liveCharge;
    }

    return input;
  }
}
