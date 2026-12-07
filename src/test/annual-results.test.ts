// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalog } from "@/data/catalog";
import { finishAnnualRound, startAnnualPractice } from "@/lib/annual-practice";
import { loadAttempts } from "@/lib/progress";
import { annualRounds, annualSummary, ANNUAL_YEARS } from "@/lib/annual-results";

vi.mock("@/lib/session", () => ({ uploadAttempt: vi.fn(async () => {}) }));
const key = "p6-math-2568";
const exam = catalog[key];
if (!exam) throw new Error("Expected the 2568 primary math exam");
describe("timed annual results", () => {
  beforeEach(() => localStorage.clear());
  it("keeps ordinary practice out of saved assessment results", () => {
    finishAnnualRound(key, exam, startAnnualPractice(key, false, 100), {}, 200);
    expect(loadAttempts()).toHaveLength(0);
  });
  it("saves every timed round of the same year instead of replacing it", () => {
    finishAnnualRound(key, exam, startAnnualPractice(key, true, 100), {}, 200);
    finishAnnualRound(key, exam, startAnnualPractice(key, true, 300), {}, 500);
    const list = annualRounds(loadAttempts(), "p6", "math", 2568);
    expect(list).toHaveLength(2);
    expect(list[0]?.id).not.toBe(list[1]?.id);
    expect(list.map((a) => a.ms)).toEqual([100, 200]);
  });
  it("does not duplicate a submitted or confirmed-exit round", () => {
    const time = startAnnualPractice(key, true, 100);
    const ended = finishAnnualRound(key, exam, time, {}, 200);
    finishAnnualRound(key, exam, time, {}, 300);
    finishAnnualRound(key, exam, ended, {}, 500);
    expect(loadAttempts()).toHaveLength(1);
    expect(loadAttempts()[0]?.ms).toBe(100);
  });
  it("analyzes all rounds and supports exactly the four requested academic years", () => {
    expect(ANNUAL_YEARS).toEqual([2568, 2567, 2566, 2565]);
    finishAnnualRound(key, exam, startAnnualPractice(key, true, 100), {}, 200);
    const a = loadAttempts()[0];
    if (!a) throw new Error("Expected saved timed attempt");
    const b = { ...a, id: `annual:${key}:another`, at: a.at + 1, items: a.items.map((i) => ({ ...i, correct: true })) };
    const stats = annualSummary(annualRounds([a, b], "p6", "math", 2568));
    expect(stats.count).toBe(2);
    expect(stats.average).toBe(50);
    expect(stats.latest).toBe(100);
    expect(stats.change).toBe(100);
    expect(stats.weak[0]?.[1].wrong).toBeGreaterThan(0);
    expect(annualRounds([a, b], "m3")).toHaveLength(0);
  });
});