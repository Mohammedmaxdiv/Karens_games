import { lazy, type ComponentType } from 'react';

const RELOAD_GUARD_KEY = 'karins_dynamic_import_reload_at';
const RELOAD_COOLDOWN_MS = 10_000;

function isChunkLoadError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('loading chunk')
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => globalThis.setTimeout(resolve, ms));
}

/**
 * Wraps React.lazy dynamic imports with automatic transient retries and a
 * one-time reload recovery when the dev server or deployed chunk hash rotates.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    const delays = [0, 250, 700];
    let lastError: unknown;

    for (let i = 0; i < delays.length; i++) {
      if (delays[i] > 0) {
        await delay(delays[i]);
      }
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.removeItem(RELOAD_GUARD_KEY);
          } catch {
            // Ignore restricted sessionStorage
          }
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isChunkLoadError(err)) {
          throw err;
        }
      }
    }

    if (typeof window !== 'undefined' && isChunkLoadError(lastError)) {
      try {
        const lastReloadRaw = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
        const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
        if (!Number.isFinite(lastReloadAt) || Date.now() - lastReloadAt > RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
          window.location.reload();
          // Keep promise pending briefly while browser navigates/reloads
          await delay(5_000);
        }
      } catch {
        // Ignore sessionStorage restrictions and fall through to ErrorBoundary
      }
    }

    throw lastError;
  });
}
