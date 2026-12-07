import { z } from "zod";
import mongoose from "mongoose";

const objectIdRef = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), "معرّف غير صالح");

// ── Attendance point rules ────────────────────────────────
const attendancePointRuleSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("all"),
    minMembers: z.number().int().min(2, "minMembers يجب أن يكون 2 على الأقل"),
    points: z.number().int().min(0, "النقاط لا تكون سالبة").max(20, "الحد الأقصى للنقاط 20"),
  }),
  z.object({
    kind: z.literal("count"),
    presentCount: z.number().int().min(0),
    points: z.number().int().min(0, "النقاط لا تكون سالبة").max(20, "الحد الأقصى للنقاط 20"),
    whenTeamLargerThan: z.number().int().min(1).optional(),
  }),
]);

export const updateAttendancePointSettingsSchema = z.object({
  enabled: z.boolean(),
  rules: z
    .array(attendancePointRuleSchema)
    .min(1, "يجب أن يكون هناك قاعدة واحدة على الأقل")
    .max(20, "لا يمكن تجاوز 20 قاعدة"),
});

export const createTeamSchema = z.object({
  name: z.string().min(1, "اسم الفريق مطلوب").max(100, "اسم الفريق طويل جداً"),
  classroomId: objectIdRef,
  memberIds: z.array(objectIdRef).default([]),
});

export const updateTeamSchema = z.object({
  name: z.string().min(1, "اسم الفريق مطلوب").max(100, "اسم الفريق طويل جداً").optional(),
  memberIds: z.array(objectIdRef).optional(),
});

export const adjustPointsSchema = z.object({
  points: z.number().int().refine((val) => val !== 0, "النقاط يجب أن لا تكون صفراً"),
  reason: z.string().min(1, "سبب التعديل مطلوب").max(300, "سبب التعديل طويل جداً"),
  studentId: objectIdRef.optional(),
});

export type CreateTeamDto = z.infer<typeof createTeamSchema>;
export type UpdateTeamDto = z.infer<typeof updateTeamSchema>;
export type AdjustPointsDto = z.infer<typeof adjustPointsSchema>;
export type UpdateAttendancePointSettingsDto = z.infer<typeof updateAttendancePointSettingsSchema>;
