import mongoose from "mongoose";
import { Magazine, IMagazine }  from "../../models/Magazine";
import { MagazinePage }    from "../../models/MagazinePage";
import { MagazineBlock, BlockAlign } from "../../models/MagazineBlock";
import { MagazineMessage } from "../../models/MagazineMessage";
import { MagazineLike }    from "../../models/MagazineLike";
import { MagazineComment } from "../../models/MagazineComment";
import { MagazinePresence } from "../../models/MagazinePresence";
import { Group }           from "../../models/Group";
import { GroupTeacher }    from "../../models/GroupTeacher";
import { GroupMembership } from "../../models/GroupMembership";
import { Team }            from "../../models/Team";
import { ApiError }        from "../../utils/ApiError";
import { Role }            from "../../types";
import { deleteMagazineMedia, uploadMagazineMedia } from "../../lib/tigris";
import {
  SetEditorsDto,
  PublishDto,
  UpdateMagazineAppearanceDto,
  ReorderPagesDto,
  UpdateMagazinePageDto,
  CreateTextBlockDto,
  CreateVideoBlockDto,
  UpdateTextBlockDto,
  UpdateVideoBlockDto,
  UpdateBlockPositionDto,
  UpdateBlockPositionsDto,
  CreatePageCommentDto,
} from "./magazine.schemas";

// ─────────────────────────────────────────
// Canvas defaults
// ─────────────────────────────────────────

/**
 * Give new blocks a staggered position so a page switched to free-form
 * layout never starts with every block stacked on top of each other.
 */
function defaultCanvasPosition(
  kind: "text" | "image" | "video",
  order: number
) {
  const index = Math.max(0, order - 1);
  const row = index % 8;
  return {
    canvasX: 6 + (index % 2) * 6,
    canvasY: Math.min(82, 6 + row * 10),
    canvasW: kind === "text" ? 84 : 68,
    canvasH: kind === "text" ? 170 : kind === "image" ? 280 : 240,
    zIndex:  Math.min(100, order),
  };
}

/**
 * Estimate a tight canvas width (%) and height (px on 794x1123 canvas)
 * so newly added text blocks fit their actual content without excess empty space.
 */
function estimateTextCanvasBox(
  title: string | null | undefined,
  content: string,
  fontSize = 16,
  textStyle: string = "body"
) {
  const lines = content.split("\n");
  const maxChars = Math.max(
    ...lines.map((l) => l.length),
    title ? Math.ceil(title.length * (20 / fontSize)) : 0,
    1
  );
  const charW = fontSize * 0.58;
  const desiredWidthPx = maxChars * charW + (textStyle === "quote" ? 56 : 36);
  const canvasW = Math.min(88, Math.max(18, Math.ceil((desiredWidthPx / 794) * 100)));

  const boxWidthPx = Math.max(80, (canvasW / 100) * 794 - 24);
  const charsPerLine = Math.max(8, Math.floor(boxWidthPx / charW));
  const visualLines = lines.reduce(
    (sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)),
    0
  );

  const lineHeight = fontSize * (textStyle === "heading" ? 1.375 : 1.625);
  const titleHeight = title ? 36 : 0;
  const canvasH = Math.min(900, Math.max(44, Math.ceil(titleHeight + visualLines * lineHeight + 36)));

  return { canvasW, canvasH };
}

// ─────────────────────────────────────────
// Authorization helpers
// ─────────────────────────────────────────

/**
 * Load the magazine for a group, creating it if it doesn't exist yet.
 * Also resolves whether the caller is a teacher-owner, a student editor,
 * or a plain member (read-only).
 */
