'use client';

/**
 * Original Web Audio synthesized incoming-call chime for MetaMate Support PWA.
 * Avoids external audio dependencies and copyrighted ringtone assets.
 */

const SETTING_KEY = 'mm-ringtone-enabled';

type Listener = () => void;

class RingtoneEngine {
  private ctx: AudioContext | null = null;
  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private activeOscs: OscillatorNode[] = [];
  private playing = false;
  private muted = false;
  private blocked = false;
  private listeners = new Set<Listener>();

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify() {
    this.listeners.forEach(fn => fn());
  }

  isEnabled(): boolean {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem(SETTING_KEY) !== 'false';
  }

  setEnabled(enabled: boolean) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(SETTING_KEY, enabled ? 'true' : 'false');
    }
    if (!enabled) {
      this.stopSound();
    } else if (this.playing && !this.muted) {
      this.startLoop();
    }
    this.notify();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopSound();
    } else if (this.playing && this.isEnabled()) {
      this.unlock().then(ok => {
        if (ok && this.playing && !this.muted) this.startLoop();
      });
    }
    this.notify();
  }

  isBlocked(): boolean {
    return this.blocked;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    return this.ctx;
  }

  async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Autoplay restriction still active until user gesture.
      }
    }
    const ok = ctx.state === 'running';
    if (this.blocked !== !ok) {
      this.blocked = !ok;
      this.notify();
    }
    if (ok && this.playing && !this.muted && this.isEnabled() && !this.loopTimer) {
      this.startLoop();
    }
    return ok;
  }

  async start(): Promise<void> {
    if (this.playing) return;
    this.playing = true;
    this.muted = false;
    if (!this.isEnabled()) {
      this.notify();
      return;
    }
    const ok = await this.unlock();
    if (ok && this.playing && !this.muted) {
      this.startLoop();
    }
    this.notify();
  }

  stop(): void {
    this.playing = false;
    this.muted = false;
    this.blocked = false;
    this.stopSound();
    this.notify();
  }

  private stopSound() {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    for (const osc of this.activeOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Already stopped.
      }
    }
    this.activeOscs = [];
  }

  private startLoop() {
    if (this.loopTimer) return;
    this.playChime();
    this.loopTimer = setInterval(() => {
      if (!this.playing || this.muted || !this.isEnabled()) return;
      this.playChime();
    }, 2600);
  }

  private playChime() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') {
      this.blocked = true;
      this.notify();
      return;
    }
    const now = ctx.currentTime;
    // Original warm 4-note business chime cadence (F5 -> A5 -> C6 -> A5)
    const notes = [
      { freq: 698.46, offset: 0.0, dur: 0.22 },
      { freq: 880.0, offset: 0.16, dur: 0.22 },
      { freq: 1046.5, offset: 0.34, dur: 0.35 },
      { freq: 880.0, offset: 0.62, dur: 0.4 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);
      gain.gain.setValueAtTime(0.0001, now + n.offset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + n.offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.offset);
      osc.stop(now + n.offset + n.dur + 0.02);
      this.activeOscs.push(osc);
      osc.onended = () => {
        this.activeOscs = this.activeOscs.filter(x => x !== osc);
      };
    }
  }
}

export const ringtone = new RingtoneEngine();
