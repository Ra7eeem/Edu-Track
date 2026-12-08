/* Temporary smoke-test fixture — safe to delete. Creates an isolated group. */
import "dotenv/config";
import mongoose from "mongoose";
import argon2 from "argon2";
import { User } from "../src/models/User";
import { Group } from "../src/models/Group";
import { GroupTeacher } from "../src/models/GroupTeacher";
import { GroupMembership } from "../src/models/GroupMembership";
import { Team } from "../src/models/Team";
import { Magazine } from "../src/models/Magazine";
import { Role } from "../src/types";
import * as MagazineService from "../src/modules/magazine/magazine.service";

const EMAIL_DOMAIN = "smoke.edutrack.local";
const PASSWORD = "Smoke@12345";

(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);

  // Clean any previous smoke run first.
  const oldUsers = await User.find({ email: new RegExp(`@${EMAIL_DOMAIN.replace(/\./g, "\\.")}$`) });
  const oldIds = oldUsers.map((u) => u._id);
  if (oldIds.length) {
    const oldGroups = await Group.find({ createdBy: { $in: oldIds } });
    const oldGroupIds = oldGroups.map((g) => g._id);
    const oldMags = await Magazine.find({ group: { $in: oldGroupIds } });
    const oldMagIds = oldMags.map((m) => m._id);
    await mongoose.connection.db!.collection("magazineblocks").deleteMany({ magazine: { $in: oldMagIds } });
    await mongoose.connection.db!.collection("magazinepages").deleteMany({ magazine: { $in: oldMagIds } });
    await mongoose.connection.db!.collection("magazinemessages").deleteMany({ magazine: { $in: oldMagIds } });
    await mongoose.connection.db!.collection("magazinelikes").deleteMany({ magazine: { $in: oldMagIds } });
    await mongoose.connection.db!.collection("magazinecomments").deleteMany({ magazine: { $in: oldMagIds } });
    await Magazine.deleteMany({ _id: { $in: oldMagIds } });
    await Team.deleteMany({ classroom: { $in: oldGroupIds } });
    await GroupMembership.deleteMany({ group: { $in: oldGroupIds } });
    await GroupTeacher.deleteMany({ group: { $in: oldGroupIds } });
    await Group.deleteMany({ _id: { $in: oldGroupIds } });
    await User.deleteMany({ _id: { $in: oldIds } });
  }

  const passwordHash = await argon2.hash(PASSWORD);
  const teacher = await User.create({
    name: "مدرس تجربة المجلة",
    email: `teacher@${EMAIL_DOMAIN}`,
    passwordHash,
    role: Role.TEACHER,
  });
  const editor = await User.create({
    name: "طالب فريق المجلة",
    email: `editor@${EMAIL_DOMAIN}`,
    passwordHash,
    role: Role.STUDENT,
  });
  const viewer = await User.create({
    name: "طالب قارئ",
    email: `viewer@${EMAIL_DOMAIN}`,
    passwordHash,
    role: Role.STUDENT,
  });

  const group = await Group.create({
    name: "مجموعة تجربة المجلة",
    description: "مجموعة مؤقتة لاختبار المجلة ثم تُحذف",
    grades: [],
    createdBy: teacher._id,
  });
  await GroupTeacher.create({ group: group._id, teacher: teacher._id });
  await GroupMembership.create([
    { group: group._id, student: editor._id },
    { group: group._id, student: viewer._id },
  ]);

  const team = await Team.create({
    name: "فريق تحرير المجلة",
    classroom: group._id,
    teacher: teacher._id,
    members: [editor._id],
  });

  const groupId = String(group._id);
  const teacherId = String(teacher._id);

  await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
    teamIds: [String(team._id)],
  });

  // Page 1 — free-form canvas.
  const page1 = await MagazineService.addPage(groupId, teacherId, Role.TEACHER);
  await MagazineService.updatePage(groupId, String(page1._id), teacherId, Role.TEACHER, {
    title: "صفحة حرّة",
    subtitle: "اسحب العناصر في وضع التحرير",
    theme: "paper",
    layout: "canvas",
  });
  const p1 = String(page1._id);
  const head = await MagazineService.addTextBlock(groupId, p1, teacherId, Role.TEACHER, {
    content: "عنوان الصفحة الحرة",
    textStyle: "heading",
    fontSize: 30,
    align: "start",
  });
  const body = await MagazineService.addTextBlock(groupId, p1, teacherId, Role.TEACHER, {
    content:
      "هذه فقرة نصية داخل صفحة تخطيط حر. يمكن سحبها وتغيير حجمها من محرر المجلة، وتظهر هنا في القارئ بنفس المكان.",
    textStyle: "body",
    fontSize: 16,
  });
  const video = await MagazineService.addVideoBlock(
    groupId, p1, teacherId, Role.TEACHER, "youtube",
    undefined, undefined, undefined,
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "فيديو تجريبي"
  );
  await MagazineService.updateBlockPosition(groupId, String(head._id), teacherId, Role.TEACHER, {
    canvasX: 8, canvasY: 6, canvasW: 84, canvasH: 120, zIndex: 3,
  });
  await MagazineService.updateBlockPosition(groupId, String(body._id), teacherId, Role.TEACHER, {
    canvasX: 8, canvasY: 20, canvasW: 50, canvasH: 210, zIndex: 2, rotation: -2,
  });
  await MagazineService.updateBlockPosition(groupId, String(video._id), teacherId, Role.TEACHER, {
    canvasX: 30, canvasY: 45, canvasW: 62, canvasH: 300, zIndex: 1, rotation: 3,
  });

  // Page 2 — classic flow layout.
  const page2 = await MagazineService.addPage(groupId, teacherId, Role.TEACHER);
  await MagazineService.updatePage(groupId, String(page2._id), teacherId, Role.TEACHER, {
    title: "صفحة عادية",
    subtitle: "تخطيط تلقائي",
    theme: "emerald",
    layout: "flow",
  });
  const p2 = String(page2._id);
  await MagazineService.addTextBlock(groupId, p2, teacherId, Role.TEACHER, {
    title: "افتتاحية",
    content: "هذه صفحة بالتخطيط التلقائي القديم للتأكد من عدم تأثره بالميزة الجديدة.",
    textStyle: "heading",
    fontSize: 26,
  });
  await MagazineService.addTextBlock(groupId, p2, teacherId, Role.TEACHER, {
    content: "نص عادي في صفحة تلقائية. يظهر فوق بعضه بشكل مرتب.",
    textStyle: "body",
    fontSize: 16,
    width: 80,
    align: "center",
  });

  // Engagement signals.
  const editorId = String(editor._id);
  const viewerId = String(viewer._id);
  await MagazineService.setPublished(groupId, teacherId, Role.TEACHER, { isPublished: true });
  await MagazineService.togglePageLike(groupId, p1, viewerId, Role.STUDENT);
  await MagazineService.addPageComment(groupId, p1, viewerId, Role.STUDENT, {
    content: "تعليق من قارئ عادي على الصفحة الحرة",
  });
  await MagazineService.addPageComment(groupId, p1, editorId, Role.STUDENT, {
    content: "رد من فريق تحرير المجلة",
  });
  await MagazineService.sendMessage(groupId, editorId, Role.STUDENT, "رسالة تجربة من فريق المجلة");
  await MagazineService.sendMessage(groupId, teacherId, Role.TEACHER, "أهلاً بالفريق، جاهزون للنشر؟");

  const ids = {
    groupId,
    teacherId,
    editorId,
    viewerId,
    teamId: String(team._id),
    magazineId: String((await Magazine.findOne({ group: group._id }))!._id),
    pageIds: [p1, p2],
  };
  const fs = await import("node:fs");
  fs.writeFileSync(
    new URL("./.smoke-ids.json", import.meta.url),
    JSON.stringify(ids, null, 2)
  );

  console.log(JSON.stringify({
    ...ids,
    logins: {
      teacher: `teacher@${EMAIL_DOMAIN} / ${PASSWORD}`,
      editor: `editor@${EMAIL_DOMAIN} / ${PASSWORD}`,
      viewer: `viewer@${EMAIL_DOMAIN} / ${PASSWORD}`,
    },
  }, null, 2));

  await mongoose.disconnect();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
