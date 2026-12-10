import { z } from "zod";
import mongoose from "mongoose";

const objectId = z
  .string()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "معرّف غير صالح");

// ── Magazine ──────────────────────────────────────────────

export const setEditorsSchema = z.object({
  teamIds: z.array(objectId).max(20, "لا يمكن تعيين أكثر من 20 فريقاً مسؤولاً"),
});

export const publishSchema = z.object({
  isPublished: z.boolean(),
});

/** Magazine-wide colors that override the per-page theme surfaces. */
const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "اللون يجب أن يكون بصيغة #RRGGBB");

export const updateMagazineAppearanceSchema = z
  .object({
    backgroundColor: hexColorSchema.nullable().optional(),
    textColor:       hexColorSchema.nullable().optional(),
  })
  .refine(
    (dto) => dto.backgroundColor !== undefined || dto.textColor !== undefined,
    "أرسل لون خلفية أو لون نص"
  );

// ── Pages ─────────────────────────────────────────────────

export const reorderPagesSchema = z.object({
  // array of pageId strings in the desired order
  pageIds: z.array(objectId).min(1),
});

export const updateMagazinePageSchema = z.object({
  title:    z.string().trim().max(160).nullable().optional(),
  subtitle: z.string().trim().max(240).nullable().optional(),
  theme:    z.enum(["paper", "emerald", "midnight", "gold"]).optional(),
  layout:   z.enum(["flow", "canvas"]).optional(),
  isCover:  z.boolean().optional(),
});

// ── Blocks ────────────────────────────────────────────────

const blockAlignSchema = z.enum(["start", "center", "end"]);
const blockTextStyleSchema = z.enum(["body", "heading", "quote", "caption"]);
const fontSizeSchema = z.coerce.number().int().min(12).max(48);
const widthSchema = z.coerce.number().int().min(25).max(100);

export const createTextBlockSchema = z.object({
  title:     z.string().trim().max(200).optional(),
  content:   z.string().max(5000).refine((v) => v.trim().length > 0, "المحتوى مطلوب"),
  align:     blockAlignSchema.optional(),
  fontSize:  fontSizeSchema.optional(),
  textStyle: blockTextStyleSchema.optional(),
  width:     widthSchema.optional(),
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
  alt:   z.string().trim().max(300).optional(),
  align: blockAlignSchema.optional(),
  width: widthSchema.optional(),
});

/** Layout fields sent alongside multipart image/video uploads. */
export const mediaUploadLayoutSchema = z.object({
  align: blockAlignSchema.optional(),
  width: widthSchema.optional(),
});

export const updateBlockOrderSchema = z.object({
  // array of blockId strings in the desired order
  blockIds: z.array(objectId).min(1),
});

export const updateTextBlockSchema = z.object({
  title:     z.string().trim().max(200).nullable().optional(),
  content:   z.string().max(5000).refine((v) => v.trim().length > 0, "المحتوى مطلوب").optional(),
  align:     blockAlignSchema.optional(),
  fontSize:  fontSizeSchema.optional(),
  textStyle: blockTextStyleSchema.optional(),
  width:     widthSchema.optional(),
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
  alt:   z.string().trim().max(300).nullable().optional(),
  align: blockAlignSchema.optional(),
  width: widthSchema.optional(),
});

// ── Block canvas position ─────────────────────────────────

export const updateBlockPositionSchema = z.object({
  canvasX:  z.number().min(0).max(90).optional(),
  canvasY:  z.number().min(0).max(90).optional(),
  canvasW:  z.number().min(5).max(100).optional(),
  canvasH:  z.number().min(20).max(1200).optional(),
  zIndex:   z.number().int().min(1).max(100).optional(),
  rotation: z.number().min(-45).max(45).optional(),
});

/** Save every pending drag/resize from the free editor in one request. */
export const updateBlockPositionsSchema = z.object({
  positions: z
    .array(
      updateBlockPositionSchema.extend({
        blockId: objectId,
      })
    )
    .min(1, "لا توجد مواضع للحفظ")
    .max(200, "عدد العناصر كبير جداً"),
});

// ── Social (likes + comments) ───────────────────────────────

export const createPageCommentSchema = z.object({
  content: z.string().trim().min(1, "التعليق لا يكون فارغاً").max(1000),
});

// ── Chat ──────────────────────────────────────────────────

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, "الرسالة لا تكون فارغة").max(1000),
});

// ── Types ─────────────────────────────────────────────────

export type UpdateBlockPositionDto = z.infer<typeof updateBlockPositionSchema>;
export type UpdateBlockPositionsDto = z.infer<typeof updateBlockPositionsSchema>;
export type SetEditorsDto          = z.infer<typeof setEditorsSchema>;
export type PublishDto             = z.infer<typeof publishSchema>;
export type UpdateMagazineAppearanceDto = z.infer<typeof updateMagazineAppearanceSchema>;
export type ReorderPagesDto        = z.infer<typeof reorderPagesSchema>;
export type UpdateMagazinePageDto  = z.infer<typeof updateMagazinePageSchema>;
export type CreateTextBlockDto     = z.infer<typeof createTextBlockSchema>;
export type CreateVideoBlockDto    = z.infer<typeof createVideoBlockSchema>;
export type UpdateBlockOrderDto    = z.infer<typeof updateBlockOrderSchema>;
export type UpdateTextBlockDto     = z.infer<typeof updateTextBlockSchema>;
export type UpdateVideoBlockDto    = z.infer<typeof updateVideoBlockSchema>;
export type CreatePageCommentDto   = z.infer<typeof createPageCommentSchema>;
export type SendMessageDto         = z.infer<typeof sendMessageSchema>;
