import './ui/styles.css';
import { audioSynth } from './audio/audioSynth';
import {
  DEFAULT_GAME_CONFIG,
  DEMO_PRESETS,
  type DemoPresetId,
  type GameConfig,
} from './config/gameConfig';
import {
  ArcheryEngine,
  type ArrowResolvedInfo,
  type FloatingCallout,
  type HudSnapshot,
} from './game/archeryEngine';
import { StadiaInputManager } from './input/stadiaInput';
import { GodModePanel } from './ui/godModePanel';

const MAX_ARROWS = 10;
const projectSlug = /^\/p\/([a-z0-9-]+)\//.exec(location.pathname)?.[1];
// Scope to the team so publishing a new revision keeps its leaderboard.
const TOP5_STORAGE_KEY = projectSlug ? 'stadia_demo_top5_v1:' + projectSlug : 'stadia_demo_top5_v1';

interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  hits: number;
  goldenHits: number;
  avgPower: number;
  timestamp: number;
}

import { getThemeById } from './assets/themeRegistry';
const urlTheme = new URLSearchParams(window.location.search).get('theme');
const config: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  ...DEMO_PRESETS.vip.patch,
  themeId: urlTheme ? getThemeById(urlTheme).id : DEFAULT_GAME_CONFIG.themeId,
};
let activePreset: DemoPresetId = 'vip';
let drawerOpen = false;
let currentPlayerName = '神射手';
let roundFinished = false;
let latestRoundId: string | null = null;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const focusVignette = document.getElementById('focus-vignette') as HTMLElement;
const calloutLayer = document.getElementById('callout-layer') as HTMLElement;
const hudPlayerName = document.getElementById('hud-player-name') as HTMLElement;
const hudArrowsLeft = document.getElementById('hud-arrows-left') as HTMLElement;
const hudScore = document.getElementById('hud-score') as HTMLElement;
const hudStreak = document.getElementById('hud-streak') as HTMLElement;
const hudWindChip = document.getElementById('hud-wind-chip') as HTMLElement;
const inputSourceLabel = document.getElementById('input-source-label') as HTMLElement;
const btnEnableMouse = document.getElementById('btn-enable-mouse') as HTMLButtonElement;
const hostModeDot = document.getElementById('host-mode-dot') as HTMLElement;
const versionTrigger = document.getElementById('version-trigger') as HTMLElement;

const crosshairAnchor = document.getElementById('crosshair-anchor') as HTMLElement;
const crosshairRing = document.getElementById('crosshair-ring') as HTMLElement;
const tensionSweetBand = document.getElementById('tension-sweet-band') as unknown as SVGCircleElement;
const tensionArcFill = document.getElementById('tension-arc-fill') as unknown as SVGCircleElement;
const breathHud = document.getElementById('breath-hud') as HTMLElement;
const breathFill = document.getElementById('breath-fill') as HTMLElement;
const breathLabel = document.getElementById('breath-label') as HTMLElement;
const levelBubbleBox = document.getElementById('level-bubble-box') as HTMLElement;
const levelBubbleDot = document.getElementById('level-bubble-dot') as HTMLElement;

const drawer = document.getElementById('dissection-drawer') as HTMLElement;
const drawerTagline = document.getElementById('drawer-preset-tagline') as HTMLElement;
const btnCloseDrawer = document.getElementById('btn-close-drawer') as HTMLButtonElement;
const btnHidConnect = document.getElementById('btn-hid-connect') as HTMLButtonElement;
const btnDrawerHid = document.getElementById('btn-drawer-hid') as HTMLButtonElement;
const btnDrawerHidBroad = document.getElementById('btn-drawer-hid-broad') as HTMLButtonElement;
const btnResetRound = document.getElementById('btn-reset-round') as HTMLButtonElement;
const btnRematch = document.getElementById('btn-rematch') as HTMLButtonElement;
const btnClearTop5 = document.getElementById('btn-clear-top5') as HTMLButtonElement;

const roundStartModal = document.getElementById('round-start-modal') as HTMLElement;
const playerNameInput = document.getElementById('player-name-input') as HTMLInputElement;
const btnStartRound = document.getElementById('btn-start-round') as HTMLButtonElement;
const startTop5Box = document.getElementById('start-top5-box') as HTMLElement;
const startTop5List = document.getElementById('start-top5-list') as HTMLElement;

