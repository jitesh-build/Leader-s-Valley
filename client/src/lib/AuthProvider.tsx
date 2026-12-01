// client/src/lib/AuthProvider.tsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi, clanApi, type AccountClan, type AccountProfile, type ConnectClanInput } from "./authApi";
import { clearPersistedCache, flushPersisted, hydrateAccountStorage, setCloudSyncEnabled } from "./persist";

type Status = "loading" | "authed" | "anon";

export interface AuthState {
  status: Status;
  user: AccountProfile | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, username: string) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<{ message: string; devResetUrl?: string }>;
  resetPassword: (token: string, password: string) => Promise<void>;
  /** Saves anything pending and reloads the page, so everything is read fresh from the account. */
  resync: () => Promise<void>;
  /** Verifies the person leads / co-leads the clan (using their in-game API token), then connects it. Throws ApiError with a readable message. */
  connectClan: (input: ConnectClanInput) => Promise<AccountClan>;
  disconnectClan: (clanTag: string) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Loads the session once on mount, and exposes sign-in / sign-up / sign-out to the rest of the app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<AccountProfile | null>(null);

  /** Loads the account's saved data BEFORE the app renders, so every hook can read it straight away. */
  const afterSignedIn = useCallback(async (u: AccountProfile) => {
    setCloudSyncEnabled(false);
    await hydrateAccountStorage();
    setCloudSyncEnabled(true);
    setUser(u);
    setStatus("authed");
  }, []);

  useEffect(() => {
    setCloudSyncEnabled(false);
    authApi
      .me()
      .then(({ user: u }) => afterSignedIn(u))
      .catch(() => {
        setStatus("anon");
      });
  }, [afterSignedIn]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { user: u } = await authApi.login(email, password);
      await afterSignedIn(u);
    },
    [afterSignedIn]
  );

  const signup = useCallback(
    async (email: string, password: string, username: string) => {
      const { user: u } = await authApi.register(email, password, username);
      await afterSignedIn(u);
    },
    [afterSignedIn]
  );

  const logout = useCallback(async () => {
    await flushPersisted();
    setCloudSyncEnabled(false);
    try {
      await authApi.logout();
    } finally {
      clearPersistedCache();
      setUser(null);
      setStatus("anon");
    }
  }, []);

  const resetPassword = useCallback(
    async (token: string, password: string) => {
      const { user: u } = await authApi.resetPassword(token, password);
      await afterSignedIn(u);
    },
    [afterSignedIn]
  );

  const resync = useCallback(async () => {
    await flushPersisted();
    window.location.reload();
  }, []);

  const connectClan = useCallback(async (input: ConnectClanInput) => {
    const { clan, clans } = await clanApi.connect(input);
    setUser((prev) => (prev ? { ...prev, clans } : prev));
    return clan;
  }, []);

  const disconnectClan = useCallback(async (clanTag: string) => {
    const { clans } = await clanApi.disconnect(clanTag);
    setUser((prev) => (prev ? { ...prev, clans } : prev));
  }, []);

  const value = useMemo<AuthState>(
    () => ({ status, user, login, signup, logout, forgotPassword: authApi.forgotPassword, resetPassword, resync, connectClan, disconnectClan }),
    [status, user, login, signup, logout, resetPassword, resync, connectClan, disconnectClan]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Session state and sign-in/out actions. Must be used inside <AuthProvider />. */
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider />");
  return ctx;
}


/**
 * The name the app calls the signed-in leader: their Clash of Clans name, taken from the in-game API token
 * check when they connected the clan. Before a clan is connected it falls back to their username.
 */
export function useDisplayName(): string {
  const { user } = useAuth();
  return user?.clans[0]?.playerName ?? user?.username ?? "Leader";
}