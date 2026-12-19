import './ui/slides.css';
import { THEMES } from './assets/themeRegistry';

const PRESENTER_NOTES = [
  '【0:00 开场 30 秒】先不讲道理，直接笑着下战书：“谁能破我 10 箭纪录？”点绿色按钮切 demo.html：先开隐形 VIP 后门刷出高分 → 悄悄双击 L1 切地狱模式让孩子受挫 → 按 G 掀桌亮出 0–255 示波器，再切公平模式让孩子十环复仇！',
  '【0:12 讲 2 分钟】用“复活电子垃圾”点燃孩子极客掌控感。可以在现场直接捏住 Stadia R2 扳机（或拖滑块），演示 0→128 黄金绿带→244+ 断弦的线性变化，破除“使劲按就赢”的肌肉惯性。',
  '【0:15 讲 2 分钟】这页主要说给家长听：管住手、别代劳，把决定权和挑刺权还给孩子；AI 没有手、摸不到扳机弹簧，所以必须由孩子做最终验证者。',
  '【0:20–2:15 常驻投影】共创两小时就定格在这一页！孩子可以直接指着下方 9 套主题图挑自己最喜欢的一套，家长抬头就能看到快捷键防坑条，极大减少现场重复提问。',
  '【2:45–3:00 围坐 15 分钟】刷新右侧作品墙逐一投屏试玩，再用左侧 4 张卡片进行亲子“双向采访”（记得让孩子也采访爸妈！）。',
];

const SHOWCASE_STORAGE_KEY = 'stadia_slides_showcase_v1';
const DEFAULT_TEAMS = [
  { team: '第 1 组', url: '' },
  { team: '第 2 组', url: '' },
  { team: '第 3 组', url: '' },
  { team: '第 4 组', url: '' },
  { team: '第 5 组', url: '' },
];

const slides = Array.from(document.querySelectorAll<HTMLElement>('.slide'));
const navDots = document.getElementById('nav-dots') as HTMLElement;
const navCounter = document.getElementById('nav-counter') as HTMLElement;
const btnPrev = document.getElementById('btn-prev') as HTMLButtonElement;
const btnNext = document.getElementById('btn-next') as HTMLButtonElement;
const btnNotes = document.getElementById('btn-notes') as HTMLButtonElement;
const btnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement;
const notesToast = document.getElementById('notes-toast') as HTMLElement;
const notesContent = document.getElementById('notes-content') as HTMLElement;

const r2Readout = document.getElementById('slide-r2-readout') as HTMLElement;
const r2Status = document.getElementById('slide-r2-status') as HTMLElement;
const r2Fill = document.getElementById('slide-r2-fill') as HTMLElement;
const r2Slider = document.getElementById('slide-r2-slider') as HTMLInputElement;
const svgR2Pad = document.getElementById('svg-r2-pad') as unknown as SVGPathElement;
const svgL3Ring = document.getElementById('svg-l3-ring') as unknown as SVGCircleElement;

const themesThumbRow = document.getElementById('themes-thumb-row') as HTMLElement;
const showcaseRows = document.getElementById('showcase-rows') as HTMLElement;

let currentIdx = 0;

// Build navigation dots
const dots: HTMLButtonElement[] = slides.map((_, idx) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.className = 'nav-dot';
  dot.ariaLabel = `跳转到第 ${idx + 1} 页`;
  dot.addEventListener('click', () => goToSlide(idx));
  navDots.appendChild(dot);
  return dot;
});

function goToSlide(nextIdx: number): void {
  const clamped = Math.max(0, Math.min(slides.length - 1, nextIdx));
  slides.forEach((s, idx) => {
    s.classList.remove('active', 'exit-left');
    if (idx === clamped) {
      s.classList.add('active');
    } else if (idx < clamped) {
      s.classList.add('exit-left');
    }
    dots[idx].classList.toggle('active', idx === clamped);
  });
  currentIdx = clamped;
  navCounter.textContent = `${String(clamped + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
  notesContent.textContent = PRESENTER_NOTES[clamped] ?? '';
  if (window.location.hash !== `#${clamped + 1}`) {
    history.replaceState(null, '', `#${clamped + 1}`);
  }
}

