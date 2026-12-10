import mongoose from "mongoose";
import { Attendance } from "../../models/Attendance";
import { StudentScore } from "../../models/StudentScore";
import { GroupMembership } from "../../models/GroupMembership";
import { ApiError } from "../../utils/ApiError";
import { AttendanceStatus, NotificationType } from "../../types";
import { toDateOnly, parseMonthYear } from "../../utils/date";
import { parsePagination, buildPaginationMeta } from "../../utils/pagination";
import { ATTENDANCE_SCORE } from "../../config/constants";
import { Request } from "express";
import { RecordAttendanceDto } from "./attendance.schemas";
import { assertTeacherOwnsGroup } from "../teachers/teacher.service";
import { calculateTeamAttendancePoints } from "../teams/team.service";
import { notifyUsers } from "../notifications/notification.service";

// ─────────────────────────────────────────
// Record / upsert attendance (idempotent)
// ─────────────────────────────────────────

export async function recordAttendance(
  teacherId: string,
  groupId: string,
  dto: RecordAttendanceDto
) {
  await assertTeacherOwnsGroup(teacherId, groupId);

  if (!mongoose.Types.ObjectId.isValid(groupId))
    throw ApiError.badRequest("معرّف المجموعة غير صالح");

  const date = toDateOnly(dto.date);
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();

  // Validate all students are members of the group
  const studentIds = dto.records.map((r) => r.studentId);
  const memberships = await GroupMembership.find({
    group: groupId,
    student: { $in: studentIds },
    isActive: true,
  }).select("student");
  const memberSet = new Set(memberships.map((m) => String(m.student)));

  const invalidStudents = studentIds.filter((id) => !memberSet.has(id));
  if (invalidStudents.length > 0) {
    throw ApiError.badRequest(
      `الطلاب التالية معرّفاتهم غير مسجلين في المجموعة: ${invalidStudents.join(", ")}`
    );
  }

  // Build records array
  const records = dto.records.map((r) => ({
    student: new mongoose.Types.ObjectId(r.studentId),
    status: r.status,
  }));

  // Upsert session — idempotent: replace records for this date
  const session = await Attendance.findOneAndUpdate(
    { group: groupId, date },
    { $set: { records, createdBy: teacherId } },
    { upsert: true, new: true }
  );

  // Recompute each student's attendance points & streaks chronologically across all sessions
  const [allSessions, existingScores] = await Promise.all([
    Attendance.find({ group: groupId }).sort({ date: 1 }).lean(),
    StudentScore.find({ group: groupId, student: { $in: studentIds } }).lean(),
  ]);

  const existingMap = new Map<string, number>();
  for (const s of existingScores) {
    existingMap.set(String(s.student), s.bonusPoints ?? 0);
  }

  const scoreOps = studentIds.map((studentId) => {
    let currentStreak = 0;
    let longestStreak = 0;
    let attendancePoints = 0;
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;

    for (const sess of allSessions) {
      const rec = sess.records.find((r) => String(r.student) === studentId);
      if (!rec) continue;

      if (rec.status === AttendanceStatus.PRESENT) {
        presentCount++;
        currentStreak++;
        if (currentStreak > longestStreak) longestStreak = currentStreak;
        // Progressive streak bonus: +1 on 3rd & 4th, +2 on 5th & 6th, +3 on 7th & 8th...
        const streakBonus = currentStreak >= 3 ? Math.floor((currentStreak - 1) / 2) : 0;
        attendancePoints += (ATTENDANCE_SCORE.PRESENT ?? 2) + streakBonus;
      } else if (rec.status === AttendanceStatus.LATE) {
        lateCount++;
        attendancePoints += ATTENDANCE_SCORE.LATE ?? 1;
      } else if (rec.status === AttendanceStatus.ABSENT) {
        absentCount++;
        currentStreak = 0;
        attendancePoints = Math.max(0, attendancePoints + (ATTENDANCE_SCORE.ABSENT ?? -1));
      }
    }

    const bonusPoints = existingMap.get(studentId) ?? 0;
    const totalScore = Math.max(0, attendancePoints + bonusPoints);

    return StudentScore.findOneAndUpdate(
      { student: studentId, group: groupId },
      {
        $setOnInsert: { student: studentId, group: groupId, bonusPoints: 0 },
        $set: {
          score: totalScore,
          presentCount,
          lateCount,
          absentCount,
          currentStreak,
          longestStreak,
        },
      },
      { upsert: true, new: true }
    );
  });

  await Promise.all(scoreOps);

  // 1. Calculate & apply team attendance points according to the 3/2/1/0 gamified formula
  try {
    await calculateTeamAttendancePoints(groupId, dto.records, teacherId, dto.date);
  } catch (e) {
    console.error("Failed to calculate team attendance points:", e);
  }

  // 2. Dispatch attendance notification to each student
  try {
    for (const r of dto.records) {
      const statusArabic =
        r.status === AttendanceStatus.PRESENT
          ? "حاضر"
          : r.status === AttendanceStatus.LATE
          ? "متأخر"
          : "غائب";

      await notifyUsers({
        userIds: [r.studentId],
        type: NotificationType.ATTENDANCE_RECORDED,
        title: "تسجيل الحضور",
        message: `تم تسجيل حالة حضورك لتاريخ ${dto.date}: ${statusArabic}`,
        metadata: { groupId, date: dto.date, status: r.status },
      });
    }
  } catch (e) {
    console.error("Failed to dispatch attendance notifications:", e);
  }
}

