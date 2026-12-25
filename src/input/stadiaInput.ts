import { audioSynth } from '../audio/audioSynth';
import type { GameConfig } from '../config/gameConfig';

export const STADIA_HID_FILTERS: HIDDeviceFilter[] = [
  { vendorId: 0x054c, productId: 0x09cc, usagePage: 0xff00 }, // macOS DS4 模式
  { vendorId: 0x1209, productId: 0x57a1, usagePage: 0xff00 }, // Windows XInput 模式
  { vendorId: 0x1209, productId: 0x57a2, usagePage: 0xff00 }, // Remote 遥控模式
];

export type StadiaButtonName =
  | 'a'
  | 'b'
  | 'x'
  | 'y'
  | 'l1'
  | 'r1'
  | 'l3'
  | 'r3'
  | 'select'
  | 'start'
  | 'dpadUp'
  | 'dpadDown'
  | 'dpadLeft'
  | 'dpadRight';

export interface HidReport0x10Snapshot {
  protoVer: number;
  seq: number;
  flags: number;
  ready: boolean;
  headset: boolean;
  micOn: boolean;
  rumbleReady: boolean;
  buttons: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  l2: number;
  r2: number;
  batteryPct: number | null;
  gamepadMode: number; // 0 = DS4, 1 = XInput
  rawHex: string[];
  timestamp: number;
}

export interface StadiaInputState {
  sourceLabel: string;
  gamepadConnected: boolean;
  gamepadName: string;
  hidSupported: boolean;
  hidConnected: boolean;
  hidDeviceName: string;
  hidPacketRateHz: number;
  hidReport: HidReport0x10Snapshot | null;

  // Normalized & raw controls
  r2Raw: number; // 0..255
  l2Raw: number; // 0..255
  lx: number; // -1..1
  ly: number; // -1..1
  rx: number; // -1..1
  ry: number; // -1..1

  // Digital buttons
  aHeld: boolean;
  bHeld: boolean;
  xHeld: boolean;
  yHeld: boolean;
  l1Held: boolean;
  r1Held: boolean;
  l3Held: boolean;
  r3Held: boolean;
  selectHeld: boolean;
  startHeld: boolean;
  dpadUp: boolean;
  dpadDown: boolean;
  dpadLeft: boolean;
  dpadRight: boolean;
  gamepadCaptureRaw: boolean;
  assistantHeld: boolean;
  captureHeld: boolean;

  // Analog trigger helpers
  inSweetSpot: boolean;
  lockedPreviewPower: number;
}

export interface StadiaInputCallbacks {
  onTriggerRelease?: (power: number, usedPlateauLock: boolean) => void;
  onButtonDown?: (button: StadiaButtonName) => void;
  onAssistantDown?: () => void;
  onAssistantUp?: () => void;
  onCapture?: () => void;
  onToggleGodPanel?: () => void;
}

interface TriggerSample {
  t: number;
  v: number;
}

function applyDeadzone(val: number, dz: number): number {
  const abs = Math.abs(val);
  if (abs < dz) return 0;
  const scaled = (abs - dz) / Math.max(0.01, 1 - dz);
  return Math.sign(val) * Math.min(1, scaled);
}

const DIGITAL_KEYS: StadiaButtonName[] = [
  'a',
  'b',
  'x',
  'y',
  'l1',
  'r1',
  'l3',
  'r3',
  'select',
  'start',
  'dpadUp',
  'dpadDown',
  'dpadLeft',
  'dpadRight',
];

export class StadiaInputManager {
  private callbacks: StadiaInputCallbacks = {};
  private getConfig: () => GameConfig;
  private canvas: HTMLCanvasElement | null;

  private hidDevice: HIDDevice | null = null;
  private hidReport: HidReport0x10Snapshot | null = null;
  private hidPacketTimestamps: number[] = [];
  private lastHidButtons = 0;

  // Trigger plateau lock state
  private triggerHistory: TriggerSample[] = [];
  private peakSinceDraw = 0;
  private hasArmedDraw = false;
  private waitingForFullRelease = false;
  private lockedPreviewPower = 0;

