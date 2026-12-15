import { describe, expect, it } from "vitest";
import { afterPreResets, applyPreResets } from "@/lib/pre-reset";
import type { Attempt } from "@/lib/progress";

const attempt = (kind: Attempt["kind"], at: number, subject: Attempt["subject"] = "thai"): Attempt => ({ id: `${kind}-${at}`, kind, at, subject, level: "p6", label: "", items: [] });
const resets = [{ kind: "pre1", level: "p6", subject: "thai", reset_at: "2026-11-09T12:00:00Z" }];
const cutoff = Date.parse(resets[0]?.reset_at ?? "");
describe("teacher PRE reset", () => {
  it("removes only the selected PRE subject/round before the reset", () => {
    const old = attempt("pre1", cutoff - 1);
    const fresh = attempt("pre1", cutoff + 1);
    const otherRound = attempt("pre2", cutoff - 1);
    const otherSubject = attempt("pre1", cutoff - 1, "math");
    const drill = attempt("drill", cutoff - 1);
    const retest = attempt("retest", cutoff - 1);
    expect(afterPreResets([old, fresh, otherRound, otherSubject, drill, retest], resets)).toEqual([fresh, otherRound, otherSubject, drill, retest]);
  });
  it("clears old answers once, without clearing a new attempt on later visits", () => {
    localStorage.clear();
    localStorage.setItem("preonet-set-pre1-p6-thai", "old");
    localStorage.setItem("exam-answers-pre1-p6-thai-1", "old answer");
    applyPreResets(resets);
    expect(localStorage.getItem("preonet-set-pre1-p6-thai")).toBeNull();
    expect(localStorage.getItem("exam-answers-pre1-p6-thai-1")).toBeNull();
    localStorage.setItem("preonet-set-pre1-p6-thai", "new");
    applyPreResets(resets);
    expect(localStorage.getItem("preonet-set-pre1-p6-thai")).toBe("new");
  });
});