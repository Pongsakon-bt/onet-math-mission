import { describe, expect, it } from "vitest";
import { analyzeSubject } from "@/data/analysis";
import type { Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import type { Attempt } from "@/lib/progress";
import {
  computeNextStudentMission,
  computeStudentSubjectSummaries,
  isStudentExamAttempt,
  STUDENT_SUBJECTS,
} from "@/lib/student-dashboard";

const makeItems = (ok: number, total: number, topic = "เศษส่วน", strand = "จำนวนและพีชคณิต") =>
  Array.from({ length: total }, (_, i) => ({
    qid: `q-${topic}-${i}`,
    strand,
    topic,
    correct: i < ok,
    points: 1,
  }));

const makeAttempt = (
  overrides: Partial<Attempt> & Pick<Attempt, "id" | "kind" | "level" | "subject" | "at">,
): Attempt => ({
  label: overrides.kind.toUpperCase(),
  items: makeItems(5, 10),
  ...overrides,
});

/** Build a passing PRE1 attempt covering every curriculum topic for a level+subject. */
const makeAllTopicsPassingPre1 = (
  level: Level,
  subject: Subject,
  at: number,
  okPerTopic = 4,
): Attempt => {
  const topics = analyzeSubject(level, subject).topics;
  const items = topics.flatMap((t, idx) =>
    Array.from({ length: 4 }, (_, i) => ({
      qid: `${level}-${subject}-${idx}-${i}`,
      strand: t.strand,
      topic: t.topic,
      correct: i < okPerTopic,
      points: 1,
    })),
  );
  return {
    id: `pre1-${level}-${subject}`,
    kind: "pre1",
    level,
    subject,
    label: "PRE 1",
    at,
    items,
  };
};

describe("isStudentExamAttempt", () => {
  it("excludes drill and practice while keeping pre1, pre2, full, diagnostic, retest", () => {
    expect(isStudentExamAttempt({ kind: "pre1" })).toBe(true);
    expect(isStudentExamAttempt({ kind: "pre2" })).toBe(true);
    expect(isStudentExamAttempt({ kind: "full" })).toBe(true);
    expect(isStudentExamAttempt({ kind: "diagnostic" })).toBe(true);
    expect(isStudentExamAttempt({ kind: "retest" })).toBe(true);
    expect(isStudentExamAttempt({ kind: "drill" })).toBe(false);
    expect(isStudentExamAttempt({ kind: "practice" })).toBe(false);
  });
});

describe("computeStudentSubjectSummaries", () => {
  it("computes per-subject exam metrics excluding drill/practice and scopes strictly to level", () => {
    const attempts: Attempt[] = [
      // math p6: drill (100%) + pre1 (40%) + pre2 (80%) + practice (10%) — intentionally unsorted
      makeAttempt({
        id: "m-prac",
        kind: "practice",
        level: "p6",
        subject: "math",
        at: 4000,
        items: makeItems(1, 10),
      }),
      makeAttempt({
        id: "m-pre2",
        kind: "pre2",
        level: "p6",
        subject: "math",
        at: 3000,
        items: makeItems(8, 10),
      }),
      makeAttempt({
        id: "m-pre1",
        kind: "pre1",
        level: "p6",
        subject: "math",
        at: 2000,
        items: makeItems(4, 10),
      }),
      makeAttempt({
        id: "m-drill",
        kind: "drill",
        level: "p6",
        subject: "math",
        at: 1000,
        items: makeItems(10, 10),
      }),
      // thai p6: drill only -> no exam scores
      makeAttempt({
        id: "t-drill",
        kind: "drill",
        level: "p6",
        subject: "thai",
        at: 2500,
        items: makeItems(9, 10),
      }),
      // eng p6: full exam only -> pre1Pct null, latestPct 70, delta null
      makeAttempt({
        id: "e-full",
        kind: "full",
        level: "p6",
        subject: "eng",
        at: 2600,
        items: makeItems(7, 10),
      }),
      // sci m3: other level -> must not leak into p6
      makeAttempt({
        id: "s-m3",
        kind: "pre1",
        level: "m3",
        subject: "sci",
        at: 2700,
        items: makeItems(10, 10),
      }),
    ];

    const summaries = computeStudentSubjectSummaries(attempts, "p6");
    expect(summaries.map((s) => s.subject)).toEqual([...STUDENT_SUBJECTS]);

    expect(summaries[0]).toEqual({
      subject: "math",
      pre1Pct: 40,
      latestPct: 80,
      delta: 40,
      examCount: 2,
      drillCount: 1,
      totalCount: 4,
      lastExamAt: 3000,
      hasPre1: true,
      hasPre2: true,
    });
    expect(summaries[1]).toEqual({
      subject: "thai",
      pre1Pct: null,
      latestPct: null,
      delta: null,
      examCount: 0,
      drillCount: 1,
      totalCount: 1,
      lastExamAt: null,
      hasPre1: false,
      hasPre2: false,
    });
    expect(summaries[2]).toEqual({
      subject: "eng",
      pre1Pct: null,
      latestPct: 70,
      delta: null,
      examCount: 1,
      drillCount: 0,
      totalCount: 1,
      lastExamAt: 2600,
      hasPre1: false,
      hasPre2: false,
    });
    expect(summaries[3]).toEqual({
      subject: "sci",
      pre1Pct: null,
      latestPct: null,
      delta: null,
      examCount: 0,
      drillCount: 0,
      totalCount: 0,
      lastExamAt: null,
      hasPre1: false,
      hasPre2: false,
    });
  });
});

describe("computeNextStudentMission", () => {
  it("Step 1: recommends PRE1 for the first missing subject", () => {
    const m0 = computeNextStudentMission([], "p6");
    expect(m0.kind).toBe("pre1");
    expect(m0.subject).toBe("math");
    expect(m0.ctaLabel).toBe("เริ่มสอบครั้งที่ 1");
    expect(m0.topic).toBeUndefined();

    const m1 = computeNextStudentMission(
      [makeAttempt({ id: "p1-m", kind: "pre1", level: "p6", subject: "math", at: 1000 })],
      "p6",
    );
    expect(m1.kind).toBe("pre1");
    expect(m1.subject).toBe("thai");
  });

  it("Step 2: recommends drilling the weakest unpassed topic (<75%) once all 4 PRE1 are done", () => {
    const mathTopic = analyzeSubject("p6", "math").topics[0]!.topic;
    const thaiTopic = analyzeSubject("p6", "thai").topics[0]!.topic;

    const attempts: Attempt[] = [
      // All topics passing except one weak topic in thai (25%) and one in math (50%)
      {
        ...makeAllTopicsPassingPre1("p6", "math", 1000, 4),
        items: makeAllTopicsPassingPre1("p6", "math", 1000, 4).items.map((it) =>
          it.topic === mathTopic
            ? { ...it, correct: it.qid.endsWith("-0") || it.qid.endsWith("-1") }
            : it,
        ),
      },
      {
        ...makeAllTopicsPassingPre1("p6", "thai", 1100, 4),
        items: makeAllTopicsPassingPre1("p6", "thai", 1100, 4).items.map((it) =>
          it.topic === thaiTopic ? { ...it, correct: it.qid.endsWith("-0") } : it,
        ),
      },
      makeAllTopicsPassingPre1("p6", "eng", 1200, 4),
      makeAllTopicsPassingPre1("p6", "sci", 1300, 4),
    ];

    const mission = computeNextStudentMission(attempts, "p6");
    expect(mission.kind).toBe("drill");
    expect(mission.subject).toBe("thai");
    expect(mission.topic).toBe(thaiTopic);
    expect(mission.ctaLabel).toBe("ฝึก 20 ข้อเลย");
  });

  it("Step 3: recommends PRE2 when all 4 PRE1 are done and all topics are passed", () => {
    const attempts: Attempt[] = [
      makeAllTopicsPassingPre1("p6", "math", 1000, 4),
      makeAllTopicsPassingPre1("p6", "thai", 1100, 4),
      makeAllTopicsPassingPre1("p6", "eng", 1200, 4),
      makeAllTopicsPassingPre1("p6", "sci", 1300, 4),
      // math already has pre2 -> should recommend thai pre2
      makeAttempt({
        id: "pre2-math",
        kind: "pre2",
        level: "p6",
        subject: "math",
        at: 2000,
        items: makeItems(9, 10),
      }),
    ];

    const mission = computeNextStudentMission(attempts, "p6");
    expect(mission.kind).toBe("pre2");
    expect(mission.subject).toBe("thai");
    expect(mission.ctaLabel).toBe("ไปสอบครั้งที่ 2");
  });

  it("Step 4: recommends annual practice for the subject with the lowest latest exam score", () => {
    const attempts: Attempt[] = [
      makeAllTopicsPassingPre1("m3", "math", 1000, 4),
      makeAllTopicsPassingPre1("m3", "thai", 1100, 4),
      makeAllTopicsPassingPre1("m3", "eng", 1200, 4),
      makeAllTopicsPassingPre1("m3", "sci", 1300, 4),
      makeAttempt({
        id: "pre2-m",
        kind: "pre2",
        level: "m3",
        subject: "math",
        at: 2000,
        items: makeItems(9, 10),
      }),
      makeAttempt({
        id: "pre2-t",
        kind: "pre2",
        level: "m3",
        subject: "thai",
        at: 2100,
        items: makeItems(8, 10),
      }),
      makeAttempt({
        id: "pre2-e",
        kind: "pre2",
        level: "m3",
        subject: "eng",
        at: 2200,
        items: makeItems(7, 10),
      }),
      makeAttempt({
        id: "pre2-s",
        kind: "pre2",
        level: "m3",
        subject: "sci",
        at: 2300,
        items: makeItems(9, 10),
      }),
    ];

    const mission = computeNextStudentMission(attempts, "m3");
    expect(mission.kind).toBe("annual");
    expect(mission.subject).toBe("eng");
    expect(mission.ctaLabel).toBe("เลือกปีข้อสอบ");
  });
});
