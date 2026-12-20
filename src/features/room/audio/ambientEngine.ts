// Fully procedural Web Audio soundscape for the room.
// No audio files, no analysers of the microphone, no network: just noise, filters and oscillators.
// The engine only produces sound after a user gesture (start()). Callers may safely call the
// one-shot foley helpers at any time; they become no-ops until the graph is running.

import { DEFAULT_MIX, type Atmosphere, type MixSettings, type TrackName } from '../types';

export type EngineStatus = 'idle' | 'running' | 'suspended' | 'unsupported';

export interface AmbientSnapshot {
  status: EngineStatus;
  enabled: boolean;
  gains: MixSettings;
  version: number;
}

type AudioCtor = typeof AudioContext;

function getAudioCtor(): AudioCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

const TRACK_GAIN_SCALE: Record<TrackName, number> = { rain: 0.42, wind: 0.5, night: 0.55, foley: 1.0 };
// Weather/time-of-day shapes the same four procedural beds. The user's mixer values stay the
// base level; these multipliers only tilt which beds are present in each atmosphere.
const ATMOSPHERE_MIX: Record<Atmosphere, Record<TrackName, number>> = {
  sunny: { rain: 0.16, wind: 0.55, night: 0.22, foley: 1 },
  rainy: { rain: 1.25, wind: 1.15, night: 0.32, foley: 1 },
  night: { rain: 0.12, wind: 0.45, night: 1.28, foley: 1 },
};
const NOISE_PEAK = 0.5;

class AmbientEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private trackGains: Partial<Record<TrackName, GainNode>> = {};
  private noiseCache = new Map<'pink' | 'brown' | 'white', AudioBuffer>();
  private started = false;
  private enabled = false;
  private status: EngineStatus = 'idle';
  private gains: MixSettings = { ...DEFAULT_MIX };
  private atmosphere: Atmosphere = 'sunny';
  private listeners = new Set<() => void>();
  private oscillators: OscillatorNode[] = [];
  private snapshot: AmbientSnapshot = { status: 'idle', enabled: false, gains: { ...DEFAULT_MIX }, version: 0 };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): AmbientSnapshot => this.snapshot;

  private emit(): void {
    this.snapshot = { status: this.status, enabled: this.enabled, gains: { ...this.gains }, version: this.snapshot.version + 1 };
    for (const listener of this.listeners) listener();
  }

  get isSupported(): boolean {
    return getAudioCtor() !== null;
  }

  /* ---------------- public controls ---------------- */

  async start(): Promise<boolean> {
    if (this.enabled && this.started && this.ctx && this.ctx.state === 'running') return true;
    const Ctor = getAudioCtor();
    if (!Ctor) {
      this.status = 'unsupported';
      this.emit();
      return false;
    }
    try {
      if (!this.ctx) {
        this.ctx = new Ctor({ latencyHint: 'playback' });
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
        this.attachStateHandler(this.ctx);
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (!this.started) this.buildGraph();
      this.started = true;
      this.setEnabled(true);
      return true;
    } catch (err) {
      console.warn('[room] Web Audio could not start', err);
      this.status = 'unsupported';
      this.emit();
      return false;
    }
  }

  setEnabled(on: boolean): void {
    if (on && !getAudioCtor()) {
      this.enabled = false;
      this.status = 'unsupported';
      this.emit();
      return;
    }
    if (on && !this.ctx) {
      // Starting needs a user gesture; start() is safe to call from one.
      void this.start();
      return;
    }
    this.enabled = on;
    const ctx = this.ctx;
    if (on && ctx) {
      if (ctx.state === 'suspended') {
        this.status = 'suspended';
        void ctx
          .resume()
          .then(() => {
            if (this.enabled && this.ctx?.state === 'running') {
              this.status = 'running';
              this.applyMaster();
              this.emit();
            }
          })
          .catch(() => {
            /* ignored: will retry on next gesture */
          });
      }
      if (ctx.state === 'running') this.status = 'running';
    } else {
      this.status = ctx ? 'suspended' : 'idle';
    }
    this.applyMaster();
    this.emit();
  }

  toggle(): void {
    if (this.enabled) this.setEnabled(false);
    else void this.start();
  }

  /** Re-enable audio from a user gesture if it was previously started and is only suspended. */
  async resumeFromGesture(): Promise<void> {
    if (this.started && this.enabled && this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
        this.status = 'running';
        this.applyMaster();
        this.emit();
      } catch {
        /* ignore */
      }
    }
  }

  /** Adjust how the four beds respond to the room's weather / time-of-day. */
  setAtmosphere(mode: Atmosphere): void {
    if (this.atmosphere === mode) return;
    this.atmosphere = mode;
    if (this.ctx) {
      for (const track of Object.keys(this.gains) as TrackName[]) this.applyTrackGain(track);
    }
  }

  get currentAtmosphere(): Atmosphere {
    return this.atmosphere;
  }

  private trackTarget(track: TrackName): number {
    return this.gains[track] * TRACK_GAIN_SCALE[track] * ATMOSPHERE_MIX[this.atmosphere][track];
  }

  private applyTrackGain(track: TrackName): void {
    const g = this.trackGains[track];
    if (!g || !this.ctx) return;
    g.gain.setTargetAtTime(this.trackTarget(track), this.ctx.currentTime, 0.18);
  }

  private attachStateHandler(ctx: AudioContext): void {
    ctx.onstatechange = () => {
      if (this.ctx !== ctx) return;
      if (ctx.state === 'running') {
        this.status = this.enabled ? 'running' : 'suspended';
      } else if (ctx.state === 'suspended') {
        this.status = 'suspended';
      } else if (ctx.state === 'closed') {
        this.status = 'idle';
      }
      this.emit();
    };
  }

  setTrackGain(track: TrackName, value: number): void {
    const v = Math.min(1, Math.max(0, value));
    if (Math.abs(this.gains[track] - v) < 0.0005) return;
    this.gains = { ...this.gains, [track]: v };
    this.applyTrackGain(track);
    this.emit();
  }

  setAllGains(mix: MixSettings): void {
    for (const track of Object.keys(mix) as TrackName[]) this.setTrackGain(track, mix[track]);
  }

  /** Called when leaving the room page: fade out and suspend so no sound keeps playing elsewhere. */
  async shutdown(): Promise<void> {
    this.enabled = false;
    const ctx = this.ctx;
    const master = this.master;
    // Close synchronously from the page's point of view: ctx.close() starts releasing the
    // hardware right away, unlike the old suspend-after-a-timer path which could be lost on unload.
    this.ctx = null;
    this.master = null;
    this.started = false;
    this.trackGains = {};
    this.oscillators = [];
    this.noiseCache.clear();
    if (ctx) {
      ctx.onstatechange = null;
      if (master && ctx.state === 'running') {
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setValueAtTime(0, ctx.currentTime);
        } catch {
          /* ignore */
        }
      }
      if (ctx.state !== 'closed') {
        try {
          await ctx.close();
        } catch {
          /* already closing */
        }
      }
    }
    this.status = 'idle';
    this.emit();
  }

  /* ---------------- graph construction ---------------- */

  private applyMaster(): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.9 : 0, now, 0.14);
  }

  private noiseBuffer(kind: 'pink' | 'brown' | 'white'): AudioBuffer {
    const cached = this.noiseCache.get(kind);
    if (cached) return cached;
    const ctx = this.ctx!;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * (kind === 'white' ? 2 : 4));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    if (kind === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    } else if (kind === 'brown') {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      }
    } else {
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    // Normalise peak and soften loop seams with a short crossfade of the tail into the head.
    let peak = 0;
    for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak > 0) {
      const k = NOISE_PEAK / peak;
      for (let i = 0; i < length; i++) data[i] *= k;
    }
    const fade = Math.min(2048, Math.floor(length / 20));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      data[i] = data[i] * t + data[length - fade + i] * (1 - t);
    }
    this.noiseCache.set(kind, buffer);
    return buffer;
  }

  private loopSource(kind: 'pink' | 'brown' | 'white'): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(kind);
    src.loop = true;
    return src;
  }

  private lfo(freq: number, depth: number, param: AudioParam): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = depth;
    osc.connect(gain);
    gain.connect(param);
    osc.start();
    this.oscillators.push(osc);
  }

  private buildGraph(): void {
    const ctx = this.ctx!;
    const master = this.master!;
    const mkTrack = (name: TrackName): GainNode => {
      const g = ctx.createGain();
      g.gain.value = this.trackTarget(name);
      g.connect(master);
      this.trackGains[name] = g;
      return g;
    };

    // --- rain: band-passed pink noise + a lighter high "hiss" layer ---------------------
    const rain = mkTrack('rain');
    {
      const src = this.loopSource('pink');
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 420;
      highpass.Q.value = 0.4;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1750;
      band.Q.value = 0.5;
      src.connect(highpass);
      highpass.connect(band);
      band.connect(rain);
      const hissSrc = this.loopSource('pink');
      const hiss = ctx.createBiquadFilter();
      hiss.type = 'bandpass';
      hiss.frequency.value = 3900;
      hiss.Q.value = 1.0;
      const hissGain = ctx.createGain();
      hissGain.gain.value = 0.3;
      hissSrc.connect(hiss);
      hiss.connect(hissGain);
      hissGain.connect(rain);
      src.start(0);
      hissSrc.start(0);
      this.lfo(0.11, 0.04, rain.gain); // slow swell, depth in absolute gain units
    }

    // --- wind: brown noise through a slowly breathing low-pass --------------------------
    const wind = mkTrack('wind');
    {
      const src = this.loopSource('brown');
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 420;
      lowpass.Q.value = 0.7;
      src.connect(lowpass);
      lowpass.connect(wind);
      src.start(0);
      this.lfo(0.06, 190, lowpass.frequency);
      this.lfo(0.085, 0.035, wind.gain);
    }

    // --- night: very low warm rumble + a barely-there hum -------------------------------
    const night = mkTrack('night');
    {
      const src = this.loopSource('brown');
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 92;
      lowpass.Q.value = 0.6;
      src.connect(lowpass);
      lowpass.connect(night);
      src.start(0);
      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.value = 54;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.035;
      hum.connect(humGain);
      humGain.connect(night);
      hum.start();
      this.oscillators.push(hum);
      this.lfo(0.04, 0.03, night.gain);
    }

    // --- foley: gain bus only; one-shots are scheduled on top ---------------------------
    mkTrack('foley');
    this.applyMaster();
  }

  /* ---------------- one-shot foley ---------------- */

  private dest(): AudioNode | null {
    if (!this.started || !this.ctx || this.ctx.state !== 'running') return null;
    return this.trackGains.foley ?? this.master;
  }

  private burst(opts: { dur: number; type: BiquadFilterType; f0: number; f1?: number; q?: number; gain: number; when?: number }): void {
    const ctx = this.ctx;
    const dest = this.dest();
    if (!ctx || !dest) return;
    const t = ctx.currentTime + (opts.when ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer('white');
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type;
    filter.Q.value = opts.q ?? 0.8;
    filter.frequency.setValueAtTime(opts.f0, t);
    if (opts.f1 !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), t + Math.min(0.015, opts.dur * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(t, Math.random() * 1.2, opts.dur + 0.03);
    src.stop(t + opts.dur + 0.06);
  }

  private tone(freq: number, opts: { when?: number; dur: number; gain: number; type?: OscillatorType; slideTo?: number }): void {
    const ctx = this.ctx;
    const dest = this.dest();
    if (!ctx || !dest) return;
    const t = ctx.currentTime + (opts.when ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (opts.slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t + opts.dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    osc.connect(env);
    env.connect(dest);
    osc.start(t);
    osc.stop(t + opts.dur + 0.05);
  }

  playClick(): void {
    this.tone(560, { dur: 0.055, gain: 0.13, slideTo: 250 });
    this.burst({ dur: 0.045, type: 'highpass', f0: 1700, q: 0.6, gain: 0.3 });
  }

  playDrawer(): void {
    this.burst({ dur: 0.36, type: 'bandpass', f0: 230, f1: 640, q: 1.1, gain: 0.42 });
    this.tone(90, { dur: 0.22, gain: 0.09, slideTo: 62 });
    this.burst({ dur: 0.09, type: 'lowpass', f0: 420, gain: 0.22, when: 0.34 });
  }

  playPage(): void {
    this.burst({ dur: 0.11, type: 'bandpass', f0: 2300, f1: 900, q: 0.7, gain: 0.26 });
    this.burst({ dur: 0.13, type: 'highpass', f0: 1500, q: 0.5, gain: 0.17, when: 0.12 });
  }

  playChime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.tone(freq, { dur: 2.3, gain: 0.14 - i * 0.018, when: i * 0.17 });
      this.tone(freq / 2, { dur: 1.8, gain: 0.04, when: i * 0.17 });
    });
  }

  playUnlock(): void {
    [392, 523.25, 783.99].forEach((freq, i) => this.tone(freq, { dur: 1.6, gain: 0.12 - i * 0.02, when: i * 0.12 }));
    this.burst({ dur: 0.5, type: 'highpass', f0: 2800, q: 0.5, gain: 0.06 });
  }
}

export const ambientEngine = new AmbientEngine();
