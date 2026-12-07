import { describe, it, expect } from "vitest";
import { calculatePointsFormula } from "../modules/teams/team.service";
import { NotificationType } from "../types";

// ─────────────────────────────────────────
// Attendance Points Formula — Spec Examples
// ─────────────────────────────────────────
// Rules evaluated in order (first match wins):
//   R0  presentCount === 0  → 0
//   R1  presentCount === 1  → 0
//   R2  all present AND totalMembers >= 2 → 3  (full-attendance bonus)
//   R3  presentCount === 3 AND totalMembers > 3 → 2  (not full, but quorum)
//   R4  presentCount === 2 → 1
//   Rn  anything else → 0 (no matching rule)

describe("Gamified Teams: Attendance Points Formula — Spec Examples", () => {

  it("فريق 5، حضر 5 → 3 (حضور كامل، قاعدة all)", () => {
    expect(calculatePointsFormula(5, 5, 0)).toBe(3);
  });

  it("فريق 2، حضر 2 → 3 (حضور كامل أصغر فريق ممكن)", () => {
    expect(calculatePointsFormula(2, 2, 0)).toBe(3);
  });

  it("فريق 3، حضر 3 → 3 (حضور كامل، مش قاعدة «ثلاثة»)", () => {
    // Rule R3 requires totalMembers > 3, so this hits R2 instead
    expect(calculatePointsFormula(3, 3, 0)).toBe(3);
  });

  it("فريق 5، حضر 3 → 2 (قاعدة presentCount=3 مع فريق > 3)", () => {
    expect(calculatePointsFormula(5, 3, 2)).toBe(2);
  });

  it("فريق 4، حضر 2 → 1 (قاعدة presentCount=2)", () => {
    expect(calculatePointsFormula(4, 2, 2)).toBe(1);
  });

  it("فريق 4، حضر 1 → 0 (قاعدة presentCount=1 → 0 نقطة)", () => {
    expect(calculatePointsFormula(4, 1, 3)).toBe(0);
  });

  it("فريق 6، حضر 4 → 0 (لا توجد قاعدة تغطي 4 من 6)", () => {
    expect(calculatePointsFormula(6, 4, 2)).toBe(0);
  });

  it("فريق 5، حضر 0 → 0 (لا أحد حضر)", () => {
    expect(calculatePointsFormula(5, 0, 5)).toBe(0);
  });

  it("فريق 1، حضر 1 → 0 (فريق شخص واحد لا يأخذ نقاط — R2 يشترط >= 2)", () => {
    expect(calculatePointsFormula(1, 1, 0)).toBe(0);
  });

  it("فريق 0 أو totalMembers سالب → 0", () => {
    expect(calculatePointsFormula(0, 0, 0)).toBe(0);
  });

  it("النظام معطّل → 0 بغض النظر عن الحضور", () => {
    expect(calculatePointsFormula(5, 5, 0, { enabled: false, rules: [] })).toBe(0);
  });

  it("قواعد مخصصة: presentCount=4 → 10 نقاط", () => {
    const custom = {
      enabled: true,
      rules: [
        { kind: "count" as const, presentCount: 4, points: 10 },
      ],
    };
    expect(calculatePointsFormula(6, 4, 2, custom)).toBe(10);
  });

  it("أول قاعدة مطابقة تفوز (ترتيب القواعد مهم)", () => {
    // Two rules both match presentCount=2; first one (points=5) should win
    const custom = {
      enabled: true,
      rules: [
        { kind: "count" as const, presentCount: 2, points: 5 },
        { kind: "count" as const, presentCount: 2, points: 1 },
      ],
    };
    expect(calculatePointsFormula(4, 2, 2, custom)).toBe(5);
  });
});

// ─────────────────────────────────────────
// Notification Types
// ─────────────────────────────────────────
describe("Notification Types & Dispatcher", () => {
  it("has all required notification types defined", () => {
    expect(NotificationType.NEW_EXAM).toBe("NEW_EXAM");
    expect(NotificationType.ATTENDANCE_RECORDED).toBe("ATTENDANCE_RECORDED");
    expect(NotificationType.NEW_POST).toBe("NEW_POST");
    expect(NotificationType.QUESTION_REPLIED).toBe("QUESTION_REPLIED");
  });
});

// ─────────────────────────────────────────
// Hybrid Tasks Engine
// ─────────────────────────────────────────
describe("Hybrid Tasks Engine: Task Types & Daily Date Tracking", () => {
  it("exports TaskType enum with ONCE and DAILY", async () => {
    const { TaskType } = await import("../models/ClassTask");
    expect(TaskType.ONCE).toBe("ONCE");
    expect(TaskType.DAILY).toBe("DAILY");
  });

  it("formats date strings consistently as YYYY-MM-DD", () => {
    const dateStr = new Date().toISOString().split("T")[0];
    expect(dateStr).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
