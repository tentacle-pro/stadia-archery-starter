import './ui/styles.css';
import { getThemeById, THEMES } from './assets/themeRegistry';
import { audioSynth } from './audio/audioSynth';
import { DEFAULT_GAME_CONFIG, type GameConfig } from './config/gameConfig';
import { ArcheryEngine, type FloatingCallout, type HudSnapshot } from './game/archeryEngine';
import { StadiaInputManager } from './input/stadiaInput';
import { VoiceSpellController } from './input/voiceSpell';
import { GodModePanel } from './ui/godModePanel';

const urlTheme = new URLSearchParams(window.location.search).get('theme');
const config: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  themeId: urlTheme ? getThemeById(urlTheme).id : DEFAULT_GAME_CONFIG.themeId,
};
let drawerOpen = false;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const focusVignette = document.getElementById('focus-vignette') as HTMLElement;
const calloutLayer = document.getElementById('callout-layer') as HTMLElement;
const shutterFlash = document.getElementById('shutter-flash') as HTMLElement;

const themeBadgeImg = document.getElementById('theme-badge-img') as HTMLImageElement;
const quickThemeSelect = document.getElementById('quick-theme-select') as HTMLSelectElement;
const hudScore = document.getElementById('hud-score') as HTMLElement;
const hudHits = document.getElementById('hud-hits') as HTMLElement;
const hudStreak = document.getElementById('hud-streak') as HTMLElement;
const hudWindChip = document.getElementById('hud-wind-chip') as HTMLElement;
const inputSourceLabel = document.getElementById('input-source-label') as HTMLElement;
const powerBadge = document.getElementById('power-badge') as HTMLElement;
const btnEnableMouse = document.getElementById('btn-enable-mouse') as HTMLButtonElement;

const crosshairAnchor = document.getElementById('crosshair-anchor') as HTMLElement;
const crosshairRing = document.getElementById('crosshair-ring') as HTMLElement;
const tensionSweetBand = document.getElementById('tension-sweet-band') as unknown as SVGCircleElement;
const tensionArcFill = document.getElementById('tension-arc-fill') as unknown as SVGCircleElement;
const breathHud = document.getElementById('breath-hud') as HTMLElement;
const breathFill = document.getElementById('breath-fill') as HTMLElement;
const breathLabel = document.getElementById('breath-label') as HTMLElement;
const levelBubbleBox = document.getElementById('level-bubble-box') as HTMLElement;
const levelBubbleDot = document.getElementById('level-bubble-dot') as HTMLElement;

const btnHidConnect = document.getElementById('btn-hid-connect') as HTMLButtonElement;
const btnCapture = document.getElementById('btn-capture') as HTMLButtonElement;
const btnToggleGod = document.getElementById('btn-toggle-god') as HTMLButtonElement;
const btnCloseGod = document.getElementById('btn-close-god') as HTMLButtonElement;
const btnResetGame = document.getElementById('btn-reset-game') as HTMLButtonElement;
const godDrawer = document.getElementById('god-drawer') as HTMLElement;
const godSlidersRoot = document.getElementById('god-sliders-root') as HTMLElement;

const voicePill = document.getElementById('voice-pill') as HTMLElement;
const voiceStatus = document.getElementById('voice-status') as HTMLElement;
const voiceMeterFill = document.getElementById('voice-meter-fill') as HTMLElement;

const hidHelpModal = document.getElementById('hid-help-modal') as HTMLElement;
const btnHidBroadScan = document.getElementById('btn-hid-broad-scan') as HTMLButtonElement;
const btnHidHelpClose = document.getElementById('btn-hid-help-close') as HTMLButtonElement;

const polaroidModal = document.getElementById('polaroid-modal') as HTMLElement;
const polaroidPreview = document.getElementById('polaroid-preview') as HTMLImageElement;
const btnPolaroidClose = document.getElementById('btn-polaroid-close') as HTMLButtonElement;
const btnPolaroidDownload = document.getElementById('btn-polaroid-download') as HTMLAnchorElement;

function populateQuickThemeSelect(): void {
  const groups = new Map<string, typeof THEMES>();
  for (const theme of THEMES) {
    const list = groups.get(theme.group) ?? [];
    list.push(theme);
    groups.set(theme.group, list);
  }
  groups.forEach((items, groupName) => {
    const og = document.createElement('optgroup');
    og.label = groupName;
    for (const t of items) {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = `🎨 ${t.name}`;
      og.appendChild(opt);
    }
    quickThemeSelect.appendChild(og);
  });
  quickThemeSelect.value = config.themeId;
}

function syncThemeChrome(): void {
  const theme = getThemeById(config.themeId);
  quickThemeSelect.value = theme.id;
  if (theme.badge) {
    themeBadgeImg.src = theme.badge;
    themeBadgeImg.style.display = 'inline-block';
  } else {
    themeBadgeImg.style.display = 'none';
  }
}

