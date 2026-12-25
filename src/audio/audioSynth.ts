/**
 * Zero-asset procedural Web Audio synthesizer for StadiaWave web games.
 * Every sound effect is synthesized in real time via Web Audio API — no MP3 needed.
 */
class AudioSynth {
  private ctx: AudioContext | null = null;
  private lastTickTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  /** Subtle rising tick while holding an analog trigger (0..255). */
  playChargeTick(value0to255: number, inSweetSpot: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastTickTime < (inSweetSpot ? 0.13 : 0.18)) return;
    this.lastTickTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = inSweetSpot ? 'sine' : 'triangle';
    const baseFreq = 200 + (Math.max(0, Math.min(255, value0to255)) / 255) * 340;
    osc.frequency.setValueAtTime(baseFreq, now);
    gain.gain.setValueAtTime(inSweetSpot ? 0.048 : 0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Bright chord when entering the trigger sweet spot (default 128). */
  playSweetChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.065, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.23);
    });
  }

  /** Whoosh/pop when releasing the analog trigger. */
  playTriggerRelease(isGolden: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isGolden ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(isGolden ? 560 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(isGolden ? 180 : 105, now + 0.16);
    gain.gain.setValueAtTime(isGolden ? 0.13 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    if (isGolden) {
      [659.25, 987.77, 1318.5].forEach((freq, idx) => {
        const chime = ctx.createOscillator();
        const cg = ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(freq, now + idx * 0.04);
        cg.gain.setValueAtTime(0.06, now + idx * 0.04);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.04 + 0.28);
        chime.connect(cg).connect(ctx.destination);
        chime.start(now + idx * 0.04);
        chime.stop(now + idx * 0.04 + 0.29);
      });
    }
  }

  /** Escalating celebratory tone for points, pickups, or combos. */
  playSuccess(comboLevel = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const semitoneBoost = Math.min(12, Math.max(0, comboLevel));
    const ratio = Math.pow(2, semitoneBoost / 12);
    [440 * ratio, 554.37 * ratio, 659.25 * ratio].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.075, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.25);
    });
  }

  /** Crisp thud/bump for collisions, jumps, or button hops. */
  playImpact(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 150 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 45 : 80, now + (heavy ? 0.14 : 0.08));
    gain.gain.setValueAtTime(heavy ? 0.18 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.15 : 0.09));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.16 : 0.1));
  }

  /** Descending buzz for penalties, misses, or failed actions. */
  playError(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [240, 175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.09, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.15);
    });
  }

  /** Ascending sparkle arpeggio for Assistant voice commands. */
  playSpellCast(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.048);
      gain.gain.setValueAtTime(0.08, now + idx * 0.048);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.048 + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.048);
      osc.stop(now + idx * 0.048 + 0.29);
    });
  }

  /** Crisp camera shutter click for Capture button snapshots. */
  playShutter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1400, 950].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.055, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.045);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.05);
    });
  }
}

export const audioSynth = new AudioSynth();
