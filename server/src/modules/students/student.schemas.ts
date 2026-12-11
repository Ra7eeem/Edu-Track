import { z } from "zod";
import { Grade } from "../../types";

const optionalSocialUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || /^https?:\/\/.+/i.test(v),
    "الرابط يجب أن يبدأ بـ http:// أو https://"
  )
  .nullable()
  .optional();

export const updateStudentProfileSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  phone: z.string().min(7).max(20).optional(),
  grade: z.nativeEnum(Grade).optional(),
  bio: z.string().max(160, "الوصف لا يتجاوز 160 حرفاً").trim().nullable().optional(),
  socialLinks: z
    .object({
      facebook: optionalSocialUrl,
      youtube: optionalSocialUrl,
      instagram: optionalSocialUrl,
    })
    .optional(),
});

export type UpdateStudentProfileDto = z.infer<typeof updateStudentProfileSchema>;
