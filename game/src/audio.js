// Lantern Cup Soccer — tiny WebAudio bleeps for kicks, whistles and goals.
// No audio assets: every sound is synthesized with oscillators.

export function createSoundBank() {
  let context = null;
  function ensureContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function blip(frequency, durationSeconds, type, gainValue, slideTo = null) {
    const audio = ensureContext();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + durationSeconds);
    gain.gain.setValueAtTime(gainValue, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + durationSeconds);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + durationSeconds);
  }

  return {
    kick() {
      blip(160, 0.09, 'triangle', 0.25, 60);
    },
    pass() {
      blip(420, 0.07, 'sine', 0.15, 620);
    },
    goalCheer() {
      blip(523, 0.5, 'sine', 0.2);
      blip(659, 0.5, 'sine', 0.2);
      blip(784, 0.7, 'sine', 0.22);
    },
    whistle(long = false) {
      blip(2200, long ? 0.7 : 0.25, 'square', 0.08);
      if (long) blip(2200, 0.5, 'square', 0.08);
    },
    bounce() {
      blip(90, 0.05, 'sine', 0.12, 50);
    },
  };
}
