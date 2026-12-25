import { useState } from 'react';
import { Bell, HardDrive, Loader2, Mic, ShieldCheck } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import {
  markPermissionsSkipped,
  requestAllAppPermissions,
  type KarinsPermissionsRecord,
} from '../services/permissionsService';

interface PermissionsOnboardingModalProps {
  onComplete: (record: KarinsPermissionsRecord) => void;
}

export function PermissionsOnboardingModal({ onComplete }: PermissionsOnboardingModalProps) {
  const [busy, setBusy] = useState(false);
  const isNative = Capacitor.isNativePlatform();

  const handleGrant = async () => {
    setBusy(true);
    try {
      const record = await requestAllAppPermissions();
      onComplete(record);
    } finally {
      setBusy(false);
    }
  };

  const handleSkip = () => {
    onComplete(markPermissionsSkipped());
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="karins-perms-title"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/82 p-3"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#d4af37]/70 bg-[#070a13] shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
        <div className="flex items-center gap-2.5 border-b border-[#d4af37]/25 bg-[#0b1020] px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#d4af37]/12 text-[#f5d77f]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="karins-perms-title" className="text-sm font-extrabold text-[#f5d77f]">
              إعداد الأذونات قبل الدخول
            </h2>
            <p className="text-[11px] text-white/65">
              نطلب هذه الأذونات مرة واحدة فقط لتحسين تجربتك داخل KARINS
            </p>
          </div>
        </div>

        <div className="space-y-2.5 p-4 text-xs">
          <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
            <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-[#08eaa0]" aria-hidden="true" />
            <div>
              <div className="font-bold text-white">التخزين والملفات</div>
              <p className="text-[11px] leading-snug text-white/65">
                {isNative
                  ? 'لحفظ الشخصيات المصممة والصور وملفات GLB على جهازك.'
                  : 'يُدار حفظ الشخصيات وتنزيل GLB تلقائياً عبر المتصفح.'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
            <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[#38bdf8]" aria-hidden="true" />
            <div>
              <div className="font-bold text-white">السماعة والميكروفون</div>
              <p className="text-[11px] leading-snug text-white/65">
                لتشغيل الصوت داخل اللعبة والمحادثة الصوتية المستقبلية.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#f5d77f]" aria-hidden="true" />
            <div>
              <div className="font-bold text-white">الإشعارات</div>
              <p className="text-[11px] leading-snug text-white/65">
                لعرض حالة الحفظ، تنزيل GLB، والتحذيرات في شريط إشعارات الجهاز.
              </p>
            </div>
          </div>

          <p className="text-[10px] leading-relaxed text-white/50">
            يمكنك الدخول حتى لو رفضت أي إذن؛ ستُعطّل الميزة المرتبطة به فقط مع إشعار توضيحي.
          </p>
        </div>

        <div className="flex items-center gap-2 border-t border-white/10 bg-[#05080f] px-4 py-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleGrant}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-b from-[#f5d77f] to-[#c99b26] px-3 py-2 text-xs font-extrabold text-[#05070d] transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>جارٍ الطلب...</span>
              </>
            ) : (
              <span>متابعة ومنح الأذونات</span>
            )}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSkip}
            className="rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-xs font-bold text-white/80 hover:border-white/40 hover:text-white disabled:opacity-60"
          >
            لاحقاً
          </button>
        </div>
      </div>
    </div>
  );
}
