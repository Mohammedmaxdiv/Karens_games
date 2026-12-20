/**
 * Persists the active CharacterStudio-main collection & equipped VRM trait keys
 * in localStorage so reopening the customization studio restores the exact loadout.
 */
import {
  getDefaultEquippedKeys,
  type CsCollectionId,
  type CsTraitCategory,
} from '../data/characterStudioCatalog';

export interface SavedCharacterStudioState {
  collectionId: CsCollectionId;
  equippedByCol: Record<CsCollectionId, Partial<Record<CsTraitCategory, string>>>;
  tintByTrait: Partial<Record<CsTraitCategory, string>>;
  lastAnimationIndex: number;
}

const STORAGE_KEY = 'karins_cs_ui_state_v1';

export function createDefaultStudioState(): SavedCharacterStudioState {
  return {
    collectionId: 'anata_female',
    equippedByCol: {
      anata_female: getDefaultEquippedKeys('anata_female'),
      anata_male: getDefaultEquippedKeys('anata_male'),
      on1force: getDefaultEquippedKeys('on1force'),
    },
    tintByTrait: {},
    lastAnimationIndex: 1, // Idle
  };
}

export function loadSavedStudioState(): SavedCharacterStudioState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStudioState();
    const parsed = JSON.parse(raw) as Partial<SavedCharacterStudioState>;
    const defaults = createDefaultStudioState();
    const validCol: CsCollectionId =
      parsed.collectionId === 'anata_female' ||
      parsed.collectionId === 'anata_male' ||
      parsed.collectionId === 'on1force'
        ? parsed.collectionId
        : 'anata_female';

    return {
      collectionId: validCol,
      equippedByCol: {
        anata_female: {
          ...defaults.equippedByCol.anata_female,
          ...(parsed.equippedByCol?.anata_female ?? {}),
        },
        anata_male: {
          ...defaults.equippedByCol.anata_male,
          ...(parsed.equippedByCol?.anata_male ?? {}),
        },
        on1force: {
          ...defaults.equippedByCol.on1force,
          ...(parsed.equippedByCol?.on1force ?? {}),
        },
      },
      tintByTrait: parsed.tintByTrait ?? {},
      lastAnimationIndex:
        typeof parsed.lastAnimationIndex === 'number'
          ? parsed.lastAnimationIndex
          : 1,
    };
  } catch {
    return createDefaultStudioState();
  }
}

export function saveStudioState(state: SavedCharacterStudioState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
