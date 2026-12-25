import './ui/styles.css';
import gameMeta from '../game.json';
import { DEFAULT_GAME_CONFIG, type GameConfig } from './config/gameConfig';
import { StadiaInputManager } from './input/stadiaInput';
import { VoiceSpellController } from './input/voiceSpell';
import { StarterStage } from './sandbox/starterStage';
import { GodModePanel } from './ui/godModePanel';

const config: GameConfig = { ...DEFAULT_GAME_CONFIG };

// DOM references
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const titleEl = document.getElementById('game-title') as HTMLElement;
const versionEl = document.getElementById('game-version') as HTMLElement;
const sourceChip = document.getElementById('input-source-chip') as HTMLElement;
const hudR2 = document.getElementById('hud-r2') as HTMLElement;
const hudL2 = document.getElementById('hud-l2') as HTMLElement;
const r2Chip = document.getElementById('r2-chip') as HTMLElement;
const hudPulses = document.getElementById('hud-pulses') as HTMLElement;
const hudTimeScale = document.getElementById('hud-timescale') as HTMLElement;
const gaugeSweetBand = document.getElementById('gauge-sweet-band') as unknown as SVGCircleElement;
const gaugeR2Arc = document.getElementById('gauge-r2-arc') as unknown as SVGCircleElement;
const gaugeReadout = document.getElementById('gauge-readout') as HTMLElement;
const calloutLayer = document.getElementById('callout-layer') as HTMLElement;
const voiceMeterFill = document.getElementById('voice-meter-fill') as HTMLElement;
const voiceStatus = document.getElementById('voice-status') as HTMLElement;

const btnHidConnect = document.getElementById('btn-hid-connect') as HTMLButtonElement;
const btnOpenGod = document.getElementById('btn-open-god') as HTMLButtonElement;
const btnCloseGod = document.getElementById('btn-close-god') as HTMLButtonElement;
const godDrawer = document.getElementById('god-drawer') as HTMLElement;
const godContainer = document.getElementById('god-panel-container') as HTMLElement;
const btnToggleMouse = document.getElementById('btn-toggle-mouse') as HTMLButtonElement;
const btnCaptureSnap = document.getElementById('btn-capture-snap') as HTMLButtonElement;

const polaroidModal = document.getElementById('polaroid-modal') as HTMLElement;
const polaroidImg = document.getElementById('polaroid-img') as HTMLImageElement;
const btnDownloadPolaroid = document.getElementById('btn-download-polaroid') as HTMLAnchorElement;
const btnClosePolaroid = document.getElementById('btn-close-polaroid') as HTMLButtonElement;

const hidHelpModal = document.getElementById('hid-help-modal') as HTMLElement;
const hidModalMsg = document.getElementById('hid-modal-msg') as HTMLElement;
const btnHidBroadScan = document.getElementById('btn-hid-broad-scan') as HTMLButtonElement;
const btnHidRetry = document.getElementById('btn-hid-retry') as HTMLButtonElement;
const btnHidClose = document.getElementById('btn-hid-close') as HTMLButtonElement;

const buttonPills = new Map<string, HTMLElement>();
document.querySelectorAll<HTMLElement>('#button-pills .key-pill').forEach((el) => {
  const key = el.dataset.btn;
  if (key) buttonPills.set(key, el);
});

// Sync title & version directly from root game.json
document.title = `${gameMeta.title} · StadiaWave`;
titleEl.textContent = gameMeta.title;
versionEl.textContent = `v${gameMeta.version}`;

const RING_RADIUS = 102;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;
gaugeSweetBand.setAttribute('stroke-dasharray', `0 ${RING_CIRC}`);
gaugeR2Arc.setAttribute('stroke-dasharray', `0 ${RING_CIRC}`);

function showCallout(text: string): void {
  const el = document.createElement('div');
  el.className = 'toast-callout';
  el.textContent = text;
  calloutLayer.innerHTML = '';
  calloutLayer.appendChild(el);
  window.setTimeout(() => {
    if (el.parentNode === calloutLayer) calloutLayer.removeChild(el);
  }, 1900);
}

function updateMouseButtonLabel(): void {
  btnToggleMouse.textContent = config.mouseControlEnabled ? '🖱️ 关闭鼠标模拟' : '🖱️ 开启鼠标模拟';
  btnToggleMouse.classList.toggle('connected', config.mouseControlEnabled);
}

let godOpen = false;
function toggleGodPanel(force?: boolean): void {
  godOpen = force ?? !godOpen;
  godDrawer.classList.toggle('open', godOpen);
}

const stage = new StarterStage(canvas);

const voice = new VoiceSpellController({
  onStatusChange(statusText, isListening, volume01) {
    voiceStatus.textContent = statusText;
    voiceMeterFill.style.width = `${Math.round((isListening ? volume01 : 0) * 100)}%`;
  },
  onSpellTriggered(spell, transcript, viaRoar) {
    stage.applyVoiceSpell(spell);
    input.rumble(0.65, 0.45, 220);
    showCallout(`${spell.badge}：${spell.name}${viaRoar ? '（声波触发）' : `「${transcript}」`}`);
  },
});

const input = new StadiaInputManager(canvas, () => config, {
  onTriggerRelease(power, usedPlateauLock) {
    const { isGolden } = stage.triggerPulse(power, config);
    input.rumble(isGolden ? 0.8 : 0.32, isGolden ? 0.6 : 0.18, isGolden ? 180 : 95);
    const modeTag = usedPlateauLock ? '平台锁定' : '模拟释放';
    showCallout(
      isGolden
        ? `🌟 黄金甜点脉冲！R2=${power} (${modeTag})`
        : `⚡ 释放脉冲 R2=${power}/255 (${modeTag})`
    );
  },
  onButtonDown(button) {
    stage.handleButtonDown(button);
  },
  onAssistantDown() {
    voice.startListening();
  },
  onAssistantUp() {
    voice.stopListening();
  },
  onCapture() {
    openPolaroidSnapshot();
  },
  onToggleGodPanel() {
    toggleGodPanel();
  },
});

