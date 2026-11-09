import { describe, expect, it } from "vitest";
import { catalog } from "@/data/catalog";
import { mathExplanation, mathStudyQuestions } from "@/lib/math-study";
import type { Attempt } from "@/lib/progress";

describe("math study after submission", () => {
  it("covers both levels across four academic years without changing the answer keys", () => {
    const exams = Object.values(catalog).filter((exam) => exam.subject === "math");
    expect(exams.map((exam) => `${exam.level}-${exam.year}`).sort()).toEqual(["m3-2565", "m3-2566", "m3-2567", "m3-2568", "p6-2565", "p6-2566", "p6-2567", "p6-2568"]);
    expect(exams.reduce((total, exam) => total + exam.questions.length, 0)).toBe(140);
    for (const exam of exams) {
      const attempt: Attempt = { id: "test", kind: "full", level: exam.level, subject: "math", label: "", at: 1, items: exam.questions.map((q) => ({ qid: q.id, no: q.no, topic: q.topic, strand: "", points: q.points, correct: false })) };
      expect(mathStudyQuestions(attempt).map((row) => row.question)).toEqual(exam.questions);
    }
  });
  it("keeps mixed-year PRE question order and identifies source year and number", () => {
    const attempt: Attempt = { id: "pre", kind: "pre1", level: "p6", subject: "math", label: "", at: 1, items: [
      { qid: "p6-math-2567-1", no: 1, topic: "", strand: "", points: 6.5, correct: true },
      { qid: "p6-2", no: 2, topic: "", strand: "", points: 6.5, correct: false },
    ] };
    expect(mathStudyQuestions(attempt).map((row) => [row.attemptNo, row.year, row.question.no, row.correct])).toEqual([[1, 2567, 1, true], [2, 2568, 2, false]]);
  });
  it("uses the pictured dimensions to explain the concrete volume without changing its answer", () => {
    const question = catalog["p6-math-2567"]?.questions.find((q) => q.no === 8);
    if (!question) throw new Error("Missing canonical question");
    expect(mathExplanation(question).incomplete).toBe(false);
    expect(question.type === "mcq" ? question.answer : null).toBe(2);
    expect(2.5 * 2.5 * 1 + (2.5 - 0.5 - 0.5) * 2.5 * 0.6).toBe(8.5);
  });
});