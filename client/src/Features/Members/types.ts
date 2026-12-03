// client/src/Features/Members/types.ts
/**
 * Where each piece of member data comes from:
 *  [API]    the official Clash of Clans API (see server /api/clash/clans/:tag/members-report)
 *  [SAVED]  finished wars, CWL rounds and donations that the SERVER saved while the clan was connected.
 *           The game only shows what is happening now, so this history builds up from the day the clan is connected.
 *  [LEADER] entered by a leader inside this app (notes, watch list, CWL bonus)
 * The Members page only shows FINISHED things: no war, CWL or raid weekend that is still running.
 */

export type Role = "leader" | "coLeader" | "admin" | "member"; // "admin" = Elder
export type TabId = "war" | "cwl" | "capital" | "other";

/** Clan wars that ended in the last 30 days. [SAVED] */
export interface WarStats {
  /** Wars in that window the player was in. */
  warsPlayed: number;
  attacksUsed: number;
  attacksAvailable: number;
  missed: number;
  stars: number;
  threeStars: number;
  avgStars: number | null;
  avgDestruction: number | null;
}

export interface CwlSeasonStats {
  season: string;
  roundsPlayed: number;
  attacksUsed: number;
  missed: number;
  stars: number;
  /** Was registered for that season's CWL. */
  registered: boolean;
}

/** The last (up to 10) CWL seasons that are over. [SAVED] */
export interface CwlStats {
  /** Newest first. */
  seasons: CwlSeasonStats[];
  seasonsRegistered: number;
  seasonsPlayed: number;
  roundsPlayed: number;
  attacksUsed: number;
  missedAttacks: number;
  stars: number;
  avgStars: number | null;
  avgDestruction: number | null;
}

export interface RaidWeekendStat {
  startTime: string | null;
  endTime: string | null;
  attacksUsed: number;
  attackLimit: number;
  looted: number;
}

/** The last (up to 6) raid weekends that ended. [API] */
export interface CapitalStats {
  /** Newest first; null = not listed in that weekend. */
  weekends: (RaidWeekendStat | null)[];
  weekendsTracked: number;
  weekendsParticipated: number;
  attacksUsed: number;
  attackLimit: number;
  missedAttacks: number;
  looted: number;
}

export interface DonationStats {
  /** This season. */
  seasonDonated: number;
  seasonReceived: number;
  /** Since tracking started. */
  totalDonated: number;
  totalReceived: number;
}

export interface Member {
  tag: string;
  name: string;
  role: Role;
  townHallLevel: number;
  trophies: number;
  clanRank: number | null;
  donations: DonationStats;
  /** null = not in any war of the last 30 days. */
  war: WarStats | null;
  cwl: CwlStats;
  capital: CapitalStats;
}

export interface WarMeta {
  /** Finished wars in the window. */
  warsCount: number;
  /** Newest first. */
  wars: { endTime: string; opponent: string | null }[];
}

export interface CwlMeta {
  seasonsCount: number;
  /** Newest first, e.g. "2026-10". */
  seasons: string[];
}

export interface RaidMeta {
  weekendsTracked: number;
  /** Newest first. */
  weekends: { startTime: string | null; endTime: string | null }[];
}

export interface MembersData {
  members: Member[];
  war: WarMeta;
  cwl: CwlMeta;
  raid: RaidMeta;
  /** When the server started saving donations for this clan (totals cover the time since). */
  donationsSince: string | null;
  /** Parts the server couldn't load: "war" (private war log), "cwl", "raid". */
  unavailable: string[];
}