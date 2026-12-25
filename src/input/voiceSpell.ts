import { matchSpellFromTranscript, ROAR_FALLBACK_SPELL, type SpellDefinition } from '../config/spells';

export interface VoiceSpellCallbacks {
  onStatusChange?: (statusText: string, isListening: boolean, volume01: number) => void;
  onSpellTriggered?: (spell: SpellDefinition, transcript: string, viaRoar: boolean) => void;
}

export class VoiceSpellController {
  private callbacks: VoiceSpellCallbacks;
  private recognition: SpeechRecognition | null = null;
  private listening = false;
  private latestTranscript = '';
  private spellFiredThisHold = false;

  private audioCtx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private meterRaf = 0;
  private peakVolume = 0;

  constructor(callbacks: VoiceSpellCallbacks) {
    this.callbacks = callbacks;
  }

  startListening(): void {
    if (this.listening) return;
    this.listening = true;
    this.latestTranscript = '';
    this.spellFiredThisHold = false;
    this.peakVolume = 0;
    this.callbacks.onStatusChange?.('正在聆听语音指令…（例如喊“加速”、“定住”、“变大”、“彩虹”）', true, 0);

    const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.lang = 'zh-CN';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 2;

        rec.onresult = (ev: SpeechRecognitionEvent) => {
          let combined = '';
          for (let i = 0; i < ev.results.length; i++) {
            combined += ev.results[i][0]?.transcript ?? '';
          }
          this.latestTranscript = combined.trim();
          this.callbacks.onStatusChange?.(`听见：「${this.latestTranscript}」`, true, this.peakVolume);

          if (!this.spellFiredThisHold) {
            const matched = matchSpellFromTranscript(this.latestTranscript);
            if (matched) {
              this.spellFiredThisHold = true;
              this.callbacks.onSpellTriggered?.(matched, this.latestTranscript, false);
            }
          }
        };

        rec.onerror = () => {
          // Loudness roar fallback handles rooms where cloud ASR cannot reach or errors out
        };

        rec.onend = () => {
          if (this.listening) {
            this.finishEvaluation();
          }
        };

        rec.start();
        this.recognition = rec;
      } catch {
        this.recognition = null;
      }
    }

    void this.startMicMeter();
  }

  stopListening(): void {
    if (!this.listening) return;
    this.listening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }
    this.stopMicMeter();
    this.finishEvaluation();
  }

  private finishEvaluation(): void {
    if (!this.spellFiredThisHold) {
      const matched = matchSpellFromTranscript(this.latestTranscript);
      if (matched) {
        this.spellFiredThisHold = true;
        this.callbacks.onSpellTriggered?.(matched, this.latestTranscript, false);
      } else if (this.peakVolume >= 0.24) {
        this.spellFiredThisHold = true;
        this.callbacks.onSpellTriggered?.(
          ROAR_FALLBACK_SPELL,
          this.latestTranscript || '狮吼声波！',
          true
        );
      } else {
        this.callbacks.onStatusChange?.('按住 Assistant / △Y / [V] 喊出语音指令', false, 0);
        return;
      }
    }
    this.callbacks.onStatusChange?.('按住 Assistant / △Y / [V] 喊出语音指令', false, 0);
  }

  private async startMicMeter(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      if (!this.micStream) {
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      if (!this.audioCtx) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.audioCtx = new Ctor();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaStreamSource(this.micStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);

      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.listening || !this.analyser) return;
        this.analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const vol01 = Math.min(1, rms * 3.2);
        if (vol01 > this.peakVolume) this.peakVolume = vol01;
        this.callbacks.onStatusChange?.(
          this.latestTranscript ? `听见：「${this.latestTranscript}」` : '正在聆听咒语 / 声波蓄力中…',
          true,
          vol01
        );
        this.meterRaf = requestAnimationFrame(tick);
      };
      this.meterRaf = requestAnimationFrame(tick);
    } catch {
      // Mic permission declined or unavailable; keyboard & ASR graceful fallback continues
    }
  }

  private stopMicMeter(): void {
    if (this.meterRaf) {
      cancelAnimationFrame(this.meterRaf);
      this.meterRaf = 0;
    }
  }

  dispose(): void {
    this.stopListening();
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
  }
}
