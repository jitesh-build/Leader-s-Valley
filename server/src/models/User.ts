// server/src/models/User.ts
import { Schema, model, Document, Types } from "mongoose";

export interface UserDocument extends Document {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  /** The name the person picked at sign-up. Doesn't have to match their Clash of Clans name. */
  username?: string;
  /** Lower-cased copy of `username`, used for the case-insensitive unique check. */
  usernameLower?: string;
  /** Legacy: accounts created before usernames existed. Only used as a display fallback. */
  leaderName?: string;
  resetTokenHash: string | null;
  resetTokenExpires: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<UserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    username: { type: String, trim: true },
    // sparse: older accounts without a username don't collide with each other
    usernameLower: { type: String, unique: true, sparse: true },
    leaderName: { type: String, trim: true },
    resetTokenHash: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null },
  },
  { timestamps: true }
);

export const User = model<UserDocument>("User", UserSchema);