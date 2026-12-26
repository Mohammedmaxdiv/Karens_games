/**
 * Shared single Web AudioContext manager for the entire KARINS application.
 * Prevents spawning multiple AudioContexts per button press on mobile WebViews.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

export function getSharedAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playToneSequence(
  freqs: number[],
  options?: {
    duration?: number;
    gain?: number;
    type?: OscillatorType;
    stagger?: number;
  },
): void {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const duration = options?.duration ?? 0.24;
    const peakGain = options?.gain ?? 0.06;
    const type = options?.type ?? 'sine';
    const stagger = options?.stagger ?? 0;

    freqs.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * stagger;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    });
  } catch {
    // Audio playback blocked before user gesture or unavailable
  }
}

export function playCarHornSound(): void {
  playToneSequence([392, 494], { duration: 0.28, gain: 0.075, type: 'sawtooth', stagger: 0 });
}

export function playPickupSound(): void {
  playToneSequence([523.25, 659.25, 783.99], { duration: 0.16, gain: 0.05, type: 'triangle', stagger: 0.05 });
}

export function playJumpSound(isDouble = false): void {
  playToneSequence(isDouble ? [340, 520] : [240, 360], {
    duration: 0.12,
    gain: 0.035,
    type: 'sine',
    stagger: 0.035,
  });
}

export function playAttackSound(comboStep: 0 | 1 | 2): void {
  const base = comboStep === 2 ? 190 : comboStep === 1 ? 260 : 220;
  playToneSequence([base, base * 0.62], { duration: 0.11, gain: 0.045, type: 'square', stagger: 0.02 });
}

export function playDoorSound(isOpen: boolean): void {
  playToneSequence(isOpen ? [200, 300] : [300, 180], {
    duration: 0.18,
    gain: 0.04,
    type: 'triangle',
    stagger: 0.06,
  });
}

export function playPlungeLaunchSound(): void {
  playToneSequence([580, 340, 190], {
    duration: 0.15,
    gain: 0.045,
    type: 'sawtooth',
    stagger: 0.04,
  });
}

export function playPlungeImpactSound(): void {
  playToneSequence([150, 95, 62], {
    duration: 0.28,
    gain: 0.075,
    type: 'triangle',
    stagger: 0.025,
  });
}

