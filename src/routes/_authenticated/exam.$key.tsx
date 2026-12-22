import { isPreUnlocked } from "@/lib/skill";
import { subjectVars } from "@/components/subject-ui";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { catalog } from "@/data/catalog";
import { ExamRunner } from "@/components/exam/ExamRunner";
import { preloadExamImages } from "@/lib/preload-exam";
import { ExamIntro } from "@/components/exam/ExamIntro";
import { useEffect, useState } from "react";
import { Timer, Lock } from "lucide-react";
import { toast } from "sonner";
import { loadAttempts, waitForAttemptUpload } from "@/lib/progress";
import { annualPracticeSubmitted, finishAnnualRound, startAnnualPractice, type PracticeTime } from "@/lib/annual-practice";
import { useAccount } from "@/lib/session";
import { hasFullContentAccess } from "@/lib/access";
import { EssayResults } from "@/components/EssayResults";

export const Route = createFileRoute("/_authenticated/exam/$key")({
  loader: async ({ params }) => {
    if (!catalog[params.key]) throw notFound();
    // Don't block navigation on images: the intro page shows first, pictures keep downloading meanwhile.
    void preloadExamImages(params.key);
    return { key: params.key };
  },
  pendingMs: 0,
  head: ({ loaderData }) => {
    const exam = loaderData ? catalog[loaderData.key] : undefined;
    const title = exam ? `${exam.title} ปี ${exam.year} · PRE O-NET` : "ไม่พบชุดข้อสอบ";
    const description = exam
      ? `ฝึกทำข้อสอบ ${exam.title} ปีการศึกษา ${exam.year} ครบ ${exam.questions.length} ข้อ แบบโต้ตอบ พร้อมคำใบ้`
      : "ไม่พบชุดข้อสอบนี้";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: ExamPage,
  pendingComponent: () => (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-secondary border-t-primary" />
      <p className="font-display text-primary">กำลังเตรียมข้อสอบ...</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="p-10 text-center">
      ไม่พบชุดข้อสอบนี้ <Link to="/" className="underline">กลับหน้าแรก</Link>
    </div>
  ),
  errorComponent: () => <div role="alert" className="p-6">เปิดข้อสอบไม่สำเร็จ กรุณาลองใหม่</div>,
});

function ExamPage() {
  const account = useAccount();
  const { key } = Route.useLoaderData();
  const exam = requireExam(key);
  const sKey = `exam-time-${key}`;
  const [time, setTime] = useState<PracticeTime | null>(null);
  const [reviewable, setReviewable] = useState(false);
  const [started, setStarted] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    if (account === undefined) { setOpen(null); return; }
    setOpen(hasFullContentAccess(account) || isPreUnlocked(loadAttempts(), exam.level, exam.subject));
  }, [exam, account]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(sKey);
      setTime(raw ? JSON.parse(raw) : null);
      setReviewable(annualPracticeSubmitted(key));
    } catch { /* ignore */ }
    setStarted(false);
  }, [sKey, key]);
  const save = (t: { start: number; end?: number; mock?: boolean } | null) => {
    setTime(t);
    if (t) localStorage.setItem(sKey, JSON.stringify(t)); else localStorage.removeItem(sKey);
  };
  useEffect(() => {
    if (!started || !time || time.end) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [started, time]);

  const start = (mock: boolean) => {
    setTime(startAnnualPractice(key, mock));
    setReviewable(false);
    setNow(Date.now());
    setStarted(true);
  };
  const onStatus = async (submitted: boolean, answers: Record<string, unknown>): Promise<void> => {
    if (submitted && time && !time.end) {
      const finished = finishAnnualRound(key, exam, time, answers);
      setTime(finished);
      setReviewable(true);
      if (finished.mock && finished.attemptId) {
        try { await waitForAttemptUpload(finished.attemptId); toast.success("บันทึกผลสอบแล้ว นักเรียนและครูดูผลได้"); }
        catch { toast.error("เก็บผลในเครื่องแล้ว แต่ส่งผลให้ครูไม่สำเร็จ กรุณากดซิงก์ผลสอบอีกครั้ง"); }
      }
    }
    if (!submitted && time?.end) {
      const next = startAnnualPractice(key, !!time.mock);
      save(next); setNow(Date.now());
    }
  };
  const limit = exam.minutes * 60;
  const used = time ? Math.max(0, Math.floor(((time.end ?? now) - time.start) / 1000)) : 0;
  const remain = limit - used;
  useEffect(() => {
    if (!started || !time?.mock || time.end) return;
    if (remain === 600) toast.warning("เหลือเวลา 10 นาที");
    if (remain === 60) toast.warning("เหลือเวลา 1 นาที — ระบบจะส่งให้อัตโนมัติเมื่อหมดเวลา");
    if (remain === 0) toast("หมดเวลา ส่งกระดาษคำตอบแล้ว");
  }, [remain, started, time]);
  const mmss = (n: number) => `${Math.floor(Math.abs(n) / 60)}:${String(Math.abs(n) % 60).padStart(2, "0")}`;
  const finishedAttempt = time?.mock && time.end && time.attemptId ? loadAttempts().find((a) => a.id === time.attemptId) : undefined;
  const objectiveScore = finishedAttempt?.items.reduce((sum, item) => sum + (item.correct ? item.points : 0), 0) ?? 0;
  const objectiveMax = finishedAttempt?.items.reduce((sum, item) => sum + item.points, 0) ?? 0;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background" style={subjectVars(exam.subject)}>
      <div className="shrink-0 border-b border-border bg-background [@media(max-height:500px)]:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-1.5 sm:px-4">
          <Link to="/" className="font-display text-lg text-primary">PRE O-NET<span className="text-highlight-strong">.</span></Link>
          {started && time && (
            <div className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-display tabular-nums ${time.end ? "bg-secondary" : remain <= 600 && time.mock ? "bg-destructive text-destructive-foreground animate-pulse" : remain <= 300 ? "bg-destructive text-destructive-foreground" : "bg-secondary"}`}
              title={time.end ? "เวลาที่ใช้" : "เวลาที่เหลือ"}>
              <Timer className="h-4 w-4" />
              {time.mock && !time.end && <span className="mr-1 text-xs">สอบจริง</span>}{time.end ? `ใช้ ${mmss(used)}` : remain >= 0 ? mmss(remain) : time.mock ? "หมดเวลา" : `เกิน ${mmss(remain)}`}
            </div>
          )}
          <div className="min-w-0 text-right">
            <p className="truncate text-sm font-semibold leading-tight">{exam.title} · ปี {exam.year}</p>
            <p className="hidden text-xs text-muted-foreground sm:block">{exam.code} · {exam.examDate}</p>
          </div>
        </div>
      </div>
      {open === null ? <div className="flex flex-1 items-center justify-center text-muted-foreground">กำลังเตรียมข้อสอบ...</div> : open === false ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <Lock className="h-8 w-8 text-muted-foreground" />
          <p className="font-display text-xl">ทำ PRE O-NET ครั้งที่ 1 ก่อน จึงจะทำข้อสอบรายปีได้</p>
          <Link to="/bank/$level/$subject" params={{ level: exam.level, subject: exam.subject }} className="font-semibold text-primary underline">ไปที่ PRE O-NET</Link>
        </div>
      ) : started ? (
        <ExamRunner exam={exam} storageKey={key} onStatus={onStatus} practiceOnly={!time?.mock} mock={!!time?.mock && !time.end} timeUp={!!time?.mock && !time.end && remain <= 0}
          submittedContent={finishedAttempt && exam.questions.some((q) => q.type === "essay") ? <EssayResults key={finishedAttempt.id} attemptId={finishedAttempt.id} objectiveScore={objectiveScore} objectiveMax={objectiveMax} /> : undefined} />
      ) : (
        <ExamIntro exam={exam} onStart={start} resumable={false} practiceOnly onReview={reviewable ? () => setStarted(true) : undefined} />
      )}
    </div>
  );
}

function requireExam(key: string) {
  const exam = catalog[key];
  if (!exam) throw notFound();
  return exam;
}