async function resolveMagazineAccess(
  groupId:  string,
  userId:   string,
  role:     Role
): Promise<{
  magazine:  IMagazine;
  isEditor:  boolean;
  isTeacher: boolean;
}> {
  if (!mongoose.Types.ObjectId.isValid(groupId)) throw ApiError.badRequest("معرّف غير صالح");

  const group = await Group.findById(groupId).lean();
  if (!group || !group.isActive) throw ApiError.notFound("المجموعة غير موجودة");

  // Check membership / ownership
  let isTeacher = false;
  let isMember  = false;

  if (role === Role.ADMIN) {
    isTeacher = true;
    isMember  = true;
  } else if (role === Role.TEACHER) {
    const link = await GroupTeacher.exists({ group: groupId, teacher: userId });
    const owns = String(group.createdBy) === userId;
    isTeacher  = !!(link || owns);
    isMember   = isTeacher;
  } else {
    const membership = await GroupMembership.exists({
      group: groupId, student: userId, isActive: true,
    });
    isMember = !!membership;
  }

  if (!isMember) throw ApiError.forbidden();

  // Get or create magazine
  let magazine = await Magazine.findOne({ group: groupId }) as IMagazine | null;
  if (!magazine) {
    magazine = await Magazine.create({ group: groupId, isPublished: false }) as IMagazine;
  }

  // A student is an editor when they belong to one of the teams the teacher
  // assigned to the magazine. Team membership is the single source of truth.
  let isEditor = isTeacher;
  if (!isEditor && role === Role.STUDENT && magazine.editorTeams.length > 0) {
    const memberOfEditorTeam = await Team.exists({
      _id:       { $in: magazine.editorTeams },
      classroom: groupId,
      members:   userId,
      isActive:  true,
    });
    isEditor = !!memberOfEditorTeam;
  }

  return { magazine, isEditor, isTeacher };
}

/** Throw 403 if caller is not an editor. */
function assertEditor(isEditor: boolean): void {
  if (!isEditor) throw ApiError.forbidden("يجب أن تكون مسؤول المجلة لتعديلها");
}

/** Throw 403 if caller is not the teacher-owner. */
function assertTeacher(isTeacher: boolean): void {
  if (!isTeacher) throw ApiError.forbidden("هذا الإجراء للمدرس فقط");
}

// ─────────────────────────────────────────
// 1. Get magazine (pages + blocks)
// ─────────────────────────────────────────

export async function getMagazine(groupId: string, userId: string, role: Role) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);

  // Students who are not editors see only published magazines
  if (!isEditor && !magazine!.isPublished) {
    throw ApiError.notFound("المجلة غير موجودة");
  }

  const pages = await MagazinePage.find({ magazine: magazine!._id })
    .sort({ order: 1 })
    .lean();

  const blocks = await MagazineBlock.find({
    magazine: magazine!._id,
  })
    .sort({ order: 1 })
    .lean();

  // Group blocks by page id
  const blocksByPage = new Map<string, typeof blocks>();
  for (const b of blocks) {
    const pid = String(b.page);
    if (!blocksByPage.has(pid)) blocksByPage.set(pid, []);
    blocksByPage.get(pid)!.push(b);
  }

  // Social counters for the reader. Aggregations keep this O(1) in page count.
  const pageIds = pages.map((p) => p._id);
  const [likeGroups, commentGroups, myLikes] = await Promise.all([
    MagazineLike.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
      { $match: { page: { $in: pageIds } } },
      { $group: { _id: "$page", count: { $sum: 1 } } },
    ]),
    MagazineComment.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
      { $match: { page: { $in: pageIds } } },
      { $group: { _id: "$page", count: { $sum: 1 } } },
    ]),
    MagazineLike.find({ page: { $in: pageIds }, user: userId })
      .select("page")
      .lean(),
  ]);

  const likeCounts    = new Map(likeGroups.map((g) => [String(g._id), g.count]));
  const commentCounts = new Map(commentGroups.map((g) => [String(g._id), g.count]));
  const likedPages    = new Set(myLikes.map((l) => String(l.page)));

  const pagesWithBlocks = pages.map((p) => ({
    ...p,
    blocks: blocksByPage.get(String(p._id)) ?? [],
    likeCount:    likeCounts.get(String(p._id))    ?? 0,
    commentCount: commentCounts.get(String(p._id)) ?? 0,
    isLiked:      likedPages.has(String(p._id)),
  }));

  // Load the responsible teams (for the teacher's editor view).
  const editors = isEditor && magazine!.editorTeams.length > 0
    ? await Team.find({
        _id:      { $in: magazine!.editorTeams },
        isActive: true,
      })
        .populate("members", "name avatarUrl role")
        .lean()
    : [];

  return {
    magazine:    magazine!,
    pages:       pagesWithBlocks,
    isEditor,
    editors,
  };
}

