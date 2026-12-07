import mongoose, { Document, Schema, Model } from "mongoose";
import { Grade } from "../types";
import {
  AttendancePointRule,
  DEFAULT_ATTENDANCE_POINT_RULES,
} from "../modules/teams/attendance-points";

export interface IGroup extends Document {
  _id:         mongoose.Types.ObjectId;
  name:        string;
  description?: string;
  imageUrl?:   string;
  isActive:    boolean;
  grades:      Grade[];          // which school grades this group accepts
  createdBy:   mongoose.Types.ObjectId;
  attendancePoints?: {
    enabled: boolean;
    rules: AttendancePointRule[];
  };
  createdAt:   Date;
  updatedAt:   Date;
}

const groupSchema = new Schema<IGroup>(
  {
    name: {
      type:      String,
      required:  [true, "اسم المجموعة مطلوب"],
      trim:      true,
      maxlength: [150, "اسم المجموعة لا يتجاوز 150 حرفاً"],
    },
    description: { type: String, trim: true, maxlength: [1000, "الوصف لا يتجاوز 1000 حرف"], default: null },
    imageUrl:    { type: String, default: null },
    isActive:    { type: Boolean, default: true },
    grades: {
      type:    [{ type: String, enum: Object.values(Grade) }],
      default: [],   // empty = open to all grades
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    attendancePoints: {
      enabled: { type: Boolean, default: true },
      rules: {
        type: Schema.Types.Mixed,
        default: () => DEFAULT_ATTENDANCE_POINT_RULES.map((rule) => ({ ...rule })),
      },
    },
  },
  { timestamps: true }
);

groupSchema.index({ name: "text" });
groupSchema.index({ isActive: 1 });
groupSchema.index({ createdBy: 1 });
groupSchema.index({ grades: 1 });

export const Group: Model<IGroup> =
  mongoose.models.Group ?? mongoose.model<IGroup>("Group", groupSchema);

export default Group;
