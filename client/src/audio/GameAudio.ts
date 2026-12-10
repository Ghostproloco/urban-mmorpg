import type { EngineVoice } from "@urban/shared";

/** one looping engine voice: saw/square + sub oscillator through a low-pass, pitch follows the "rpm" */
interface Engine { osc: OscillatorNode; sub: OscillatorNode; lfo: OscillatorNode; lfoGain: GainNode; filter: BiquadFilterNode; gain: GainNode; wave: string }

/** recorded effects (tools/make_sfx.py); every one is optional: a missing file just means the synthesised sound is used */
const SAMPLES = ["skate_trick", "player_death", "firework", "confetti_pop", "teleport", "heal_chime", "fish_cast", "fish_bite", "fish_catch", "camera_shutter", "thunder", "icecream_jingle", "shot_pistol", "shot_revolver", "shot_smg", "shot_tactical", "shot_carbine", "shot_rifle", "shot_battle", "shot_shotgun", "shot_pump",
  "shot_drum", "shot_hunter", "shot_plasma", "shot_laser", "shot_launcher", "shot_flamer", "shot_acid", "shot_tesla", "shot_grenadier", "shot_cryo",
  "reload_gun", "reload_heavy", "dry_fire", "explosion", "melee_fist", "melee_blade", "melee_blunt", "hit_body", "car_door", "car_crash", "car_horn",
  "car_skid", "car_start", "engine_idle", "engine_rev", "engine_bike", "engine_truck", "siren", "cash", "level_up", "footstep_run",
  "voice_wanted_1", "voice_wanted_2", "voice_wanted_3", "voice_wanted_4", "voice_wanted_5", "voice_wanted_clear", "voice_cop_1", "voice_cop_2", "voice_cop_3", "voice_cop_4",
  "voice_race_open", "voice_race_win", "voice_raid", "shot_tempest", "tempest_overcharge", "tempest_thunder", "tempest_arc", "tempest_shock", "tempest_ready", "tempest_beam", "eclipse_slash", "eclipse_dash", "eclipse_wave", "eclipse_show", "eclipse_burst",
  "shot_nocturna", "shot_nocturna_fangs", "nocturna_silent", "nocturna_pistols", "nocturna_silencer", "nocturna_prone", "nocturna_bite", "nocturna_bitehit", "nocturna_heartbeat", "nocturna_wake"];
interface SampleEngine { a: AudioBufferSourceNode; b: AudioBufferSourceNode; ga: GainNode; gb: GainNode; key: string }

