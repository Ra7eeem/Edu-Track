import mongoose from "mongoose";
import { User } from "../../models/User";
import { StudentScore } from "../../models/StudentScore";
import { ApiError } from "../../utils/ApiError";
import { SHOP_CATALOG, findShopItem } from "./store.catalog";

export async function getStudentBalanceInfo(studentId: string) {
  const [user, scores] = await Promise.all([
    User.findById(studentId)
      .select("spentCoins ownedShopItems activeTheme activeAnimation")
      .lean(),
    StudentScore.find({ student: studentId }).select("score").lean(),
  ]);
  if (!user) throw ApiError.notFound("المستخدم غير موجود");

  const totalEarned = scores.reduce((sum, s) => sum + (s.score ?? 0), 0);
  const spentCoins = user.spentCoins ?? 0;
  const balance = Math.max(0, totalEarned - spentCoins);

  return {
    balance,
    totalEarned,
    spentCoins,
    ownedItems: user.ownedShopItems ?? [],
    activeTheme: user.activeTheme ?? null,
    activeAnimation: user.activeAnimation ?? null,
  };
}

export async function getStoreOverview(studentId: string) {
  const info = await getStudentBalanceInfo(studentId);
  return {
    ...info,
    catalog: SHOP_CATALOG,
  };
}

export async function purchaseShopItem(studentId: string, itemId: string) {
  const item = findShopItem(itemId);
  if (!item) throw ApiError.notFound("العنصر غير موجود في المتجر");

  const info = await getStudentBalanceInfo(studentId);
  if (info.ownedItems.includes(itemId)) {
    throw ApiError.conflict("أنت تمتلك هذا العنصر بالفعل");
  }
  if (info.balance < item.price) {
    throw ApiError.badRequest(
      `رصيدك الحالي (${info.balance} نقطة) غير كافٍ لشراء "${item.name}" (${item.price} نقطة)`
    );
  }

  const updateOps: Record<string, unknown> = {
    $inc: { spentCoins: item.price },
    $addToSet: { ownedShopItems: itemId },
  };
  if (item.kind === "theme") {
    updateOps.$set = { activeTheme: itemId };
  } else if (item.kind === "animation") {
    updateOps.$set = { activeAnimation: itemId };
  }

  const updated = await User.findByIdAndUpdate(
    studentId,
    updateOps,
    { new: true }
  ).select("spentCoins ownedShopItems activeTheme activeAnimation");

  if (!updated) throw ApiError.notFound("المستخدم غير موجود");

  return {
    balance: Math.max(0, info.totalEarned - (updated.spentCoins ?? 0)),
    totalEarned: info.totalEarned,
    spentCoins: updated.spentCoins ?? 0,
    ownedItems: updated.ownedShopItems ?? [],
    activeTheme: updated.activeTheme ?? null,
    activeAnimation: updated.activeAnimation ?? null,
    purchasedItem: item,
  };
}

export async function equipShopItem(
  studentId: string,
  itemId: string | null,
  kind: "theme" | "animation"
) {
  const field = kind === "theme" ? "activeTheme" : "activeAnimation";

  if (itemId === null) {
    const updated = await User.findByIdAndUpdate(
      studentId,
      { $set: { [field]: null } },
      { new: true }
    ).select("activeTheme activeAnimation ownedShopItems spentCoins");
    if (!updated) throw ApiError.notFound("المستخدم غير موجود");
    return updated;
  }

  const item = findShopItem(itemId);
  if (!item || item.kind !== kind) {
    throw ApiError.badRequest("عنصر غير صالح");
  }

  const user = await User.findById(studentId).select("ownedShopItems").lean();
  if (!user) throw ApiError.notFound("المستخدم غير موجود");
  if (!(user.ownedShopItems ?? []).includes(itemId)) {
    throw ApiError.forbidden("يجب شراء هذا العنصر أولاً قبل تفعيله");
  }

  const updated = await User.findByIdAndUpdate(
    studentId,
    { $set: { [field]: itemId } },
    { new: true }
  ).select("activeTheme activeAnimation ownedShopItems spentCoins");

  return updated;
}

export async function getPublicStudentProfile(targetUserId: string) {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw ApiError.badRequest("معرّف غير صالح");
  }

  const { Team } = await import("../../models/Team");
  const { GroupMembership } = await import("../../models/GroupMembership");

  const [user, scores, team, membership] = await Promise.all([
    User.findById(targetUserId)
      .select("name avatarUrl grade bio role activeTheme activeAnimation ownedShopItems spentCoins socialLinks createdAt")
      .lean(),
    StudentScore.find({ student: targetUserId })
      .populate("group", "name")
      .lean(),
    Team.findOne({ members: targetUserId, isActive: true })
      .select("name")
      .lean(),
    GroupMembership.findOne({ student: targetUserId, isActive: { $ne: false } })
      .populate("group", "name")
      .lean(),
  ]);

  if (!user) throw ApiError.notFound("المستخدم غير موجود");

  const totalScore = scores.reduce((sum, s) => sum + (s.score ?? 0), 0);
  const presentCount = scores.reduce((sum, s) => sum + (s.presentCount ?? 0), 0);
  const absentCount = scores.reduce((sum, s) => sum + (s.absentCount ?? 0), 0);
  const balance = Math.max(0, totalScore - ((user as any).spentCoins ?? 0));
  const currentStreak = scores.reduce((max, s) => Math.max(max, (s as any).currentStreak ?? 0), 0);
  const longestStreak = scores.reduce((max, s) => Math.max(max, (s as any).longestStreak ?? 0), 0);
  const groupName =
    (membership?.group as any)?.name ??
    (scores[0]?.group as any)?.name ??
    null;

  let rank: number | null = null;
  const primaryScore = scores[0];
  if (primaryScore?.group) {
    const gid = (primaryScore.group as any)._id ?? primaryScore.group;
    const higherCount = await StudentScore.countDocuments({
      group: gid,
      score: { $gt: primaryScore.score ?? 0 },
    });
    rank = higherCount + 1;
  }

  return {
    student: {
      _id: user._id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      grade: user.grade,
      bio: (user as any).bio ?? null,
      role: user.role,
      activeTheme: (user as any).activeTheme ?? null,
      activeAnimation: (user as any).activeAnimation ?? null,
      socialLinks: ((user as any).ownedShopItems ?? []).includes("feat-social-links")
        ? ((user as any).socialLinks ?? null)
        : null,
      createdAt: (user as any).createdAt ?? null,
    },
    totalScore,
    presentCount,
    absentCount,
    balance,
    rank,
    groupName,
    teamName: team?.name ?? null,
    currentStreak,
    longestStreak,
    groupsCount: scores.length,
    ownedCount: ((user as any).ownedShopItems ?? []).length,
  };
}
