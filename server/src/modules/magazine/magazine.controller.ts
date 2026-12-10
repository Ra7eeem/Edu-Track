import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { sendSuccess }  from "../../utils/response";
import { ApiError }     from "../../utils/ApiError";
import * as Svc from "./magazine.service";
import {
  SetEditorsDto,
  PublishDto,
  UpdateMagazineAppearanceDto,
  ReorderPagesDto,
  UpdateMagazinePageDto,
  CreateTextBlockDto,
  CreateVideoBlockDto,
  UpdateBlockOrderDto,
  UpdateTextBlockDto,
  UpdateVideoBlockDto,
  UpdateBlockPositionDto,
  UpdateBlockPositionsDto,
  CreatePageCommentDto,
  SendMessageDto,
  createVideoBlockSchema,
  mediaUploadLayoutSchema,
} from "./magazine.schemas";
import { Role } from "../../types";

const p = (v: string | string[]) => String(v);

/** Validate multipart layout fields (arrive as strings). */
function parseUploadLayout(body: Record<string, unknown>) {
  const parsed = mediaUploadLayoutSchema.safeParse({
    align: body.align,
    width: body.width,
  });
  if (!parsed.success) {
    throw ApiError.badRequest(parsed.error.issues[0]?.message ?? "بيانات التنسيق غير صالحة");
  }
  return parsed.data;
}

// ─────────────────────────────────────────
// Magazine
// ─────────────────────────────────────────

export const getMagazine = asyncHandler(async (req: Request, res: Response) => {
  const data = await Svc.getMagazine(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, data);
});

export const setEditors = asyncHandler(async (req: Request, res: Response) => {
  const editors = await Svc.setEditors(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role,
    req.body as SetEditorsDto
  );
  sendSuccess(res, editors, 200, "تم تحديث قائمة المسؤولين");
});

export const setPublished = asyncHandler(async (req: Request, res: Response) => {
  const mag = await Svc.setPublished(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role,
    req.body as PublishDto
  );
  sendSuccess(res, mag, 200, req.body.isPublished ? "تم نشر المجلة" : "تم إخفاء المجلة");
});

export const updateAppearance = asyncHandler(async (req: Request, res: Response) => {
  const mag = await Svc.updateAppearance(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role,
    req.body as UpdateMagazineAppearanceDto
  );
  sendSuccess(res, mag, 200, "تم تحديث ألوان المجلة");
});

// ─────────────────────────────────────────
// Pages
// ─────────────────────────────────────────

export const addPage = asyncHandler(async (req: Request, res: Response) => {
  const page = await Svc.addPage(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, page, 201, "تمت إضافة الصفحة");
});

export const updatePage = asyncHandler(async (req: Request, res: Response) => {
  const page = await Svc.updatePage(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role,
    req.body as UpdateMagazinePageDto
  );
  sendSuccess(res, page, 200, "تم تحديث الصفحة");
});

export const deletePage = asyncHandler(async (req: Request, res: Response) => {
  const result = await Svc.deletePage(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, result, 200, "تم حذف الصفحة");
});

export const reorderPages = asyncHandler(async (req: Request, res: Response) => {
  const pages = await Svc.reorderPages(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role,
    req.body as ReorderPagesDto
  );
  sendSuccess(res, pages, 200, "تم تحديث ترتيب الصفحات");
});

// ─────────────────────────────────────────
// Blocks
// ─────────────────────────────────────────

export const addTextBlock = asyncHandler(async (req: Request, res: Response) => {
  const block = await Svc.addTextBlock(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role,
    req.body as CreateTextBlockDto
  );
  sendSuccess(res, block, 201);
});

export const addImageBlock = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw new ApiError(400, "الصورة مطلوبة", "FILE_REQUIRED");
  const alt = String(req.body?.alt ?? "").trim() || "صورة من المجلة";
  const layout = parseUploadLayout(req.body as Record<string, unknown>);

  const block = await Svc.addImageBlock(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role,
    req.file.mimetype,
    req.file.size,
    req.file.buffer,
    alt,
    layout.align,
    layout.width
  );
  sendSuccess(res, block, 201);
});

