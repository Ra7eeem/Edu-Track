import mongoose, { Document, Schema, Model } from "mongoose";

export type MagazinePageTheme = "paper" | "emerald" | "midnight" | "gold";
export type MagazinePageLayout = "flow" | "canvas";

export interface IMagazinePage extends Document {
  _id:      mongoose.Types.ObjectId;
  magazine: mongoose.Types.ObjectId;  // ref Magazine
  order:    number;                   // 1-based, enforced by application layer
  title?:    string | null;           // optional page / cover headline
  subtitle?: string | null;           // optional page / cover subheadline
  theme:    MagazinePageTheme;        // visual theme for the reader
  layout:   MagazinePageLayout;       // flow = stacked blocks, canvas = free placement
  isCover:  boolean;                  // cover pages get a larger, editorial layout
  createdAt: Date;
  updatedAt: Date;
}

const magazinePageSchema = new Schema<IMagazinePage>(
  {
    magazine: { type: Schema.Types.ObjectId, ref: "Magazine", required: true },
    order:    { type: Number, required: true, min: 1 },
    title:    { type: String, trim: true, maxlength: 160, default: null },
    subtitle: { type: String, trim: true, maxlength: 240, default: null },
    theme:    {
      type: String,
      enum: ["paper", "emerald", "midnight", "gold"],
      default: "paper",
    },
    layout:   {
      type: String,
      enum: ["flow", "canvas"],
      default: "flow",
    },
    isCover:  { type: Boolean, default: false },
  },
  { timestamps: true }
);

magazinePageSchema.index({ magazine: 1, order: 1 });

export const MagazinePage: Model<IMagazinePage> =
  mongoose.models.MagazinePage ??
  mongoose.model<IMagazinePage>("MagazinePage", magazinePageSchema);
