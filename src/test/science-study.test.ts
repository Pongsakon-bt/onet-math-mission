import { describe, expect, it } from "vitest";
import { catalog } from "@/data/catalog";
import { scienceExplanation, scienceStudyQuestions } from "@/lib/science-study";
import type { Attempt } from "@/lib/progress";

describe("Science post-exam study", () => {
  it("covers both levels across 2565–2568 preserving all source questions and keys", () => {
    const exams = Object.values(catalog).filter((e) => e.subject === "sci");
    expect(exams.map((e) => `${e.level}-${e.year}`).sort()).toEqual(["m3-2565", "m3-2566", "m3-2567", "m3-2568", "p6-2565", "p6-2566", "p6-2567", "p6-2568"]);
    expect(exams.reduce((sum, e) => sum + e.questions.length, 0)).toBe(220);
    const before = JSON.stringify(exams);
    for (const exam of exams) {
      const attempt: Attempt = { id: "test", kind: "full", level: exam.level, subject: "sci", label: "", at: 1, items: exam.questions.map((q) => ({ qid: q.id, no: q.no, topic: q.topic, strand: "", points: q.points, correct: false })) };
      expect(scienceStudyQuestions(attempt).map((r) => r.question)).toEqual(exam.questions);
      for (const question of exam.questions) expect(scienceExplanation(question).steps).toEqual(question.steps);
    }
    expect(JSON.stringify(exams)).toBe(before);
  });
  it("flags unverified explanations instead of fabricating reasons", () => {
    const q = catalog["p6-sci-2568"]?.questions[0];
    if (!q) throw new Error("Missing question");
    expect(scienceExplanation({ ...q, steps: [] }).incomplete).toBe(true);
  });
});