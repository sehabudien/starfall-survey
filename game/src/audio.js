// audio.js — all sound is synthesized with WebAudio, no audio files.
// A soft engine hum while thrusting, a sonar ping for the scan, a chime when
// a discovery lands, a two-tone blip when a system is charted, a low alarm
// when fuel runs low, and an arpeggio for the survey-complete fanfare.
// M mutes everything. Audio starts only after a user gesture, so headless
// runs and the ?shot= renders stay silent without errors.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    thrustGain: null,
    thrustOsc: null,
    alarmTimer: 0,
  };
}

/** Create the audio context on first gesture. Safe to call repeatedly. */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    // Engine hum: a low sawtooth through a low-pass, gain driven by thrust.
    audio.thrustOsc = audio.ctx.createOscillator();
    audio.thrustOsc.type = 'sawtooth';
    audio.thrustOsc.frequency.value = 52;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    audio.thrustGain = audio.ctx.createGain();
    audio.thrustGain.gain.value = 0;
    audio.thrustOsc.connect(filter);
    filter.connect(audio.thrustGain);
    audio.thrustGain.connect(audio.master);
    audio.thrustOsc.start();
  } catch (err) {
    audio.ctx = null;
  }
}

/** Set the engine hum level (0..1) — called every frame while playing. */
export function setThrust(audio, level) {
  if (!audio.ctx || !audio.thrustGain) return;
  const target = audio.muted ? 0 : level * 0.11;
  audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
}

/** Toggle mute. Returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

function tone(audio, freq, dur, type, vol, when = 0, slideTo = null) {
  if (!audio.ctx || !audio.master || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function sfxPing(audio) {
  tone(audio, 880, 0.5, 'sine', 0.22, 0, 1320);
  tone(audio, 1320, 0.4, 'sine', 0.12, 0.09);
}

export function sfxChart(audio) {
  tone(audio, 523, 0.18, 'triangle', 0.25);
  tone(audio, 784, 0.3, 'triangle', 0.25, 0.12);
}

export function sfxDiscovery(audio) {
  tone(audio, 523, 0.25, 'sine', 0.25);
  tone(audio, 659, 0.25, 'sine', 0.25, 0.1);
  tone(audio, 784, 0.4, 'sine', 0.28, 0.2);
  tone(audio, 1047, 0.55, 'sine', 0.2, 0.3);
}

export function sfxClick(audio) {
  tone(audio, 660, 0.08, 'square', 0.12);
}

export function sfxAlarm(audio) {
  tone(audio, 220, 0.22, 'square', 0.1, 0, 180);
}

export function sfxWin(audio) {
  const notes = [523, 659, 784, 1047, 1319];
  notes.forEach((n, i) => tone(audio, n, 0.5, 'triangle', 0.22, i * 0.13));
}

export function sfxLose(audio) {
  tone(audio, 392, 0.5, 'sine', 0.2, 0, 196);
  tone(audio, 196, 0.9, 'sine', 0.18, 0.35);
}
