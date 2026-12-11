import mongoose from "mongoose";
import { User } from "../../models/User";
import { GroupMembership } from "../../models/GroupMembership";
import { JoinRequest } from "../../models/JoinRequest";
import { StudentScore } from "../../models/StudentScore";
import { ApiError } from "../../utils/ApiError";
import { getFileUrl } from "../../middleware/upload";
import { Request } from "express";
import { UpdateStudentProfileDto } from "./student.schemas";
import { getMyAttendance } from "../attendance/attendance.service";
import { parseMonthYear } from "../../utils/date";
import { parsePagination, buildPaginationMeta } from "../../utils/pagination";

export async function getMyProfile(studentId: string) {
  const student = await User.findById(studentId);
  if (!student) throw ApiError.notFound("المستخدم غير موجود");
  return student;
}

export async function updateMyProfile(
  studentId: string,
  dto: UpdateStudentProfileDto,
  avatarFilename?: string
) {
  if (dto.socialLinks !== undefined) {
    const existing = await User.findById(studentId).select("ownedShopItems").lean();
    if (!existing) throw ApiError.notFound("المستخدم غير موجود");
    if (!(existing.ownedShopItems ?? []).includes("feat-social-links")) {
      throw ApiError.forbidden("يجب شراء ميزة روابط التواصل الاجتماعي من المتجر أولاً");
    }
  }

  const update: Record<string, unknown> = { ...dto };
  if (avatarFilename) update.avatarUrl = getFileUrl(avatarFilename);

  const student = await User.findByIdAndUpdate(studentId, update, {
    new: true,
    runValidators: true,
  });
  if (!student) throw ApiError.notFound("المستخدم غير موجود");
  return student;
}

export async function getMyGroups(studentId: string, req: Request) {
  const { page, limit, skip } = parsePagination(req);
  const [memberships, total] = await Promise.all([
    GroupMembership.find({ student: studentId, isActive: true })
      .populate("group", "name description imageUrl createdAt")
      .sort({ joinedAt: -1 })
      .skip(skip)
      .limit(limit),
    GroupMembership.countDocuments({ student: studentId, isActive: true }),
  ]);
  return {
    data: memberships.map((m) => m.group),
    pagination: buildPaginationMeta(total, page, limit),
  };
}

export async function getMyJoinRequests(studentId: string, req: Request) {
  const { page, limit, skip } = parsePagination(req);
  const [data, total] = await Promise.all([
    JoinRequest.find({ student: studentId })
      .populate("group", "name imageUrl")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    JoinRequest.countDocuments({ student: studentId }),
  ]);
  return { data, pagination: buildPaginationMeta(total, page, limit) };
}

export async function getMyAttendanceInGroup(
  studentId: string,
  groupId: string,
  req: Request
) {
  return getMyAttendance(studentId, groupId, req);
}

export async function getMyScores(studentId: string, req: Request) {
  const scores = await StudentScore.find({ student: studentId })
    .populate("group", "name imageUrl")
    .lean();

  return { scores };
}

// ─────────────────────────────────────────
// Dashboard — all data in one roundtrip
// ─────────────────────────────────────────

