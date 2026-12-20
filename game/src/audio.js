// Audio: tiny WebAudio synth — engine hum tied to throttle, warning beep,
// ring chime, touchdown thump. Starts on first user gesture, never blocks.
let ctx = null, engineOsc = null, engineGain = null, windGain = null;

export function initAudio() {
  if (ctx) { ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(bp).connect(windGain).connect(ctx.destination);
    wind.start();
  } catch { ctx = null; }
}

export function engineSound(throttle, speedKt, running) {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(48 + throttle * 72, t, 0.08);
  engineGain.gain.setTargetAtTime(running ? 0.028 + throttle * 0.05 : 0, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.07, speedKt / 2600), t, 0.15);
}

function blip(freq, dur, gain, type = 'sine') {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
}

export function sfx(name) {
  if (!ctx) return;
  if (name === 'ring') { blip(880, 0.16, 0.09); setTimeout(() => blip(1320, 0.2, 0.07), 70); }
  else if (name === 'ring-miss') blip(220, 0.22, 0.06, 'triangle');
  else if (name === 'warn') blip(1180, 0.12, 0.05, 'square');
  else if (name === 'touchdown') blip(68, 0.4, 0.22, 'sine');
  else if (name === 'crash') { blip(46, 0.9, 0.3, 'sawtooth'); blip(90, 0.6, 0.18, 'triangle'); }
  else if (name === 'click') blip(640, 0.06, 0.05, 'triangle');
  else if (name === 'buy') { blip(740, 0.1, 0.07); setTimeout(() => blip(1100, 0.14, 0.07), 80); }
  else if (name === 'scrape') blip(190, 0.3, 0.12, 'sawtooth');
}