export const addVideoBlock = asyncHandler(async (req: Request, res: Response) => {
  const isYoutube = !!req.body?.youtubeUrl;

  if (isYoutube) {
    const parsed = createVideoBlockSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest(parsed.error.issues[0]?.message ?? "بيانات الفيديو غير صالحة");
    }
    const block = await Svc.addVideoBlock(
      p(req.params.groupId),
      p(req.params.pageId),
      req.user!.userId,
      req.user!.role,
      "youtube",
      undefined, undefined, undefined,
      parsed.data.youtubeUrl,
      parsed.data.alt,
      parsed.data.align,
      parsed.data.width
    );
    return sendSuccess(res, block, 201);
  }

  if (!req.file) throw new ApiError(400, "ملف الفيديو مطلوب", "FILE_REQUIRED");
  const layout = parseUploadLayout(req.body as Record<string, unknown>);

  const block = await Svc.addVideoBlock(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role,
    "file",
    req.file.mimetype,
    req.file.size,
    req.file.buffer,
    undefined,
    req.body.alt ? String(req.body.alt) : undefined,
    layout.align,
    layout.width
  );
  return sendSuccess(res, block, 201);
});

export const reorderBlocks = asyncHandler(async (req: Request, res: Response) => {
  const blocks = await Svc.reorderBlocks(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role,
    (req.body as UpdateBlockOrderDto).blockIds
  );
  sendSuccess(res, blocks);
});

export const updateTextBlock = asyncHandler(async (req: Request, res: Response) => {
  const block = await Svc.updateTextBlock(
    p(req.params.groupId),
    p(req.params.blockId),
    req.user!.userId,
    req.user!.role,
    req.body as UpdateTextBlockDto
  );
  sendSuccess(res, block);
});

export const updateMediaBlockMeta = asyncHandler(async (req: Request, res: Response) => {
  const block = await Svc.updateMediaBlockMeta(
    p(req.params.groupId),
    p(req.params.blockId),
    req.user!.userId,
    req.user!.role,
    req.body as UpdateVideoBlockDto
  );
  sendSuccess(res, block);
});

export const updateBlockPosition = asyncHandler(async (req: Request, res: Response) => {
  const block = await Svc.updateBlockPosition(
    p(req.params.groupId),
    p(req.params.blockId),
    req.user!.userId,
    req.user!.role,
    req.body as UpdateBlockPositionDto
  );
  sendSuccess(res, block);
});

export const updateBlockPositions = asyncHandler(async (req: Request, res: Response) => {
  const result = await Svc.updateBlockPositions(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role,
    req.body as UpdateBlockPositionsDto
  );
  sendSuccess(res, result, 200, "تم حفظ المواضع");
});

export const deleteBlock = asyncHandler(async (req: Request, res: Response) => {
  const result = await Svc.deleteBlock(
    p(req.params.groupId),
    p(req.params.blockId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, result);
});

// ─────────────────────────────────────────
// Social: likes + comments
// ─────────────────────────────────────────

export const togglePageLike = asyncHandler(async (req: Request, res: Response) => {
  const result = await Svc.togglePageLike(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, result);
});

export const getPageComments = asyncHandler(async (req: Request, res: Response) => {
  const comments = await Svc.getPageComments(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, comments);
});

export const addPageComment = asyncHandler(async (req: Request, res: Response) => {
  const comment = await Svc.addPageComment(
    p(req.params.groupId),
    p(req.params.pageId),
    req.user!.userId,
    req.user!.role,
    req.body as CreatePageCommentDto
  );
  sendSuccess(res, comment, 201, "تمت إضافة التعليق");
});

export const deletePageComment = asyncHandler(async (req: Request, res: Response) => {
  const result = await Svc.deletePageComment(
    p(req.params.groupId),
    p(req.params.pageId),
    p(req.params.commentId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, result, 200, "تم حذف التعليق");
});

// ─────────────────────────────────────────
// Chat
// ─────────────────────────────────────────

export const getMessages = asyncHandler(async (req: Request, res: Response) => {
  const limit  = Math.min(Number(req.query.limit  ?? 50), 100);
  const before = req.query.before ? String(req.query.before) : undefined;
  const msgs   = await Svc.getMessages(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role,
    limit,
    before
  );
  sendSuccess(res, msgs);
});

export const sendMessage = asyncHandler(async (req: Request, res: Response) => {
  const msg = await Svc.sendMessage(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role,
    (req.body as SendMessageDto).content
  );
  sendSuccess(res, msg, 201);
});

// ─────────────────────────────────────────
// Editor presence
// ─────────────────────────────────────────

export const heartbeatPresence = asyncHandler(async (req: Request, res: Response) => {
  const result = await Svc.heartbeatPresence(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, result);
});

export const leavePresence = asyncHandler(async (req: Request, res: Response) => {
  const result = await Svc.leavePresence(
    p(req.params.groupId),
    req.user!.userId,
    req.user!.role
  );
  sendSuccess(res, result);
});
