/**
 * Procedural Web Audio synthesizer for 5V active piezo buzzer alert beeps.
 * Zero external MP3/audio dependencies.
 */
export class PiezoBuzzerAudio {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private lastBeepTime = 0;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (enabled && !this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (enabled && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  maybeBeep(nowMs: number, detectedA: boolean, detectedB: boolean) {
    if (!this.enabled || !this.ctx || (!detectedA && !detectedB)) return;
    if (nowMs - this.lastBeepTime < 460) return;
    this.lastBeepTime = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Classic 5V active buzzer square/triangle fundamental around 2.35 kHz
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(detectedA && detectedB ? 2480 : 2250, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
