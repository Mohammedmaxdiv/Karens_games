import { useEffect, useState } from 'react';

interface PageLoadingProgressProps {
  title?: string;
  subtitle?: string;
  /** Controlled progress (0..100). When omitted, smoothly advances while mounted. */
  progress?: number;
  variant?: 'gold' | 'emerald';
  fullScreen?: boolean;
}

/**
 * Sleek KARINS loading screen with a real horizontal progress bar.
 * Shown while lazy routes, worlds, or 3D scenes are preparing.
 */
export function PageLoadingProgress({
  title = 'KARINS',
  subtitle = 'جارٍ فتح الصفحة...',
  progress,
  variant = 'gold',
  fullScreen = false,
}: PageLoadingProgressProps) {
  const [autoProgress, setAutoProgress] = useState(14);

  useEffect(() => {
    if (typeof progress === 'number') return;
    const id = window.setInterval(() => {
      setAutoProgress((prev) => {
        if (prev >= 92) return prev;
        const step = prev < 45 ? 11 : prev < 75 ? 6 : 2;
        return Math.min(92, prev + step);
      });
    }, 90);
    return () => window.clearInterval(id);
  }, [progress]);

  const pct = Math.max(4, Math.min(100, Math.round(progress ?? autoProgress)));
  const isEmerald = variant === 'emerald';
  const fillGradient = isEmerald
    ? 'linear-gradient(90deg, #059669 0%, #08eaa0 55%, #6ee7b7 100%)'
    : 'linear-gradient(90deg, #9c7a1c 0%, #d4af37 55%, #f5d77f 100%)';
  const glowColor = isEmerald ? 'rgba(8,234,160,0.45)' : 'rgba(212,175,55,0.45)';
  const accentText = isEmerald ? 'text-[#08eaa0]' : 'text-[#f5d77f]';

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className={`${
        fullScreen ? 'fixed inset-0 z-50' : 'my-auto flex min-h-[260px] w-full'
      } flex flex-col items-center justify-center gap-4 bg-[#05070d] px-6 text-center text-white`}
    >
      <div
        dir="ltr"
        className="font-display-karins karins-title-glow text-3xl font-extrabold tracking-[0.2em] sm:text-4xl"
      >
        {title}
      </div>

      <div className="w-full max-w-xs space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className={accentText}>{subtitle}</span>
          <span className="font-mono tabular-nums text-white/80">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={subtitle}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-2 w-full overflow-hidden rounded-full bg-white/10"
        >
          <div
            className="h-full rounded-full transition-[width] duration-200 ease-out"
            style={{
              width: `${pct}%`,
              background: fillGradient,
              boxShadow: `0 0 14px ${glowColor}`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

interface TopRouteProgressBarProps {
  active: boolean;
}

/**
 * Slim top-edge progress bar shown whenever switching between worlds or pages.
 */
export function TopRouteProgressBar({ active }: TopRouteProgressBarProps) {
  const [visible, setVisible] = useState(false);
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (active) {
      setVisible(true);
      setPct(28);
      const id = window.setInterval(() => {
        setPct((p) => (p >= 90 ? p : Math.min(90, p + (p < 60 ? 18 : 7))));
      }, 90);
      return () => window.clearInterval(id);
    }

    setPct(100);
    const hideTimer = window.setTimeout(() => {
      setVisible(false);
      setPct(0);
    }, 240);
    return () => window.clearTimeout(hideTimer);
  }, [active]);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="تقدم فتح الصفحة"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="pointer-events-none fixed inset-x-0 top-0 z-[140] h-[3px] bg-white/5"
    >
      <div
        className="h-full transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${pct}%`,
          background: 'linear-gradient(90deg, #d4af37 0%, #f5d77f 55%, #08eaa0 100%)',
          boxShadow: '0 0 12px rgba(245, 215, 127, 0.7)',
        }}
      />
    </div>
  );
}