// ─────────────────────────────────────────
// 2. Set responsible teams (teacher only)
// ─────────────────────────────────────────

export async function setEditors(
  groupId:   string,
  userId:    string,
  role:      Role,
  dto:       SetEditorsDto
) {
  const { magazine, isTeacher } = await resolveMagazineAccess(groupId, userId, role);
  assertTeacher(isTeacher);

  const teamIds = [...new Set(dto.teamIds)];
  const magId   = magazine!._id;

  // Verify every selected team belongs to this group and is still active.
  const teams = await Team.find({
    _id:       { $in: teamIds },
    classroom: groupId,
    isActive:  true,
  })
    .select("_id")
    .lean();

  if (teams.length !== teamIds.length) {
    throw ApiError.badRequest("بعض الفرق المحددة ليست ضمن هذه المجموعة");
  }

  magazine!.editorTeams = teamIds.map((id) => new mongoose.Types.ObjectId(id));
  await magazine!.save();

  return Team.find({ _id: { $in: magazine!.editorTeams }, isActive: true })
    .populate("members", "name avatarUrl role")
    .lean();
}

// ─────────────────────────────────────────
// 3. Publish / unpublish (teacher only)
// ─────────────────────────────────────────

export async function setPublished(
  groupId: string,
  userId:  string,
  role:    Role,
  dto:     PublishDto
) {
  const { magazine, isTeacher } = await resolveMagazineAccess(groupId, userId, role);
  assertTeacher(isTeacher);

  magazine!.isPublished = dto.isPublished;
  await magazine!.save();
  return magazine;
}

// ─────────────────────────────────────────
// 3b. Magazine-wide colors (editors)
// ─────────────────────────────────────────

export async function updateAppearance(
  groupId: string,
  userId:  string,
  role:    Role,
  dto:     UpdateMagazineAppearanceDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  if (dto.backgroundColor !== undefined) magazine!.backgroundColor = dto.backgroundColor;
  if (dto.textColor       !== undefined) magazine!.textColor       = dto.textColor;

  await magazine!.save();
  return magazine;
}

// ─────────────────────────────────────────
// 4. Add page
// ─────────────────────────────────────────

export async function addPage(groupId: string, userId: string, role: Role) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const lastPage = await MagazinePage.findOne({ magazine: magazine!._id })
    .sort({ order: -1 })
    .lean();
  const nextOrder = (lastPage?.order ?? 0) + 1;

  // New pages start in free layout so editors can place cards directly.
  return MagazinePage.create({
    magazine: magazine!._id,
    order: nextOrder,
    layout: "canvas",
  });
}

// ─────────────────────────────────────────
// 4b. Update page layout / theme
// ─────────────────────────────────────────

export async function updatePage(
  groupId: string,
  pageId:  string,
  userId:  string,
  role:    Role,
  dto:     UpdateMagazinePageDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const page = await MagazinePage.findOne({
    _id:      pageId,
    magazine: magazine!._id,
  });
  if (!page) throw ApiError.notFound("الصفحة غير موجودة");

  if (dto.title    !== undefined) page.title    = dto.title;
  if (dto.subtitle !== undefined) page.subtitle = dto.subtitle;
  if (dto.theme    !== undefined) page.theme    = dto.theme;
  if (dto.layout   !== undefined) page.layout   = dto.layout;
  if (dto.isCover  !== undefined) page.isCover  = dto.isCover;

  await page.save();
  return page;
}

// ─────────────────────────────────────────
// 5. Delete page (cascades blocks + S3 objects)
// ─────────────────────────────────────────

