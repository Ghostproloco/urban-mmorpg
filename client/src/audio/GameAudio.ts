import type { EngineVoice } from "@urban/shared";

/** one looping engine voice: saw/square + sub oscillator through a low-pass, pitch follows the "rpm" */
interface Engine { osc: OscillatorNode; sub: OscillatorNode; lfo: OscillatorNode; lfoGain: GainNode; filter: BiquadFilterNode; gain: GainNode; wave: string }

/** Original lightweight game SFX, synthesized locally with Web Audio. */
export class GameAudio {
  private engines = new Map<string, Engine>();
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private water: AudioBufferSourceNode | null = null;
  private waterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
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
    document.addEventListener("touchend", this.unlock, { passive: true });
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
    const rain = ctx.createBufferSource(); rain.buffer = this.noise; rain.loop = true; rain.playbackRate.value = 1.3;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800;
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
    rain.connect(hp); hp.connect(this.rainGain); this.rainGain.connect(this.master); rain.start();
  }
  /** steady rain hiss, 0..1 */
  rain(level: number) {
    if (this.context && this.rainGain) this.rainGain.gain.setTargetAtTime(this.enabled && !document.hidden ? level * .05 : 0, this.context.currentTime, .6);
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
  /** Gun sound by weapon: every gun has its own "crack" (noise, filter), "thump" (body) and tail, so you can tell them
   *  apart. The rhythm comes from the weapon's real rate of fire (the server sends one shot per cooldown). */
  shot(weapon: string, distance = 0) {
    const v = Math.max(0, 1 - distance / 700);
    if (v <= 0) return;
    const P: Record<string, () => void> = {
      flamer: () => { this.burst(.19, .23*v, 1200); this.tone(80, .16, .08*v, "sawtooth"); },
      acid: () => { this.tone(360, .2, .14*v, "sine"); this.tone(140, .3, .1*v, "triangle", .035); this.burst(.12, .09*v, 900); },
      tesla: () => { this.tone(1600, .07, .13*v, "sawtooth"); this.tone(300, .14, .11*v, "square", .02); this.burst(.08, .08*v, 7000); },
      grenadier: () => { this.burst(.12, .24*v, 800); this.tone(65, .25, .22*v, "triangle"); this.tone(240, .08, .06*v, "square", .08); },
      cryo: () => { this.burst(.16, .12*v, 5200); this.tone(1800, .14, .09*v, "sine"); this.tone(2400, .2, .04*v, "sine", .03); },
      pistol: () => { this.burst(.05, .26 * v, 3200); this.tone(170, .08, .15 * v, "triangle"); },
      revolver: () => { this.burst(.11, .34 * v, 1900); this.tone(95, .2, .22 * v, "triangle"); this.burst(.2, .08 * v, 700); },
      smg: () => { this.burst(.035, .22 * v, 3600); this.tone(210, .05, .12 * v, "square"); },
      tactical: () => { this.burst(.03, .2 * v, 4200); this.tone(240, .04, .1 * v, "square"); },
      carbine: () => { this.burst(.05, .26 * v, 2900); this.tone(150, .07, .14 * v, "triangle"); },
      rifle: () => { this.burst(.07, .3 * v, 2500); this.tone(120, .1, .17 * v, "triangle"); },
      battle: () => { this.burst(.09, .34 * v, 2100); this.tone(95, .14, .2 * v, "triangle"); },
      shotgun: () => { this.burst(.2, .38 * v, 1600); this.tone(70, .22, .22 * v, "triangle"); },
      pump: () => { this.burst(.22, .4 * v, 1500); this.tone(66, .25, .24 * v, "triangle"); this.tone(900, .05, .05 * v, "square", .5); },
      drum: () => { this.burst(.16, .36 * v, 1900); this.tone(80, .18, .2 * v, "triangle"); },
      hunter: () => { this.burst(.05, .4 * v, 5200); this.tone(70, .3, .26 * v, "triangle"); this.burst(.45, .1 * v, 900); },
      plasma: () => { this.tone(820, .2, .14 * v, "sawtooth"); this.tone(260, .25, .1 * v, "sine", .03); this.burst(.12, .08 * v, 6000); },
      launcher: () => { this.tone(60, .35, .3 * v, "triangle"); this.burst(.4, .28 * v, 700); this.tone(220, .5, .06 * v, "sawtooth", .08); },
      laser: () => { this.tone(920, .12, .13 * v, "sawtooth"); },
    };
    (P[weapon] ?? P.pistol)();
  }
  /** melee swing: a whoosh, heavier for slow weapons */
  melee(distance = 0, weapon = "fists") {
    const v = Math.max(0, 1 - distance / 250);
    if (weapon === "knife" || weapon === "sword") { this.burst(.09, .14 * v, 5200); this.tone(1400, .08, .04 * v, "sine"); }
    else if (weapon === "fists") this.burst(.06, .11 * v, 800);
    else { this.burst(.12, .15 * v, 500); this.tone(90, .1, .08 * v, "triangle"); }
  }
  /** magazine out / in, then a bolt click when the reload ends */
  reload(weapon: string, ms: number) {
    if (["flamer", "acid", "tesla", "cryo"].includes(weapon)) {
      const hz = weapon === "tesla" ? 1200 : weapon === "cryo" ? 1800 : 240;
      this.burst(.12, .1, 1500); this.tone(hz, .12, .08, "sine");
      this.tone(hz * .65, .12, .08, "sine", Math.max(.2, ms / 1000 - .2)); return;
    }
    const heavy = weapon === "grenadier" || weapon === "shotgun" || weapon === "pump" || weapon === "drum" || weapon === "launcher" || weapon === "hunter";
    this.burst(.04, .14, 2400); this.tone(320, .05, .06, "square");
    const mid = Math.max(.2, ms / 1000 * .55);
    if (heavy) for (let i = 0; i < 3; i++) this.tone(480, .035, .07, "square", mid * .5 + i * .22 * Math.min(1, ms / 2400));
    else { this.burst(.04, .12, 2000); this.tone(260, .05, .07, "square", mid); }
    const end = Math.max(.25, ms / 1000 - .08);
    this.tone(700, .04, .09, "square", end); this.burst(.03, .16, 3000);
  }
  explosion(distance = 0) {
    const v = Math.max(0, 1 - distance / 900);
    if (!v) return;
    this.burst(.45, .35*v, 650); this.tone(46, .5, .28*v, "triangle"); this.burst(.16, .16*v, 2400);
  }
  /** empty magazine */
  empty() { this.tone(420, .03, .09, "square"); this.burst(.02, .07, 3000); }

  // ---------------- cars ----------------
  private makeEngine(voice: EngineVoice): Engine | null {
    const ctx = this.context; if (!ctx || !this.master) return null;
    const osc = ctx.createOscillator(), sub = ctx.createOscillator(), lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    osc.type = voice.wave; sub.type = "square"; lfo.type = "sine";
    filter.type = "lowpass"; filter.frequency.value = 600; filter.Q.value = 2;
    gain.gain.value = 0; lfoGain.gain.value = 0; lfo.frequency.value = 14;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(this.master);
    osc.start(); sub.start(); lfo.start();
    return { osc, sub, lfo, lfoGain, filter, gain, wave: voice.wave };
  }
  /** Drive one engine loop. `ratio` 0..1 = speed / top speed, `vol` 0..1. Pass vol 0 to silence. Slots: "me" (my car)
   *  and "other" (the closest moving car nearby). Gears make the pitch climb and drop like a real engine. */
  engine(slot: string, voice: EngineVoice, ratio: number, vol: number) {
    const ctx = this.context;
    if (!ctx || !this.master || ctx.state !== "running" || document.hidden || !this.enabled) { this.engineOff(slot); return; }
    let e = this.engines.get(slot);
    if (e && e.wave !== voice.wave) { this.engineOff(slot, true); e = undefined; }
    if (!e) { e = this.makeEngine(voice) ?? undefined; if (!e) return; this.engines.set(slot, e); }
    const g = Math.min(voice.gears, Math.floor(ratio * voice.gears)), frac = ratio * voice.gears - g;     // position inside the gear
    const rpm = ratio < .02 ? 0 : .5 + frac * .9 + g * .05;
    const f = voice.f * (.8 + rpm * 1.4) / 1;
    const t = ctx.currentTime;
    e.osc.frequency.setTargetAtTime(f, t, .05); e.sub.frequency.setTargetAtTime(f / 2, t, .05);
    e.lfo.frequency.setTargetAtTime(9 + rpm * 16, t, .1); e.lfoGain.gain.setTargetAtTime(f * .06 * voice.rough, t, .1);
    e.filter.frequency.setTargetAtTime(380 + rpm * 900 + voice.f * 4, t, .08);
    e.gain.gain.setTargetAtTime(Math.min(.2, (.025 + ratio * .075) * vol * (.7 + voice.rough * .5)), t, .08);
  }
  engineOff(slot: string, kill = false) {
    const e = this.engines.get(slot); if (!e || !this.context) return;
    if (!kill) { e.gain.gain.setTargetAtTime(0, this.context.currentTime, .1); return; }
    for (const n of [e.osc, e.sub, e.lfo]) { try { n.stop(); } catch { /* stopped */ } n.disconnect(); }
    e.lfoGain.disconnect(); e.filter.disconnect(); e.gain.disconnect(); this.engines.delete(slot);
  }
  carDoor() { this.tone(150, .09, .2, "square"); this.burst(.05, .14, 900); this.tone(90, .1, .12, "triangle", .06); }
  carCrash(distance = 0) { const v = Math.max(0, 1 - distance / 600); this.burst(.3, .4 * v, 900); this.tone(70, .3, .28 * v, "triangle"); this.tone(1500, .08, .06 * v, "square", .02); }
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
    document.removeEventListener("touchend", this.unlock);
    document.removeEventListener("pointerdown", this.unlock); document.removeEventListener("keydown", this.unlock);
    document.removeEventListener("visibilitychange", this.visibility);
    for (const slot of [...this.engines.keys()]) this.engineOff(slot, true);
    this.water?.stop(); this.water?.disconnect();
    void this.context?.close().catch(() => {});
  }
}