// ─────────────────────────────────────────
// Get attendance history for a group
// ─────────────────────────────────────────

export async function getAttendanceHistory(
  groupId: string,
  req: Request,
  viewerId: string,
  viewerRole: string
) {
  if (!mongoose.Types.ObjectId.isValid(groupId))
    throw ApiError.badRequest("معرّف غير صالح");

  // Teacher must own the group, admin can see all
  if (viewerRole === "TEACHER") {
    await assertTeacherOwnsGroup(viewerId, groupId);
  }

  const { page, limit, skip } = parsePagination(req);
  const { month, year } = parseMonthYear(
    String(req.query.month ?? ""),
    String(req.query.year ?? "")
  );
  const studentId = req.query.studentId as string | undefined;

  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month, 1));

  const filter: mongoose.FilterQuery<typeof Attendance> = {
    group: groupId,
    date: { $gte: startDate, $lt: endDate },
  };

  const [sessions, total] = await Promise.all([
    Attendance.find(filter)
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Attendance.countDocuments(filter),
  ]);

  // If filtering by student, narrow down records
  const data = studentId
    ? sessions.map((s) => ({
        ...s,
        records: s.records.filter(
          (r) => String(r.student) === studentId
        ),
      }))
    : sessions;

  return { data, pagination: buildPaginationMeta(total, page, limit) };
}

// ─────────────────────────────────────────
// Student views their own attendance
// ─────────────────────────────────────────

export async function getMyAttendance(
  studentId: string,
  groupId: string,
  req: Request
) {
  if (!mongoose.Types.ObjectId.isValid(groupId))
    throw ApiError.badRequest("معرّف غير صالح");

  const membership = await GroupMembership.findOne({
    student: studentId,
    group: groupId,
    isActive: true,
  });
  if (!membership)
    throw ApiError.forbidden("أنت لست عضواً في هذه المجموعة");

  const { page, limit, skip } = parsePagination(req);
  const { month, year } = parseMonthYear(
    String(req.query.month ?? ""),
    String(req.query.year ?? "")
  );

  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month, 1));

  const sessions = await Attendance.find({
    group: groupId,
    date: { $gte: startDate, $lt: endDate },
  })
    .sort({ date: 1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const data = sessions.map((s) => ({
    date: s.date,
    record: s.records.find((r) => String(r.student) === studentId) ?? null,
  }));

  const total = await Attendance.countDocuments({
    group: groupId,
    date: { $gte: startDate, $lt: endDate },
  });

  return { data, pagination: buildPaginationMeta(total, page, limit) };
}
