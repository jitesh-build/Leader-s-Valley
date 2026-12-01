// client/src/Features/Home/components/ClanEmblem.tsx
import { useClanData } from "../../../lib/ClanDataProvider";
import { initialsOf } from "../data/buildHome";
import BadgeImage from "./BadgeImage";
import ClanBadge from "./Clanbadge";

/**
 * The connected clan's real badge (the picture from Clash of Clans). Until it loads, or when no clan is
 * connected, a plain shield with the clan name's initials is shown instead.
 */
export default function ClanEmblem({ size = 40 }: { size?: number }) {
  const { overview } = useClanData();
  const clan = overview?.clan ?? null;
  return (
    <BadgeImage
      src={clan?.badge ?? null}
      name={clan?.name ?? null}
      size={size}
      fallback={<ClanBadge initials={clan ? initialsOf(clan.name) : "?"} size={size} fill="rgba(217,169,63,0.12)" stroke="#d9a93f" />}
    />
  );
}