import { z } from "zod";
import mongoose from "mongoose";

const objectId = z
  .string()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "معرّف غير صالح");

// ── Magazine ──────────────────────────────────────────────

export const setEditorsSchema = z.object({
  studentIds: z.array(objectId).max(20, "لا يمكن تعيين أكثر من 20 مسؤولاً"),
});

export const publishSchema = z.object({
  isPublished: z.boolean(),
});

// ── Pages ─────────────────────────────────────────────────

export const reorderPagesSchema = z.object({
  // array of pageId strings in the desired order
  pageIds: z.array(objectId).min(1),
});

// ── Blocks ────────────────────────────────────────────────

export const createTextBlockSchema = z.object({
  title:   z.string().trim().max(200).optional(),
  content: z.string().trim().max(5000).min(1, "المحتوى مطلوب"),
});

export const createVideoBlockSchema = z.object({
  youtubeUrl: z
    .string()
    .url("رابط YouTube غير صالح")
    .refine(
      (u) =>
        u.includes("youtube.com/watch") ||
        u.includes("youtu.be/") ||
        u.includes("youtube.com/embed"),
      "يجب أن يكون رابط YouTube صالحاً"
    ),
  alt: z.string().trim().max(300).optional(),
});

export const updateBlockOrderSchema = z.object({
  // array of blockId strings in the desired order
  blockIds: z.array(objectId).min(1),
});

export const updateTextBlockSchema = z.object({
  title:   z.string().trim().max(200).nullable().optional(),
  content: z.string().trim().max(5000).min(1).optional(),
});

export const updateVideoBlockSchema = z.object({
  youtubeUrl: z
    .string()
    .url("رابط YouTube غير صالح")
    .refine(
      (u) =>
        u.includes("youtube.com/watch") ||
        u.includes("youtu.be/") ||
        u.includes("youtube.com/embed"),
      "يجب أن يكون رابط YouTube صالحاً"
    )
    .optional(),
  alt: z.string().trim().max(300).nullable().optional(),
});

// ── Chat ──────────────────────────────────────────────────

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, "الرسالة لا تكون فارغة").max(1000),
});

// ── Types ─────────────────────────────────────────────────

export type SetEditorsDto       = z.infer<typeof setEditorsSchema>;
export type PublishDto          = z.infer<typeof publishSchema>;
export type ReorderPagesDto     = z.infer<typeof reorderPagesSchema>;
export type CreateTextBlockDto  = z.infer<typeof createTextBlockSchema>;
export type CreateVideoBlockDto = z.infer<typeof createVideoBlockSchema>;
export type UpdateBlockOrderDto = z.infer<typeof updateBlockOrderSchema>;
export type UpdateTextBlockDto  = z.infer<typeof updateTextBlockSchema>;
export type UpdateVideoBlockDto = z.infer<typeof updateVideoBlockSchema>;
export type SendMessageDto      = z.infer<typeof sendMessageSchema>;
