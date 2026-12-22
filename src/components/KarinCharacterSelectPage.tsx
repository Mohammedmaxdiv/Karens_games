import { lazy, Suspense, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Loader2,
  Play,
  Plus,
  Sparkles,
  UserCog,
} from 'lucide-react';
import {
  activateKarinCharacter,
  createNewCustomCharacterTemplate,
  deleteCustomCharacter,
  getActiveKarinCharacter,
  loadAllKarinCharacters,
  saveCharacterConfig,
  type KarinCharacterConfig,
} from '../data/characterSystem';
import {
  findWardrobeItem,
  WARDROBE_COUNTS,
} from '../data/karinWardrobeCatalog';
import type { EditorTab } from './CharacterStudioEditor';
import { MiniStudioViewport } from './MiniStudioViewport';
import { StudioErrorBoundary } from './StudioErrorBoundary';

const CharacterStudioEditor = lazy(() =>
  import('./CharacterStudioEditor').then((m) => ({
    default: m.CharacterStudioEditor,
  })),
);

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
    useState<EditorTab>('character');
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
      <StudioErrorBoundary
        fallbackTitle="تعذّر تحميل استوديو كارين"
        onBack={() => {
          setCharacters(loadAllKarinCharacters());
          setEditorTarget(null);
        }}
      >
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050b0e] text-xs font-bold text-[#08eaa0]">
              <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
              <span>جارٍ فتح الاستوديو...</span>
            </div>
          }
        >
          <CharacterStudioEditor
            initialCharacter={editorTarget}
            initialTab={editorInitialTab}
            onSaveAndActivate={handleSaveFromEditor}
            onEnterWorldWithCharacter={handleEnterWorldFromEditor}
            onAssetPackInstalled={() => setCharacters(loadAllKarinCharacters())}
            onDeleteCharacter={handleDeleteFromEditor}
            onBack={() => {
              const all = loadAllKarinCharacters();
              setCharacters(all);
              const nextActive = getActiveKarinCharacter();
              setActiveCharacter(nextActive);
              const updatedSelected =
                all.find((c) => c.id === editorTarget.id) ??
                all.find((c) => c.id === nextActive.id) ??
                all[0];
              if (updatedSelected) setSelectedCharacter(updatedSelected);
              setEditorTarget(null);
            }}
          />
        </Suspense>
      </StudioErrorBoundary>
    );
  }

  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="my-auto flex flex-col gap-5 py-2"
    >
      {/* Top action bar inside KARIN character screen */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#08eaa0]/25 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#08eaa0]">
            <span>استوديو كارين</span>
            <span aria-hidden="true">·</span>
            <span className="font-display-karins tracking-[0.14em]">
              KARIN STUDIO
            </span>
          </div>
          <h2 className="text-xl font-bold text-white sm:text-2xl">
            شخصيتك المباشرة داخل الاستوديو ({WARDROBE_COUNTS.total} قطعة)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              // Ensure the currently existing starter/selected character is persisted before creating a new one
              saveCharacterConfig(selectedCharacter);
              const newTemplate = createNewCustomCharacterTemplate(selectedCharacter);
              const all = saveCharacterConfig(newTemplate);
              setCharacters(all);
              setSelectedCharacter(newTemplate);
              setEditorInitialTab('character');
              setEditorTarget(newTemplate);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#08eaa0]/55 bg-[#071a15] px-3.5 py-2 text-xs font-bold text-[#08eaa0] transition-colors hover:border-[#08eaa0] hover:bg-[#0d2a22] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إنشاء شخصية جديدة</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#050b0e]/90 px-4 py-2 text-sm font-medium text-white transition-colors hover:border-[#08eaa0] hover:text-[#08eaa0] whitespace-nowrap shrink-0"
          >
            <ArrowRight className="h-4 w-4 text-[#08eaa0]" aria-hidden="true" />
            <span>رجوع إلى العوالم</span>
          </button>
        </div>
      </div>

      {/* Live Cloned Mini-Studio Character Cards (no fake preset portraits!) */}
      <section
        aria-label="الشخصيات داخل استوديو كارين"
        className={`grid gap-5 ${
          characters.length === 1
            ? 'mx-auto w-full max-w-md grid-cols-1'
            : characters.length === 2
              ? 'mx-auto w-full max-w-3xl grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {characters.map((character, idx) => {
          const isSelected = selectedCharacter.id === character.id;
          const isSavedActive =
            activeCharacter.id === character.id ||
            currentCharacterName === character.nameAr;
          const w = character.wardrobe;
          const topName = w ? findWardrobeItem('tops', w.topId)?.nameAr : undefined;
          const shoeName = w ? findWardrobeItem('shoes', w.shoeId)?.nameAr : undefined;
          const hairName = w ? findWardrobeItem('hairstyles', w.hairId)?.nameAr : undefined;
          // Mount live 3D mini studio for active/first cards to keep WebGL context budget lean
          const mountLive = idx < 3;

          return (
            <div
              key={character.id}
              role="button"
              tabIndex={0}
              onClick={() => handleSelectCard(character)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectCard(character);
                }
              }}
              aria-pressed={isSelected}
              className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border text-right transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08eaa0] ${
                isSelected
                  ? 'border-[#08eaa0] bg-[#050b0e]/95 shadow-[0_0_28px_rgba(8,234,160,0.22)]'
                  : 'border-[#253b40] bg-[#050b0e]/85 hover:border-[#08eaa0]/65'
              }`}
            >
              {/* Cloned Live 3D Studio Viewport replacing the old static image */}
              <div className="relative h-[300px] w-full overflow-hidden border-b border-[#08eaa0]/20 bg-[#071015] sm:h-[315px]">
                {mountLive ? (
                  <MiniStudioViewport
                    character={character}
                    active={isSelected}
                    interactive
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#071015] text-xs text-white/60">
                    افتح الشخصية في الاستوديو للمعاينة
                  </div>
                )}

                <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-1.5 rounded border border-[#08eaa0]/45 bg-[#050b0e]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#08eaa0]">
                  <span>عرض مباشر</span>
                </div>

                {isSavedActive && (
                  <div className="pointer-events-none absolute top-3 left-3 rounded border border-white/25 bg-[#050b0e]/90 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    مفعّلة
                  </div>
                )}

                <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-[#050b0e]/75 px-2.5 py-0.5 text-[10px] text-white/65">
                  اسحب لتدوير الشخصية
                </div>
              </div>

              {/* Character Outfit Summary */}
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold text-white group-hover:text-[#08eaa0]">
                      {character.nameAr}
                    </h3>
                    <span className="text-xs font-medium text-[#5eb086]">
                      استوديو ثلاثي الأبعاد
                    </span>
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-white/70">
                    {topName ? `${topName}` : 'ملابس مخصصة'}
                    {hairName ? ` · ${hairName}` : ''}
                    {shoeName ? ` · ${shoeName}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                  <span className="text-[11px] text-white/50">
                    فيزياء قماش حية
                  </span>
                  {isSelected ? (
                    <span className="flex items-center gap-1 font-semibold text-[#08eaa0]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      مُختارة
                    </span>
                  ) : (
                    <span className="text-white/45 group-hover:text-white/75">
                      اضغط للاختيار
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Bottom Action Bar */}
      <section className="flex flex-col items-center justify-between gap-4 rounded-xl border border-[#08eaa0]/30 bg-[#050b0e]/92 p-4 sm:flex-row">
        <div className="text-center sm:text-right">
          <p className="text-sm font-medium text-white">
            الشخصية المحددة:{' '}
            <span className="font-bold text-[#08eaa0]">
              {selectedCharacter.nameAr}
            </span>
          </p>
          {statusMessage ? (
            <p className="mt-1 text-xs font-medium text-[#08eaa0]">
              {statusMessage}
            </p>
          ) : (
            <p className="mt-1 text-xs text-white/60">
              يمكنك تغيير الملابس، الأحذية الحديثة، التسريحات، القبعات، الإكسسوارات والرياح مباشرة داخل الاستوديو.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditorInitialTab('character');
              setEditorTarget({ ...selectedCharacter });
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#08eaa0]/70 bg-[#08241d] px-4 py-2.5 text-sm font-bold text-[#08eaa0] transition-colors hover:bg-[#0d352a] whitespace-nowrap shrink-0"
          >
            <UserCog className="h-4 w-4" aria-hidden="true" />
            <span>تخصيص في الاستوديو</span>
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-[#0b161b] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:border-[#08eaa0] whitespace-nowrap shrink-0"
          >
            <Check className="h-4 w-4 text-[#08eaa0]" aria-hidden="true" />
            <span>اختيار الشخصية</span>
          </button>

          <button
            type="button"
            onClick={handleEnterWorldNow}
            className="inline-flex items-center gap-2 rounded-lg bg-[#08eaa0] px-5 py-2.5 text-sm font-extrabold text-[#04100d] shadow-[0_0_20px_rgba(8,234,160,0.3)] transition-transform hover:scale-[1.02] active:scale-[0.99] whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>تجربة الشخصية</span>
          </button>
        </div>
      </section>
    </motion.main>
  );
}
