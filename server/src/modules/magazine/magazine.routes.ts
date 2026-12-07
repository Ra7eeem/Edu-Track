import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate }     from "../../middleware/validate";
import { userLimiter }  from "../../middleware/rateLimiter";
import { magazineUpload } from "../../middleware/upload";
import {
  setEditorsSchema,
  publishSchema,
  reorderPagesSchema,
  createTextBlockSchema,
  createVideoBlockSchema,
  updateBlockOrderSchema,
  updateTextBlockSchema,
  updateVideoBlockSchema,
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

// ── Pages ─────────────────────────────────────────────────
magazineRouter.post(  "/pages",                   Ctrl.addPage);
magazineRouter.delete("/pages/:pageId",           Ctrl.deletePage);
magazineRouter.put(   "/pages/reorder",           validate(reorderPagesSchema), Ctrl.reorderPages);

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

// Block-level ops (block belongs to a known magazine via magazine service)
magazineRouter.patch ("/blocks/:blockId/text",  validate(updateTextBlockSchema),  Ctrl.updateTextBlock);
magazineRouter.patch ("/blocks/:blockId/media", validate(updateVideoBlockSchema), Ctrl.updateMediaBlockMeta);
magazineRouter.delete("/blocks/:blockId",       Ctrl.deleteBlock);

// ── Chat ──────────────────────────────────────────────────
magazineRouter.get ("/chat",          Ctrl.getMessages);
magazineRouter.post("/chat",          validate(sendMessageSchema), Ctrl.sendMessage);