  // Edge detection states
  private prevButtons: Record<StadiaButtonName, boolean> = {
    a: false,
    b: false,
    x: false,
    y: false,
    l1: false,
    r1: false,
    l3: false,
    r3: false,
    select: false,
    start: false,
    dpadUp: false,
    dpadDown: false,
    dpadLeft: false,
    dpadRight: false,
  };
  private prevComboL1R1 = false;
  private prevGamepadCapture = false;
  private prevGamepadAssistantFallback = false;
  private triggerBlocked = false;

  // Mouse & keyboard fallback (disabled unless mouseControlEnabled === true)
  private mouseAimX = 0;
  private mouseAimY = 0;
  private mouseActive = false;
  private mouseLeftHeld = false;
  private mouseRightHeld = false;
  private virtualR2 = 0;
  private shiftHeld = false;
  private keysHeld = new Set<string>();
  private lastTickAt = performance.now();

  private activeGamepadIndex: number | null = null;
  private disposed = false;

  public state: StadiaInputState = {
    sourceLabel: '等待手柄连接',
    gamepadConnected: false,
    gamepadName: '',
    hidSupported: typeof navigator !== 'undefined' && 'hid' in navigator,
    hidConnected: false,
    hidDeviceName: '',
    hidPacketRateHz: 0,
    hidReport: null,
    r2Raw: 0,
    l2Raw: 0,
    lx: 0,
    ly: 0,
    rx: 0,
    ry: 0,
    aHeld: false,
    bHeld: false,
    xHeld: false,
    yHeld: false,
    l1Held: false,
    r1Held: false,
    l3Held: false,
    r3Held: false,
    selectHeld: false,
    startHeld: false,
    dpadUp: false,
    dpadDown: false,
    dpadLeft: false,
    dpadRight: false,
    gamepadCaptureRaw: false,
    assistantHeld: false,
    captureHeld: false,
    inSweetSpot: false,
    lockedPreviewPower: 0,
  };

  constructor(
    canvas: HTMLCanvasElement | null,
    getConfig: () => GameConfig,
    callbacks: StadiaInputCallbacks = {}
  ) {
    this.canvas = canvas;
    this.getConfig = getConfig;
    this.callbacks = callbacks;

    this.bindDomEvents();
    void this.tryAutoAttachHid();
  }

  setCallbacks(callbacks: StadiaInputCallbacks): void {
    this.callbacks = callbacks;
  }

  setTriggerBlocked(blocked: boolean): void {
    this.triggerBlocked = blocked;
    if (blocked) {
      this.mouseLeftHeld = false;
      this.virtualR2 = 0;
      this.triggerHistory = [];
      this.hasArmedDraw = false;
      this.peakSinceDraw = 0;
      this.lockedPreviewPower = 0;
    }
  }

  private bindDomEvents(): void {
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    if (this.canvas) {
      this.canvas.addEventListener('pointermove', this.handlePointerMove);
      this.canvas.addEventListener('pointerdown', this.handlePointerDown);
      this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    }
    window.addEventListener('pointerup', this.handlePointerUp);

    if (navigator.hid) {
      navigator.hid.addEventListener('disconnect', this.handleHidDisconnect);
    }
  }

  dispose(): void {
    this.disposed = true;
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    if (this.canvas) {
      this.canvas.removeEventListener('pointermove', this.handlePointerMove);
      this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
      this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    }
    window.removeEventListener('pointerup', this.handlePointerUp);
    if (navigator.hid) {
      navigator.hid.removeEventListener('disconnect', this.handleHidDisconnect);
    }
    if (this.hidDevice) {
      this.hidDevice.removeEventListener('inputreport', this.handleHidInputReport);
    }
  }

  private handleGamepadConnected = (ev: GamepadEvent): void => {
    this.activeGamepadIndex = ev.gamepad.index;
  };

  private handleGamepadDisconnected = (ev: GamepadEvent): void => {
    if (this.activeGamepadIndex === ev.gamepad.index) {
      this.activeGamepadIndex = null;
    }
  };

  private handleHidDisconnect = (ev: HIDConnectionEvent): void => {
    if (this.hidDevice === ev.device) {
      this.hidDevice.removeEventListener('inputreport', this.handleHidInputReport);
      this.hidDevice = null;
      this.hidReport = null;
      this.state.hidConnected = false;
      this.state.hidDeviceName = '';
      this.state.hidPacketRateHz = 0;
      this.state.hidReport = null;
      this.state.assistantHeld = false;
      this.state.captureHeld = false;
    }
  };

