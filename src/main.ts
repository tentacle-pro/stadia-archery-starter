import './ui/styles.css';
import { audioSynth } from './audio/audioSynth';
import { DEFAULT_GAME_CONFIG, type GameConfig } from './config/gameConfig';
import { ArcheryEngine, type FloatingCallout, type HudSnapshot } from './game/archeryEngine';
import { StadiaInputManager } from './input/stadiaInput';
import { VoiceSpellController } from './input/voiceSpell';
import { GodModePanel } from './ui/godModePanel';

const config: GameConfig = { ...DEFAULT_GAME_CONFIG };
let drawerOpen = false;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const calloutLayer = document.getElementById('callout-layer') as HTMLElement;
const shutterFlash = document.getElementById('shutter-flash') as HTMLElement;

const hudScore = document.getElementById('hud-score') as HTMLElement;
const hudHits = document.getElementById('hud-hits') as HTMLElement;
const hudStreak = document.getElementById('hud-streak') as HTMLElement;
const hudWindChip = document.getElementById('hud-wind-chip') as HTMLElement;
const inputSourceLabel = document.getElementById('input-source-label') as HTMLElement;
const powerBadge = document.getElementById('power-badge') as HTMLElement;

const crosshairAnchor = document.getElementById('crosshair-anchor') as HTMLElement;
const tensionSweetBand = document.getElementById('tension-sweet-band') as unknown as SVGCircleElement;
const tensionArcFill = document.getElementById('tension-arc-fill') as unknown as SVGCircleElement;
const breathPill = document.getElementById('breath-pill') as HTMLElement;
const breathFill = document.getElementById('breath-fill') as HTMLElement;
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

const polaroidModal = document.getElementById('polaroid-modal') as HTMLElement;
const polaroidPreview = document.getElementById('polaroid-preview') as HTMLImageElement;
const btnPolaroidClose = document.getElementById('btn-polaroid-close') as HTMLButtonElement;
const btnPolaroidDownload = document.getElementById('btn-polaroid-download') as HTMLAnchorElement;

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

new GodModePanel({
  container: godSlidersRoot,
  config,
  categories: ['trigger', 'aim', 'physics', 'backdoor'],
  showThemePicker: true,
  onChange: () => {
    engine.applyTheme(config.themeId);
  },
  onReset: () => {
    engine.applyTheme(config.themeId);
  },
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

  const dataUrl = engine.capturePolaroid('黄金 128 · 亲子森林射箭场');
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

btnHidConnect.addEventListener('click', async () => {
  const res = await inputManager.requestHidConnect();
  if (res.ok) {
    btnHidConnect.textContent = '✅ StadiaWave 增强已连接';
    btnHidConnect.classList.add('connected');
  } else {
    alert(res.message);
  }
});

btnResetGame.addEventListener('click', () => {
  engine.resetRound(true);
});

// Parent Co-op Keyboard + Click Actions (with friendly cooldowns)
const coopCooldowns: Record<string, number> = {};
function runCoopAction(action: string): void {
  const now = performance.now();
  if ((coopCooldowns[action] ?? 0) > now) return;

  if (action === '1') {
    coopCooldowns[action] = now + 7000;
    engine.triggerWindShield();
  } else if (action === '2') {
    coopCooldowns[action] = now + 7000;
    engine.triggerSlowAura();
  } else if (action === '3') {
    coopCooldowns[action] = now + 5000;
    engine.triggerEvilGust();
  } else if (action === '4') {
    coopCooldowns[action] = now + 4000;
    engine.spawnDecoyTarget();
  } else if (action === 'left') {
    coopCooldowns[action] = now + 180;
    engine.nudgeTargets(-1);
  } else if (action === 'right') {
    coopCooldowns[action] = now + 180;
    engine.nudgeTargets(1);
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-coop]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const act = btn.dataset.coop;
    if (act) runCoopAction(act);
  });
});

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
    setDrawerOpen(false);
  }
});

const ARC_CIRCUMFERENCE = 2 * Math.PI * 46;

function updateHud(hud: HudSnapshot): void {
  const inp = inputManager.state;
  hudScore.textContent = String(hud.score);
  hudHits.textContent = `${hud.hitsCount}/${hud.shotsFired}`;
  hudStreak.textContent = String(hud.streak);
  inputSourceLabel.textContent = inp.sourceLabel;
  powerBadge.textContent = `R2: ${inp.r2Raw} / 255`;

  if (inp.hidConnected && !btnHidConnect.classList.contains('connected')) {
    btnHidConnect.textContent = '✅ StadiaWave 增强已连接';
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

  // Tension arc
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