const godPanel = new GodModePanel({
  container: godContainer,
  config,
  onChange() {
    updateMouseButtonLabel();
  },
  onReset() {
    updateMouseButtonLabel();
    showCallout('↺ 已恢复默认参数');
  },
});

function openPolaroidSnapshot(): void {
  const dataUrl = stage.capturePolaroid(
    gameMeta.title,
    gameMeta.tagline.slice(0, 32),
    input.state.r2Raw
  );
  polaroidImg.src = dataUrl;
  btnDownloadPolaroid.href = dataUrl;
  btnDownloadPolaroid.download = `${gameMeta.slug || 'stadiawave'}-moment.png`;
  polaroidModal.classList.add('open');
  input.setTriggerBlocked(true);
}

function closePolaroidModal(): void {
  polaroidModal.classList.remove('open');
  input.setTriggerBlocked(false);
}

async function handleHidConnect(broadScan = false): Promise<void> {
  const result = await input.requestHidConnect(broadScan);
  if (result.ok) {
    btnHidConnect.textContent = '✅ WebHID 已连接';
    btnHidConnect.classList.add('connected');
    hidHelpModal.classList.remove('open');
    showCallout(result.message);
  } else {
    hidModalMsg.textContent = result.message;
    hidHelpModal.classList.add('open');
  }
}

btnHidConnect.addEventListener('click', () => {
  void handleHidConnect(false);
});
btnHidRetry.addEventListener('click', () => {
  void handleHidConnect(false);
});
btnHidBroadScan.addEventListener('click', () => {
  void handleHidConnect(true);
});
btnHidClose.addEventListener('click', () => {
  hidHelpModal.classList.remove('open');
});

btnOpenGod.addEventListener('click', () => toggleGodPanel(true));
btnCloseGod.addEventListener('click', () => toggleGodPanel(false));

btnToggleMouse.addEventListener('click', () => {
  config.mouseControlEnabled = !config.mouseControlEnabled;
  godPanel.syncFromConfig();
  updateMouseButtonLabel();
  showCallout(config.mouseControlEnabled ? '🖱️ 已开启鼠标/WASD 模拟' : '已关闭鼠标模拟（仅手柄输入）');
});

btnCaptureSnap.addEventListener('click', openPolaroidSnapshot);
btnClosePolaroid.addEventListener('click', closePolaroidModal);

window.addEventListener('resize', () => stage.resize());

updateMouseButtonLabel();

let lastFrame = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;

  const st = input.update(now);
  const hud = stage.update(dt, st, config);

  sourceChip.textContent = st.sourceLabel;
  if (st.hidConnected) {
    btnHidConnect.textContent = '✅ WebHID 已连接';
    btnHidConnect.classList.add('connected');
  }

  hudR2.textContent = String(st.r2Raw);
  hudL2.textContent = String(st.l2Raw);
  hudPulses.textContent = String(hud.pulseCount);
  hudTimeScale.textContent = hud.activeEffectLabel
    ? `${hud.activeEffectLabel} · ${hud.timeScale.toFixed(1)}×`
    : `${hud.timeScale.toFixed(1)}×`;
  r2Chip.classList.toggle('sweet', st.inSweetSpot);

  // Update center SVG R2 arc & sweet-spot band
  const r2Len = (st.r2Raw / 255) * RING_CIRC;
  gaugeR2Arc.setAttribute('stroke-dasharray', `${r2Len} ${RING_CIRC}`);
  const sweetStart = Math.max(0, config.triggerSweetCenter - config.triggerSweetTolerance);
  const sweetEnd = Math.min(255, config.triggerSweetCenter + config.triggerSweetTolerance);
  const sweetLen = ((sweetEnd - sweetStart) / 255) * RING_CIRC;
  const sweetOffset = -((sweetStart / 255) * RING_CIRC);
  gaugeSweetBand.setAttribute('stroke-dasharray', `${sweetLen} ${RING_CIRC}`);
  gaugeSweetBand.setAttribute('stroke-dashoffset', String(sweetOffset));
  gaugeR2Arc.setAttribute(
    'stroke',
    st.inSweetSpot ? '#10b981' : st.r2Raw > sweetEnd ? '#ef4444' : '#0ea5e9'
  );
  gaugeReadout.textContent = st.inSweetSpot
    ? `🌟 黄金甜点! R2 ${st.r2Raw} / 255`
    : `R2 ${st.r2Raw} / 255 · 目标 ${config.triggerSweetCenter}`;
  gaugeReadout.classList.toggle('sweet', st.inSweetSpot);

  // Live button pills
  buttonPills.get('l1')?.classList.toggle('active', st.l1Held);
  buttonPills.get('r1')?.classList.toggle('active', st.r1Held);
  buttonPills.get('l3')?.classList.toggle('active', st.l3Held);
  buttonPills.get('a')?.classList.toggle('active', st.aHeld);
  buttonPills.get('b')?.classList.toggle('active', st.bHeld);
  buttonPills.get('x')?.classList.toggle('active', st.xHeld);
  buttonPills.get('y')?.classList.toggle('active', st.yHeld);
  buttonPills.get('assistant')?.classList.toggle('active', st.assistantHeld);
  buttonPills.get('capture')?.classList.toggle('active', st.captureHeld);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