// Populate 9 theme thumbnails on Slide 4
THEMES.forEach((t) => {
  const a = document.createElement('a');
  a.className = 'theme-thumb';
  a.href = `./index.html?theme=${encodeURIComponent(t.id)}`;
  a.target = '_blank';
  a.rel = 'noopener';
  a.title = `点击新标签试玩「${t.name}」`;
  a.innerHTML = `
    <div class="theme-thumb-img-wrap">
      <img class="theme-thumb-bg" src="${t.bg}" alt="${t.name}" />
      <img class="theme-thumb-target" src="${t.targetNormal}" alt="${t.name}靶牌" />
    </div>
    <span>${t.name}</span>
  `;
  themesThumbRow.appendChild(a);
});

// Build persistent 5-family live showcase wall on Slide 5
function loadShowcase(): { team: string; url: string }[] {
  try {
    const raw = localStorage.getItem(SHOWCASE_STORAGE_KEY);
    if (!raw) return DEFAULT_TEAMS.map((t) => ({ ...t }));
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length === 5 ? parsed : DEFAULT_TEAMS.map((t) => ({ ...t }));
  } catch {
    return DEFAULT_TEAMS.map((t) => ({ ...t }));
  }
}

const showcaseData = loadShowcase();
function saveShowcase(): void {
  try {
    localStorage.setItem(SHOWCASE_STORAGE_KEY, JSON.stringify(showcaseData));
  } catch {
    // Ignore storage errors
  }
}

showcaseData.forEach((item, idx) => {
  const row = document.createElement('div');
  row.className = 'showcase-row';

  const teamInput = document.createElement('input');
  teamInput.type = 'text';
  teamInput.value = item.team;
  teamInput.placeholder = `第 ${idx + 1} 组`;
  teamInput.ariaLabel = `第 ${idx + 1} 组名称`;

  const urlInput = document.createElement('input');
  urlInput.type = 'url';
  urlInput.value = item.url;
  urlInput.placeholder = `https://stadia-team${idx + 1}.pages.dev`;
  urlInput.ariaLabel = `第 ${idx + 1} 组作品网址`;

  const openBtn = document.createElement('a');
  openBtn.className = 'btn btn-sm btn-emerald';
  openBtn.target = '_blank';
  openBtn.rel = 'noopener';
  openBtn.textContent = '试玩 ↗';

  const syncOpenBtn = () => {
    const raw = urlInput.value.trim();
    if (raw) {
      const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      openBtn.href = normalized;
      openBtn.style.opacity = '1';
      openBtn.style.pointerEvents = 'auto';
    } else {
      openBtn.href = '#';
      openBtn.style.opacity = '0.35';
      openBtn.style.pointerEvents = 'none';
    }
  };

  teamInput.addEventListener('input', () => {
    showcaseData[idx].team = teamInput.value;
    saveShowcase();
  });
  urlInput.addEventListener('input', () => {
    showcaseData[idx].url = urlInput.value;
    saveShowcase();
    syncOpenBtn();
  });

  syncOpenBtn();
  row.append(teamInput, urlInput, openBtn);
  showcaseRows.appendChild(row);
});

// Slide 2 Live R2 0..255 Interactive Meter
let sliderPower = 128;
function updateR2Visual(val: number, l3Pressed = false): void {
  const r2 = Math.max(0, Math.min(255, Math.round(val)));
  const inSweet = r2 >= 110 && r2 <= 146;
  const overdraw = r2 >= 244;

  r2Readout.textContent = `R2 = ${r2} / 255`;
  r2Fill.style.width = `${(r2 / 255) * 100}%`;

  if (overdraw) {
    r2Fill.style.background = '#dc2626';
    r2Status.textContent = '💥 拉太满！即将断弦！';
    r2Status.className = 'r2-status danger';
    svgR2Pad.setAttribute('fill', '#dc2626');
  } else if (inSweet) {
    r2Fill.style.background = '#059669';
    r2Status.textContent = '✨ 黄金 128 甜蜜区！';
    r2Status.className = 'r2-status sweet';
    svgR2Pad.setAttribute('fill', '#10b981');
  } else {
    r2Fill.style.background = '#f59e0b';
    r2Status.textContent = r2 < 110 ? '力道偏轻，箭会下坠' : '拉太重了，容易飘高';
    r2Status.className = 'r2-status';
    svgR2Pad.setAttribute('fill', '#f59e0b');
  }

  svgL3Ring.setAttribute('fill', l3Pressed ? '#10b981' : '#f97316');
}

