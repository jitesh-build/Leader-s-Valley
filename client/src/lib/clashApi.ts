// client/src/lib/clashApi.ts
/**
 * Client for THIS site's own backend (`/api/clash/...`).
 * The Clash of Clans API key stays on the server — the browser never sees it.
 */

const API_BASE: string = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/clash${path}`, signal ? { signal } : {});
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(0, "Can't reach the server. It may be waking up — try again in a moment.");
  }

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

/** Valid tag characters in Clash of Clans. */
const TAG_RE = /^#?[0289PYLQGRJCUV]{3,15}$/;

/** "2pp0jccl" / "#2PP0JCCL" / "#2PPOJCCL" (letter O) -> "#2PP0JCCL". null if it can't be a clan tag. */
export function parseClanTag(input: string): string | null {
  const t = input.trim().toUpperCase().replace(/O/g, "0");
  if (!TAG_RE.test(t)) return null;
  return t.startsWith("#") ? t : `#${t}`;
}

// ---- Response shapes of the backend's /api/clash routes (only what the site reads) ----

export interface ApiWarAttack {
  defenderTag: string;
  stars: number;
  destructionPercentage: number;
  order: number;
  observedAt?: string | null;
}

export interface ApiWarMember {
  tag: string;
  name: string;
  townHallLevel: number | null;
  mapPosition: number;
  attacks: ApiWarAttack[];
  opponentAttacks: number;
}

export interface ApiWarSide {
  tag: string | null;
  name: string | null;
  badge: string | null;
  level: number | null;
  attacks: number;
  stars: number;
  destructionPercentage: number;
  members: ApiWarMember[];
}

export interface ApiWar {
  /** "preparation" | "inWar" | "warEnded" */
  state: string;
  teamSize: number | null;
  attacksPerMember: number | null;
  preparationStartTime: string | null;
  startTime: string | null;
  endTime: string | null;
  clan: ApiWarSide;
  opponent: ApiWarSide;
}

/** The backend answers `{ state: "notInWar" }` when there is no war. */
export type ApiWarResponse = ApiWar | { state: "notInWar" };

export interface ApiCwlCurrent {
  season: string | null;
  groupState: string | null;
  round: number | null;
  war: ApiWarResponse | null;
}

export function isActiveWar(w: ApiWarResponse): w is ApiWar {
  return "clan" in w;
}

/** One war as the Home page shows it (regular war, or our war in the newest CWL round). */
export interface ApiOverviewWar {
  kind: "war" | "cwl";
  round: number | null;
  /** "preparation" | "inWar" | "warEnded" */
  state: string;
  teamSize: number;
  attacksPerMember: number;
  preparationStartTime: string | null;
  startTime: string | null;
  endTime: string | null;
  us: { tag: string | null; name: string | null; badge: string | null; stars: number; attacks: number; destructionPercentage: number };
  them: { tag: string | null; name: string | null; badge: string | null; stars: number; attacks: number; destructionPercentage: number };
}

export interface ApiHealthMetric {
  id: string;
  label: string;
  /** What the measure checks, shown in the "choose measures" menu. */
  description: string;
  /** 0-100, or null when the game doesn't give us the data right now. */
  value: number | null;
  detail: string;
}

/** Everything the Home page and the sidebar need — from GET /api/clash/clans/:tag/overview. */
export interface ApiOverview {
  fetchedAt: string;
  clan: {
    tag: string;
    name: string;
    description: string;
    badge: string | null;
    level: number | null;
    points: number | null;
    memberCount: number;
    isWarLogPublic: boolean;
    war: { frequency: string | null; wins: number; ties: number; losses: number; winStreak: number };
    /** e.g. "Crystal League II" (null when unranked) */
    warLeague: string | null;
    /** e.g. "Crystal II" (null when unranked) */
    leagueTier: string | null;
  };
  members: {
    total: number;
    averageTownHall: number | null;
    donatingMembers: number;
    roles: { leader: number; coLeader: number; elder: number; member: number };
  };
  capital: { hallLevel: number | null; districtCount: number; league: string | null; points: number | null };
  raid: {
    state: string | null;
    startTime: string | null;
    endTime: string | null;
    attacksUsed: number;
    attackLimit: number;
    totalLoot: number;
  } | null;
  war: ApiOverviewWar | null;
  cwl: { state: string | null; season: string | null; round: number | null; roundsStarted: number } | null;
  /** The current Gold Pass season, used as "the season". */
  season: { startTime: string | null; endTime: string | null } | null;
  health: { score: number | null; metrics: ApiHealthMetric[] };
  /** Parts that could not be loaded: "war" (private war log), "raid", "cwl", "season". */
  unavailable: string[];
}

/** A clan member with the data the game really provides (GET /api/clash/clans/:tag/roster). */
export interface ApiRosterMember {
  tag: string;
  name: string;
  role: "leader" | "coLeader" | "elder" | "member";
  townHallLevel: number | null;
  trophies: number | null;
  clanRank: number | null;
  /** Donations this season. */
  donations: number;
  donationsReceived: number;
  /** Attacks in the current / just-ended war. null = not in that war (or no war). */
  war: { attacksUsed: number; attacksAvailable: number; stars: number } | null;
  /** Attacks in the latest capital raid weekend. null = not listed for it. */
  raid: { attacksUsed: number; attackLimit: number; looted: number } | null;
}

export interface ApiRoster {
  clanTag: string;
  members: ApiRosterMember[];
  war: { state: string; teamSize: number; attacksPerMember: number; endTime: string | null } | null;
  raid: { state: string | null } | null;
  unavailable: string[];
}

/** Server check: is the Clash of Clans key set up? */
export interface ApiStatus {
  configured: boolean;
  allowedClanCount: number;
}

