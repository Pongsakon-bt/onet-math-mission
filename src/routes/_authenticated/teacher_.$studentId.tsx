import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Clock,
  FileDown,
  History,
  PenLine,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { printReport } from "@/lib/print-report";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageShell } from "@/components/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useAccount, fromRow } from "@/lib/session";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { subjectUi } from "@/components/subject-ui";
import { LevelSubjectFilter } from "@/components/teacher/LevelSubjectFilter";
import { TeacherMobileNav, TeacherSidebar, type TeacherTab } from "@/components/teacher/TeacherNav";
import { strandsFor } from "@/data/strands";
import { analyzeSubject, baseTopic } from "@/data/analysis";
import { isPassed, nextTopic, topicSkill } from "@/lib/skill";
import { StatusPill } from "@/components/StatusPill";
import { levelOf, strandScores, type Attempt } from "@/lib/progress";
import { classLabel } from "@/lib/assignments";
import {
  TEACHER_SUBJECTS,
  attemptItemsPct,
  isExamAttemptKind,
  targetLevelForGrade,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";
import { useServerFn } from "@tanstack/react-start";
import { suggestEssayGrade } from "@/lib/insights.functions";
import { PredictionCard } from "@/components/PredictionCard";
import { AnnualResults } from "@/components/AnnualResults";
import { teacherResetPre } from "@/lib/pre-reset.functions";
import { StudentReportPrint } from "@/components/teacher/reports/StudentReportPrint";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/teacher_/$studentId")({
  head: () => {
    const title = "ผลรายคน · แดชบอร์ดโรงเรียน · PRE O-NET";
    const description = "ครูดูผลของนักเรียนรายคน สาระและหัวข้อที่ควรเสริม และตรวจข้อเขียน";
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
  validateSearch: (
    s: Record<string, unknown>,
  ): { level?: string | undefined; subject?: string | undefined } => ({
    level: typeof s["level"] === "string" ? s["level"] : undefined,
    subject: typeof s["subject"] === "string" ? s["subject"] : undefined,
  }),
  component: StudentPage,
});

type StudentProfile = {
  first: string;
  last: string;
  grade: string | null;
  room: string | null;
  active: boolean;
};

type SchoolMeta = {
  amphoe: string | null;
  province: string | null;
  area: string | null;
};

type Essay = {
  attempt_id: string;
  qid: string;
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

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const KIND: Record<Attempt["kind"], string> = {
  diagnostic: "วัดพื้นฐาน",
  retest: "สอบซ้ำ",
  practice: "ฝึก",
  full: "ข้อสอบเต็มชุด",
  drill: "ข้อสอบย่อย",
  pre1: "PRE O-NET ครั้งที่ 1",
  pre2: "PRE O-NET ครั้งที่ 2",
};
const SUBJECT_ACCENT: Record<Subject, string> = {
  math: "bg-subj-math",
  thai: "bg-subj-thai",
  eng: "bg-subj-eng",
  sci: "bg-subj-sci",
};
const levelPillStyle = (l: Level) =>
  l === "p6"
    ? "border border-level-p6-strong/30 bg-level-p6 text-level-p6-strong"
    : "border border-level-m3-strong/30 bg-level-m3 text-level-m3-strong";
const qualityPillTone = (p: number) =>
  p < 50
    ? "bg-destructive/15 text-destructive"
    : p < 75
      ? "bg-highlight-strong/20 text-foreground"
      : "bg-primary/15 text-primary";
const tone = (p: number) =>
  p < 50 ? "bg-destructive" : p < 75 ? "bg-highlight-strong" : "bg-primary";
const scoreToneText = (p: number) =>
  p < 50 ? "text-destructive" : p < 75 ? "text-highlight-strong" : "text-primary";
const formatThaiDate = (ts: number) =>
  new Date(ts).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });

