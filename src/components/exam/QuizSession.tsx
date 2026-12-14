import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { BarChart3, Clock, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExamRunner } from "./ExamRunner";
import { buildExam, pickIds, pickPreOnet, poolFor, withPassageGroups } from "@/data/pool";
import { topicFrequency } from "@/data/analysis";
import { strandsFor } from "@/data/strands";
import type { Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { loadAttempts, saveAttempt, waitForAttemptUpload, strandScores, levelOf, type AttemptKind } from "@/lib/progress";

type Props = {
  sid: string;
  kind: AttemptKind;
  level: Level;
  subject: Subject;
  title: string;
  /** Questions per strand; ignored when `all` is set. */
  perStrand?: number;
  strand?: string | undefined;
  /** Use every question of the strand (practice mode). */
  all?: boolean;
  /** PRE O-NET: this many stand-alone questions (no linked passages). */
  preSize?: number;
  /** Ask before saving the result (PRE O-NET round 2: save or retry without saving). */
  askSave?: boolean;
};

/** A generated question set (diagnostic / retest / practice). The chosen ids persist so a reload keeps the same set. */
export function QuizSession({ sid, kind, level, subject, title, perStrand = 4, strand, all, preSize, askSave }: Props) {
  const pool = useMemo(() => poolFor(level, subject), [level, subject]);
  const setKey = `preonet-set-${sid}`;
  const [state, setState] = useState<{ ids: string[]; round: number; saved: boolean; start?: number; end?: number } | null>(null);

  const newSet = (round: number) => {
    const seen = new Set(loadAttempts().filter((a) => a.level === level && a.subject === subject).flatMap((a) => a.items.map((i) => i.qid)));
    const ids = preSize ? pickPreOnet(pool, subject, preSize, seen, topicFrequency(level, subject)) : all ? withPassageGroups(pool, pool.filter((q) => q.strand === strand).map((q) => q.id)) : pickIds(pool, subject, perStrand, strand, seen, topicFrequency(level, subject));
    const s = { ids, round, saved: false, start: Date.now() };
    localStorage.setItem(setKey, JSON.stringify(s));
    localStorage.removeItem(`exam-answers-${sid}-${round}`);
    setState(s);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(setKey);
      const prev = raw ? JSON.parse(raw) : null;
      // Round 2 can be retaken: a saved set starts fresh next time.
      if (prev && !(askSave && prev.saved)) return setState(prev);
      if (prev) return newSet(prev.round + 1);
    } catch { /* ignore */ }
    newSet(1);
  }, [setKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const exam = useMemo(() => (state ? buildExam(pool, state.ids, { level, subject, title }) : null), [state, pool, level, subject, title]);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const navigate = useNavigate();

  if (!state || !exam) return <div className="flex flex-1 items-center justify-center text-muted-foreground">กำลังสุ่มข้อสอบ...</div>;
  if (!exam.questions.length) return <div className="flex flex-1 items-center justify-center p-6 text-center text-muted-foreground">ยังไม่มีข้อสอบในเรื่องนี้</div>;

  const save = (answers: Record<string, unknown>, exiting = false): void | Promise<void> => {
      const id = `${sid}-${state.round}-${Date.now()}`;
      saveAttempt(kind, id, exam, answers, title, { back: window.location.pathname + window.location.search, ...(state.start ? { ms: Date.now() - state.start } : {}) });
      const s = { ...state, saved: true, end: Date.now() };
      localStorage.setItem(setKey, JSON.stringify(s));
      setState(s);
      if (exiting) return waitForAttemptUpload(id).catch(() => {});
      void navigate({ to: "/result/$id", params: { id } });
  };
  const onStatus = (sub: boolean, answers: Record<string, unknown>, reason?: "exit"): void | Promise<void> => {
    setSubmitted(sub);
    if (sub && reason === "exit" && !state.saved) return save(answers, true);
    if (sub && askSave) { setPending(answers); return; }
    if (sub && !state.saved) save(answers);
  };

  const last = submitted ? loadAttempts().filter((a) => a.id.startsWith(`${sid}-${state.round}-`)).pop() : undefined;

  return (
    <>
      {submitted && askSave && pending && !state.saved && (
        <div className="shrink-0 border-b border-border bg-secondary/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-3 py-2 text-sm sm:px-4">
            <span className="font-semibold">ต้องการบันทึกผลครั้งนี้ไว้วิเคราะห์ไหม?</span>
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="outline" onClick={() => { setSubmitted(false); setPending(null); newSet(state.round + 1); }}><Shuffle /> สอบใหม่ (ไม่บันทึก)</Button>
              <Button size="sm" onClick={() => save(pending)}><BarChart3 /> บันทึกผลเพื่อวิเคราะห์</Button>
            </div>
          </div>
        </div>
      )}
      {submitted && last && !preSize && (
        <div className="shrink-0 border-b border-border bg-secondary/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-3 py-2 text-sm sm:px-4">
            {[...strandScores(last.items)].map(([n, v]) => (
              <Link key={n} to="/learn/$level/$subject/$strand" params={{ level, subject, strand: String(strandsFor(subject).indexOf(n)) }}
                className="rounded-full bg-card px-2.5 py-0.5 underline-offset-2 hover:underline">
                {n} <b>{v.pct}%</b> <span className="text-muted-foreground">({levelOf(v.pct)}) · ไปเรียน →</span>
              </Link>
            ))}
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="outline" onClick={() => { setSubmitted(false); newSet(state.round + 1); }}><Shuffle /> สุ่มชุดใหม่</Button>
              <Button size="sm" asChild><Link to="/dashboard" search={{ level, subject }}><BarChart3 /> แดชบอร์ด</Link></Button>
            </div>
          </div>
        </div>
      )}
      {!submitted && !state.saved && state.start && <Elapsed start={state.start} />}
      <ExamRunner key={state.round} exam={exam} storageKey={`${sid}-${state.round}`} onStatus={onStatus} mock={kind === "pre1" || kind === "pre2"} requireComplete={kind === "pre1" || kind === "pre2"} />
    </>
  );
}

function Elapsed({ start }: { start: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const sec = Math.max(0, Math.floor((now - start) / 1000));
  return (
    <div className="pointer-events-none fixed left-1/2 top-1.5 z-30 -translate-x-1/2 flex items-center gap-1 rounded-lg bg-secondary px-2 py-1 font-display text-sm tabular-nums [@media(max-height:500px)]:hidden">
      <Clock className="h-4 w-4" /> {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
    </div>
  );
}
