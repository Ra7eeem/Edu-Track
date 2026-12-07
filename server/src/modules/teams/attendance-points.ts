export type AttendancePointRule =
  | { kind: "all"; minMembers: number; points: number }
  | { kind: "count"; presentCount: number; points: number; whenTeamLargerThan?: number };

export interface AttendancePointSettings {
  enabled: boolean;
  rules: AttendancePointRule[];
}

export const DEFAULT_ATTENDANCE_POINT_RULES: AttendancePointRule[] = [
  { kind: "count", presentCount: 0, points: 0 },
  { kind: "count", presentCount: 1, points: 0 },
  { kind: "all", minMembers: 2, points: 3 },
  { kind: "count", presentCount: 3, points: 2, whenTeamLargerThan: 3 },
  { kind: "count", presentCount: 2, points: 1 },
];

export const DEFAULT_ATTENDANCE_POINT_SETTINGS: AttendancePointSettings = {
  enabled: true,
  rules: DEFAULT_ATTENDANCE_POINT_RULES,
};

export function normalizeAttendancePointSettings(
  raw: Partial<AttendancePointSettings> | null | undefined
): AttendancePointSettings {
  if (!raw || !Array.isArray(raw.rules) || raw.rules.length === 0) {
    return {
      enabled: raw?.enabled !== false,
      rules: DEFAULT_ATTENDANCE_POINT_RULES.map((rule) => ({ ...rule })),
    };
  }
  return {
    enabled: raw.enabled !== false,
    rules: raw.rules,
  };
}

function ruleMatches(
  rule: AttendancePointRule,
  totalMembers: number,
  presentCount: number
): boolean {
  if (rule.kind === "all") {
    return (
      totalMembers >= rule.minMembers &&
      presentCount === totalMembers &&
      presentCount > 0
    );
  }
  if (presentCount !== rule.presentCount) return false;
  if (rule.whenTeamLargerThan != null && totalMembers <= rule.whenTeamLargerThan) return false;
  return true;
}

/** First matching rule wins. Missing settings use the product defaults. */
export function calculatePointsFormula(
  totalMembers: number,
  presentCount: number,
  _absentCount = 0,
  settings?: Partial<AttendancePointSettings> | null
): number {
  if (totalMembers <= 0 || presentCount < 0) return 0;
  const resolved = normalizeAttendancePointSettings(settings);
  if (!resolved.enabled) return 0;
  for (const rule of resolved.rules) {
    if (ruleMatches(rule, totalMembers, presentCount)) return rule.points;
  }
  return 0;
}
