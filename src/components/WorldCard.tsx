import { useState } from 'react';
import { UserCheck, UserX } from 'lucide-react';
import type { WorldItem } from '../data/worlds';

interface WorldCardProps {
  world: WorldItem;
  characterName?: string;
  isSelected: boolean;
  onSelect: (world: WorldItem) => void;
}

function AstralThroneFallbackArt() {
  return (
    <svg
      viewBox="0 0 400 220"
      className="h-full w-full object-cover"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="astralSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#080b16" />
          <stop offset="60%" stopColor="#0f1529" />
          <stop offset="100%" stopColor="#070911" />
        </linearGradient>
        <radialGradient id="astralMoon" cx="50%" cy="40%" r="45%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#f5d77f" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#d4af37" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="goldGate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7e29c" />
          <stop offset="100%" stopColor="#9c7a1c" />
        </linearGradient>
      </defs>
      <rect width="400" height="220" fill="url(#astralSky)" />
      <circle cx="200" cy="84" r="70" fill="url(#astralMoon)" />
      <circle cx="200" cy="84" r="21" fill="#ffffff" fillOpacity="0.9" />
      <circle cx="200" cy="84" r="40" fill="none" stroke="#d4af37" strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="200" cy="84" r="56" fill="none" stroke="#ffffff" strokeOpacity="0.2" strokeDasharray="3 5" strokeWidth="1" />
      <g fill="#ffffff" fillOpacity="0.7">
        <circle cx="52" cy="40" r="1.3" />
        <circle cx="114" cy="24" r="1" />
        <circle cx="310" cy="34" r="1.4" />
        <circle cx="356" cy="70" r="1.1" />
        <circle cx="76" cy="108" r="1" />
        <circle cx="332" cy="116" r="1.2" />
      </g>
      <path d="M0 176 Q105 152 200 166 T400 156 L400 220 L0 220 Z" fill="#090c18" />
      <path d="M135 174 L152 124 L166 132 L166 174 Z" fill="#13192e" stroke="#d4af37" strokeOpacity="0.4" strokeWidth="0.9" />
      <path d="M265 174 L248 124 L234 132 L234 174 Z" fill="#13192e" stroke="#d4af37" strokeOpacity="0.4" strokeWidth="0.9" />
      <path d="M174 174 L174 112 Q200 90 226 112 L226 174" fill="none" stroke="url(#goldGate)" strokeWidth="2.4" />
      <path d="M188 174 L188 126 Q200 112 212 126 L212 174" fill="#d4af37" fillOpacity="0.14" />
      <line x1="200" y1="102" x2="200" y2="174" stroke="#f5d77f" strokeOpacity="0.35" strokeWidth="1" />
    </svg>
  );
}

export function WorldCard({
  world,
  characterName,
  isSelected,
  onSelect,
}: WorldCardProps) {
  const [imageError, setImageError] = useState(false);
  const isComingSoon = world.status === 'coming_soon';
  const hasRegistered = Boolean(characterName && characterName.trim().length > 0);

  return (
    <button
      type="button"
      onClick={() => onSelect(world)}
      aria-pressed={isSelected}
      className={`group relative flex w-full min-w-0 flex-col overflow-hidden rounded-xl border text-right transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5d77f] ${
        isSelected
          ? 'border-[#f5d77f] bg-[#0a0d17]/92 shadow-[0_0_22px_rgba(212,175,55,0.28)]'
          : 'border-[#d4af37]/30 bg-[#070912]/82 hover:border-[#f5d77f]/70 hover:bg-[#0a0d17]/90'
      }`}
    >
      {/* Compact Artwork Header */}
      <div className="relative h-16 w-full overflow-hidden border-b border-[#d4af37]/20 bg-[#090c17] sm:h-20 [@media(orientation:landscape)_and_(max-height:520px)]:h-12 lg:h-28">
        {world.imageSrc && !imageError ? (
          <img
            src={world.imageSrc}
            alt={world.nameAr}
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
              isComingSoon ? 'opacity-65 saturate-75' : 'opacity-95'
            }`}
          />
        ) : (
          <div className={isComingSoon ? 'h-full w-full opacity-75' : 'h-full w-full'}>
            <AstralThroneFallbackArt />
          </div>
        )}

        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070912] via-[#070912]/25 to-transparent"
          aria-hidden="true"
        />

        <div className="pointer-events-none absolute top-1 right-2 text-[10px] font-semibold tracking-wide text-white/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          0{world.order}
        </div>

        {isComingSoon && (
          <div className="pointer-events-none absolute top-1 left-2 border-b border-[#f5d77f]/75 bg-[#05070d]/85 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide text-[#f5d77f]">
            قريباً
          </div>
        )}
      </div>

      {/* Compact Card Content */}
      <div className="flex flex-1 flex-col justify-between gap-1 p-2 sm:gap-1.5 sm:p-2.5 [@media(orientation:landscape)_and_(max-height:520px)]:p-1.5">
        <div className="space-y-0.5">
          <div className="flex items-baseline justify-between gap-1.5">
            <h2 className="truncate text-xs font-bold tracking-tight text-white transition-colors group-hover:text-[#f5d77f] sm:text-sm lg:text-base">
              {world.nameAr}
            </h2>
            {world.nameEn && (
              <span className="font-display-karins shrink-0 text-[9px] font-bold tracking-[0.14em] text-[#d4af37] sm:text-[10px]">
                {world.nameEn}
              </span>
            )}
          </div>

          <p className="line-clamp-1 text-[10.5px] leading-snug text-white/70 sm:line-clamp-2 sm:text-xs [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
            {world.description}
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[10px] sm:text-[11px]">
          {hasRegistered ? (
            <div className="flex min-w-0 items-center gap-1 font-medium text-[#f5d77f]">
              <UserCheck className="h-3 w-3 shrink-0 text-[#d4af37]" aria-hidden="true" />
              <span className="truncate">{characterName}</span>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-1 text-white/55">
              <UserX className="h-3 w-3 shrink-0 text-[#d4af37]/70" aria-hidden="true" />
              <span className="truncate">لم يتم التسجيل</span>
            </div>
          )}

          {isSelected && (
            <span className="shrink-0 font-semibold text-[#f5d77f]">مُختار</span>
          )}
        </div>
      </div>
    </button>
  );
}
