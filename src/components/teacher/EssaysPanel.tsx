import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, PenLine, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { suggestEssayGrade } from "@/lib/insights.functions";
import { classLabel } from "@/lib/assignments";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import type { TeacherAttemptRow, TeacherStudent } from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

export type TeacherEssayRow = {
  attempt_id: string;
  qid: string;
  user_id: string;
  no: string;
  prompt: string;
  max_points: number;
  answer: string;
  score: number | null;
  comment: string | null;
  created_at: string;
  ai_score: number | null;
  ai_feedback: string | null;
};

type EssayFilter = "pending" | "graded" | "all";

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const SUBJECTS = Object.keys(SUBJECT_NAMES) as Subject[];
const SUBJ_BADGE: Record<Subject, string> = {
  math: "bg-subj-math/15 text-subj-math",
  thai: "bg-subj-thai/15 text-subj-thai",
  eng: "bg-subj-eng/15 text-subj-eng",
  sci: "bg-subj-sci/15 text-subj-sci",
};

export interface EssaysPanelProps {
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  essays: TeacherEssayRow[];
  onEssaySaved: (updated: TeacherEssayRow) => void;
}

export function EssaysPanel({ students, rows, essays, onEssaySaved }: EssaysPanelProps) {
  const [status, setStatus] = useState<EssayFilter>("pending");
  const [subjectFilter, setSubjectFilter] = useState<Subject | "all">("all");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const attemptMap = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  // Scope to active students so pending counts match school KPIs and sidebar badge.
  const enriched = useMemo(() => {
    return essays
      .map((e) => {
        const student = studentMap.get(e.user_id);
        const attempt = attemptMap.get(e.attempt_id);
        const level = (
          attempt?.level === "m3" ? "m3" : attempt?.level === "p6" ? "p6" : undefined
        ) as Level | undefined;
        const subject = (
          attempt?.subject && attempt.subject in SUBJECT_NAMES ? attempt.subject : undefined
        ) as Subject | undefined;
        const room = student ? classLabel(student.grade, student.room) : "ไม่ระบุห้อง";
        return {
          essay: e,
          student,
          attempt,
          level,
          subject,
          room,
          studentName: student ? `${student.first} ${student.last}` : "นักเรียน",
        };
      })
      .filter((item) => Boolean(item.student?.active));
  }, [essays, studentMap, attemptMap]);

  const pendingCount = useMemo(
    () => enriched.filter((x) => x.essay.score === null).length,
    [enriched],
  );
  const gradedCount = enriched.length - pendingCount;

  const rooms = useMemo(
    () => [...new Set(enriched.map((x) => x.room))].sort((a, b) => a.localeCompare(b, "th")),
    [enriched],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((item) => {
      if (status === "pending" && item.essay.score !== null) return false;
      if (status === "graded" && item.essay.score === null) return false;
      if (subjectFilter !== "all" && item.subject !== subjectFilter) return false;
      if (roomFilter !== "all" && item.room !== roomFilter) return false;
      if (q && !item.studentName.toLowerCase().includes(q) && !item.room.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [enriched, status, subjectFilter, roomFilter, query]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 font-display text-xl sm:text-2xl">
              <PenLine className="h-5 w-5 text-primary" /> ตรวจข้อเขียน
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              ตรวจคำตอบอัตนัยของนักเรียนทั้งโรงเรียน ใช้ AI ช่วยตรวจร่าง และบันทึกคะแนนพร้อมความเห็นได้ทันที
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <FilterTab active={status === "pending"} onClick={() => setStatus("pending")}>
              รอตรวจ{" "}
              <span className="ml-1 rounded-full bg-destructive/15 px-1.5 py-0.5 text-xs text-destructive">
                {pendingCount}
              </span>
            </FilterTab>
            <FilterTab active={status === "graded"} onClick={() => setStatus("graded")}>
              ตรวจแล้ว ({gradedCount})
            </FilterTab>
            <FilterTab active={status === "all"} onClick={() => setStatus("all")}>
              ทั้งหมด ({enriched.length})
            </FilterTab>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อนักเรียนหรือห้อง..."
              className="pl-8"
              aria-label="ค้นหาชื่อนักเรียนหรือห้อง"
            />
          </div>
          <select
            aria-label="กรองตามวิชา"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as Subject | "all")}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="all">ทุกวิชา</option>
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {SUBJECT_NAMES[s]}
              </option>
            ))}
          </select>
          <select
            aria-label="กรองตามห้อง"
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="all">ทุกห้อง</option>
            {rooms.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </section>

      {!filtered.length ? (
        <section className="rounded-2xl border border-border bg-card p-8 text-center shadow-paper">
          {status === "pending" && pendingCount === 0 ? (
            <div className="mx-auto max-w-md space-y-2">
              <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
              <p className="font-display text-lg">ตรวจข้อเขียนครบทุกข้อแล้ว</p>
              <p className="text-sm text-muted-foreground">ยังไม่มีคำตอบอัตนัยที่รอตรวจในขณะนี้</p>
              {gradedCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => setStatus("graded")}
                >
                  ดูข้อเขียนที่ตรวจแล้ว ({gradedCount})
                </Button>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">ไม่พบคำตอบข้อเขียนที่ตรงกับเงื่อนไขที่เลือก</p>
          )}
        </section>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <EssayQueueCard
              key={`${item.essay.attempt_id}:${item.essay.qid}`}
              essay={item.essay}
              studentName={item.studentName}
              studentId={item.essay.user_id}
              room={item.room}
              level={item.level}
              subject={item.subject}
              examLabel={item.attempt?.label}
              onSaved={onEssaySaved}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold transition",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background text-foreground hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}

function EssayQueueCard({
  essay,
  studentName,
  studentId,
  room,
  level,
  subject,
  examLabel,
  onSaved,
}: {
  essay: TeacherEssayRow;
  studentName: string;
  studentId: string;
  room: string;
  level?: Level | undefined;
  subject?: Subject | undefined;
  examLabel?: string | undefined;
  onSaved: (updated: TeacherEssayRow) => void;
}) {
  const [score, setScore] = useState(essay.score === null ? "" : String(essay.score));
  const [comment, setComment] = useState(essay.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState<{ score: number; feedback: string } | null>(
    essay.ai_score !== null && essay.ai_feedback
      ? { score: essay.ai_score, feedback: essay.ai_feedback }
      : null,
  );
  const [aiBusy, setAiBusy] = useState(false);
  const suggest = useServerFn(suggestEssayGrade);

  const askAi = async () => {
    setAiBusy(true);
    const r = await suggest({ data: { attempt_id: essay.attempt_id, qid: essay.qid } }).catch(
      () => ({
        ok: false as const,
        error: "AI ตรวจไม่สำเร็จ",
      }),
    );
    setAiBusy(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setAi({ score: r.score, feedback: r.feedback });
  };

  const save = async () => {
    const n = Number(score);
    if (score === "" || Number.isNaN(n) || n < 0 || n > essay.max_points) {
      toast.error(`ใส่คะแนน 0–${essay.max_points}`);
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("essay_answers")
      .update({ score: n, comment: comment.trim() || null })
      .eq("attempt_id", essay.attempt_id)
      .eq("qid", essay.qid);
    setBusy(false);
    if (error) {
      toast.error("บันทึกไม่สำเร็จ");
      return;
    }
    toast.success("บันทึกคะแนนแล้ว");
    onSaved({ ...essay, score: n, comment: comment.trim() || null });
  };

  return (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            to="/teacher/$studentId"
            params={{ studentId }}
            search={{ level, subject }}
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            {studentName}
          </Link>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">{room}</span>
          {subject && (
            <span
              className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", SUBJ_BADGE[subject])}
            >
              {SUBJECT_NAMES[subject]}
              {level ? ` ${LEVEL_NAMES[level]}` : ""}
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            ข้อ {essay.no} · เต็ม {essay.max_points} คะแนน
            {examLabel ? ` · ${examLabel}` : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {new Date(essay.created_at).toLocaleDateString("th-TH", { dateStyle: "medium" })}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-semibold",
              essay.score === null
                ? "bg-highlight-strong/30 text-foreground"
                : "bg-primary/15 text-primary",
            )}
          >
            {essay.score === null ? "รอตรวจ" : `ให้แล้ว ${essay.score}/${essay.max_points}`}
          </span>
        </div>
      </div>

      <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{essay.prompt}</p>
      <div className="mt-2 whitespace-pre-wrap rounded-xl bg-secondary/60 p-3 text-sm leading-relaxed">
        {essay.answer || <span className="italic text-muted-foreground">(ไม่ได้พิมพ์คำตอบ)</span>}
      </div>

      {ai ? (
        <div className="mt-3 rounded-xl border border-primary/35 bg-primary/5 p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> AI แนะนำ {ai.score}/{essay.max_points}{" "}
            คะแนน
            <span className="text-xs font-normal text-muted-foreground">
              (ร่างเบื้องต้น ครูเป็นผู้ตัดสิน)
            </span>
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{ai.feedback}</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => {
              setScore(String(ai.score));
              setComment(ai.feedback);
            }}
          >
            ใช้คะแนนและความเห็นนี้
          </Button>
        </div>
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          onClick={() => void askAi()}
          disabled={aiBusy}
        >
          <Sparkles className="h-4 w-4" /> {aiBusy ? "AI กำลังตรวจ..." : "ให้ AI ช่วยตรวจร่าง"}
        </Button>
      )}

      <div className="mt-3 flex flex-wrap items-start gap-2">
        <Input
          aria-label="คะแนน"
          inputMode="decimal"
          className="w-28"
          placeholder={`0–${essay.max_points}`}
          value={score}
          onChange={(ev) => setScore(ev.target.value)}
        />
        <Textarea
          aria-label="ความเห็นครู"
          className="min-h-9 flex-1"
          rows={1}
          placeholder="ความเห็นถึงนักเรียน (ไม่บังคับ)"
          value={comment}
          onChange={(ev) => setComment(ev.target.value)}
        />
        <Button onClick={() => void save()} disabled={busy}>
          {busy ? "กำลังบันทึก..." : "บันทึกคะแนน"}
        </Button>
      </div>
    </article>
  );
}
