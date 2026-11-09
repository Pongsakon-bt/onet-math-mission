// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { annualPracticeSubmitted, finishAnnualPractice, startAnnualPractice } from "@/lib/annual-practice";

describe("annual sets are practice only", () => {
  beforeEach(() => localStorage.clear());
  it("finishing retains review answers without adding an analysis attempt", () => {
    localStorage.setItem("preonet-attempts", JSON.stringify([{ id: "pre1-existing" }]));
    finishAnnualPractice("p6-math-2568", { start: 100 }, { q1: 4 }, 300);
    expect(JSON.parse(localStorage.getItem("preonet-attempts") ?? "[]")).toEqual([{ id: "pre1-existing" }]);
    expect(JSON.parse(localStorage.getItem("exam-answers-p6-math-2568") ?? "null")).toEqual({ answers: { q1: 4 }, submitted: true });
    expect(annualPracticeSubmitted("p6-math-2568")).toBe(true);
  });
  it("confirmed exit stops time and marks even an unanswered round completed", () => {
    const ended = finishAnnualPractice("p6-math-2568", { start: 100 }, {}, 200);
    expect(ended.end).toBe(200);
    expect(finishAnnualPractice("p6-math-2568", ended, {}, 900).end).toBe(200);
    expect(annualPracticeSubmitted("p6-math-2568")).toBe(true);
  });
  it("a new round clears old answers and restarts the clock", () => {
    finishAnnualPractice("p6-math-2568", { start: 100 }, { q1: 4 }, 300);
    expect(startAnnualPractice("p6-math-2568", false, 500)).toEqual({ start: 500, mock: false });
    expect(localStorage.getItem("exam-answers-p6-math-2568")).toBeNull();
    expect(annualPracticeSubmitted("p6-math-2568")).toBe(false);
  });
});