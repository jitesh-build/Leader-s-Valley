// server/src/models/CwlRules.ts
import { Schema, model } from "mongoose";

/** One clan's CWL rule settings: which auto-checks are on, and the leader's own manual rules. */
const manualSchema = new Schema({ id: { type: String, required: true }, title: { type: String, required: true, trim: true, maxlength: 120 } }, { _id: false });

const cwlRulesSchema = new Schema(
  {
    clanTag: { type: String, required: true, unique: true, uppercase: true },
    /** rule id -> on/off, for the auto-checked rules (see services/cwlRuleDefs.ts). Missing = the rule's default. */
    autoEnabled: { type: Map, of: Boolean, default: {} },
    /** "Don't hit more than this many town halls below your own" (used by the no-hit-down rule). */
    maxDown: { type: Number, default: 2, min: 0, max: 10 },
    manual: { type: [manualSchema], default: undefined },
  },
  { timestamps: true }
);

export const CwlRules = model("CwlRules", cwlRulesSchema);