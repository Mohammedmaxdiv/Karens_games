import type { ReactNode } from 'react';
import type { KarinCharacterConfig } from '../data/characterSystem';

interface ThumbProps {
  kind: string;
  accent?: string;
  secondary?: string;
}

interface PortraitProps {
  character: KarinCharacterConfig;
  sizeClass?: string;
}

/**
 * Illustrated stylized anime bust portrait for preset/roster cards
 * mirroring the look of KARIN Studio character selection thumbnails.
 */
export function CharacterPortraitAvatar({
  character,
  sizeClass = 'h-14 w-12',
}: PortraitProps): ReactNode {
  const hair = character.hairColor || '#1b2234';
  const hi = character.hairHighlightColor || character.accentColor || '#8b5cf6';
  const skin = character.skinColor || '#f3cfb6';
  const eye = character.eyeColor || '#56ccf2';
  const cloth = character.outfitPrimaryColor || '#1f2342';
  const accent = character.accentColor || '#f5c542';
  const isLongHair =
    character.hairStyle === 'flowing' ||
    character.hairStyle === 'twin_tails' ||
    character.hairStyle === 'royal_braid' ||
    character.hairStyle === 'ponytail';

  const hat = character.headwear;
  const glasses = character.eyewear;
  const outer = character.outfitSecondaryColor || cloth;

  return (
    <svg
      viewBox="0 0 64 76"
      className={sizeClass}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bg-${character.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2e2363" />
          <stop offset="100%" stopColor="#120f2b" />
        </linearGradient>
      </defs>
      <rect width="64" height="76" rx="10" fill={`url(#bg-${character.id})`} />

      {/* Back Halo */}
      {hat === 'halo_crown' && (
        <ellipse cx="32" cy="11" rx="15" ry="4" stroke={eye} strokeWidth="2.2" />
      )}

      {/* Back Hair Volume */}
      {isLongHair && (
        <path
          d="M15 26c0-11 7-17 17-17s17 6 17 17l4 32H11l4-32z"
          fill={hair}
          stroke={hi}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
      )}

      {/* Shoulders & Layered Collar / Jacket */}
      <path
        d="M10 76c1-13 9-20 22-20s21 7 22 20H10z"
        fill={outer}
        stroke={accent}
        strokeOpacity="0.65"
        strokeWidth="1.4"
      />
      <path d="M22 56l10 14 10-14H22z" fill={cloth} />
      <path d="M24 56l8 11 8-11" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />

      {/* Neck & Face */}
      <rect x="27" y="45" width="10" height="12" rx="4" fill={skin} />
      <path
        d="M18 28c0-9 6-14 14-14s14 5 14 14c0 11-5.5 20-14 22-8.5-2-14-11-14-22z"
        fill={skin}
      />

      {/* Luminous Anime Eyes */}
      <ellipse cx="25.5" cy="34" rx="3.4" ry="4" fill="#fff" />
      <ellipse cx="38.5" cy="34" rx="3.4" ry="4" fill="#fff" />
      <ellipse cx="25.8" cy="34.2" rx="2.3" ry="3.1" fill={eye} />
      <ellipse cx="38.2" cy="34.2" rx="2.3" ry="3.1" fill={eye} />
      <circle cx="24.8" cy="32.8" r="1" fill="#fff" />
      <circle cx="37.2" cy="32.8" r="1" fill="#fff" />
      <path d="M21.5 30.5q4-2.5 7.5-.5" stroke="#0d1020" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M35 30q3.5-2 7.5.5" stroke="#0d1020" strokeWidth="1.8" strokeLinecap="round" />

      {/* Glasses / Visor */}
      {glasses === 'round_glasses' && (
        <g stroke={accent} strokeWidth="1.2">
          <circle cx="25.5" cy="34" r="5" fill="#9bd5ff" fillOpacity="0.2" />
          <circle cx="38.5" cy="34" r="5" fill="#9bd5ff" fillOpacity="0.2" />
          <path d="M30.5 34h3" />
        </g>
      )}
      {glasses === 'visor_mask' && (
        <rect x="19" y="30" width="26" height="7" rx="3" fill={eye} fillOpacity="0.7" />
      )}

      {/* Delicate Mouth */}
      <path d="M29.5 43.2q2.5 1.8 5 0" stroke="#8a4b44" strokeWidth="1.5" strokeLinecap="round" />

      {/* Front Crown Hair & Parted Bangs */}
      <path
        d="M15 29c0-11 7-18 17-18s17 7 17 18c-3-4-6-6-9-4l-4 6-4-5-5 5-4-6c-3-1-6 1-8 4z"
        fill={hair}
      />
      <path
        d="M21 17c5-3 15-3 22 0"
        stroke={hi}
        strokeOpacity="0.6"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Headwear Overlays */}
      {hat === 'wizard_hat' && (
        <g>
          <ellipse cx="32" cy="18" rx="24" ry="4.5" fill={outer} stroke={accent} strokeWidth="1.1" />
          <path d="M20 17L32 2l12 15H20z" fill={outer} />
          <path d="M21 16h22" stroke={accent} strokeWidth="2.2" />
        </g>
      )}
      {hat === 'hunter_cap' && (
        <g>
          <path d="M16 20c1-8 7-12 16-12s15 4 16 12H16z" fill={cloth} />
          <path d="M15 20h34" stroke="#181a24" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {hat === 'beret_hat' && (
        <ellipse cx="34" cy="14" rx="17" ry="6" fill={outer} stroke={accent} strokeWidth="1.1" />
      )}
      {hat === 'royal_tiara' && (
        <path d="M22 18l4-5 6 3 6-3 4 5" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {hat === 'oni_horns' && (
        <g fill={accent}>
          <path d="M22 16l-4-9 7 7z" />
          <path d="M42 16l4-9-7 7z" />
        </g>
      )}
    </svg>
  );
}

/**
 * Crisp bespoke vector thumbnails for every customization item in KARIN Studio
 * so users browse silhouettes visually instead of plain text-only lists.
 */
export function StudioOptionThumbnail({
  kind,
  accent = '#f5c542',
  secondary = '#56ccf2',
}: ThumbProps): ReactNode {
  const stroke = '#ece9ff';

  switch (kind) {
    // --- Hair Silhouettes ---
    case 'hair_spiky':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path d="M12 27c0-9 5-16 12-16s12 7 12 16" fill={accent} fillOpacity="0.22" stroke={stroke} strokeWidth="2" />
          <path d="M10 22l5-10 4 4 5-9 5 9 4-4 5 10" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="28" r="8" stroke={stroke} strokeWidth="1.6" strokeOpacity="0.65" />
        </svg>
      );
    case 'hair_flowing':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path d="M13 18c0-6 5-10 11-10s11 4 11 10l3 21H10l3-21z" fill={accent} fillOpacity="0.22" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="22" r="6.5" stroke={accent} strokeWidth="1.8" />
        </svg>
      );
    case 'hair_ponytail':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <circle cx="21" cy="23" r="8" stroke={stroke} strokeWidth="2" />
          <path d="M28 16c6 0 10 6 8 18-3-3-5-6-6-11" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'hair_bob':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path d="M13 24c0-8 5-13 11-13s11 5 11 13c0 5-2 7-4 8H17c-2-1-4-3-4-8z" fill={accent} fillOpacity="0.22" stroke={stroke} strokeWidth="2" />
          <path d="M18 22h12" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'hair_crowned':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path d="M14 17l4-6 6 4 6-4 4 6" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="27" r="8.5" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'hair_twin_tails':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <circle cx="24" cy="21" r="7" stroke={stroke} strokeWidth="2" />
          <path d="M16 17c-5 2-7 10-5 20M32 17c5 2 7 10 5 20" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'hair_samurai_knot':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path d="M21 13l3-6 4 4-3 5" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="20" y="13" width="8" height="3" rx="1" fill={accent} />
          <circle cx="24" cy="26" r="8.5" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'hair_wolf_cut':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path d="M13 21c0-7 5-12 11-12s11 5 11 12l4 13-6-2-2 5H17l-2-5-6 2 4-13z" fill={accent} fillOpacity="0.2" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
    case 'hair_royal_braid':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <circle cx="24" cy="17" r="7" stroke={stroke} strokeWidth="2" />
          <circle cx="24" cy="27" r="2.6" fill={accent} />
          <circle cx="24" cy="33" r="2.3" fill={accent} />
          <path d="M24 36v5" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    // --- Face & Eyes ---
    case 'face_oval':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M14 19c0-6 4-10 10-10s10 4 10 10c0 9-4.5 17-10 19-5.5-2-10-10-10-19z" stroke={stroke} strokeWidth="2" fill={accent} fillOpacity="0.14" />
        </svg>
      );
    case 'face_soft':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M13 21c0-7 5-11 11-11s11 4 11 11c0 8.5-4.5 14.5-11 16-6.5-1.5-11-7.5-11-16z" stroke={accent} strokeWidth="2" fill={accent} fillOpacity="0.16" />
        </svg>
      );
    case 'face_sharp':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M14 18c0-5 4-9 10-9s10 4 10 9l-2 10-8 10-8-10-2-10z" stroke={secondary} strokeWidth="2" fill={secondary} fillOpacity="0.16" />
        </svg>
      );
    case 'eye_determined':
    case 'eye_sharp':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M9 22c6-6 20-7 30-2-4 7-18 9-30 2z" fill={secondary} fillOpacity="0.22" stroke={stroke} strokeWidth="2" />
          <circle cx="24" cy="23" r="5" fill={accent} />
          <circle cx="22" cy="21" r="1.6" fill="#fff" />
        </svg>
      );
    case 'eye_gentle':
    case 'eye_mystic':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <ellipse cx="24" cy="24" rx="13" ry="8.5" fill={secondary} fillOpacity="0.2" stroke={stroke} strokeWidth="2" />
          <circle cx="24" cy="24" r="5.5" fill={secondary} />
          <circle cx="21.5" cy="21.5" r="2" fill="#fff" />
        </svg>
      );

    // --- Clothing Pieces ---
    case 'top_tunic':
    case 'top_shirt':
    case 'top_combat_vest':
    case 'top_mage_bodice':
    case 'top_cyber_inner':
    case 'top_kimono_top':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path
            d="M15 11l5 3h8l5-3 7 7-4 6-3-2v15H15V22l-3 2-4-6 7-7z"
            fill={accent}
            fillOpacity="0.22"
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {kind === 'top_kimono_top' && (
            <path d="M20 14l8 12M28 14l-5 8" stroke={accent} strokeWidth="1.8" />
          )}
          {kind === 'top_combat_vest' && (
            <rect x="19" y="18" width="10" height="10" rx="1.5" stroke={accent} strokeWidth="1.8" />
          )}
        </svg>
      );

    case 'bottom_trousers':
    case 'bottom_cargo_pants':
    case 'bottom_armored_greaves':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path
            d="M15 10h18l2 28h-8l-3-16-3 16h-8l2-28z"
            fill={secondary}
            fillOpacity="0.2"
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {kind === 'bottom_armored_greaves' && (
            <path d="M15 24h6M27 24h6" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          )}
        </svg>
      );

    case 'bottom_pleated_skirt':
    case 'bottom_scholar_skirt':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path
            d="M17 12h14l7 23H10l7-23z"
            fill={accent}
            fillOpacity="0.22"
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M21 15l-2 20M24 15v20M27 15l2 20" stroke={accent} strokeWidth="1.4" />
        </svg>
      );

    case 'bottom_royal_dress':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path
            d="M18 10h12l-1 10 11 19H8l11-19-1-10z"
            fill="#1f2a60"
            fillOpacity="0.72"
            stroke={stroke}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M18 20h12l3 3H15l3-3z" fill={accent} />
          <path d="M12 36h24" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'outer_none':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="11" stroke={stroke} strokeOpacity="0.5" strokeWidth="1.8" />
          <path d="M16 32L32 16" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'outer_tactical_coat':
    case 'outer_long_coat':
    case 'outer_shoulder_cape':
    case 'outer_shogun_haori':
    case 'outer_cropped_jacket':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
          <path
            d="M14 10l5 4h10l5-4 6 8-4 5v16h-9l-3-12-3 12h-9V23l-4-5 6-8z"
            fill={accent}
            fillOpacity="0.24"
            stroke={stroke}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M24 14v14" stroke={accent} strokeWidth="1.8" strokeDasharray="3 2" />
        </svg>
      );

    case 'shoe_combat_boots':
    case 'shoe_armored_boots':
    case 'shoe_tech_sneakers':
    case 'shoe_tall_boots':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <path
            d="M15 13h10v14l9 4c2 1 3 3 3 5H13V13h2z"
            fill={accent}
            fillOpacity="0.22"
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M13 33h24" stroke={accent} strokeWidth="2.2" />
        </svg>
      );

    // --- Accessories & Gear ---
    case 'eye_acc_round_glasses':
    case 'eye_acc_tactical_glasses':
    case 'eye_acc_visor_mask':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <circle cx="16" cy="24" r="6" stroke={accent} strokeWidth="2" fill={secondary} fillOpacity="0.25" />
          <circle cx="32" cy="24" r="6" stroke={accent} strokeWidth="2" fill={secondary} fillOpacity="0.25" />
          <path d="M22 24h4" stroke={stroke} strokeWidth="2" />
        </svg>
      );

    case 'hat_wizard_hat':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M13 31L24 9l11 22H13z" fill={accent} fillOpacity="0.24" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M6 31h36" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'hat_beret_hat':
    case 'hat_hunter_cap':
    case 'hat_halo_crown':
    case 'hat_oni_horns':
    case 'hat_royal_tiara':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M10 28c2-9 7-13 14-13s12 4 14 13H10z" fill={accent} fillOpacity="0.24" stroke={stroke} strokeWidth="2" />
          <path d="M8 28h32" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'waist_belt_pouches':
    case 'waist_ornate_obi':
    case 'waist_knight_tassets':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <rect x="8" y="19" width="32" height="10" rx="3" fill={accent} fillOpacity="0.2" stroke={stroke} strokeWidth="2" />
          <rect x="20" y="17" width="8" height="14" rx="2" stroke={accent} strokeWidth="2" />
        </svg>
      );

    // --- Animation Poses ---
    case 'anim_idle':
    case 'anim_walk':
    case 'anim_run':
    case 'anim_jump':
    case 'anim_land':
    case 'anim_sit':
    case 'anim_crouch':
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <circle cx="24" cy="12" r="4" stroke={accent} strokeWidth="2" />
          {kind === 'anim_run' ? (
            <path d="M24 16l3 10m-3-10l-8 5m11 5l7 10m-7-10l-8 8" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          ) : kind === 'anim_jump' ? (
            <path d="M24 16v9m0-9l-9-5m9 5l9-5m-9 14l-6 9m6-9l6 9" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          ) : kind === 'anim_sit' ? (
            <path d="M24 16v10m0-8l7 4m-7 4h9l2 10" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          ) : kind === 'anim_crouch' ? (
            <path d="M24 17l-2 9m2-9l7 5m-9 4l7 5-4 6" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path d="M24 16v12m0-9l-7 5m7-5l7 5m-7 4l-4 11m4-11l4 11" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          )}
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
          <polygon
            points="24,8 29,18 40,20 32,27 34,38 24,33 14,38 16,27 8,20 19,18"
            fill={accent}
            fillOpacity="0.22"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
