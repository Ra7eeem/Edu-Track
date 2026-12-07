import mongoose, { Document, Schema, Model } from "mongoose";

/**
 * Student editors of a magazine.
 * The teacher who owns the group is always an implicit editor
 * and does NOT need a row here — checked via GroupTeacher / Group.createdBy.
 */
export interface IMagazineEditor extends Document {
  _id:       mongoose.Types.ObjectId;
  magazine:  mongoose.Types.ObjectId;   // ref Magazine
  student:   mongoose.Types.ObjectId;   // ref User (STUDENT)
  addedAt:   Date;
}

const magazineEditorSchema = new Schema<IMagazineEditor>(
  {
    magazine: { type: Schema.Types.ObjectId, ref: "Magazine", required: true },
    student:  { type: Schema.Types.ObjectId, ref: "User",     required: true },
    addedAt:  { type: Date, default: Date.now },
  },
  { timestamps: false }
);

magazineEditorSchema.index({ magazine: 1, student: 1 }, { unique: true });
magazineEditorSchema.index({ magazine: 1 });

export const MagazineEditor: Model<IMagazineEditor> =
  mongoose.models.MagazineEditor ??
  mongoose.model<IMagazineEditor>("MagazineEditor", magazineEditorSchema);
