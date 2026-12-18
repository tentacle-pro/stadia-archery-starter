import { THEMES } from '../assets/themeRegistry';
import {
  CONFIG_SLIDERS,
  DEFAULT_GAME_CONFIG,
  type ConfigSliderMeta,
  type GameConfig,
  type NumericConfigKey,
} from '../config/gameConfig';

export interface GodModePanelOptions {
  container: HTMLElement;
  config: GameConfig;
  categories?: ConfigSliderMeta['category'][];
  showThemePicker?: boolean;
  onChange: () => void;
  onReset?: () => void;
}

export class GodModePanel {
  private container: HTMLElement;
  private config: GameConfig;
  private categories: ConfigSliderMeta['category'][];
  private showThemePicker: boolean;
  private onChange: () => void;
  private onReset?: () => void;

  private inputs = new Map<NumericConfigKey, { input: HTMLInputElement; valEl: HTMLElement }>();
  private steadySelect?: HTMLSelectElement;
  private releaseSelect?: HTMLSelectElement;
  private themeSelect?: HTMLSelectElement;
  private greedyCheckbox?: HTMLInputElement;
  private decoyCheckbox?: HTMLInputElement;
  private mouseCheckbox?: HTMLInputElement;

  constructor(opts: GodModePanelOptions) {
    this.container = opts.container;
    this.config = opts.config;
    this.categories = opts.categories ?? ['trigger', 'aim', 'physics', 'backdoor'];
    this.showThemePicker = opts.showThemePicker ?? true;
    this.onChange = opts.onChange;
    this.onReset = opts.onReset;
    this.render();
  }

