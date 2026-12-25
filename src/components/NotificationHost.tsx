import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import {
  dismissNotification,
  subscribeNotifications,
  triggerNotificationRoute,
  type AppNotificationItem,
  type NotificationKind,
} from '../services/notificationService';

const KIND_STYLES: Record<
  NotificationKind,
  {
    border: string;
    bg: string;
    title: string;
    badge: string;
    Icon: typeof CheckCircle2;
    labelAr: string;
  }
> = {
  success: {
    border: 'border-emerald-400/80',
    bg: 'bg-[#061812]',
    title: 'text-emerald-300',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45',
    Icon: CheckCircle2,
    labelAr: 'نجاح',
  },
  error: {
    border: 'border-red-400/85',
    bg: 'bg-[#1d080a]',
    title: 'text-red-300',
    badge: 'bg-red-500/20 text-red-300 border-red-400/45',
    Icon: XCircle,
    labelAr: 'خطأ',
  },
  warning: {
    border: 'border-amber-400/85',
    bg: 'bg-[#1c1405]',
    title: 'text-amber-300',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-400/45',
    Icon: AlertTriangle,
    labelAr: 'تحذير',
  },
  info: {
    border: 'border-sky-400/80',
    bg: 'bg-[#061421]',
    title: 'text-sky-300',
    badge: 'bg-sky-500/20 text-sky-300 border-sky-400/45',
    Icon: Info,
    labelAr: 'معلومات',
  },
};

export function NotificationHost() {
  const [items, setItems] = useState<AppNotificationItem[]>([]);

  useEffect(() => subscribeNotifications(setItems), []);

  if (items.length === 0) return null;

  return (
    <div
      dir="rtl"
      aria-live="polite"
      aria-label="إشعارات التطبيق"
      className="pointer-events-none fixed inset-x-0 top-14 z-[120] mx-auto flex w-[min(94vw,420px)] flex-col gap-2 px-2 sm:top-16"
    >
      {items.map((item) => {
        const s = KIND_STYLES[item.kind];
        const Icon = s.Icon;
        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto overflow-hidden rounded-xl border ${s.border} ${s.bg} shadow-[0_12px_34px_rgba(0,0,0,0.7)]`}
          >
            <button
              type="button"
              onClick={() => {
                if (item.route) {
                  triggerNotificationRoute(item.route);
                }
                dismissNotification(item.id);
              }}
              className="flex w-full items-start gap-2.5 px-3 py-2.5 text-right transition-opacity hover:opacity-95"
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.title}`} aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate text-xs font-extrabold ${s.title}`}>
                    {item.titleAr}
                  </span>
                  <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold ${s.badge}`}>
                    {s.labelAr}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-white/90">{item.bodyAr}</p>
                {item.bodyEn && (
                  <p dir="ltr" className="text-left text-[10px] leading-snug text-white/55">
                    {item.bodyEn}
                  </p>
                )}
              </div>
            </button>

            <div className="flex items-center justify-between border-t border-white/10 bg-black/25 px-3 py-1">
              <span className="text-[9px] text-white/45">
                {item.route ? 'اضغط على الإشعار للفتح المباشر' : 'يختفي تلقائياً خلال 4 دقائق'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  dismissNotification(item.id);
                }}
                aria-label="إغلاق الإشعار"
                className="inline-flex items-center gap-1 rounded border border-white/20 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-white/85 hover:border-white/50 hover:text-white"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>إغلاق</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
