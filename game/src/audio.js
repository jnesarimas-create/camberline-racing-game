// CAMBERLINE audio — procedural Web Audio synth, no samples: engine pitch
// follows speed, tire slip is filtered noise, the start beeps count the
// lights. Created lazily on the first user gesture; silent in shot mode.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filt).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const nFilt = ctx.createBiquadFilter();
      nFilt.type = 'bandpass';
      nFilt.frequency.value = 800;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(nFilt).connect(noiseGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, when, dur = 0.12) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    o.connect(g).connect(ctx.destination);
    g.gain.setValueAtTime(0.12, ctx.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
    o.start(ctx.currentTime + when);
    o.stop(ctx.currentTime + when + dur + 0.02);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    /** Engine + slip levels for this frame. */
    frame(speed, topSpeed, slipping, offTrack) {
      if (!ctx || muted) return;
      const f = Math.max(0, Math.min(1, speed / topSpeed));
      engineOsc.frequency.setTargetAtTime(55 + f * 210, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(0.045 + f * 0.05, ctx.currentTime, 0.08);
      noiseGain.gain.setTargetAtTime(slipping || offTrack ? 0.05 : 0, ctx.currentTime, 0.05);
    },
    /** One beep per light, higher pitch on green. */
    countdownBeep(light, go) {
      beep(go ? 880 : 440 + light * 40, 0, go ? 0.3 : 0.1);
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
  };
}
