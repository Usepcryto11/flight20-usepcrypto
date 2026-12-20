// Sayap Pagi sound: every noise is synthesized with WebAudio — engine hum tied to the throttle,
// river splash, water-drop whoosh, success chime and the stall alarm. No audio files, no network.

export function createAudioEngine() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let muted = false;
  let lastAlarmAt = 0;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function noiseBurst(duration, filterType, fromFreq, toFreq, peak) {
    if (!ensureContext() || muted) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(fromFreq, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), ctx.currentTime + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  function tone(freq, duration, type, peak, delay = 0, slideTo = null) {
    if (!ensureContext() || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    const start = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  return {
    unlock() { ensureContext(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      return muted;
    },
    /** Engine pitch and volume follow throttle and airspeed while flying. */
    setEngine(throttle, speed, flying) {
      if (!ctx || !engineOsc) return;
      const targetGain = muted || !flying ? 0 : 0.028 + throttle * 0.05;
      engineOsc.frequency.setTargetAtTime(52 + throttle * 74 + speed * 0.35, ctx.currentTime, 0.08);
      engineFilter.frequency.setTargetAtTime(300 + throttle * 700, ctx.currentTime, 0.1);
      engineGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.09);
    },
    playSplash() { noiseBurst(0.55, 'bandpass', 900, 300, 0.16); },
    playDropWhoosh() { noiseBurst(0.9, 'lowpass', 1400, 220, 0.2); },
    playDousedChime() { tone(660, 0.22, 'sine', 0.12); tone(880, 0.3, 'sine', 0.12, 0.13); tone(1320, 0.42, 'sine', 0.09, 0.27); },
    playRingChime() { tone(1046, 0.18, 'triangle', 0.13); tone(1568, 0.3, 'triangle', 0.11, 0.1); },
    playThud() { tone(72, 0.35, 'sine', 0.24, 0, 38); noiseBurst(0.25, 'lowpass', 500, 90, 0.18); },
    playAlarm(now) {
      if (now - lastAlarmAt < 0.85) return;
      lastAlarmAt = now;
      tone(1180, 0.16, 'square', 0.045);
      tone(1180, 0.16, 'square', 0.045, 0.22);
    },
    playWinFanfare() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.42, 'triangle', 0.13, i * 0.16));
    },
  };
}
