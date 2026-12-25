/**
 * Path-namespaced localStorage wrapper.
 * Prevents cross-game storage collisions when multiple games are hosted
 * under the same origin (e.g. `https://play.builderclub.io/<slug>/`).
 */

export function getStoragePrefix(): string {
  if (typeof window === 'undefined') return 'stadia_game:/:';
  return `stadia_game:${window.location.pathname}:`;
}

export function saveGameData<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(getStoragePrefix() + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadGameData<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(getStoragePrefix() + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function removeGameData(key: string): void {
  try {
    window.localStorage.removeItem(getStoragePrefix() + key);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}
