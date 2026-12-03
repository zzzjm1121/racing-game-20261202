// Ember Ridge GP — synthesised sound: no audio files, everything is made
// with the Web Audio API. Silent until the player first presses a key.

export function makeAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    enabled: false,
    muted: false,
    // Create the context on the first user gesture; browsers block it before.
    unlock() {
      if (audio.ctx || audio.muted) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audio.ctx = new Ctx();
        audio.engineGain = audio.ctx.createGain();
        audio.engineGain.gain.value = 0.0;
        audio.engineGain.connect(audio.ctx.destination);
        audio.engine = audio.ctx.createOscillator();
        audio.engine.type = 'sawtooth';
        audio.engine.frequency.value = 60;
        const filter = audio.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        audio.engine.connect(filter);
        filter.connect(audio.engineGain);
        audio.engine.start();
        audio.enabled = true;
      } catch (e) {
        audio.enabled = false;
      }
    },
    // Engine hum follows speed and throttle.
    setEngine(speed, topSpeed, throttle) {
      if (!audio.enabled || !audio.ctx) return;
      const ratio = Math.max(0, Math.min(1, speed / topSpeed));
      const freq = 55 + ratio * 165 + (throttle > 0 ? 12 : 0);
      audio.engine.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.06);
      audio.engineGain.gain.setTargetAtTime(
        throttle > 0 ? 0.035 + ratio * 0.03 : 0.012,
        audio.ctx.currentTime,
        0.1,
      );
    },
    beep(freq, seconds, when = 0) {
      if (!audio.enabled || !audio.ctx) return;
      const t = audio.ctx.currentTime + when;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    },
    countdown() {
      audio.beep(440, 0.16, 0);
      audio.beep(440, 0.16, 0.7);
      audio.beep(440, 0.16, 1.4);
      audio.beep(880, 0.5, 2.1);
    },
    thud() {
      if (!audio.enabled || !audio.ctx) return;
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.12);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => audio.beep(f, 0.35, i * 0.14));
    },
  };
  return audio;
}
