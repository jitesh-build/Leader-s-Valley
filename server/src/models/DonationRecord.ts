// server/src/models/DonationRecord.ts
import { Schema, model } from "mongoose";

/**
 * How much one player donated / received in one Gold Pass season while in a tracked clan.
 * The game only gives the CURRENT season's numbers (they reset every season), so the server keeps the
 * highest value it has seen for each season. Adding the seasons up gives "since we started tracking".
 */
const donationRecordSchema = new Schema(
  {
    clanTag: { type: String, required: true, uppercase: true },
    playerTag: { type: String, required: true, uppercase: true },
    name: { type: String, required: true },
    /** ISO start time of the Gold Pass season (changes when the donation counters reset). */
    season: { type: String, required: true },
    donated: { type: Number, default: 0 },
    received: { type: Number, default: 0 },
  },
  { timestamps: true }
);

donationRecordSchema.index({ clanTag: 1, playerTag: 1, season: 1 }, { unique: true });

export const DonationRecord = model("DonationRecord", donationRecordSchema);