export async function deletePage(
  groupId: string,
  pageId:  string,
  userId:  string,
  role:    Role
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  if (!mongoose.Types.ObjectId.isValid(pageId)) throw ApiError.badRequest("معرّف غير صالح");

  const page = await MagazinePage.findOne({ _id: pageId, magazine: magazine!._id });
  if (!page) throw ApiError.notFound("الصفحة غير موجودة");

  // Delete S3 objects for all media blocks on this page before removing the
  // database records. If storage deletion fails, keep the page so the action
  // can be retried instead of silently orphaning files in the bucket.
  const mediaBlocks = await MagazineBlock.find({
    page:       pageId,
    storageKey: { $ne: null },
  }).lean();
  await Promise.all(
    mediaBlocks
      .filter((b) => b.storageKey)
      .map((b) => deleteMagazineMedia(b.storageKey!))
  );

  await Promise.all([
    MagazineBlock.deleteMany({ page: pageId }),
    MagazineLike.deleteMany({ page: pageId }),
    MagazineComment.deleteMany({ page: pageId }),
  ]);
  await page.deleteOne();

  // Re-sequence remaining pages
  const remaining = await MagazinePage.find({ magazine: magazine!._id })
    .sort({ order: 1 })
    .lean();
  await Promise.all(
    remaining.map((p, idx) =>
      MagazinePage.updateOne({ _id: p._id }, { order: idx + 1 })
    )
  );

  return { success: true };
}

// ─────────────────────────────────────────
// 6. Reorder pages
// ─────────────────────────────────────────

export async function reorderPages(
  groupId: string,
  userId:  string,
  role:    Role,
  dto:     ReorderPagesDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  await Promise.all(
    dto.pageIds.map((id, idx) =>
      MagazinePage.updateOne(
        { _id: id, magazine: magazine!._id },
        { order: idx + 1 }
      )
    )
  );

  return MagazinePage.find({ magazine: magazine!._id }).sort({ order: 1 }).lean();
}

// ─────────────────────────────────────────
// 7. Add text block
// ─────────────────────────────────────────

export async function addTextBlock(
  groupId: string,
  pageId:  string,
  userId:  string,
  role:    Role,
  dto:     CreateTextBlockDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const page = await MagazinePage.findOne({ _id: pageId, magazine: magazine!._id });
  if (!page) throw ApiError.notFound("الصفحة غير موجودة");

  const last = await MagazineBlock.findOne({ page: pageId })
    .sort({ order: -1 })
    .lean();
  const nextOrder = (last?.order ?? 0) + 1;
  const basePos = defaultCanvasPosition("text", nextOrder);
  const textBox = estimateTextCanvasBox(
    dto.title,
    dto.content,
    dto.fontSize ?? 16,
    dto.textStyle ?? "body"
  );

  return MagazineBlock.create({
    page:      pageId,
    magazine:  magazine!._id,
    kind:      "text",
    order:     nextOrder,
    ...basePos,
    canvasW:   textBox.canvasW,
    canvasH:   textBox.canvasH,
    title:     dto.title ?? null,
    content:   dto.content,
    align:     dto.align     ?? "start",
    fontSize:  dto.fontSize  ?? 16,
    textStyle: dto.textStyle ?? "body",
    width:     dto.width     ?? 100,
  });
}

// ─────────────────────────────────────────
// 8. Upload image block
// ─────────────────────────────────────────

export async function addImageBlock(
  groupId:   string,
  pageId:    string,
  userId:    string,
  role:      Role,
  mimeType:  string,
  sizeBytes: number,
  buffer:    Buffer,
  alt:       string,
  align?:    BlockAlign,
  width?:    number
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const page = await MagazinePage.findOne({ _id: pageId, magazine: magazine!._id });
  if (!page) throw ApiError.notFound("الصفحة غير موجودة");

  const { storageKey, publicUrl } = await uploadMagazineMedia(
    groupId, mimeType, sizeBytes, buffer, "image"
  );

  const last = await MagazineBlock.findOne({ page: pageId })
    .sort({ order: -1 })
    .lean();
  const nextOrder = (last?.order ?? 0) + 1;

  const block = await MagazineBlock.create({
    page:       pageId,
    magazine:   magazine!._id,
    kind:       "image",
    order:      nextOrder,
    ...defaultCanvasPosition("image", nextOrder),
    storageKey,
    publicUrl,
    alt,
    align:      align ?? "start",
    width:      width ?? 100,
  }).catch(async (err) => {
    // If DB write fails after upload, clean up the orphaned S3 object
    await deleteMagazineMedia(storageKey).catch(() => null);
    throw err;
  });

  return block;
}

