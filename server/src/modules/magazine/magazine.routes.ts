import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate }     from "../../middleware/validate";
import { userLimiter }  from "../../middleware/rateLimiter";
import { magazineUpload } from "../../middleware/upload";
import {
  setEditorsSchema,
  publishSchema,
  updateMagazineAppearanceSchema,
  reorderPagesSchema,
  updateMagazinePageSchema,
  createTextBlockSchema,
  createVideoBlockSchema,
  updateBlockOrderSchema,
  updateTextBlockSchema,
  updateVideoBlockSchema,
  updateBlockPositionSchema,
  updateBlockPositionsSchema,
  createPageCommentSchema,
  sendMessageSchema,
} from "./magazine.schemas";
import * as Ctrl from "./magazine.controller";

// Mounted at /api/groups/:groupId/magazine
export const magazineRouter = Router({ mergeParams: true });

magazineRouter.use(authenticate, userLimiter);

// ── Magazine ──────────────────────────────────────────────
magazineRouter.get (  "/",             Ctrl.getMagazine);
magazineRouter.put (  "/publish",      validate(publishSchema),    Ctrl.setPublished);
magazineRouter.put (  "/editors",      validate(setEditorsSchema), Ctrl.setEditors);
magazineRouter.patch("/appearance",    validate(updateMagazineAppearanceSchema), Ctrl.updateAppearance);

// ── Pages ─────────────────────────────────────────────────
magazineRouter.post(  "/pages",                   Ctrl.addPage);
magazineRouter.put(   "/pages/reorder",           validate(reorderPagesSchema), Ctrl.reorderPages);
magazineRouter.patch( "/pages/:pageId",           validate(updateMagazinePageSchema), Ctrl.updatePage);
magazineRouter.delete("/pages/:pageId",           Ctrl.deletePage);

// ── Likes + comments (members, published pages only) ──────
magazineRouter.post  ("/pages/:pageId/like",                    Ctrl.togglePageLike);
magazineRouter.get   ("/pages/:pageId/comments",                Ctrl.getPageComments);
magazineRouter.post  ("/pages/:pageId/comments", validate(createPageCommentSchema), Ctrl.addPageComment);
magazineRouter.delete("/pages/:pageId/comments/:commentId",     Ctrl.deletePageComment);

// ── Blocks ────────────────────────────────────────────────
magazineRouter.post(
  "/pages/:pageId/blocks/text",
  validate(createTextBlockSchema),
  Ctrl.addTextBlock
);
magazineRouter.post(
  "/pages/:pageId/blocks/image",
  magazineUpload.single("file"),
  Ctrl.addImageBlock
);
magazineRouter.post(
  "/pages/:pageId/blocks/video",
  magazineUpload.single("file"),
  // Validation happens in the service:
  // - YouTube path: service validates the URL with Zod
  // - File path: tigris.ts validates mime + size
  Ctrl.addVideoBlock
);
magazineRouter.put(
  "/pages/:pageId/blocks/reorder",
  validate(updateBlockOrderSchema),
  Ctrl.reorderBlocks
);

// Block-level ops
magazineRouter.patch ("/blocks/positions",         validate(updateBlockPositionsSchema), Ctrl.updateBlockPositions);
magazineRouter.patch ("/blocks/:blockId/text",     validate(updateTextBlockSchema),     Ctrl.updateTextBlock);
magazineRouter.patch ("/blocks/:blockId/media",    validate(updateVideoBlockSchema),    Ctrl.updateMediaBlockMeta);
magazineRouter.patch ("/blocks/:blockId/position", validate(updateBlockPositionSchema), Ctrl.updateBlockPosition);
magazineRouter.delete("/blocks/:blockId",          Ctrl.deleteBlock);

// ── Chat ──────────────────────────────────────────────────
magazineRouter.get ("/chat",          Ctrl.getMessages);
magazineRouter.post("/chat",          validate(sendMessageSchema), Ctrl.sendMessage);

// ── Editor presence ────────────────────────────────────────
magazineRouter.post  ("/presence", Ctrl.heartbeatPresence);
magazineRouter.delete("/presence", Ctrl.leavePresence);
