import { describe, expect, it } from "vitest";
import {
  computeRoomProgress,
  computeSchoolExecutiveReport,
  computeSchoolOverviewStats,
  computeSchoolSpiderData,
  computeStudentMatrix,
  computeSubjectDeepDive,
  computeSubjectFourParts,
  computeTeacherActionItems,
  matchesRoomFilter,
  studentSubjectExamSummary,
  targetLevelForGrade,
  type TeacherAttemptItem,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";

const makeItems = (
  ok: number,
  total: number,
  strand = "จำนวนและพีชคณิต",
  topic = "เศษส่วน",
): TeacherAttemptItem[] =>
  Array.from({ length: total }, (_, i) => ({
    qid: `q-${topic}-${i}`,
    strand,
    topic,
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

describe("teacher dashboard stats (existing exports)", () => {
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

describe("targetLevelForGrade", () => {
  it("maps m1-m3 to m3 and p4-p6/null/unknown to p6", () => {
    expect(targetLevelForGrade("m1")).toBe("m3");
    expect(targetLevelForGrade("m2")).toBe("m3");
    expect(targetLevelForGrade("m3")).toBe("m3");
    expect(targetLevelForGrade("M3")).toBe("m3");
    expect(targetLevelForGrade("ม.2")).toBe("m3");

    expect(targetLevelForGrade("p4")).toBe("p6");
    expect(targetLevelForGrade("p5")).toBe("p6");
    expect(targetLevelForGrade("p6")).toBe("p6");
    expect(targetLevelForGrade("ป.6")).toBe("p6");
    expect(targetLevelForGrade(null)).toBe("p6");
    expect(targetLevelForGrade("")).toBe("p6");
    expect(targetLevelForGrade("unknown")).toBe("p6");
  });
});

describe("computeRoomProgress", () => {
  const roomStudents: TeacherStudent[] = [
    {
      id: "p6a",
      first: "ก",
      last: "หนึ่ง",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: true,
    },
    {
      id: "p6b",
      first: "ข",
      last: "สอง",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: true,
    },
    {
      id: "p6inactive",
      first: "ค",
      last: "ปิด",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: false,
    },
    {
      id: "m3a",
      first: "ง",
      last: "สาม",
      created: "2026-12-01T00:00:00Z",
      grade: "m3",
      room: "2",
      active: true,
    },
    {
      id: "unassigned",
      first: "จ",
      last: "ไม่ระบุ",
      created: "2026-12-01T00:00:00Z",
      grade: null,
      room: null,
      active: true,
    },
  ];

  it("counts started and all-4-subject PRE1 completion per room using each room's target level", () => {
    const rows: TeacherAttemptRow[] = [
      // p6a completed all 4 subjects for p6 (with duplicate math out of order -> latest 80% wins)
      {
        id: "r1",
        ms: null,
        user_id: "p6a",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(8, 10),
      },
      {
        id: "r2",
        ms: null,
        user_id: "p6a",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(2, 10),
      },
      {
        id: "r3",
        ms: null,
        user_id: "p6a",
        kind: "pre1",
        level: "p6",
        subject: "thai",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(6, 10),
      },
      {
        id: "r4",
        ms: null,
        user_id: "p6a",
        kind: "pre1",
        level: "p6",
        subject: "eng",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(6, 10),
      },
      {
        id: "r5",
        ms: null,
        user_id: "p6a",
        kind: "pre1",
        level: "p6",
        subject: "sci",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(8, 10),
      },
      // p6b only finished math (40%)
      {
        id: "r6",
        ms: null,
        user_id: "p6b",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(4, 10),
      },
      // p6inactive completed all 4 — must be excluded
      {
        id: "r7",
        ms: null,
        user_id: "p6inactive",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(10, 10),
      },
      // m3a only did p6 math (wrong level for m3 room) -> does NOT count for m3 room progress
      {
        id: "r8",
        ms: null,
        user_id: "m3a",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(10, 10),
      },
    ];

    const rooms = computeRoomProgress(roomStudents, rows);
    expect(rooms).toEqual([
      {
        room: "ป.6/1",
        level: "p6",
        studentCount: 2,
        startedPre1Count: 2,
        completedAll4Pre1Count: 1,
        // (80 + 60 + 60 + 80 + 40) / 5 = 64
        avgPre1: 64,
        crossLevelPre1Count: 0,
        crossLevelTarget: null,
      },
      {
        room: "ม.3/2",
        level: "m3",
        studentCount: 1,
        startedPre1Count: 0,
        completedAll4Pre1Count: 0,
        avgPre1: null,
        crossLevelPre1Count: 1,
        crossLevelTarget: "p6",
      },
      {
        room: "ยังไม่ระบุชั้น",
        level: "p6",
        studentCount: 1,
        startedPre1Count: 0,
        completedAll4Pre1Count: 0,
        avgPre1: null,
        crossLevelPre1Count: 0,
        crossLevelTarget: null,
      },
    ]);
  });
});

describe("computeStudentMatrix", () => {
  it("builds 4-subject matrix excluding drill/practice from exam metrics while preserving total counts", () => {
    const rows: TeacherAttemptRow[] = [
      // s1 math: drill (100%) + pre1 (40%) + pre2 (80%) + practice (10%)
      {
        id: "m1",
        ms: null,
        user_id: "s1",
        kind: "drill",
        level: "p6",
        subject: "math",
        label: "ฝึก",
        at: "2026-12-18T00:00:00Z",
        items: makeItems(10, 10),
      },
      {
        id: "m2",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-19T00:00:00Z",
        items: makeItems(4, 10),
      },
      {
        id: "m3",
        ms: null,
        user_id: "s1",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(8, 10),
      },
      {
        id: "m4",
        ms: null,
        user_id: "s1",
        kind: "practice",
        level: "p6",
        subject: "math",
        label: "ซ้อม",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(1, 10),
      },
      // s1 thai: drill only -> pre1Pct/latestPct/lastExamAt must be null, examCount 0, totalCount 1
      {
        id: "t1",
        ms: null,
        user_id: "s1",
        kind: "drill",
        level: "p6",
        subject: "thai",
        label: "ฝึก",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(9, 10),
      },
      // s1 eng: full exam without pre1 -> pre1Pct null, latestPct 70
      {
        id: "e1",
        ms: null,
        user_id: "s1",
        kind: "full",
        level: "p6",
        subject: "eng",
        label: "O-NET 68",
        at: "2026-12-21T12:00:00Z",
        items: makeItems(7, 10),
      },
      // s1 sci: m3 attempt (different level) -> counts toward totalAttempts & lastActiveAt, not p6 cell
      {
        id: "x1",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "m3",
        subject: "sci",
        label: "PRE 1",
        at: "2026-12-23T00:00:00Z",
        items: makeItems(5, 10),
      },
    ];
    const pending = new Map([["s1", 3]]);

    const matrix = computeStudentMatrix(students, rows, pending, "p6");
    expect(matrix).toHaveLength(3);

    const s1Row = matrix.find((r) => r.student.id === "s1")!;
    expect(s1Row.bySubject.math).toEqual({
      pre1Pct: 40,
      latestPct: 80,
      examCount: 2,
      totalCount: 4,
      lastExamAt: "2026-12-20T00:00:00Z",
    });
    expect(s1Row.bySubject.thai).toEqual({
      pre1Pct: null,
      latestPct: null,
      examCount: 0,
      totalCount: 1,
      lastExamAt: null,
    });
    expect(s1Row.bySubject.eng).toEqual({
      pre1Pct: null,
      latestPct: 70,
      examCount: 1,
      totalCount: 1,
      lastExamAt: "2026-12-21T12:00:00Z",
    });
    expect(s1Row.bySubject.sci).toEqual({
      pre1Pct: null,
      latestPct: null,
      examCount: 0,
      totalCount: 0,
      lastExamAt: null,
    });
    expect(s1Row.completedPre1Subjects).toBe(1);
    expect(s1Row.totalAttempts).toBe(7);
    expect(s1Row.lastActiveAt).toBe("2026-12-23T00:00:00Z");
    expect(s1Row.pendingEssays).toBe(3);

    // Inactive student s3 is still included at the end for management views
    expect(matrix[matrix.length - 1]!.student.id).toBe("s3");
  });
});

describe("computeSubjectDeepDive", () => {
  const cohort: TeacherStudent[] = [
    {
      id: "st-good",
      first: "กานต์",
      last: "ดี",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: true,
    },
    {
      id: "st-fair",
      first: "ขจร",
      last: "พอใช้",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: true,
    },
    {
      id: "st-weak",
      first: "คม",
      last: "อ่อน",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: true,
    },
    {
      id: "st-drill",
      first: "งา",
      last: "ฝึกอย่างเดียว",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: true,
    },
    {
      id: "st-m3",
      first: "จอม",
      last: "มัธยม",
      created: "2026-12-01T00:00:00Z",
      grade: "m3",
      room: "1",
      active: true,
    },
    {
      id: "st-off",
      first: "ฉัตร",
      last: "ปิดบัญชี",
      created: "2026-12-01T00:00:00Z",
      grade: "p6",
      room: "1",
      active: false,
    },
  ];

  it("computes distribution, strands, top 10 weak topics, and studentRows honestly", () => {
    // Generate 12 topics for st-weak to test top-10 capping & tie-breaking (pct asc, n desc)
    const manyTopicItems: TeacherAttemptItem[] = [
      ...makeItems(0, 4, "จำนวนและพีชคณิต", "สมการ (พื้นฐาน)"), // 0%, n=4
      ...makeItems(0, 2, "จำนวนและพีชคณิต", "ร้อยละ"), // 0%, n=2
      ...makeItems(1, 4, "การวัดและเรขาคณิต", "พื้นที่"), // 25%, n=4
      ...makeItems(1, 3, "การวัดและเรขาคณิต", "ปริมาตร"), // 33%, n=3
      ...makeItems(2, 5, "สถิติและความน่าจะเป็น", "สถิติ (ค่าเฉลี่ย)"), // 40%, n=5
      ...makeItems(1, 2, "จำนวนและพีชคณิต", "ห.ร.ม."), // 50%, n=2
      ...makeItems(3, 5, "จำนวนและพีชคณิต", "ทศนิยม"), // 60%, n=5
      ...makeItems(2, 3, "การวัดและเรขาคณิต", "มุม"), // 67%, n=3
      ...makeItems(7, 10, "จำนวนและพีชคณิต", "เศษส่วน"), // 70%, n=10
      ...makeItems(3, 4, "การวัดและเรขาคณิต", "วงกลม"), // 75%, n=4
      ...makeItems(4, 5, "จำนวนและพีชคณิต", "แบบรูป"), // 80%, n=5
      ...makeItems(5, 5, "สถิติและความน่าจะเป็น", "แผนภูมิ"), // 100%, n=5
    ];

    const rows: TeacherAttemptRow[] = [
      // st-good: pre1 60% -> pre2 80% (+20), plus 2 drills
      {
        id: "g1",
        ms: null,
        user_id: "st-good",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-19T00:00:00Z",
        items: makeItems(6, 10, "จำนวนและพีชคณิต", "เศษส่วน"),
      },
      {
        id: "g2",
        ms: null,
        user_id: "st-good",
        kind: "drill",
        level: "p6",
        subject: "math",
        label: "ฝึก",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(0, 10, "จำนวนและพีชคณิต", "หัวข้อฝึก"),
      },
      {
        id: "g3",
        ms: null,
        user_id: "st-good",
        kind: "drill",
        level: "p6",
        subject: "math",
        label: "ฝึก",
        at: "2026-12-20T12:00:00Z",
        items: makeItems(0, 10, "จำนวนและพีชคณิต", "หัวข้อฝึก"),
      },
      {
        id: "g4",
        ms: null,
        user_id: "st-good",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(8, 10, "จำนวนและพีชคณิต", "เศษส่วน"),
      },
      // st-fair: pre1 60%
      {
        id: "f1",
        ms: null,
        user_id: "st-fair",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(6, 10, "การวัดและเรขาคณิต", "วงกลม"),
      },
      // st-weak: pre1 with 12 topics -> 29/52 = 56%? wait let's check ok count: 0+0+1+1+2+1+3+2+7+3+4+5 = 29, total = 52 (56%). Let's add a weak pre2 (30%) so latest is weak!
      {
        id: "w1",
        ms: null,
        user_id: "st-weak",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: manyTopicItems,
      },
      {
        id: "w2",
        ms: null,
        user_id: "st-weak",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(3, 10, "จำนวนและพีชคณิต", "สมการ (โจทย์ปัญหา)"),
      },
      // st-drill: only a drill -> must count as notTested
      {
        id: "d1",
        ms: null,
        user_id: "st-drill",
        kind: "drill",
        level: "p6",
        subject: "math",
        label: "ฝึก",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(10, 10, "จำนวนและพีชคณิต", "หัวข้อฝึก"),
      },
      // st-off: inactive -> must be excluded completely
      {
        id: "o1",
        ms: null,
        user_id: "st-off",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(0, 10, "จำนวนและพีชคณิต", "หัวข้อปิดบัญชี"),
      },
    ];

    const res = computeSubjectDeepDive(cohort, rows, "p6", "math", "ป.6/1");
    expect(res.scopedStudentCount).toBe(4);
    expect(res.testedStudentCount).toBe(3);
    expect(res.distribution).toEqual({ good: 1, fair: 1, weak: 1, notTested: 1 });
    // avgPre1: st-good (60), st-fair (60), st-weak (Math.round(29/52*100) = 56) -> Math.round(176/3) = 59
    expect(res.avgPre1).toBe(59);
    // avgLatest: st-good (80), st-fair (60), st-weak (30) -> Math.round(170/3) = 57
    expect(res.avgLatest).toBe(57);

    // Drill-only topic & inactive student topic must NOT appear in weakTopics
    expect(res.weakTopics).toHaveLength(10);
    expect(res.weakTopics.some((t) => t.topic === "หัวข้อฝึก")).toBe(false);
    expect(res.weakTopics.some((t) => t.topic === "หัวข้อปิดบัญชี")).toBe(false);
    // Weakest first: ร้อยละ (0%, n=2) comes before สมการ (3/14 = 21%, merged baseTopic "สมการ")
    expect(res.weakTopics[0]).toEqual({ topic: "ร้อยละ", ok: 0, n: 2, pct: 0 });
    expect(res.weakTopics[1]).toEqual({ topic: "สมการ", ok: 3, n: 14, pct: 21 });

    // Student rows sorted by latestPct asc, notTested last
    expect(res.studentRows.map((r) => r.student.id)).toEqual([
      "st-weak",
      "st-fair",
      "st-good",
      "st-drill",
    ]);
    expect(res.studentRows[2]).toMatchObject({
      pre1Pct: 60,
      latestPct: 80,
      delta: 20,
      drillCount: 2,
      totalCount: 4,
      lastExamAt: "2026-12-21T00:00:00Z",
    });
    expect(res.studentRows[3]).toMatchObject({
      pre1Pct: null,
      latestPct: null,
      delta: null,
      drillCount: 1,
      totalCount: 1,
      lastExamAt: null,
    });

    // matchTargetLevel option with room="all" excludes m3 student when level="p6"
    const allWithLevel = computeSubjectDeepDive(cohort, rows, "p6", "math", "all", {
      matchTargetLevel: true,
    });
    expect(allWithLevel.scopedStudentCount).toBe(4);
    const allWithoutLevel = computeSubjectDeepDive(cohort, rows, "p6", "math", "all");
    expect(allWithoutLevel.scopedStudentCount).toBe(5);
  });
});

describe("computeSchoolExecutiveReport", () => {
  it("combines overview, room progress, level×subject grid, and school-wide weak strands (<50%)", () => {
    const now = new Date("2026-12-23T00:00:00Z").getTime();
    const rows: TeacherAttemptRow[] = [
      // s1 (p6/1) completes all 4 PRE1 subjects
      {
        id: "e1",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(3, 10, "จำนวนและพีชคณิต", "เศษส่วน"),
      },
      {
        id: "e2",
        ms: null,
        user_id: "s1",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(5, 10, "จำนวนและพีชคณิต", "เศษส่วน"),
      },
      {
        id: "e3",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "thai",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(8, 10, "การอ่าน", "จับใจความ"),
      },
      {
        id: "e4",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "eng",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(2, 10, "การอ่านจับใจความ", "Reading"),
      },
      {
        id: "e5",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "sci",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(7, 10, "โลกและอวกาศ", "ดวงจันทร์"),
      },
      // Drill with 0% must NOT create a fake weak strand
      {
        id: "d1",
        ms: null,
        user_id: "s1",
        kind: "drill",
        level: "p6",
        subject: "sci",
        label: "ฝึก",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(0, 10, "สารและสมบัติของสาร", "สาร"),
      },
      // Inactive student s3 with 0% must NOT create a weak strand
      {
        id: "x1",
        ms: null,
        user_id: "s3",
        kind: "pre1",
        level: "p6",
        subject: "thai",
        label: "PRE 1",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(0, 10, "การเขียน", "เขียน"),
      },
    ];
    const pending = new Map([
      ["s1", 2],
      ["s3", 5],
    ]);
    const teachers = [
      { id: "t1", first: "ครู", last: "หนึ่ง" },
      { id: "t2", first: "ครู", last: "สอง" },
    ];

    const report = computeSchoolExecutiveReport(students, rows, pending, teachers, now);
    expect(report.teacherCount).toBe(2);
    expect(report.overview.activeStudentCount).toBe(2);
    expect(report.overview.pendingCount).toBe(2);
    expect(report.startedPre1Count).toBe(1);
    expect(report.completedAll4Pre1Count).toBe(1);
    expect(report.rooms).toHaveLength(2);

    expect(report.grid.p6.math).toEqual({
      level: "p6",
      subject: "math",
      n: 1,
      pre1: 30,
      now: 50,
      delta: 20,
    });
    expect(report.grid.p6.thai).toEqual({
      level: "p6",
      subject: "thai",
      n: 1,
      pre1: 80,
      now: 80,
      delta: 0,
    });
    expect(report.grid.m3.math).toEqual({
      level: "m3",
      subject: "math",
      n: 0,
      pre1: null,
      now: null,
      delta: null,
    });

    // Weak strands (<50%): p6 eng การอ่านจับใจความ (20%, n=10) and p6 math จำนวนและพีชคณิต (8/20 = 40%, n=20)
    expect(report.weakStrands).toEqual([
      { level: "p6", subject: "eng", strand: "การอ่านจับใจความ", n: 10, pct: 20 },
      { level: "p6", subject: "math", strand: "จำนวนและพีชคณิต", n: 20, pct: 40 },
    ]);
  });

  it("handles empty school data safely", () => {
    const report = computeSchoolExecutiveReport([], [], new Map(), 0);
    expect(report.teacherCount).toBe(0);
    expect(report.overview.activeStudentCount).toBe(0);
    expect(report.overview.avgPre1).toBeNull();
    expect(report.rooms).toEqual([]);
    expect(report.weakStrands).toEqual([]);
    expect(report.grid.p6.math).toEqual({
      level: "p6",
      subject: "math",
      n: 0,
      pre1: null,
      now: null,
      delta: null,
    });
  });
});

describe("computeTeacherActionItems", () => {
  it("computes active-only pending essays, incomplete PRE1, cross-level exams, and weakest strand", () => {
    const rows: TeacherAttemptRow[] = [
      // s1 (p6/1) completes all 4 p6 PRE1 subjects
      {
        id: "a1",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(3, 10, "จำนวนและพีชคณิต", "เศษส่วน"),
      },
      {
        id: "a2",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "thai",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(3, 10, "การอ่าน", "จับใจความ"),
      },
      {
        id: "a3",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "eng",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(6, 20, "การอ่านจับใจความ", "Reading"),
      },
      {
        id: "a4",
        ms: null,
        user_id: "s1",
        kind: "pre1",
        level: "p6",
        subject: "sci",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(7, 10, "โลกและอวกาศ", "ดวงจันทร์"),
      },
      // s1 also does a drill in m3 — drills do NOT count as crossLevelStudents
      {
        id: "d1",
        ms: null,
        user_id: "s1",
        kind: "drill",
        level: "m3",
        subject: "math",
        label: "ฝึก",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(0, 10, "สถิติและความน่าจะเป็น", "สถิติ"),
      },
      // s2 (m3/1) takes a p6 full exam (cross-level!) and has not completed m3 PRE1
      {
        id: "b1",
        ms: null,
        user_id: "s2",
        kind: "full",
        level: "p6",
        subject: "math",
        label: "O-NET 68",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(8, 10, "การวัดและเรขาคณิต", "พื้นที่"),
      },
      // s3 (inactive) has 0% exam and cross-level exam — must be excluded
      {
        id: "x1",
        ms: null,
        user_id: "s3",
        kind: "pre1",
        level: "m3",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(0, 10, "จำนวนและพีชคณิต", "สมการ"),
      },
    ];
    const pending = new Map([
      ["s1", 2],
      ["s3", 5],
    ]);

    const actions = computeTeacherActionItems(students, rows, pending);
    expect(actions).toEqual({
      pendingEssays: 2,
      incompletePre1Students: 1, // only s2 (s1 completed all 4, s3 is inactive)
      crossLevelStudents: 1, // only s2 (s1 only had a drill in m3, s3 is inactive)
      // Tie at 30% between p6 math (n=10), p6 thai (n=10), p6 eng (n=20) -> highest n wins!
      weakestStrand: {
        level: "p6",
        subject: "eng",
        strand: "การอ่านจับใจความ",
        n: 20,
        pct: 30,
      },
    });
  });

  it("returns zeroed action items and null weakestStrand on empty data", () => {
    expect(computeTeacherActionItems([], [], new Map())).toEqual({
      pendingEssays: 0,
      incompletePre1Students: 0,
      crossLevelStudents: 0,
      weakestStrand: null,
    });
  });
});

describe("computeSchoolSpiderData", () => {
  it("computes deduplicated PRE1 vs PRE2 averages per subject for active students in the given level", () => {
    const cohort: TeacherStudent[] = [
      {
        id: "p1",
        first: "เอ",
        last: "หนึ่ง",
        created: "2026-12-01T00:00:00Z",
        grade: "p6",
        room: "1",
        active: true,
      },
      {
        id: "p2",
        first: "บี",
        last: "สอง",
        created: "2026-12-01T00:00:00Z",
        grade: "p6",
        room: "1",
        active: true,
      },
      {
        id: "p3-off",
        first: "ซี",
        last: "ปิด",
        created: "2026-12-01T00:00:00Z",
        grade: "p6",
        room: "1",
        active: false,
      },
    ];

    const rows: TeacherAttemptRow[] = [
      // p1 math: duplicate pre1 (20% then 40% -> 40%), pre2 (80%)
      {
        id: "r1",
        ms: null,
        user_id: "p1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-19T00:00:00Z",
        items: makeItems(2, 10),
      },
      {
        id: "r2",
        ms: null,
        user_id: "p1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(4, 10),
      },
      {
        id: "r3",
        ms: null,
        user_id: "p1",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(8, 10),
      },
      // p2 math: pre1 (60%), no pre2
      {
        id: "r4",
        ms: null,
        user_id: "p2",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(6, 10),
      },
      // inactive p3-off math: pre1 100%, pre2 100% -> must be excluded
      {
        id: "r5",
        ms: null,
        user_id: "p3-off",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(10, 10),
      },
      {
        id: "r6",
        ms: null,
        user_id: "p3-off",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(10, 10),
      },
      // m3 attempt must not leak into p6
      {
        id: "r7",
        ms: null,
        user_id: "p1",
        kind: "pre1",
        level: "m3",
        subject: "thai",
        label: "PRE 1",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(9, 10),
      },
    ];

    const spider = computeSchoolSpiderData(cohort, rows, "p6");
    expect(spider).toEqual([
      { subject: "math", subjectName: "คณิตศาสตร์", pre1: 50, pre2: 80, pre1Count: 2, pre2Count: 1 },
      {
        subject: "thai",
        subjectName: "ภาษาไทย",
        pre1: null,
        pre2: null,
        pre1Count: 0,
        pre2Count: 0,
      },
      {
        subject: "eng",
        subjectName: "ภาษาอังกฤษ",
        pre1: null,
        pre2: null,
        pre1Count: 0,
        pre2Count: 0,
      },
      {
        subject: "sci",
        subjectName: "วิทยาศาสตร์",
        pre1: null,
        pre2: null,
        pre1Count: 0,
        pre2Count: 0,
      },
    ]);
  });
});

describe("computeSubjectFourParts", () => {
  it("separates PRE1, PRE2 (with avgDelta), timed annual exams, and 20-Q drills (top 8 topics)", () => {
    const cohort: TeacherStudent[] = [
      {
        id: "u1",
        first: "ก",
        last: "หนึ่ง",
        created: "2026-12-01T00:00:00Z",
        grade: "p6",
        room: "1",
        active: true,
      },
      {
        id: "u2",
        first: "ข",
        last: "สอง",
        created: "2026-12-01T00:00:00Z",
        grade: "p6",
        room: "1",
        active: true,
      },
      {
        id: "u3",
        first: "ค",
        last: "สาม",
        created: "2026-12-01T00:00:00Z",
        grade: "p6",
        room: "1",
        active: true,
      },
      {
        id: "u4-m3",
        first: "ง",
        last: "มัธยม",
        created: "2026-12-01T00:00:00Z",
        grade: "m3",
        room: "1",
        active: true,
      },
      {
        id: "u5-off",
        first: "จ",
        last: "ปิด",
        created: "2026-12-01T00:00:00Z",
        grade: "p6",
        room: "1",
        active: false,
      },
    ];

    const drillTopics = [
      "เศษส่วน",
      "เศษส่วน",
      "ร้อยละ",
      "สมการ",
      "พื้นที่",
      "ปริมาตร",
      "สถิติ",
      "ทศนิยม",
      "มุม",
      "วงกลม",
    ];
    const drillRows: TeacherAttemptRow[] = drillTopics.map((topic, idx) => ({
      id: `dr-${idx}`,
      ms: null,
      user_id: idx % 2 === 0 ? "u1" : "u2",
      kind: "drill",
      level: "p6",
      subject: "math",
      label: `ข้อสอบย่อย: ${topic}`,
      at: `2026-12-20T0${idx}:00:00Z`,
      items: makeItems(idx === 0 ? 6 : 8, 10, "จำนวนและพีชคณิต", `${topic} (ชุด ${idx})`),
    }));

    const rows: TeacherAttemptRow[] = [
      // u1: pre1 40%, pre2 80% (+40), annual 50% then 70%
      {
        id: "u1-p1",
        ms: null,
        user_id: "u1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-19T00:00:00Z",
        items: makeItems(4, 10),
      },
      {
        id: "u1-p2",
        ms: null,
        user_id: "u1",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(8, 10),
      },
      {
        id: "annual:p6-math-2567:r1",
        ms: 60000,
        user_id: "u1",
        kind: "full",
        level: "p6",
        subject: "math",
        label: "O-NET 67",
        at: "2026-12-20T00:00:00Z",
        items: makeItems(5, 10),
      },
      {
        id: "annual:p6-math-2568:r2",
        ms: 60000,
        user_id: "u1",
        kind: "full",
        level: "p6",
        subject: "math",
        label: "O-NET 68",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(7, 10),
      },
      // Non-annual full exam should NOT be counted in annual part
      {
        id: "full-non-annual",
        ms: null,
        user_id: "u1",
        kind: "full",
        level: "p6",
        subject: "math",
        label: "Full",
        at: "2026-12-22T12:00:00Z",
        items: makeItems(10, 10),
      },
      // u2: pre1 60%, pre2 60% (+0), annual 90%
      {
        id: "u2-p1",
        ms: null,
        user_id: "u2",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-19T00:00:00Z",
        items: makeItems(6, 10),
      },
      {
        id: "u2-p2",
        ms: null,
        user_id: "u2",
        kind: "pre2",
        level: "p6",
        subject: "math",
        label: "PRE 2",
        at: "2026-12-21T00:00:00Z",
        items: makeItems(6, 10),
      },
      {
        id: "annual:p6-math-2568:r1",
        ms: 60000,
        user_id: "u2",
        kind: "full",
        level: "p6",
        subject: "math",
        label: "O-NET 68",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(9, 10),
      },
      // u5-off (inactive) must be excluded
      {
        id: "u5-p1",
        ms: null,
        user_id: "u5-off",
        kind: "pre1",
        level: "p6",
        subject: "math",
        label: "PRE 1",
        at: "2026-12-22T00:00:00Z",
        items: makeItems(10, 10),
      },
      ...drillRows,
    ];

    const parts = computeSubjectFourParts(cohort, rows, "p6", "math", "all", {
      matchTargetLevel: true,
    });

    expect(parts.pre1).toEqual({
      testedCount: 2,
      scopedCount: 3,
      avgPct: 50,
      distribution: { good: 0, fair: 1, weak: 1, notTested: 1 },
    });
    expect(parts.pre2).toEqual({
      testedCount: 2,
      scopedCount: 3,
      avgPct: 70,
      avgDelta: 20, // (+40 + 0) / 2 = 20
      distribution: { good: 1, fair: 1, weak: 0, notTested: 1 },
    });
    expect(parts.annual).toEqual({
      roundCount: 3,
      studentCount: 2,
      avgPct: 70, // (50 + 70 + 90) / 3
      latestPct: 80, // (70 + 90) / 2
    });
    expect(parts.drill.sessionCount).toBe(10);
    expect(parts.drill.studentCount).toBe(2);
    expect(parts.drill.avgPct).toBe(78); // (60 + 9*80) / 10 = 78
    expect(parts.drill.topTopics).toHaveLength(8);
    expect(parts.drill.topTopics[0]).toEqual({ topic: "เศษส่วน", sessions: 2, avgPct: 70 });
  });
});