// ─────────────────────────────────────────
// 9. Upload video block
// ─────────────────────────────────────────

export async function addVideoBlock(
  groupId:   string,
  pageId:    string,
  userId:    string,
  role:      Role,
  source:    "file" | "youtube",
  // file upload
  mimeType?:   string,
  sizeBytes?:  number,
  buffer?:     Buffer,
  // youtube
  youtubeUrl?: string,
  alt?:        string,
  align?:      BlockAlign,
  width?:      number
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const page = await MagazinePage.findOne({ _id: pageId, magazine: magazine!._id });
  if (!page) throw ApiError.notFound("الصفحة غير موجودة");

  const last = await MagazineBlock.findOne({ page: pageId })
    .sort({ order: -1 })
    .lean();
  const nextOrder = (last?.order ?? 0) + 1;

  if (source === "youtube") {
    if (!youtubeUrl) throw ApiError.badRequest("رابط YouTube مطلوب");
    return MagazineBlock.create({
      page:       pageId,
      magazine:   magazine!._id,
      kind:       "video",
      order:      nextOrder,
      ...defaultCanvasPosition("video", nextOrder),
      youtubeUrl,
      alt:        alt ?? null,
      align:      align ?? "start",
      width:      width ?? 100,
    });
  }

  // File upload path
  if (!mimeType || sizeBytes === undefined || !buffer) {
    throw ApiError.badRequest("ملف الفيديو مطلوب");
  }

  const { storageKey, publicUrl } = await uploadMagazineMedia(
    groupId, mimeType, sizeBytes, buffer, "video"
  );

  const block = await MagazineBlock.create({
    page:       pageId,
    magazine:   magazine!._id,
    kind:       "video",
    order:      nextOrder,
    ...defaultCanvasPosition("video", nextOrder),
    storageKey,
    publicUrl,
    alt:        alt ?? null,
    align:      align ?? "start",
    width:      width ?? 100,
  }).catch(async (err) => {
    await deleteMagazineMedia(storageKey).catch(() => null);
    throw err;
  });

  return block;
}

// ─────────────────────────────────────────
// 10. Reorder blocks within a page
// ─────────────────────────────────────────

export async function reorderBlocks(
  groupId:  string,
  pageId:   string,
  userId:   string,
  role:     Role,
  blockIds: string[]
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const page = await MagazinePage.findOne({ _id: pageId, magazine: magazine!._id });
  if (!page) throw ApiError.notFound("الصفحة غير موجودة");

  await Promise.all(
    blockIds.map((id, idx) =>
      MagazineBlock.updateOne(
        { _id: id, page: pageId },
        { order: idx + 1 }
      )
    )
  );

  return MagazineBlock.find({ page: pageId }).sort({ order: 1 }).lean();
}

// ─────────────────────────────────────────
// 11. Update text block content
// ─────────────────────────────────────────

export async function updateTextBlock(
  groupId:  string,
  blockId:  string,
  userId:   string,
  role:     Role,
  dto:      UpdateTextBlockDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const block = await MagazineBlock.findOne({
    _id:     blockId,
    magazine: magazine!._id,
    kind:    "text",
  });
  if (!block) throw ApiError.notFound("البلوك غير موجود");

  if (dto.title     !== undefined) block.title     = dto.title;
  if (dto.content   !== undefined) block.content   = dto.content;
  if (dto.align     !== undefined) block.align     = dto.align;
  if (dto.fontSize  !== undefined) block.fontSize  = dto.fontSize;
  if (dto.textStyle !== undefined) block.textStyle = dto.textStyle;
  if (dto.width     !== undefined) block.width     = dto.width;
  await block.save();
  return block;
}

