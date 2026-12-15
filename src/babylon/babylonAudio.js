/**
 * Zero-dependency Procedural Spatial Web Audio Ambience Engine
 * Reacts smoothly in real-time to camera distance from waterfalls, altitude, and sacred shrines!
 */
export function createHimalayanAudio() {
  let ctx = null;
  let masterGain = null;
  let waterfallGain = null;
  let windGain = null;
  let windFilter = null;
  let enabled = false;
  let nextChimeAt = 0;

  function createNoiseBuffer(audioCtx, seconds = 3) {
    const length = audioCtx.sampleRate * seconds;
    const buffer = audioCtx.createBuffer(2, length, audioCtx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Smooth pink/brown noise blend for natural water & wind timbre
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.025) * 1.4;
      }
    }
    return buffer;
  }

  function initGraph() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(ctx.destination);

    const noiseBuf = createNoiseBuffer(ctx, 4);

    // 1. Waterfall & Glacial River Roar
    const wfSource = ctx.createBufferSource();
    wfSource.buffer = noiseBuf;
    wfSource.loop = true;
    const wfFilter = ctx.createBiquadFilter();
    wfFilter.type = 'lowpass';
    wfFilter.frequency.value = 680;
    wfFilter.Q.value = 0.7;
    waterfallGain = ctx.createGain();
    waterfallGain.gain.value = 0.12;
    wfSource.connect(wfFilter);
    wfFilter.connect(waterfallGain);
    waterfallGain.connect(masterGain);
    wfSource.start();

    // 2. High-Altitude Himalayan Breeze
    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuf;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 2.4;
    windGain = ctx.createGain();
    windGain.gain.value = 0.08;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSource.start();

    nextChimeAt = ctx.currentTime + 2.2;
    return true;
  }

  function playTempleBell(intensity = 0.14) {
    if (!ctx || !enabled || intensity < 0.02) return;
    const now = ctx.currentTime;
    // Tibetan singing bowl / temple wind-bell pentatonic fundamental
    const freqs = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    const base = freqs[Math.floor(Math.random() * freqs.length)];
    const partials = [
      { mult: 1.0, amp: 1.0, decay: 4.8 },
      { mult: 2.76, amp: 0.35, decay: 2.8 },
      { mult: 5.4, amp: 0.12, decay: 1.5 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * p.mult, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(intensity * p.amp * 0.22, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.1);
    }
  }

  function setEnabled(flag) {
    enabled = flag;
    if (flag) {
      if (!ctx && !initGraph()) return false;
      if (ctx.state === 'suspended') ctx.resume();
      masterGain.gain.setTargetAtTime(0.85, ctx.currentTime, 0.35);
      playTempleBell(0.18);
    } else if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    }
    return enabled;
  }

  // Called every frame with camera position in Babylon coordinates (bz = -zCan)
  function update(camX, camY, camZ, timeSec) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Distance to main gorge waterfall (15.5, 6, -12)
    const dWf = Math.hypot(camX - 15.5, camY - 6.0, camZ + 12.0);
    const wfVol = Math.max(0.035, Math.min(0.45, 7.5 / (dWf + 12.0)));
    waterfallGain.gain.setTargetAtTime(wfVol, now, 0.15);

    // Mountain breeze strengthens with altitude and gentle gusts
    const altFactor = Math.max(0.06, Math.min(0.28, (camY - 4) / 140));
    const gust = 0.78 + 0.22 * Math.sin(timeSec * 0.45);
    windGain.gain.setTargetAtTime(altFactor * gust, now, 0.2);
    windFilter.frequency.setTargetAtTime(280 + camY * 5.2 + Math.sin(timeSec * 0.3) * 65, now, 0.2);

    // Periodic gentle temple bells & singing bowls near Boudhanath / Durbar / Golden Temple
    if (now >= nextChimeAt) {
      const dStupa = Math.hypot(camX + 15.5, camZ - 10.5);
      const dGolden = Math.hypot(camX - 29.5, camZ + 21.0);
      const dPagoda = Math.hypot(camX + 0.5, camZ - 4.5);
      const nearest = Math.min(dStupa, dGolden, dPagoda);
      const bellIntensity = Math.max(0.04, Math.min(0.25, 16.0 / (nearest + 36.0)));
      playTempleBell(bellIntensity);
      nextChimeAt = now + 4.5 + Math.random() * 6.5;
    }
  }

  function dispose() {
    enabled = false;
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    setEnabled,
    isEnabled: () => enabled,
    update,
    dispose,
  };
}
