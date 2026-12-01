// server/src/services/clanVerify.ts
import { HttpError } from "../asyncHandler";
import { cocGet, cocPost, enc, normalizeClanTag } from "./clashApi";
import type { RawClan } from "../types/clash";
import type { ClanRole } from "../models/ClanMembership";

export interface VerifiedMembership {
  clanTag: string;
  clanName: string;
  playerTag: string;
  playerName: string;
  role: ClanRole;
}

const ROLE_LABEL: Record<ClanRole, string> = { leader: "Leader", coLeader: "Co-leader" };

/** Most leadership accounts we'll test a token against in one attempt (a clan has 1 leader + a handful of co-leaders). */
const MAX_TOKEN_CHECKS = 20;
/** How many verifytoken calls run at the same time. */
const BATCH = 5;

/** Does this API token belong to this player? (official endpoint: POST /players/{tag}/verifytoken) */
async function tokenBelongsTo(playerTag: string, token: string): Promise<boolean> {
  try {
    const res = await cocPost<{ status?: string }>(`/players/${enc(playerTag)}/verifytoken`, { token });
    return res.status === "ok";
  } catch (err) {
    // "no such player" / "malformed token" just mean this isn't the owner; anything else (API down, key problem) is a real error
    if (err instanceof HttpError && (err.status === 400 || err.status === 404)) return false;
    throw err;
  }
}

/**
 * Proves the person really is the Leader / a Co-leader of the clan, using only the clan tag, their
 * in-game API token and the role they claim:
 *  1. load the clan and list the members who hold a leadership role,
 *  2. find which of them the token belongs to (the official API can only check a token against a
 *     given player, it can't look up the owner from the token),
 *  3. compare that player's real role with the claimed one.
 * The token is used inside this call only. It is never stored or logged.
 */
export async function verifyClanMembership(input: { clanTag: string; apiToken: string; claimedRole: string }): Promise<VerifiedMembership> {
  const clanTag = normalizeClanTag(input.clanTag);
  const token = typeof input.apiToken === "string" ? input.apiToken.trim() : "";

  if (token.length < 6 || token.length > 64 || /\s/.test(token)) {
    throw new HttpError(400, "Enter the API token from the game: Settings → More Settings → API Token.");
  }
  if (input.claimedRole !== "leader" && input.claimedRole !== "coLeader") {
    throw new HttpError(400, "Choose whether you're the Leader or a Co-leader.");
  }
  const claimed: ClanRole = input.claimedRole;

  // short cache: a promotion / demotion in the game should show up quickly
  const clan = await cocGet<RawClan>(`/clans/${enc(clanTag)}`, 5_000);
  const clanName = clan.name || clanTag;
  const members = clan.memberList ?? [];

  const asRole = (r: string | undefined): ClanRole | null => (r === "leader" ? "leader" : r === "coLeader" ? "coLeader" : null);
  const leadership = members.filter((m) => asRole(m.role) !== null);
  if (!leadership.some((m) => asRole(m.role) === claimed)) {
    throw new HttpError(403, `${clanName} has no ${ROLE_LABEL[claimed]} right now. Check the clan tag and the role you picked.`);
  }

  // test the claimed role first, so the common case needs the fewest calls
  const candidates = [...leadership.filter((m) => asRole(m.role) === claimed), ...leadership.filter((m) => asRole(m.role) !== claimed)].slice(0, MAX_TOKEN_CHECKS);

  for (let i = 0; i < candidates.length; i += BATCH) {
    const batch = candidates.slice(i, i + BATCH);
    const results = await Promise.all(batch.map((m) => tokenBelongsTo(m.tag, token)));
    const index = results.findIndex(Boolean);
    if (index === -1) continue;

    const owner = batch[index];
    const actual = owner ? asRole(owner.role) : null;
    if (!owner || !actual) break;
    if (actual !== claimed) {
      throw new HttpError(403, `That token belongs to ${owner.name}, who is the ${ROLE_LABEL[actual]} of ${clanName}. Choose "${ROLE_LABEL[actual]}" instead.`);
    }
    return { clanTag: clan.tag || clanTag, clanName, playerTag: owner.tag, playerName: owner.name, role: actual };
  }

  throw new HttpError(
    403,
    `That API token doesn't belong to a ${ROLE_LABEL[claimed]} of ${clanName}. Check the API token (it can change — get a fresh one in the game), the clan tag, and the role.`
  );
}