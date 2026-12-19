export const OUR_GRADES = ["7", "4", "K"] as const;
export type Grade = (typeof OUR_GRADES)[number];
export type Scope = "child" | "all" | "school";
export type Section = "homework" | "project" | "event" | "deadline" | "remember";

export type DraftItem = {
  title: string;
  section: Section;
  actionRequired: boolean;
  actionText: string | null;
  dueOn: string | null;
  eventOn: string | null;
  childGrades: Grade[];
  scope: Scope;
  reason: string;
};

const WORD_TO_GRADE: Record<string, string> = {
  kindergarten: "K",
  kinder: "K",
  first: "1",
  second: "2",
  third: "3",
  fourth: "4",
  fifth: "5",
  sixth: "6",
  seventh: "7",
  eighth: "8",
  ninth: "9",
  tenth: "10",
  eleventh: "11",
  twelfth: "12",
};

export function isOurGrade(grade: string): grade is Grade {
  return grade === "7" || grade === "4" || grade === "K";
}

function gradeNumber(grade: string) {
  if (grade.toLowerCase() === "k") return 0;
  const value = Number(grade);
  return Number.isInteger(value) ? value : null;
}

function addRange(found: Set<string>, startRaw: string, endRaw: string) {
  const start = gradeNumber(startRaw);
  const end = gradeNumber(endRaw);
  if (start === null || end === null) return;
  const low = Math.min(start, end);
  const high = Math.max(start, end);
  for (let grade = low; grade <= high; grade += 1) {
    found.add(grade === 0 ? "K" : String(grade));
  }
}

export function detectGrades(text: string) {
  const found = new Set<string>();
  const source = text.toLowerCase();

  if (/\b(kindergarten|kindergartners?|kinder)\b/.test(source) || /\bgrade\s*k\b/.test(source)) {
    found.add("K");
  }
  if (/\bpre-?k(?:indergarten)?\b|\bpreschool\b|\bprekindergarten\b/.test(source)) {
    found.add("PK");
  }
  if (/\bhigh school\b/.test(source)) {
    found.add("HS");
  }

  const range = /\bgrades?\s+(k|\d{1,2})\s*(?:-|–|—|through|to)\s*(k|\d{1,2})\b/gi;
  for (const match of source.matchAll(range)) {
    addRange(found, match[1], match[2]);
  }
  const kinderRange = /\bk\s*[-–—]\s*(\d{1,2})\b/gi;
  for (const match of source.matchAll(kinderRange)) {
    addRange(found, "k", match[1]);
  }

  const wordGrade = /\b(kindergarten|kinder|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\s*-?\s*grad(?:e|ers)\b/gi;
  for (const match of source.matchAll(wordGrade)) {
    const grade = WORD_TO_GRADE[match[1].toLowerCase()];
    if (grade) found.add(grade);
  }

  const ordinal = /\b(\d{1,2})(?:st|nd|rd|th)\s*-?\s*grad(?:e|ers)\b/gi;
  for (const match of source.matchAll(ordinal)) {
    found.add(String(Number(match[1])));
  }

  const numeric = /\bgrades?\s+(\d{1,2})\b/gi;
  for (const match of source.matchAll(numeric)) {
    found.add(String(Number(match[1])));
  }

  return found;
}

export type Audience = "none" | "elementary" | "middle" | "whole" | "both";

export function detectAudience(text: string): Audience {
  const source = text.toLowerCase();
  const elementary =
    /\b(all|entire|whole)\s+elementary\b/.test(source) ||
    /\belementary\s+(students|families|parents|schoolwide|newsletter|news|update|weekly|bulletin)\b/.test(
      source,
    ) ||
    /\belementary\b/.test(source);
  const middle =
    /\b(all|entire|whole)\s+middle school\b/.test(source) ||
    /\bmiddle school\s+(students|families|parents|newsletter|news|update|weekly|bulletin)\b/.test(
      source,
    ) ||
    /\bmiddle school\b/.test(source);
  const whole =
    /\b(all|entire|whole)\s+school\b/.test(source) ||
    /\ball (students|families|parents)\b/.test(source) ||
    /\bno school\b/.test(source) ||
    /\bschool (is )?closed\b/.test(source) ||
    /\bearly (dismissal|release|out)\b/.test(source) ||
    /\bsnow day\b/.test(source) ||
    /\bdelayed start\b/.test(source) ||
    /\bpicture day\b/.test(source) ||
    /\ball grades\b/.test(source) ||
    /\bk\s*[-–]\s*(8|12)\b/.test(source);

  if (elementary && middle) return "both";
  if (whole && !elementary && !middle) return "whole";
  if (elementary) return "elementary";
  if (middle) return "middle";
  if (whole) return "whole";
  return "none";
}

function withGrades(item: DraftItem, grades: Grade[], scope: Scope): DraftItem {
  return { ...item, childGrades: grades, scope };
}

function courseGrades(text: string) {
  const found = new Set<string>();
  if (/\bpre-?algebra\b/i.test(text)) found.add("7");
  return found;
}

export function applyGradeGate(
  item: DraftItem,
  source: string,
): { keep: true; item: DraftItem } | { keep: false; reason: string } {
  const detected = detectGrades(source);
  for (const grade of courseGrades(source)) detected.add(grade);
  const ours = [...detected].filter(isOurGrade);
  const others = [...detected].filter((grade) => !isOurGrade(grade));
  const specific = detected.size > 0;
  const audience = specific ? "none" : detectAudience(source);

  if (specific && ours.length === 0) {
    return {
      keep: false,
      reason: `Only about other grades (${others.join(", ")})`,
    };
  }

  if (ours.length > 0) {
    const grades = [...new Set(ours)];
    return {
      keep: true,
      item: withGrades(item, grades, grades.length === 3 ? "all" : "child"),
    };
  }

  if (audience === "elementary") {
    return { keep: true, item: withGrades(item, ["4", "K"], "child") };
  }
  if (audience === "middle") {
    return { keep: true, item: withGrades(item, ["7"], "child") };
  }
  if (audience === "both" || audience === "whole" || !specific) {
    return { keep: true, item: withGrades(item, [], "school") };
  }

  return { keep: false, reason: "Does not apply to grade 7, 4, or kindergarten" };
}

const ACTION_HINT =
  /\b(due|rsvp|permission|bring|sign|pay|payment|closed|dismissal|no school|picture day|conference|form|volunteer|tomorrow|friday|monday)\b/i;

export function worthKeepingDespiteDiscard(source: string) {
  const detected = detectGrades(source);
  const ours = [...detected].some(isOurGrade);
  const others = [...detected].some((grade) => !isOurGrade(grade));
  if (others && !ours) return false;
  if (ours) return true;
  const audience = detectAudience(source);
  if (audience !== "none") return true;
  return detected.size === 0 && ACTION_HINT.test(source);
}
