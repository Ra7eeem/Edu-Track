import mongoose, { Document, Schema, Model } from "mongoose";

export interface IMagazine extends Document {
  _id:        mongoose.Types.ObjectId;
  group:      mongoose.Types.ObjectId;   // ref Group
  isPublished: boolean;                  // false = draft, only editors see it
  editorTeams: mongoose.Types.ObjectId[]; // ref Team — every active member can edit
  createdAt:  Date;
  updatedAt:  Date;
}

const magazineSchema = new Schema<IMagazine>(
  {
    group:       { type: Schema.Types.ObjectId, ref: "Group", required: true },
    isPublished: { type: Boolean, default: false },
    editorTeams: [{ type: Schema.Types.ObjectId, ref: "Team" }],
  },
  { timestamps: true }
);

// One magazine per group
magazineSchema.index({ group: 1 }, { unique: true });

export const Magazine: Model<IMagazine> =
  mongoose.models.Magazine ?? mongoose.model<IMagazine>("Magazine", magazineSchema);
