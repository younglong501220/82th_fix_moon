/**
 * 輸入管理器：
 * - WASD 移動
 * - 滑鼠拖曳（左鍵拖曳／右鍵拖曳／中鍵拖曳）與單指觸控拖曳：360° 水平旋轉 + 上下俯仰視角
 * - 滑鼠滾輪、鍵盤 +/- 與雙指捏合：自由縮放視角
 * - E 互動、按住左鍵不動「存思」蓄力、按住 Q 請同伴幫忙、Tab 左手手心筆記
 * - 支援手機虛擬搖桿與「什麼都不做」靜止時間偵測
 */
export class InputManager {
  keys = new Set<string>();
  moveX = 0;
  moveZ = 0;
  camDeltaYaw = 0;
  camDeltaPitch = 0;
  camDeltaZoom = 0;
  isHoldingCraft = false;
  isHoldingQ = false;
  idleTime = 0;

  onInteract: (() => void) | null = null;
  onTogglePalm: (() => void) | null = null;
  onCraftStart: (() => void) | null = null;
  onCraftCancel: (() => void) | null = null;
  onCraftRelease: ((durationMs: number) => void) | null = null;
  onTapCraftTooFast: (() => void) | null = null;

  private joyX = 0;
  private joyZ = 0;
  private craftDownAt = 0;
  private isOrbitDragging = false;
  private isLeftPending = false;
  private leftStartX = 0;
  private leftStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activeTouches = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private canvasEl: HTMLElement;

