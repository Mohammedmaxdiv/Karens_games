import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CloudDownload,
  HardDrive,
  Loader2,
  PackageCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CS_CATALOG_STATS,
  CS_TRAIT_LABELS_AR,
  CS_TRAIT_ORDER,
  getCatalogItemsFor,
  getDefaultEquippedKeys,
  type CsCatalogItem,
  type CsCollectionId,
  type CsTraitCategory,
} from '../data/characterStudioCatalog';
import {
  buildEquippedVrmBundle,
  listCachedTraitKeys,
  resolveAndLoadTraitBinary,
} from '../engine/vrmStudioManager';

interface CharacterStudioVrmCatalogPanelProps {
  onApplyBundle: (buffer: ArrayBuffer, fileName: string, notice: string) => Promise<void>;
  onNotice: (msg: string) => void;
}

const COLLECTION_OPTIONS: Array<{ id: CsCollectionId; label: string; sub: string }> = [
  { id: 'anata_female', label: 'أناتا (فتاة)', sub: '96 قطعة VRM' },
  { id: 'anata_male', label: 'أناتا (شاب)', sub: '93 قطعة VRM' },
  { id: 'on1force', label: 'أوني فورس', sub: '106 قطعة VRM' },
];

type SourceFilter = 'all' | 'bundled' | 'cached' | 'remote';

