import './ui/styles.css';
import { audioSynth } from './audio/audioSynth';
import {
  DEFAULT_GAME_CONFIG,
  DEMO_PRESETS,
  type DemoPresetId,
  type GameConfig,
} from './config/gameConfig';
import { ArcheryEngine, type FloatingCallout, type HudSnapshot } from './game/archeryEngine';
import { StadiaInputManager } from './input/stadiaInput';
import { GodModePanel } from './ui/godModePanel';

const config: GameConfig = { ...DEFAULT_GAME_CONFIG, ...DEMO_PRESETS.vip.patch };
let activePreset: DemoPresetId = 'vip';
let drawerOpen = false;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const calloutLayer = document.getElementById('callout-layer') as HTMLElement;
const hudScore = document.getElementById('hud-score') as HTMLElement;
const hudStreak = document.getElementById('hud-streak') as HTMLElement;
const hudWindChip = document.getElementById('hud-wind-chip') as HTMLElement;
const inputSourceLabel = document.getElementById('input-source-label') as HTMLElement;
const hostModeDot = document.getElementById('host-mode-dot') as HTMLElement;
const versionTrigger = document.getElementById('version-trigger') as HTMLElement;

const crosshairAnchor = document.getElementById('crosshair-anchor') as HTMLElement;
const tensionSweetBand = document.getElementById('tension-sweet-band') as unknown as SVGCircleElement;
const tensionArcFill = document.getElementById('tension-arc-fill') as unknown as SVGCircleElement;
const breathPill = document.getElementById('breath-pill') as HTMLElement;
const breathFill = document.getElementById('breath-fill') as HTMLElement;
const levelBubbleBox = document.getElementById('level-bubble-box') as HTMLElement;
const levelBubbleDot = document.getElementById('level-bubble-dot') as HTMLElement;

const drawer = document.getElementById('dissection-drawer') as HTMLElement;
const drawerTagline = document.getElementById('drawer-preset-tagline') as HTMLElement;
const btnCloseDrawer = document.getElementById('btn-close-drawer') as HTMLButtonElement;
const btnHidConnect = document.getElementById('btn-hid-connect') as HTMLButtonElement;
const btnDrawerHid = document.getElementById('btn-drawer-hid') as HTMLButtonElement;
const btnResetRound = document.getElementById('btn-reset-round') as HTMLButtonElement;
const btnRematch = document.getElementById('btn-rematch') as HTMLButtonElement;

const readoutR2 = document.getElementById('readout-r2') as HTMLElement;
const readoutL2 = document.getElementById('readout-l2') as HTMLElement;
const oscCanvas = document.getElementById('osc-canvas') as HTMLCanvasElement;
const oscSweetRange = document.getElementById('osc-sweet-range') as HTMLElement;
const slidersRoot = document.getElementById('demo-sliders-root') as HTMLElement;

const hidStatusText = document.getElementById('hid-status-text') as HTMLElement;
const ledMode = document.getElementById('led-mode') as HTMLElement;
const ledHz = document.getElementById('led-hz') as HTMLElement;
const ledBat = document.getElementById('led-bat') as HTMLElement;
const ledMic = document.getElementById('led-mic') as HTMLElement;
const ledAst = document.getElementById('led-ast') as HTMLElement;
const ledCap = document.getElementById('led-cap') as HTMLElement;
const hidHexDump = document.getElementById('hid-hex-dump') as HTMLElement;
const hidBitsGrid = document.getElementById('hid-bits-grid') as HTMLElement;
const shutterFlash = document.getElementById('shutter-flash') as HTMLElement;

const presetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-preset]'));

// Initialize 32-bit visual pills inside collapsible hardware monitor
const bitPills: HTMLElement[] = [];
for (let b = 0; b < 32; b++) {
  const pill = document.createElement('span');
  pill.className = 'led-pill';
  pill.textContent = b === 10 ? 'b10:Ast' : b === 11 ? 'b11:Cap' : `b${b}`;
  hidBitsGrid.appendChild(pill);
  bitPills.push(pill);
}

