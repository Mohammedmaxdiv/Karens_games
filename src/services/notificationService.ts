import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { isPermissionGranted } from './permissionsService';

export type NotificationKind = 'success' | 'error' | 'warning' | 'info';
export type NotificationRoute = 'worlds' | 'karin_characters' | 'studio' | 'character_test_arena';

export interface AppNotificationItem {
  id: number;
  kind: NotificationKind;
  titleAr: string;
  bodyAr: string;
  titleEn?: string;
  bodyEn?: string;
  route?: NotificationRoute;
  createdAt: number;
  expiresAt: number;
}

export const NOTIFICATION_TTL_MS = 4 * 60 * 1000; // 4 minutes auto-dismiss
const ACTION_TYPE_ID = 'karins_notification_actions';
const CLOSE_ACTION_ID = 'karins_close_action';
const CHANNEL_IDS: Record<NotificationKind, string> = {
  success: 'karins_success_channel',
  error: 'karins_error_channel',
  warning: 'karins_warning_channel',
  info: 'karins_info_channel',
};

type Listener = (items: AppNotificationItem[]) => void;
type RouteHandler = (route: NotificationRoute) => void;

const listeners = new Set<Listener>();
const expiryTimers = new Map<number, number>();
let activeItems: AppNotificationItem[] = [];
let nextId = 1000;
let initialized = false;
let routeHandler: RouteHandler | null = null;

function emit(): void {
  const snapshot = [...activeItems];
  listeners.forEach((fn) => fn(snapshot));
}

export function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener);
  listener([...activeItems]);
  return () => {
    listeners.delete(listener);
  };
}

export function setNotificationRouteHandler(handler: RouteHandler | null): void {
  routeHandler = handler;
}

export function triggerNotificationRoute(route?: NotificationRoute): void {
  if (route && routeHandler) {
    routeHandler(route);
  }
}

export function dismissNotification(id: number): void {
  const timer = expiryTimers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    expiryTimers.delete(id);
  }
  activeItems = activeItems.filter((item) => item.id !== id);
  emit();

  if (Capacitor.isNativePlatform()) {
    void LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {});
  }
}

export async function initNotificationSystem(): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (!Capacitor.isNativePlatform()) return;

  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: ACTION_TYPE_ID,
          actions: [
            {
              id: CLOSE_ACTION_ID,
              title: 'إغلاق / Close',
              destructive: false,
            },
          ],
        },
      ],
    });

    await Promise.all([
      LocalNotifications.createChannel({
        id: CHANNEL_IDS.success,
        name: 'KARINS نجاح / Success',
        importance: 4,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: '#10B981',
      }),
      LocalNotifications.createChannel({
        id: CHANNEL_IDS.error,
        name: 'KARINS خطأ / Error',
        importance: 5,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: '#EF4444',
      }),
      LocalNotifications.createChannel({
        id: CHANNEL_IDS.warning,
        name: 'KARINS تحذير / Warning',
        importance: 4,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: '#F59E0B',
      }),
      LocalNotifications.createChannel({
        id: CHANNEL_IDS.info,
        name: 'KARINS معلومات / Info',
        importance: 3,
        visibility: 1,
        lights: true,
        lightColor: '#3B82F6',
      }),
    ]);

    await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      const notifId = action.notification?.id;
      const extra = action.notification?.extra as { route?: NotificationRoute } | undefined;
      if (action.actionId === CLOSE_ACTION_ID) {
        if (typeof notifId === 'number') {
          dismissNotification(notifId);
        }
        return;
      }
      if (typeof notifId === 'number') {
        dismissNotification(notifId);
      }
      if (extra?.route) {
        triggerNotificationRoute(extra.route);
      }
    });
  } catch {
    // Native plugin unavailable or denied
  }
}

export interface NotifyOptions {
  kind: NotificationKind;
  titleAr: string;
  bodyAr: string;
  titleEn?: string;
  bodyEn?: string;
  route?: NotificationRoute;
  skipOsBar?: boolean;
}

export function pushAppNotification(options: NotifyOptions): number {
  const id = ++nextId;
  const now = Date.now();
  const item: AppNotificationItem = {
    id,
    kind: options.kind,
    titleAr: options.titleAr,
    bodyAr: options.bodyAr,
    titleEn: options.titleEn,
    bodyEn: options.bodyEn,
    route: options.route,
    createdAt: now,
    expiresAt: now + NOTIFICATION_TTL_MS,
  };

  // Keep latest 3 visible at once so mobile screens stay unobstructed
  const overflow = activeItems.slice(2);
  overflow.forEach((old) => {
    const t = expiryTimers.get(old.id);
    if (t !== undefined) {
      window.clearTimeout(t);
      expiryTimers.delete(old.id);
    }
  });
  activeItems = [item, ...activeItems.slice(0, 2)];
  emit();

  const timer = window.setTimeout(() => {
    dismissNotification(id);
  }, NOTIFICATION_TTL_MS);
  expiryTimers.set(id, timer);

  if (options.skipOsBar) return id;

  // Native Capacitor status-bar Local Notification
  if (Capacitor.isNativePlatform() && isPermissionGranted('notifications')) {
    const iconColor =
      options.kind === 'success'
        ? '#10B981'
        : options.kind === 'error'
          ? '#EF4444'
          : options.kind === 'warning'
            ? '#F59E0B'
            : '#3B82F6';
    const body = options.bodyEn
      ? `${options.bodyAr}\n${options.bodyEn}`
      : options.bodyAr;
    void LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: options.titleEn ? `${options.titleAr} · ${options.titleEn}` : options.titleAr,
          body,
          channelId: CHANNEL_IDS[options.kind],
          actionTypeId: ACTION_TYPE_ID,
          iconColor,
          schedule: { at: new Date(Date.now() + 250) },
          extra: { route: options.route },
        },
      ],
    }).catch(() => {});
  } else if (
    !Capacitor.isNativePlatform() &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      const osNotif = new Notification(options.titleAr, {
        body: options.bodyEn ? `${options.bodyAr} (${options.bodyEn})` : options.bodyAr,
        tag: `karins-${id}`,
      });
      osNotif.onclick = () => {
        window.focus();
        triggerNotificationRoute(options.route);
        osNotif.close();
      };
      window.setTimeout(() => osNotif.close(), NOTIFICATION_TTL_MS);
    } catch {
      // Browser may disallow Notification constructor without SW in some contexts
    }
  }

  return id;
}