const roundOverModal = document.getElementById('round-over-modal') as HTMLElement;
const overHeadline = document.getElementById('over-headline') as HTMLElement;
const overScore = document.getElementById('over-score') as HTMLElement;
const overHits = document.getElementById('over-hits') as HTMLElement;
const overGolden = document.getElementById('over-golden') as HTMLElement;
const overAvgPower = document.getElementById('over-avg-power') as HTMLElement;
const overTop5List = document.getElementById('over-top5-list') as HTMLElement;
const btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;
const btnNextPlayer = document.getElementById('btn-next-player') as HTMLButtonElement;

const hidHelpModal = document.getElementById('hid-help-modal') as HTMLElement;
const btnHidBroadScan = document.getElementById('btn-hid-broad-scan') as HTMLButtonElement;
const btnHidHelpClose = document.getElementById('btn-hid-help-close') as HTMLButtonElement;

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

const bitPills: HTMLElement[] = [];
for (let b = 0; b < 32; b++) {
  const pill = document.createElement('span');
  pill.className = 'led-pill';
  pill.textContent = b === 10 ? 'b10:Ast' : b === 11 ? 'b11:Cap' : `b${b}`;
  hidBitsGrid.appendChild(pill);
  bitPills.push(pill);
}

function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(TOP5_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLeaderboardEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
  const list = loadLeaderboard();
  list.push(entry);
  list.sort((a, b) => (b.score !== a.score ? b.score - a.score : b.hits - a.hits));
  const top5 = list.slice(0, 5);
  try {
    localStorage.setItem(TOP5_STORAGE_KEY, JSON.stringify(top5));
  } catch {
    // Ignore storage quota errors
  }
  return top5;
}

function renderLeaderboardList(container: HTMLElement, entries: LeaderboardEntry[], highlightId: string | null): void {
  container.innerHTML = '';
  if (!entries.length) {
    container.innerHTML = `<div class="slider-hint">还没有记录，快打响第一局！</div>`;
    return;
  }
  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  entries.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = `lb-row${item.id === highlightId ? ' highlight' : ''}`;
    row.innerHTML = `
      <span>${medals[idx] ?? idx + 1}</span>
      <span>${escapeHtml(item.name)}</span>
      <span class="lb-meta">命中 ${item.hits}/${MAX_ARROWS} · 128×${item.goldenHits}</span>
      <span class="lb-score">${item.score} 分</span>
    `;
    container.appendChild(row);
  });
}

function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch)
  );
}

function refreshStartLeaderboard(): void {
  const top5 = loadLeaderboard();
  if (top5.length > 0) {
    startTop5Box.style.display = 'block';
    renderLeaderboardList(startTop5List, top5, null);
  } else {
    startTop5Box.style.display = 'none';
  }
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
  showThemePicker: true,
  onChange: () => {
    oscSweetRange.textContent = `${config.idealPower} ± ${config.sweetTolerance}`;
    engine.applyTheme(config.themeId);
  },
  onReset: () => {
    applyPreset('fair', false);
    engine.applyTheme(config.themeId);
  },
});