export function CharacterStudioVrmCatalogPanel({
  onApplyBundle,
  onNotice,
}: CharacterStudioVrmCatalogPanelProps) {
  const [collectionId, setCollectionId] = useState<CsCollectionId>('anata_female');
  const [activeTrait, setActiveTrait] = useState<CsTraitCategory>('Chest');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [cachedKeys, setCachedKeys] = useState<Set<string>>(() => new Set());
  const [equippedByCol, setEquippedByCol] = useState<
    Record<CsCollectionId, Partial<Record<CsTraitCategory, string>>>
  >(() => ({
    anata_female: getDefaultEquippedKeys('anata_female'),
    anata_male: getDefaultEquippedKeys('anata_male'),
    on1force: getDefaultEquippedKeys('on1force'),
  }));
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isApplyingCollection, setIsApplyingCollection] = useState<CsCollectionId | null>(null);
  const [thumbErrors, setThumbErrors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void listCachedTraitKeys().then((keys) => {
      setCachedKeys(new Set(keys));
    });
  }, []);

  const currentEquipped = equippedByCol[collectionId] ?? {};

  const items = useMemo(() => {
    const raw = getCatalogItemsFor(collectionId, activeTrait);
    return raw.filter((item) => {
      if (sourceFilter === 'all') return true;
      if (sourceFilter === 'bundled') return item.isBundledOffline;
      if (sourceFilter === 'cached') return !item.isBundledOffline && cachedKeys.has(item.key);
      return !item.isBundledOffline && !cachedKeys.has(item.key);
    });
  }, [collectionId, activeTrait, sourceFilter, cachedKeys]);

  const handleLoadCollection = async (targetId: CsCollectionId) => {
    setCollectionId(targetId);
    setIsApplyingCollection(targetId);
    try {
      const equipped = equippedByCol[targetId] ?? getDefaultEquippedKeys(targetId);
      onNotice('جاري تجهيز الشخصية من الأصول المدمجة أوفلاين...');
      const { buffer, fileName, loadedCount } = await buildEquippedVrmBundle(
        targetId,
        equipped,
        onNotice,
      );
      await onApplyBundle(
        buffer,
        fileName,
        `تم تفعيل الشخصية (${loadedCount} قطع VRM مترابطة على نفس الهيكل).`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
      onNotice(`تعذر تحميل الشخصية: ${msg}`);
    } finally {
      setIsApplyingCollection(null);
    }
  };

  const handleEquipOrDownloadItem = async (item: CsCatalogItem) => {
    if (busyKey !== null || isApplyingCollection !== null) return;
    setBusyKey(item.key);
    try {
      const { source } = await resolveAndLoadTraitBinary(item, onNotice);
      if (source === 'downloaded') {
        setCachedKeys((prev) => {
          const next = new Set(prev);
          next.add(item.key);
          return next;
        });
      }

      const nextEquipped: Partial<Record<CsTraitCategory, string>> = {
        ...currentEquipped,
        [item.trait]: item.key,
      };
      setEquippedByCol((prev) => ({
        ...prev,
        [collectionId]: nextEquipped,
      }));

      const { buffer, fileName } = await buildEquippedVrmBundle(
        collectionId,
        nextEquipped,
        onNotice,
      );
      const sourceLabel =
        source === 'bundled'
          ? 'مدمج محلياً'
          : source === 'cached'
            ? 'من ذاكرة الجهاز'
            : 'تم تنزيله وحفظه';
      await onApplyBundle(
        buffer,
        fileName,
        `تم تجهيز "${item.name}" (${sourceLabel}).`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل الاتصال بالرابط';
      onNotice(`تعذر تحميل "${item.name}": ${msg}`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnequipTrait = async (trait: CsTraitCategory) => {
    if (trait === 'Body' || busyKey !== null || isApplyingCollection !== null) return;
    setBusyKey(`remove:${trait}`);
    try {
      const nextEquipped = { ...currentEquipped };
      delete nextEquipped[trait];
      setEquippedByCol((prev) => ({
        ...prev,
        [collectionId]: nextEquipped,
      }));
      const { buffer, fileName } = await buildEquippedVrmBundle(
        collectionId,
        nextEquipped,
        onNotice,
      );
      await onApplyBundle(
        buffer,
        fileName,
        `تمت إزالة قطعة ${CS_TRAIT_LABELS_AR[trait]}.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
      onNotice(`تعذر تحديث الشخصية: ${msg}`);
    } finally {
      setBusyKey(null);
    }
  };

  const cachedCount = cachedKeys.size;
  const remoteRemaining = Math.max(0, CS_CATALOG_STATS.remoteDownloadable - cachedCount);

  return (
    <div className="space-y-2.5 border-t border-[#6d5dfc]/25 pt-2.5">
      {/* Honest live stats bar */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#110d29] p-1.5 text-center text-[10px]">
        <div className="rounded bg-[#132924] px-1 py-1 text-[#6ee7b7]">
          <div className="font-extrabold">{CS_CATALOG_STATS.bundledOffline}</div>
          <div className="text-[9px] opacity-85">مدمج أوفلاين</div>
        </div>
        <div className="rounded bg-[#132238] px-1 py-1 text-[#7dd3fc]">
          <div className="font-extrabold">{cachedCount}</div>
          <div className="text-[9px] opacity-85">محفوظ بالجهاز</div>
        </div>
        <div className="rounded bg-[#291e11] px-1 py-1 text-[#fcd34d]">
          <div className="font-extrabold">{remoteRemaining}</div>
          <div className="text-[9px] opacity-85">رابط تحميل</div>
        </div>
      </div>

      {/* Collection Selector */}
      <div className="grid grid-cols-3 gap-1">
        {COLLECTION_OPTIONS.map((col) => {
          const active = collectionId === col.id;
          const loading = isApplyingCollection === col.id;
          return (
            <button
              key={col.id}
              type="button"
              disabled={isApplyingCollection !== null || busyKey !== null}
              onClick={() => void handleLoadCollection(col.id)}
              className={`rounded-lg border px-1.5 py-1.5 text-center transition-colors ${
                active
                  ? 'border-[#f5c542] bg-[#2a2159] text-[#fce38a]'
                  : 'border-[#6d5dfc]/30 bg-[#18133d] text-[#d5d0ff] hover:border-[#f5c542]/70'
              }`}
            >
              <div className="truncate text-[10px] font-bold">
                {loading ? 'جاري...' : col.label}
              </div>
              <div className="text-[9px] text-[#b4aef0]/80">{col.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Category Switcher (Body, Head/Hair, Chest, Hands, Waist, Shoes, Neck, Weapon) */}
      <div className="flex flex-wrap gap-1">
        {CS_TRAIT_ORDER.map((trait) => {
          const isActive = activeTrait === trait;
          const hasEquipped = Boolean(currentEquipped[trait]);
          return (
            <button
              key={trait}
              type="button"
              onClick={() => setActiveTrait(trait)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold transition-colors ${
                isActive
                  ? 'bg-[#f5c542] text-[#0b0918]'
                  : 'bg-[#20194b] text-[#d9d4ff] hover:bg-[#2c2266]'
              }`}
            >
              <span>{CS_TRAIT_LABELS_AR[trait]}</span>
              {hasEquipped && !isActive && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#6ee7b7]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Source Filter */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['all', 'الكل'],
              ['bundled', 'مدمج'],
              ['cached', 'محفوظ'],
              ['remote', 'للتحميل'],
            ] as Array<[SourceFilter, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSourceFilter(id)}
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                sourceFilter === id
                  ? 'bg-[#6d5dfc] text-white'
                  : 'bg-[#140f33] text-[#aba4e6] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {activeTrait !== 'Body' && currentEquipped[activeTrait] && (
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() => void handleUnequipTrait(activeTrait)}
            className="inline-flex items-center gap-0.5 rounded bg-[#361d34] px-1.5 py-0.5 text-[10px] font-bold text-[#fca5a5] hover:bg-[#4d2749]"
          >
            <X className="h-3 w-3" />
            <span>إزالة</span>
          </button>
        )}
      </div>

      {/* Modular VRM Item Grid */}
      <div className="grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto pl-1">
        {items.length === 0 ? (
          <div className="col-span-2 rounded-lg bg-[#120d2e] p-3 text-center text-[11px] text-[#aba4e6]">
            لا توجد قطع ضمن هذا الفلتر حالياً.
          </div>
        ) : (
          items.map((item) => {
            const isEquipped = currentEquipped[item.trait] === item.key;
            const isCached = cachedKeys.has(item.key);
            const isBusy = busyKey === item.key;
            const showThumb = Boolean(item.thumbnailUrl) && !thumbErrors[item.key];
            const sizeMb = (item.sizeKB / 1024).toFixed(1);

            return (
              <button
                key={item.key}
                type="button"
                disabled={busyKey !== null || isApplyingCollection !== null}
                onClick={() => void handleEquipOrDownloadItem(item)}
                className={`flex flex-col items-stretch gap-1 rounded-lg border p-1.5 text-right transition-colors ${
                  isEquipped
                    ? 'border-[#f5c542] bg-[#2a205c]'
                    : 'border-[#6d5dfc]/30 bg-[#140f33] hover:border-[#f5c542]/70'
                }`}
              >
                <div className="relative flex h-16 items-center justify-center overflow-hidden rounded bg-[#0c0820]">
                  {showThumb ? (
                    <img
                      src={item.thumbnailUrl!}
                      alt={item.name}
                      loading="lazy"
                      onError={() =>
                        setThumbErrors((prev) => ({ ...prev, [item.key]: true }))
                      }
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Sparkles className="h-5 w-5 text-[#8b80e8]/60" />
                  )}

                  <span
                    className={`absolute left-1 top-1 inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-bold ${
                      item.isBundledOffline
                        ? 'bg-[#0f382e]/95 text-[#6ee7b7]'
                        : isCached
                          ? 'bg-[#102f4d]/95 text-[#7dd3fc]'
                          : 'bg-[#3b290f]/95 text-[#fcd34d]'
                    }`}
                  >
                    {item.isBundledOffline ? (
                      <>
                        <PackageCheck className="h-2.5 w-2.5" />
                        <span>مدمج</span>
                      </>
                    ) : isCached ? (
                      <>
                        <HardDrive className="h-2.5 w-2.5" />
                        <span>محفوظ</span>
                      </>
                    ) : (
                      <>
                        <CloudDownload className="h-2.5 w-2.5" />
                        <span>تحميل</span>
                      </>
                    )}
                  </span>

                  {isEquipped && (
                    <span className="absolute right-1 top-1 rounded-full bg-[#f5c542] p-0.5 text-[#0b0918]">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[10px] font-bold text-white">
                    {item.name}
                  </span>
                  <span className="shrink-0 text-[9px] text-[#aba4e6]">
                    {sizeMb}MB
                  </span>
                </div>

                {isBusy && (
                  <div className="flex items-center justify-center gap-1 rounded bg-[#2c2164] py-0.5 text-[9px] font-bold text-[#fce38a]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>جاري التحميل...</span>
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
