// Synthesised sound: no audio files. Engine hum follows throttle, wind rises
// with speed, and rings, landings and crashes get their own little fanfares.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSrc = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      engineOsc.connect(lp).connect(engineGain).connect(ctx.destination);
      engineOsc.start();

      // Wind: looped filtered noise from a generated buffer.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 500;
      bp.Q.value = 0.6;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(bp).connect(windGain).connect(ctx.destination);
      windSrc.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function blip(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted(m) {
      muted = m;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
    },
    update(throttle, speed01, flying) {
      if (!ctx || muted) return;
      const target = flying ? 0.05 + throttle * 0.09 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(48 + throttle * 75 + speed01 * 25, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? speed01 * speed01 * 0.12 : 0, ctx.currentTime, 0.15);
    },
    ring() { blip(880, 0.16, 'sine', 0.22); blip(1318, 0.24, 'sine', 0.2, 0.09); },
    land() { blip(523, 0.2, 'triangle', 0.25); blip(659, 0.2, 'triangle', 0.25, 0.12); blip(784, 0.35, 'triangle', 0.25, 0.24); },
    crash() {
      blip(160, 0.5, 'sawtooth', 0.3);
      blip(70, 0.7, 'square', 0.22, 0.05);
    },
    stall() { blip(220, 0.3, 'square', 0.12); },
  };
}
