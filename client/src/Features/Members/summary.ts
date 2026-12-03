// client/src/Features/Members/summary.ts
import { Eye, Gift, Landmark, Medal, ShieldAlert, Star, Swords, Target, Trophy, Users } from "lucide-react";
import type { Stat } from "../Home/types";
import { formatNumber } from "./format";
import type { Member, MembersData, TabId } from "./types";

const sum = (list: Member[], f: (m: Member) => number): number => list.reduce((s, m) => s + f(m), 0);

export interface SummaryContext {
  data: MembersData | null;
  watchCount: number;
  /** Players a leader marked as CWL bonus holders. */
  bonusCount: number;
}

/** The four cards under the tabs. Finished wars, CWL seasons and raid weekends only. */
export function buildSummary(tab: TabId, all: Member[], ctx: SummaryContext): Stat[] {
  switch (tab) {
    case "war": {
      const used = sum(all, (m) => m.war?.attacksUsed ?? 0);
      const avail = sum(all, (m) => m.war?.attacksAvailable ?? 0);
      const missed = sum(all, (m) => m.war?.missed ?? 0);
      const wars = ctx.data?.war.warsCount ?? 0;
      return [
        { label: "Wars tracked", value: String(wars), sub: "ended in the last 60 days", icon: Swords, tone: "gold" },
        { label: "Attacks used", value: avail ? `${Math.round((used / avail) * 100)}%` : "—", sub: avail ? `${used} of ${avail} attacks` : "No finished wars yet", icon: Target, tone: "purple" },
        { label: "War stars", value: formatNumber(sum(all, (m) => m.war?.stars ?? 0)), sub: `${sum(all, (m) => m.war?.threeStars ?? 0)} three-star hits`, icon: Star, tone: "blue" },
        { label: "Missed attacks", value: String(missed), sub: `${all.filter((m) => (m.war?.missed ?? 0) > 0).length} players`, icon: ShieldAlert, tone: "red" },
      ];
    }
    case "cwl": {
      const seasons = ctx.data?.cwl.seasonsCount ?? 0;
      const missed = sum(all, (m) => m.cwl.missedAttacks);
      return [
        { label: "Seasons tracked", value: String(seasons), suffix: "/ 10", sub: "finished CWL seasons", icon: Users, tone: "gold" },
        { label: "CWL stars", value: formatNumber(sum(all, (m) => m.cwl.stars)), sub: `${sum(all, (m) => m.cwl.attacksUsed)} attacks`, icon: Star, tone: "blue" },
        { label: "Bonus holders", value: String(ctx.bonusCount), sub: "marked by you", icon: Medal, tone: "purple" },
        { label: "Missed attacks", value: String(missed), sub: `${all.filter((m) => m.cwl.missedAttacks > 0).length} players`, icon: ShieldAlert, tone: "red" },
      ];
    }
    case "capital": {
      const used = sum(all, (m) => m.capital.attacksUsed);
      const limit = sum(all, (m) => m.capital.attackLimit);
      const looted = sum(all, (m) => m.capital.looted);
      const missed = sum(all, (m) => m.capital.missedAttacks);
      const weekends = ctx.data?.raid.weekendsTracked ?? 0;
      return [
        { label: "Weekends tracked", value: String(weekends), suffix: "/ 10", sub: "finished raid weekends", icon: Landmark, tone: "gold" },
        { label: "Raid attacks", value: String(used), suffix: `/ ${limit}`, sub: limit ? `${Math.round((used / limit) * 100)}% used` : "No raid weekends yet", icon: Target, tone: "purple" },
        { label: "Gold looted", value: formatNumber(looted), sub: used ? `${formatNumber(Math.round(looted / used))} per attack` : "—", icon: Landmark, tone: "blue" },
        { label: "Missed attacks", value: String(missed), sub: `${all.filter((m) => m.capital.missedAttacks > 0).length} players`, icon: ShieldAlert, tone: "red" },
      ];
    }
    case "other": {
      const given = sum(all, (m) => m.donations.totalDonated);
      const received = sum(all, (m) => m.donations.totalReceived);
      const season = sum(all, (m) => m.donations.seasonDonated);
      const top = [...all].sort((a, b) => b.trophies - a.trophies)[0];
      return [
        { label: "Donated (total)", value: formatNumber(given), sub: `${formatNumber(received)} received`, icon: Gift, tone: "gold" },
        { label: "This season", value: formatNumber(season), sub: "donated by the clan so far", icon: Gift, tone: "blue" },
        { label: "Average trophies", value: all.length ? formatNumber(Math.round(sum(all, (m) => m.trophies) / all.length)) : "—", sub: top ? `Top: ${top.name}` : "—", icon: Trophy, tone: "purple" },
        { label: "Watch list", value: String(ctx.watchCount), sub: "flagged by leaders", icon: Eye, tone: "red" },
      ];
    }
  }
}