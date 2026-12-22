import { classLabel } from "@/lib/assignments";
import type { Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import type { Attempt } from "@/lib/progress";

export type TeacherAttemptItem = Attempt["items"][number];

export type TeacherAttemptRow = {
  id: string;
  ms: number | null;
  user_id: string;
  kind: string;
  level: string;
  subject: string;
  label: string;
  at: string;
  items: TeacherAttemptItem[];
};

export type TeacherStudent = {
  id: string;
  first: string;
  last: string;
  created: string;
  grade: string | null;
  room: string | null;
  active: boolean;
};

export const attemptItemsPct = (items: TeacherAttemptItem[]) =>
  items.length ? Math.round((items.filter((i) => i.correct).length / items.length) * 100) : 0;

export const isExamAttemptKind = (kind: string) => kind !== "practice" && kind !== "drill";

/** Keep only active students and their attempts for consistent school-wide metrics. */
export function filterActiveSchoolData(students: TeacherStudent[], rows: TeacherAttemptRow[]) {
  const activeStudents = students.filter((s) => s.active);
  const activeIds = new Set(activeStudents.map((s) => s.id));
  const activeRows = rows.filter((r) => activeIds.has(r.user_id));
  return {
    activeStudents,
    activeIds,
    activeRows,
    inactiveCount: students.length - activeStudents.length,
  };
}

/** Deduplicate PRE O-NET round 1 rows per (student, level, subject), keeping the latest row. */
export function latestPre1Rows(rows: TeacherAttemptRow[]) {
  const map = new Map<string, TeacherAttemptRow>();
  for (const r of rows) {
    if (r.kind !== "pre1") continue;
    map.set(`${r.user_id}|${r.level}|${r.subject}`, r);
  }
  return [...map.values()];
}

export function computeSchoolOverviewStats(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
  pending: Map<string, number>,
  now = Date.now(),
) {
  const { activeStudents, activeIds, activeRows, inactiveCount } = filterActiveSchoolData(
    students,
    rows,
  );
  const weekAgo = now - 7 * 864e5;
  const active7d = new Set(
    activeRows.filter((r) => new Date(r.at).getTime() >= weekAgo).map((r) => r.user_id),
  ).size;
  const pre1 = latestPre1Rows(activeRows);
  const avgPre1 = pre1.length
    ? Math.round(pre1.reduce((a, r) => a + attemptItemsPct(r.items), 0) / pre1.length)
    : null;

  let pendingCount = 0;
  for (const [uid, count] of pending.entries()) {
    if (activeIds.has(uid)) pendingCount += count;
  }

  const cell = (level: Level, subject: Subject) => {
    const p1 = pre1.filter((r) => r.level === level && r.subject === subject);
    const latest = new Map<string, TeacherAttemptRow>();
    for (const r of activeRows) {
      if (r.level === level && r.subject === subject && isExamAttemptKind(r.kind)) {
        latest.set(r.user_id, r);
      }
    }
    const avg = (xs: TeacherAttemptRow[]) =>
      xs.length
        ? Math.round(xs.reduce((a, r) => a + attemptItemsPct(r.items), 0) / xs.length)
        : null;
    return { n: p1.length, pre1: avg(p1), now: avg([...latest.values()]) };
  };

  return {
    activeStudentCount: activeStudents.length,
    inactiveCount,
    active7d,
    avgPre1,
    pendingCount,
    cell,
  };
}

export function matchesRoomFilter(student: Pick<TeacherStudent, "grade" | "room">, room: string) {
  return (
    room === "all" ||
    classLabel(student.grade, student.room) === room ||
    classLabel(student.grade, null) === room
  );
}

/** Pick first (preferring pre1) and latest exam-type attempt for a student in a subject, matching SchoolOverview. */
export function studentSubjectExamSummary(mineSel: TeacherAttemptRow[]) {
  const exams = mineSel.filter((r) => isExamAttemptKind(r.kind));
  const first = exams.find((r) => r.kind === "pre1") ?? exams[0] ?? null;
  const last = exams[exams.length - 1] ?? null;
  return {
    firstPct: first ? attemptItemsPct(first.items) : null,
    lastPct: last ? attemptItemsPct(last.items) : null,
    tests: mineSel.length,
  };
}