//CODE UPDATE START
// ---- Clan Capital (GET /api/clash/clans/:tag/capital?seasons=N) ----

export interface ApiCapitalDistrict {
  id: number;
  name: string;
  /** The district hall level (for "Capital Peak" this is the Capital Hall level). */
  level: number;
}

/** One clan member's result in one raid weekend. */
export interface ApiRaidMember {
  tag: string;
  name: string;
  attacks: number;
  /** Base + bonus attacks. */
  attackLimit: number;
  /** Capital gold looted. */
  looted: number;
}

/** An enemy capital we raided (attackLog) or a clan that raided us (defenseLog). */
export interface ApiRaidEnemy {
  name: string;
  level: number | null;
  districtCount: number;
  districtsDestroyed: number;
  attackCount: number;
}

/** One raid weekend. */
export interface ApiRaidSeason {
  /** "ongoing" | "ended" */
  state: string;
  /** ISO 8601 (the backend converts the game's "20240301T070000.000Z" format). */
  startTime: string | null;
  endTime: string | null;
  totalLoot: number;
  totalAttacks: number;
  /** Sum of every member's attack limit. */
  attackLimit: number;
  districtsDestroyed: number;
  offensiveReward: number;
  defensiveReward: number;
  attackLog: ApiRaidEnemy[];
  defenseLog: ApiRaidEnemy[];
  members: ApiRaidMember[];
}

export interface ApiCapital {
  /** null = the clan hasn't unlocked the Clan Capital. */
  capitalHallLevel: number | null;
  districts: ApiCapitalDistrict[];
  /** e.g. "Crystal League II" (null when unranked) */
  capitalLeague: string | null;
  capitalPoints: number | null;
  /** Newest first. */
  raidSeasons: ApiRaidSeason[];
  /** Current clan members (so people who left don't show up as raiders). */
  clanMembers: { tag: string; name: string }[];
}

// ---- Members page (GET /api/clash/clans/:tag/members-report) ----

export interface ApiReportMember {
  tag: string;
  name: string;
  role: "leader" | "coLeader" | "elder" | "member";
  townHallLevel: number | null;
  trophies: number | null;
  clanRank: number | null;
  /** This season. */
  donations: number;
  donationsReceived: number;
  /** Since the server started tracking the clan (never lower than this season). */
  donationTotal: { donated: number; received: number };
}

export interface ApiReportAttack {
  stars: number;
  destructionPercentage: number;
}

/** A regular war that has ended (the last 30 days). */
export interface ApiReportWar {
  key: string;
  endTime: string;
  opponent: { name: string | null; tag: string | null };
  teamSize: number;
  attacksPerMember: number;
  members: { tag: string; attacks: ApiReportAttack[] }[];
}

export interface ApiReportCwlRound {
  round: number;
  endTime: string;
  opponent: string | null;
  members: { tag: string; attacks: ApiReportAttack[] }[];
}

/** A Clan War League season that is over. */
export interface ApiReportCwlSeason {
  /** e.g. "2026-10" */
  season: string;
  roundsSaved: number;
  /** Everyone registered for that CWL. */
  registered: string[];
  rounds: ApiReportCwlRound[];
}

export interface ApiMembersReport {
  clanTag: string;
  fetchedAt: string;
  members: ApiReportMember[];
  /** Regular wars that ended in the last 30 days, newest first. */
  wars: ApiReportWar[];
  /** The last 10 CWL seasons that are over, newest first. */
  cwlSeasons: ApiReportCwlSeason[];
  /** The last 6 raid weekends that ended, newest first. */
  raids: { state: string | null; startTime: string | null; endTime: string | null; totalLoot: number; members: ApiRaidMember[] }[];
  /** When the server started saving this clan's donations (totals cover the time since). */
  tracking: { donationsSince: string | null };
  /** Parts that could not be loaded: "war", "cwl", "raid". */
  unavailable: string[];
}

//CODE UPDATE END

const tagPath = (tag: string): string => `/clans/${encodeURIComponent(tag)}`;

export const clashApi = {
  /** Is the server's Clash of Clans key configured? (never returns the key) */
  getStatus: (signal?: AbortSignal) => request<ApiStatus>("/status", signal),
  /** Basic clan info — used to check that a tag exists. */
  getClan: (tag: string, signal?: AbortSignal) => request<ApiOverview["clan"]>(tagPath(tag), signal),
  /** Every member with donations and attacks in the current war / latest raid weekend. */
  getRoster: (tag: string, signal?: AbortSignal) => request<ApiRoster>(`${tagPath(tag)}/roster`, signal),
  /** Clan, members, capital, war, CWL, season and health in one request. */
  getOverview: (tag: string, signal?: AbortSignal) => request<ApiOverview>(`${tagPath(tag)}/overview`, signal),
  /** The regular clan war happening now. */
  getCurrentWar: (tag: string, signal?: AbortSignal) => request<ApiWarResponse>(`${tagPath(tag)}/war`, signal),
  /** The clan's war in the newest Clan War League round. */
  getCwlCurrent: (tag: string, signal?: AbortSignal) => request<ApiCwlCurrent>(`${tagPath(tag)}/cwl/current`, signal),
  /** Capital districts + league and the last `seasons` raid weekends (newest first). */
  getCapital: (tag: string, seasons: number, signal?: AbortSignal) =>
    request<ApiCapital>(`${tagPath(tag)}/capital?limit=${encodeURIComponent(String(seasons))}`, signal),
  /** Everything the Members page needs: roster, current war, CWL rounds, recent raid weekends. */
  getMembersReport: (tag: string, signal?: AbortSignal) => request<ApiMembersReport>(`${tagPath(tag)}/members-report`, signal),
};