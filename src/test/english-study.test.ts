import { describe, expect, it } from "vitest";
import { catalog } from "@/data/catalog";
import { englishExplanation, englishStudyQuestions } from "@/lib/english-study";
import type { Attempt } from "@/lib/progress";

describe("English post-exam study", () => {
  it("covers both levels across 2565–2568 preserving all source questions and keys", () => {
    const exams = Object.values(catalog).filter((e) => e.subject === "eng");
    expect(exams.map((e) => `${e.level}-${e.year}`).sort()).toEqual(["m3-2565", "m3-2566", "m3-2567", "m3-2568", "p6-2565", "p6-2566", "p6-2567", "p6-2568"]);
    expect(exams.reduce((sum, e) => sum + e.questions.length, 0)).toBe(256);
    const before = JSON.stringify(exams);
    for (const exam of exams) {
      const attempt: Attempt = { id: "test", kind: "full", level: exam.level, subject: "eng", label: "", at: 1, items: exam.questions.map((q) => ({ qid: q.id, no: q.no, topic: q.topic, strand: "", points: q.points, correct: false })) };
      expect(englishStudyQuestions(attempt).map((r) => r.question)).toEqual(exam.questions);
      for (const question of exam.questions) expect(englishExplanation(question).steps).toEqual(question.steps);
    }
    expect(JSON.stringify(exams)).toBe(before);
  });
  it("retains shared conversation and source year for mixed-year PRE questions", () => {
    const attempt: Attempt = { id: "pre", kind: "pre1", level: "m3", subject: "eng", label: "", at: 1, items: [
      { qid: "m3-eng-2565-1", no: 1, topic: "", strand: "", points: 3.125, correct: true },
      { qid: "m3-eng-2568-1", no: 2, topic: "", strand: "", points: 3.13, correct: false },
    ] };
    const rows = englishStudyQuestions(attempt);
    expect(rows.map((r) => [r.attemptNo, r.year])).toEqual([[1, 2565], [2, 2568]]);
    expect(rows[0]?.question.passage).toContain("Sue:");
    const q = rows[0]?.question;
    expect(q?.type === "mcq" ? q.answer : null).toBe(3);
  });
  it("flags unverified explanations instead of fabricating reasons", () => {
    const q = catalog["p6-eng-2568"]?.questions[0];
    if (!q) throw new Error("Missing question");
    expect(englishExplanation({ ...q, steps: [] }).incomplete).toBe(true);
    expect(englishExplanation({ ...q, steps: [] }).steps).toEqual([]);
  });
});