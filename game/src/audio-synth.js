// Zero-dependency WebAudio procedural sound effects and atmospheric crypt drone synthesizer.

export function createDungeonAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.12) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock: () => ensureContext(),
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
    playSwordSlashSfx: () => {
      playTone(420, 135, 0.11, 'sawtooth', 0.08);
      playTone(680, 210, 0.08, 'triangle', 0.06);
    },
    playHeavyImpactSfx: (isCrit = false) => {
      playTone(isCrit ? 260 : 180, 52, isCrit ? 0.19 : 0.14, 'square', isCrit ? 0.14 : 0.1);
      if (isCrit) playTone(880, 440, 0.14, 'triangle', 0.09);
    },
    playDashWhooshSfx: () => {
      playTone(220, 590, 0.13, 'sine', 0.09);
    },
    playLootChimeSfx: () => {
      playTone(587.33, 880, 0.14, 'triangle', 0.1);
      setTimeout(() => playTone(880, 1174.66, 0.18, 'sine', 0.09), 55);
    },
    playHeroHurtSfx: () => {
      playTone(155, 62, 0.22, 'sawtooth', 0.13);
    },
    playBossRoarSfx: () => {
      playTone(110, 46, 0.45, 'sawtooth', 0.15);
      playTone(165, 68, 0.42, 'triangle', 0.11);
    },
    playStairsDescendSfx: () => {
      playTone(523.25, 392.0, 0.18, 'triangle', 0.1);
      setTimeout(() => playTone(392.0, 261.63, 0.26, 'sine', 0.11), 90);
    },
  };
}
