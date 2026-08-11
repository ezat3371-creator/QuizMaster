/**
 * ============================================
 * SOUND EFFECTS
 * ============================================
 *
 * Correct/wrong feedback sounds, synthesized on the fly with the Web
 * Audio API instead of loaded from an external file. That means:
 *  - zero network dependency (no broken/hotlink-protected mp3 links)
 *  - zero extra assets to ship with the project
 *  - works instantly offline, from file:// or any server
 *
 * Question.js doesn't know any of this — it just calls
 * SoundEffects.correct() / SoundEffects.wrong().
 */

const AudioContextClass = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

/** Lazily create (and resume) a single shared AudioContext. */
function getContext() {
  if (!audioCtx) audioCtx = new AudioContextClass();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

/**
 * Play one short tone with a quick fade-in/out envelope so it doesn't click.
 * @param {{freq:number, duration:number, type?:OscillatorType, startTime?:number, gain?:number}} opts
 */
function playTone({ freq, duration, type = 'sine', startTime = 0, gain = 0.25 }) {
  const ctx = getContext();
  const now = ctx.currentTime + startTime;

  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(gain, now + 0.01); // fade in
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration); // fade out

  osc.connect(gainNode).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

/** Bright two-note rising chime — "ding-ding!" */
function correct() {
  playTone({ freq: 1046.5, duration: 0.12, type: 'sine', startTime: 0 });
  playTone({ freq: 1318.5, duration: 0.2, type: 'sine', startTime: 0.1 });
}

/** Low descending buzz — "wrong answer" feel */
function wrong() {
  playTone({ freq: 220, duration: 0.18, type: 'sawtooth', startTime: 0, gain: 0.2 });
  playTone({ freq: 130, duration: 0.25, type: 'sawtooth', startTime: 0.15, gain: 0.2 });
}

const SoundEffects = { correct, wrong };

export default SoundEffects;