export async function getDashboard(studentId: string) {

  // Step 1: profile + groups + notifications in parallel
  const { Notification } = await import("../../models/Notification");
  const { Post }         = await import("../../models/Post");

  const [student, memberships, recentNotifs] = await Promise.all([
    User.findById(studentId).select("-passwordHash").lean(),
    GroupMembership.find({ student: studentId, isActive: true })
      .populate("group", "name description imageUrl grades createdAt updatedAt")
      .sort({ joinedAt: -1 })
      .limit(3)
      .lean(),
    // Model field is `user`, NOT `recipient` — wrong key made notifications empty
    Notification.find({ user: studentId })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  if (!student) throw ApiError.notFound("المستخدم غير موجود");

  const firstGroupRaw = memberships[0]?.group;
  const firstGroup    = firstGroupRaw as unknown as (Record<string, unknown> & { _id: unknown }) | undefined;
  const groupId       = firstGroup ? String(firstGroup._id) : null;

  // Step 2: if group exists, fetch posts + ranking in parallel
  let posts:   unknown[] = [];
  let rankData: unknown  = null;
  let top3:    unknown[] = [];
  let myTeam:  unknown   = null;
  let todayQuestionStatus: unknown = null;
  let unwatchedLessons: unknown[] = [];
  let pendingExams: unknown[] = [];

  const { StudentScore: MS } = await import("../../models/StudentScore");

  if (groupId) {
    const { Team }             = await import("../../models/Team");
    const { DailyQuestion }    = await import("../../models/DailyQuestion");
    const { DailyAnswer }      = await import("../../models/DailyAnswer");
    const { Lesson }           = await import("../../models/Lesson");
    const { LessonProgress }   = await import("../../models/LessonProgress");
    const { Assignment, AssignmentType } = await import("../../models/Assignment");
    const { ExamSubmission }   = await import("../../models/ExamSubmission");

    const todayDate = new Date().toISOString().split("T")[0];

    const [postsRaw, allScores, myTeamDoc, allTeams, dq, recentLessons, recentExams] = await Promise.all([
      Post.find({ group: groupId })
        .sort({ createdAt: -1 })
        .limit(3)
        .populate("author", "name avatarUrl")
        .lean(),
      MS.find({ group: groupId })
        .populate("student", "name avatarUrl grade")
        .sort({ score: -1 })
        .lean(),
      Team.findOne({ classroom: groupId, members: studentId, isActive: true }).lean(),
      Team.find({ classroom: groupId, isActive: true }).sort({ currentCycleScore: -1 }).lean(),
      DailyQuestion.findOne({ classroom: groupId, date: todayDate, isActive: true }).lean(),
      Lesson.find({ classroom: groupId, isActive: true })
        .populate("course", "title")
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
      Assignment.find({ group: groupId, type: AssignmentType.EXAM, isHidden: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    if (recentLessons.length > 0) {
      const lessonIds = recentLessons.map((l) => l._id);
      const completedProgress = await LessonProgress.find({
        student: studentId,
        lesson: { $in: lessonIds },
        isCompleted: true,
      })
        .select("lesson")
        .lean();
      const completedSet = new Set(completedProgress.map((p) => String(p.lesson)));
      unwatchedLessons = recentLessons
        .filter((l) => !completedSet.has(String(l._id)))
        .slice(0, 5)
        .map((l) => ({
          _id: l._id,
          title: l.title,
          courseTitle: (l.course as any)?.title ?? "",
          youtubeVideoId: l.youtubeVideoId,
          createdAt: l.createdAt,
        }));
    }

    if (recentExams.length > 0) {
      const examIds = recentExams.map((e) => e._id);
      const submissions = await ExamSubmission.find({
        student: studentId,
        assignment: { $in: examIds },
      })
        .select("assignment")
        .lean();
      const submittedSet = new Set(submissions.map((s) => String(s.assignment)));
      const now = new Date();
      pendingExams = recentExams
        .filter((e) => {
          if (submittedSet.has(String(e._id))) return false;
          if (e.availableTo && new Date(e.availableTo) < now) return false;
          return true;
        })
        .slice(0, 5)
        .map((e) => ({
          _id: e._id,
          title: e.title,
          dueDate: e.dueDate,
          durationMinutes: e.durationMinutes,
          questionCount: (e.questions ?? []).length,
          createdAt: e.createdAt,
        }));
    }

    posts = postsRaw;

    const rankIdx = allScores.findIndex(s => {
      const sId = (s.student as any)?._id || s.student;
      return String(sId) === studentId;
    });
    const myScore = rankIdx >= 0 ? allScores[rankIdx] : undefined;

    rankData = myScore ? {
      rank:         rankIdx + 1,
      score:        myScore.score,
      presentCount: myScore.presentCount,
      absentCount:  myScore.absentCount,
      totalMembers: allScores.length,
      pointsToNextRank:
        rankIdx > 0
          ? Math.max((allScores[rankIdx - 1]?.score ?? myScore.score) - myScore.score + 1, 1)
          : 0,
    } : null;

    top3 = allScores.slice(0, 3).map((s, idx) => {
      const studentObj = s.student as any;
      return {
        rank: idx + 1,
        studentId: String(studentObj?._id || studentObj?.id || s.student),
        name: studentObj?.name || "طالب",
        avatarUrl: studentObj?.avatarUrl,
        grade: studentObj?.grade,
        score: s.score,
      };
    });

    if (myTeamDoc) {
      const teamRank = allTeams.findIndex(t => String(t._id) === String(myTeamDoc._id)) + 1;
      myTeam = {
        _id: myTeamDoc._id,
        name: myTeamDoc.name,
        currentCycleScore: myTeamDoc.currentCycleScore,
        totalScore: myTeamDoc.totalScore,
        teamRank: teamRank || 1,
        totalTeams: allTeams.length,
      };
    }

    if (dq) {
      const ans = await DailyAnswer.findOne({ dailyQuestion: dq._id, student: studentId }).lean();
      todayQuestionStatus = {
        questionId: dq._id,
        rewardPoints: dq.rewardPoints,
        alreadyAnswered: !!ans,
        isCorrect: ans?.isCorrect ?? null,
      };
    }
  }

  const [unreadCount, allMyScores] = await Promise.all([
    (await import("../../models/Notification")).Notification.countDocuments({ user: studentId, isRead: false }),
    MS.find({ student: studentId }).select("score").lean(),
  ]);
  const totalEarnedCoins = allMyScores.reduce((sum, s) => sum + (s.score ?? 0), 0);
  const balance = Math.max(0, totalEarnedCoins - ((student as any).spentCoins ?? 0));

  return {
    student,
    balance,
    groups:       memberships.map(m => m.group),
    notifications: recentNotifs,
    unreadCount,
    firstGroup,
    posts,
    rank: rankData,
    top3,
    myTeam,
    todayQuestion: todayQuestionStatus,
    unwatchedLessons,
    pendingExams,
  };
}