// ─────────────────────────────────────────
// 12. Update image/video block metadata (alt, youtubeUrl)
// ─────────────────────────────────────────

export async function updateMediaBlockMeta(
  groupId:  string,
  blockId:  string,
  userId:   string,
  role:     Role,
  dto:      UpdateTextBlockDto | UpdateVideoBlockDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const block = await MagazineBlock.findOne({
    _id:      blockId,
    magazine: magazine!._id,
  });
  if (!block) throw ApiError.notFound("البلوك غير موجود");

  if ("alt"        in dto && dto.alt        !== undefined) block.alt        = dto.alt;
  if ("youtubeUrl" in dto && dto.youtubeUrl !== undefined) block.youtubeUrl = dto.youtubeUrl;
  if ("align"      in dto && dto.align      !== undefined) block.align      = dto.align;
  if ("width"      in dto && dto.width      !== undefined) block.width      = dto.width;
  await block.save();
  return block;
}

// ─────────────────────────────────────────
// 13. Delete block (+ S3 cleanup)
// ─────────────────────────────────────────

export async function deleteBlock(
  groupId: string,
  blockId: string,
  userId:  string,
  role:    Role
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const block = await MagazineBlock.findOne({
    _id:      blockId,
    magazine: magazine!._id,
  });
  if (!block) throw ApiError.notFound("البلوك غير موجود");

  // Keep the block when storage deletion fails so no orphaned S3 object is left
  // behind; the editor can safely retry the delete.
  if (block.storageKey) {
    await deleteMagazineMedia(block.storageKey);
  }

  const pageId = String(block.page);
  await block.deleteOne();

  // Re-sequence remaining blocks on the same page
  const remaining = await MagazineBlock.find({ page: pageId })
    .sort({ order: 1 })
    .lean();
  await Promise.all(
    remaining.map((b, idx) =>
      MagazineBlock.updateOne({ _id: b._id }, { order: idx + 1 })
    )
  );

  return { success: true };
}

// ─────────────────────────────────────────
// 13a. Update block canvas position
// ─────────────────────────────────────────

export async function updateBlockPosition(
  groupId: string,
  blockId: string,
  userId:  string,
  role:    Role,
  dto:     UpdateBlockPositionDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const block = await MagazineBlock.findOne({ _id: blockId, magazine: magazine!._id });
  if (!block) throw ApiError.notFound("البلوك غير موجود");

  if (dto.canvasX  !== undefined) block.canvasX  = dto.canvasX;
  if (dto.canvasY  !== undefined) block.canvasY  = dto.canvasY;
  if (dto.canvasW  !== undefined) block.canvasW  = dto.canvasW;
  if (dto.canvasH  !== undefined) block.canvasH  = dto.canvasH;
  if (dto.zIndex   !== undefined) block.zIndex   = dto.zIndex;
  if (dto.rotation !== undefined) block.rotation = dto.rotation;
  await block.save();
  return block;
}

/**
 * Persist a batch of drag/resize positions from the free editor in one request.
 * Editors keep moving blocks locally and only call this when they press "حفظ".
 */
