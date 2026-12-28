import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export type PermissionKey = 'storage' | 'microphone' | 'notifications';
export type PermissionState = 'unknown' | 'granted' | 'denied';

export interface KarinsPermissionsRecord {
  prompted: boolean;
  storage: PermissionState;
  microphone: PermissionState;
  notifications: PermissionState;
  updatedAt: number;
}

const PERMISSIONS_STORAGE_KEY = 'karins_permissions_v1';

const DEFAULT_RECORD: KarinsPermissionsRecord = {
  prompted: false,
  storage: 'unknown',
  microphone: 'unknown',
  notifications: 'unknown',
  updatedAt: 0,
};

export function loadPermissionsRecord(): KarinsPermissionsRecord {
  try {
    const raw = window.localStorage.getItem(PERMISSIONS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORD };
    const parsed = JSON.parse(raw) as Partial<KarinsPermissionsRecord>;
    return {
      prompted: Boolean(parsed.prompted),
      storage:
        parsed.storage === 'granted' || parsed.storage === 'denied'
          ? parsed.storage
          : 'unknown',
      microphone:
        parsed.microphone === 'granted' || parsed.microphone === 'denied'
          ? parsed.microphone
          : 'unknown',
      notifications:
        parsed.notifications === 'granted' || parsed.notifications === 'denied'
          ? parsed.notifications
          : 'unknown',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return { ...DEFAULT_RECORD };
  }
}

export function savePermissionsRecord(rec: KarinsPermissionsRecord): KarinsPermissionsRecord {
  const next: KarinsPermissionsRecord = {
    ...rec,
    updatedAt: Date.now(),
  };
  try {
    window.localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage quota or restricted context
  }
  return next;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = globalThis.setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        globalThis.clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        globalThis.clearTimeout(timer);
        resolve(fallback);
      });
  });
}

export function hasPromptedPermissions(): boolean {
  // Zero-permission startup: game never blocks on an OS permission dialog
  return true;
}

export function isPermissionGranted(key: PermissionKey): boolean {
  // IndexedDB (idb-keyval) & THREE.Cache require zero OS permissions on Android, iOS, and Web
  if (key === 'storage') return true;
  const rec = loadPermissionsRecord();
  if (rec[key] === 'granted') return true;
  return false;
}

export async function requestStoragePermission(): Promise<PermissionState> {
  // IndexedDB & app-scoped cache never require Android/iOS runtime permissions or GLB saving
  return 'granted';
}

export async function requestMicrophonePermission(): Promise<PermissionState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'denied';
  }
  return withTimeout(
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((t) => t.stop());
        return 'granted' as const;
      })
      .catch(() => 'denied' as const),
    3500,
    'denied',
  );
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (Capacitor.isNativePlatform()) {
    return withTimeout(
      LocalNotifications.requestPermissions()
        .then((res) => (res.display === 'granted' ? ('granted' as const) : ('denied' as const)))
        .catch(() => 'denied' as const),
      3500,
      'denied',
    );
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return withTimeout(
    Notification.requestPermission()
      .then((res) => (res === 'granted' ? ('granted' as const) : ('denied' as const)))
      .catch(() => 'denied' as const),
    3500,
    'denied',
  );
}

export async function requestAllAppPermissions(): Promise<KarinsPermissionsRecord> {
  const storage: PermissionState = 'granted';
  const microphone = await requestMicrophonePermission();
  const notifications = await requestNotificationPermission();

  return savePermissionsRecord({
    prompted: true,
    storage,
    microphone,
    notifications,
    updatedAt: Date.now(),
  });
}

export function markPermissionsSkipped(): KarinsPermissionsRecord {
  return savePermissionsRecord({
    prompted: true,
    // Storage via IndexedDB/idb-keyval stays enabled with zero OS permissions
    storage: 'granted',
    microphone: 'denied',
    notifications: 'denied',
    updatedAt: Date.now(),
  });
}