/** Game SFX: recorded samples when they are loaded, otherwise synthesised locally with Web Audio. */
export class GameAudio {
  private bank = new Map<string, AudioBuffer>();
  private sampleEngines = new Map<string, SampleEngine>();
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
    void this.loadBank();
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
  private async loadBank() {
    const ctx = this.context; if (!ctx) return;
    await Promise.all(SAMPLES.map(async (name) => {
      try {
        const r = await fetch(`assets/sfx/${name}.mp3`); if (!r.ok) return;
        this.bank.set(name, await ctx.decodeAudioData(await r.arrayBuffer()));
      } catch { /* missing or undecodable: the synthesised sound stays */ }
    }));
  }
  /** play a recorded effect; false when it is not available (the caller then uses the synthesised one) */
  private play(name: string, volume: number, rate = 1): boolean {
    const ctx = this.context, buf = this.bank.get(name);
    if (!buf || !ctx || !this.master || !this.enabled || ctx.state !== "running" || document.hidden) return false;
    if (volume < .02) return true;                                     // too far away to hear
    if (this.voices >= 16) return true;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate; gain.gain.value = Math.min(1, volume);
    src.connect(gain); gain.connect(this.master); this.voices++;
    src.onended = () => { this.voices--; src.disconnect(); gain.disconnect(); };
    src.start(); return true;
  }
  private voiceUntil = 0;
  /** a spoken line (Spanish, recorded). `radio` = through a crackly police radio. One voice at a time; false if not played. */
  voice(name: string, radio = false, volume = .8): boolean {
    const ctx = this.context, buf = this.bank.get(`voice_${name}`);
    if (!buf || !ctx || !this.master || !this.enabled || ctx.state !== "running" || document.hidden || performance.now() < this.voiceUntil) return false;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; gain.gain.value = volume;
    if (radio) {
      const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), shaper = ctx.createWaveShaper();
      hp.type = "highpass"; hp.frequency.value = 450; lp.type = "lowpass"; lp.frequency.value = 3200;
      const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = (i / 128) - 1; curve[i] = Math.tanh(x * 2.2); }
      shaper.curve = curve;
      src.connect(hp); hp.connect(shaper); shaper.connect(lp); lp.connect(gain);
      this.burst(.07, .12, 2800);                                                  // squelch before the message
    } else src.connect(gain);
    gain.connect(this.master);
    this.voiceUntil = performance.now() + buf.duration * 1000 + 400;
    src.onended = () => { gain.disconnect(); if (radio) this.burst(.06, .1, 2400); };
    src.start(radio ? ctx.currentTime + .12 : 0); return true;
  }
  levelUp() { if (!this.play("level_up", .7)) { for (const [i, f] of [523, 659, 784, 1047].entries()) this.tone(f, .18, .09, "sine", i * .09); } }
  horn() { this.play("car_horn", .7); }
  siren(distance = 0) { this.play("siren", Math.max(0, 1 - distance / 800) * .6); }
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
    if (this.play(`shot_${weapon}`, v * .9, .97 + Math.random() * .06)) return;
    const P: Record<string, () => void> = {
      flamer: () => { this.burst(.19, .23*v, 1200); this.tone(80, .16, .08*v, "sawtooth"); },
      acid: () => { this.tone(360, .2, .14*v, "sine"); this.tone(140, .3, .1*v, "triangle", .035); this.burst(.12, .09*v, 900); },
      tempest: () => { this.tone(1900, .06, .14*v, "sawtooth"); this.tone(150, .12, .14*v, "triangle"); this.burst(.1, .12*v, 7500); },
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
    if (this.play(weapon === "knife" || weapon === "sword" ? "melee_blade" : weapon === "fists" ? "melee_fist" : "melee_blunt", v * .8, .95 + Math.random() * .1)) return;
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
    const heavyKinds = ["grenadier", "shotgun", "pump", "drum", "launcher", "hunter"];
    if (this.play(heavyKinds.includes(weapon) ? "reload_heavy" : "reload_gun", .55, Math.min(1.3, Math.max(.8, 1500 / Math.max(900, ms))))) return;
    const heavy = weapon === "grenadier" || weapon === "shotgun" || weapon === "pump" || weapon === "drum" || weapon === "launcher" || weapon === "hunter";
    this.burst(.04, .14, 2400); this.tone(320, .05, .06, "square");
    const mid = Math.max(.2, ms / 1000 * .55);
    if (heavy) for (let i = 0; i < 3; i++) this.tone(480, .035, .07, "square", mid * .5 + i * .22 * Math.min(1, ms / 2400));
    else { this.burst(.04, .12, 2000); this.tone(260, .05, .07, "square", mid); }
    const end = Math.max(.25, ms / 1000 - .08);
    this.tone(700, .04, .09, "square", end); this.burst(.03, .16, 3000);
  }
  /** Tempestad ability sounds (recorded; the synthesised fallbacks keep it audible without the files) */
  tempest(kind: "overcharge" | "thunder" | "arc" | "shock" | "ready" | "beam", distance = 0) {
    const v = Math.max(0, 1 - distance / (kind === "overcharge" || kind === "shock" ? 900 : 700)); if (!v) return;
    const vol = { overcharge: .95, thunder: .8, arc: .5, shock: .95, ready: .6, beam: .9 }[kind];
    if (this.play(`tempest_${kind}`, v * vol, kind === "arc" ? .94 + Math.random() * .12 : 1)) return;
    if (kind === "ready") { this.tone(880, .08, .1, "sine"); this.tone(1320, .12, .1, "sine", .09); return; }
    this.burst(kind === "shock" ? .4 : .15, .3 * v, 3000); this.tone(kind === "overcharge" ? 220 : 120, .3, .2 * v, "sawtooth");
  }
  /** Eclipse sounds (recorded; synthesised fallbacks keep it audible without the files) */
  eclipse(kind: "slash" | "dash" | "wave" | "show" | "burst", distance = 0) {
    const v = Math.max(0, 1 - distance / (kind === "burst" || kind === "show" ? 900 : 650)); if (!v) return;
    const vol = { slash: .85, dash: .9, wave: .85, show: .9, burst: 1 }[kind];
    if (this.play(`eclipse_${kind}`, v * vol, kind === "slash" ? .95 + Math.random() * .1 : 1)) return;
    if (kind === "burst") { this.burst(.4, .3 * v, 2500); this.tone(70, .4, .22 * v, "sawtooth"); }
    else if (kind === "show") { this.tone(220, .6, .12 * v, "sine"); this.tone(330, .6, .1 * v, "sine", .2); }
    else { this.burst(.12, .16 * v, 5200); this.tone(kind === "dash" ? 600 : 400, .15, .08 * v, "triangle"); }
  }
  /** NOCTURNA sounds (recorded; synthesised fallbacks keep it audible without the files) */
  nocturna(kind: "silent" | "pistols" | "silencer" | "prone" | "bite" | "bitehit" | "heartbeat" | "wake", distance = 0) {
    const v = Math.max(0, 1 - distance / (kind === "silent" ? 260 : kind === "heartbeat" ? 220 : 650)); if (!v) return;
    const vol = { silent: .55, pistols: .8, silencer: .7, prone: .6, bite: .85, bitehit: .9, heartbeat: .4, wake: .8 }[kind];
    if (this.play(`nocturna_${kind}`, v * vol, kind === "silent" ? .96 + Math.random() * .08 : 1)) return;
    if (kind === "heartbeat") { this.tone(60, .12, .1 * v, "sine"); this.tone(55, .14, .08 * v, "sine", .2); return; }
    if (kind === "silent") { this.burst(.05, .08 * v, 1800); return; }
    this.burst(.1, .14 * v, kind === "prone" ? 700 : 3200); this.tone(kind === "bite" || kind === "wake" ? 90 : 420, .18, .1 * v, "triangle");
  }
  explosion(distance = 0) {
    const v = Math.max(0, 1 - distance / 900);
    if (!v) return;
    if (this.play("explosion", v * .95)) return;
    this.burst(.45, .35*v, 650); this.tone(46, .5, .28*v, "triangle"); this.burst(.16, .16*v, 2400);
  }
  /** empty magazine */
  empty() { if (this.play("dry_fire", .5)) return; this.tone(420, .03, .09, "square"); this.burst(.02, .07, 3000); }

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
    if (this.bank.has("engine_idle") && this.bank.has("engine_rev")) { this.sampleEngine(slot, voice, ratio, vol); return; }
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
  /** recorded engine: an idle loop and a high-rev loop cross-faded by speed, pitch follows the gear like the synth one */
  private sampleEngine(slot: string, voice: EngineVoice, ratio: number, vol: number) {
    const ctx = this.context!, key = voice.f >= 140 ? "bike" : voice.f <= 60 ? "truck" : "car";
    let e = this.sampleEngines.get(slot);
    if (e && e.key !== key) { this.engineOff(slot, true); e = undefined; }
    if (!e) {
      const idle = this.bank.get(key === "bike" ? "engine_bike" : key === "truck" ? "engine_truck" : "engine_idle")!, rev = this.bank.get(key === "bike" ? "engine_bike" : "engine_rev")!;
      const mk = (buf: AudioBuffer) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.master!); s.start(0, Math.random() * buf.duration); return { s, g }; };
      const A = mk(idle), B = mk(rev);
      e = { a: A.s, b: B.s, ga: A.g, gb: B.g, key }; this.sampleEngines.set(slot, e);
    }
    const g = Math.min(voice.gears, Math.floor(ratio * voice.gears)), frac = ratio * voice.gears - g;
    const rpm = ratio < .02 ? 0 : .5 + frac * .9 + g * .05;
    const base = Math.min(1.25, Math.max(.8, Math.sqrt(voice.f / 75)));
    const t = ctx.currentTime;
    e.a.playbackRate.setTargetAtTime(base * (.75 + rpm * .5), t, .08); e.b.playbackRate.setTargetAtTime(base * (.8 + rpm * .35), t, .08);
    const level = Math.min(.55, .3 * vol);
    e.ga.gain.setTargetAtTime(level * (1 - Math.min(1, ratio * 1.6)), t, .1); e.gb.gain.setTargetAtTime(level * Math.min(1, .2 + ratio * 1.2), t, .1);
  }
  engineOff(slot: string, kill = false) {
    const se = this.sampleEngines.get(slot);
    if (se && this.context) {
      if (!kill) { se.ga.gain.setTargetAtTime(0, this.context.currentTime, .1); se.gb.gain.setTargetAtTime(0, this.context.currentTime, .1); }
      else { for (const n of [se.a, se.b]) { try { n.stop(); } catch { /* stopped */ } n.disconnect(); } se.ga.disconnect(); se.gb.disconnect(); this.sampleEngines.delete(slot); }
    }
    const e = this.engines.get(slot); if (!e || !this.context) return;
    if (!kill) { e.gain.gain.setTargetAtTime(0, this.context.currentTime, .1); return; }
    for (const n of [e.osc, e.sub, e.lfo]) { try { n.stop(); } catch { /* stopped */ } n.disconnect(); }
    e.lfoGain.disconnect(); e.filter.disconnect(); e.gain.disconnect(); this.engines.delete(slot);
  }
  carDoor() { if (this.play("car_door", .6)) return; this.tone(150, .09, .2, "square"); this.burst(.05, .14, 900); this.tone(90, .1, .12, "triangle", .06); }
  carCrash(distance = 0) { const v = Math.max(0, 1 - distance / 600); if (this.play("car_crash", v * .9)) return; this.burst(.3, .4 * v, 900); this.tone(70, .3, .28 * v, "triangle"); this.tone(1500, .08, .06 * v, "square", .02); }
  /** someone is knocked out: a short grunt and a falling 8-bit jingle (recorded, or synthesised if missing) */
  private music?: HTMLAudioElement;
  /** club music: call every frame with the wanted volume (0 = fade out and pause) */
  musicTo(vol: number) {
    if (!this.music) { if (vol <= 0) return; this.music = new Audio("assets/music/club_loop.mp3"); this.music.loop = true; this.music.volume = 0; }
    const a = this.music, want = this.enabled && !document.hidden ? Math.max(0, Math.min(1, vol)) : 0;
    a.volume = Math.max(0, Math.min(1, a.volume + (want - a.volume) * 0.06));
    if (want === 0 && a.volume < 0.01) { if (!a.paused) a.pause(); }
    else if (a.paused) a.play().catch(() => { /* needs a tap first */ });
  }
  /** fishing: line out / it bites / landed (rare = extra fanfare) */
  /** play one of the generated samples by name */
  sample(name: string, vol: number) { this.play(name, vol); }
  thunder() { if (!this.play("thunder", .7, .9 + Math.random() * .2)) this.tone(55, 1.2, .2, "sawtooth"); }
  shutter() { if (!this.play("camera_shutter", .7)) { this.tone(2400, .02, .08, "square"); this.tone(1200, .04, .06, "square", .05); } }
  fish(kind: "cast" | "bite" | "catch", rare = false) {
    if (kind === "cast") { if (!this.play("fish_cast", .5)) this.tone(660, .08, .05, "triangle"); return; }
    if (kind === "bite") { if (!this.play("fish_bite", .8)) { this.tone(880, .07, .09, "square"); this.tone(1175, .09, .09, "square", .08); } return; }
    if (!this.play("fish_catch", .6)) for (const [i, f] of [523, 659, 784].entries()) this.tone(f, .14, .08, "sine", i * .07);
    if (rare) for (const [i, f] of [784, 988, 1175, 1568].entries()) this.tone(f, .18, .07, "triangle", .25 + i * .09);
  }
  death(distance = 0) {
    const v = Math.max(0, 1 - distance / 700);
    if (this.play("player_death", .75 * v)) return;
    if (v < .05) return;
    for (const [i, f] of [660, 523, 392, 262].entries()) this.tone(f, .1, .08 * v, "square", i * .09);
  }
  /** admin powers */
  power(kind: "firework" | "confetti" | "tp" | "heal" | "smite", distance = 0) {
    const v = Math.max(0, 1 - distance / 900);
    const name = { firework: "firework", confetti: "confetti_pop", tp: "teleport", heal: "heal_chime", smite: "tempest_thunder" }[kind];
    if (this.play(name, (kind === "smite" ? .9 : .6) * v, kind === "firework" ? .9 + Math.random() * .2 : 1)) return;
    if (v > .05) this.tone(kind === "smite" ? 90 : 700, .15, .08 * v, kind === "smite" ? "sawtooth" : "triangle");
  }
  hit() { if (this.play("hit_body", .55, .95 + Math.random() * .1)) return; this.tone(120, .12, .18, "triangle"); this.burst(.05, .13, 1100); }
  pickup() { this.tone(620, .07, .08, "triangle"); this.tone(840, .07, .07, "triangle", .05); }
  reward() { if (this.play("cash", .5)) return; for (const [i, f] of [523, 659, 784].entries()) this.tone(f, .16, .08, "sine", i * .075); }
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
