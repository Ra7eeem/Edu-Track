import mongoose from "mongoose";
import { Magazine }        from "../../models/Magazine";
import { MagazinePage }    from "../../models/MagazinePage";
import { MagazineBlock }   from "../../models/MagazineBlock";
import { MagazineEditor }  from "../../models/MagazineEditor";
import { MagazineMessage } from "../../models/MagazineMessage";
import { Group }           from "../../models/Group";
import { GroupTeacher }    from "../../models/GroupTeacher";
import { GroupMembership } from "../../models/GroupMembership";
import { ApiError }        from "../../utils/ApiError";
import { Role }            from "../../types";
import { deleteMagazineMedia, uploadMagazineMedia, MediaKind } from "../../lib/tigris";
import {
  SetEditorsDto,
  PublishDto,
  ReorderPagesDto,
  CreateTextBlockDto,
  CreateVideoBlockDto,
  UpdateTextBlockDto,
  UpdateVideoBlockDto,
} from "./magazine.schemas";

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
  magazine:  Awaited<ReturnType<typeof Magazine.findOne>>;
  isEditor:  boolean;   // teacher-owner OR student editor
  isTeacher: boolean;   // teacher-owner only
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
  let magazine = await Magazine.findOne({ group: groupId });
  if (!magazine) {
    magazine = await Magazine.create({ group: groupId, isPublished: false });
  }

  // Check if student is an editor
  let isEditor = isTeacher;
  if (!isEditor && role === Role.STUDENT) {
    const editorRow = await MagazineEditor.exists({
      magazine: magazine._id,
      student:  userId,
    });
    isEditor = !!editorRow;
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

  const pagesWithBlocks = pages.map((p) => ({
    ...p,
    blocks: blocksByPage.get(String(p._id)) ?? [],
  }));

  // Load editors list (for editor view)
  const editors = isEditor
    ? await MagazineEditor.find({ magazine: magazine!._id })
        .populate("student", "name email avatarUrl")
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
// 2. Set editors (teacher only)
// ─────────────────────────────────────────

export async function setEditors(
  groupId:   string,
  userId:    string,
  role:      Role,
  dto:       SetEditorsDto
) {
  const { magazine, isTeacher } = await resolveMagazineAccess(groupId, userId, role);
  assertTeacher(isTeacher);

  const magId = magazine!._id;

  // Verify all students are members of the group
  const memberCount = await GroupMembership.countDocuments({
    group:    groupId,
    student:  { $in: dto.studentIds },
    isActive: true,
  });
  if (memberCount !== dto.studentIds.length) {
    throw ApiError.badRequest("بعض الطلاب المحددين ليسوا أعضاء في المجموعة");
  }

  // Replace editors: remove all current, insert new list
  await MagazineEditor.deleteMany({ magazine: magId });

  if (dto.studentIds.length > 0) {
    await MagazineEditor.insertMany(
      dto.studentIds.map((id) => ({
        magazine: magId,
        student:  new mongoose.Types.ObjectId(id),
        addedAt:  new Date(),
      }))
    );
  }

  return MagazineEditor.find({ magazine: magId })
    .populate("student", "name email avatarUrl")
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
// 4. Add page
// ─────────────────────────────────────────

export async function addPage(groupId: string, userId: string, role: Role) {
  const { magazine, isEditor } = await resolveMagazineAccess(groupId, userId, role);
  assertEditor(isEditor);

  const lastPage = await MagazinePage.findOne({ magazine: magazine!._id })
    .sort({ order: -1 })
    .lean();
  const nextOrder = (lastPage?.order ?? 0) + 1;

  return MagazinePage.create({ magazine: magazine!._id, order: nextOrder });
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

  // Delete S3 objects for all media blocks on this page
  const mediaBlocks = await MagazineBlock.find({
    page:    pageId,
    storageKey: { $ne: null },
  }).lean();
  await Promise.all(
    mediaBlocks
      .filter((b) => b.storageKey)
      .map((b) => deleteMagazineMedia(b.storageKey!).catch(() => null))
  );

  await MagazineBlock.deleteMany({ page: pageId });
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

  return MagazineBlock.create({
    page:     pageId,
    magazine: magazine!._id,
    kind:     "text",
    order:    nextOrder,
    title:    dto.title ?? null,
    content:  dto.content,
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
  alt:       string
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
    storageKey,
    publicUrl,
    alt,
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
  alt?:        string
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
      youtubeUrl,
      alt:        alt ?? null,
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
    storageKey,
    publicUrl,
    alt:        alt ?? null,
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

  if (dto.title   !== undefined) block.title   = dto.title;
  if (dto.content !== undefined) block.content = dto.content;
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

  if (block.storageKey) {
    await deleteMagazineMedia(block.storageKey).catch(() => null);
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
