/**
 * Authentic M3-org/CharacterStudio UI Primitives
 * Ported directly from `vendor/character-studio/src/components/MenuTitle.jsx`
 * and `vendor/character-studio/src/components/token-box/TokenBox.jsx`.
 * Note: Uses opaque/translucent rgba surfaces (no CSS backdrop-filter over WebGL)
 * so rendering stays crisp and fast on mobile and software WebGL.
 */
import type { ReactNode } from 'react';

export function CsEmeraldLine({
  position = 'bottom',
}: {
  position?: 'top' | 'bottom';
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute left-0 h-px w-full ${
        position === 'top' ? 'top-0' : 'bottom-0'
      }`}
      style={{
        background:
          'linear-gradient(90deg, rgba(0,149,100,0) 0%, rgba(8,234,160,1) 50%, rgba(0,149,100,0) 100%)',
      }}
    />
  );
}

export function CsPanelTitle({
  title,
  compact = false,
  className = '',
}: {
  title: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative flex items-center bg-[#050b0e]/95 font-bold text-[#5eb086] ${
        compact
          ? 'justify-center px-1 py-1.5 text-[10px] md:justify-start md:px-3 md:py-2 md:text-[11px] md:tracking-[0.08em]'
          : 'justify-between px-3 py-2 text-[11px] tracking-[0.08em]'
      } ${className}`}
    >
      <CsEmeraldLine position="top" />
      <span className="truncate">{title}</span>
      <CsEmeraldLine position="bottom" />
    </div>
  );
}

export interface CsTokenBoxProps {
  active?: boolean;
  rarity?: 'none' | 'emerald' | 'gold' | 'cyan' | 'muted';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  asDiv?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
  children: ReactNode;
  badge?: ReactNode;
  overlayCorner?: ReactNode;
}

export function CsTokenBox({
  active = false,
  rarity = 'none',
  size = 'md',
  asDiv = false,
  onClick,
  disabled = false,
  title,
  ariaLabel,
  children,
  badge,
  overlayCorner,
}: CsTokenBoxProps) {
  const sizeClass =
    size === 'xs'
      ? 'h-9 w-[50px]'
      : size === 'sm'
        ? 'h-11 w-11'
        : size === 'lg'
          ? 'h-[72px] w-[72px]'
          : 'h-14 w-14';

  const frameClass = active
    ? 'border-[#08eaa0] bg-[#0a231c] shadow-[0_0_12px_rgba(8,234,160,0.28)]'
    : rarity === 'gold'
      ? 'border-[#ffb65d]/70 bg-[#1a160c] hover:border-[#ffb65d]'
      : rarity === 'cyan'
        ? 'border-[#3b9de3]/70 bg-[#0b1926] hover:border-[#3b9de3]'
        : rarity === 'emerald'
          ? 'border-[#08eaa0]/55 bg-[#081a15] hover:border-[#08eaa0]'
          : 'border-[#2c3b42] bg-[#0b1418] hover:border-[#08eaa0]/70';

  const sharedClass = `group relative flex shrink-0 items-center justify-center overflow-hidden rounded-[4px] border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08eaa0] disabled:cursor-not-allowed disabled:opacity-55 ${sizeClass} ${frameClass}`;

  const inner = (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 h-1.5 w-1.5 border-t border-l ${
          active ? 'border-[#08eaa0]' : 'border-white/25'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 right-0 h-1.5 w-1.5 border-b border-r ${
          active ? 'border-[#08eaa0]' : 'border-white/25'
        }`}
      />
      {children}
      {badge}
      {overlayCorner}
    </>
  );

  if (asDiv) {
    return (
      <div title={title} className={sharedClass}>
        {inner}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel ?? title}
      aria-pressed={active}
      className={sharedClass}
    >
      {inner}
    </button>
  );
}
