import { describe, expect, it } from "vitest";
import { effectiveEssayScore, essayTotals, normalizeEssayGrade } from "@/lib/essay-grade";

describe("automatic essay grading", () => {
  it("shows AI score without teacher approval", () => {
    expect(effectiveEssayScore({ score: null, ai_score: 7.5 })).toBe(7.5);
  });
  it("does not count AI-graded answers as awaiting review in admin reports", () => {
    const rows = [{ score: null, ai_score: 7.5 }, { score: null, ai_score: 0 }, { score: 0, ai_score: null }, { score: null, ai_score: null }];
    expect(rows.filter((row) => effectiveEssayScore(row) === null)).toHaveLength(1);
  });
  it("retains teacher corrections including zero", () => {
    expect(effectiveEssayScore({ score: 0, ai_score: 7.5 })).toBe(0);
  });
  it("clamps grades to canonical maximum and half points", () => {
    expect(normalizeEssayGrade(11, "ดี", 10).score).toBe(10);
    expect(normalizeEssayGrade(-1, "ปรับปรุง", 10).score).toBe(0);
    expect(normalizeEssayGrade(7.3, "ดี", 10).score).toBe(7.5);
  });
  it("rejects invalid output rather than awarding a fabricated zero", () => {
    expect(() => normalizeEssayGrade(NaN, "ดี", 10)).toThrow();
    expect(() => normalizeEssayGrade(5, "", 10)).toThrow();
  });
  it("counts pending answers separately from a completed zero grade", () => {
    expect(essayTotals([{ score: null, ai_score: 0, max_points: 10 }, { score: null, ai_score: null, max_points: 10 }])).toEqual({ score: 0, max: 20, pending: 1 });
  });
});