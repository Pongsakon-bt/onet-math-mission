import { baseTopic } from "@/data/analysis";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { strandOf, strandsFor } from "@/data/strands";
import { classLabel, parseGrade } from "@/lib/assignments";
import type { Attempt } from "@/lib/progress";

export const TEACHER_LEVELS: readonly Level[] = ["p6", "m3"];
export const TEACHER_SUBJECTS: readonly Subject[] = ["math", "thai", "eng", "sci"];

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

export type RoomProgressRow = {
  room: string;
  level: Level;
  studentCount: number;
  startedPre1Count: number;
  completedAll4Pre1Count: number;
  avgPre1: number | null;
  crossLevelPre1Count: number;
  crossLevelTarget: Level | null;
};

export type StudentSubjectCell = {
  pre1Pct: number | null;
  latestPct: number | null;
  examCount: number;
  totalCount: number;
  lastExamAt: string | null;
};

export type StudentMatrixRow = {
  student: TeacherStudent;
  bySubject: Record<Subject, StudentSubjectCell>;
  completedPre1Subjects: number;
  totalAttempts: number;
  lastActiveAt: string | null;
  pendingEssays: number;
};

export type QualityDistribution = {
  good: number;
  fair: number;
  weak: number;
  notTested: number;
};

export type StrandStat = {
  name: string;
  n: number;
  pct: number;
};

export type WeakTopicStat = {
  topic: string;
  ok: number;
  n: number;
  pct: number;
};

export type SubjectStudentRow = {
  student: TeacherStudent;
  pre1Pct: number | null;
  latestPct: number | null;
  delta: number | null;
  drillCount: number;
  totalCount: number;
  lastExamAt: string | null;
};

export type SubjectDeepDiveOptions = {
  /** When true, also require targetLevelForGrade(student.grade) === level. */
  matchTargetLevel?: boolean;
};

export type SubjectDeepDive = {
  scopedStudentCount: number;
  testedStudentCount: number;
  avgPre1: number | null;
  avgLatest: number | null;
  distribution: QualityDistribution;
  strands: StrandStat[];
  weakTopics: WeakTopicStat[];
  studentRows: SubjectStudentRow[];
};

export type ExecutiveGridCell = {
  level: Level;
  subject: Subject;
  n: number;
  pre1: number | null;
  now: number | null;
  delta: number | null;
};

export type SchoolWeakStrand = {
  level: Level;
  subject: Subject;
  strand: string;
  n: number;
  pct: number;
};

export type SchoolOverviewStats = ReturnType<typeof computeSchoolOverviewStats>;

export type SchoolExecutiveReport = {
  teacherCount: number;
  overview: SchoolOverviewStats;
  startedPre1Count: number;
  completedAll4Pre1Count: number;
  rooms: RoomProgressRow[];
  grid: Record<Level, Record<Subject, ExecutiveGridCell>>;
  weakStrands: SchoolWeakStrand[];
};

export type TeacherActionItems = {
  pendingEssays: number;
  incompletePre1Students: number;
  crossLevelStudents: number;
  weakestStrand: SchoolWeakStrand | null;
};

export type SchoolSpiderItem = {
  subject: Subject;
  subjectName: string;
  pre1: number | null;
  pre2: number | null;
  pre1Count: number;
  pre2Count: number;
};

export type SubjectPre1Part = {
  testedCount: number;
  scopedCount: number;
  avgPct: number | null;
  distribution: QualityDistribution;
};

export type SubjectPre2Part = {
  testedCount: number;
  scopedCount: number;
  avgPct: number | null;
  avgDelta: number | null;
  distribution: QualityDistribution;
};

export type SubjectAnnualPart = {
  roundCount: number;
  studentCount: number;
  avgPct: number | null;
  latestPct: number | null;
};

export type DrillTopicStat = {
  topic: string;
  sessions: number;
  avgPct: number;
};

export type SubjectDrillPart = {
  sessionCount: number;
  studentCount: number;
  avgPct: number | null;
  topTopics: DrillTopicStat[];
};