r2Slider.addEventListener('input', () => {
  sliderPower = Number(r2Slider.value);
  updateR2Visual(sliderPower, false);
});

// Navigation button handlers
btnPrev.addEventListener('click', () => goToSlide(currentIdx - 1));
btnNext.addEventListener('click', () => goToSlide(currentIdx + 1));
btnNotes.addEventListener('click', () => notesToast.classList.toggle('open'));

function toggleFullscreen(): void {
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen().catch(() => undefined);
  } else {
    void document.exitFullscreen().catch(() => undefined);
  }
}
btnFullscreen.addEventListener('click', toggleFullscreen);

window.addEventListener('keydown', (ev) => {
  const target = ev.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
    return;
  }

  if (ev.code === 'ArrowRight' || ev.code === 'Space' || ev.code === 'PageDown') {
    ev.preventDefault();
    goToSlide(currentIdx + 1);
  } else if (ev.code === 'ArrowLeft' || ev.code === 'PageUp') {
    ev.preventDefault();
    goToSlide(currentIdx - 1);
  } else if (ev.key >= '1' && ev.key <= '5') {
    goToSlide(Number(ev.key) - 1);
  } else if (ev.code === 'KeyN') {
    notesToast.classList.toggle('open');
  } else if (ev.code === 'KeyF') {
    toggleFullscreen();
  }
});

// Live Stadia Controller Clicker (L1/R1 or D-Pad page turn + live R2 gauge on Slide 2!)
let prevNavNext = false;
let prevNavPrev = false;

function pollGamepadForDeck(): void {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let activePad: Gamepad | null = null;
  for (const p of pads) {
    if (p && p.connected) {
      activePad = p;
      break;
    }
  }

  if (activePad) {
    const navNext = Boolean(activePad.buttons[5]?.pressed || activePad.buttons[15]?.pressed); // R1 or D-Right
    const navPrev = Boolean(activePad.buttons[4]?.pressed || activePad.buttons[14]?.pressed); // L1 or D-Left
    if (navNext && !prevNavNext) goToSlide(currentIdx + 1);
    if (navPrev && !prevNavPrev) goToSlide(currentIdx - 1);
    prevNavNext = navNext;
    prevNavPrev = navPrev;

    if (currentIdx === 1) {
      const r2 = Math.round((activePad.buttons[7]?.value ?? 0) * 255);
      const l3 = Boolean(activePad.buttons[10]?.pressed);
      if (r2 > 3 || l3) {
        r2Slider.value = String(r2);
        updateR2Visual(r2, l3);
      }
    }
  }

  requestAnimationFrame(pollGamepadForDeck);
}

const initialHash = Number(window.location.hash.replace('#', ''));
goToSlide(initialHash >= 1 && initialHash <= slides.length ? initialHash - 1 : 0);
updateR2Visual(sliderPower, false);
requestAnimationFrame(pollGamepadForDeck);

const liveShowcase = document.querySelector('#live-showcase');
async function refreshGallery(): Promise<void> {
  if (!liveShowcase || !liveShowcase.getClientRects().length) return;
  try {
    const response = await fetch('https://builderclub.io/p/projects.json', {
      cache: 'no-store', signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error('Gallery unavailable');
    const { projects } = await response.json();
    const links = projects.slice(0, 5).flatMap((project: { title: string; author: string; url: string }) => {
      const url = new URL(project.url);
      if (url.origin !== 'https://builderclub.io' || !/^\/p\/[a-z0-9-]+\/$/.test(url.pathname)) return [];
      const link = document.createElement('a');
      link.className = 'btn btn-sm btn-emerald';
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = [project.title, project.author].filter(Boolean).join(' · ') + ' ↗';
      return [link];
    });
    liveShowcase.replaceChildren(...(links.length ? links : [document.createTextNode('等待第一组发布…')]));
  } catch {
    if (!liveShowcase.childNodes.length) liveShowcase.textContent = '暂未连上作品墙，可手填链接。';
  }
}
if (liveShowcase) {
  new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void refreshGallery(); }).observe(liveShowcase);
  setInterval(() => void refreshGallery(), 10000);
}
