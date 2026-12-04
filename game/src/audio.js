// All sound is synthesized live: short WebAudio voices for the scan, the ping
// that answers it, discoveries, coins and hull strikes, over a soft two-osc
// ambient pad. No audio files, nothing loaded. M mutes everything.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let padStarted = false;
  const audio = {
    muted: false,
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
        startPad();
      } catch (e) { ctx = null; }
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (master) master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    },
    play(name) {
      if (!ctx || audio.muted) return;
      const t = ctx.currentTime;
      const tone = (freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t + delay);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + delay + dur);
        gain.gain.setValueAtTime(0, t + delay);
        gain.gain.linearRampToValueAtTime(vol, t + delay + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
        osc.connect(gain).connect(master);
        osc.start(t + delay);
        osc.stop(t + delay + dur + 0.05);
      };
      const noise = (dur, vol, delay = 0, freq = 900) => {
        const len = Math.floor(ctx.sampleRate * dur);
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.value = vol;
        src.connect(filter).connect(gain).connect(master);
        src.start(t + delay);
      };
      switch (name) {
        case 'scan': tone(420, 0.55, 'sine', 0.10, 1180); break;
        case 'ping': tone(1560, 0.22, 'sine', 0.10); tone(2340, 0.3, 'sine', 0.05, null, 0.03); break;
        case 'chart': tone(660, 0.18, 'triangle', 0.16); tone(990, 0.3, 'triangle', 0.16, null, 0.12); break;
        case 'discovery':
          [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.15, null, i * 0.09));
          break;
        case 'coin': tone(1320, 0.09, 'square', 0.05); tone(1760, 0.16, 'square', 0.05, null, 0.07); break;
        case 'upgrade': tone(392, 0.16, 'triangle', 0.14); tone(587, 0.16, 'triangle', 0.14, null, 0.1);
          tone(880, 0.3, 'triangle', 0.14, null, 0.2); break;
        case 'dock': tone(220, 0.25, 'sine', 0.14, 164); noise(0.18, 0.05, 0, 500); break;
        case 'undock': tone(164, 0.25, 'sine', 0.12, 262); break;
        case 'thud': noise(0.22, 0.22, 0, 320); tone(74, 0.25, 'sine', 0.2, 48); break;
        case 'alarm': tone(880, 0.16, 'square', 0.06); tone(880, 0.16, 'square', 0.06, null, 0.22); break;
        case 'mine': tone(2093, 0.07, 'sine', 0.045); break;
        case 'click': tone(980, 0.05, 'sine', 0.06); break;
        case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, null, i * 0.13)); break;
        case 'lose': tone(392, 0.5, 'triangle', 0.14, 330); tone(330, 0.7, 'triangle', 0.14, 220, 0.4); break;
        default: break;
      }
    },
  };

  function startPad() {
    if (padStarted || !ctx) return;
    padStarted = true;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(filter.frequency);
    for (const freq of [110, 164.8, 220.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    filter.connect(gain).connect(master);
    lfo.start();
  }

  return audio;
}