const engine = new ArcheryEngine({
  canvas,
  mode: 'demo',
  maxArrowsPerRound: MAX_ARROWS,
  getConfig: () => config,
  onCallout: spawnCallout,
  onHudUpdate: updateHud,
  onArrowResolved: handleArrowResolved,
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

function syncShootingBlockState(): void {
  const anyModalOpen =
    roundStartModal.classList.contains('open') ||
    roundOverModal.classList.contains('open') ||
    hidHelpModal.classList.contains('open');
  inputManager.setShootingBlocked(anyModalOpen || roundFinished);
}

function startNewRound(name: string): void {
  currentPlayerName = name.trim() || '神秘神射手';
  hudPlayerName.textContent = currentPlayerName;
  roundFinished = false;
  latestRoundId = null;
  roundStartModal.classList.remove('open');
  roundOverModal.classList.remove('open');
  engine.resetRound(true);
  syncShootingBlockState();
}

function openNameModal(): void {
  roundFinished = false;
  roundOverModal.classList.remove('open');
  refreshStartLeaderboard();
  roundStartModal.classList.add('open');
  playerNameInput.value = '';
  syncShootingBlockState();
  setTimeout(() => playerNameInput.focus(), 40);
}

function handleArrowResolved(info: ArrowResolvedInfo): void {
  if (roundFinished || info.resolvedArrowsCount < MAX_ARROWS) return;
  roundFinished = true;
  syncShootingBlockState();

  const entry: LeaderboardEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: currentPlayerName,
    score: info.score,
    hits: info.hitsCount,
    goldenHits: info.goldenHitsCount,
    avgPower: info.avgPower,
    timestamp: Date.now(),
  };
  latestRoundId = entry.id;
  const top5 = saveLeaderboardEntry(entry);

  overHeadline.textContent = `🏁 ${currentPlayerName} · 10 箭完赛！`;
  overScore.textContent = String(info.score);
  overHits.textContent = `${info.hitsCount}/${MAX_ARROWS}`;
  overGolden.textContent = String(info.goldenHitsCount);
  overAvgPower.textContent = String(info.avgPower);
  renderLeaderboardList(overTop5List, top5, latestRoundId);

  setTimeout(() => {
    roundOverModal.classList.add('open');
    syncShootingBlockState();
  }, 450);
}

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

btnEnableMouse.addEventListener('click', () => {
  config.mouseControlEnabled = true;
  godPanel.syncFromConfig();
});

async function handleHidConnect(broadScan = false): Promise<void> {
  const res = await inputManager.requestHidConnect(broadScan);
  hidStatusText.textContent = res.message;
  if (res.ok) {
    btnHidConnect.textContent = '✅ Assistant 键已启用 (0xFF00)';
    btnHidConnect.classList.add('connected');
    hidHelpModal.classList.remove('open');
    syncShootingBlockState();
  } else if (res.reason !== 'unsupported') {
    hidHelpModal.classList.add('open');
    syncShootingBlockState();
  } else {
    alert(res.message);
  }
}

btnHidConnect.addEventListener('click', () => void handleHidConnect(false));
btnDrawerHid.addEventListener('click', () => void handleHidConnect(false));
btnDrawerHidBroad.addEventListener('click', () => void handleHidConnect(true));
btnHidBroadScan.addEventListener('click', () => void handleHidConnect(true));
btnHidHelpClose.addEventListener('click', () => {
  hidHelpModal.classList.remove('open');
  syncShootingBlockState();
});

btnStartRound.addEventListener('click', () => startNewRound(playerNameInput.value));
playerNameInput.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    startNewRound(playerNameInput.value);
  }
});

btnResetRound.addEventListener('click', openNameModal);
btnNextPlayer.addEventListener('click', openNameModal);
btnPlayAgain.addEventListener('click', () => startNewRound(currentPlayerName));
btnRematch.addEventListener('click', openNameModal);

btnClearTop5.addEventListener('click', () => {
  localStorage.removeItem(TOP5_STORAGE_KEY);
  refreshStartLeaderboard();
  renderLeaderboardList(overTop5List, [], null);
});

const oscHistory: { r2: number; inSweet: boolean }[] = [];
const MAX_OSC_SAMPLES = 240;
const oscCtx = oscCanvas.getContext('2d')!;

