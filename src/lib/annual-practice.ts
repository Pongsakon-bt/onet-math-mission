import type { Exam } from "@/data/exams";
import { loadAttempts, saveAttempt } from "./progress";

export type PracticeTime = { start: number; end?: number; mock?: boolean; attemptId?: string };

/** Ordinary practice stays device-only; timed rounds also produce assessment attempts. */
export function finishAnnualPractice(key: string, time: PracticeTime, answers: Record<string, unknown>, now = Date.now()): PracticeTime {
  const finished = { ...time, end: time.end ?? now };
  localStorage.setItem(`exam-answers-${key}`, JSON.stringify({ answers, submitted: true }));
  localStorage.setItem(`exam-time-${key}`, JSON.stringify(finished));
  return finished;
}

export function startAnnualPractice(key: string, mock: boolean, now = Date.now()): PracticeTime {
  localStorage.removeItem(`exam-answers-${key}`);
  const time = { start: now, mock, ...(mock ? { attemptId: `annual:${key}:${crypto.randomUUID()}` } : {}) };
  localStorage.setItem(`exam-time-${key}`, JSON.stringify(time));
  return time;
}

export function finishAnnualRound(key: string, exam: Exam, time: PracticeTime, answers: Record<string, unknown>, now = Date.now()): PracticeTime {
  const finished = finishAnnualPractice(key, time, answers, now);
  if (!time.mock) return finished;
  const id = time.attemptId ?? `annual:${key}:${time.start}`;
  if (!loadAttempts().some((a) => a.id === id)) {
    saveAttempt("full", id, exam, answers, `${exam.title} · ปี ${exam.year} · สอบจริงจับเวลา`, {
      back: `/exam/${key}`, ms: Math.max(0, (finished.end ?? now) - time.start),
    });
  }
  return { ...finished, attemptId: id };
}

export function annualPracticeSubmitted(key: string): boolean {
  try { return JSON.parse(localStorage.getItem(`exam-answers-${key}`) ?? "null")?.submitted === true; }
  catch { return false; }
}