  constructor(canvasEl: HTMLElement) {
    this.canvasEl = canvasEl;
    this.bindEvents();
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Tab') {
      e.preventDefault();
      this.onTogglePalm?.();
      return;
    }
    const active = document.activeElement;
    if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
      return;
    }
    if (!this.keys.has(e.code)) {
      this.keys.add(e.code);
      if (e.code === 'KeyE') {
        this.onInteract?.();
      }
    }
    if (e.code === 'KeyQ') {
      this.isHoldingQ = true;
    }
    this.idleTime = 0;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyQ') {
      this.isHoldingQ = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (e.button === 0) {
      this.isLeftPending = true;
      this.leftStartX = e.clientX;
      this.leftStartY = e.clientY;
      this.isHoldingCraft = true;
      this.craftDownAt = performance.now();
      this.idleTime = 0;
      this.onCraftStart?.();
    } else if (e.button === 1 || e.button === 2) {
      e.preventDefault();
      this.isOrbitDragging = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      const wasOrbiting = this.isOrbitDragging && this.isLeftPending;
      this.isLeftPending = false;
      this.isOrbitDragging = false;
      if (this.isHoldingCraft) {
        this.isHoldingCraft = false;
        if (!wasOrbiting) {
          const dur = performance.now() - this.craftDownAt;
          if (dur < 220) {
            this.onTapCraftTooFast?.();
          }
          this.onCraftRelease?.(dur);
        }
      }
    } else if (e.button === 1 || e.button === 2) {
      this.isOrbitDragging = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.isLeftPending && !this.isOrbitDragging) {
      const dist = Math.hypot(e.clientX - this.leftStartX, e.clientY - this.leftStartY);
      if (dist > 8) {
        this.isOrbitDragging = true;
        this.isHoldingCraft = false;
        this.onCraftCancel?.();
      }
    }
    if (this.isOrbitDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.camDeltaYaw -= dx * 0.0068;
      this.camDeltaPitch += dy * 0.0048;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.camDeltaZoom += Math.sign(e.deltaY) * Math.min(2.0, Math.abs(e.deltaY) * 0.012 + 0.35);
  };

  private handleTouchStart = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      this.activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
    }
    if (this.activeTouches.size === 2) {
      const pts = Array.from(this.activeTouches.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (this.activeTouches.size === 1 && e.changedTouches.length === 1) {
      const t = e.changedTouches[0];
      const prev = this.activeTouches.get(t.identifier);
      if (prev) {
        this.camDeltaYaw -= (t.clientX - prev.x) * 0.0072;
        this.camDeltaPitch += (t.clientY - prev.y) * 0.0052;
        this.activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
    } else if (this.activeTouches.size >= 2) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        this.activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      const pts = Array.from(this.activeTouches.values());
      if (pts.length >= 2) {
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 0) {
          this.camDeltaZoom -= (dist - this.lastPinchDist) * 0.025;
        }
        this.lastPinchDist = dist;
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      this.activeTouches.delete(e.changedTouches[i].identifier);
    }
    if (this.activeTouches.size < 2) {
      this.lastPinchDist = 0;
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvasEl.addEventListener('contextmenu', this.handleContextMenu);
    this.canvasEl.addEventListener('mousedown', this.handleMouseDown);
    this.canvasEl.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvasEl.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.canvasEl.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    this.canvasEl.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    this.canvasEl.addEventListener('touchcancel', this.handleTouchEnd, { passive: true });
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
  }

  setJoystick(x: number, z: number): void {
    this.joyX = x;
    this.joyZ = z;
    if (Math.abs(x) > 0.05 || Math.abs(z) > 0.05) {
      this.idleTime = 0;
    }
  }

  triggerCraftDown(): void {
    this.isHoldingCraft = true;
    this.craftDownAt = performance.now();
    this.idleTime = 0;
    this.onCraftStart?.();
  }

  triggerCraftUp(): void {
    if (!this.isHoldingCraft) return;
    this.isHoldingCraft = false;
    const dur = performance.now() - this.craftDownAt;
    if (dur < 220) {
      this.onTapCraftTooFast?.();
    }
    this.onCraftRelease?.(dur);
  }

  triggerInteract(): void {
    this.idleTime = 0;
    this.onInteract?.();
  }

  setHelpHold(holding: boolean): void {
    this.isHoldingQ = holding;
    if (holding) this.idleTime = 0;
  }

  update(dt: number): void {
    let kx = 0;
    let kz = 0;
    if (this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('KeyW')) kz -= 1;
    if (this.keys.has('KeyS')) kz += 1;
    if (this.keys.has('ArrowLeft')) this.camDeltaYaw += 1.9 * dt;
    if (this.keys.has('ArrowRight')) this.camDeltaYaw -= 1.9 * dt;
    if (this.keys.has('ArrowUp')) this.camDeltaPitch -= 1.2 * dt;
    if (this.keys.has('ArrowDown')) this.camDeltaPitch += 1.2 * dt;
    if (this.keys.has('Equal') || this.keys.has('NumpadAdd')) this.camDeltaZoom -= 6.5 * dt;
    if (this.keys.has('Minus') || this.keys.has('NumpadSubtract')) this.camDeltaZoom += 6.5 * dt;

    if (kx !== 0 || kz !== 0) {
      const len = Math.hypot(kx, kz);
      this.moveX = kx / len;
      this.moveZ = kz / len;
    } else if (Math.abs(this.joyX) >= 0.05 || Math.abs(this.joyZ) >= 0.05) {
      this.moveX = this.joyX;
      this.moveZ = this.joyZ;
    } else {
      this.moveX = 0;
      this.moveZ = 0;
    }

    const active =
      Math.abs(this.moveX) > 0.05 ||
      Math.abs(this.moveZ) > 0.05 ||
      this.isHoldingCraft ||
      this.isHoldingQ;
    if (active) {
      this.idleTime = 0;
    } else {
      this.idleTime += dt;
    }
  }

  consumeCamYaw(): number {
    const y = this.camDeltaYaw;
    this.camDeltaYaw = 0;
    return y;
  }

  consumeCamPitch(): number {
    const p = this.camDeltaPitch;
    this.camDeltaPitch = 0;
    return p;
  }

  consumeCamZoom(): number {
    const z = this.camDeltaZoom;
    this.camDeltaZoom = 0;
    return z;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvasEl.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvasEl.removeEventListener('mousedown', this.handleMouseDown);
    this.canvasEl.removeEventListener('wheel', this.handleWheel);
    this.canvasEl.removeEventListener('touchstart', this.handleTouchStart);
    this.canvasEl.removeEventListener('touchmove', this.handleTouchMove);
    this.canvasEl.removeEventListener('touchend', this.handleTouchEnd);
    this.canvasEl.removeEventListener('touchcancel', this.handleTouchEnd);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
  }
}
