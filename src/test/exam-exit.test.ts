import { describe, expect, it, vi } from "vitest";
import { createExamExitGuard } from "@/lib/exam-exit";

describe("exit ends the exam", () => {
  it("confirmed exit submits the entered answers once", async () => {
    const answers = { q1: 3, essay: "คำตอบที่ทำไว้" };
    const save = vi.fn();
    const guard = createExamExitGuard(() => save(answers));
    await guard.finish();
    await guard.finish();
    expect(save).toHaveBeenCalledExactlyOnceWith({ q1: 3, essay: "คำตอบที่ทำไว้" });
    expect(guard.isActive()).toBe(false);
  });
  it("cancelling the exit leaves the exam active without submission", () => {
    const save = vi.fn();
    const guard = createExamExitGuard(save);
    expect(guard.isActive()).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
  it("closing also finishes an exam with no answers", () => {
    const save = vi.fn();
    const guard = createExamExitGuard(() => save({}));
    guard.finish();
    expect(save).toHaveBeenCalledExactlyOnceWith({});
    expect(guard.isActive()).toBe(false);
  });
});