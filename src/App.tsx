import { lazy, Suspense, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Loader2, Play, RotateCw } from 'lucide-react';
import { WorldCard } from './components/WorldCard';
import { StudioErrorBoundary } from './components/StudioErrorBoundary';

import { NotificationHost } from './components/NotificationHost';
import { PermissionsOnboardingModal } from './components/PermissionsOnboardingModal';
import {
  initNotificationSystem,
  pushAppNotification,
  setNotificationRouteHandler,
} from './services/notificationService';
import {
  hasPromptedPermissions,
  type KarinsPermissionsRecord,
} from './services/permissionsService';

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

type ActiveScreen =
  | 'worlds'
  | 'karin_characters'
  | 'character_test_arena'
  | 'open_world';

function tryLockLandscapeOrientation() {
  try {
    const orientation = screen?.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      void orientation.lock('landscape').catch(() => {
        // Browsers outside fullscreen/PWA may ignore silent lock; Android Manifest handles APK launch.
      });
    }
  } catch {
    // Safe fallback
  }
}

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('worlds');
  const [openEditorImmediately, setOpenEditorImmediately] = useState(false);
  const [selectedWorld, setSelectedWorld] = useState<WorldItem | null>(null);
  const [profiles, setProfiles] = useState(() => loadWorldProfiles());
  const [activeKarinCharacter, setActiveKarinCharacter] = useState<KarinCharacterConfig>(
    () => getActiveKarinCharacter(),
  );
  const [showPermissionsModal, setShowPermissionsModal] = useState<boolean>(
    () => (typeof window !== 'undefined' ? !hasPromptedPermissions() : false),
  );
  const [bgError, setBgError] = useState(false);
  const [isTouchPortrait, setIsTouchPortrait] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(pointer: coarse) and (orientation: portrait)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    void initNotificationSystem();
    setNotificationRouteHandler((route) => {
      if (route === 'worlds') {
        setOpenEditorImmediately(false);
        setActiveScreen('worlds');
      } else if (route === 'karin_characters') {
        setOpenEditorImmediately(false);
        setActiveScreen('karin_characters');
      } else if (route === 'studio') {
        setOpenEditorImmediately(true);
        setActiveScreen('karin_characters');
      } else if (route === 'character_test_arena') {
        setActiveScreen('character_test_arena');
      }
    });
    return () => setNotificationRouteHandler(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    tryLockLandscapeOrientation();

    const mq = window.matchMedia('(pointer: coarse) and (orientation: portrait)');
    const syncOrientation = () => {
      setIsTouchPortrait(mq.matches);
    };
    syncOrientation();
    mq.addEventListener?.('change', syncOrientation);
    window.addEventListener('resize', syncOrientation);

    const onFirstPointer = () => {
      tryLockLandscapeOrientation();
    };
    window.addEventListener('pointerdown', onFirstPointer, { once: true, passive: true });

    return () => {
      mq.removeEventListener?.('change', syncOrientation);
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('pointerdown', onFirstPointer);
    };
  }, []);

  const handlePermissionsComplete = (record: KarinsPermissionsRecord) => {
    setShowPermissionsModal(false);
    const denied: string[] = [];
    if (record.storage === 'denied') denied.push('التخزين (قد لا يُحفظ التصدير محلياً)');
    if (record.microphone === 'denied') denied.push('الميكروفون (تم تعطيل المحادثة الصوتية)');
    if (record.notifications === 'denied') denied.push('الإشعارات (ستظهر داخل التطبيق فقط)');

    if (denied.length > 0) {
      pushAppNotification({
        kind: 'warning',
        titleAr: 'بعض الأذونات غير مفعّلة',
        titleEn: 'Some Permissions Disabled',
        bodyAr: `تم الدخول بشكل طبيعي مع تعطيل: ${denied.join(' · ')}`,
        bodyEn: 'You can continue playing; features needing denied permissions are disabled.',
        route: 'worlds',
      });
    } else {
      pushAppNotification({
        kind: 'success',
        titleAr: 'تم تفعيل جميع الأذونات بنجاح',
        titleEn: 'All Permissions Granted',
        bodyAr: 'يمكنك الآن حفظ الشخصيات، تنزيل GLB، واستقبال الإشعارات.',
        bodyEn: 'Storage, audio/mic, and notifications are ready.',
        route: 'worlds',
      });
    }
  };

  const handleRequestFullscreenLandscape = async () => {
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked
    }
    tryLockLandscapeOrientation();
  };

  const handleSelectWorld = (world: WorldItem) => {
    setSelectedWorld(world);
    if (world.id === 'karin') {
      setOpenEditorImmediately(false);
      setActiveScreen('karin_characters');
    } else if (world.status === 'coming_soon') {
      pushAppNotification({
        kind: 'info',
        titleAr: world.nameAr,
        titleEn: 'Coming Soon',
        bodyAr: 'هذا العالم قيد التطوير وسيُفتح قريباً.',
        bodyEn: 'This world is coming soon.',
        route: 'worlds',
      });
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

  const handleEnterOpenWorld = (character: KarinCharacterConfig) => {
    setActiveKarinCharacter(character);
    const updated = saveWorldProfile('karin', character.nameAr);
    setProfiles(updated);
    setActiveScreen('open_world');
  };

  if (activeScreen === 'character_test_arena' || activeScreen === 'open_world') {
    const isWorldMode = activeScreen === 'open_world';
    return (
      <>
        <NotificationHost />
        <StudioErrorBoundary
          fallbackTitle={isWorldMode ? 'تعذّر تحميل عالم كارين' : 'تعذّر تحميل مساحة التجربة'}
          onBack={() => {
            setOpenEditorImmediately(false);
            setActiveScreen('karin_characters');
          }}
        >
          <Suspense
            fallback={
              <div className="flex min-h-screen w-full items-center justify-center bg-[#050b0e] text-xs font-bold text-[#08eaa0]">
                <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
                <span>
                  {isWorldMode ? 'جارٍ تحميل عالم كارين المفتوح...' : 'جارٍ تحميل مساحة التجربة...'}
                </span>
              </div>
            }
          >
            <CharacterTestArenaView
              character={activeKarinCharacter}
              mode={isWorldMode ? 'open_world' : 'test_arena'}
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
      </>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#05070d] text-white">
      <NotificationHost />
      {showPermissionsModal && (
        <PermissionsOnboardingModal onComplete={handlePermissionsComplete} />
      )}

      {/* Cover background */}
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

        <div className="absolute inset-0 bg-[#05070d]/65" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#05070d]/70 via-[#05070d]/35 to-[#05070d]/90" />
      </div>

      {/* Main Content Layer with Safe Area */}
      <div
        className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-3 py-2 sm:px-5 sm:py-4 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
        }}
      >
        {/* Compact Top Header */}
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center pt-0.5 pb-1.5 text-center sm:pb-3 [@media(orientation:landscape)_and_(max-height:520px)]:pb-1"
        >
          <div className="flex w-full items-center justify-center gap-3">
            <h1
              dir="ltr"
              className="font-display-karins karins-title-glow text-3xl font-extrabold tracking-[0.2em] sm:text-5xl [@media(orientation:landscape)_and_(max-height:520px)]:text-2xl"
            >
              KARINS
            </h1>
            {isTouchPortrait && (
              <button
                type="button"
                onClick={handleRequestFullscreenLandscape}
                className="inline-flex items-center gap-1 rounded-full border border-[#d4af37]/60 bg-[#05070d]/90 px-2.5 py-1 text-[11px] font-bold text-[#f5d77f] hover:border-[#f5d77f]"
              >
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                <span>وضع أفقي</span>
              </button>
            )}
          </div>
          <div
            className="mt-1 h-px w-28 bg-gradient-to-r from-transparent via-[#d4af37]/80 to-transparent sm:mt-2 sm:w-36"
            aria-hidden="true"
          />
          {activeScreen === 'worlds' && (
            <p className="mt-1 text-xs font-medium text-white/80 sm:text-sm [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
              اختر العالم الذي تريد دخوله
            </p>
          )}
        </motion.header>

        {/* Center Content: 2-up portrait / 3-up landscape & desktop so all 6 worlds fit without scrolling */}
        {activeScreen === 'worlds' ? (
          <main className="my-auto py-1 [@media(orientation:landscape)_and_(max-height:520px)]:py-0">
            <motion.section
              aria-label="قائمة العوالم"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-2 gap-2 sm:gap-3.5 lg:grid-cols-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-3 [@media(orientation:landscape)_and_(max-height:520px)]:gap-2"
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
            <div className="mt-2 flex min-h-7 flex-wrap items-center justify-center gap-2 text-center text-xs sm:mt-4 [@media(orientation:landscape)_and_(max-height:520px)]:mt-1.5">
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
                <p className="text-[11px] text-white/55 sm:text-xs [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
                  اضغط على عالم كارين لاختيار أو تخصيص شخصيتك أو فتح مساحة التجربة الحرة
                </p>
              )}

              {profiles.karin && (
                <button
                  type="button"
                  onClick={() => handleEnterTestArena(activeKarinCharacter)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d77f]/60 bg-gradient-to-b from-[#f5d77f] to-[#c99b26] px-3.5 py-1 text-xs font-extrabold text-[#05070d] shadow-[0_0_14px_rgba(212,175,55,0.28)] hover:scale-[1.02]"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>تجربة الشخصية ({activeKarinCharacter.nameAr})</span>
                </button>
              )}
            </div>
          </main>
        ) : (
          <Suspense
            fallback={
              <div className="my-auto flex min-h-[220px] items-center justify-center text-xs font-bold text-[#08eaa0]">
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
              onPlayOpenWorld={handleEnterOpenWorld}
              onBack={() => {
                setOpenEditorImmediately(false);
                setActiveScreen('worlds');
              }}
            />
          </Suspense>
        )}

        {/* Compact Bottom Footer */}
        <footer className="mt-3 border-t border-[#d4af37]/25 pt-2.5 pb-0.5 sm:mt-4">
          <div className="flex flex-wrap items-center justify-center gap-2 text-center text-xs sm:gap-4">
            <span className="font-bold tracking-wide text-[#d4af37]">
              قسم المصممين والمطورين
            </span>
            <span className="text-white/35" aria-hidden="true">
              ·
            </span>
            <div className="flex items-center gap-2.5 font-medium text-white/90">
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
