// server/src/services/cwlLive.ts
import { HttpError } from "../asyncHandler";
import type { RawLeagueGroup } from "../types/clash";
import { cocGet, enc } from "./clashApi";
import { findOurRoundWar } from "./clashCwl";
import { mapLeagueGroup, mapWar } from "./clashMappers";

export interface LiveAttack {
  stars: number;
  destructionPercentage: number;
  defenderTag: string;
  /** The base number of the enemy that was attacked. */
  defenderPosition: number | null;
  order: number;
}

export interface LiveMember {
  tag: string;
  name: string;
  townHallLevel: number | null;
  /** Base number in the war (1 = top). The same number the slots use. */
  mapPosition: number;
}

export interface LiveOurMember extends LiveMember {
  attack: LiveAttack | null;
}

/** One CWL round war, as the CWL page needs it. */
export interface LiveRound {
  state: string;
  season: string;
  round: number;
  /** Bases per side, straight from the game's war data (the real war size, not the CWL roster size). */
  teamSize: number;
  startTime: string | null;
  endTime: string | null;
  opponent: { name: string | null; tag: string | null; badge: string | null };
  us: LiveOurMember[];
  them: LiveMember[];
}

/** The CWL group of a clan, or null when it is not in a CWL right now. */
export async function getGroup(clanTag: string) {
  try {
    const raw = await cocGet<RawLeagueGroup>(`/clans/${enc(clanTag)}/currentwar/leaguegroup`, 120_000);
    return mapLeagueGroup(raw, clanTag);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return null;
    throw err;
  }
}

/** Our war in one round of the CWL season, or null if that round isn't available (not started / season over). */
export async function loadLiveRound(clanTag: string, season: string, round: number): Promise<LiveRound | null> {
  const group = await getGroup(clanTag);
  if (!group || group.season !== season) return null;
  const r = group.rounds.find((x) => x.round === round);
  if (!r || !r.started) return null;

  const raw = await findOurRoundWar(clanTag, season, round, r.warTags);
  if (!raw) return null;
  const mapped = mapWar(raw, clanTag);
  if (!("clan" in mapped)) return null;

  const enemyByTag = new Map(mapped.opponent.members.map((m) => [m.tag, m.mapPosition]));
  return {
    state: mapped.state,
    season,
    round,
    teamSize: mapped.teamSize ?? Math.max(mapped.clan.members.length, mapped.opponent.members.length),
    startTime: mapped.startTime,
    endTime: mapped.endTime,
    opponent: { name: mapped.opponent.name, tag: mapped.opponent.tag, badge: mapped.opponent.badge },
    us: mapped.clan.members.map((m) => {
      const a = m.attacks[0];
      return {
        tag: m.tag,
        name: m.name,
        townHallLevel: m.townHallLevel,
        mapPosition: m.mapPosition,
        attack: a
          ? {
              stars: a.stars,
              destructionPercentage: a.destructionPercentage,
              defenderTag: a.defenderTag,
              defenderPosition: enemyByTag.get(a.defenderTag) ?? null,
              order: a.order,
            }
          : null,
      };
    }),
    them: mapped.opponent.members.map((m) => ({ tag: m.tag, name: m.name, townHallLevel: m.townHallLevel, mapPosition: m.mapPosition })),
  };
}