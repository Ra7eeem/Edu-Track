import mongoose, { Document, Schema, Model } from "mongoose";

export interface IMagazineLike extends Document {
  _id:      mongoose.Types.ObjectId;
  magazine: mongoose.Types.ObjectId; // ref Magazine
  page:     mongoose.Types.ObjectId; // ref MagazinePage
  user:     mongoose.Types.ObjectId; // ref User
  createdAt: Date;
}

const magazineLikeSchema = new Schema<IMagazineLike>(
  {
    magazine: { type: Schema.Types.ObjectId, ref: "Magazine", required: true },
    page:     { type: Schema.Types.ObjectId, ref: "MagazinePage", required: true },
    user:     { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

magazineLikeSchema.index({ page: 1, user: 1 }, { unique: true });
magazineLikeSchema.index({ magazine: 1 });
magazineLikeSchema.index({ page: 1 });

export const MagazineLike: Model<IMagazineLike> =
  mongoose.models.MagazineLike ??
  mongoose.model<IMagazineLike>("MagazineLike", magazineLikeSchema);
