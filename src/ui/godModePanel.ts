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
  onChange: () => void;
  onReset?: () => void;
}

export class GodModePanel {
  private container: HTMLElement;
  private config: GameConfig;
  private categories: ConfigSliderMeta['category'][];
  private onChange: () => void;
  private onReset?: () => void;

  private inputs = new Map<NumericConfigKey, { input: HTMLInputElement; valEl: HTMLElement }>();
  private releaseSelect?: HTMLSelectElement;
  private rumbleCheckbox?: HTMLInputElement;
  private mouseCheckbox?: HTMLInputElement;

  constructor(opts: GodModePanelOptions) {
    this.container = opts.container;
    this.config = opts.config;
    this.categories = opts.categories ?? ['controller', 'sandbox', 'gameplay'];
    this.onChange = opts.onChange;
    this.onReset = opts.onReset;
    this.render();
  }

  private render(): void {
    this.container.innerHTML = '';

    // Controller / Input switches card
    const modeCard = document.createElement('div');
    modeCard.className = 'panel-card';
    modeCard.innerHTML = `<h3>手柄输入与操控模式</h3>`;

    const relWrap = document.createElement('div');
    relWrap.innerHTML = `<div class="slider-hint" style="margin-bottom:4px">R2 线性扳机触发方式</div>`;
    const relSel = document.createElement('select');
    relSel.className = 'select-field';
    relSel.innerHTML = `
      <option value="release-r2">松开 R2 自动释放 (平台锁定)</option>
      <option value="tap-r1">按住 R2 蓄力 + 点按 R1 释放</option>
    `;
    relSel.value = this.config.triggerReleaseMode;
    relSel.addEventListener('change', () => {
      this.config.triggerReleaseMode = relSel.value as GameConfig['triggerReleaseMode'];
      this.onChange();
    });
    this.releaseSelect = relSel;
    relWrap.appendChild(relSel);
    modeCard.appendChild(relWrap);

    const checks = document.createElement('div');
    checks.style.display = 'flex';
    checks.style.flexDirection = 'column';
    checks.style.gap = '8px';
    checks.style.marginTop = '12px';
    checks.style.fontSize = '12px';
    checks.style.fontWeight = '700';

    const rumbleLbl = document.createElement('label');
    rumbleLbl.style.display = 'inline-flex';
    rumbleLbl.style.alignItems = 'center';
    rumbleLbl.style.gap = '6px';
    rumbleLbl.style.cursor = 'pointer';
    const rumbleCb = document.createElement('input');
    rumbleCb.type = 'checkbox';
    rumbleCb.checked = this.config.rumbleEnabled;
    rumbleCb.addEventListener('change', () => {
      this.config.rumbleEnabled = rumbleCb.checked;
      this.onChange();
    });
    this.rumbleCheckbox = rumbleCb;
    rumbleLbl.append(rumbleCb, '开启手柄双马达震动反馈');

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
    mouseLbl.append(mouseCb, '启用鼠标/WASD 模拟（默认关闭，防抢手柄）');

    checks.append(rumbleLbl, mouseLbl);
    modeCard.appendChild(checks);
    this.container.appendChild(modeCard);

    // Sliders grouped by category
    const titles: Record<ConfigSliderMeta['category'], string> = {
      controller: '手柄扳机与摇杆参数',
      sandbox: '3D 舞台与视角参数',
      gameplay: '玩法爽感与反馈参数',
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

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn';
    resetBtn.style.width = '100%';
    resetBtn.style.justifyContent = 'center';
    resetBtn.textContent = '↺ 恢复默认参数';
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
    if (this.releaseSelect) this.releaseSelect.value = this.config.triggerReleaseMode;
    if (this.rumbleCheckbox) this.rumbleCheckbox.checked = this.config.rumbleEnabled;
    if (this.mouseCheckbox) this.mouseCheckbox.checked = this.config.mouseControlEnabled;
  }
}
