// Synthesised sound: no audio files. A kick thump, a referee whistle, a crowd
// cheer built from filtered noise, and a click. The context starts on the first
// user gesture, so the game stays silent until it is played.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gainValue, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noiseBurst(dur, gainValue, filterFreq) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    /** A soft thump when a foot meets the ball. */
    kick() { tone(130, 0.12, 'sine', 0.5, 55); },
    /** A short referee peep; long=true is the full-time whistle (three blasts). */
    whistle(long) {
      tone(2300, 0.18, 'square', 0.16);
      if (!long) return;
      setTimeout(() => tone(2300, 0.18, 'square', 0.16), 220);
      setTimeout(() => tone(2300, 0.45, 'square', 0.18), 440);
    },
    /** The crowd roars: a swell of filtered noise, louder for a goal. */
    cheer(big) {
      noiseBurst(big ? 2.2 : 1.1, big ? 0.5 : 0.25, 900);
      if (big) setTimeout(() => noiseBurst(1.4, 0.3, 1200), 250);
    },
    /** A quiet UI click for starting and restarting. */
    click() { tone(660, 0.06, 'triangle', 0.2); },
  };
}
