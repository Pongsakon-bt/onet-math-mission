import { describe, expect, it } from "vitest";
import { catalog } from "@/data/catalog";
import { thaiExplanation, thaiStudyQuestions } from "@/lib/thai-study";
import type { Attempt } from "@/lib/progress";

describe("Thai post-exam study", () => {
  it("covers both levels and all four available years with original questions unchanged", () => {
    const exams = Object.values(catalog).filter((exam) => exam.subject === "thai");
    expect(exams.map((exam) => `${exam.level}-${exam.year}`).sort()).toEqual(["m3-2565", "m3-2566", "m3-2567", "m3-2568", "p6-2565", "p6-2566", "p6-2567", "p6-2568"]);
    expect(exams.reduce((sum, exam) => sum + exam.questions.length, 0)).toBe(208);
    const before = JSON.stringify(exams);
    for (const exam of exams) {
      const attempt: Attempt = { id: "test", kind: "full", level: exam.level, subject: "thai", label: "", at: 1, items: exam.questions.map((q) => ({ qid: q.id, no: q.no, topic: q.topic, strand: "", points: q.points, correct: false })) };
      expect(thaiStudyQuestions(attempt).map((row) => row.question)).toEqual(exam.questions);
      for (const question of exam.questions) expect(thaiExplanation(question).steps).toEqual(question.steps);
    }
    expect(JSON.stringify(exams)).toBe(before);
  });
  it("keeps mixed-year question IDs, passages and source order", () => {
    const attempt: Attempt = { id: "pre", kind: "pre1", level: "p6", subject: "thai", label: "", at: 1, items: [
      { qid: "p6-thai-2567-1", no: 1, topic: "", strand: "", points: 4, correct: true },
      { qid: "p6-thai-2568-22", no: 2, topic: "", strand: "", points: 15, correct: false },
    ] };
    const rows = thaiStudyQuestions(attempt);
    expect(rows.map((r) => [r.attemptNo, r.year, r.question.no])).toEqual([[1, 2567, 1], [2, 2568, 22]]);
    expect(rows[1]?.question.passage).toBe(catalog["p6-thai-2568"]?.questions.find((q) => q.id === "p6-thai-2568-22")?.passage);
  });
  it("flags empty source explanations instead of inventing essay answers", () => {
    const essays = catalog["p6-thai-2566"]?.questions.filter((q) => q.type === "essay") ?? [];
    expect(essays.length).toBe(2);
    for (const question of essays) {
      expect(thaiExplanation(question).incomplete).toBe(true);
      expect(thaiExplanation(question).steps).toEqual([]);
    }
  });
});