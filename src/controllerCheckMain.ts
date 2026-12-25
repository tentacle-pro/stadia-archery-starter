import './ui/styles.css';
import { DEFAULT_GAME_CONFIG, type GameConfig } from './config/gameConfig';
import { StadiaInputManager } from './input/stadiaInput';
import { VoiceSpellController } from './input/voiceSpell';

const config: GameConfig = { ...DEFAULT_GAME_CONFIG, stickDeadzone: 0.04 };

const gpStatus = document.getElementById('gp-status') as HTMLElement;
const gpName = document.getElementById('gp-name') as HTMLElement;
const canvasStickL = document.getElementById('canvas-stick-l') as HTMLCanvasElement;
const canvasStickR = document.getElementById('canvas-stick-r') as HTMLCanvasElement;
const metaStickL = document.getElementById('meta-stick-l') as HTMLElement;
const metaStickR = document.getElementById('meta-stick-r') as HTMLElement;

const r2Val = document.getElementById('diag-r2-val') as HTMLElement;
const l2Val = document.getElementById('diag-l2-val') as HTMLElement;
const r2Fill = document.getElementById('diag-r2-fill') as HTMLElement;
const l2Fill = document.getElementById('diag-l2-fill') as HTMLElement;
const oscCanvas = document.getElementById('osc-canvas') as HTMLCanvasElement;

const hidStatus = document.getElementById('hid-status') as HTMLElement;
const hidRate = document.getElementById('hid-rate') as HTMLElement;
const hidMsg = document.getElementById('hid-msg') as HTMLElement;
const btnDiagHid = document.getElementById('btn-diag-hid') as HTMLButtonElement;
const btnDiagHidBroad = document.getElementById('btn-diag-hid-broad') as HTMLButtonElement;
const lampAssistant = document.getElementById('lamp-assistant') as HTMLElement;
const lampCapture = document.getElementById('lamp-capture') as HTMLElement;

const rProto = document.getElementById('r-proto') as HTMLElement;
const rFlags = document.getElementById('r-flags') as HTMLElement;
const rButtons = document.getElementById('r-buttons') as HTMLElement;
const rTriggers = document.getElementById('r-triggers') as HTMLElement;
const rBatMode = document.getElementById('r-bat-mode') as HTMLElement;
const rHex = document.getElementById('r-hex') as HTMLElement;

const btnRumbleWeak = document.getElementById('btn-rumble-weak') as HTMLButtonElement;
const btnRumbleStrong = document.getElementById('btn-rumble-strong') as HTMLButtonElement;
const btnVoiceTest = document.getElementById('btn-voice-test') as HTMLButtonElement;
const voiceBadge = document.getElementById('voice-badge') as HTMLElement;
const diagVoiceFill = document.getElementById('diag-voice-fill') as HTMLElement;
const diagVoiceText = document.getElementById('diag-voice-text') as HTMLElement;

const btnPills = new Map<string, HTMLElement>();
document.querySelectorAll<HTMLElement>('#diag-buttons .key-pill').forEach((el) => {
  const key = el.dataset.btn;
  if (key) btnPills.set(key, el);
});

const r2History: number[] = [];
const l2History: number[] = [];
const MAX_SAMPLES = 160;

let voiceActive = false;
const voice = new VoiceSpellController({
  onStatusChange(statusText, isListening, volume01) {
    voiceBadge.textContent = isListening ? '聆听中' : '待机';
    voiceBadge.classList.toggle('ok', isListening);
    diagVoiceFill.style.width = `${Math.round((isListening ? volume01 : 0) * 100)}%`;
    if (isListening || statusText.includes('听见')) {
      diagVoiceText.textContent = statusText;
    }
  },
  onSpellTriggered(spell, transcript, viaRoar) {
    diagVoiceText.textContent = `✅ 识别成功：${spell.badge} ${spell.name}${viaRoar ? '（声波触发）' : `「${transcript}」`}`;
  },
});

const input = new StadiaInputManager(null, () => config, {
  onAssistantDown() {
    voiceActive = true;
    voice.startListening();
  },
  onAssistantUp() {
    voiceActive = false;
    voice.stopListening();
  },
});

async function connectHid(broadScan: boolean): Promise<void> {
  const res = await input.requestHidConnect(broadScan);
  hidMsg.textContent = res.message;
  hidMsg.style.color = res.ok ? '#047857' : '#b45309';
}

btnDiagHid.addEventListener('click', () => void connectHid(false));
btnDiagHidBroad.addEventListener('click', () => void connectHid(true));
btnRumbleWeak.addEventListener('click', () => input.rumble(0.2, 0.55, 220));
btnRumbleStrong.addEventListener('click', () => input.rumble(0.95, 0.75, 360));

btnVoiceTest.addEventListener('click', () => {
  voiceActive = !voiceActive;
  if (voiceActive) {
    btnVoiceTest.textContent = '⏹️ 停止测试';
    voice.startListening();
  } else {
    btnVoiceTest.textContent = '按住或点击开始测试';
    voice.stopListening();
  }
});

