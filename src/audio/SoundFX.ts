import { FEEL } from '../config';
import { MutePref } from '../services/mutePref';
import valleyMusicUrl from './Morning_in_the_Valley.mp3';

export interface MusicPlayer {
  loop: boolean;
  volume: number;
  muted: boolean;
  readonly paused: boolean;
  play(): Promise<void> | void;
  pause(): void;
}

export type MusicFactory = (src: string) => MusicPlayer | null;

function defaultMusicFactory(src: string): MusicPlayer | null {
  if (typeof Audio === 'undefined') return null;
  try {
    const audio = new Audio(src);
    audio.loop = true;
    audio.preload = 'auto';
    return audio;
  } catch {
    return null;
  }
}

// SFX are synthesized on demand with Web Audio, and background music streams
// from the bundled MP3 track. Nothing is created per frame.
export class SoundFX {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private music: MusicPlayer | null = null;
  private musicEnabled = true;
  private musicDucked = false;
  private autoUnlockBound = false;
  private readonly pref: MutePref;
  private readonly createMusic: MusicFactory;

  constructor(pref: MutePref = new MutePref(), createMusic: MusicFactory = defaultMusicFactory) {
    this.pref = pref;
    this.createMusic = createMusic;
  }

  get muted(): boolean {
    return this.pref.isMuted;
  }

  get musicPlaying(): boolean {
    return this.music !== null && !this.music.paused && !this.music.muted;
  }

  setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.music?.pause();
      return;
    }
    this.syncMusic(true);
  }

  setMusicDucked(ducked: boolean) {
    this.musicDucked = ducked;
    this.applyMusicVolume();
  }

  bindAutoUnlock() {
    if (this.autoUnlockBound || typeof window === 'undefined') return;
    this.autoUnlockBound = true;
    const onGesture = () => {
      this.unlock();
      if (this.musicPlaying) {
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('keydown', onGesture);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    // Attempt immediate playback for booth/kiosk browsers with autoplay enabled.
    this.syncMusic(true);
  }

  toggleMute(): boolean {
    const muted = this.pref.toggle();
    if (this.master) this.master.gain.value = muted ? 0 : FEEL.sound.master;
    this.syncMusic(!muted);
    if (!muted) this.chime(660, 0.08, 0.12); // a small blip to confirm the sound is back
    return muted;
  }

  // Browsers only allow audio after a key press or click. Call this from one.
  unlock() {
    const context = this.ensure();
    if (context && context.state === 'suspended') void context.resume().catch(() => undefined);
    this.syncMusic(true);
  }

  private ensureMusic(): MusicPlayer | null {
    if (!this.music) {
      this.music = this.createMusic(valleyMusicUrl);
      if (this.music) this.music.loop = true;
    }
    return this.music;
  }

  private applyMusicVolume() {
    if (!this.music) return;
    const base = FEEL.sound.music;
    this.music.volume = this.musicDucked ? base * FEEL.sound.musicPausedScale : base;
    this.music.muted = this.pref.isMuted;
  }

  private syncMusic(attemptPlay: boolean) {
    if (!this.musicEnabled || this.pref.isMuted) {
      if (this.music) {
        this.music.muted = true;
        this.music.pause();
      }
      return;
    }
    const music = this.ensureMusic();
    if (!music) return;
    this.applyMusicVolume();
    if (attemptPlay && music.paused) {
      try {
        const result = music.play();
        if (result && typeof result.catch === 'function') void result.catch(() => undefined);
      } catch {
        // Autoplay blocked until the next user gesture.
      }
    }
  }

  parry() {
    this.tone({ from: 1850, to: 1700, ms: 260, type: 'square', volume: 0.16 });
    this.tone({ from: 2750, to: 2600, ms: 200, type: 'triangle', volume: 0.12 });
    this.tone({ from: 1210, to: 1150, ms: 320, type: 'sine', volume: 0.12 });
    this.burst({ ms: 50, volume: 0.18, filter: 4500, highpass: true });
  }

  strike() {
    this.burst({ ms: 150, volume: 0.2, filter: 1200, sweepTo: 4200, highpass: true });
  }

  hit() {
    this.tone({ from: 190, to: 70, ms: 120, type: 'sine', volume: 0.32 });
    this.burst({ ms: 70, volume: 0.22, filter: 1400 });
  }

  hurt() {
    this.tone({ from: 130, to: 45, ms: 220, type: 'sawtooth', volume: 0.22 });
    this.burst({ ms: 120, volume: 0.22, filter: 700 });
  }

  pickup() {
    this.chime(880, 0.14, 0.14);
    this.chime(1320, 0.18, 0.14, 0.07);
  }

  special() {
    this.tone({ from: 220, to: 1250, ms: 260, type: 'sawtooth', volume: 0.2 });
    this.burst({ ms: 260, volume: 0.26, filter: 500, sweepTo: 5000, highpass: true });
    this.chime(1568, 0.3, 0.12, 0.12);
  }

  specialReady() {
    this.chime(988, 0.12, 0.14);
    this.chime(1319, 0.12, 0.14, 0.09);
    this.chime(1760, 0.24, 0.14, 0.18);
  }

  private chime(freq: number, seconds: number, volume: number, delay = 0) {
    this.tone({ from: freq, to: freq, ms: seconds * 1000, type: 'sine', volume, delay });
  }

  private tone(options: { from: number; to: number; ms: number; type: OscillatorType; volume: number; delay?: number }) {
    const ready = this.ready();
    if (!ready) return;
    const { context, master } = ready;
    const start = context.currentTime + (options.delay ?? 0);
    const end = start + options.ms / 1000;

    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = options.type;
    osc.frequency.setValueAtTime(options.from, start);
    if (options.to !== options.from) osc.frequency.exponentialRampToValueAtTime(Math.max(options.to, 1), end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(options.volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(end + 0.02);
  }

  private burst(options: { ms: number; volume: number; filter: number; sweepTo?: number; highpass?: boolean }) {
    const ready = this.ready();
    if (!ready || !this.noise) return;
    const { context, master } = ready;
    const start = context.currentTime;
    const end = start + options.ms / 1000;

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = this.noise;
    filter.type = options.highpass ? 'highpass' : 'lowpass';
    filter.frequency.setValueAtTime(options.filter, start);
    if (options.sweepTo) filter.frequency.exponentialRampToValueAtTime(options.sweepTo, end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(options.volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(end + 0.02);
  }

  private ready(): { context: AudioContext; master: GainNode } | null {
    if (this.pref.isMuted) return null;
    const context = this.ensure();
    if (!context || !this.master || context.state !== 'running') return null;
    return { context, master: this.master };
  }

  // Builds the audio graph the first time it is needed. Returns null if the
  // browser has no Web Audio, so the game simply stays quiet.
  private ensure(): AudioContext | null {
    if (this.context) return this.context;
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const context = new Ctor();
      const master = context.createGain();
      master.gain.value = this.pref.isMuted ? 0 : FEEL.sound.master;
      master.connect(context.destination);

      const length = Math.floor(context.sampleRate * 0.4);
      const noise = context.createBuffer(1, length, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      this.context = context;
      this.master = master;
      this.noise = noise;
      return context;
    } catch {
      return null;
    }
  }
}
