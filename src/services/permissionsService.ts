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

export function hasPromptedPermissions(): boolean {
  return loadPermissionsRecord().prompted;
}

export function isPermissionGranted(key: PermissionKey): boolean {
  const rec = loadPermissionsRecord();
  if (rec[key] === 'denied') return false;
  if (rec[key] === 'granted') return true;
  // On web, storage is managed by the browser unless explicitly denied
  if (key === 'storage' && !Capacitor.isNativePlatform()) return true;
  return false;
}

export async function requestStoragePermission(): Promise<PermissionState> {
  if (!Capacitor.isNativePlatform()) {
    try {
      // Verify localStorage works as web storage capability check
      const probeKey = '__karins_storage_probe__';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return 'granted';
    } catch {
      return 'denied';
    }
  }
  // Capacitor Android 10+ uses app-scoped storage & MediaStore automatically without blocking
  try {
    const probeKey = '__karins_storage_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return 'granted';
  } catch {
    return 'denied';
  }
}

export async function requestMicrophonePermission(): Promise<PermissionState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'denied';
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch {
    return 'denied';
  }
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const res = await Notification.requestPermission();
    return res === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function requestAllAppPermissions(): Promise<KarinsPermissionsRecord> {
  const storage = await requestStoragePermission();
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
  const isNative = Capacitor.isNativePlatform();
  return savePermissionsRecord({
    prompted: true,
    // Keep web storage available unless probe fails; mark audio/notifications denied until enabled
    storage: isNative ? 'denied' : 'granted',
    microphone: 'denied',
    notifications: 'denied',
    updatedAt: Date.now(),
  });
}