function drawStick(canvas: HTMLCanvasElement, x: number, y: number): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = w / 2 - 12;

  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(100,116,139,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();

  const px = cx + x * r;
  const py = cy + y * r;
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(px, py);
  ctx.stroke();

  ctx.fillStyle = Math.hypot(x, y) > 0.08 ? '#0ea5e9' : '#64748b';
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawOscilloscope(): void {
  const ctx = oscCanvas.getContext('2d')!;
  const w = oscCanvas.width;
  const h = oscCanvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  // Golden 128 dashed line
  const y128 = h - (128 / 255) * (h - 14) - 7;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.72)';
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, y128);
  ctx.lineTo(w, y128);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(16, 185, 129, 0.9)';
  ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
  ctx.fillText('128', 8, y128 - 4);

  const plot = (series: number[], color: string) => {
    if (series.length < 2) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    series.forEach((v, idx) => {
      const x = (idx / (MAX_SAMPLES - 1)) * w;
      const y = h - (v / 255) * (h - 14) - 7;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };

  plot(l2History, '#f59e0b');
  plot(r2History, '#38bdf8');
}

function tick(now: number): void {
  const st = input.update(now);

  gpStatus.textContent = st.gamepadConnected ? '已连接' : '等待按键唤醒';
  gpStatus.classList.toggle('ok', st.gamepadConnected);
  gpName.textContent = st.gamepadConnected
    ? st.gamepadName
    : '请按手柄任意键（如 A / R2）以唤醒浏览器检测';

  drawStick(canvasStickL, st.lx, st.ly);
  drawStick(canvasStickR, st.rx, st.ry);
  metaStickL.textContent = `${st.lx.toFixed(2)}, ${st.ly.toFixed(2)}`;
  metaStickR.textContent = `${st.rx.toFixed(2)}, ${st.ry.toFixed(2)}`;

  r2Val.textContent = String(st.r2Raw);
  l2Val.textContent = String(st.l2Raw);
  r2Fill.style.width = `${(st.r2Raw / 255) * 100}%`;
  l2Fill.style.width = `${(st.l2Raw / 255) * 100}%`;

  r2History.push(st.r2Raw);
  l2History.push(st.l2Raw);
  if (r2History.length > MAX_SAMPLES) r2History.shift();
  if (l2History.length > MAX_SAMPLES) l2History.shift();
  drawOscilloscope();

  btnPills.get('a')?.classList.toggle('active', st.aHeld);
  btnPills.get('b')?.classList.toggle('active', st.bHeld);
  btnPills.get('x')?.classList.toggle('active', st.xHeld);
  btnPills.get('y')?.classList.toggle('active', st.yHeld);
  btnPills.get('l1')?.classList.toggle('active', st.l1Held);
  btnPills.get('r1')?.classList.toggle('active', st.r1Held);
  btnPills.get('l3')?.classList.toggle('active', st.l3Held);
  btnPills.get('r3')?.classList.toggle('active', st.r3Held);
  btnPills.get('select')?.classList.toggle('active', st.selectHeld);
  btnPills.get('start')?.classList.toggle('active', st.startHeld);
  btnPills.get('dpadUp')?.classList.toggle('active', st.dpadUp);
  btnPills.get('dpadDown')?.classList.toggle('active', st.dpadDown);
  btnPills.get('dpadLeft')?.classList.toggle('active', st.dpadLeft);
  btnPills.get('dpadRight')?.classList.toggle('active', st.dpadRight);
  btnPills.get('gpCapture')?.classList.toggle('active', st.gamepadCaptureRaw);

  hidStatus.textContent = st.hidConnected ? '已连接' : st.hidSupported ? '未连接' : '浏览器不支持';
  hidStatus.classList.toggle('ok', st.hidConnected);
  hidStatus.classList.toggle('warn', !st.hidConnected);
  hidRate.textContent = `${st.hidPacketRateHz} Hz`;

  lampAssistant.classList.toggle('lit', st.assistantHeld);
  lampCapture.classList.toggle('lit', st.captureHeld);

  const rep = st.hidReport;
  if (rep) {
    rProto.textContent = `0x${rep.protoVer.toString(16).toUpperCase().padStart(2, '0')} / ${rep.seq}`;
    rFlags.textContent = `0x${rep.flags.toString(16).toUpperCase().padStart(2, '0')} (${rep.ready ? 'R' : '-'}${rep.headset ? 'H' : '-'}${rep.micOn ? 'M' : '-'}${rep.rumbleReady ? 'V' : '-'})`;
    rButtons.textContent = `0x${rep.buttons.toString(16).toUpperCase().padStart(8, '0')}`;
    rTriggers.textContent = `${rep.l2} / ${rep.r2}`;
    const bat = rep.batteryPct === null ? '未知' : `${rep.batteryPct}%`;
    const mode = rep.gamepadMode === 0 ? 'DS4 (macOS)' : rep.gamepadMode === 1 ? 'XInput (Win)' : `Mode ${rep.gamepadMode}`;
    rBatMode.textContent = `${bat} · ${mode}`;
    rHex.textContent = rep.rawHex.join(' ');
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
