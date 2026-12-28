import { Suspense, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Pencil,
  Play,
  Plus,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';
import {
  activateKarinCharacter,
  createNewCustomCharacterTemplate,
  DEFAULT_UNNAMED_CHARACTER,
  deleteCustomCharacter,
  getActiveKarinCharacter,
  loadAllKarinCharacters,
  normalizeCharacterName,
  renameKarinCharacter,
  saveCharacterConfig,
  type KarinCharacterConfig,
} from '../data/characterSystem';
import {
  findWardrobeItem,
  WARDROBE_COUNTS,
} from '../data/karinWardrobeCatalog';
import type { EditorTab } from './CharacterStudioEditor';
import { MiniStudioViewport } from './MiniStudioViewport';
import { PageLoadingProgress } from './PageProgressBar';
import { StudioErrorBoundary } from './StudioErrorBoundary';
import { pushAppNotification } from '../services/notificationService';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const importCharacterStudioEditor = () =>
  import('./CharacterStudioEditor').then((m) => ({
    default: m.CharacterStudioEditor,
  }));

const CharacterStudioEditor = lazyWithRetry(importCharacterStudioEditor);

interface KarinCharacterSelectPageProps {
  currentCharacterName?: string;
  initialOpenEditor?: boolean;
  onConfirmCharacter: (character: KarinCharacterConfig) => void;
  onEnterWorld: (character: KarinCharacterConfig) => void;
  onPlayOpenWorld?: (character: KarinCharacterConfig) => void;
  onBack: () => void;
}

function CharacterCardFallbackAvatar({
  character,
}: {
  character: KarinCharacterConfig;
}) {
  const skin = character.skinColor || '#f2d3c0';
  const hair = character.hairColor || '#1e2430';
  const outfit = character.outfitPrimaryColor || '#16202a';
  const accent = character.accentColor || '#08eaa0';
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center"
      style={{
        background:
          'radial-gradient(circle at 50% 38%, #102a2e 0%, #071015 68%, #04090c 100%)',
      }}
    >
      <svg
        viewBox="0 0 80 96"
        className="h-20 w-20 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
        aria-hidden="true"
      >
        <ellipse cx="40" cy="86" rx="22" ry="5" fill={accent} fillOpacity="0.32" />
        <path
          d="M22 82 L26 48 Q40 42 54 48 L58 82 Z"
          fill={outfit}
          stroke={accent}
          strokeWidth="1.5"
        />
        <rect x="35" y="36" width="10" height="11" rx="4" fill={skin} />
        <circle cx="40" cy="27" r="14" fill={skin} />
        <path
          d="M24 28 C24 14, 56 14, 56 28 C54 20, 48 18, 40 20 C32 18, 26 20, 24 28 Z"
          fill={hair}
        />
        <circle cx="35" cy="28" r="1.8" fill="#182026" />
        <circle cx="45" cy="28" r="1.8" fill="#182026" />
      </svg>
      <span className="text-[10px] font-medium text-white/75">
        اضغط للمعاينة المباشرة
      </span>
    </div>
  );
}