export async function updateBlockPositions(
  groupId: string,
  userId:  string,
  role:    Role,
  dto:     UpdateBlockPositionsDto
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const blockIds = [...new Set(dto.positions.map((item) => item.blockId))];

  // Reject cross-magazine ids before writing anything.
  const owned = await MagazineBlock.find({
    _id:      { $in: blockIds },
    magazine: magazine!._id,
  })
    .select("_id")
    .lean();

  if (owned.length !== blockIds.length) {
    throw ApiError.badRequest("بعض العناصر لا تنتمي لهذه المجلة");
  }

  const now = new Date();
  await MagazineBlock.bulkWrite(
    dto.positions.map((item) => {
      const set: Record<string, number | Date> = { updatedAt: now };
      if (item.canvasX  !== undefined) set.canvasX  = item.canvasX;
      if (item.canvasY  !== undefined) set.canvasY  = item.canvasY;
      if (item.canvasW  !== undefined) set.canvasW  = item.canvasW;
      if (item.canvasH  !== undefined) set.canvasH  = item.canvasH;
      if (item.zIndex   !== undefined) set.zIndex   = item.zIndex;
      if (item.rotation !== undefined) set.rotation = item.rotation;

      return {
        updateOne: {
          filter: { _id: item.blockId, magazine: magazine!._id },
          update: { $set: set },
        },
      };
    })
  );

  return { success: true, saved: dto.positions.length };
}

// ─────────────────────────────────────────
// 13b. Social: likes + comments on pages
// ─────────────────────────────────────────

/**
 * Load a page for an ordinary member. Students who are not editors may only
 * see/interact with a published magazine, matching `getMagazine`.
 */
async function resolvePageForMember(
  groupId: string,
  pageId:  string,
  userId:  string,
  role:    Role
) {
  const access = await resolveMagazineAccess(groupId, userId, role);
  if (!access.isEditor && !access.magazine.isPublished) {
    throw ApiError.notFound("المجلة غير موجودة");
  }
  if (!mongoose.Types.ObjectId.isValid(pageId)) {
    throw ApiError.badRequest("معرّف غير صالح");
  }

  const page = await MagazinePage.findOne({
    _id:      pageId,
    magazine: access.magazine._id,
  });
  if (!page) throw ApiError.notFound("الصفحة غير موجودة");

  return { ...access, page };
}

/** Toggle the current user's like on a magazine page. */
export async function togglePageLike(
  groupId: string,
  pageId:  string,
  userId:  string,
  role:    Role
) {
  const { page } = await resolvePageForMember(groupId, pageId, userId, role);

  const existing = await MagazineLike.findOne({
    page: page._id,
    user: userId,
  });

  if (existing) {
    await existing.deleteOne();
  } else {
    try {
      await MagazineLike.create({ magazine: page.magazine, page: page._id, user: userId });
    } catch (err: unknown) {
      // Another tab/request created the same like concurrently — treat as liked.
      if ((err as { code?: number }).code !== 11000) throw err;
    }
  }

  const likeCount = await MagazineLike.countDocuments({ page: page._id });
  return { liked: !existing, likeCount };
}

/** List comments on a page, oldest first. */
export async function getPageComments(
  groupId: string,
  pageId:  string,
  userId:  string,
  role:    Role
) {
  const { page } = await resolvePageForMember(groupId, pageId, userId, role);

  return MagazineComment.find({ page: page._id })
    .populate("author", "name avatarUrl role")
    .sort({ createdAt: 1 })
    .limit(200)
    .lean();
}

/** Add a comment to a page. */
export async function addPageComment(
  groupId: string,
  pageId:  string,
  userId:  string,
  role:    Role,
  dto:     CreatePageCommentDto
) {
  const { page } = await resolvePageForMember(groupId, pageId, userId, role);

  const comment = await MagazineComment.create({
    magazine: page.magazine,
    page:     page._id,
    author:   userId,
    content:  dto.content,
  });

  return MagazineComment.findById(comment._id)
    .populate("author", "name avatarUrl role")
    .lean();
}

/** Delete a comment. Allowed for its author, magazine editors and the teacher. */
export async function deletePageComment(
  groupId:   string,
  pageId:    string,
  commentId: string,
  userId:    string,
  role:      Role
) {
  const { page, isEditor, isTeacher } = await resolvePageForMember(
    groupId, pageId, userId, role
  );

  if (!mongoose.Types.ObjectId.isValid(commentId)) {
    throw ApiError.badRequest("معرّف غير صالح");
  }

  const comment = await MagazineComment.findOne({
    _id:  commentId,
    page: page._id,
  });
  if (!comment) throw ApiError.notFound("التعليق غير موجود");

  const isAuthor = String(comment.author) === userId;
  if (!isAuthor && !isEditor && !isTeacher) {
    throw ApiError.forbidden("لا يمكنك حذف هذا التعليق");
  }

  await comment.deleteOne();
  return { success: true };
}

