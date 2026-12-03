/** Original lightweight game SFX, synthesized locally with Web Audio. */
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private water: AudioBufferSourceNode | null = null;
  private waterGain: GainNode | null = null;
  private voices = 0;
  private enabled = true;
  private disposed = false;
  private lastX = NaN;
  private lastY = NaN;
  private walked = 0;
  private unlock = () => {
    if (!this.enabled || this.disposed || document.hidden) return;
    try {
      if (!this.context) this.create();
      void this.context?.resume().catch(() => {});
    } catch { /* Audio is optional on devices without Web Audio. */ }
  };
  private visibility = () => {
    if (document.hidden) void this.context?.suspend().catch(() => {});
  };

  constructor() {
    document.addEventListener("pointerdown", this.unlock, { passive: true });
    document.addEventListener("keydown", this.unlock);
    document.addEventListener("visibilitychange", this.visibility);
  }
  private create() {
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = this.context = new AudioCtor();
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.45 : 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12; limiter.ratio.value = 6;
    this.master.connect(limiter); limiter.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.water = ctx.createBufferSource(); this.water.buffer = this.noise; this.water.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 850;
    this.waterGain = ctx.createGain(); this.waterGain.gain.value = 0;
    this.water.connect(filter); filter.connect(this.waterGain); this.waterGain.connect(this.master);
    this.water.start();
  }
  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.context && this.master) this.master.gain.setTargetAtTime(on ? 0.45 : 0, this.context.currentTime, .03);
  }
  private tone(frequency: number, duration: number, volume: number, type: OscillatorType = "sine", delay = 0) {
    const ctx = this.context;
    if (!this.enabled || !ctx || !this.master || ctx.state !== "running" || document.hidden || this.voices >= 16) return;
    const oscillator = ctx.createOscillator(), gain = ctx.createGain();
    const at = ctx.currentTime + delay;
    oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * .65), at + duration);
    gain.gain.setValueAtTime(.0001, at); gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), at + .005);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    oscillator.connect(gain); gain.connect(this.master); oscillator.start(at); oscillator.stop(at + duration + .01);
    this.voices++;
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); this.voices--; };
  }
  private burst(duration: number, volume: number, frequency: number) {
    const ctx = this.context;
    if (!this.enabled || !ctx || !this.master || !this.noise || ctx.state !== "running" || document.hidden || this.voices >= 16) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    source.buffer = this.noise; filter.type = "lowpass"; filter.frequency.value = frequency;
    gain.gain.setValueAtTime(Math.max(.0002, volume), ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + duration);
    source.connect(filter); filter.connect(gain); gain.connect(this.master); source.start(); source.stop(ctx.currentTime + duration);
    this.voices++;
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); this.voices--; };
  }
  shot(weapon: string, distance = 0) {
    const volume = Math.max(0, 1 - distance / 700);
    if (volume <= 0) return;
    if (weapon === "laser") this.tone(920, .12, .13 * volume, "sawtooth");
    else { this.burst(weapon === "shotgun" ? .16 : .07, .28 * volume, 2300); this.tone(105, .09, .16 * volume, "triangle"); }
  }
  melee(distance = 0) { this.burst(.085, .12 * Math.max(0, 1 - distance / 250), 650); }
  hit() { this.tone(120, .12, .18, "triangle"); this.burst(.05, .13, 1100); }
  pickup() { this.tone(620, .07, .08, "triangle"); this.tone(840, .07, .07, "triangle", .05); }
  reward() { for (const [i, f] of [523, 659, 784].entries()) this.tone(f, .16, .08, "sine", i * .075); }
  acceptJob() { this.tone(392, .12, .08); this.tone(587, .15, .09, "sine", .1); }
  update(x: number, y: number, anim: string, fountainDistance: number) {
    if (this.context && this.waterGain) {
      const level = this.enabled && !document.hidden ? Math.max(0, 1 - fountainDistance / 260) * .065 : 0;
      this.waterGain.gain.setTargetAtTime(level, this.context.currentTime, .15);
    }
    const distance = Math.hypot(x - this.lastX, y - this.lastY);
    this.lastX = x; this.lastY = y;
    if (!Number.isFinite(distance) || distance > 80 || (anim !== "walk" && anim !== "run")) { this.walked = 0; return; }
    this.walked += distance;
    if (this.walked >= (anim === "run" ? 32 : 24)) {
      this.walked = 0; this.tone(85 + Math.random() * 25, .045, .045, "triangle");
    }
  }
  destroy() {
    this.disposed = true;
    document.removeEventListener("pointerdown", this.unlock); document.removeEventListener("keydown", this.unlock);
    document.removeEventListener("visibilitychange", this.visibility);
    this.water?.stop(); this.water?.disconnect();
    void this.context?.close().catch(() => {});
  }
}