export function KarinCharacterSelectPage({
  currentCharacterName,
  initialOpenEditor = false,
  onConfirmCharacter,
  onEnterWorld,
  onPlayOpenWorld,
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
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void importCharacterStudioEditor().catch(() => {});
      void import('./CharacterTestArenaView').catch(() => {});
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSelectCard = (character: KarinCharacterConfig) => {
    setSelectedCharacter(character);
    setStatusMessage(null);
  };

  const handleStartRename = (character: KarinCharacterConfig) => {
    setRenamingId(character.id);
    const current = normalizeCharacterName(character.nameAr);
    setRenameDraft(current === DEFAULT_UNNAMED_CHARACTER ? '' : current);
  };

  const handleCommitRename = (characterId: string) => {
    const { all, updated } = renameKarinCharacter(characterId, renameDraft);
    setRenamingId(null);
    setRenameDraft('');
    if (!updated) return;
    setCharacters(all);
    if (activeCharacter.id === updated.id) {
      setActiveCharacter(updated);
      onConfirmCharacter(updated);
    }
    if (selectedCharacter.id === updated.id) {
      setSelectedCharacter(updated);
    }
    const msg = `تم تعديل الاسم إلى: ${updated.nameAr}`;
    setStatusMessage(msg);
    void pushAppNotification({
      kind: 'success',
      titleAr: 'تم تعديل الاسم',
      bodyAr: msg,
      titleEn: 'Character Renamed',
      bodyEn: `Renamed character to ${updated.nameAr}.`,
      route: 'karin_characters',
    });
  };

  const handleCancelRename = () => {
    setRenamingId(null);
    setRenameDraft('');
  };

  const handleConfirm = () => {
    const { all, active } = activateKarinCharacter(selectedCharacter);
    setCharacters(all);
    setActiveCharacter(active);
    setSelectedCharacter(active);
    onConfirmCharacter(active);
    const msg = `تم اختيار واعتماد الشخصية: ${active.nameAr}`;
    setStatusMessage(msg);
    void pushAppNotification({
      kind: 'success',
      titleAr: 'تم اعتماد الشخصية',
      bodyAr: msg,
      titleEn: 'Character Activated',
      bodyEn: `${active.nameAr} is now your active character.`,
      route: 'karin_characters',
    });
  };

  const handleEnterWorldNow = () => {
    const { all, active } = activateKarinCharacter(selectedCharacter);
    setCharacters(all);
    setActiveCharacter(active);
    onConfirmCharacter(active);
    onEnterWorld(active);
  };

  const handlePlayOpenWorldNow = () => {
    const { all, active } = activateKarinCharacter(selectedCharacter);
    setCharacters(all);
    setActiveCharacter(active);
    onConfirmCharacter(active);
    (onPlayOpenWorld ?? onEnterWorld)(active);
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
    const removed = characters.find((c) => c.id === id);
    const nextList = deleteCustomCharacter(id);
    const nextActive = getActiveKarinCharacter();
    setCharacters(nextList);
    setActiveCharacter(nextActive);
    setSelectedCharacter(nextActive);
    onConfirmCharacter(nextActive);
    setEditorTarget(null);
    const msg = removed
      ? `تم حذف الشخصية المخصصة: ${removed.nameAr}`
      : 'تم حذف الشخصية المخصصة.';
    setStatusMessage(msg);
    void pushAppNotification({
      kind: 'warning',
      titleAr: 'تم حذف الشخصية',
      bodyAr: msg,
      titleEn: 'Character Deleted',
      bodyEn: removed
        ? `Removed custom character: ${removed.nameAr}`
        : 'Removed custom character.',
      route: 'karin_characters',
    });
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
            <PageLoadingProgress
              fullScreen
              variant="emerald"
              title="KARINS"
              subtitle="جارٍ فتح استوديو كارين..."
            />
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

  // Keep up to 3 live WebGL viewports active at once; prioritize selected card
  const liveIds = new Set<string>([selectedCharacter.id]);
  for (const c of characters) {
    if (liveIds.size >= 3) break;
    liveIds.add(c.id);
  }

  return (
    <>
    <motion.main
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="my-auto flex flex-col gap-2 pt-0.5 pb-16 sm:gap-3 sm:pb-20 [@media(orientation:landscape)_and_(max-height:520px)]:gap-1.5 [@media(orientation:landscape)_and_(max-height:520px)]:pb-14"
    >
      {/* Compact Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#08eaa0]/25 pb-2 [@media(orientation:landscape)_and_(max-height:520px)]:pb-1">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#08eaa0]">
            <span>استوديو كارين</span>
            <span aria-hidden="true">·</span>
            <span className="font-display-karins tracking-[0.12em]">
              KARIN STUDIO
            </span>
          </div>
          <h2 className="text-sm font-bold text-white sm:text-lg [@media(orientation:landscape)_and_(max-height:520px)]:text-sm">
            شخصيتك المباشرة داخل الاستوديو ({WARDROBE_COUNTS.total} قطعة)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              saveCharacterConfig(selectedCharacter);
              const newTemplate = createNewCustomCharacterTemplate(selectedCharacter);
              const all = saveCharacterConfig(newTemplate);
              const savedNew = all.find((c) => c.id === newTemplate.id) ?? {
                ...newTemplate,
                nameAr: normalizeCharacterName(newTemplate.nameAr),
              };
              setCharacters(all);
              setSelectedCharacter(savedNew);
              setEditorInitialTab('character');
              setEditorTarget(newTemplate);
              void pushAppNotification({
                kind: 'info',
                titleAr: 'شخصية جديدة',
                bodyAr: `تم إنشاء «${savedNew.nameAr}» وفتح الاستوديو للتخصيص.`,
                titleEn: 'New Character Created',
                bodyEn: `Created ${savedNew.nameAr} and opened Studio.`,
                route: 'studio',
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#08eaa0]/55 bg-[#071a15] px-2.5 py-1 text-xs font-bold text-[#08eaa0] transition-colors hover:border-[#08eaa0] hover:bg-[#0d2a22] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إنشاء شخصية</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#050b0e]/90 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:border-[#08eaa0] hover:text-[#08eaa0] whitespace-nowrap shrink-0"
          >
            <ArrowRight className="h-3.5 w-3.5 text-[#08eaa0]" aria-hidden="true" />
            <span>رجوع للعوالم</span>
          </button>
        </div>
      </div>

      {/* Live 3D Character Cards */}
      <section
        aria-label="الشخصيات داخل استوديو كارين"
        className={`grid gap-2 sm:gap-3 [@media(orientation:landscape)_and_(max-height:520px)]:gap-1.5 ${
          characters.length === 1
            ? 'mx-auto w-full max-w-[220px] grid-cols-1 sm:max-w-[260px]'
            : characters.length === 2
              ? 'mx-auto w-full max-w-xl grid-cols-2'
              : 'grid-cols-2 lg:grid-cols-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-3'
        }`}
      >
        {characters.map((character) => {
          const isSelected = selectedCharacter.id === character.id;
          const isSavedActive = activeCharacter.id === character.id;
          const w = character.wardrobe;
          const topName = w ? findWardrobeItem('tops', w.topId)?.nameAr : undefined;
          const shoeName = w ? findWardrobeItem('shoes', w.shoeId)?.nameAr : undefined;
          const hairName = w ? findWardrobeItem('hairstyles', w.hairId)?.nameAr : undefined;
          const mountLive = liveIds.has(character.id);

          const displayName = normalizeCharacterName(character.nameAr);
          const isRenaming = renamingId === character.id;

          return (
            <div key={character.id} className="flex min-w-0 flex-col gap-1.5">
              <div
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
                className={`group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-xl border text-right transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08eaa0] ${
                  isSelected
                    ? 'border-[#08eaa0] bg-[#050b0e]/95 shadow-[0_0_20px_rgba(8,234,160,0.2)]'
                    : 'border-[#253b40] bg-[#050b0e]/88 hover:border-[#08eaa0]/65'
                }`}
              >
                {/* Live 3D Studio Viewport */}
                <div className="relative h-32 w-full overflow-hidden border-b border-[#08eaa0]/20 bg-[#071015] sm:h-40 md:h-44 [@media(orientation:landscape)_and_(max-height:520px)]:h-24">
                  {mountLive ? (
                    <MiniStudioViewport
                      character={character}
                      active={isSelected}
                      interactive
                    />
                  ) : (
                    <CharacterCardFallbackAvatar character={character} />
                  )}

                  <div className="pointer-events-none absolute top-1.5 right-2 rounded bg-[#050b0e]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#08eaa0]">
                    {mountLive ? 'عرض مباشر' : 'معاينة'}
                  </div>

                  {isSavedActive && (
                    <div className="pointer-events-none absolute top-1.5 left-2 inline-flex items-center gap-1 rounded-md border border-[#08eaa0]/60 bg-[#051a14]/95 px-2 py-0.5 text-xs font-bold text-[#08eaa0]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>مفعّلة</span>
                    </div>
                  )}
                </div>

                {/* Character Outfit Summary */}
                <div className="flex flex-1 flex-col justify-between gap-1 p-2 sm:p-2.5 [@media(orientation:landscape)_and_(max-height:520px)]:p-1.5">
                  <div className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-1.5">
                      <h3 className="truncate text-sm font-bold text-white group-hover:text-[#08eaa0] sm:text-base [@media(orientation:landscape)_and_(max-height:520px)]:text-xs">
                        {displayName}
                      </h3>
                      <span className="shrink-0 text-[10px] font-medium text-[#5eb086]">
                        {mountLive ? 'اسحب للتدوير' : 'ثلاثي الأبعاد'}
                      </span>
                    </div>

                    <p className="line-clamp-1 text-[11px] text-white/70 [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
                      {topName ? `${topName}` : 'ملابس مخصصة'}
                      {hairName ? ` · ${hairName}` : ''}
                      {shoeName ? ` · ${shoeName}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-1 text-[10px] sm:text-[11px]">
                    <span className="truncate text-white/50">فيزياء قماش حية</span>
                    {isSelected ? (
                      <span className="flex shrink-0 items-center gap-1 font-semibold text-[#08eaa0]">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        مُختارة
                      </span>
                    ) : (
                      <span className="shrink-0 text-white/45 group-hover:text-white/75">
                        اضغط للاختيار
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Dedicated Rename Button / Inline Editor Directly Below Card */}
              {isRenaming ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCommitRename(character.id);
                  }}
                  className="flex items-center gap-1 rounded-lg border border-[#08eaa0]/60 bg-[#051014] p-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    maxLength={40}
                    placeholder={DEFAULT_UNNAMED_CHARACTER}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        handleCancelRename();
                      }
                    }}
                    aria-label="الاسم الجديد للشخصية"
                    className="min-w-0 flex-1 rounded bg-[#0a1a20] px-2 py-1 text-xs text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-[#08eaa0]"
                  />
                  <button
                    type="submit"
                    title="حفظ الاسم"
                    aria-label="حفظ الاسم"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#08eaa0] text-[#04100d] hover:brightness-110"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelRename}
                    title="إلغاء"
                    aria-label="إلغاء"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 bg-[#0b181d] text-white/75 hover:border-red-400/60 hover:text-red-300"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartRename(character)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#2c4549] bg-[#071216]/95 px-2.5 py-1.5 text-[11px] font-bold text-[#c8f3e4] transition-colors hover:border-[#08eaa0] hover:bg-[#0b231e] hover:text-[#08eaa0]"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  <span>تعديل الاسم</span>
                </button>
              )}
            </div>
          );
        })}
      </section>

      {/* Bottom Action Bar */}
      <section className="flex flex-col items-center justify-between gap-2 rounded-xl border border-[#08eaa0]/30 bg-[#050b0e]/92 px-3 py-2 sm:flex-row sm:px-4 [@media(orientation:landscape)_and_(max-height:520px)]:flex-row [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5">
        <div className="min-w-0 text-center sm:text-right [@media(orientation:landscape)_and_(max-height:520px)]:text-right">
          <p className="truncate text-xs font-medium text-white sm:text-sm">
            الشخصية المحددة:{' '}
            <span className="font-bold text-[#08eaa0]">
              {normalizeCharacterName(selectedCharacter.nameAr)}
            </span>
          </p>
          {statusMessage ? (
            <p className="mt-0.5 truncate text-[11px] font-medium text-[#08eaa0] [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
              {statusMessage}
            </p>
          ) : (
            <p className="mt-0.5 truncate text-[11px] text-white/60 [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
              تغيير الملابس، الأحذية، التسريحات والإكسسوارات مباشرة داخل الاستوديو.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5 shrink-0 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setEditorInitialTab('character');
              setEditorTarget({ ...selectedCharacter });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#08eaa0]/70 bg-[#08241d] px-2.5 py-1.5 text-xs font-bold text-[#08eaa0] transition-colors hover:bg-[#0d352a] whitespace-nowrap shrink-0 sm:px-3 sm:py-2"
          >
            <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تخصيص في الاستوديو</span>
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-[#0b161b] px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:border-[#08eaa0] whitespace-nowrap shrink-0 sm:px-3 sm:py-2"
          >
            <Check className="h-3.5 w-3.5 text-[#08eaa0]" aria-hidden="true" />
            <span>اختيار الشخصية</span>
          </button>

          <button
            type="button"
            onClick={handleEnterWorldNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#08eaa0] px-3 py-1.5 text-xs font-extrabold text-[#04100d] shadow-[0_0_16px_rgba(8,234,160,0.3)] transition-transform hover:scale-[1.02] active:scale-[0.99] whitespace-nowrap shrink-0 sm:px-4 sm:py-2"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>تجربة الشخصية</span>
          </button>
        </div>
      </section>
    </motion.main>

      {/* Fixed Floating Play Button in Bottom-Right Corner (Outside motion.main so viewport-fixed always) */}
      <button
        type="button"
        onClick={handlePlayOpenWorldNow}
        aria-label="اللعب"
        style={{
          bottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
          right: 'max(1rem, env(safe-area-inset-right, 0px))',
        }}
        className="fixed z-40 inline-flex items-center gap-2 rounded-2xl border-2 border-[#f5d77f] bg-gradient-to-b from-[#08eaa0] to-[#059669] px-5 py-3 text-sm font-black text-[#04100d] shadow-[0_10px_28px_rgba(8,234,160,0.38)] transition-transform hover:scale-[1.03] active:scale-95 sm:px-6 sm:py-3.5 sm:text-base"
      >
        <Play className="h-4 w-4 fill-current sm:h-5 sm:w-5" aria-hidden="true" />
        <span>اللعب</span>
      </button>
    </>
  );
}