populateQuickThemeSelect();
syncThemeChrome();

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
  container: godSlidersRoot,
  config,
  categories: ['trigger', 'aim', 'physics', 'backdoor'],
  showThemePicker: true,
  onChange: () => {
    syncThemeChrome();
    engine.applyTheme(config.themeId);
  },
  onReset: () => {
    syncThemeChrome();
    engine.applyTheme(config.themeId);
  },
});

quickThemeSelect.addEventListener('change', () => {
  config.themeId = quickThemeSelect.value;
  godPanel.syncFromConfig();
  syncThemeChrome();
  engine.applyTheme(config.themeId);
  quickThemeSelect.blur();
});

const engine = new ArcheryEngine({
  canvas,
  mode: 'game',
  getConfig: () => config,
  onCallout: spawnCallout,
  onHudUpdate: updateHud,
});

const voiceSpell = new VoiceSpellController({
  onStatusChange: (text, listening, vol01) => {
    voiceStatus.textContent = text;
    voicePill.classList.toggle('listening', listening);
    voiceMeterFill.style.width = `${Math.round(vol01 * 100)}%`;
  },
  onSpellTriggered: (spell) => {
    engine.applySpell(spell);
    inputManager.rumble(0.35, 0.7, 160);
  },
});

function takePolaroidSnapshot(): void {
  shutterFlash.classList.add('active');
  audioSynth.playShutter();
  setTimeout(() => shutterFlash.classList.remove('active'), 110);

  const theme = getThemeById(config.themeId);
  const dataUrl = engine.capturePolaroid(`黄金 128 · ${theme.name}`);
  polaroidPreview.src = dataUrl;
  btnPolaroidDownload.href = dataUrl;
  polaroidModal.classList.add('open');
}

const inputManager = new StadiaInputManager(canvas, () => config, {
  onShoot: (power) => {
    engine.shootArrow(power);
  },
  onAssistantDown: () => {
    voiceSpell.startListening();
  },
  onAssistantUp: () => {
    voiceSpell.stopListening();
  },
  onCapture: () => {
    takePolaroidSnapshot();
  },
  onToggleGodPanel: () => {
    setDrawerOpen(!drawerOpen);
  },
});

function setDrawerOpen(open: boolean): void {
  drawerOpen = open;
  godDrawer.classList.toggle('open', open);
}

btnToggleGod.addEventListener('click', () => setDrawerOpen(!drawerOpen));
btnCloseGod.addEventListener('click', () => setDrawerOpen(false));
btnCapture.addEventListener('click', takePolaroidSnapshot);
btnPolaroidClose.addEventListener('click', () => polaroidModal.classList.remove('open'));
polaroidModal.addEventListener('click', (ev) => {
  if (ev.target === polaroidModal) polaroidModal.classList.remove('open');
});

btnEnableMouse.addEventListener('click', () => {
  config.mouseControlEnabled = true;
  godPanel.syncFromConfig();
});

async function handleHidConnect(broadScan = false): Promise<void> {
  const res = await inputManager.requestHidConnect(broadScan);
  if (res.ok) {
    btnHidConnect.textContent = '✅ Assistant 语音键已启用';
    btnHidConnect.classList.add('connected');
    hidHelpModal.classList.remove('open');
  } else if (res.reason !== 'unsupported') {
    hidHelpModal.classList.add('open');
  } else {
    alert(res.message);
  }
}

btnHidConnect.addEventListener('click', () => void handleHidConnect(false));
btnHidBroadScan.addEventListener('click', () => void handleHidConnect(true));
btnHidHelpClose.addEventListener('click', () => hidHelpModal.classList.remove('open'));
hidHelpModal.addEventListener('click', (ev) => {
  if (ev.target === hidHelpModal) hidHelpModal.classList.remove('open');
});

btnResetGame.addEventListener('click', () => {
  engine.resetRound(true);
});

// Parent Co-op Keyboard + Click Actions with clear visual 5s cooldowns!
interface CoopSlot {
  id: string;
  baseLabel: string;
  durationMs: number;
  until: number;
  wasOnCd: boolean;
  btn: HTMLButtonElement;
  overlay: HTMLElement;
  textEl: HTMLElement;
}

const COOP_DEFS: Record<string, { baseLabel: string; durationMs: number }> = {
  '1': { baseLabel: '[1] 清风护盾', durationMs: 5000 },
  '2': { baseLabel: '[2] 减速光环', durationMs: 5000 },
  '3': { baseLabel: '[3] 刮一阵妖风', durationMs: 5000 },
  '4': { baseLabel: '[4] 放顽皮假靶', durationMs: 5000 },
  left: { baseLabel: '[←] 移靶', durationMs: 1500 },
  right: { baseLabel: '[→] 移靶', durationMs: 1500 },
};