  private render(): void {
    this.container.innerHTML = '';

    // Mode switches card
    const modeCard = document.createElement('div');
    modeCard.className = 'panel-card';
    modeCard.innerHTML = `<h3>操控手感与画面主题</h3>`;

    const grid = document.createElement('div');
    grid.className = 'toggle-grid';

    // Steadying mode (B default vs A)
    const steadyWrap = document.createElement('div');
    steadyWrap.innerHTML = `<div class="slider-hint" style="margin-bottom:4px">端弓稳姿方式</div>`;
    const steadySel = document.createElement('select');
    steadySel.className = 'select-field';
    steadySel.innerHTML = `
      <option value="breath-l3">B. 按住 L3 屏息稳弓 (推荐)</option>
      <option value="level-lstick">A. 左摇杆水平仪端平</option>
    `;
    steadySel.value = this.config.steadyingMode;
    steadySel.addEventListener('change', () => {
      this.config.steadyingMode = steadySel.value as GameConfig['steadyingMode'];
      this.onChange();
    });
    this.steadySelect = steadySel;
    steadyWrap.appendChild(steadySel);
    grid.appendChild(steadyWrap);

    // Release mode
    const relWrap = document.createElement('div');
    relWrap.innerHTML = `<div class="slider-hint" style="margin-bottom:4px">放箭触发方式</div>`;
    const relSel = document.createElement('select');
    relSel.className = 'select-field';
    relSel.innerHTML = `
      <option value="release-r2">松开 R2 自动放箭 (平台锁定)</option>
      <option value="tap-r1">按住 R2 选力道 + 点按 R1 放箭</option>
    `;
    relSel.value = this.config.releaseMode;
    relSel.addEventListener('change', () => {
      this.config.releaseMode = relSel.value as GameConfig['releaseMode'];
      this.onChange();
    });
    this.releaseSelect = relSel;
    relWrap.appendChild(relSel);
    grid.appendChild(relWrap);
    modeCard.appendChild(grid);

    // Mouse fallback toggle (off by default so parents don't hijack Stadia aim!)
    const mouseWrap = document.createElement('div');
    mouseWrap.style.marginTop = '10px';
    mouseWrap.style.fontSize = '12px';
    mouseWrap.style.fontWeight = '700';
    const mouseLbl = document.createElement('label');
    mouseLbl.style.display = 'inline-flex';
    mouseLbl.style.alignItems = 'center';
    mouseLbl.style.gap = '6px';
    mouseLbl.style.cursor = 'pointer';
    const mouseCb = document.createElement('input');
    mouseCb.type = 'checkbox';
    mouseCb.checked = this.config.mouseControlEnabled;
    mouseCb.addEventListener('change', () => {
      this.config.mouseControlEnabled = mouseCb.checked;
      this.onChange();
    });
    this.mouseCheckbox = mouseCb;
    mouseLbl.append(mouseCb, '启用鼠标模拟瞄准/射箭（无手柄试玩时开启）');
    mouseWrap.appendChild(mouseLbl);
    modeCard.appendChild(mouseWrap);

    if (this.showThemePicker) {
      const themeWrap = document.createElement('div');
      themeWrap.style.marginTop = '10px';
      themeWrap.innerHTML = `<div class="slider-hint" style="margin-bottom:4px">美术主题包 (public/assets/themes/)</div>`;
      const themeSel = document.createElement('select');
      themeSel.className = 'select-field';
      const groups = new Map<string, typeof THEMES>();
      for (const theme of THEMES) {
        const list = groups.get(theme.group) ?? [];
        list.push(theme);
        groups.set(theme.group, list);
      }
      groups.forEach((items, groupName) => {
        const og = document.createElement('optgroup');
        og.label = groupName;
        for (const theme of items) {
          const opt = document.createElement('option');
          opt.value = theme.id;
          opt.textContent = `${theme.name} (${theme.id})`;
          og.appendChild(opt);
        }
        themeSel.appendChild(og);
      });
      themeSel.value = this.config.themeId;
      themeSel.addEventListener('change', () => {
        this.config.themeId = themeSel.value;
        this.onChange();
      });
      this.themeSelect = themeSel;
      themeWrap.appendChild(themeSel);
      modeCard.appendChild(themeWrap);

      const checks = document.createElement('div');
      checks.style.display = 'flex';
      checks.style.gap = '14px';
      checks.style.marginTop = '10px';
      checks.style.fontSize = '12px';
      checks.style.fontWeight = '700';

      const greedyLbl = document.createElement('label');
      greedyLbl.style.display = 'inline-flex';
      greedyLbl.style.alignItems = 'center';
      greedyLbl.style.gap = '5px';
      const greedyCb = document.createElement('input');
      greedyCb.type = 'checkbox';
      greedyCb.checked = this.config.greedyTargetEnabled;
      greedyCb.addEventListener('change', () => {
        this.config.greedyTargetEnabled = greedyCb.checked;
        this.onChange();
      });
      this.greedyCheckbox = greedyCb;
      greedyLbl.append(greedyCb, '启用贪婪黄金靶');

      const decoyLbl = document.createElement('label');
      decoyLbl.style.display = 'inline-flex';
      decoyLbl.style.alignItems = 'center';
      decoyLbl.style.gap = '5px';
      const decoyCb = document.createElement('input');
      decoyCb.type = 'checkbox';
      decoyCb.checked = this.config.decoyTargetEnabled;
      decoyCb.addEventListener('change', () => {
        this.config.decoyTargetEnabled = decoyCb.checked;
        this.onChange();
      });
      this.decoyCheckbox = decoyCb;
      decoyLbl.append(decoyCb, '允许炸弹假靶');

      checks.append(greedyLbl, decoyLbl);
      modeCard.appendChild(checks);
    }

    this.container.appendChild(modeCard);

    // Sliders grouped by category
    const titles: Record<ConfigSliderMeta['category'], string> = {
      trigger: '128 扳机与断弦数值',
      aim: '摇杆灵敏度与屏息晃动',
      physics: '物理、风力与奖励倍率',
      backdoor: '后台隐形作弊 / 杀熟参数',
    };

    for (const cat of this.categories) {
      const metas = CONFIG_SLIDERS.filter((s) => s.category === cat);
      if (!metas.length) continue;

      const card = document.createElement('div');
      card.className = 'panel-card';
      card.innerHTML = `<h3>${titles[cat]}</h3>`;

      for (const meta of metas) {
        const row = document.createElement('div');
        row.className = 'slider-row';

        const top = document.createElement('div');
        top.className = 'slider-top';
        const lbl = document.createElement('label');
        lbl.textContent = meta.label;
        const valEl = document.createElement('span');
        valEl.className = 'slider-val';
        valEl.textContent = this.formatValue(this.config[meta.key], meta);
        top.append(lbl, valEl);

        const hint = document.createElement('div');
        hint.className = 'slider-hint';
        hint.textContent = meta.hint;

        const input = document.createElement('input');
        input.type = 'range';
        input.min = String(meta.min);
        input.max = String(meta.max);
        input.step = String(meta.step);
        input.value = String(this.config[meta.key]);
        input.addEventListener('input', () => {
          this.config[meta.key] = Number(input.value);
          valEl.textContent = this.formatValue(this.config[meta.key], meta);
          this.onChange();
        });

        this.inputs.set(meta.key, { input, valEl });
        row.append(top, hint, input);
        card.appendChild(row);
      }
      this.container.appendChild(card);
    }

    // Reset defaults button
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn';
    resetBtn.style.width = '100%';
    resetBtn.style.justifyContent = 'center';
    resetBtn.textContent = '↺ 恢复默认出厂数值';
    resetBtn.addEventListener('click', () => {
      Object.assign(this.config, DEFAULT_GAME_CONFIG);
      this.syncFromConfig();
      this.onChange();
      this.onReset?.();
    });
    this.container.appendChild(resetBtn);
  }

  private formatValue(num: number, meta: ConfigSliderMeta): string {
    const formatted = Number.isInteger(meta.step) ? String(Math.round(num)) : num.toFixed(2).replace(/\.?0+$/, '');
    return meta.unit ? `${formatted}${meta.unit}` : formatted;
  }

  syncFromConfig(): void {
    for (const meta of CONFIG_SLIDERS) {
      const ref = this.inputs.get(meta.key);
      if (!ref) continue;
      ref.input.value = String(this.config[meta.key]);
      ref.valEl.textContent = this.formatValue(this.config[meta.key], meta);
    }
    if (this.steadySelect) this.steadySelect.value = this.config.steadyingMode;
    if (this.releaseSelect) this.releaseSelect.value = this.config.releaseMode;
    if (this.themeSelect) this.themeSelect.value = this.config.themeId;
    if (this.greedyCheckbox) this.greedyCheckbox.checked = this.config.greedyTargetEnabled;
    if (this.decoyCheckbox) this.decoyCheckbox.checked = this.config.decoyTargetEnabled;
    if (this.mouseCheckbox) this.mouseCheckbox.checked = this.config.mouseControlEnabled;
  }
}