function drawOscilloscope(): void {
  const w = oscCanvas.width;
  const h = oscCanvas.height;
  oscCtx.clearRect(0, 0, w, h);

  oscCtx.fillStyle = '#151f19';
  oscCtx.fillRect(0, 0, w, h);

  const yForVal = (v: number) => h - 8 - (Math.max(0, Math.min(255, v)) / 255) * (h - 16);

  const sweetMin = Math.max(0, config.idealPower - config.sweetTolerance);
  const sweetMax = Math.min(255, config.idealPower + config.sweetTolerance);
  const yTop = yForVal(sweetMax);
  const yBot = yForVal(sweetMin);
  oscCtx.fillStyle = 'rgba(16, 185, 129, 0.24)';
  oscCtx.fillRect(0, yTop, w, Math.max(2, yBot - yTop));

  const yIdeal = yForVal(config.idealPower);
  oscCtx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
  oscCtx.lineWidth = 1.5;
  oscCtx.setLineDash([5, 4]);
  oscCtx.beginPath();
  oscCtx.moveTo(0, yIdeal);
  oscCtx.lineTo(w, yIdeal);
  oscCtx.stroke();
  oscCtx.setLineDash([]);

  if (config.snapThreshold < 255) {
    const ySnap = yForVal(config.snapThreshold);
    oscCtx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
    oscCtx.lineWidth = 1.2;
    oscCtx.beginPath();
    oscCtx.moveTo(0, ySnap);
    oscCtx.lineTo(w, ySnap);
    oscCtx.stroke();
  }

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

const ARC_CIRCUMFERENCE = 2 * Math.PI * 46;

function updateHud(hud: HudSnapshot): void {
  const inp = inputManager.state;
  const arrowsLeft = Math.max(0, MAX_ARROWS - hud.shotsFired);
  hudArrowsLeft.textContent = `${arrowsLeft}/${MAX_ARROWS}`;
  hudScore.textContent = String(hud.score);
  hudStreak.textContent = String(hud.streak);
  inputSourceLabel.textContent = inp.sourceLabel;

  btnEnableMouse.style.display =
    !inp.gamepadConnected && !inp.hidConnected && !config.mouseControlEnabled ? 'inline-flex' : 'none';

  const w = hud.effectiveWind;
  hudWindChip.textContent =
    Math.abs(w) < 0.25 ? '🍃 微风平衡' : w > 0 ? `🌬️ 右风 +${w.toFixed(1)}` : `🌬️ 左风 ${w.toFixed(1)}`;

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

  const sweetFracWidth = Math.min(1, (config.sweetTolerance * 2) / 255);
  const sweetStartFrac = Math.max(0, (config.idealPower - config.sweetTolerance) / 255);
  tensionSweetBand.style.strokeDasharray = `${(sweetFracWidth * ARC_CIRCUMFERENCE).toFixed(1)} ${ARC_CIRCUMFERENCE}`;
  tensionSweetBand.style.strokeDashoffset = `${(-sweetStartFrac * ARC_CIRCUMFERENCE).toFixed(1)}`;
  tensionSweetBand.style.opacity = drawerOpen ? '0.9' : '0.16';

  crosshairAnchor.classList.toggle('in-sweet', inp.inSweetSpot && !hud.bowSnapped);
  crosshairAnchor.classList.toggle('overdraw', overdraw || hud.bowSnapped);
  crosshairRing.style.transform = `translate(${hud.swayVisualX.toFixed(1)}px, ${hud.swayVisualY.toFixed(1)}px)`;

  if (config.steadyingMode === 'breath-l3') {
    breathHud.style.display = 'flex';
    levelBubbleBox.style.display = 'none';
    const pct = Math.round(hud.breathRemaining01 * 100);
    breathFill.style.width = `${pct}%`;
    breathFill.style.background = hud.outOfBreath ? '#ef4444' : hud.isFocusedHold ? '#10b981' : '#38bdf8';

    breathHud.classList.toggle('focused', hud.isFocusedHold);
    breathHud.classList.toggle('gasping', hud.outOfBreath);
    focusVignette.classList.toggle('focused', hud.isFocusedHold);
    focusVignette.classList.toggle('gasping', hud.outOfBreath);

    if (hud.outOfBreath) {
      breathLabel.textContent = '😮‍💨 憋不住了！快松 L3 换气！';
    } else if (hud.isFocusedHold) {
      const remSec = (hud.breathRemaining01 * config.breathMaxSeconds).toFixed(1);
      breathLabel.textContent = `🎯 屏息锁稳 ${remSec}s`;
    } else {
      breathLabel.textContent = pct < 98 ? `🫁 换气恢复中 ${pct}%` : '🫁 按住 L3 屏息稳弓';
    }
  } else {
    breathHud.style.display = 'none';
    levelBubbleBox.style.display = 'flex';
    focusVignette.classList.remove('focused', 'gasping');
    levelBubbleDot.style.transform = `translate(${hud.levelBubbleX * 9}px, ${hud.levelBubbleY * 9}px)`;
  }

  oscHistory.push({ r2: inp.r2Raw, inSweet: inp.inSweetSpot });
  if (oscHistory.length > MAX_OSC_SAMPLES) oscHistory.shift();

  if (drawerOpen) {
    readoutR2.innerHTML = `${inp.r2Raw} <small style="font-size: 13px">/ 255</small>`;
    readoutR2.className = `value ${inp.inSweetSpot ? 'sweet' : ''}`;
    readoutL2.textContent = `L2: ${inp.l2Raw} · 锁定: ${Math.round(inp.lockedPreviewPower)}`;
    drawOscilloscope();

    if (inp.hidConnected) {
      btnHidConnect.textContent = '✅ Assistant 键已启用 (0xFF00)';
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

// Start silently on VIP backdoor, show name modal ready for contestant #1
applyPreset('vip', false);
refreshStartLeaderboard();
syncShootingBlockState();

let prevTime = performance.now();
function loop(now: number): void {
  const dt = (now - prevTime) / 1000;
  prevTime = now;

  const input = inputManager.update(now);
  engine.update(dt, input, (s, w, ms) => inputManager.rumble(s, w, ms));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
