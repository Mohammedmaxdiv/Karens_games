import type { WardrobeCategory } from '../data/karinWardrobeCatalog';

interface WardrobeItemThumbnailProps {
  category: WardrobeCategory;
  itemId: string;
  primary: string;
  secondary?: string;
  accent?: string;
}

/**
 * Compact crisp 2D garment/hair/shoe silhouette thumbnail tinted with the item's
 * real palette so browsing the 158-item wardrobe shows recognizable designs.
 */
export function WardrobeItemThumbnail({
  category,
  itemId,
  primary,
  secondary,
  accent,
}: WardrobeItemThumbnailProps) {
  const sec = secondary || primary;
  const acc = accent || '#08eaa0';
  const idLower = itemId.toLowerCase();

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/15 bg-[#050c0f]">
      <svg viewBox="0 0 40 40" className="h-8 w-8" fill="none" aria-hidden="true">
        {category === 'tops' && (
          <>
            {idLower.includes('hoodie') ? (
              <>
                <path
                  d="M12 12Q20 5 28 12L35 19L30 23L27 19V34H13V19L10 23L5 19L12 12Z"
                  fill={primary}
                  stroke="#ffffff"
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                />
                <path d="M16 11Q20 15 24 11" stroke={sec} strokeWidth="2" strokeLinecap="round" />
                <path d="M16 25H24L25 31H15L16 25Z" fill={sec} fillOpacity="0.55" />
                <line x1="18" y1="13" x2="18" y2="20" stroke={acc} strokeWidth="1.1" />
                <line x1="22" y1="13" x2="22" y2="20" stroke={acc} strokeWidth="1.1" />
              </>
            ) : idLower.includes('jacket') || idLower.includes('coat') ? (
              <>
                <path
                  d="M11 9L20 7L29 9L36 18L31 22L28 18V35H12V18L9 22L4 18L11 9Z"
                  fill={primary}
                  stroke="#ffffff"
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                />
                <rect x="17" y="9" width="6" height="26" fill={sec} fillOpacity="0.7" />
                <line x1="20" y1="9" x2="20" y2="35" stroke={acc} strokeWidth="1.2" />
                <path d="M13 18H16M24 18H27" stroke={acc} strokeWidth="1.2" />
              </>
            ) : (
              <>
                <path
                  d="M12 9Q20 13 28 9L35 16L30 21L27 18V34H13V18L10 21L5 16L12 9Z"
                  fill={primary}
                  stroke="#ffffff"
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                />
                <path d="M15 20L20 26L25 20L20 17L15 20Z" fill={sec} fillOpacity="0.75" />
                <circle cx="20" cy="21" r="1.5" fill={acc} />
              </>
            )}
          </>
        )}

        {category === 'bottoms' && (
          <>
            {idLower.includes('skirt') || idLower.includes('dress') ? (
              <>
                <path
                  d="M13 9H27L32 33H8L13 9Z"
                  fill={primary}
                  stroke="#ffffff"
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                />
                <path d="M16 10L13 33M20 10V33M24 10L27 33" stroke={sec} strokeWidth="1.2" strokeOpacity="0.7" />
                <rect x="12.5" y="9" width="15" height="3.5" fill={acc} fillOpacity="0.7" />
              </>
            ) : (
              <>
                <path
                  d="M11 7H29L30 34H22L20 19L18 34H10L11 7Z"
                  fill={primary}
                  stroke="#ffffff"
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                />
                <rect x="11" y="7" width="18" height="3.5" fill={sec} />
                {(idLower.includes('cargo') || idLower.includes('zip') || idLower.includes('tech')) && (
                  <>
                    <rect x="10.5" y="16" width="4.5" height="6" rx="1" fill={sec} stroke={acc} strokeWidth="0.7" />
                    <rect x="25" y="16" width="4.5" height="6" rx="1" fill={sec} stroke={acc} strokeWidth="0.7" />
                    <line x1="15" y1="25" x2="11" y2="25" stroke={acc} strokeWidth="1" />
                    <line x1="25" y1="25" x2="29" y2="25" stroke={acc} strokeWidth="1" />
                  </>
                )}
              </>
            )}
          </>
        )}

        {category === 'shoes' && (
          <>
            <path
              d="M6 25V16L13 13L21 20L33 22Q36 23 35 28H6V25Z"
              fill={primary}
              stroke="#ffffff"
              strokeOpacity="0.3"
              strokeWidth="1.2"
            />
            <rect x="6" y="27" width="29" height="4" rx="1.5" fill={sec} />
            <path d="M13 16L19 21" stroke={acc} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="17" y1="18" x2="19" y2="16" stroke="#fff" strokeWidth="1.1" />
          </>
        )}

        {category === 'hairstyles' && (
          <>
            <path
              d="M10 21C10 11 14 6 20 6C26 6 30 11 30 21L33 34C29 33 27 29 27 24C25 18 22 15 20 15C18 15 15 18 13 24C13 29 11 33 7 34L10 21Z"
              fill={primary}
              stroke="#ffffff"
              strokeOpacity="0.25"
              strokeWidth="1"
            />
            <path
              d="M13 13Q20 9 27 13"
              stroke={sec === primary ? acc : sec}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeOpacity="0.7"
            />
            <ellipse cx="20" cy="24" rx="5.5" ry="6.5" fill="#e9c8ae" />
          </>
        )}

        {category === 'hats' && (
          <>
            {idLower.includes('crown') || idLower.includes('tiara') ? (
              <path
                d="M7 27L9 14L15 20L20 11L25 20L31 14L33 27H7Z"
                fill={primary}
                stroke={acc}
                strokeWidth="1.2"
              />
            ) : (
              <>
                <path
                  d="M9 24C9 15 14 11 20 11C26 11 31 15 31 24H9Z"
                  fill={primary}
                  stroke="#ffffff"
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                />
                <ellipse cx="20" cy="25" rx="14" ry="3.2" fill={sec} />
                <rect x="9.5" y="21" width="21" height="2.4" fill={acc} />
              </>
            )}
          </>
        )}

        {category === 'accessories' && (
          <>
            {idLower.includes('scarf') ? (
              <>
                <ellipse cx="20" cy="14" rx="11" ry="4.5" fill={primary} stroke="#fff" strokeOpacity="0.25" strokeWidth="1" />
                <path d="M22 17L27 34H21L18 18Z" fill={primary} stroke={sec} strokeWidth="0.9" />
                <path d="M13 17L10 30H15L17 18Z" fill={sec} />
              </>
            ) : idLower.includes('glass') || idLower.includes('visor') ? (
              <>
                <rect x="6" y="16" width="12" height="8" rx="3" fill={sec} fillOpacity="0.35" stroke={primary} strokeWidth="1.8" />
                <rect x="22" y="16" width="12" height="8" rx="3" fill={sec} fillOpacity="0.35" stroke={primary} strokeWidth="1.8" />
                <line x1="18" y1="20" x2="22" y2="20" stroke={acc} strokeWidth="1.8" />
              </>
            ) : (
              <>
                <polygon
                  points="20,7 31,20 20,33 9,20"
                  fill={primary}
                  stroke={acc}
                  strokeWidth="1.4"
                />
                <polygon points="20,13 25,20 20,27 15,20" fill={sec} fillOpacity="0.85" />
              </>
            )}
          </>
        )}
      </svg>
    </div>
  );
}