function spawnCallout(c: FloatingCallout): void {
  const el = document.createElement('div');
  el.className = 'floating-callout';
  el.style.left = `${c.xPx}px`;
  el.style.top = `${c.yPx}px`;
  el.style.color = c.color;
  el.textContent = c.text;
  calloutLayer.appendChild(el);
  setTimeout(() => el.remove(), 1550);
}

const godPanel = new GodModePanel({
  container: slidersRoot,
  config,
  categories: ['backdoor', 'trigger', 'aim', 'physics'],
  showThemePicker: false,
  onChange: () => {
    oscSweetRange.textContent = `${config.idealPower} ± ${config.sweetTolerance}`;
  },
  onReset: () => {
    applyPreset('fair', false);
  },
});

const engine = new ArcheryEngine({
  canvas,
  mode: 'demo',
  getConfig: () => config,
  onCallout: spawnCallout,
  onHudUpdate: updateHud,
});

const inputManager = new StadiaInputManager(canvas, () => config, {
  onShoot: (power) => {
    engine.shootArrow(power);
  },
  onBackdoorToggle: () => {
    const next: DemoPresetId = activePreset === 'vip' ? 'hell' : 'vip';
    applyPreset(next, true);
  },
  onToggleGodPanel: () => {
    setDrawerOpen(!drawerOpen);
  },
  onCapture: () => {
    shutterFlash.classList.add('active');
    audioSynth.playShutter();
    setTimeout(() => shutterFlash.classList.remove('active'), 110);
  },
});

function setDrawerOpen(open: boolean): void {
  drawerOpen = open;
  drawer.classList.toggle('open', open);
}

function applyPreset(id: DemoPresetId, silentRumble: boolean): void {
  activePreset = id;
  const preset = DEMO_PRESETS[id];
  Object.assign(config, preset.patch);
  godPanel.syncFromConfig();
  oscSweetRange.textContent = `${config.idealPower} ± ${config.sweetTolerance}`;

  hostModeDot.className = `host-dot ${id}`;
  drawerTagline.textContent = `${preset.label}：${preset.tagline}`;

  presetButtons.forEach((btn) => {
    const pid = btn.dataset.preset as DemoPresetId;
    btn.className = 'preset-btn';
    if (pid === id) {
      btn.classList.add(`active-${id}`);
    }
  });

  if (silentRumble) {
    // 1 subtle pulse = VIP, 2 short pulses = Hell (host secret feedback!)
    if (id === 'vip') {
      inputManager.rumble(0.2, 0.45, 90);
    } else if (id === 'hell') {
      inputManager.rumble(0.4, 0.55, 70);
      setTimeout(() => inputManager.rumble(0.4, 0.55, 70), 140);
    }
  }
}

presetButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.preset as DemoPresetId;
    applyPreset(id, false);
  });
});

btnCloseDrawer.addEventListener('click', () => setDrawerOpen(false));
versionTrigger.addEventListener('click', (ev) => {
  if (ev.detail >= 3) {
    setDrawerOpen(!drawerOpen);
  }
});

async function handleHidConnect(): Promise<void> {
  const res = await inputManager.requestHidConnect();
  hidStatusText.textContent = res.message;
  if (res.ok) {
    btnHidConnect.textContent = '✅ StadiaWave 0xFF00 已连接';
    btnHidConnect.classList.add('connected');
  }
}

btnHidConnect.addEventListener('click', () => void handleHidConnect());
btnDrawerHid.addEventListener('click', () => void handleHidConnect());

function handleResetMatch(): void {
  engine.resetRound(true);
}
btnResetRound.addEventListener('click', handleResetMatch);
btnRematch.addEventListener('click', handleResetMatch);

