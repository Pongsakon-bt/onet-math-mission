import { describe, expect, it } from "vitest";
import type { Question } from "@/data/exam-types";
import { isAnswered } from "@/lib/exam-completion";

const base = { id: "test", no: 1, topic: "test", points: 1, prompt: "test", steps: [] };
const tf: Question = { ...base, type: "truefalse", items: [
  { label: "1.1", text: "a", answer: true },
  { label: "1.2", text: "b", answer: false },
  { label: "1.3", text: "c", answer: true },
] };

describe("Question completion without per-question submission", () => {
  it("requires every actual sub-item and accepts false answers", () => {
    expect(isAnswered(tf, { "1.1": false, "1.2": false })).toBe(false);
    expect(isAnswered(tf, { "1.1": false, "1.2": false, unrelated: true })).toBe(false);
    expect(isAnswered(tf, { "1.1": false, "1.2": false, "1.3": false })).toBe(true);
  });
  it("does not count null or invalid sub-answers as complete", () => {
    expect(isAnswered(tf, null)).toBe(false);
    expect(isAnswered(tf, { "1.1": true, "1.2": false, "1.3": null })).toBe(false);
  });
  it("requires nonblank writing, a numeric value and all order pieces", () => {
    expect(isAnswered({ ...base, type: "essay" }, "  ")).toBe(false);
    expect(isAnswered({ ...base, type: "essay" }, "คำตอบ")).toBe(true);
    expect(isAnswered({ ...base, type: "numeric", answer: 1 }, ".")).toBe(false);
    expect(isAnswered({ ...base, type: "numeric", answer: 1 }, "0")).toBe(true);
    const order: Question = { ...base, type: "order", items: ["a", "b"], answer: [1, 2] };
    expect(isAnswered(order, [1])).toBe(false);
    expect(isAnswered(order, [2, 1])).toBe(true);
  });
});