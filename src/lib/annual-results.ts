import type { Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import type { Attempt } from "./progress";
import { attemptPct } from "./skill";

export const ANNUAL_YEARS = [2568, 2567, 2566, 2565] as const;
export function annualYear(a: Attempt): number | null {
  if (a.kind !== "full") return null;
  const year = Number(a.id.match(/^annual:[^:]+-(\d{4}):/)?.[1]);
  return ANNUAL_YEARS.some((y) => y === year) ? year : null;
}
export function annualRounds(all: Attempt[], level: Level, subject?: Subject, year?: number) {
  return all.filter((a) => a.level === level && annualYear(a) !== null &&
    (!subject || a.subject === subject) && (!year || annualYear(a) === year)).sort((a, b) => a.at - b.at);
}
export function annualSummary(rounds: Attempt[]) {
  const scores = rounds.map(attemptPct);
  const first = scores[0];
  const last = scores.at(-1);
  const topics = new Map<string, { n: number; wrong: number }>();
  for (const a of rounds) for (const i of a.items) {
    const t = topics.get(i.topic) ?? { n: 0, wrong: 0 };
    t.n++; if (!i.correct) t.wrong++;
    topics.set(i.topic, t);
  }
  return {
    count: rounds.length,
    average: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    latest: last ?? null,
    change: first !== undefined && last !== undefined && scores.length > 1 ? last - first : null,
    weak: [...topics].filter(([, v]) => v.wrong > 0).sort((a, b) => b[1].wrong / b[1].n - a[1].wrong / a[1].n || b[1].wrong - a[1].wrong).slice(0, 5),
  };
}