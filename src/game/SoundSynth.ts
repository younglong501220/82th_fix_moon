import type { CraftType } from './types';

/**
 * Web Audio API 即時合成音效引擎（零外部音訊檔案）
 * - 夜風環境音
 * - 四位修月人專屬五聲音階音色（沈規低沉 D3、墨生短促 A3、鹽娘清脆 D5、阿缺高昂 E5）
 * - 借光鈴鐺、說溜嘴漸高琴弦、腳步與奔跑鼓點、草叢空間化打呼聲、落石聲、大合唱與自編旋律
 */
export class SoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private isReady = false;
  private muted = false;
  private lastStepTime = 0;
  private lastSnoreTime = 0;
  private melodyTimers: number[] = [];

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.melodyTimers.forEach((id) => window.clearTimeout(id));
      this.melodyTimers = [];
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.04);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  init(): void {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
        return;
      }
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
      this.isReady = true;
      this.startAmbientWind();
    } catch {
      // Gracefully continue silently if audio blocked
    }
  }

  private startAmbientWind(): void {
    if (!this.ctx || !this.masterGain) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * w) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.045;

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    src.start();
  }

  setWindVolume(vol: number): void {
    if (!this.isReady || !this.windGain || !this.ctx) return;
    this.windGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.25);
  }

  playCraftNote(type: CraftType): void {
    if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (type === '照') {
      // 沈規：低沉溫厚 D3
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(146.83, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    } else if (type === '凝') {
      // 鹽娘：清脆結晶 D5
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    } else if (type === '藏') {
      // 墨生：短促沉穩 A3
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    } else {
      // 阿缺（借）：高昂明亮 E5
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    }

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  playBell(freq = 1174.66): void {
    if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, now);
    o2.frequency.setValueAtTime(freq * 2.01, now);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
    o1.connect(g);
    o2.connect(g);
    g.connect(this.masterGain);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.9);
    o2.stop(now + 0.9);
  }

  playSlipString(idx: number): void {
    if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
    const freqs = [329.63, 440.0, 587.33, 783.99];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqs[Math.min(idx, freqs.length - 1)], now);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  playFootstep(isDrum = false): void {
    if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepTime < (isDrum ? 0.28 : 0.42)) return;
    this.lastStepTime = now;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDrum ? 115 : 85, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.12);
    g.gain.setValueAtTime(isDrum ? 0.2 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playSnore(dist: number): void {
    if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSnoreTime < 2.2) return;
    this.lastSnoreTime = now;
    const prox = Math.max(0.04, Math.min(1, 1 - dist / 18));
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(76, now + 0.65);
    flt.type = 'lowpass';
    flt.frequency.value = 210;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08 * prox, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  playRockCrash(): void {
    if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playMelody(freqs: number[], interval = 0.42): void {
    if (!this.isReady || this.muted || !freqs?.length) return;
    freqs.forEach((f, i) => {
      const id = window.setTimeout(() => this.playBell(f), i * interval * 1000);
      this.melodyTimers.push(id);
    });
  }

  playChorusFinale(): void {
    if (!this.isReady || this.muted) return;
    [146.83, 220, 293.66, 440, 587.33, 659.25].forEach((f, i) => {
      const id = window.setTimeout(() => this.playBell(f), i * 140);
      this.melodyTimers.push(id);
    });
  }

  /**
   * 依角色個性合成柔和的說話音節聲（Web Audio API 即時合成）
   */
  playSpeechVoice(speaker: string, text: string): void {
    if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
    const cleanSpeaker = speaker.trim();
    if (!cleanSpeaker || ['字幕', '提示', '新規矩', '夥伴'].includes(cleanSpeaker)) return;

    const profiles: Record<
      string,
      { base: number; wave: OscillatorType; stepMs: number; gain: number; varHz: number }
    > = {
      沈規: { base: 162, wave: 'triangle', stepMs: 125, gain: 0.075, varHz: 24 },
      阿缺: { base: 318, wave: 'sine', stepMs: 88, gain: 0.068, varHz: 58 },
      鹽娘: { base: 405, wave: 'sine', stepMs: 96, gain: 0.06, varHz: 46 },
      墨生: { base: 205, wave: 'sine', stepMs: 112, gain: 0.068, varHz: 28 },
      老太太: { base: 256, wave: 'triangle', stepMs: 145, gain: 0.056, varHz: 32 },
      滿先生: { base: 186, wave: 'triangle', stepMs: 120, gain: 0.062, varHz: 16 },
      迷路的人: { base: 278, wave: 'triangle', stepMs: 95, gain: 0.06, varHz: 44 },
      朏朏: { base: 640, wave: 'sine', stepMs: 80, gain: 0.055, varHz: 130 },
      朏朏聞光: { base: 640, wave: 'sine', stepMs: 80, gain: 0.055, varHz: 130 },
    };
    const p = profiles[cleanSpeaker] ?? {
      base: 248,
      wave: 'triangle' as OscillatorType,
      stepMs: 105,
      gain: 0.058,
      varHz: 38,
    };

    const syllableCount = Math.max(3, Math.min(8, Math.round(text.length * 0.32)));
    for (let i = 0; i < syllableCount; i++) {
      const id = window.setTimeout(() => {
        if (!this.isReady || !this.ctx || !this.masterGain || this.muted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        const pitch = p.base + (Math.sin(i * 2.1 + cleanSpeaker.length) * 0.5 + (Math.random() - 0.5) * 0.6) * p.varHz;

        osc.type = p.wave;
        osc.frequency.setValueAtTime(Math.max(85, pitch), now);
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(80, pitch * (i === syllableCount - 1 ? 0.9 : 1.05)),
          now + 0.075
        );

        flt.type = 'lowpass';
        flt.frequency.value = cleanSpeaker === '沈規' ? 520 : cleanSpeaker === '朏朏' ? 1600 : 980;

        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(p.gain, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.088);

        osc.connect(flt);
        flt.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.095);
      }, i * p.stepMs);
      this.melodyTimers.push(id);
    }
  }

  dispose(): void {
    this.melodyTimers.forEach((id) => window.clearTimeout(id));
    this.melodyTimers = [];
    this.masterGain = null;
    this.windGain = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.isReady = false;
  }
}
