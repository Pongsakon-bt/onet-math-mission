import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Sparkles } from "lucide-react";
import { getMyEssayGrades, gradeMyEssay } from "@/lib/essay-grading.functions";
import { waitForAttemptUpload } from "@/lib/progress";
import { effectiveEssayScore, essayTotals, type EssayGradeRow } from "@/lib/essay-grade";

export function EssayResults({ attemptId, objectiveScore = 0, objectiveMax = 0 }: { attemptId: string; objectiveScore?: number; objectiveMax?: number }) {
  const read = useServerFn(getMyEssayGrades);
  const grade = useServerFn(gradeMyEssay);
  const [rows, setRows] = useState<EssayGradeRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    async function run() {
      try {
        await waitForAttemptUpload(attemptId);
        let values = await read({ data: { attemptId } });
        if (!alive) return;
        setRows(values);
        const pending = values.filter((e) => effectiveEssayScore(e) === null && e.ai_status === null);
        setBusy(pending.length > 0);
        // Sequential calls avoid multiplying usage and keep a blocked service from continuing the chain.
        for (const e of pending) {
          const result = await grade({ data: { attemptId, qid: e.qid } });
          if (!alive) return;
          values = await read({ data: { attemptId } });
          setRows(values);
          if (!result.ok) { setError(result.error); break; }
        }
      } catch (err) { if (alive) setError(err instanceof Error ? err.message : "โหลดผลตรวจไม่สำเร็จ"); }
      finally { if (alive) setBusy(false); }
    }
    void run();
    return () => { alive = false; };
  }, [attemptId, read, grade]);
  if (!rows.length && !error) return null;
  const totals = essayTotals(rows);
  return <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
    <h2 className="flex items-center gap-2 font-display text-xl"><Sparkles className="h-5 w-5 text-primary" /> ผลตรวจอัตนัย</h2>
    {busy && <p role="status" className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> AI กำลังตรวจคำตอบ…</p>}
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    <div className="mt-3 divide-y divide-border">{rows.map((e) => <div key={e.qid} className="space-y-2 py-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">ข้อ {e.no}</p><span className="font-semibold text-primary">{effectiveEssayScore(e) === null ? (e.ai_status === "failed" || e.ai_status === "blocked" ? "ยังไม่มีคะแนน" : "กำลังรอตรวจ") : `${effectiveEssayScore(e)}/${e.max_points} คะแนน · ${e.score !== null ? "ครู" : "AI"}`}</span></div>
      <p className="whitespace-pre-line">{e.prompt}</p>
      <p className="whitespace-pre-line text-muted-foreground">คำตอบของคุณ: {e.answer || "ไม่ได้ตอบ"}</p>
      {e.ai_feedback && <p className="whitespace-pre-line">AI: {e.ai_feedback}</p>}
      {e.comment && <p className="whitespace-pre-line">ครู: {e.comment}</p>}
      {e.ai_error && <p className="text-destructive">{e.ai_error}</p>}
    </div>)}</div>
    {rows.length > 0 && <p className="mt-3 border-t border-border pt-3 font-semibold">คะแนนรวมปรนัยและอัตนัย: {+(objectiveScore + totals.score).toFixed(2)}/{+(objectiveMax + totals.max).toFixed(2)}{totals.pending > 0 ? ` · ยังไม่ตรวจ ${totals.pending} ข้อ` : ""}</p>}
    <p className="mt-2 text-xs text-muted-foreground">คะแนน AI อาจคลาดเคลื่อน ครูสามารถตรวจทานและแก้คะแนนได้</p>
  </section>;
}