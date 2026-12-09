import mongoose, { Document, Schema, Model } from "mongoose";

/**
 * Ephemeral "who is editing now" marker for a magazine. One document per
 * member/editor, refreshed by a heartbeat from the editor client. The TTL index
 * removes stale rows automatically, so a crashed tab never leaves a ghost
 * editor behind.
 */
export interface IMagazinePresence extends Document {
  _id:      mongoose.Types.ObjectId;
  magazine: mongoose.Types.ObjectId; // ref Magazine
  group:    mongoose.Types.ObjectId; // ref Group
  user:     mongoose.Types.ObjectId; // ref User
  lastSeen: Date;
  createdAt: Date;
  updatedAt: Date;
}

const magazinePresenceSchema = new Schema<IMagazinePresence>(
  {
    magazine: { type: Schema.Types.ObjectId, ref: "Magazine", required: true },
    group:    { type: Schema.Types.ObjectId, ref: "Group",    required: true },
    user:     { type: Schema.Types.ObjectId, ref: "User",     required: true },
    lastSeen: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

// One presence row per editor per magazine.
magazinePresenceSchema.index({ magazine: 1, user: 1 }, { unique: true });
// Drop rows shortly after their heartbeat stops.
magazinePresenceSchema.index({ lastSeen: 1 }, { expireAfterSeconds: 120 });

export const MagazinePresence: Model<IMagazinePresence> =
  mongoose.models.MagazinePresence ??
  mongoose.model<IMagazinePresence>("MagazinePresence", magazinePresenceSchema);
