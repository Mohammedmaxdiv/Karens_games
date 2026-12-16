import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Download,
  Play,
  Plus,
  Sparkles,
  User,
  UserCog,
} from 'lucide-react';
import { KARIN_CHARACTER_PRESETS } from '../data/karinCharacters';
import {
  activateKarinCharacter,
  createNewCustomCharacterTemplate,
  deleteCustomCharacter,
  getActiveKarinCharacter,
  loadAllKarinCharacters,
  type KarinCharacterConfig,
} from '../data/characterSystem';
import { CharacterStudioEditor, type EditorTab } from './CharacterStudioEditor';

interface KarinCharacterSelectPageProps {
  currentCharacterName?: string;
  initialOpenEditor?: boolean;
  onConfirmCharacter: (character: KarinCharacterConfig) => void;
  onEnterWorld: (character: KarinCharacterConfig) => void;
  onBack: () => void;
}

export function KarinCharacterSelectPage({
  currentCharacterName,
  initialOpenEditor = false,
  onConfirmCharacter,
  onEnterWorld,
  onBack,
}: KarinCharacterSelectPageProps) {
  const [characters, setCharacters] = useState<KarinCharacterConfig[]>(() =>
    loadAllKarinCharacters(),
  );
  const [activeCharacter, setActiveCharacter] = useState<KarinCharacterConfig>(() =>
    getActiveKarinCharacter(),
  );
  const [selectedCharacter, setSelectedCharacter] = useState<KarinCharacterConfig>(
    () => {
      const all = loadAllKarinCharacters();
      return (
        all.find((c) => c.id === getActiveKarinCharacter().id) ??
        all.find((c) => c.nameAr === currentCharacterName) ??
        all[0]
      );
    },
  );
  const [editorTarget, setEditorTarget] = useState<KarinCharacterConfig | null>(
    () => (initialOpenEditor ? getActiveKarinCharacter() : null),
  );
  const [editorInitialTab, setEditorInitialTab] =
    useState<EditorTab>('appearance');
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSelectCard = (character: KarinCharacterConfig) => {
    setSelectedCharacter(character);
    setStatusMessage(null);
  };

  const handleConfirm = () => {
    const { all, active } = activateKarinCharacter(selectedCharacter);
    setCharacters(all);
    setActiveCharacter(active);
    setSelectedCharacter(active);
    onConfirmCharacter(active);
    setStatusMessage(`تم اختيار واعتماد الشخصية: ${active.nameAr}`);
  };

  const handleEnterWorldNow = () => {
    const { all, active } = activateKarinCharacter(selectedCharacter);
    setCharacters(all);
    setActiveCharacter(active);
    onConfirmCharacter(active);
    onEnterWorld(active);
  };

  const handleSaveFromEditor = (saved: KarinCharacterConfig) => {
    const { all, active } = activateKarinCharacter(saved);
    setCharacters(all);
    setActiveCharacter(active);
    setSelectedCharacter(active);
    onConfirmCharacter(active);
  };

  const handleEnterWorldFromEditor = (saved: KarinCharacterConfig) => {
    const { all, active } = activateKarinCharacter(saved);
    setCharacters(all);
    setActiveCharacter(active);
    setSelectedCharacter(active);
    onConfirmCharacter(active);
    setEditorTarget(null);
    onEnterWorld(active);
  };

  const handleDeleteFromEditor = (id: string) => {
    const nextList = deleteCustomCharacter(id);
    const nextActive = getActiveKarinCharacter();
    setCharacters(nextList);
    setActiveCharacter(nextActive);
    setSelectedCharacter(nextActive);
    onConfirmCharacter(nextActive);
    setEditorTarget(null);
    setStatusMessage('تم حذف الشخصية المخصصة.');
  };

  if (editorTarget) {
    return (
      <CharacterStudioEditor
        initialCharacter={editorTarget}
        initialTab={editorInitialTab}
        onSaveAndActivate={handleSaveFromEditor}
        onEnterWorldWithCharacter={handleEnterWorldFromEditor}
        onAssetPackInstalled={() => setCharacters(loadAllKarinCharacters())}
        onDeleteCharacter={handleDeleteFromEditor}
        onBack={() => {
          setCharacters(loadAllKarinCharacters());
          setEditorTarget(null);
        }}
      />
    );
  }

  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="my-auto flex flex-col gap-6 py-2"
    >
      {/* Top action bar inside KARIN character selection page */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d4af37]/25 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#d4af37]">
            <span>عالم كارين</span>
            <span aria-hidden="true">·</span>
            <span className="font-display-karins tracking-[0.16em]">KARIN</span>
          </div>
          <h2 className="text-xl font-bold text-white sm:text-2xl">
            اختر تصميم شخصيتك أو خصّصها ثلاثياً
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditorInitialTab('assets');
              setEditorTarget({ ...selectedCharacter });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/55 bg-[#12182b]/90 px-3.5 py-2 text-xs font-bold text-[#f5d77f] transition-colors hover:border-[#f5d77f] hover:bg-[#192340] sm:text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>أصول الاستوديو</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditorInitialTab('identity');
              setEditorTarget(createNewCustomCharacterTemplate(selectedCharacter));
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/50 bg-[#0b1020]/90 px-3.5 py-2 text-xs font-bold text-[#f5d77f] transition-colors hover:border-[#f5d77f] hover:bg-[#131b32] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إنشاء شخصية جديدة</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d4af37]/45 bg-[#070912]/80 px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:border-[#f5d77f] hover:text-[#f5d77f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5d77f] whitespace-nowrap shrink-0"
          >
            <ArrowRight className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <span>رجوع إلى العوالم</span>
          </button>
        </div>
      </div>

      {/* Character Presets + Custom Saved Characters Grid */}
      <section
        aria-label="تصاميم الشخصيات في عالم كارين"
        className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {characters.map((character) => {
          const isSelected = selectedCharacter.id === character.id;
          const isSavedActive =
            activeCharacter.id === character.id ||
            currentCharacterName === character.nameAr;
          const presetMeta = KARIN_CHARACTER_PRESETS.find(
            (p) => p.id === character.id,
          );
          const imageSrc = presetMeta?.imageSrc;
          const hasImageError = Boolean(imageErrors[character.id]);

          return (
            <button
              key={character.id}
              type="button"
              onClick={() => handleSelectCard(character)}
              aria-pressed={isSelected}
              className={`group flex flex-col overflow-hidden rounded-xl border text-right transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5d77f] ${
                isSelected
                  ? 'border-[#f5d77f] bg-[#0a0d17]/92 shadow-[0_0_28px_rgba(212,175,55,0.28)] -translate-y-0.5'
                  : 'border-[#d4af37]/30 bg-[#070912]/80 hover:border-[#f5d77f]/70 hover:bg-[#0a0d17]/88 hover:-translate-y-0.5'
              }`}
            >
              {/* Portrait or Custom Character Visual Card */}
              <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-[#d4af37]/20 bg-[#090c17]">
                {imageSrc && !hasImageError ? (
                  <img
                    src={imageSrc}
                    alt={character.nameAr}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImageErrors((prev) => ({
                        ...prev,
                        [character.id]: true,
                      }))
                    }
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="flex h-full w-full flex-col items-center justify-center gap-3 p-4"
                    style={{
                      background: `radial-gradient(circle at 50% 35%, ${character.outfitPrimaryColor} 0%, #090d1a 75%)`,
                    }}
                  >
                    <div
                      className="flex h-20 w-20 items-center justify-center rounded-full border-2 shadow-lg"
                      style={{
                        borderColor: character.accentColor,
                        backgroundColor: character.outfitSecondaryColor,
                      }}
                    >
                      <User
                        className="h-10 w-10"
                        style={{ color: character.eyeColor }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[
                        character.hairColor,
                        character.outfitPrimaryColor,
                        character.accentColor,
                        character.eyeColor,
                      ].map((hex, i) => (
                        <span
                          key={`${hex}_${i}`}
                          className="h-3.5 w-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-bold text-white/85">
                      {character.customModelName ? character.customModelName : 'شخصية مخصصة 3D'}
                    </span>
                  </div>
                )}

                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070912] via-[#070912]/20 to-transparent"
                  aria-hidden="true"
                />

                {isSavedActive && (
                  <div className="pointer-events-none absolute top-3 left-3 border-b border-[#f5d77f]/75 bg-[#05070d]/85 px-2.5 py-0.5 text-xs font-bold text-[#f5d77f]">
                    الشخصية المسجلة
                  </div>
                )}
              </div>

              {/* Character Info */}
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold text-white transition-colors group-hover:text-[#f5d77f]">
                      {character.nameAr}
                    </h3>
                    {character.roleAr && (
                      <span className="text-xs font-medium text-[#d4af37]">
                        {character.roleAr}
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-white/75">
                    {character.description}
                  </p>
                </div>

                {/* Subtle indicator for selection status */}
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                  <span className="text-white/50 text-[11px]">
                    {character.isCustom ? 'مخصّصة 3D' : 'تصميم جاهز 3D'}
                  </span>
                  {isSelected ? (
                    <span className="font-semibold text-[#f5d77f] flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-[#d4af37]" aria-hidden="true" />
                      مُختارة
                    </span>
                  ) : (
                    <span className="text-white/40 group-hover:text-white/70">
                      اضغط للاختيار
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Bottom Action Bar: Customize in 3D Studio, Confirm, or Enter 3D KARIN World */}
      <section className="flex flex-col items-center justify-between gap-4 rounded-xl border border-[#d4af37]/30 bg-[#070912]/85 p-4 sm:flex-row">
        <div className="text-center sm:text-right">
          <p className="text-sm font-medium text-white">
            الشخصية المحددة:{' '}
            <span className="font-bold text-[#f5d77f]">
              {selectedCharacter.nameAr}
            </span>
            {selectedCharacter.roleAr && (
              <>
                <span className="text-white/55"> · </span>
                <span className="text-xs text-white/75">
                  {selectedCharacter.roleAr}
                </span>
              </>
            )}
          </p>

          {statusMessage ? (
            <p className="mt-1 text-xs font-medium text-[#f5d77f]">
              {statusMessage}
            </p>
          ) : (
            <p className="mt-1 text-xs text-white/60">
              يمكنك تعديل تفاصيل الشخصية في المحرر ثلاثي الأبعاد أو فتح مساحة حرة لتجربتها.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditorInitialTab('appearance');
              setEditorTarget({ ...selectedCharacter });
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d4af37]/60 bg-transparent px-4 py-2.5 text-sm font-bold text-white transition-colors duration-200 hover:border-[#f5d77f] hover:bg-[#d4af37]/10 hover:text-[#f5d77f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5d77f] whitespace-nowrap shrink-0"
          >
            <UserCog className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <span>تخصيص شخصية</span>
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-2 rounded-lg border border-[#f5d77f]/65 bg-[#101628] px-4 py-2.5 text-sm font-bold text-[#f5d77f] transition-colors hover:bg-[#17203a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5d77f] whitespace-nowrap shrink-0"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>اختيار الشخصية</span>
          </button>

          <button
            type="button"
            onClick={handleEnterWorldNow}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-[#f5d77f] to-[#c99b26] px-5 py-2.5 text-sm font-extrabold text-[#05070d] shadow-[0_0_20px_rgba(212,175,55,0.28)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>تجربة الشخصية</span>
          </button>
        </div>
      </section>
    </motion.main>
  );
}