  async tryAutoAttachHid(): Promise<boolean> {
    if (!navigator.hid) return false;
    try {
      const devices = await navigator.hid.getDevices();
      const matched = devices.find((d) =>
        STADIA_HID_FILTERS.some(
          (f) => f.vendorId === d.vendorId && f.productId === d.productId
        )
      );
      if (matched) {
        await this.attachHidDevice(matched);
        return true;
      }
    } catch {
      // Ignore silent auto-attach errors
    }
    return false;
  }

  async requestHidConnect(broadScan = false): Promise<{
    ok: boolean;
    reason?: 'cancelled' | 'unsupported' | 'error';
    message: string;
  }> {
    audioSynth.unlock();
    if (!navigator.hid) {
      return {
        ok: false,
        reason: 'unsupported',
        message: '当前浏览器不支持 WebHID，请使用桌面版 Chrome 或 Edge（需在 localhost 或 https 下）。',
      };
    }
    try {
      const filters: HIDDeviceFilter[] = broadScan
        ? [{ usagePage: 0xff00 }]
        : STADIA_HID_FILTERS;
      const devices = await navigator.hid.requestDevice({ filters });
      if (!devices.length) {
        return {
          ok: false,
          reason: 'cancelled',
          message: '未选择或未检测到 StadiaWave 0xFF00 设备。',
        };
      }
      await this.attachHidDevice(devices[0]);
      const vid = `0x${devices[0].vendorId.toString(16).toUpperCase().padStart(4, '0')}`;
      const pid = `0x${devices[0].productId.toString(16).toUpperCase().padStart(4, '0')}`;
      return {
        ok: true,
        message: `已连接伴生 WebHID：${devices[0].productName || 'StadiaWave'} (${vid}:${pid})`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, reason: 'error', message: `WebHID 连接失败：${msg}` };
    }
  }

  private async attachHidDevice(device: HIDDevice): Promise<void> {
    if (this.hidDevice && this.hidDevice !== device) {
      this.hidDevice.removeEventListener('inputreport', this.handleHidInputReport);
    }
    this.hidDevice = device;
    if (!device.opened) {
      await device.open();
    }
    this.lastHidButtons = 0;
    device.addEventListener('inputreport', this.handleHidInputReport);
    this.state.hidConnected = true;
    const vid = `0x${device.vendorId.toString(16).toUpperCase().padStart(4, '0')}`;
    const pid = `0x${device.productId.toString(16).toUpperCase().padStart(4, '0')}`;
    this.state.hidDeviceName = device.productName ? `${device.productName} (${vid}:${pid})` : `${vid}:${pid}`;
  }

