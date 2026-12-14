import type { Question } from "@/data/exam-types";

/** Completion is independent of correctness; false is a valid sub-answer. */
export function isAnswered(q: Question, value: unknown): boolean {
  if (value === undefined || value === null || value === "") return false;
  if (q.type === "truefalse") {
    if (typeof value !== "object" || Array.isArray(value)) return false;
    const answers = value as Record<string, unknown>;
    return q.items.every((item) => typeof answers[item.label] === "boolean");
  }
  if (q.type === "multi") return Array.isArray(value) && value.length > 0;
  if (q.type === "order") return Array.isArray(value) && value.length === q.answer.length && new Set(value).size === value.length;
  if (q.type === "essay") return typeof value === "string" && value.trim().length > 0;
  if (q.type === "numeric") return (typeof value === "string" || typeof value === "number") && String(value).trim() !== "" && Number.isFinite(Number(value));
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= q.choices.length;
}