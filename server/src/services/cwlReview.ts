// server/src/services/cwlReview.ts
import type { LiveRound } from "./cwlLive";

/** The parts of a slot the review needs. */
export interface ReviewSlot {
  _id: string;
  index: number;
  teamBaseNumber: number | null;
  enemyBaseNumber: number | null;
  enemyBaseNumbers: number[];
  isMultiSelect: boolean;
  starsNeeded: number;
}

/**
 *  idle       slot not filled in, or nobody on that base
 *  pending    the player hasn't attacked yet
 *  good       attacked the assigned target and got the stars the slot asked for (or more)
 *  bad        attacked the assigned target but got fewer stars than needed -> review the plan
 *  offTarget  attacked a different base than assigned -> rule break
 *  missed     the war is over and the player never attacked
 */
export type ReviewStatus = "idle" | "pending" | "good" | "bad" | "offTarget" | "missed";

export interface SlotReview {
  slotId: string;
  status: ReviewStatus;
  stars: number | null;
  destructionPercentage: number | null;
  attackedBase: number | null;
  /** Someone else attacked this slot's target: the slot's player has to be given another base. */
  takenBy: string | null;
}

export interface FoundBreaker {
  ruleId: string;
  ruleTitle: string;
  detail: string;
  attackerTag: string;
  attackerName: string;
  attackerBase: number;
  attackedBase: number;
  allowedBases: number[];
  stars: number;
  destructionPercentage: number;
  victims: { baseNumber: number; playerTag: string; playerName: string; enemyBase: number }[];
}

/** The enemy bases a slot may attack. */
export const targetsOf = (s: ReviewSlot): number[] => (s.isMultiSelect ? s.enemyBaseNumbers : s.enemyBaseNumber !== null ? [s.enemyBaseNumber] : []);

/**
 * Compares what the slots planned with what really happened in the war.
 * Slot N: our base N attacks the target(s) of the slot. Rule breaker = attacked a base that is not a target of their slot.
 */
export function reviewSlots(slots: ReviewSlot[], live: LiveRound): { reviews: SlotReview[]; breakers: FoundBreaker[] } {
  const usByPos = new Map(live.us.map((m) => [m.mapPosition, m]));
  const ended = live.state === "warEnded";

  const reviews = new Map<string, SlotReview>();
  const breakers: FoundBreaker[] = [];

  for (const slot of slots) {
    const targets = targetsOf(slot);
    const review: SlotReview = { slotId: slot._id, status: "idle", stars: null, destructionPercentage: null, attackedBase: null, takenBy: null };
    reviews.set(slot._id, review);

    const attacker = slot.teamBaseNumber !== null ? usByPos.get(slot.teamBaseNumber) : undefined;
    if (!attacker || targets.length === 0) continue;

    const atk = attacker.attack;
    if (!atk || atk.defenderPosition === null) {
      review.status = ended && !atk ? "missed" : "pending";
      continue;
    }

    review.stars = atk.stars;
    review.destructionPercentage = atk.destructionPercentage;
    review.attackedBase = atk.defenderPosition;

    if (targets.includes(atk.defenderPosition)) {
      review.status = atk.stars >= slot.starsNeeded ? "good" : "bad";
      continue;
    }

    review.status = "offTarget";
    breakers.push({
      ruleId: "assigned-target",
      ruleTitle: "Attack only your assigned target",
      detail: `Attacked #${atk.defenderPosition} instead of ${targets.map((n) => `#${n}`).join(", ")}`,
      attackerTag: attacker.tag,
      attackerName: attacker.name,
      attackerBase: attacker.mapPosition,
      attackedBase: atk.defenderPosition,
      allowedBases: targets,
      stars: atk.stars,
      destructionPercentage: atk.destructionPercentage,
      victims: [],
    });
  }

  // Whose target was taken? Every OTHER slot that had the attacked base as a target needs a new one.
  for (const b of breakers) {
    for (const slot of slots) {
      if (slot.teamBaseNumber === null || slot.teamBaseNumber === b.attackerBase) continue;
      if (!targetsOf(slot).includes(b.attackedBase)) continue;
      const player = usByPos.get(slot.teamBaseNumber);
      if (!player) continue;
      b.victims.push({ baseNumber: slot.teamBaseNumber, playerTag: player.tag, playerName: player.name, enemyBase: b.attackedBase });
      const r = reviews.get(slot._id);
      if (r) r.takenBy = b.attackerName;
    }
  }

  return { reviews: [...reviews.values()], breakers };
}


export interface RuleSettings {
  autoEnabled: Record<string, boolean>;
  maxDown: number;
}

/**
 * Every auto-checked CWL rule, run on the live war. `slots` give the plan (for the assigned-target rule).
 * Returns one entry per player per rule broken.
 */
export function findRuleBreaks(slots: ReviewSlot[], live: LiveRound, settings: RuleSettings): { reviews: SlotReview[]; breakers: FoundBreaker[] } {
  const { reviews, breakers: offTarget } = reviewSlots(slots, live);
  const on = (id: string): boolean => settings.autoEnabled[id] === true;
  const out: FoundBreaker[] = [];

  if (on("assigned-target")) out.push(...offTarget);

  const themByPos = new Map(live.them.map((m) => [m.mapPosition, m]));
  const base = (m: LiveRound["us"][number]) => ({ attackerTag: m.tag, attackerName: m.name, attackerBase: m.mapPosition, allowedBases: [] as number[], victims: [] });

  // players who never attacked (only when the war is over)
  if (on("use-attack") && live.state === "warEnded") {
    for (const m of live.us) {
      if (m.attack) continue;
      out.push({ ...base(m), ruleId: "use-attack", ruleTitle: "Use your attack", detail: "Didn't use their attack", attackedBase: 0, stars: 0, destructionPercentage: 0 });
    }
  }

  // attacks on a base that was already 3-starred by our clan, in the order they happened
  if (on("no-repeat-three-star")) {
    const attacks = live.us.filter((m) => m.attack).map((m) => ({ m, a: m.attack! })).sort((x, y) => x.a.order - y.a.order);
    const threeStarred = new Set<string>();
    for (const { m, a } of attacks) {
      if (threeStarred.has(a.defenderTag)) {
        out.push({
          ...base(m),
          ruleId: "no-repeat-three-star",
          ruleTitle: "Don't attack a base that is already 3-starred",
          detail: `Attacked #${a.defenderPosition ?? "?"}, which was already 3-starred`,
          attackedBase: a.defenderPosition ?? 0,
          stars: a.stars,
          destructionPercentage: a.destructionPercentage,
        });
      }
      if (a.stars === 3) threeStarred.add(a.defenderTag);
    }
  }

  // hitting bases far below your own town hall
  if (on("no-hit-down")) {
    for (const m of live.us) {
      const a = m.attack;
      if (!a || a.defenderPosition === null || m.townHallLevel === null) continue;
      const them = themByPos.get(a.defenderPosition);
      if (!them || them.townHallLevel === null) continue;
      const down = m.townHallLevel - them.townHallLevel;
      if (down > settings.maxDown) {
        out.push({
          ...base(m),
          ruleId: "no-hit-down",
          ruleTitle: "Don't hit far below your town hall",
          detail: `Hit a TH${them.townHallLevel} (#${a.defenderPosition}) from TH${m.townHallLevel} — ${down} levels down (max ${settings.maxDown})`,
          attackedBase: a.defenderPosition,
          stars: a.stars,
          destructionPercentage: a.destructionPercentage,
        });
      }
    }
  }

  return { reviews, breakers: out };
}