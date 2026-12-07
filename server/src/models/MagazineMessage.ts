import mongoose, { Document, Schema, Model } from "mongoose";

export interface IMagazineMessage extends Document {
  _id:      mongoose.Types.ObjectId;
  magazine: mongoose.Types.ObjectId;  // ref Magazine
  author:   mongoose.Types.ObjectId;  // ref User (teacher or student editor)
  content:  string;
  createdAt: Date;
}

const magazineMessageSchema = new Schema<IMagazineMessage>(
  {
    magazine: { type: Schema.Types.ObjectId, ref: "Magazine", required: true },
    author:   { type: Schema.Types.ObjectId, ref: "User",     required: true },
    content:  { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

magazineMessageSchema.index({ magazine: 1, createdAt: 1 });

export const MagazineMessage: Model<IMagazineMessage> =
  mongoose.models.MagazineMessage ??
  mongoose.model<IMagazineMessage>("MagazineMessage", magazineMessageSchema);