// Oscilloscope history buffer (last ~4s at 60Hz)
const oscHistory: { r2: number; inSweet: boolean }[] = [];
const MAX_OSC_SAMPLES = 240;
const oscCtx = oscCanvas.getContext('2d')!;

function drawOscilloscope(): void {
  const w = oscCanvas.width;
  const h = oscCanvas.height;
  oscCtx.clearRect(0, 0, w, h);

  // Dark forest slate backdrop
  oscCtx.fillStyle = '#151f19';
  oscCtx.fillRect(0, 0, w, h);

  const yForVal = (v: number) => h - 8 - (Math.max(0, Math.min(255, v)) / 255) * (h - 16);

  // Sweet-spot band
  const sweetMin = Math.max(0, config.idealPower - config.sweetTolerance);
  const sweetMax = Math.min(255, config.idealPower + config.sweetTolerance);
  const yTop = yForVal(sweetMax);
  const yBot = yForVal(sweetMin);
  oscCtx.fillStyle = 'rgba(16, 185, 129, 0.24)';
  oscCtx.fillRect(0, yTop, w, Math.max(2, yBot - yTop));

  // Ideal 128 center line
  const yIdeal = yForVal(config.idealPower);
  oscCtx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
  oscCtx.lineWidth = 1.5;
  oscCtx.setLineDash([5, 4]);
  oscCtx.beginPath();
  oscCtx.moveTo(0, yIdeal);
  oscCtx.lineTo(w, yIdeal);
  oscCtx.stroke();
  oscCtx.setLineDash([]);

  // Overdraw snap threshold line
  if (config.snapThreshold < 255) {
    const ySnap = yForVal(config.snapThreshold);
    oscCtx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
    oscCtx.lineWidth = 1.2;
    oscCtx.beginPath();
    oscCtx.moveTo(0, ySnap);
    oscCtx.lineTo(w, ySnap);
    oscCtx.stroke();
  }

  // Waveform trace
  if (oscHistory.length > 1) {
    oscCtx.lineWidth = 2.5;
    oscCtx.beginPath();
    for (let i = 0; i < oscHistory.length; i++) {
      const x = (i / (MAX_OSC_SAMPLES - 1)) * w;
      const y = yForVal(oscHistory[i].r2);
      if (i === 0) oscCtx.moveTo(x, y);
      else oscCtx.lineTo(x, y);
    }
    const latest = oscHistory[oscHistory.length - 1];
    oscCtx.strokeStyle = latest.inSweet ? '#34d399' : '#fbbf24';
    oscCtx.stroke();
  }
}

const ARC_CIRCUMFERENCE = 2 * Math.PI * 46; // ~289

