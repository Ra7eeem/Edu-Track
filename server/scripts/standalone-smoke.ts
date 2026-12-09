/* Temporary fixture for the standalone magazine page check — delete after use. */
import "dotenv/config"
import mongoose from "mongoose"
import argon2 from "argon2"
import { User } from "../src/models/User"
import { Group } from "../src/models/Group"
import { GroupTeacher } from "../src/models/GroupTeacher"
import { GroupMembership } from "../src/models/GroupMembership"
import { Magazine } from "../src/models/Magazine"
import { Role } from "../src/types"
import * as MagazineService from "../src/modules/magazine/magazine.service"

const DOMAIN = "standalone.local";
const PASSWORD = "Standalone@12345";

(async () => {
  await mongoose.connect(process.env.MONGODB_URI!)
  const db = mongoose.connection.db!

  const oldUsers = await User.find({ email: new RegExp(`@${DOMAIN.replace(/\./g, "\\.")}$`) })
  const oldIds = oldUsers.map((u) => u._id)
  if (oldIds.length) {
    const oldGroups = await Group.find({ createdBy: { $in: oldIds } })
    const gids = oldGroups.map((g) => g._id)
    const mags = await Magazine.find({ group: { $in: gids } })
    const mids = mags.map((m) => m._id)
    for (const col of ["magazineblocks", "magazinepages", "magazinemessages", "magazinelikes", "magazinecomments"]) {
      await db.collection(col).deleteMany({ magazine: { $in: mids } })
    }
    await Magazine.deleteMany({ _id: { $in: mids } })
    await GroupMembership.deleteMany({ group: { $in: gids } })
    await GroupTeacher.deleteMany({ group: { $in: gids } })
    await Group.deleteMany({ _id: { $in: gids } })
    await User.deleteMany({ _id: { $in: oldIds } })
  }

  const passwordHash = await argon2.hash(PASSWORD)
  const teacher = await User.create({
    name: "مدرس المجلة المستقلة",
    email: `teacher@${DOMAIN}`,
    passwordHash,
    role: Role.TEACHER,
  })
  const student = await User.create({
    name: "طالب المجلة المستقلة",
    email: `student@${DOMAIN}`,
    passwordHash,
    role: Role.STUDENT,
  })

  const groupA = await Group.create({
    name: "مجموعة المجلة الأولى",
    description: "فيها مجلة منشورة",
    grades: [],
    createdBy: teacher._id,
  })
  const groupB = await Group.create({
    name: "مجموعة المجلة الثانية",
    description: "بدون مجلة",
    grades: [],
    createdBy: teacher._id,
  })
  await GroupTeacher.create([
    { group: groupA._id, teacher: teacher._id },
    { group: groupB._id, teacher: teacher._id },
  ])
  await GroupMembership.create([
    { group: groupA._id, student: student._id },
    { group: groupB._id, student: student._id },
  ])

  const tid = String(teacher._id)
  const gid = String(groupA._id)
  const page = await MagazineService.addPage(gid, tid, Role.TEACHER)
  await MagazineService.updatePage(gid, String(page._id), tid, Role.TEACHER, {
    title: "صفحة البداية",
    subtitle: "اختبار صفحة المجلة المستقلة",
    theme: "paper",
  })
  await MagazineService.addTextBlock(gid, String(page._id), tid, Role.TEACHER, {
    content: "محتوى صفحة المجلة المستقلة",
    textStyle: "heading",
    fontSize: 28,
  })
  await MagazineService.setPublished(gid, tid, Role.TEACHER, { isPublished: true })

  console.log(JSON.stringify({
    teacherEmail: `teacher@${DOMAIN}`,
    studentEmail: `student@${DOMAIN}`,
    password: PASSWORD,
    groupA: gid,
    groupB: String(groupB._id),
  }, null, 2))

  await mongoose.disconnect()
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
