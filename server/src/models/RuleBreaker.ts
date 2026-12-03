// server/src/models/RuleBreaker.ts
import { Schema, model } from "mongoose";

/**
 * A player who attacked a different enemy base than the one they were assigned in a CWL war.
 * Kept AFTER the war itself is deleted (12 hours after battle day ends), so leaders can still see who broke the plan.
 * A leader can dismiss one (e.g. the change was agreed) — it is then hidden, not erased.
 */
const victimSchema = new Schema(
  {
    /** The base number (our side) of the slot whose target was taken. */
    baseNumber: Number,
    playerTag: String,
    playerName: String,
    /** Enemy base that was supposed to be theirs. */
    enemyBase: Number,
  },
  { _id: false }
);

const ruleBreakerSchema = new Schema(
  {
    clanTag: { type: String, required: true, uppercase: true },
    season: { type: String, required: true },
    round: { type: Number, required: true },
    warName: { type: String, default: "" },
    /** Which rule was broken: an auto rule id (services/cwlRuleDefs.ts) or a manual rule's id. */
    ruleId: { type: String, default: "assigned-target" },
    ruleTitle: { type: String, default: "" },
    /** One line saying what happened (or the leader's note, for a manual one). */
    detail: { type: String, default: "" },
    /** Added by a leader by hand instead of found by the auto-check. */
    manual: { type: Boolean, default: false },
    attackerTag: { type: String, required: true },
    attackerName: { type: String, required: true },
    /** The player's own base number. */
    attackerBase: { type: Number, default: 0 },
    /** Enemy base they actually attacked (0 = not about an attack). */
    attackedBase: { type: Number, default: 0 },
    /** Enemy bases they were allowed to attack (their slot's target, or its pool). */
    allowedBases: { type: [Number], default: [] },
    stars: { type: Number, default: 0 },
    destructionPercentage: { type: Number, default: 0 },
    /** Players whose assigned target was taken and who now need a new one. */
    victims: { type: [victimSchema], default: [] },
    detectedAt: { type: Date, default: Date.now },
    dismissed: { type: Boolean, default: false },
    dismissedByName: { type: String, default: null },
    dismissedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// one entry per player per rule per round
ruleBreakerSchema.index({ clanTag: 1, season: 1, round: 1, attackerTag: 1, ruleId: 1 }, { unique: true });
ruleBreakerSchema.index({ clanTag: 1, detectedAt: -1 });

export const RuleBreaker = model("RuleBreaker", ruleBreakerSchema);