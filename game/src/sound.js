// Small WebAudio sounds, synthesized at run time — no audio files, no
// network. The context is created on the first player input, so browsers
// allow it; M toggles the mute. Every cue is one short oscillator phrase.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = undefined;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context || null;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    scan() { tone(880, 0.5, 'sine', 0.08, 1760); },
    sample() { tone(523, 0.12, 'triangle', 0.1); setTimeout(() => tone(784, 0.18, 'triangle', 0.1), 110); },
    hit() { tone(120, 0.25, 'sawtooth', 0.12, 60); },
    dock() { tone(392, 0.2, 'sine', 0.08, 523); },
    win() { [523, 659, 784, 1046].forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'triangle', 0.09), i * 140)); },
    over() { tone(330, 0.6, 'sine', 0.08, 110); },
  };
}
