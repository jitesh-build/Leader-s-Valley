// server/src/models/War.ts
import { Schema, model, Document, Types } from "mongoose";
import { WAR_MODES, WarMode } from "../types/warModes";

export interface WarDocument extends Document {
  _id: Types.ObjectId;
  name: string;
  mode: WarMode;
  size: number;
  leagueTier: string;
  clanTag: string;
  /** CWL season, normally "YYYY-MM" like the game writes it, but any text is accepted. null = not linked to a CWL round (no live data). */
  season: string | null;
  /** CWL round (the game has 1-7, but nothing here enforces it). */
  round: number | null;
  /** When battle day starts / ends (from the game). The war is deleted 12 hours after battleEndTime. */
  battleStartTime: Date | null;
  battleEndTime: Date | null;
  opponentName: string;
  /** "preparation" | "inWar" | "warEnded" | "" */
  state: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const WarSchema = new Schema<WarDocument>(
  {
    name: { type: String, required: true, trim: true },
    mode: { type: String, required: true, enum: WAR_MODES },
    size: { type: Number, required: true, min: 1, max: 50 },
    leagueTier: { type: String, default: "" },
    clanTag: { type: String, default: "", uppercase: true },
    season: { type: String, default: null },
    round: { type: Number, default: null, min: 1 },
    battleStartTime: { type: Date, default: null },
    battleEndTime: { type: Date, default: null },
    opponentName: { type: String, default: "" },
    state: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// One war per clan per CWL round.
WarSchema.index({ clanTag: 1, season: 1, round: 1 }, { unique: true, partialFilterExpression: { season: { $type: "string" } } });
WarSchema.index({ clanTag: 1, createdAt: -1 });

export const War = model<WarDocument>("War", WarSchema);