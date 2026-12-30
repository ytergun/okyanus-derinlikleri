export class OceanSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private enabled = false;
  private depth = -40;
  private motor: GainNode | null = null;
  private surf: GainNode | null = null;
  private vents: GainNode | null = null;
  private callTimer?: number;
  private lastBubbleTime = 0;

  public toggle(): boolean {
    if (!this.ctx) {
      this.init();
    }
    this.enabled = !this.enabled;
    if (this.ctx && this.masterGain) {
      if (this.enabled && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.35 : 0.0, now, 0.15);
    }
    window.clearTimeout(this.callTimer);
    if (this.enabled && this.ctx) this.callTimer = window.setTimeout(this.call, 1800);
    return this.enabled;
  }

  private init() {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.ctx.destination);

    // Brown/pink noise buffer for ocean waves & deep underwater rumble
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 520;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.45;

    noise.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    noise.start();

    // Band-limited spray and vent noise share the same procedural pressure field.
    const layer = (frequency: number) => {
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = .7;
      const gain = this.ctx!.createGain();
      gain.gain.value = 0;
      noise.connect(filter).connect(gain).connect(this.masterGain!);
      return gain;
    };
    this.surf = layer(1800);
    this.vents = layer(480);
    const swell = this.ctx.createOscillator();
    const breath = this.ctx.createGain();
    swell.frequency.value = .14;
    breath.gain.value = 55;
    swell.connect(breath).connect(this.ambientFilter.frequency);
    swell.start();
    this.motor = this.ctx.createGain();
    this.motor.gain.value = 0;
    this.motor.connect(this.masterGain);
    for (const frequency of [42, 43.6, 83.7]) {
      const engine = this.ctx.createOscillator();
      engine.frequency.value = frequency;
      engine.type = 'triangle';
      engine.connect(this.motor);
      engine.start();
    }
  }

  public update(depthMeters: number, scrollVelocity: number) {
    this.depth = depthMeters;
    if (!this.enabled || !this.ctx || !this.ambientFilter || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const surface = Math.exp(-Math.max(0, depthMeters) / 8);
    this.motor?.gain.setTargetAtTime(.028 * surface,now,.35);
    this.surf?.gain.setTargetAtTime(.62 * surface,now,.37);
    this.vents?.gain.setTargetAtTime(.58 * Math.max(0,(depthMeters-10200)/735),now,.45);
    // Muffle ambient ocean filter as we dive deeper
    const targetFreq = depthMeters <= 0 ? 680 : Math.max(95, 420 - Math.min(depthMeters, 4000) * 0.08);
    this.ambientFilter.frequency.setTargetAtTime(targetFreq, now, 0.2);

    // Trigger subtle realistic bubble pops proportionally to scroll speed when underwater
    const absVel = Math.abs(scrollVelocity);
    if (depthMeters > 1 && absVel > 0.002 && now - this.lastBubbleTime > 0.045) {
      this.lastBubbleTime = now;
      this.playBubblePop(now);
    }
  }

  // Synthesized calls, not field recordings. Schedule independently of scroll events.
  private call = () => {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const sweep = (start: number, end: number, offset: number, duration: number, level: number) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const at = ctx.currentTime + offset;
      osc.frequency.setValueAtTime(start,at);
      osc.frequency.exponentialRampToValueAtTime(end,at + duration);
      env.gain.setValueAtTime(.00001,at);
      env.gain.exponentialRampToValueAtTime(level,at+duration*.21);
      env.gain.exponentialRampToValueAtTime(.00001,at+duration);
      osc.connect(env).connect(this.masterGain!);
      osc.start(at);
      osc.stop(at+duration+.01);
    };
    const d = this.depth;
    if (d < 0) {
      sweep(1290, 670, 0, .64, .033);
      sweep(1140, 740, .78, .48, .019);
    } else if (d < 170) {
      sweep(1880, 3500, 0, .31, .019);
      sweep(3150, 1480, .24, .32, .014);
    } else if (d < 1000) {
      sweep(159, 69, 0, 3.4, .102);
      sweep(318, 138, .04, 3.2, .026);
    } else {
      for(let i=0;i<3;i++) sweep(724, 719, i*.44, .47, .026/(1+i*3));
    }
    this.callTimer = window.setTimeout(this.call, 11000 + Math.random()*11000);
  };

  private playBubblePop(now: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const baseFreq = 260 + Math.random() * 520;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public dispose() {
    window.clearTimeout(this.callTimer);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