export type SubjectFourParts = {
  pre1: SubjectPre1Part;
  pre2: SubjectPre2Part;
  annual: SubjectAnnualPart;
  drill: SubjectDrillPart;
};

const rowTime = (at: string) => {
  const t = new Date(at).getTime();
  return Number.isNaN(t) ? 0 : t;
};

const sortRowsAsc = (rows: TeacherAttemptRow[]) =>
  [...rows].sort((a, b) => rowTime(a.at) - rowTime(b.at));

const avgNums = (values: number[]): number | null =>
  values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null;

const UNASSIGNED_ROOM = classLabel(null, null);

const compareRoomLabels = (a: string, b: string) => {
  if (a === b) return 0;
  if (a === UNASSIGNED_ROOM) return 1;
  if (b === UNASSIGNED_ROOM) return -1;
  return a.localeCompare(b, "th", { numeric: true });
};

export const attemptItemsPct = (items: TeacherAttemptItem[]) =>
  items.length ? Math.round((items.filter((i) => i.correct).length / items.length) * 100) : 0;

export const isExamAttemptKind = (kind: string) => kind !== "practice" && kind !== "drill";

/** Map a student's grade code (p4-p6, m1-m3, or Thai label) to the O-NET target level ("p6" or "m3"). */
export function targetLevelForGrade(grade: string | null): Level {
  if (!grade) return "p6";
  const normalized = grade.trim().toLowerCase();
  if (normalized === "m1" || normalized === "m2" || normalized === "m3") return "m3";
  if (normalized === "p4" || normalized === "p5" || normalized === "p6") return "p6";
  const parsed = parseGrade(grade);
  if (parsed === "m1" || parsed === "m2" || parsed === "m3") return "m3";
  return "p6";
}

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
  for (const r of sortRowsAsc(rows)) {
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
  const sortedActiveRows = sortRowsAsc(activeRows);
  const weekAgo = now - 7 * 864e5;
  const active7d = new Set(
    sortedActiveRows.filter((r) => rowTime(r.at) >= weekAgo).map((r) => r.user_id),
  ).size;
  const pre1 = latestPre1Rows(sortedActiveRows);
  const avgPre1 = avgNums(pre1.map((r) => attemptItemsPct(r.items)));

  let pendingCount = 0;
  for (const [uid, count] of pending.entries()) {
    if (activeIds.has(uid)) pendingCount += count;
  }

  const cell = (level: Level, subject: Subject) => {
    const p1 = pre1.filter((r) => r.level === level && r.subject === subject);
    const latest = new Map<string, TeacherAttemptRow>();
    for (const r of sortedActiveRows) {
      if (r.level === level && r.subject === subject && isExamAttemptKind(r.kind)) {
        latest.set(r.user_id, r);
      }
    }
    return {
      n: p1.length,
      pre1: avgNums(p1.map((r) => attemptItemsPct(r.items))),
      now: avgNums([...latest.values()].map((r) => attemptItemsPct(r.items))),
    };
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
  const exams = sortRowsAsc(mineSel).filter((r) => isExamAttemptKind(r.kind));
  const first = exams.find((r) => r.kind === "pre1") ?? exams[0] ?? null;
  const last = exams[exams.length - 1] ?? null;
  return {
    firstPct: first ? attemptItemsPct(first.items) : null,
    lastPct: last ? attemptItemsPct(last.items) : null,
    tests: mineSel.length,
  };
}

/** Per active room progress: how many students started PRE1 and completed PRE1 in all 4 subjects for the room's target level. */
export function computeRoomProgress(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
): RoomProgressRow[] {
  const { activeStudents, activeRows } = filterActiveSchoolData(students, rows);
  const pre1 = latestPre1Rows(activeRows);
  const validSubjects = new Set<string>(TEACHER_SUBJECTS);

  const pre1ByStudentLevel = new Map<string, Map<Subject, TeacherAttemptRow>>();
  for (const r of pre1) {
    if (!validSubjects.has(r.subject)) continue;
    const key = `${r.user_id}|${r.level}`;
    const bySubj = pre1ByStudentLevel.get(key) ?? new Map<Subject, TeacherAttemptRow>();
    bySubj.set(r.subject as Subject, r);
    pre1ByStudentLevel.set(key, bySubj);
  }

  const roomMap = new Map<string, { level: Level; students: TeacherStudent[] }>();
  for (const s of activeStudents) {
    const label = classLabel(s.grade, s.room);
    const entry = roomMap.get(label) ?? { level: targetLevelForGrade(s.grade), students: [] };
    entry.students.push(s);
    roomMap.set(label, entry);
  }

  return [...roomMap.entries()]
    .sort(([a], [b]) => compareRoomLabels(a, b))
    .map(([room, { level, students: roomStudents }]) => {
      const otherLevel: Level = level === "p6" ? "m3" : "p6";
      let startedPre1Count = 0;
      let completedAll4Pre1Count = 0;
      let crossLevelPre1Count = 0;
      const pcts: number[] = [];

      for (const s of roomStudents) {
        const otherBySubj = pre1ByStudentLevel.get(`${s.id}|${otherLevel}`);
        if (otherBySubj && otherBySubj.size > 0) {
          crossLevelPre1Count += 1;
        }
        const bySubj = pre1ByStudentLevel.get(`${s.id}|${level}`);
        if (!bySubj || bySubj.size === 0) continue;
        startedPre1Count += 1;
        if (TEACHER_SUBJECTS.every((subj) => bySubj.has(subj))) {
          completedAll4Pre1Count += 1;
        }
        for (const row of bySubj.values()) {
          pcts.push(attemptItemsPct(row.items));
        }
      }

      return {
        room,
        level,
        studentCount: roomStudents.length,
        startedPre1Count,
        completedAll4Pre1Count,
        avgPre1: avgNums(pcts),
        crossLevelPre1Count,
        crossLevelTarget: crossLevelPre1Count > 0 ? otherLevel : null,
      };
    });
}

/** Per-student 4-subject matrix for a given level. Exam stats strictly exclude drill/practice attempts. */
export function computeStudentMatrix(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
  pending: Map<string, number>,
  level: Level,
): StudentMatrixRow[] {
  const rowsByStudent = new Map<string, TeacherAttemptRow[]>();
  for (const r of sortRowsAsc(rows)) {
    const list = rowsByStudent.get(r.user_id);
    if (list) list.push(r);
    else rowsByStudent.set(r.user_id, [r]);
  }

  return students
    .map((student) => {
      const mine = rowsByStudent.get(student.id) ?? [];
      const bySubject = {} as Record<Subject, StudentSubjectCell>;
      let completedPre1Subjects = 0;

      for (const subject of TEACHER_SUBJECTS) {
        const mineSubj = mine.filter((r) => r.level === level && r.subject === subject);
        const exams = mineSubj.filter((r) => isExamAttemptKind(r.kind));
        const pre1Rows = exams.filter((r) => r.kind === "pre1");
        const latestPre1 = pre1Rows[pre1Rows.length - 1] ?? null;
        const latestExam = exams[exams.length - 1] ?? null;

        const pre1Pct = latestPre1 ? attemptItemsPct(latestPre1.items) : null;
        if (pre1Pct !== null) completedPre1Subjects += 1;

        bySubject[subject] = {
          pre1Pct,
          latestPct: latestExam ? attemptItemsPct(latestExam.items) : null,
          examCount: exams.length,
          totalCount: mineSubj.length,
          lastExamAt: latestExam ? latestExam.at : null,
        };
      }

      return {
        student,
        bySubject,
        completedPre1Subjects,
        totalAttempts: mine.length,
        lastActiveAt: mine.length ? mine[mine.length - 1]!.at : null,
        pendingEssays: pending.get(student.id) ?? 0,
      };
    })
    .sort(
      (a, b) =>
        Number(b.student.active) - Number(a.student.active) ||
        compareRoomLabels(
          classLabel(a.student.grade, a.student.room),
          classLabel(b.student.grade, b.student.room),
        ) ||
        a.student.first.localeCompare(b.student.first, "th") ||
        a.student.last.localeCompare(b.student.last, "th"),
    );
}

/** Deep-dive analytics for a single level + subject scoped to active students matching the room filter. */
export function computeSubjectDeepDive(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
  level: Level,
  subject: Subject,
  room = "all",
  options?: SubjectDeepDiveOptions,
): SubjectDeepDive {
  const { activeStudents, activeRows } = filterActiveSchoolData(students, rows);
  const scopedStudents = activeStudents.filter(
    (s) =>
      matchesRoomFilter(s, room) &&
      (!options?.matchTargetLevel || targetLevelForGrade(s.grade) === level),
  );
  const scopedIds = new Set(scopedStudents.map((s) => s.id));
  const sortedScopedSubjectRows = sortRowsAsc(
    activeRows.filter(
      (r) => scopedIds.has(r.user_id) && r.level === level && r.subject === subject,
    ),
  );

  const rowsByStudent = new Map<string, TeacherAttemptRow[]>();
  for (const r of sortedScopedSubjectRows) {
    const list = rowsByStudent.get(r.user_id);
    if (list) list.push(r);
    else rowsByStudent.set(r.user_id, [r]);
  }

  const distribution: QualityDistribution = { good: 0, fair: 0, weak: 0, notTested: 0 };
  const pre1Pcts: number[] = [];
  const latestPcts: number[] = [];

  const studentRows: SubjectStudentRow[] = scopedStudents
    .map((student) => {
      const mine = rowsByStudent.get(student.id) ?? [];
      const exams = mine.filter((r) => isExamAttemptKind(r.kind));
      const drillCount = mine.filter((r) => r.kind === "drill").length;
      const pre1Rows = exams.filter((r) => r.kind === "pre1");
      const latestPre1 = pre1Rows[pre1Rows.length - 1] ?? null;
      const latestExam = exams[exams.length - 1] ?? null;

      const pre1Pct = latestPre1 ? attemptItemsPct(latestPre1.items) : null;
      const latestPct = latestExam ? attemptItemsPct(latestExam.items) : null;
      const delta = pre1Pct !== null && latestPct !== null ? latestPct - pre1Pct : null;

      if (pre1Pct !== null) pre1Pcts.push(pre1Pct);
      if (latestPct !== null) {
        latestPcts.push(latestPct);
        if (latestPct >= 75) distribution.good += 1;
        else if (latestPct >= 50) distribution.fair += 1;
        else distribution.weak += 1;
      } else {
        distribution.notTested += 1;
      }

      return {
        student,
        pre1Pct,
        latestPct,
        delta,
        drillCount,
        totalCount: mine.length,
        lastExamAt: latestExam ? latestExam.at : null,
      };
    })
    .sort(
      (a, b) =>
        (a.latestPct ?? 101) - (b.latestPct ?? 101) ||
        a.student.first.localeCompare(b.student.first, "th") ||
        a.student.last.localeCompare(b.student.last, "th"),
    );

  const examRows = sortedScopedSubjectRows.filter((r) => isExamAttemptKind(r.kind));

  const strandItems = new Map<string, TeacherAttemptItem[]>(
    strandsFor(subject).map((name) => [name, []]),
  );
  const topicTotals = new Map<string, { ok: number; n: number }>();

  for (const r of examRows) {
    for (const item of r.items) {
      const strandName = item.strand || strandOf(subject, item.topic);
      const bucket = strandItems.get(strandName);
      if (bucket) bucket.push(item);

      const topicKey = baseTopic(item.topic) || item.topic.trim();
      if (topicKey) {
        const entry = topicTotals.get(topicKey) ?? { ok: 0, n: 0 };
        entry.n += 1;
        if (item.correct) entry.ok += 1;
        topicTotals.set(topicKey, entry);
      }
    }
  }

  const strands: StrandStat[] = strandsFor(subject).map((name) => {
    const items = strandItems.get(name) ?? [];
    return { name, n: items.length, pct: attemptItemsPct(items) };
  });

  const weakTopics: WeakTopicStat[] = [...topicTotals.entries()]
    .map(([topic, { ok, n }]) => ({
      topic,
      ok,
      n,
      pct: Math.round((ok / n) * 100),
    }))
    .sort((a, b) => a.pct - b.pct || b.n - a.n || a.topic.localeCompare(b.topic, "th"))
    .slice(0, 10);

  return {
    scopedStudentCount: scopedStudents.length,
    testedStudentCount: latestPcts.length,
    avgPre1: avgNums(pre1Pcts),
    avgLatest: avgNums(latestPcts),
    distribution,
    strands,
    weakTopics,
    studentRows,
  };
}

/** Combined school-level executive report for OverviewPanel and SchoolReportPrint. */
export function computeSchoolExecutiveReport(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
  pending: Map<string, number>,
  teachers: readonly unknown[] | number = 0,
  now = Date.now(),
): SchoolExecutiveReport {
  const teacherCount = typeof teachers === "number" ? teachers : teachers.length;
  const overview = computeSchoolOverviewStats(students, rows, pending, now);
  const rooms = computeRoomProgress(students, rows);
  const { activeRows } = filterActiveSchoolData(students, rows);
  const examRows = activeRows.filter((r) => isExamAttemptKind(r.kind));

  const grid = {} as Record<Level, Record<Subject, ExecutiveGridCell>>;
  const weakStrands: SchoolWeakStrand[] = [];

  for (const level of TEACHER_LEVELS) {
    const levelRow = {} as Record<Subject, ExecutiveGridCell>;
    for (const subject of TEACHER_SUBJECTS) {
      const c = overview.cell(level, subject);
      levelRow[subject] = {
        level,
        subject,
        n: c.n,
        pre1: c.pre1,
        now: c.now,
        delta: c.pre1 !== null && c.now !== null ? c.now - c.pre1 : null,
      };

      const subjExamRows = examRows.filter((r) => r.level === level && r.subject === subject);
      for (const strandName of strandsFor(subject)) {
        const items = subjExamRows.flatMap((r) =>
          r.items.filter((i) => (i.strand || strandOf(subject, i.topic)) === strandName),
        );
        if (items.length === 0) continue;
        const pct = attemptItemsPct(items);
        if (pct < 50) {
          weakStrands.push({
            level,
            subject,
            strand: strandName,
            n: items.length,
            pct,
          });
        }
      }
    }
    grid[level] = levelRow;
  }

  weakStrands.sort(
    (a, b) =>
      a.pct - b.pct ||
      b.n - a.n ||
      a.level.localeCompare(b.level) ||
      a.subject.localeCompare(b.subject) ||
      a.strand.localeCompare(b.strand, "th"),
  );

  const startedPre1Count = rooms.reduce((sum, r) => sum + r.startedPre1Count, 0);
  const completedAll4Pre1Count = rooms.reduce((sum, r) => sum + r.completedAll4Pre1Count, 0);

  return {
    teacherCount,
    overview,
    startedPre1Count,
    completedAll4Pre1Count,
    rooms,
    grid,
    weakStrands,
  };
}

/** Actionable daily summary items for the teacher overview action bar (active students only). */
export function computeTeacherActionItems(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
  pending: Map<string, number>,
): TeacherActionItems {
  const { activeStudents, activeIds, activeRows } = filterActiveSchoolData(students, rows);

  let pendingEssays = 0;
  for (const [uid, count] of pending.entries()) {
    if (activeIds.has(uid)) pendingEssays += count;
  }

  const validSubjects = new Set<string>(TEACHER_SUBJECTS);
  const pre1ByStudentLevel = new Map<string, Set<Subject>>();
  for (const r of latestPre1Rows(activeRows)) {
    if (!validSubjects.has(r.subject)) continue;
    const key = `${r.user_id}|${r.level}`;
    const set = pre1ByStudentLevel.get(key) ?? new Set<Subject>();
    set.add(r.subject as Subject);
    pre1ByStudentLevel.set(key, set);
  }

  const examRows = activeRows.filter((r) => isExamAttemptKind(r.kind));
  const examLevelsByStudent = new Map<string, Set<string>>();
  for (const r of examRows) {
    const set = examLevelsByStudent.get(r.user_id) ?? new Set<string>();
    set.add(r.level);
    examLevelsByStudent.set(r.user_id, set);
  }

  let incompletePre1Students = 0;
  let crossLevelStudents = 0;
  for (const s of activeStudents) {
    const target = targetLevelForGrade(s.grade);
    const otherLevel: Level = target === "p6" ? "m3" : "p6";
    const doneSubjects = pre1ByStudentLevel.get(`${s.id}|${target}`);
    if (!doneSubjects || !TEACHER_SUBJECTS.every((subj) => doneSubjects.has(subj))) {
      incompletePre1Students += 1;
    }
    if (examLevelsByStudent.get(s.id)?.has(otherLevel)) {
      crossLevelStudents += 1;
    }
  }

  const strandCandidates: SchoolWeakStrand[] = [];
  for (const level of TEACHER_LEVELS) {
    for (const subject of TEACHER_SUBJECTS) {
      const subjExamRows = examRows.filter((r) => r.level === level && r.subject === subject);
      if (subjExamRows.length === 0) continue;
      for (const strand of strandsFor(subject)) {
        const items = subjExamRows.flatMap((r) =>
          r.items.filter((i) => (i.strand || strandOf(subject, i.topic)) === strand),
        );
        if (items.length === 0) continue;
        strandCandidates.push({
          level,
          subject,
          strand,
          n: items.length,
          pct: attemptItemsPct(items),
        });
      }
    }
  }

  strandCandidates.sort(
    (a, b) =>
      a.pct - b.pct ||
      b.n - a.n ||
      a.level.localeCompare(b.level) ||
      a.subject.localeCompare(b.subject) ||
      a.strand.localeCompare(b.strand, "th"),
  );

  return {
    pendingEssays,
    incompletePre1Students,
    crossLevelStudents,
    weakestStrand: strandCandidates[0] ?? null,
  };
}

const buildDistribution = (pcts: (number | null)[]): QualityDistribution => {
  const distribution: QualityDistribution = { good: 0, fair: 0, weak: 0, notTested: 0 };
  for (const pct of pcts) {
    if (pct === null) distribution.notTested += 1;
    else if (pct >= 75) distribution.good += 1;
    else if (pct >= 50) distribution.fair += 1;
    else distribution.weak += 1;
  }
  return distribution;
};

/** School-wide 4-subject spider/radar chart data comparing PRE1 vs PRE2 for active students in one level. */
export function computeSchoolSpiderData(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
  level: Level,
): SchoolSpiderItem[] {
  const { activeRows } = filterActiveSchoolData(students, rows);
  const sortedActive = sortRowsAsc(activeRows);

  return TEACHER_SUBJECTS.map((subject) => {
    const latestPre1 = new Map<string, TeacherAttemptRow>();
    const latestPre2 = new Map<string, TeacherAttemptRow>();

    for (const r of sortedActive) {
      if (r.level !== level || r.subject !== subject) continue;
      if (r.kind === "pre1") latestPre1.set(r.user_id, r);
      else if (r.kind === "pre2") latestPre2.set(r.user_id, r);
    }

    const pre1Rows = [...latestPre1.values()];
    const pre2Rows = [...latestPre2.values()];

    return {
      subject,
      subjectName: SUBJECT_NAMES[subject],
      pre1: avgNums(pre1Rows.map((r) => attemptItemsPct(r.items))),
      pre2: avgNums(pre2Rows.map((r) => attemptItemsPct(r.items))),
      pre1Count: pre1Rows.length,
      pre2Count: pre2Rows.length,
    };
  });
}

/** Cleanly separates a subject into 4 assessment parts (PRE1, PRE2, timed annual exams, and 20-Q drills). */
export function computeSubjectFourParts(
  students: TeacherStudent[],
  rows: TeacherAttemptRow[],
  level: Level,
  subject: Subject,
  room = "all",
  options?: SubjectDeepDiveOptions,
): SubjectFourParts {
  const { activeStudents, activeRows } = filterActiveSchoolData(students, rows);
  const scopedStudents = activeStudents.filter(
    (s) =>
      matchesRoomFilter(s, room) &&
      (!options?.matchTargetLevel || targetLevelForGrade(s.grade) === level),
  );
  const scopedIds = new Set(scopedStudents.map((s) => s.id));
  const scopedCount = scopedStudents.length;
  const scopedSubjectRows = sortRowsAsc(
    activeRows.filter(
      (r) => scopedIds.has(r.user_id) && r.level === level && r.subject === subject,
    ),
  );

  const latestPre1ByStudent = new Map<string, TeacherAttemptRow>();
  const latestPre2ByStudent = new Map<string, TeacherAttemptRow>();
  const annualRows: TeacherAttemptRow[] = [];
  const latestAnnualByStudent = new Map<string, TeacherAttemptRow>();
  const drillRows: TeacherAttemptRow[] = [];

  for (const r of scopedSubjectRows) {
    if (r.kind === "pre1") {
      latestPre1ByStudent.set(r.user_id, r);
    } else if (r.kind === "pre2") {
      latestPre2ByStudent.set(r.user_id, r);
    } else if (r.kind === "full" && r.id.startsWith("annual:")) {
      annualRows.push(r);
      latestAnnualByStudent.set(r.user_id, r);
    } else if (r.kind === "drill") {
      drillRows.push(r);
    }
  }

  const pre1Pcts = [...latestPre1ByStudent.values()].map((r) => attemptItemsPct(r.items));
  const pre2Pcts = [...latestPre2ByStudent.values()].map((r) => attemptItemsPct(r.items));

  const deltas: number[] = [];
  for (const [uid, pre2Row] of latestPre2ByStudent.entries()) {
    const pre1Row = latestPre1ByStudent.get(uid);
    if (pre1Row) {
      deltas.push(attemptItemsPct(pre2Row.items) - attemptItemsPct(pre1Row.items));
    }
  }

  const topicBuckets = new Map<string, { sessions: number; pctSum: number }>();
  for (const r of drillRows) {
    const rawTopic = r.items[0]?.topic ?? r.label.replace(/^ข้อสอบย่อย:\s*/, "");
    const topic = baseTopic(rawTopic) || rawTopic.trim();
    if (!topic) continue;
    const entry = topicBuckets.get(topic) ?? { sessions: 0, pctSum: 0 };
    entry.sessions += 1;
    entry.pctSum += attemptItemsPct(r.items);
    topicBuckets.set(topic, entry);
  }

  const topTopics: DrillTopicStat[] = [...topicBuckets.entries()]
    .map(([topic, { sessions, pctSum }]) => ({
      topic,
      sessions,
      avgPct: Math.round(pctSum / sessions),
    }))
    .sort(
      (a, b) =>
        b.sessions - a.sessions || a.avgPct - b.avgPct || a.topic.localeCompare(b.topic, "th"),
    )
    .slice(0, 8);

  return {
    pre1: {
      testedCount: latestPre1ByStudent.size,
      scopedCount,
      avgPct: avgNums(pre1Pcts),
      distribution: buildDistribution(
        scopedStudents.map((s) => {
          const r = latestPre1ByStudent.get(s.id);
          return r ? attemptItemsPct(r.items) : null;
        }),
      ),
    },
    pre2: {
      testedCount: latestPre2ByStudent.size,
      scopedCount,
      avgPct: avgNums(pre2Pcts),
      avgDelta: avgNums(deltas),
      distribution: buildDistribution(
        scopedStudents.map((s) => {
          const r = latestPre2ByStudent.get(s.id);
          return r ? attemptItemsPct(r.items) : null;
        }),
      ),
    },
    annual: {
      roundCount: annualRows.length,
      studentCount: latestAnnualByStudent.size,
      avgPct: avgNums(annualRows.map((r) => attemptItemsPct(r.items))),
      latestPct: avgNums([...latestAnnualByStudent.values()].map((r) => attemptItemsPct(r.items))),
    },
    drill: {
      sessionCount: drillRows.length,
      studentCount: new Set(drillRows.map((r) => r.user_id)).size,
      avgPct: avgNums(drillRows.map((r) => attemptItemsPct(r.items))),
      topTopics,
    },
  };
}
