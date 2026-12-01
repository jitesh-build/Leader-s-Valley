import { accountDataApi } from "./authApi";

/**
 * Per-account data (settings, rules, notes, sidebar state, ...) lives in the DATABASE, not in the browser.
 * This module is a small in-memory copy of it:
 *   - after sign-in, hydrateAccountStorage() loads everything from the server (AuthProvider waits for it
 *     before showing the app, so every hook can read synchronously on mount),
 *   - persistLocal() updates the copy and saves to the server a moment later.
 * Nothing is written to localStorage any more.
 *
 * Keep SYNCED_KEYS in sync with Features/Settings/dataStorage.ts (DATA_ITEMS) and the server's
 * types/accountKeys.ts. (The connected clan is not here: it comes from the account itself.)
 */
export const SYNCED_KEYS = [
  "clan-settings-v1",
  "clanwar-source-v1",
  "clanwar-rules-v1",
  "members-notes-v1",
  "role-criteria-v1",
  "role-plan-v1",
  "capital-focus-v1",
  "sidebar-collapsed",
] as const;

const cache = new Map<string, string>();
const loadListeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const DEBOUNCE_MS = 800;

/** Only save to the server while someone is signed in — toggled by AuthProvider. */
let enabled = false;
export function setCloudSyncEnabled(value: boolean): void {
  enabled = value;
}

/** Called after the account's data was loaded or cleared, so stores that read it at import time can reload. */
export function onAccountDataLoaded(listener: () => void): () => void {
  loadListeners.add(listener);
  return () => loadListeners.delete(listener);
}
const notifyLoaded = (): void => loadListeners.forEach((l) => l());

export function readPersisted(key: string): string | null {
  return cache.get(key) ?? null;
}

function schedulePush(key: string, value: string): void {
  if (!enabled) return;
  const existing = timers.get(key);
  if (existing) clearTimeout(existing);
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      accountDataApi.put(key, value).catch(() => {
        /* best-effort — the next change saves it again */
      });
    }, DEBOUNCE_MS)
  );
}

/** Updates the in-memory copy and saves to the signed-in account. (Name kept so existing callers don't change.) */
export function persistLocal(key: string, value: string): void {
  cache.set(key, value);
  schedulePush(key, value);
}

export function removePersistedLocal(key: string): void {
  cache.delete(key);
  const existing = timers.get(key);
  if (existing) clearTimeout(existing);
  timers.delete(key);
  if (enabled) accountDataApi.remove(key).catch(() => undefined);
}

/** Sends every change that is still waiting out its delay. Call before reloading the page. */
export async function flushPersisted(): Promise<void> {
  const pending = [...timers.keys()];
  for (const key of pending) {
    const t = timers.get(key);
    if (t) clearTimeout(t);
    timers.delete(key);
  }
  await Promise.all(
    pending.map((key) => {
      const value = cache.get(key);
      return value === undefined ? Promise.resolve() : accountDataApi.put(key, value).then(() => undefined, () => undefined);
    })
  );
}

/** Same as flushPersisted, for when the tab is closing (a keepalive request survives the page going away). */
function flushOnLeave(): void {
  for (const [key, t] of timers) {
    clearTimeout(t);
    const value = cache.get(key);
    if (value !== undefined) accountDataApi.put(key, value, true).catch(() => undefined);
  }
  timers.clear();
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushOnLeave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushOnLeave();
  });
}

/**
 * ONE-TIME MIGRATION (safe to delete after your existing users have signed in once):
 * data an older version of the app left in this browser's localStorage is moved into the account
 * (only for keys the account doesn't have yet), then removed from the browser.
 */
const LEGACY_LOCAL_KEYS: readonly string[] = [...SYNCED_KEYS, "clash-clan-tag-v1"];

async function migrateLegacyLocalStorage(remote: Map<string, string>): Promise<void> {
  try {
    for (const key of SYNCED_KEYS) {
      const local = window.localStorage.getItem(key);
      if (local !== null && !remote.has(key)) {
        cache.set(key, local);
        await accountDataApi.put(key, local).catch(() => undefined);
      }
    }
    for (const key of LEGACY_LOCAL_KEYS) window.localStorage.removeItem(key);
  } catch {
    /* storage blocked — nothing to migrate */
  }
}

/** Loads this account's saved data from the server into memory. Run after sign-in, before the app renders. */
export async function hydrateAccountStorage(): Promise<void> {
  const { items } = await accountDataApi.list();
  const remote = new Map(items.map((i) => [i.key, i.value]));
  cache.clear();
  for (const [k, v] of remote) cache.set(k, v);
  await migrateLegacyLocalStorage(remote);
  notifyLoaded();
}

/** Forgets everything in memory — called on logout so the next person on this device doesn't see it. */
export function clearPersistedCache(): void {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  cache.clear();
  notifyLoaded();
}