  private handleHidInputReport = (ev: HIDInputReportEvent): void => {
    if (this.disposed || ev.reportId !== 0x10 || ev.data.byteLength < 19) return;
    const d = ev.data;
    const now = performance.now();

    const protoVer = d.getUint8(0);
    const seq = d.getUint8(1);
    const flags = d.getUint8(2);
    const buttons = d.getUint32(3, true);
    const lx = d.getInt16(7, true);
    const ly = d.getInt16(9, true);
    const rx = d.getInt16(11, true);
    const ry = d.getInt16(13, true);
    const l2 = d.getUint8(15);
    const r2 = d.getUint8(16);
    const batteryRaw = d.getUint8(17);
    const gamepadMode = d.getUint8(18);

    const rawHex: string[] = [];
    for (let i = 0; i < 19; i++) {
      rawHex.push(d.getUint8(i).toString(16).toUpperCase().padStart(2, '0'));
    }

    const rising = buttons & ~this.lastHidButtons;
    const falling = ~buttons & this.lastHidButtons;
    this.lastHidButtons = buttons;

    this.hidReport = {
      protoVer,
      seq,
      flags,
      ready: Boolean(flags & (1 << 0)),
      headset: Boolean(flags & (1 << 1)),
      micOn: Boolean(flags & (1 << 2)),
      rumbleReady: Boolean(flags & (1 << 4)),
      buttons,
      lx,
      ly,
      rx,
      ry,
      l2,
      r2,
      batteryPct: batteryRaw === 0xff ? null : Math.min(100, batteryRaw),
      gamepadMode,
      rawHex,
      timestamp: now,
    };

    this.state.hidConnected = true;
    this.state.hidReport = this.hidReport;
    this.state.assistantHeld = Boolean(buttons & (1 << 10));
    this.state.captureHeld = Boolean(buttons & (1 << 11));

    // Packet rate tracking (last 1000ms)
    this.hidPacketTimestamps.push(now);
    while (this.hidPacketTimestamps.length > 0 && now - this.hidPacketTimestamps[0] > 1000) {
      this.hidPacketTimestamps.shift();
    }
    this.state.hidPacketRateHz = this.hidPacketTimestamps.length;

    // Assistant (bit 10)
    if (rising & (1 << 10)) {
      this.callbacks.onAssistantDown?.();
    }
    if (falling & (1 << 10)) {
      this.callbacks.onAssistantUp?.();
    }

    // Capture (bit 11)
    if (rising & (1 << 11)) {
      this.callbacks.onCapture?.();
    }
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (!this.getConfig().mouseControlEnabled || !this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    this.mouseAimX = Math.max(-1, Math.min(1, nx * 1.15));
    this.mouseAimY = Math.max(-1, Math.min(1, ny * 1.15));
    this.mouseActive = true;
  };

  private handlePointerDown = (ev: PointerEvent): void => {
    audioSynth.unlock();
    if (!this.getConfig().mouseControlEnabled || this.triggerBlocked) return;
    this.mouseActive = true;
    this.handlePointerMove(ev);
    if (ev.button === 0) {
      this.mouseLeftHeld = true;
      this.virtualR2 = Math.max(this.virtualR2, 22);
    } else if (ev.button === 2) {
      this.mouseRightHeld = true;
    }
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    if (ev.button === 0 && this.mouseLeftHeld) {
      this.mouseLeftHeld = false;
      const cfg = this.getConfig();
      if (
        !this.triggerBlocked &&
        cfg.mouseControlEnabled &&
        cfg.triggerReleaseMode === 'release-r2' &&
        this.virtualR2 >= 24
      ) {
        const power = Math.round(this.virtualR2);
        this.virtualR2 = 0;
        this.triggerHistory = [];
        this.hasArmedDraw = false;
        this.peakSinceDraw = 0;
        this.callbacks.onTriggerRelease?.(power, false);
      } else {
        this.virtualR2 = 0;
      }
    } else if (ev.button === 2) {
      this.mouseRightHeld = false;
    }
  };

  private handleContextMenu = (ev: MouseEvent): void => {
    if (this.getConfig().mouseControlEnabled) {
      ev.preventDefault();
    }
  };

  private handleKeyDown = (ev: KeyboardEvent): void => {
    const target = ev.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    audioSynth.unlock();
    this.shiftHeld = ev.shiftKey;
    const code = ev.code;
    this.keysHeld.add(code);

    if (ev.repeat) return;

    // God mode panel toggle: G
    if (code === 'KeyG') {
      ev.preventDefault();
      this.callbacks.onToggleGodPanel?.();
      return;
    }

    // Voice command keyboard fallback: V
    if (code === 'KeyV') {
      this.state.assistantHeld = true;
      this.callbacks.onAssistantDown?.();
      return;
    }

    // Capture keyboard fallback: C
    if (code === 'KeyC') {
      this.callbacks.onCapture?.();
      return;
    }

    // Tap-to-fire keyboard fallback: Space when in tap-r1 mode
    if (
      !this.triggerBlocked &&
      code === 'Space' &&
      this.getConfig().triggerReleaseMode === 'tap-r1' &&
      this.state.r2Raw >= 24
    ) {
      ev.preventDefault();
      this.callbacks.onTriggerRelease?.(this.state.r2Raw, false);
    }
  };

  private handleKeyUp = (ev: KeyboardEvent): void => {
    this.shiftHeld = ev.shiftKey;
    this.keysHeld.delete(ev.code);
    if (ev.code === 'KeyV') {
      this.state.assistantHeld = false;
      this.callbacks.onAssistantUp?.();
    }
  };

  private pickActiveGamepad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.activeGamepadIndex !== null && pads[this.activeGamepadIndex]?.connected) {
      return pads[this.activeGamepadIndex] ?? null;
    }
    for (const p of pads) {
      if (p && p.connected) {
        this.activeGamepadIndex = p.index;
        return p;
      }
    }
    return null;
  }

  rumble(strongMagnitude: number, weakMagnitude: number, durationMs: number): void {
    if (!this.getConfig().rumbleEnabled) return;
    const pad = this.pickActiveGamepad() as
      | (Gamepad & {
          vibrationActuator?: {
            playEffect?: (type: string, params: Record<string, number>) => Promise<unknown>;
          };
        })
      | null;
    if (!pad?.vibrationActuator?.playEffect) return;
    try {
      void pad.vibrationActuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        })
        .catch(() => undefined);
    } catch {
      // Ignore unsupported browser rumble
    }
  }

  update(now: number = performance.now()): StadiaInputState {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickAt) / 1000));
    this.lastTickAt = now;

    const cfg = this.getConfig();
    const pad = this.pickActiveGamepad();
    const hidFresh = this.hidReport !== null && now - this.hidReport.timestamp < 300;

    let r2Raw = 0;
    let l2Raw = 0;
    let lx = 0;
    let ly = 0;
    let rx = 0;
    let ry = 0;
    let gpCapture = false;
    let gpAssistantFallback = false;

    const buttonsNow: Record<StadiaButtonName, boolean> = {
      a: false,
      b: false,
      x: false,
      y: false,
      l1: false,
      r1: false,
      l3: false,
      r3: false,
      select: false,
      start: false,
      dpadUp: false,
      dpadDown: false,
      dpadLeft: false,
      dpadRight: false,
    };

    if (pad) {
      this.state.gamepadConnected = true;
      this.state.gamepadName = pad.id;

      lx = applyDeadzone(pad.axes[0] ?? 0, cfg.stickDeadzone);
      ly = applyDeadzone(pad.axes[1] ?? 0, cfg.stickDeadzone);
      rx = applyDeadzone(pad.axes[2] ?? 0, cfg.stickDeadzone);
      ry = applyDeadzone(pad.axes[3] ?? 0, cfg.stickDeadzone);

      buttonsNow.a = Boolean(pad.buttons[0]?.pressed);
      buttonsNow.b = Boolean(pad.buttons[1]?.pressed);
      buttonsNow.x = Boolean(pad.buttons[2]?.pressed);
      buttonsNow.y = Boolean(pad.buttons[3]?.pressed);
      buttonsNow.l1 = Boolean(pad.buttons[4]?.pressed);
      buttonsNow.r1 = Boolean(pad.buttons[5]?.pressed);
      buttonsNow.select = Boolean(pad.buttons[8]?.pressed);
      buttonsNow.start = Boolean(pad.buttons[9]?.pressed);
      buttonsNow.l3 = Boolean(pad.buttons[10]?.pressed);
      buttonsNow.r3 = Boolean(pad.buttons[11]?.pressed);
      buttonsNow.dpadUp = Boolean(pad.buttons[12]?.pressed);
      buttonsNow.dpadDown = Boolean(pad.buttons[13]?.pressed);
      buttonsNow.dpadLeft = Boolean(pad.buttons[14]?.pressed);
      buttonsNow.dpadRight = Boolean(pad.buttons[15]?.pressed);
      gpCapture = Boolean(pad.buttons[17]?.pressed);
      gpAssistantFallback = buttonsNow.y; // Y / Triangle fallback when WebHID isn't connected

      l2Raw = Math.round((pad.buttons[6]?.value ?? 0) * 255);
      r2Raw = Math.round((pad.buttons[7]?.value ?? 0) * 255);

      if (hidFresh && this.hidReport) {
        r2Raw = this.hidReport.r2;
        l2Raw = this.hidReport.l2;
        if (Math.abs(rx) < 0.01 && Math.abs(ry) < 0.01) {
          rx = applyDeadzone(this.hidReport.rx / 32767, cfg.stickDeadzone);
          ry = applyDeadzone(this.hidReport.ry / 32767, cfg.stickDeadzone);
        }
        if (Math.abs(lx) < 0.01 && Math.abs(ly) < 0.01) {
          lx = applyDeadzone(this.hidReport.lx / 32767, cfg.stickDeadzone);
          ly = applyDeadzone(this.hidReport.ly / 32767, cfg.stickDeadzone);
        }
      }
      this.state.sourceLabel = hidFresh ? 'StadiaWave + WebHID' : 'Stadia 手柄 (Gamepad)';
    } else if (hidFresh && this.hidReport) {
      this.state.gamepadConnected = false;
      this.state.gamepadName = '';
      r2Raw = this.hidReport.r2;
      l2Raw = this.hidReport.l2;
      lx = applyDeadzone(this.hidReport.lx / 32767, cfg.stickDeadzone);
      ly = applyDeadzone(this.hidReport.ly / 32767, cfg.stickDeadzone);
      rx = applyDeadzone(this.hidReport.rx / 32767, cfg.stickDeadzone);
      ry = applyDeadzone(this.hidReport.ry / 32767, cfg.stickDeadzone);
      this.state.sourceLabel = 'StadiaWave WebHID 独立通道';
    } else {
      this.state.gamepadConnected = false;
      this.state.gamepadName = '';

      if (cfg.mouseControlEnabled) {
        this.state.sourceLabel = '鼠标/键盘模拟模式';
        if (this.mouseLeftHeld && !this.triggerBlocked) {
          const rampRate = this.shiftHeld ? 42 : 165;
          this.virtualR2 = Math.min(255, this.virtualR2 + rampRate * dt);
        } else {
          this.virtualR2 = 0;
        }
        r2Raw = Math.round(this.virtualR2);
        buttonsNow.l3 = this.mouseRightHeld || this.keysHeld.has('ShiftRight');

        if (this.mouseActive) {
          rx = this.mouseAimX;
          ry = this.mouseAimY;
        }
      } else {
        this.state.sourceLabel = '等待手柄连接';
        this.virtualR2 = 0;
        r2Raw = 0;
        buttonsNow.l3 = this.keysHeld.has('ShiftRight');
      }

      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) lx -= 1;
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) lx += 1;
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) ly -= 1;
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) ly += 1;
      if (this.keysHeld.has('KeyQ')) l2Raw = Math.max(l2Raw, 180);
    }

    // Fire digital rising-edge callbacks
    for (const btn of DIGITAL_KEYS) {
      if (buttonsNow[btn] && !this.prevButtons[btn]) {
        this.callbacks.onButtonDown?.(btn);
      }
      this.prevButtons[btn] = buttonsNow[btn];
    }

    // Deduplicated macOS DS4 Capture fallback ONLY when WebHID is NOT connected
    if (!this.state.hidConnected && gpCapture && !this.prevGamepadCapture) {
      this.callbacks.onCapture?.();
    }
    this.prevGamepadCapture = gpCapture;

    // Fallback Voice Command button (Y / Triangle) ONLY when WebHID is NOT connected
    if (!this.state.hidConnected) {
      if (gpAssistantFallback && !this.prevGamepadAssistantFallback) {
        this.state.assistantHeld = true;
        this.callbacks.onAssistantDown?.();
      } else if (!gpAssistantFallback && this.prevGamepadAssistantFallback) {
        this.state.assistantHeld = false;
        this.callbacks.onAssistantUp?.();
      }
    }
    this.prevGamepadAssistantFallback = gpAssistantFallback;

    // L1 + R1 combo opens God Mode tuning panel
    const comboNow = buttonsNow.l1 && buttonsNow.r1;
    if (comboNow && !this.prevComboL1R1) {
      this.callbacks.onToggleGodPanel?.();
    }

    // Tap-R1 release mode
    if (
      !this.triggerBlocked &&
      cfg.triggerReleaseMode === 'tap-r1' &&
      buttonsNow.r1 &&
      !buttonsNow.l1 &&
      !this.prevComboL1R1 &&
      r2Raw >= 24 &&
      !this.waitingForFullRelease
    ) {
      this.waitingForFullRelease = true;
      this.hasArmedDraw = false;
      this.callbacks.onTriggerRelease?.(r2Raw, false);
    }
    this.prevComboL1R1 = comboNow;

    // Plateau-Locked Analog Trigger Release Detector (when physical gamepad/HID active)
    if (!this.triggerBlocked && (pad || hidFresh)) {
      this.processAnalogTriggerRelease(now, r2Raw, cfg.triggerReleaseMode);
    } else if (!cfg.mouseControlEnabled || this.triggerBlocked) {
      this.lockedPreviewPower = 0;
    } else {
      this.lockedPreviewPower = r2Raw;
    }

    this.state.r2Raw = this.triggerBlocked ? 0 : r2Raw;
    this.state.l2Raw = l2Raw;
    this.state.lx = Math.max(-1, Math.min(1, lx));
    this.state.ly = Math.max(-1, Math.min(1, ly));
    this.state.rx = Math.max(-1, Math.min(1, rx));
    this.state.ry = Math.max(-1, Math.min(1, ry));

    this.state.aHeld = buttonsNow.a;
    this.state.bHeld = buttonsNow.b;
    this.state.xHeld = buttonsNow.x;
    this.state.yHeld = buttonsNow.y;
    this.state.l1Held = buttonsNow.l1;
    this.state.r1Held = buttonsNow.r1;
    this.state.l3Held = buttonsNow.l3;
    this.state.r3Held = buttonsNow.r3;
    this.state.selectHeld = buttonsNow.select;
    this.state.startHeld = buttonsNow.start;
    this.state.dpadUp = buttonsNow.dpadUp;
    this.state.dpadDown = buttonsNow.dpadDown;
    this.state.dpadLeft = buttonsNow.dpadLeft;
    this.state.dpadRight = buttonsNow.dpadRight;
    this.state.gamepadCaptureRaw = gpCapture;
    this.state.lockedPreviewPower = this.lockedPreviewPower;
    this.state.inSweetSpot =
      !this.triggerBlocked &&
      r2Raw >= 24 &&
      Math.abs(r2Raw - cfg.triggerSweetCenter) <= cfg.triggerSweetTolerance;

    return this.state;
  }

  private processAnalogTriggerRelease(
    now: number,
    r2: number,
    releaseMode: GameConfig['triggerReleaseMode']
  ): void {
    if (this.waitingForFullRelease) {
      if (r2 < 14) {
        this.waitingForFullRelease = false;
        this.triggerHistory = [];
        this.peakSinceDraw = 0;
        this.hasArmedDraw = false;
        this.lockedPreviewPower = 0;
      }
      return;
    }

    this.triggerHistory.push({ t: now, v: r2 });
    while (this.triggerHistory.length > 0 && now - this.triggerHistory[0].t > 220) {
      this.triggerHistory.shift();
    }

    if (r2 >= 28) {
      this.hasArmedDraw = true;
      if (r2 > this.peakSinceDraw) {
        this.peakSinceDraw = r2;
      }
    }

    // Estimate stable plateau value ~60-145ms ago so spring release doesn't drop to 0!
    const plateauSamples = this.triggerHistory.filter((s) => now - s.t >= 60 && now - s.t <= 145);
    if (plateauSamples.length > 0) {
      const sorted = plateauSamples.map((s) => s.v).sort((a, b) => a - b);
      this.lockedPreviewPower = sorted[Math.floor(sorted.length / 2)];
    } else {
      this.lockedPreviewPower = r2;
    }

    if (releaseMode === 'release-r2' && this.hasArmedDraw) {
      const dropFromPlateau = this.lockedPreviewPower - r2;
      const dropFromPeak = this.peakSinceDraw - r2;
      const released =
        (dropFromPlateau >= 24 && r2 < Math.max(20, this.lockedPreviewPower * 0.72)) ||
        (dropFromPeak >= 35 && r2 <= 22) ||
        r2 <= 10;

      if (released) {
        const firePower = Math.max(24, Math.min(255, Math.round(this.lockedPreviewPower || this.peakSinceDraw)));
        this.waitingForFullRelease = true;
        this.hasArmedDraw = false;
        this.peakSinceDraw = 0;
        this.triggerHistory = [];
        this.callbacks.onTriggerRelease?.(firePower, true);
      }
    } else if (!this.hasArmedDraw && r2 < 12) {
      this.peakSinceDraw = 0;
      this.lockedPreviewPower = 0;
    }
  }
}