function StudentPage() {
  const { studentId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const rootNavigate = useNavigate();
  const acc = useAccount();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [schoolMeta, setSchoolMeta] = useState<SchoolMeta | null>(null);
  const [schoolPendingEssays, setSchoolPendingEssays] = useState(0);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [resetKind, setResetKind] = useState<"pre1" | "pre2" | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const resetPre = useServerFn(teacherResetPre);

  useEffect(() => {
    if (!acc || acc.role !== "teacher") return;
    (async () => {
      // RLS only returns this student when they are in the teacher's school.
      const [
        { data: p },
        { data: att },
        { data: es },
        { data: sc },
        { data: activeProfs },
        { data: schoolEs },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("first_name, last_name, grade, room, active")
          .eq("id", studentId)
          .maybeSingle(),
        supabase
          .from("attempts")
          .select("id, kind, level, subject, label, at, ms, items")
          .eq("user_id", studentId)
          .order("at", { ascending: true })
          .limit(2000),
        supabase
          .from("essay_answers")
          .select(
            "attempt_id, qid, no, prompt, max_points, answer, score, comment, created_at, ai_score, ai_feedback",
          )
          .eq("user_id", studentId)
          .order("created_at", { ascending: false }),
        supabase
          .from("schools")
          .select("amphoe, province, area")
          .eq("code", acc.school)
          .maybeSingle(),
        supabase.from("profiles").select("id").eq("school_code", acc.school).eq("active", true),
        supabase.from("essay_answers").select("user_id").is("score", null),
      ]);
      setProfile(
        p
          ? {
              first: p.first_name,
              last: p.last_name,
              grade: p.grade ?? null,
              room: p.room ?? null,
              active: p.active ?? true,
            }
          : null,
      );
      setSchoolMeta(
        sc
          ? {
              amphoe: sc.amphoe ?? null,
              province: sc.province ?? null,
              area: sc.area ?? null,
            }
          : null,
      );
      const activeIds = new Set((activeProfs ?? []).map((x) => x.id));
      setSchoolPendingEssays((schoolEs ?? []).filter((e) => activeIds.has(e.user_id)).length);
      setAttempts((att ?? []).map(fromRow));
      setEssays((es ?? []) as Essay[]);
      setLoaded(true);
    })();
  }, [acc, studentId]);

  const fullName = profile ? `${profile.first} ${profile.last}`.trim() : null;

  // Auto-default level to student's target level from grade (or first level with attempts).
  const defaultLevel: Level = useMemo(() => {
    if (profile?.grade) return targetLevelForGrade(profile.grade);
    const firstAttemptLevel = attempts[0]?.level;
    return firstAttemptLevel === "m3" || firstAttemptLevel === "p6" ? firstAttemptLevel : "p6";
  }, [profile?.grade, attempts]);

  const level: Level = search.level === "m3" || search.level === "p6" ? search.level : defaultLevel;

  // Auto-default subject to the first subject with attempts in the selected level (fallback math).
  const defaultSubject: Subject = useMemo(() => {
    for (const s of TEACHER_SUBJECTS) {
      if (attempts.some((a) => a.level === level && a.subject === s)) return s;
    }
    return "math";
  }, [attempts, level]);

  const subject: Subject = (TEACHER_SUBJECTS as readonly string[]).includes(search.subject ?? "")
    ? (search.subject as Subject)
    : defaultSubject;

  const pick = (l: Level, s: Subject) =>
    navigate({ search: { level: l, subject: s }, replace: true });

  // 4-Subject summary cards for the selected level (exam-only metrics for PRE1/Latest/Exam count).
  const subjectCards = useMemo(() => {
    return TEACHER_SUBJECTS.map((s) => {
      const list = attempts.filter((a) => a.level === level && a.subject === s);
      const exams = list.filter((a) => isExamAttemptKind(a.kind));
      const pre1 = [...exams].reverse().find((a) => a.kind === "pre1") ?? null;
      const latest = exams[exams.length - 1] ?? null;
      const pre1Pct = pre1 ? attemptItemsPct(pre1.items) : null;
      const latestPct = latest ? attemptItemsPct(latest.items) : null;
      const delta = pre1Pct !== null && latestPct !== null ? latestPct - pre1Pct : null;
      return {
        subject: s,
        pre1Pct,
        latestPct,
        delta,
        examCount: exams.length,
        practiceCount: list.length - exams.length,
        totalCount: list.length,
        lastExamAt: latest ? latest.at : null,
      };
    });
  }, [attempts, level]);

  const otherLevel: Level = level === "p6" ? "m3" : "p6";
  const otherLevelStats = useMemo(() => {
    const list = attempts.filter((a) => a.level === otherLevel);
    const exams = list.filter((a) => isExamAttemptKind(a.kind));
    const firstSubject = TEACHER_SUBJECTS.find((s) => list.some((a) => a.subject === s)) ?? "math";
    return { total: list.length, exams: exams.length, firstSubject };
  }, [attempts, otherLevel]);

  const levelExamCount = useMemo(
    () => attempts.filter((a) => a.level === level && isExamAttemptKind(a.kind)).length,
    [attempts, level],
  );
  const totalExamCount = useMemo(
    () => attempts.filter((a) => isExamAttemptKind(a.kind)).length,
    [attempts],
  );
  const pendingEssayCount = useMemo(() => essays.filter((e) => e.score === null).length, [essays]);

  // Selected subject detail computations.
  const subjectDetail = useMemo(() => {
    const list = attempts.filter((a) => a.level === level && a.subject === subject);
    // Practice, drills and post-lesson retests must not look like a remaining PRE result.
    const tests = list.filter(
      (a) => a.kind === "pre1" || a.kind === "pre2" || a.kind === "full" || a.kind === "diagnostic",
    );
    const exams = list.filter((a) => isExamAttemptKind(a.kind));
    const pre1 = [...exams].reverse().find((a) => a.kind === "pre1") ?? null;
    const pre2 = [...exams].reverse().find((a) => a.kind === "pre2") ?? null;
    const pre1Pct = pre1 ? attemptItemsPct(pre1.items) : null;
    const pre2Pct = pre2 ? attemptItemsPct(pre2.items) : null;
    const preDelta = pre1Pct !== null && pre2Pct !== null ? pre2Pct - pre1Pct : null;
    const annuals = list.filter((a) => a.kind === "full" && a.id.startsWith("annual:"));
    const drills = list.filter((a) => a.kind === "drill");
    const drillAvgPct = drills.length
      ? Math.round(drills.reduce((s, d) => s + attemptItemsPct(d.items), 0) / drills.length)
      : null;
    const lastExam = exams[exams.length - 1] ?? null;
    const first = tests[0] ? strandScores(tests[0].items) : new Map();
    const latest = new Map<string, { ok: number; n: number; pct: number }>();
    for (const a of tests) {
      for (const [n, v] of strandScores(a.items)) latest.set(n, v);
    }
    const strands = strandsFor(subject)
      .map((n) => {
        const lat = latest.get(n);
        return {
          n,
          first: first.get(n)?.pct as number | undefined,
          latest: lat?.pct,
          ok: lat?.ok,
          total: lat?.n,
        };
      })
      .sort((a, b) => {
        if (a.latest === undefined && b.latest === undefined) return 0;
        if (a.latest === undefined) return 1;
        if (b.latest === undefined) return -1;
        return a.latest - b.latest;
      });
    // Topics answered wrong most often (across every attempt in this subject).
    const t = new Map<string, { ok: number; n: number }>();
    for (const a of list) {
      for (const it of a.items) {
        const key = baseTopic(it.topic.replace(/^[^·]*·\s*/, "").replace(/\s*\(ปี \d+\)$/, ""));
        const v = t.get(key) ?? { ok: 0, n: 0 };
        v.n++;
        if (it.correct) v.ok++;
        t.set(key, v);
      }
    }
    const weak = [...t]
      .map(([topic, v]) => ({ topic, ...v, pct: Math.round((v.ok / v.n) * 100) }))
      .filter((x) => x.pct < 60)
      .sort((a, b) => a.pct - b.pct || b.n - a.n)
      .slice(0, 8);
    const topics = analyzeSubject(level, subject).topics.map((tp) => ({
      topic: tp.topic,
      years: tp.years,
      skill: topicSkill(attempts, level, subject, tp.topic).skill,
    }));
    const passed = topics.filter((x) => isPassed(x.skill));
    const stuck = topics
      .filter((x) => x.skill !== null && !isPassed(x.skill))
      .sort((a, b) => a.skill! - b.skill!);
    const next = nextTopic(topics);
    return {
      list,
      tests,
      exams,
      pre1,
      pre2,
      pre1Pct,
      pre2Pct,
      preDelta,
      annuals,
      drills,
      drillAvgPct,
      lastExam,
      strands,
      weak,
      topics,
      passed,
      stuck,
      next,
    };
  }, [attempts, level, subject]);

  const attemptById = useMemo(() => new Map(attempts.map((a) => [a.id, a])), [attempts]);

  const confirmReset = async () => {
    if (!resetKind || resetBusy) return;
    setResetBusy(true);
    const response = await resetPre({
      data: { studentId, level, subject, kind: resetKind },
    }).catch(() => ({ ok: false as const, error: "รีเซ็ตไม่สำเร็จ กรุณาลองใหม่" }));
    setResetBusy(false);
    if (!response.ok) {
      toast.error(response.error);
      return;
    }
    const removed = new Set(
      attempts
        .filter((a) => a.level === level && a.subject === subject && a.kind === resetKind)
        .map((a) => a.id),
    );
    setAttempts((list) => list.filter((a) => !removed.has(a.id)));
    setEssays((list) => list.filter((e) => !removed.has(e.attempt_id)));
    setResetKind(null);
    toast.success("รีเซ็ตแล้ว ให้นักเรียนเปิดหน้า PRE O-NET ใหม่เพื่อเริ่มสอบอีกครั้ง");
  };

  const goToModule = (tab: TeacherTab) => {
    void rootNavigate({ to: "/teacher", search: { tab } });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    void rootNavigate({ to: "/login", replace: true });
  };

  if (acc === undefined) {
    return (
      <PageShell title="แดชบอร์ดโรงเรียน">
        <div className="flex flex-1 items-center justify-center text-muted-foreground">
          กำลังโหลด...
        </div>
      </PageShell>
    );
  }
  if (!acc || acc.role !== "teacher") {
    return (
      <PageShell title="แดชบอร์ดโรงเรียน">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p>หน้านี้สำหรับครู กรุณาเข้าสู่ระบบด้วยบัญชีครู</p>
          <Button asChild>
            <Link to="/login">เข้าสู่ระบบ</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const otherSubjectsInLevel = subjectCards.filter(
    (c) => c.subject !== subject && c.totalCount > 0,
  );
  const teacherName = `${acc.first} ${acc.last}`.trim();

  return (
    <PageShell title="แดชบอร์ดโรงเรียน" sub={`โรงเรียน${acc.schoolName}`}>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <TeacherSidebar
          activeTab="students"
          onSelect={goToModule}
          pendingEssays={schoolPendingEssays}
          teacherName={teacherName}
          schoolName={acc.schoolName}
          onSignOut={() => void signOut()}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <TeacherMobileNav
            activeTab="students"
            onSelect={goToModule}
            pendingEssays={schoolPendingEssays}
            onSignOut={() => void signOut()}
          />
          <main className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-5xl space-y-5 px-3 py-4 sm:px-4 sm:py-6">
              <Button variant="ghost" size="sm" asChild className="no-print">
                <Link to="/teacher" search={{ tab: "students" }}>
                  <ArrowLeft /> กลับแดชบอร์ดโรงเรียน
                </Link>
              </Button>

              {loaded && !profile ? (
                <p>ไม่พบนักเรียนคนนี้ในโรงเรียนของคุณ</p>
              ) : (
                <>
                  {/* Student header + level selector + PDF button */}
                  <div className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-muted-foreground">นักเรียน</span>
                          {profile && (
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                                profile.grade
                                  ? levelPillStyle(targetLevelForGrade(profile.grade))
                                  : "bg-secondary text-foreground",
                              )}
                            >
                              {classLabel(profile.grade, profile.room)}
                            </span>
                          )}
                          {profile && !profile.active && (
                            <span className="rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-semibold text-destructive">
                              ปิดใช้งาน
                            </span>
                          )}
                        </div>
                        <h1 className="mt-0.5 font-display text-2xl sm:text-3xl">
                          {fullName ?? "..."}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                          โรงเรียน{acc.schoolName} · ระดับ {LEVEL_NAMES[level]} สอบ {levelExamCount}{" "}
                          ครั้ง (รวมทั้งหมด {totalExamCount} ครั้งสอบ / {attempts.length} ครั้งรวมฝึก) ·
                          ข้อเขียนรอตรวจ {pendingEssayCount} ข้อ
                        </p>
                      </div>

                      <Button
                        size="sm"
                        className="no-print shrink-0"
                        disabled={!profile}
                        onClick={() =>
                          printReport("student", `รายงาน ${fullName ?? ""} ${LEVEL_NAMES[level]}`)
                        }
                      >
                        <FileDown /> PDF รายบุคคล (ครบ 4 วิชา)
                      </Button>
                    </div>

                    {/* Separated Blue ป.6 / Orange ม.3 + 4-Subject Filter */}
                    <LevelSubjectFilter
                      className="no-print mt-4 border-t border-border pt-3.5"
                      level={level}
                      onChangeLevel={(l) => {
                        const hasCurrent = attempts.some(
                          (a) => a.level === l && a.subject === subject,
                        );
                        const nextSubj = hasCurrent
                          ? subject
                          : (TEACHER_SUBJECTS.find((s) =>
                              attempts.some((a) => a.level === l && a.subject === s),
                            ) ?? subject);
                        pick(l, nextSubj);
                      }}
                      subject={subject}
                      onChangeSubject={(s) => pick(level, s)}
                      levelExtra={
                        otherLevelStats.total > 0 ? (
                          <button
                            type="button"
                            onClick={() => pick(otherLevel, otherLevelStats.firstSubject)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90",
                              levelPillStyle(otherLevel),
                            )}
                          >
                            <span>
                              มีผลในระดับ {LEVEL_NAMES[otherLevel]} อีก{" "}
                              {otherLevelStats.exams > 0
                                ? `สอบ ${otherLevelStats.exams} ครั้ง`
                                : `ฝึก ${otherLevelStats.total} ครั้ง`}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        ) : undefined
                      }
                    />
                  </div>

                  {/* 4-Subject Summary Card Strip (clickable to switch subject) */}
                  <section aria-label="สรุปผล 4 วิชา" className="no-print">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-muted-foreground">
                        สรุป 4 วิชา ·{" "}
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                            levelPillStyle(level),
                          )}
                        >
                          ระดับ {LEVEL_NAMES[level]}
                        </span>{" "}
                        (คลิกเพื่อดูรายละเอียดแต่ละวิชา)
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {subjectCards.map((c) => {
                        const active = c.subject === subject;
                        const ui = subjectUi(c.subject);
                        const SubjectIcon = ui.icon;
                        return (
                          <button
                            key={c.subject}
                            type="button"
                            onClick={() => pick(level, c.subject)}
                            style={{
                              backgroundColor: `color-mix(in oklab, var(--subj-${c.subject}) ${active ? "12%" : "7%"}, var(--card))`,
                              borderColor: active ? `var(--subj-${c.subject})` : undefined,
                            }}
                            className={cn(
                              "group relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all",
                              active
                                ? "shadow-paper ring-2 ring-offset-1 ring-offset-background"
                                : "border-border hover:border-foreground/30",
                            )}
                          >
                            <div
                              className={cn(
                                "absolute inset-x-0 top-0 h-1",
                                SUBJECT_ACCENT[c.subject],
                              )}
                            />
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 font-display text-base font-semibold">
                                <SubjectIcon className={cn("h-4 w-4 shrink-0", ui.text)} />
                                {SUBJECT_NAMES[c.subject]}
                              </span>
                              {active && (
                                <span
                                  className={cn(
                                    "rounded-full px-2 py-0.5 text-[10px] font-semibold text-white",
                                    SUBJECT_ACCENT[c.subject],
                                  )}
                                >
                                  กำลังดู
                                </span>
                              )}
                            </div>

                            <div className="mt-2.5 grid grid-cols-2 gap-2 border-y border-border/70 py-2">
                              <div>
                                <p className="text-[11px] text-muted-foreground">PRE ครั้งที่ 1</p>
                                <p
                                  className={cn(
                                    "font-display text-lg font-bold",
                                    c.pre1Pct === null
                                      ? "text-sm font-normal text-muted-foreground"
                                      : scoreToneText(c.pre1Pct),
                                  )}
                                >
                                  {c.pre1Pct !== null ? `${c.pre1Pct}%` : "ยังไม่สอบ"}
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] text-muted-foreground">ล่าสุด</p>
                                <p
                                  className={cn(
                                    "font-display text-lg font-bold",
                                    c.latestPct === null
                                      ? "text-sm font-normal text-muted-foreground"
                                      : scoreToneText(c.latestPct),
                                  )}
                                >
                                  {c.latestPct !== null ? (
                                    <>
                                      {c.latestPct}%
                                      {c.delta !== null && c.delta !== 0 && (
                                        <span
                                          className={cn(
                                            "ml-1 text-xs font-semibold",
                                            c.delta > 0 ? "text-success" : "text-destructive",
                                          )}
                                        >
                                          {c.delta > 0 ? `+${c.delta}` : c.delta}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    "–"
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                              <span>
                                สอบ {c.examCount} ครั้ง
                                {c.practiceCount > 0 ? ` · ฝึก ${c.practiceCount}` : ""}
                              </span>
                              <span className="truncate">
                                {c.lastExamAt ? formatThaiDate(c.lastExamAt) : "ยังไม่เคยสอบ"}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Part 1 & 4: PRE O-NET ครั้งที่ 1 (Pre-test) & ครั้งที่ 2 (Post-test) */}
                  <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                      <div>
                        <p className="text-xs font-semibold text-primary">
                          ส่วนที่ 1 และ 4 · การวัดผลก่อน–หลังเรียน (Pre-test / Post-test)
                        </p>
                        <h2 className="mt-0.5 flex items-center gap-2 font-display text-xl">
                          <ClipboardCheck className="h-5 w-5 text-primary" />
                          PRE O-NET ครั้งที่ 1 & 2 · {SUBJECT_NAMES[subject]} {LEVEL_NAMES[level]}
                        </h2>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {subjectDetail.lastExam
                              ? `สอบล่าสุด: ${formatThaiDate(subjectDetail.lastExam.at)}`
                              : "ยังไม่เคยสอบวิชานี้"}
                          </span>
                          <span>สอบจริง {subjectDetail.exams.length} ครั้ง</span>
                          {subjectDetail.drills.length > 0 && (
                            <span>ข้อสอบย่อย 20 ข้อ {subjectDetail.drills.length} ครั้ง</span>
                          )}
                        </p>
                      </div>

                      {loaded && profile && (
                        <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-destructive/50 bg-destructive/10 font-semibold text-destructive hover:bg-destructive hover:text-destructive-foreground"
                            onClick={() => setResetKind("pre1")}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> รีเซ็ต PRE ครั้งที่ 1
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-destructive/50 bg-destructive/10 font-semibold text-destructive hover:bg-destructive hover:text-destructive-foreground"
                            onClick={() => setResetKind("pre2")}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> รีเซ็ต PRE ครั้งที่ 2
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Hero Spotlight: PRE 1 (Pre-test) vs PRE 2 (Post-test) side-by-side */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border-2 border-primary/25 bg-primary/5 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">
                            1. PRE O-NET ครั้งที่ 1 (Pre-test)
                          </span>
                          {subjectDetail.pre1Pct !== null && (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-xs font-semibold",
                                qualityPillTone(subjectDetail.pre1Pct),
                              )}
                            >
                              {levelOf(subjectDetail.pre1Pct)}
                            </span>
                          )}
                        </div>
                        {subjectDetail.pre1 && subjectDetail.pre1Pct !== null ? (
                          <div className="mt-2 flex items-baseline justify-between gap-2">
                            <p
                              className={cn(
                                "font-display text-3xl font-bold",
                                scoreToneText(subjectDetail.pre1Pct),
                              )}
                            >
                              {subjectDetail.pre1Pct}%
                            </p>
                            <div className="text-right text-xs text-muted-foreground">
                              <p>
                                ถูก {subjectDetail.pre1.items.filter((i) => i.correct).length}/
                                {subjectDetail.pre1.items.length} ข้อ
                              </p>
                              <p>{formatThaiDate(subjectDetail.pre1.at)}</p>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-2 text-sm text-muted-foreground">
                            ยังไม่สอบ PRE O-NET ครั้งที่ 1
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border-2 border-success/30 bg-success/5 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 text-xs font-semibold text-success">
                            <TrendingUp className="h-3.5 w-3.5" />
                            4. PRE O-NET ครั้งที่ 2 (Post-test)
                          </span>
                          {subjectDetail.pre2Pct !== null && (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-xs font-semibold",
                                qualityPillTone(subjectDetail.pre2Pct),
                              )}
                            >
                              {levelOf(subjectDetail.pre2Pct)}
                            </span>
                          )}
                        </div>
                        {subjectDetail.pre2 && subjectDetail.pre2Pct !== null ? (
                          <div className="mt-2 flex items-baseline justify-between gap-2">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <p
                                className={cn(
                                  "font-display text-3xl font-bold",
                                  scoreToneText(subjectDetail.pre2Pct),
                                )}
                              >
                                {subjectDetail.pre2Pct}%
                              </p>
                              {subjectDetail.preDelta !== null && (
                                <span
                                  className={cn(
                                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                                    subjectDetail.preDelta > 0
                                      ? "bg-success/15 text-success"
                                      : subjectDetail.preDelta < 0
                                        ? "bg-destructive/15 text-destructive"
                                        : "bg-secondary text-muted-foreground",
                                  )}
                                >
                                  {subjectDetail.preDelta > 0
                                    ? `พัฒนาการ +${subjectDetail.preDelta}%`
                                    : subjectDetail.preDelta < 0
                                      ? `เปลี่ยนแปลง ${subjectDetail.preDelta}%`
                                      : "เท่าเดิม (0%)"}
                                </span>
                              )}
                            </div>
                            <div className="text-right text-xs text-muted-foreground">
                              <p>
                                ถูก {subjectDetail.pre2.items.filter((i) => i.correct).length}/
                                {subjectDetail.pre2.items.length} ข้อ
                              </p>
                              <p>{formatThaiDate(subjectDetail.pre2.at)}</p>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-2 text-sm text-muted-foreground">
                            ยังไม่สอบ PRE O-NET ครั้งที่ 2
                          </p>
                        )}
                      </div>
                    </div>

                    {subjectDetail.list.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-5 text-center">
                        <p className="font-semibold">
                          นักเรียนยังไม่ได้ทำแบบทดสอบวิชา{SUBJECT_NAMES[subject]} ระดับ{" "}
                          {LEVEL_NAMES[level]}
                        </p>
                        {otherSubjectsInLevel.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              วิชาที่มีผลในระดับ {LEVEL_NAMES[level]}:
                            </span>
                            {otherSubjectsInLevel.map((c) => (
                              <Button
                                key={c.subject}
                                size="sm"
                                variant="outline"
                                onClick={() => pick(level, c.subject)}
                              >
                                {SUBJECT_NAMES[c.subject]} (สอบ {c.examCount} ครั้ง)
                              </Button>
                            ))}
                          </div>
                        )}
                        {otherLevelStats.total > 0 && (
                          <div className="mt-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => pick(otherLevel, otherLevelStats.firstSubject)}
                            >
                              ไปดูผลระดับ {LEVEL_NAMES[otherLevel]} ({otherLevelStats.total} ครั้ง)
                              <ArrowRight className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <PredictionCard
                          level={level}
                          subject={subject}
                          attempts={attempts}
                          studentId={studentId}
                        />

                        {subjectDetail.tests.length > 0 ? (
                          <div>
                            <p className="text-sm font-semibold">
                              {subjectDetail.tests.length >= 2
                                ? "คะแนนแยกตามสาระการเรียนรู้ (ครั้งแรก → ล่าสุด · เรียงจากจุดที่ควรเสริม)"
                                : "คะแนนแยกตามสาระการเรียนรู้ (เรียงจากจุดที่ควรเสริม)"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              คำนวณจาก PRE O-NET และข้อสอบเต็มชุด ไม่รวมการฝึก
                            </p>
                            <div className="mt-3 space-y-2.5">
                              {subjectDetail.strands.map((s) => {
                                const hasMulti =
                                  subjectDetail.tests.length >= 2 &&
                                  s.first !== undefined &&
                                  s.latest !== undefined;
                                const diff = hasMulti ? s.latest! - s.first! : 0;
                                const badgeTone =
                                  s.latest === undefined
                                    ? ""
                                    : s.latest < 50
                                      ? "bg-destructive/15 text-destructive"
                                      : s.latest < 75
                                        ? "bg-highlight-strong/20 text-foreground"
                                        : "bg-primary/15 text-primary";
                                return (
                                  <div
                                    key={s.n}
                                    className="rounded-xl border border-border/70 bg-secondary/25 px-3.5 py-2.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                      <span className="font-semibold">{s.n}</span>
                                      {s.latest === undefined ? (
                                        <span className="text-xs text-muted-foreground">
                                          ยังไม่มีข้อมูล
                                        </span>
                                      ) : (
                                        <div className="flex flex-wrap items-center gap-2">
                                          {s.ok !== undefined && s.total !== undefined && (
                                            <span className="text-xs text-muted-foreground">
                                              (ถูก {s.ok}/{s.total} ข้อ)
                                            </span>
                                          )}
                                          {hasMulti ? (
                                            <span className="text-sm">
                                              <span className="text-muted-foreground">
                                                ครั้งแรก {s.first}% →{" "}
                                              </span>
                                              <b className={scoreToneText(s.latest)}>
                                                ล่าสุด {s.latest}%
                                              </b>
                                              {diff !== 0 && (
                                                <span
                                                  className={cn(
                                                    "ml-1 text-xs font-semibold",
                                                    diff > 0 ? "text-success" : "text-destructive",
                                                  )}
                                                >
                                                  ({diff > 0 ? `+${diff}%` : `${diff}%`})
                                                </span>
                                              )}
                                            </span>
                                          ) : (
                                            <b className={cn("text-sm", scoreToneText(s.latest))}>
                                              {s.latest}%
                                            </b>
                                          )}
                                          <span
                                            className={cn(
                                              "rounded-full px-2 py-0.5 text-xs font-semibold",
                                              badgeTone,
                                            )}
                                          >
                                            {levelOf(s.latest)}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                    <div className="mt-2 h-2.5 rounded-full bg-secondary">
                                      <div
                                        className={cn("h-2.5 rounded-full", tone(s.latest ?? 0))}
                                        style={{
                                          width: `${s.latest === undefined ? 0 : Math.max(s.latest, 2)}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-border bg-secondary/50 p-4">
                            <p className="font-semibold">ไม่มีผล PRE O-NET หรือข้อสอบเต็มชุดในวิชานี้</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              ผล PRE ที่ครูรีเซ็ตถูกนำออกแล้ว ด้านล่างเป็นเฉพาะผลฝึกและสอบซ้ำเดิมที่ไม่ได้ลบ
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  {/* Part 2: ข้อสอบ 4 ปีย้อนหลัง (จับเวลา) */}
                  <section className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground">ส่วนที่ 2</p>
                        <h2 className="flex items-center gap-2 font-display text-xl">
                          <Clock className="h-5 w-5 text-primary" />
                          ข้อสอบ 4 ปีย้อนหลัง (จับเวลา) · {SUBJECT_NAMES[subject]} {LEVEL_NAMES[level]}
                        </h2>
                      </div>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
                        {subjectDetail.annuals.length > 0
                          ? `สอบแล้ว ${subjectDetail.annuals.length} รอบ`
                          : "ยังไม่เคยสอบจับเวลา"}
                      </span>
                    </div>
                    {subjectDetail.annuals.length > 0 ? (
                      <AnnualResults attempts={attempts} level={level} subject={subject} teacher />
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        นักเรียนยังไม่เคยทำข้อสอบจริงรายปีแบบจับเวลาในวิชานี้
                      </p>
                    )}
                  </section>

                  {/* Part 3: ข้อสอบย่อย 20 ข้อ (ทักษะรายเรื่อง) */}
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground">ส่วนที่ 3</p>
                        <h2 className="flex items-center gap-2 font-display text-xl">
                          <BookOpen className="h-5 w-5 text-primary" />
                          ข้อสอบย่อย 20 ข้อ (ทักษะรายเรื่อง) · {SUBJECT_NAMES[subject]}{" "}
                          {LEVEL_NAMES[level]}
                        </h2>
                      </div>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
                        {subjectDetail.drills.length > 0
                          ? `ฝึกแล้ว ${subjectDetail.drills.length} ครั้ง · เฉลี่ย ${subjectDetail.drillAvgPct}%`
                          : "ยังไม่ได้ฝึกข้อสอบย่อย"}
                      </span>
                    </div>

                    {subjectDetail.list.length === 0 ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        ยังไม่มีข้อมูลทักษะรายเรื่องในวิชานี้
                      </p>
                    ) : (
                      <>
                        <div className="mt-3 rounded-xl bg-secondary/60 p-3.5">
                          <p className="text-sm font-semibold">
                            ผ่านแล้ว {subjectDetail.passed.length}/{subjectDetail.topics.length} เรื่อง{" "}
                            <span className="font-normal text-muted-foreground">(สกิล ≥ 75)</span>
                          </p>
                          <div className="mt-1.5 h-2 rounded-full bg-card">
                            <div
                              className="h-2 rounded-full bg-primary"
                              style={{
                                width: `${
                                  (subjectDetail.passed.length /
                                    Math.max(1, subjectDetail.topics.length)) *
                                  100
                                }%`,
                              }}
                            />
                          </div>
                          {subjectDetail.stuck.length > 0 && (
                            <>
                              <p className="mt-3 text-sm font-semibold">
                                ยังติดอยู่ ({subjectDetail.stuck.length} เรื่อง)
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {subjectDetail.stuck.map((x) => (
                                  <span
                                    key={x.topic}
                                    className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 text-xs"
                                  >
                                    {x.topic} · {x.skill} <StatusPill skill={x.skill} />
                                  </span>
                                ))}
                              </div>
                            </>
                          )}
                          {subjectDetail.next && (
                            <p className="mt-3 text-xs text-muted-foreground">
                              เรื่องถัดไปที่ควรติว: <b>{subjectDetail.next.topic}</b>
                            </p>
                          )}
                        </div>

                        {subjectDetail.weak.length > 0 && (
                          <div className="mt-4">
                            <p className="text-sm font-semibold">
                              หัวข้อที่ควรเสริม (ความถูกต้องต่ำกว่า 60%)
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {subjectDetail.weak.map((w) => (
                                <span
                                  key={w.topic}
                                  className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive"
                                >
                                  {w.topic} · ถูก {w.ok}/{w.n} ({w.pct}%)
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  {/* Full Attempt History for this subject */}
                  {subjectDetail.list.length > 0 && (
                    <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="flex items-center gap-2 font-display text-xl">
                          <History className="h-5 w-5 text-primary" />
                          ประวัติทั้งหมดในวิชานี้
                        </h2>
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                          {subjectDetail.list.length} รายการ
                        </span>
                      </div>
                      <div className="mt-3 divide-y divide-border text-sm">
                        {[...subjectDetail.list].reverse().map((a) => (
                          <div key={a.id} className="flex items-center gap-3 py-2">
                            <span className="w-32 shrink-0 rounded-full bg-secondary px-2 py-0.5 text-center text-xs">
                              {KIND[a.kind]}
                            </span>
                            <span className="min-w-0 flex-1 truncate">{a.label}</span>
                            <span className="shrink-0 font-semibold">
                              {attemptItemsPct(a.items)}%
                            </span>
                            <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                              {a.ms ? `${Math.round(a.ms / 60000)} นาที · ` : ""}
                              {new Date(a.at).toLocaleDateString("th-TH")}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Section 4: Essay Answers for this student */}
                  <section className="no-print rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="flex items-center gap-2 font-display text-xl">
                        <PenLine className="h-5 w-5 text-primary" /> ตรวจข้อเขียนของนักเรียน
                      </h2>
                      {essays.length > 0 && (
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            pendingEssayCount > 0
                              ? "bg-highlight text-foreground"
                              : "bg-secondary text-muted-foreground",
                          )}
                        >
                          {pendingEssayCount > 0
                            ? `รอตรวจ ${pendingEssayCount} / ${essays.length} ข้อ`
                            : `ตรวจครบแล้ว ${essays.length} ข้อ`}
                        </span>
                      )}
                    </div>
                    {essays.length === 0 ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        นักเรียนยังไม่มีคำตอบข้อเขียนที่ส่งเข้ามา
                      </p>
                    ) : (
                      <div className="mt-3 space-y-4">
                        {essays.map((e) => {
                          const att = attemptById.get(e.attempt_id);
                          const contextLabel = att
                            ? `${SUBJECT_NAMES[att.subject]} ${LEVEL_NAMES[att.level]} · ${KIND[att.kind]}`
                            : null;
                          return (
                            <EssayCard
                              key={e.attempt_id + e.qid}
                              e={e}
                              contextLabel={contextLabel}
                              onSaved={(n) =>
                                setEssays((l) =>
                                  l.map((x) =>
                                    x.attempt_id === n.attempt_id && x.qid === n.qid ? n : x,
                                  ),
                                )
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Reset PRE confirmation dialog */}
                  <AlertDialog
                    open={resetKind !== null}
                    onOpenChange={(open) => {
                      if (!open && !resetBusy) setResetKind(null);
                    }}
                  >
                    <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
                      <AlertDialogHeader>
                        <AlertDialogTitle>
                          รีเซ็ตการสอบ {resetKind === "pre1" ? "ครั้งที่ 1" : "ครั้งที่ 2"}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          ลบผล PRE และคำตอบรอบที่เลือกของ {fullName} วิชา{SUBJECT_NAMES[subject]}{" "}
                          {LEVEL_NAMES[level]} เพื่อให้เริ่มสอบใหม่ ผลวิชาอื่นและข้อฝึกจะไม่ถูกลบ ให้นักเรียนเปิดหน้า
                          PRE O-NET ใหม่หลังรีเซ็ต
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel disabled={resetBusy}>ยกเลิก</AlertDialogCancel>
                        <AlertDialogAction
                          disabled={resetBusy}
                          onClick={(event) => {
                            event.preventDefault();
                            void confirmReset();
                          }}
                        >
                          {resetBusy ? "กำลังรีเซ็ต..." : "ยืนยันรีเซ็ต"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  {/* Print-only A4 4-subject Student Report */}
                  {profile && (
                    <StudentReportPrint
                      student={{
                        id: studentId,
                        first: profile.first,
                        last: profile.last,
                        grade: profile.grade,
                        room: profile.room,
                      }}
                      school={{
                        code: acc.school,
                        name: acc.schoolName,
                        amphoe: schoolMeta?.amphoe ?? null,
                        province: schoolMeta?.province ?? null,
                        area: schoolMeta?.area ?? null,
                      }}
                      level={level}
                      attempts={attempts}
                      essays={essays}
                      teacherName={teacherName}
                    />
                  )}
                </>
              )}
            </div>
          </main>
        </div>
      </div>
    </PageShell>
  );
}

function EssayCard({
  e,
  contextLabel,
  onSaved,
}: {
  e: Essay;
  contextLabel: string | null;
  onSaved: (e: Essay) => void;
}) {
  const [score, setScore] = useState(e.score === null ? "" : String(e.score));
  const [comment, setComment] = useState(e.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState<{ score: number; feedback: string } | null>(
    e.ai_score !== null && e.ai_feedback ? { score: e.ai_score, feedback: e.ai_feedback } : null,
  );
  const [aiBusy, setAiBusy] = useState(false);
  const suggest = useServerFn(suggestEssayGrade);
  const askAi = async () => {
    setAiBusy(true);
    const r = await suggest({ data: { attempt_id: e.attempt_id, qid: e.qid } }).catch(() => ({
      ok: false as const,
      error: "AI ตรวจไม่สำเร็จ",
    }));
    setAiBusy(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setAi({ score: r.score, feedback: r.feedback });
  };
  const save = async () => {
    const n = Number(score);
    if (score === "" || Number.isNaN(n) || n < 0 || n > e.max_points) {
      toast.error(`ใส่คะแนน 0–${e.max_points}`);
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("essay_answers")
      .update({ score: n, comment: comment.trim() || null })
      .eq("attempt_id", e.attempt_id)
      .eq("qid", e.qid);
    setBusy(false);
    if (error) {
      toast.error("บันทึกไม่สำเร็จ");
      return;
    }
    toast.success("บันทึกคะแนนแล้ว");
    onSaved({ ...e, score: n, comment: comment.trim() || null });
  };
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">
            ข้อ {e.no} · เต็ม {e.max_points} คะแนน
          </span>
          {contextLabel && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
              {contextLabel}
            </span>
          )}
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-semibold",
            e.score === null ? "bg-highlight text-foreground" : "bg-secondary",
          )}
        >
          {e.score === null ? "รอตรวจ" : `ให้แล้ว ${e.score} คะแนน`}
        </span>
      </div>
      <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{e.prompt}</p>
      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-secondary/60 p-3">{e.answer}</p>
      {ai ? (
        <div className="mt-2 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> AI แนะนำ {ai.score}/{e.max_points} คะแนน{" "}
            <span className="text-xs font-normal text-muted-foreground">
              (ร่างเบื้องต้น ครูเป็นผู้ตัดสิน)
            </span>
          </p>
          <p className="mt-1 whitespace-pre-wrap">{ai.feedback}</p>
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
        <Button size="sm" variant="outline" className="mt-2" onClick={askAi} disabled={aiBusy}>
          <Sparkles /> {aiBusy ? "AI กำลังตรวจ..." : "ให้ AI ช่วยตรวจร่าง"}
        </Button>
      )}
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <Input
          aria-label="คะแนน"
          inputMode="decimal"
          className="w-24"
          placeholder={`0–${e.max_points}`}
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
        <Button onClick={save} disabled={busy}>
          บันทึก
        </Button>
      </div>
    </div>
  );
}
