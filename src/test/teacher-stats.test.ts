import { describe, expect, it } from "vitest";
import {
  computeSchoolOverviewStats,
  matchesRoomFilter,
  studentSubjectExamSummary,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";

const makeItems = (ok: number, total: number) =>
  Array.from({ length: total }, (_, i) => ({
    qid: `q${i}`,
    strand: "s1",
    topic: "t1",
    correct: i < ok,
    points: 1,
  }));

const students: TeacherStudent[] = [
  {
    id: "s1",
    first: "เอ",
    last: "หนึ่ง",
    created: "2026-12-17T00:00:00Z",
    grade: "p6",
    room: "1",
    active: true,
  },
  {
    id: "s2",
    first: "บี",
    last: "สอง",
    created: "2026-12-17T00:00:00Z",
    grade: "m3",
    room: "1",
    active: true,
  },
  {
    id: "s3",
    first: "ซี",
    last: "ปิดบัญชี",
    created: "2026-12-17T00:00:00Z",
    grade: "p6",
    room: "1",
    active: false,
  },
];

describe("teacher dashboard stats", () => {
  it("excludes inactive students from school KPIs and deduplicates pre1 per student", () => {
    const now = new Date("2026-12-23T00:00:00Z").getTime();
    const rows: TeacherAttemptRow[] = [
      {
        id: "a1",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(2, 10),
      },
      // Duplicate pre1 for s1 (e.g. re-sync) should keep latest (40%) and count as 1 student
      {
        id: "a2",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(4, 10),
      },
      {
        id: "a3",
        ms: null,
        user_id: "s2",
        kind: "pre1",
        level: "m3",
        subject: "sci",
        label: "PRE 1",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(6, 10),
      },
      // Inactive student attempt should be excluded
      {
        id: "a4",
        ms: null,
        user_id: "s3",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(10, 10),
      },
    ];
    const pending = new Map([
      ["s1", 1],
      ["s3", 2],
    ]);

    const stats = computeSchoolOverviewStats(students, rows, pending, now);
    expect(stats.activeStudentCount).toBe(2);
    expect(stats.inactiveCount).toBe(1);
    expect(stats.active7d).toBe(2);
    expect(stats.avgPre1).toBe(50);
    expect(stats.pendingCount).toBe(1);

    const p6Math = stats.cell("p6", "math");
    expect(p6Math).toEqual({ n: 1, pre1: 40, now: 40 });
  });

  it("uses exam attempts (excluding drill/practice) for student first/latest scores", () => {
    const mineSel: TeacherAttemptRow[] = [
      {
        id: "d1",
        ms: null,
        user_id: "s1",
        kind: "drill",
        level: "p6",
        subject: "math",
        label: "ฝึก",
        at: "2026-12-19T00:00:00Z",
        items: makeItems(10, 10),
      },
      {
        id: "p1",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(3, 10),
      },
      {
        id: "p2",
        ms: null,
        user_id: "s1",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(7, 10),
      },
      {
        id: "pr1",
        ms: null,
        user_id: "s1",
        kind: "practice",
        level: "p6",
        subject: "math",
        label: "ซ้อม",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(1, 10),
      },
    ];

    expect(studentSubjectExamSummary(mineSel)).toEqual({
      firstPct: 30,
      lastPct: 70,
      tests: 4,
    });
  });

  it("matches room filters consistently", () => {
    expect(matchesRoomFilter(students[0]!, "all")).toBe(true);
    expect(matchesRoomFilter(students[0]!, "ป.6/1")).toBe(true);
    expect(matchesRoomFilter(students[0]!, "ม.3/1")).toBe(false);
  });
});