function updateHud(hud: HudSnapshot): void {
  const inp = inputManager.state;
  hudScore.textContent = String(hud.score);
  hudStreak.textContent = String(hud.streak);
  inputSourceLabel.textContent = inp.sourceLabel;

  const w = hud.effectiveWind;
  hudWindChip.textContent =
    Math.abs(w) < 0.25 ? '🍃 微风平衡' : w > 0 ? `🌬️ 右风 +${w.toFixed(1)}` : `🌬️ 左风 ${w.toFixed(1)}`;

  // Tension arc around crosshair
  const frac = inp.r2Raw / 255;
  tensionArcFill.style.strokeDasharray = `${(frac * ARC_CIRCUMFERENCE).toFixed(1)} ${ARC_CIRCUMFERENCE}`;
  const overdraw = config.snapThreshold < 255 && inp.r2Raw >= config.snapThreshold - 14;
  tensionArcFill.style.stroke = hud.bowSnapped
    ? '#ef4444'
    : inp.inSweetSpot
      ? '#10b981'
      : overdraw
        ? '#ef4444'
        : '#f59e0b';

  // Sweet zone highlight arc (only shown visibly when drawer is open OR subtly when drawing!)
  const sweetFracWidth = Math.min(1, (config.sweetTolerance * 2) / 255);
  const sweetStartFrac = Math.max(0, (config.idealPower - config.sweetTolerance) / 255);
  tensionSweetBand.style.strokeDasharray = `${(sweetFracWidth * ARC_CIRCUMFERENCE).toFixed(1)} ${ARC_CIRCUMFERENCE}`;
  tensionSweetBand.style.strokeDashoffset = `${(-sweetStartFrac * ARC_CIRCUMFERENCE).toFixed(1)}`;
  tensionSweetBand.style.opacity = drawerOpen ? '0.9' : '0.16';

  crosshairAnchor.classList.toggle('in-sweet', inp.inSweetSpot && !hud.bowSnapped);
  crosshairAnchor.classList.toggle('overdraw', overdraw || hud.bowSnapped);

  // Breath vs Spirit level HUD
  if (config.steadyingMode === 'breath-l3') {
    breathPill.style.display = 'block';
    levelBubbleBox.style.display = 'none';
    breathFill.style.width = `${Math.round(hud.breathRemaining01 * 100)}%`;
    breathFill.style.background = hud.outOfBreath ? '#ef4444' : inp.l3Held ? '#10b981' : '#38bdf8';
  } else {
    breathPill.style.display = 'none';
    levelBubbleBox.style.display = 'flex';
    levelBubbleDot.style.transform = `translate(${hud.levelBubbleX * 9}px, ${hud.levelBubbleY * 9}px)`;
  }

  // Oscilloscope sample & Dissection drawer telemetry (update when open for crisp 60fps view)
  oscHistory.push({ r2: inp.r2Raw, inSweet: inp.inSweetSpot });
  if (oscHistory.length > MAX_OSC_SAMPLES) oscHistory.shift();

  if (drawerOpen) {
    readoutR2.innerHTML = `${inp.r2Raw} <small style="font-size: 13px">/ 255</small>`;
    readoutR2.className = `value ${inp.inSweetSpot ? 'sweet' : ''}`;
    readoutL2.textContent = `L2: ${inp.l2Raw} · 锁定: ${Math.round(inp.lockedPreviewPower)}`;
    drawOscilloscope();

    if (inp.hidConnected) {
      btnHidConnect.textContent = '✅ StadiaWave 0xFF00 已连接';
      btnHidConnect.classList.add('connected');
      hidStatusText.textContent = `已连接：${inp.hidDeviceName}`;
    }

    if (inp.hidReport) {
      const r = inp.hidReport;
      ledMode.textContent = `模式: ${r.gamepadMode === 0 ? 'DS4' : 'XInput'}`;
      ledMode.className = 'led-pill on';
      ledHz.textContent = `速率: ${inp.hidPacketRateHz} Hz`;
      ledHz.className = 'led-pill on';
      ledBat.textContent = r.batteryPct === null ? '电量: --' : `电量: ${r.batteryPct}%`;
      ledBat.className = 'led-pill on';
      ledMic.className = `led-pill ${r.micOn ? 'on' : ''}`;
      ledAst.className = `led-pill ${r.buttons & (1 << 10) ? 'on' : ''}`;
      ledCap.className = `led-pill ${r.buttons & (1 << 11) ? 'on' : ''}`;
      hidHexDump.textContent = `Report 0x10 [seq=${r.seq}]: ${r.rawHex.join(' ')}`;

      for (let b = 0; b < 32; b++) {
        bitPills[b].className = `led-pill ${(r.buttons & (1 << b)) !== 0 ? 'on' : ''}`;
      }
    }
  }
}

window.addEventListener('resize', () => engine.resize());

// Start on VIP backdoor silently so host shines while others struggle until L1 double-tap or G reveal!
applyPreset('vip', false);

let prevTime = performance.now();
function loop(now: number): void {
  const dt = (now - prevTime) / 1000;
  prevTime = now;

  const input = inputManager.update(now);
  engine.update(dt, input, (s, w, ms) => inputManager.rumble(s, w, ms));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
