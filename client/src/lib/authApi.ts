const API_BASE: string = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type ClanRole = "leader" | "coLeader";

/** A clan this account has proven it leads / co-leads. */
export interface AccountClan {
  clanTag: string;
  clanName: string;
  role: ClanRole;
  playerTag: string;
  playerName: string;
  verifiedAt: string;
}

export interface AccountProfile {
  id: string;
  email: string;
  /** The name picked at sign-up (not the Clash of Clans name). */
  username: string;
  clans: AccountClan[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. It may be waking up — try again in a moment.");
  }
  if (res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export const authApi = {
  me: () => request<{ user: AccountProfile }>("/api/auth/me"),
  register: (email: string, password: string, username: string) =>
    request<{ user: AccountProfile }>("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password, username }) }),
  login: (email: string, password: string) =>
    request<{ user: AccountProfile }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
  forgotPassword: (email: string) =>
    request<{ message: string; devResetUrl?: string }>("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (token: string, password: string) =>
    request<{ user: AccountProfile }>("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }),
  deleteAccount: () => request<void>("/api/auth/account", { method: "DELETE" }),
};

export interface AccountDataItem {
  key: string;
  value: string;
  updatedAt: string;
}

export const accountDataApi = {
  list: () => request<{ items: AccountDataItem[] }>("/api/account/data"),
  put: (key: string, value: string, keepalive = false) =>
    request<AccountDataItem>(`/api/account/data/${encodeURIComponent(key)}`, { method: "PUT", body: JSON.stringify({ value }), keepalive }),
  remove: (key: string) => request<void>(`/api/account/data/${encodeURIComponent(key)}`, { method: "DELETE" }),
  removeAll: () => request<void>("/api/account/data", { method: "DELETE" }),
};

export interface ConnectClanInput {
  clanTag: string;
  /** From the game: Settings → More Settings → API Token. Sent once to verify, never stored. */
  apiToken: string;
  role: ClanRole;
  /** Switching clans: the old connection is only removed once the new one is verified. */
  replaceExisting?: boolean;
}

export const clanApi = {
  list: () => request<{ clans: AccountClan[] }>("/api/account/clans"),
  connect: (input: ConnectClanInput) => request<{ clan: AccountClan; clans: AccountClan[] }>("/api/account/clans", { method: "POST", body: JSON.stringify(input) }),
  disconnect: (clanTag: string) => request<{ clans: AccountClan[] }>(`/api/account/clans/${encodeURIComponent(clanTag)}`, { method: "DELETE" }),
};