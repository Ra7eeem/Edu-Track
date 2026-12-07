import mongoose, { Document, Schema, Model } from "mongoose";

export interface IMagazinePage extends Document {
  _id:      mongoose.Types.ObjectId;
  magazine: mongoose.Types.ObjectId;  // ref Magazine
  order:    number;                   // 1-based, enforced by application layer
  createdAt: Date;
  updatedAt: Date;
}

const magazinePageSchema = new Schema<IMagazinePage>(
  {
    magazine: { type: Schema.Types.ObjectId, ref: "Magazine", required: true },
    order:    { type: Number, required: true, min: 1 },
  },
  { timestamps: true }
);

magazinePageSchema.index({ magazine: 1, order: 1 });

export const MagazinePage: Model<IMagazinePage> =
  mongoose.models.MagazinePage ??
  mongoose.model<IMagazinePage>("MagazinePage", magazinePageSchema);
