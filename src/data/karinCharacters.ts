export interface KarinCharacterPreset {
  id: string;
  nameAr: string;
  roleAr?: string;
  description: string;
  imageSrc: string;
  customAttributes?: Record<string, unknown>;
}

// All old static preset characters and missing portrait images were removed
// per user request. Characters are created/customized live in the Studio.
export const KARIN_CHARACTER_PRESETS: KarinCharacterPreset[] = [];
