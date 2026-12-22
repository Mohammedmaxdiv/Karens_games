import { lazy, Suspense, useState } from 'react';
import { motion } from 'motion/react';
import { Loader2, Play } from 'lucide-react';
import { WorldCard } from './components/WorldCard';
import { StudioErrorBoundary } from './components/StudioErrorBoundary';

const KarinCharacterSelectPage = lazy(() =>
  import('./components/KarinCharacterSelectPage').then((m) => ({
    default: m.KarinCharacterSelectPage,
  })),
);
const CharacterTestArenaView = lazy(() =>
  import('./components/CharacterTestArenaView').then((m) => ({
    default: m.CharacterTestArenaView,
  })),
);
import {
  COVER_BACKGROUND_IMAGE,
  WORLDS,
  loadWorldProfiles,
  saveWorldProfile,
  type WorldItem,
} from './data/worlds';
import {
  getActiveKarinCharacter,
  type KarinCharacterConfig,
} from './data/characterSystem';

type ActiveScreen = 'worlds' | 'karin_characters' | 'character_test_arena';

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('worlds');
  const [openEditorImmediately, setOpenEditorImmediately] = useState(false);
  const [selectedWorld, setSelectedWorld] = useState<WorldItem | null>(null);
  const [profiles, setProfiles] = useState(() => loadWorldProfiles());
  const [activeKarinCharacter, setActiveKarinCharacter] = useState<KarinCharacterConfig>(
    () => getActiveKarinCharacter(),
  );
  const [bgError, setBgError] = useState(false);

  const handleSelectWorld = (world: WorldItem) => {
    setSelectedWorld(world);
    if (world.id === 'karin') {
      setOpenEditorImmediately(false);
      setActiveScreen('karin_characters');
    }
  };

  const handleConfirmKarinCharacter = (character: KarinCharacterConfig) => {
    setActiveKarinCharacter(character);
    const updated = saveWorldProfile('karin', character.nameAr);
    setProfiles(updated);
  };

  const handleEnterTestArena = (character: KarinCharacterConfig) => {
    setActiveKarinCharacter(character);
    const updated = saveWorldProfile('karin', character.nameAr);
    setProfiles(updated);
    setActiveScreen('character_test_arena');
  };

  if (activeScreen === 'character_test_arena') {
    return (
      <StudioErrorBoundary
        fallbackTitle="تعذّر تحميل مساحة التجربة"
        onBack={() => {
          setOpenEditorImmediately(false);
          setActiveScreen('karin_characters');
        }}
      >
        <Suspense
          fallback={
            <div className="flex min-h-screen w-full items-center justify-center bg-[#050b0e] text-xs font-bold text-[#08eaa0]">
              <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
              <span>جارٍ تحميل مساحة التجربة...</span>
            </div>
          }
        >
          <CharacterTestArenaView
            character={activeKarinCharacter}
            onOpenCustomize={() => {
              setOpenEditorImmediately(true);
              setActiveScreen('karin_characters');
            }}
            onExitArena={() => {
              setOpenEditorImmediately(false);
              setActiveScreen('karin_characters');
            }}
          />
        </Suspense>
      </StudioErrorBoundary>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#05070d] text-white">
      {/* Cover background: blue planet + moon with ultra-faint violet halo */}
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        {!bgError ? (
          <img
            src={COVER_BACKGROUND_IMAGE}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgError(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(circle_at_70%_40%,#172a57_0%,#090e1d_45%,#05070d_100%)]" />
        )}

        {/* Dark semi-transparent scrim so typography remains crisp */}
        <div className="absolute inset-0 bg-[#05070d]/65" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#05070d]/70 via-[#05070d]/35 to-[#05070d]/90" />
      </div>

      {/* Main Content Layer */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-7 sm:px-6 lg:px-8">
        {/* Top Header: Glowing Golden KARINS Title */}
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center pt-2 pb-6 text-center"
        >
          <h1
            dir="ltr"
            className="font-display-karins karins-title-glow text-5xl font-extrabold tracking-[0.22em] sm:text-6xl lg:text-7xl"
          >
            KARINS
          </h1>
          <div
            className="mt-3 h-px w-40 bg-gradient-to-r from-transparent via-[#d4af37]/80 to-transparent"
            aria-hidden="true"
          />
          {activeScreen === 'worlds' && (
            <p className="mt-3 text-sm font-medium text-white/80 sm:text-base">
              اختر العالم الذي تريد دخوله
            </p>
          )}
        </motion.header>

        {/* Center Content: Worlds Grid OR Full-Page KARIN Character Selection */}
        {activeScreen === 'worlds' ? (
          <main className="my-auto py-2">
            <motion.section
              aria-label="قائمة العوالم"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {WORLDS.map((world) => (
                <WorldCard
                  key={world.id}
                  world={world}
                  characterName={profiles[world.id]}
                  isSelected={selectedWorld?.id === world.id}
                  onSelect={handleSelectWorld}
                />
              ))}
            </motion.section>

            {/* Quick launch or selection feedback */}
            <div className="mt-5 flex min-h-9 flex-wrap items-center justify-center gap-3 text-center text-sm">
              {selectedWorld ? (
                <p className="text-white/90">
                  <span className="text-white/65">العالم المختار: </span>
                  <span className="font-bold text-[#f5d77f]">
                    {selectedWorld.nameAr}
                    {selectedWorld.nameEn ? ` (${selectedWorld.nameEn})` : ''}
                  </span>
                  {selectedWorld.status === 'coming_soon' && (
                    <span className="text-white/65"> — قريباً</span>
                  )}
                </p>
              ) : (
                <p className="text-xs text-white/55">
                  اضغط على عالم كارين لاختيار أو تخصيص شخصيتك أو فتح مساحة التجربة الحرة
                </p>
              )}

              {profiles.karin && (
                <button
                  type="button"
                  onClick={() => handleEnterTestArena(activeKarinCharacter)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#f5d77f] to-[#c99b26] px-4 py-1.5 text-xs font-extrabold text-[#05070d] shadow-[0_0_16px_rgba(212,175,55,0.28)] hover:scale-[1.02]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>تجربة الشخصية ({activeKarinCharacter.nameAr})</span>
                </button>
              )}
            </div>
          </main>
        ) : (
          <Suspense
            fallback={
              <div className="my-auto flex min-h-[260px] items-center justify-center text-xs font-bold text-[#08eaa0]">
                <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
                <span>جارٍ تحميل شخصيات كارين...</span>
              </div>
            }
          >
            <KarinCharacterSelectPage
              currentCharacterName={profiles.karin}
              initialOpenEditor={openEditorImmediately}
              onConfirmCharacter={handleConfirmKarinCharacter}
              onEnterWorld={handleEnterTestArena}
              onBack={() => {
                setOpenEditorImmediately(false);
                setActiveScreen('worlds');
              }}
            />
          </Suspense>
        )}

        {/* Bottom Footer: Designers & Developers Section */}
        <footer className="mt-6 border-t border-[#d4af37]/25 pt-4 pb-1">
          <div className="flex flex-col items-center justify-center gap-1.5 text-center sm:flex-row sm:gap-4">
            <span className="text-xs font-bold tracking-wide text-[#d4af37]">
              قسم المصممين والمطورين
            </span>
            <span className="hidden text-white/35 sm:inline" aria-hidden="true">
              ·
            </span>
            <div className="flex items-center gap-3 text-sm font-medium text-white/90">
              <span>محمد عاصم</span>
              <span className="text-[#d4af37]/70" aria-hidden="true">
                ·
              </span>
              <span>عبدالرحمن محمد</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
