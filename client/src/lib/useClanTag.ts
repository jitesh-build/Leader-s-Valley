import { useCallback } from "react";
import { useAuth } from "./AuthProvider";

/**
 * The clan this account is connected to ("#TAG"), or null if none yet.
 * It comes from the account in the database, where it was saved after the person proved they lead / co-lead it.
 *
 * Accounts hold one clan for now; when they can hold several, this is the one place to pick the "active" clan.
 *
 * setClanTag(null) disconnects the clan. Passing a tag does nothing on purpose: connecting is done by
 * <ClanTagForm /> (it verifies ownership and saves the clan), so by the time a form calls onSave(tag) it is already saved.
 */
export function useClanTag(): { clanTag: string | null; setClanTag: (tag: string | null) => void } {
  const { user, disconnectClan } = useAuth();
  const clanTag = user?.clans[0]?.clanTag ?? null;

  const setClanTag = useCallback(
    (tag: string | null) => {
      if (tag === null && clanTag !== null) void disconnectClan(clanTag).catch(() => undefined);
    },
    [clanTag, disconnectClan]
  );

  return { clanTag, setClanTag };
}