// ─────────────────────────────────────────
// 14. Chat: get messages
// ─────────────────────────────────────────

export async function getMessages(
  groupId: string,
  userId:  string,
  role:    Role,
  limit    = 50,
  before?: string   // ISO timestamp cursor
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  if (!isEditor) throw ApiError.forbidden("الشات متاح للمسؤولين فقط");

  const query: Record<string, unknown> = { magazine: magazine!._id };
  if (before) query.createdAt = { $lt: new Date(before) };

  const messages = await MagazineMessage.find(query)
    .populate("author", "name avatarUrl role")
    .sort({ createdAt: -1 })
    .limit(Math.min(limit, 100))
    .lean();

  return messages.reverse(); // oldest first
}

// ─────────────────────────────────────────
// 15. Chat: send message
// ─────────────────────────────────────────

export async function sendMessage(
  groupId: string,
  userId:  string,
  role:    Role,
  content: string
) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  if (!isEditor) throw ApiError.forbidden("الشات متاح للمسؤولين فقط");

  const msg = await MagazineMessage.create({
    magazine: magazine!._id,
    author:   new mongoose.Types.ObjectId(userId),
    content:  content.trim(),
  });

  return MagazineMessage.findById(msg._id)
    .populate("author", "name avatarUrl role")
    .lean();
}

// ─────────────────────────────────────────
// 16. Editor presence ("who is editing now")
// ─────────────────────────────────────────

/** Editors whose last heartbeat is older than this are no longer shown. */
const PRESENCE_ACTIVE_WINDOW_MS = 25_000;

export interface MagazineActiveEditor {
  userId:    string;
  name:      string;
  avatarUrl: string | null;
  role:      Role;
}

/**
 * Refresh the caller's presence and return the other editors currently inside
 * the magazine editor. Used for the "someone else is editing" warning.
 */
export async function heartbeatPresence(
  groupId: string,
  userId:  string,
  role:    Role
): Promise<{ others: MagazineActiveEditor[] }> {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  if (!isEditor) throw ApiError.forbidden("المحرر متاح لمسؤولي المجلة فقط");

  const now = new Date();
  try {
    await MagazinePresence.updateOne(
      { magazine: magazine!._id, user: userId },
      { $set: { lastSeen: now, group: magazine!.group } },
      { upsert: true }
    );
  } catch (err: unknown) {
    // Two tabs can race the same upsert — retry as a plain update.
    if ((err as { code?: number }).code !== 11000) throw err;
    await MagazinePresence.updateOne(
      { magazine: magazine!._id, user: userId },
      { $set: { lastSeen: now, group: magazine!.group } }
    );
  }

  const since = new Date(Date.now() - PRESENCE_ACTIVE_WINDOW_MS);
  const active = await MagazinePresence.find({
    magazine: magazine!._id,
    user:     { $ne: userId },
    lastSeen: { $gte: since },
  })
    .populate<{
      user: {
        _id:        mongoose.Types.ObjectId;
        name:       string;
        avatarUrl?: string | null;
        role:       Role;
      };
    }>("user", "name avatarUrl role")
    .sort({ lastSeen: 1 })
    .lean();

  return {
    others: active.flatMap((entry) => {
      if (!entry.user) return [];
      return [{
        userId:    String(entry.user._id),
        name:      entry.user.name,
        avatarUrl: entry.user.avatarUrl ?? null,
        role:      entry.user.role,
      }];
    }),
  };
}

/** Remove the caller's presence when they leave the editor. */
export async function leavePresence(
  groupId: string,
  userId:  string,
  role:    Role
) {
  const { magazine } = await resolveMagazineAccess(groupId, userId, role);
  await MagazinePresence.deleteOne({
    magazine: magazine!._id,
    user:     userId,
  });
  return { success: true };
}
