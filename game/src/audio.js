// Bonfire Keeper — all sound is synthesised in WebAudio, no audio files.
// Short blips for throws and kills, a low roar for the Stag, a chime
// for embers, and a soft wind bed under everything. Mute is a single
// master gain; nothing is created until the first player gesture.
// Repeated hits get a small random pitch offset so no two kills
// sound like the same machine-gun sample.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.45;
      master.connect(ctx.destination);
      startWind();
      return true;
    } catch {
      return false;
    }
  }

  function startWind() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    // A touch of pitch variation on every blip, ±6%.
    const jitter = 1 + (Math.random() * 2 - 1) * 0.06;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * jitter, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo * jitter, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const audio = {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      // Same level the master starts at — mute never changes the mix.
      if (master) master.gain.value = muted ? 0 : 0.45;
      return muted;
    },
    isMuted() {
      return muted;
    },
    throwEmber() {
      tone(720, 0.12, 'sine', 0.16, 240);
    },
    hit() {
      tone(180, 0.08, 'square', 0.12, 90);
    },
    kill() {
      tone(520, 0.14, 'triangle', 0.2, 980);
    },
    pickup() {
      tone(880, 0.1, 'sine', 0.16, 1320);
      setTimeout(() => tone(1320, 0.12, 'sine', 0.12, 1760), 60);
    },
    hurt() {
      tone(140, 0.28, 'sawtooth', 0.22, 60);
    },
    fireBite() {
      tone(220, 0.2, 'sawtooth', 0.14, 110);
    },
    waveClear() {
      [523, 659, 784].forEach((f, i) => {
        setTimeout(() => tone(f, 0.16, 'triangle', 0.16), i * 90);
      });
    },
    stagRoar() {
      tone(70, 0.9, 'sawtooth', 0.3, 45);
      tone(105, 0.7, 'square', 0.14, 55);
    },
    // Short rising sting the moment the Stag winds up a charge —
    // the telegraph you hear, not just the one you see.
    stagWarn() {
      tone(196, 0.35, 'sawtooth', 0.14, 392);
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => {
        setTimeout(() => tone(f, 0.3, 'triangle', 0.18), i * 160);
      });
    },
  };
  return audio;
}
