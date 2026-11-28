/**
 * Synthesizes a soft, pleasant offline-safe reminder chime using Web Audio API.
 * Requires zero external audio assets and degrades silently if autoplay is blocked.
 */
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function playGentleReminderChime(style: 'reminder' | 'morning' = 'reminder'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore browser autoplay policy rejection before user gesture
      });
    }

    const now = ctx.currentTime;
    const notes =
      style === 'morning'
        ? [
            { freq: 523.25, delay: 0, duration: 0.35, gain: 0.12 }, // C5
            { freq: 659.25, delay: 0.14, duration: 0.38, gain: 0.12 }, // E5
            { freq: 783.99, delay: 0.28, duration: 0.52, gain: 0.11 }, // G5
          ]
        : [
            { freq: 587.33, delay: 0, duration: 0.28, gain: 0.13 }, // D5
            { freq: 880.0, delay: 0.15, duration: 0.45, gain: 0.11 }, // A5
          ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.delay);

      gainNode.gain.setValueAtTime(0.0001, now + note.delay);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.025);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.duration + 0.02);
    }
  } catch {
    // Web Audio unavailable or restricted; fail silently
  }
}
