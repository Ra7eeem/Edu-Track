import mongoose, { Document, Schema, Model } from "mongoose";

export interface IMagazineComment extends Document {
  _id:      mongoose.Types.ObjectId;
  magazine: mongoose.Types.ObjectId; // ref Magazine
  page:     mongoose.Types.ObjectId; // ref MagazinePage
  author:   mongoose.Types.ObjectId; // ref User
  content:  string;
  createdAt: Date;
  updatedAt: Date;
}

const magazineCommentSchema = new Schema<IMagazineComment>(
  {
    magazine: { type: Schema.Types.ObjectId, ref: "Magazine", required: true },
    page:     { type: Schema.Types.ObjectId, ref: "MagazinePage", required: true },
    author:   { type: Schema.Types.ObjectId, ref: "User", required: true },
    content:  {
      type: String,
      required: true,
      trim: true,
      maxlength: [1000, "التعليق لا يتجاوز 1000 حرف"],
    },
  },
  { timestamps: true }
);

magazineCommentSchema.index({ page: 1, createdAt: 1 });
magazineCommentSchema.index({ magazine: 1 });

export const MagazineComment: Model<IMagazineComment> =
  mongoose.models.MagazineComment ??
  mongoose.model<IMagazineComment>("MagazineComment", magazineCommentSchema);
