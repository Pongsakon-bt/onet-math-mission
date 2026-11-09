export type EssayGradeRow = {
  attempt_id: string; qid: string; no: string; prompt: string; answer: string; max_points: number;
  score: number | null; comment: string | null; ai_score: number | null; ai_feedback: string | null;
  ai_status: string | null; ai_error: string | null;
};

export function normalizeEssayGrade(score: number, feedback: string, max: number) {
  if (!Number.isFinite(score) || !Number.isFinite(max) || max <= 0 || !feedback.trim()) throw new Error("ผลตรวจ AI ไม่สมบูรณ์");
  return { score: Math.max(0, Math.min(max, Math.round(score * 2) / 2)), feedback: feedback.trim().slice(0, 2000) };
}

/** Teacher corrections take precedence, otherwise the automatic AI grade is effective. */
export function effectiveEssayScore(e: Pick<EssayGradeRow, "score" | "ai_score">) {
  return e.score ?? e.ai_score;
}

export function essayTotals(rows: Pick<EssayGradeRow, "score" | "ai_score" | "max_points">[]) {
  return rows.reduce((a, e) => ({
    score: a.score + (effectiveEssayScore(e) ?? 0), max: a.max + Number(e.max_points),
    pending: a.pending + (effectiveEssayScore(e) === null ? 1 : 0),
  }), { score: 0, max: 0, pending: 0 });
}