const coopSlots = new Map<string, CoopSlot>();
document.querySelectorAll<HTMLButtonElement>('[data-coop]').forEach((btn) => {
  const act = btn.dataset.coop;
  if (!act || !COOP_DEFS[act]) return;
  const overlay = btn.querySelector('.cd-overlay') as HTMLElement;
  const textEl = btn.querySelector('.cd-text') as HTMLElement;
  coopSlots.set(act, {
    id: act,
    baseLabel: COOP_DEFS[act].baseLabel,
    durationMs: COOP_DEFS[act].durationMs,
    until: 0,
    wasOnCd: false,
    btn,
    overlay,
    textEl,
  });
  btn.addEventListener('click', () => runCoopAction(act));
});

function runCoopAction(action: string): void {
  const slot = coopSlots.get(action);
  if (!slot) return;
  const now = performance.now();
  if (slot.until > now) return;

  slot.until = now + slot.durationMs;
  if (action === '1') engine.triggerWindShield();
  else if (action === '2') engine.triggerSlowAura();
  else if (action === '3') engine.triggerEvilGust();
  else if (action === '4') engine.spawnDecoyTarget();
  else if (action === 'left') engine.nudgeTargets(-1);
  else if (action === 'right') engine.nudgeTargets(1);
}

function updateCoopCooldownUI(now: number): void {
  coopSlots.forEach((slot) => {
    const remMs = slot.until - now;
    if (remMs > 0) {
      slot.wasOnCd = true;
      const pct = Math.min(100, (remMs / slot.durationMs) * 100);
      slot.btn.classList.add('on-cd');
      slot.btn.disabled = true;
      slot.overlay.style.width = `${pct.toFixed(1)}%`;
      slot.textEl.textContent = `${slot.baseLabel} ${(remMs / 1000).toFixed(1)}s`;
    } else {
      slot.btn.classList.remove('on-cd');
      slot.btn.disabled = false;
      slot.overlay.style.width = '0%';
      slot.textEl.textContent = slot.baseLabel;
      if (slot.wasOnCd) {
        slot.wasOnCd = false;
        slot.btn.classList.add('just-ready');
        setTimeout(() => slot.btn.classList.remove('just-ready'), 580);
      }
    }
  });
}

window.addEventListener('keydown', (ev) => {
  const target = ev.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
    return;
  }
  if (ev.repeat && ev.code !== 'ArrowLeft' && ev.code !== 'ArrowRight') return;

  if (ev.key === '1' || ev.key === '2' || ev.key === '3' || ev.key === '4') {
    runCoopAction(ev.key);
  } else if (ev.code === 'ArrowLeft') {
    ev.preventDefault();
    runCoopAction('left');
  } else if (ev.code === 'ArrowRight') {
    ev.preventDefault();
    runCoopAction('right');
  } else if (ev.code === 'Escape') {
    polaroidModal.classList.remove('open');
    hidHelpModal.classList.remove('open');
    setDrawerOpen(false);
  }
});

const ARC_CIRCUMFERENCE = 2 * Math.PI * 46;

function updateHud(hud: HudSnapshot): void {
  const inp = inputManager.state;
  const now = performance.now();
  updateCoopCooldownUI(now);

  hudScore.textContent = String(hud.score);
  hudHits.textContent = `${hud.hitsCount}/${hud.shotsFired}`;
  hudStreak.textContent = String(hud.streak);
  inputSourceLabel.textContent = inp.sourceLabel;
  powerBadge.textContent = `R2: ${inp.r2Raw} / 255`;

  btnEnableMouse.style.display =
    !inp.gamepadConnected && !inp.hidConnected && !config.mouseControlEnabled ? 'inline-flex' : 'none';

  if (inp.hidConnected && !btnHidConnect.classList.contains('connected')) {
    btnHidConnect.textContent = '✅ Assistant 语音键已启用';
    btnHidConnect.classList.add('connected');
  }

  const w = hud.effectiveWind;
  if (hud.windShieldRemaining > 0 || hud.calmWindRemaining > 0) {
    hudWindChip.textContent = '🛡️ 护盾/无风中';
  } else if (Math.abs(w) < 0.25) {
    hudWindChip.textContent = '🍃 微风平衡';
  } else {
    hudWindChip.textContent = w > 0 ? `🌬️ 右风 +${w.toFixed(1)}` : `🌬️ 左风 ${w.toFixed(1)}`;
  }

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
  tensionSweetBand.style.opacity = '0.85';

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
}

window.addEventListener('resize', () => engine.resize());

let prevTime = performance.now();
function loop(now: number): void {
  const dt = (now - prevTime) / 1000;
  prevTime = now;
  const input = inputManager.update(now);
  engine.update(dt, input, (s, w, ms) => inputManager.rumble(s, w, ms));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
