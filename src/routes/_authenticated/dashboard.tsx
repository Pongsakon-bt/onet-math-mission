import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Compass,
  GraduationCap,
  History,
  LayoutGrid,
  Library,
  PenLine,
  RefreshCw,
  School,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { classLabel } from "@/lib/assignments";
import { subjectUi, subjectVars } from "@/components/subject-ui";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { PageShell } from "@/components/PageShell";
import { TutorChecklist } from "@/components/TutorChecklist";
import { LearningLinks } from "@/components/LearningLinks";
import { FourSubjectRadar } from "@/components/LevelOverview";
import { PredictionCard } from "@/components/PredictionCard";
import { AnnualResults } from "@/components/AnnualResults";
import { analyzeSubject } from "@/data/analysis";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { strandsFor } from "@/data/strands";
import { loadAttempts, loadStudied, strandScores, levelOf, type Attempt } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { syncMyAttempts, uploadLocalAttempts, useAccount } from "@/lib/session";
import { supabase } from "@/integrations/supabase/client";
import { hasFullContentAccess } from "@/lib/access";
import { effectiveEssayScore } from "@/lib/essay-grade";
import { annualRounds } from "@/lib/annual-results";
import { targetLevelForGrade } from "@/lib/teacher-stats";
import {
  STUDENT_SUBJECTS,
  attemptQuestionPct,
  computeNextStudentMission,
  computeStudentSubjectSummaries,
  isStudentExamAttempt,
} from "@/lib/student-dashboard";

type DashboardTab = "overview" | "practice" | "history";

const LEVELS: readonly Level[] = ["p6", "m3"];
const TABS: readonly DashboardTab[] = ["overview", "practice", "history"];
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

const LEVEL_META: Record<
  Level,
  { short: string; full: string; activeBg: string; idleCls: string }
> = {
  p6: {
    short: "ป.6",
    full: "ประถมศึกษาปีที่ 6",
    activeBg: "var(--level-p6-strong)",
    idleCls: "border-level-p6-strong/35 bg-level-p6/70 text-level-p6-strong hover:bg-level-p6",
  },
  m3: {
    short: "ม.3",
    full: "มัธยมศึกษาปีที่ 3",
    activeBg: "var(--nav-active)",
    idleCls: "border-level-m3-strong/40 bg-level-m3/70 text-level-m3-strong hover:bg-level-m3",
  },
};

const SUBJ_VAR: Record<Subject, string> = {
  math: "var(--subj-math)",
  thai: "var(--subj-thai)",
  eng: "var(--subj-eng)",
  sci: "var(--subj-sci)",
};

const SUBJ_PILL_ACTIVE: Record<Subject, string> = {
  math: "border-subj-math bg-subj-math text-white shadow-sm",
  thai: "border-subj-thai bg-subj-thai text-white shadow-sm",
  eng: "border-subj-eng bg-subj-eng text-white shadow-sm",
  sci: "border-subj-sci bg-subj-sci text-white shadow-sm",
};

const strandBarTone = (p: number) =>
  p < 50 ? "bg-destructive" : p < 75 ? "bg-highlight-strong" : "bg-primary";

type StudentEssayRow = {
  attempt_id: string;
  qid: string;
  no: string;
  prompt: string;
  max_points: number;
  score: number | null;
  comment: string | null;
  ai_score: number | null;
  ai_feedback: string | null;
};

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (
    s: Record<string, unknown>,
  ): {
    level?: Level | undefined;
    subject?: Subject | undefined;
    tab?: DashboardTab | undefined;
  } => ({
    level: LEVELS.includes(s["level"] as Level) ? (s["level"] as Level) : undefined,
    subject: STUDENT_SUBJECTS.includes(s["subject"] as Subject)
      ? (s["subject"] as Subject)
      : undefined,
    tab: TABS.includes(s["tab"] as DashboardTab) ? (s["tab"] as DashboardTab) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "แดชบอร์ดของฉัน · PRE O-NET" },
      { name: "description", content: "ดูความรู้พื้นฐานแต่ละสาระ พัฒนาการ และเรื่องที่ควรเรียนต่อ" },
      { property: "og:title", content: "แดชบอร์ดของฉัน · PRE O-NET" },
      { property: "og:description", content: "วิเคราะห์ความรู้รายสาระและพัฒนาการของนักเรียน" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const search = Route.useSearch();
  const account = useAccount();
  const myGradeLevel: Level | null = account?.grade ? targetLevelForGrade(account.grade) : null;
  const level: Level = search.level ?? myGradeLevel ?? "p6";
  const subject: Subject = search.subject ?? "math";
  const tab: DashboardTab = search.tab ?? "overview";

  const [all, setAll] = useState<Attempt[] | null>(null);
  const [studied, setStudied] = useState<string[]>([]);
  const [synced, setSynced] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [essays, setEssays] = useState<StudentEssayRow[]>([]);
  const [showLinks, setShowLinks] = useState(false);

  useEffect(() => {
    let alive = true;
    setAll(loadAttempts());
    setStudied(loadStudied());
    // Auto-upload any offline local attempts, then pull latest across devices.
    void uploadLocalAttempts()
      .catch(() => {})
      .finally(() => {
        void syncMyAttempts()
          .then((list) => {
            if (!alive) return;
            if (list) {
              setAll(list);
              setSynced(true);
            }
          })
          .catch(() => {});
      });
    void supabase
      .from("essay_answers")
      .select("attempt_id, qid, no, prompt, max_points, score, comment, ai_score, ai_feedback")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (alive) setEssays(data ?? []);
      });
    return () => {
      alive = false;
    };
  }, []);

  const manualSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await uploadLocalAttempts();
      const list = await syncMyAttempts();
      if (list) setAll(list);
      setSynced(true);
      toast.success("ซิงก์ผลสอบแล้ว");
    } catch {
      toast.error("ซิงก์ไม่สำเร็จ กรุณาตรวจการเชื่อมต่อ");
    } finally {
      setSyncing(false);
    }
  };

  const attempts = useMemo(() => all ?? [], [all]);
  const summaries = useMemo(
    () => computeStudentSubjectSummaries(attempts, level),
    [attempts, level],
  );
  const mission = useMemo(() => computeNextStudentMission(attempts, level), [attempts, level]);
  const missionUi = subjectUi(mission.subject);
  const MissionIcon = missionUi.icon;
  const missionDrillIndex = useMemo(() => {
    if (mission.kind !== "drill" || !mission.topic) return -1;
    return analyzeSubject(level, mission.subject).topics.findIndex(
      (x) => x.topic === mission.topic,
    );
  }, [level, mission.kind, mission.subject, mission.topic]);

  // Active subject data (exam-only for scores & progression, matching teacher dashboard).
  const mineSubject = useMemo(
    () =>
      attempts
        .filter((a) => a.level === level && a.subject === subject)
        .sort((a, b) => a.at - b.at),
    [attempts, level, subject],
  );
  const examsSubject = useMemo(() => mineSubject.filter(isStudentExamAttempt), [mineSubject]);

  const examLineData = useMemo(
    () =>
      examsSubject.map((a, i) => ({
        n: `ครั้งที่ ${i + 1}`,
        label: a.label,
        pct: attemptQuestionPct(a.items),
      })),
    [examsSubject],
  );

  const strandTodo = useMemo(() => {
    const latest = new Map<string, { ok: number; n: number; pct: number }>();
    for (const a of examsSubject) {
      for (const [name, stat] of strandScores(a.items)) {
        latest.set(name, stat);
      }
    }
    const practiceMap = new Map<string, { n: number; ok: number }>();
    for (const a of mineSubject.filter((x) => x.kind === "practice" || x.kind === "drill")) {
      for (const it of a.items) {
        const v = practiceMap.get(it.strand) ?? { n: 0, ok: 0 };
        v.n++;
        if (it.correct) v.ok++;
        practiceMap.set(it.strand, v);
      }
    }
    return strandsFor(subject)
      .map((name, index) => ({
        name,
        index,
        stat: latest.get(name),
        practice: practiceMap.get(name),
      }))
      .sort((a, b) => (a.stat?.pct ?? 101) - (b.stat?.pct ?? 101));
  }, [examsSubject, mineSubject, subject]);

  const attemptById = useMemo(() => new Map(attempts.map((a) => [a.id, a])), [attempts]);
  const levelHistory = useMemo(
    () => attempts.filter((a) => a.level === level).sort((a, b) => b.at - a.at),
    [attempts, level],
  );
  const levelAnnualCount = useMemo(() => annualRounds(attempts, level).length, [attempts, level]);

  return (
    <PageShell
      navigation
      level={level}
      title="แดชบอร์ดของฉัน"
      sub={synced ? "ซิงก์ข้อมูลแล้ว" : "ยังไม่ซิงก์"}
    >
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-4 sm:py-6">
          {/* Profile Banner (Blue for ป.6, Orange for ม.3) + Inline Sync Control */}
          <section
            className="relative overflow-hidden rounded-2xl border border-border bg-primary p-5 text-primary-foreground shadow-paper transition-colors duration-300 sm:p-6"
            style={
              level === "m3"
                ? { backgroundColor: "var(--nav-active)", color: "#ffffff" }
                : undefined
            }
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-white/10"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-12 right-24 size-28 rounded-full bg-white/10"
            />
            <div className="relative flex items-center gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-white/20 font-display text-2xl">
                {account?.first?.[0] ?? <UserRound className="size-7" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs opacity-85">แดชบอร์ดของฉัน</p>
                <h1 className="truncate font-display text-2xl">
                  {account ? `${account.first} ${account.last}`.trim() : "นักเรียน"}
                </h1>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm opacity-95">
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="size-4" />
                    {account?.role === "admin"
                      ? "ผู้ดูแลระบบ"
                      : classLabel(account?.grade ?? null, account?.room ?? null)}
                  </span>
                  {account?.schoolName && (
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <School className="size-4 shrink-0" />
                      <span className="truncate">{account.schoolName}</span>
                    </span>
                  )}
                </div>
              </div>
              {account && account.role !== "admin" && <EditProfileDialog account={account} />}
            </div>

            <div className="relative mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-2.5 py-1 text-xs">
                {synced ? (
                  <>
                    <Cloud className="size-3.5 text-white" aria-hidden /> ซิงก์ข้อมูลแล้ว
                  </>
                ) : (
                  <>
                    <CloudOff className="size-3.5 opacity-80" aria-hidden /> ยังไม่ซิงก์
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => void manualSync()}
                disabled={syncing}
                className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/15 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-white/25 disabled:opacity-60"
              >
                <RefreshCw className={cn("size-3", syncing && "animate-spin")} />
                {syncing ? "กำลังซิงก์..." : "ซิงก์ผลสอบอีกครั้ง"}
              </button>
            </div>
          </section>

          {/* Prominent ป.6 / ม.3 Level Switcher */}
          <div className="grid grid-cols-2 gap-3" role="navigation" aria-label="เลือกระดับชั้น">
            {LEVELS.map((l) => {
              const active = l === level;
              const meta = LEVEL_META[l];
              const isOwnLevel = myGradeLevel === l;
              return (
                <Link
                  key={l}
                  to="/dashboard"
                  search={{ level: l, subject, tab }}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 transition sm:px-5 sm:py-3.5",
                    active ? "shadow-paper" : meta.idleCls,
                  )}
                  style={
                    active
                      ? {
                          backgroundColor: meta.activeBg,
                          borderColor: meta.activeBg,
                          color: "#ffffff",
                        }
                      : undefined
                  }
                >
                  <div className="min-w-0">
                    <p className="font-display text-xl leading-tight sm:text-2xl">{meta.short}</p>
                    <p className={cn("truncate text-xs", active ? "text-white/90" : "opacity-80")}>
                      {meta.full}
                    </p>
                  </div>
                  {isOwnLevel && (
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
                        active ? "bg-white/20 text-white" : "bg-background/70",
                      )}
                    >
                      ชั้นของฉัน
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Hero Next Best Action Card */}
          <section
            aria-label="ทำอะไรต่อดี"
            className="rounded-2xl border border-border border-l-4 p-4 shadow-paper sm:p-5"
            style={{
              borderLeftColor: SUBJ_VAR[mission.subject],
              backgroundColor: `color-mix(in oklab, ${SUBJ_VAR[mission.subject]} 7%, var(--card))`,
            }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Compass className="h-3.5 w-3.5" /> ทำอะไรต่อดี? · แนะนำสำหรับระดับ{" "}
                  {LEVEL_NAMES[level]}
                </p>
                <h2 className="flex items-center gap-2 font-display text-lg leading-snug sm:text-xl">
                  <MissionIcon className={cn("h-5 w-5 shrink-0", missionUi.text)} />
                  <span>{mission.title}</span>
                </h2>
                <p className="text-sm text-muted-foreground">{mission.subtitle}</p>
              </div>
              <Button
                asChild
                size="lg"
                className="shrink-0 font-display"
                style={{ backgroundColor: SUBJ_VAR[mission.subject], color: "#ffffff" }}
              >
                {mission.kind === "drill" && missionDrillIndex >= 0 ? (
                  <Link
                    to="/drill/$level/$subject/$topic"
                    params={{ level, subject: mission.subject, topic: String(missionDrillIndex) }}
                  >
                    <Sparkles className="h-4 w-4" /> {mission.ctaLabel}{" "}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <Link to="/bank/$level/$subject" params={{ level, subject: mission.subject }}>
                    <ClipboardCheck className="h-4 w-4" /> {mission.ctaLabel}{" "}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </Button>
            </div>
          </section>

          {/* 3-Tab Navigation */}
          <nav
            aria-label="หมวดแดชบอร์ดของฉัน"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-paper"
          >
            {(
              [
                ["overview", "ภาพรวม", LayoutGrid],
                ["practice", "ฝึกและเรียน", BookOpen],
                ["history", "ประวัติ & ข้อเขียน", History],
              ] as const
            ).map(([k, label, Icon]) => {
              const active = tab === k;
              return (
                <Link
                  key={k}
                  to="/dashboard"
                  search={{ level, subject, tab: k }}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-center font-display text-xs transition sm:gap-2 sm:px-3 sm:text-sm",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/80 hover:bg-secondary",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* TAB 1: ภาพรวม */}
          {tab === "overview" && (
            <div className="space-y-4" style={subjectVars(subject)}>
              {/* 4 Color-Coded Subject Cards */}
              <section aria-label="คะแนนทั้ง 4 วิชา">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg">คะแนนทั้ง 4 วิชา ({LEVEL_NAMES[level]})</h2>
                  <p className="text-xs text-muted-foreground">แตะวิชาเพื่อดูคาดการณ์และพัฒนาการ</p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  {summaries.map((item) => {
                    const ui = subjectUi(item.subject);
                    const Icon = ui.icon;
                    const selected = item.subject === subject;
                    return (
                      <Link
                        key={item.subject}
                        to="/dashboard"
                        search={{ level, subject: item.subject, tab: "overview" }}
                        replace
                        aria-current={selected ? "true" : undefined}
                        className={cn(
                          "rounded-2xl border border-t-4 p-3.5 shadow-paper transition hover:-translate-y-0.5",
                          selected
                            ? "border-foreground/50 ring-2 ring-foreground/20"
                            : "border-border",
                        )}
                        style={{
                          borderTopColor: SUBJ_VAR[item.subject],
                          backgroundColor: `color-mix(in oklab, ${SUBJ_VAR[item.subject]} ${selected ? "12%" : "7%"}, var(--card))`,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white",
                              ui.color,
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <p className={cn("truncate text-sm font-bold", ui.text)}>{ui.name}</p>
                        </div>

                        <div className="mt-2.5 flex items-baseline gap-1.5">
                          {item.latestPct !== null ? (
                            <>
                              <p className="font-display text-3xl leading-none">
                                {item.latestPct}
                                <span className="text-sm font-normal text-muted-foreground">%</span>
                              </p>
                              {item.delta !== null && item.delta !== 0 && (
                                <span
                                  className={cn(
                                    "rounded-full px-1.5 py-0.5 text-[11px] font-bold",
                                    item.delta > 0
                                      ? "bg-primary/15 text-primary"
                                      : "bg-destructive/15 text-destructive",
                                  )}
                                >
                                  {item.delta > 0 ? `+${item.delta}` : item.delta}%
                                </span>
                              )}
                            </>
                          ) : (
                            <p className="font-display text-base leading-tight text-muted-foreground">
                              ยังไม่สอบ
                            </p>
                          )}
                        </div>

                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn("h-full rounded-full", ui.color)}
                            style={{ width: `${item.latestPct ?? 0}%` }}
                          />
                        </div>

                        <p className="mt-2 text-[11px] text-muted-foreground">
                          {item.pre1Pct !== null
                            ? item.latestPct !== null && item.latestPct !== item.pre1Pct
                              ? `PRE 1: ${item.pre1Pct}% → ล่าสุด ${item.latestPct}%`
                              : `PRE 1: ${item.pre1Pct}% · สอบ ${item.examCount} ครั้ง`
                            : item.examCount > 0
                              ? `สอบแล้ว ${item.examCount} ครั้ง`
                              : "เริ่มจาก PRE O-NET ครั้งที่ 1"}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </section>

              {/* Prediction + 4-Subject Radar Side-by-Side */}
              <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
                <PredictionCard level={level} subject={subject} attempts={attempts} />
                <FourSubjectRadar level={level} attempts={attempts} />
              </div>

              {/* Exam-Only Progression Line Chart */}
              {examLineData.length > 1 && (
                <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-xl">
                      พัฒนาการ · {SUBJECT_NAMES[subject]} {LEVEL_NAMES[level]}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      เฉพาะผลสอบจริง / PRE O-NET ({examLineData.length} ครั้ง)
                    </span>
                  </div>
                  <ChartContainer
                    className="mt-3 h-48 w-full"
                    config={{ pct: { label: "ตอบถูก %", color: SUBJ_VAR[subject] } }}
                  >
                    <LineChart data={examLineData}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="n" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} width={30} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Line dataKey="pct" stroke="var(--color-pct)" strokeWidth={3} dot />
                    </LineChart>
                  </ChartContainer>
                </section>
              )}
            </div>
          )}

          {/* TAB 2: ฝึกและเรียน */}
          {tab === "practice" && (
            <div className="space-y-4" style={subjectVars(subject)}>
              {/* Color-Coded Subject Selector Pills */}
              <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {STUDENT_SUBJECTS.map((s) => {
                      const ui = subjectUi(s);
                      const Icon = ui.icon;
                      const active = s === subject;
                      return (
                        <Link
                          key={s}
                          to="/dashboard"
                          search={{ level, subject: s, tab: "practice" }}
                          replace
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                            active
                              ? SUBJ_PILL_ACTIVE[s]
                              : "border-border bg-background text-foreground hover:bg-secondary",
                          )}
                        >
                          <Icon className={cn("h-3.5 w-3.5", active ? "text-white" : ui.text)} />
                          {ui.name}
                        </Link>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" asChild>
                      <Link to="/bank/$level/$subject" params={{ level, subject }}>
                        <ClipboardCheck className="h-4 w-4" /> PRE O-NET / ข้อสอบรายปี
                      </Link>
                    </Button>
                  </div>
                </div>
              </section>

              {all !== null && !examsSubject.length && !hasFullContentAccess(account) ? (
                <section className="rounded-2xl border border-border bg-card p-6 text-center shadow-paper">
                  <p className="font-display text-xl">
                    ยังไม่ได้ทำ PRE O-NET ครั้งที่ 1 · {SUBJECT_NAMES[subject]} {LEVEL_NAMES[level]}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    เริ่มสอบวัดพื้นฐานก่อน เพื่อให้ระบบวิเคราะห์จุดอ่อนและปลดล็อกชุดฝึก 20 ข้อให้ครบทุกเรื่อง
                  </p>
                  <Button className="mt-4" asChild>
                    <Link to="/bank/$level/$subject" params={{ level, subject }}>
                      <ClipboardCheck className="h-4 w-4" /> ไปทำ PRE O-NET ครั้งที่ 1
                    </Link>
                  </Button>
                </section>
              ) : (
                <>
                  {/* Strand Mastery Sorted Weakest-First */}
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h2 className="flex items-center gap-2 font-display text-xl">
                          <Library className="h-5 w-5 text-primary" /> สรุปเนื้อหารายสาระ ·{" "}
                          {SUBJECT_NAMES[subject]}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                          เรียงจากสาระที่ควรทบทวนก่อน (คำนวณจากผลสอบจริง / PRE O-NET)
                        </p>
                      </div>
                      <Button size="sm" variant="outline" asChild>
                        <Link
                          to="/diagnostic/$level/$subject"
                          params={{ level, subject }}
                          search={{ strand: undefined }}
                        >
                          <ClipboardCheck className="h-4 w-4" /> วัดพื้นฐานรอบใหม่
                        </Link>
                      </Button>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {strandTodo.map((t) => {
                        const done = studied.includes(`${level}-${subject}-${t.name}`);
                        const pct = t.stat?.pct;
                        const pillCls =
                          pct === undefined
                            ? "bg-secondary text-muted-foreground"
                            : pct < 50
                              ? "bg-destructive/15 text-destructive"
                              : pct < 75
                                ? "bg-highlight-strong/25 text-foreground"
                                : "bg-primary/15 text-primary";
                        return (
                          <div
                            key={t.name}
                            className="rounded-xl border border-border bg-background/60 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold">{t.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {done ? "อ่านสรุปแล้ว" : "ยังไม่ได้อ่านสรุป"}
                                  {t.stat ? ` · ผลสอบล่าสุดถูก ${t.stat.ok}/${t.stat.n} ข้อ` : ""}
                                  {t.practice ? ` · ฝึกแล้ว ${t.practice.n} ข้อ` : ""}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "rounded-full px-2.5 py-0.5 text-xs font-bold",
                                    pillCls,
                                  )}
                                >
                                  {pct === undefined ? "ยังไม่วัด" : `${pct}% · ${levelOf(pct)}`}
                                </span>
                                <Button size="sm" variant="outline" asChild>
                                  <Link
                                    to="/learn/$level/$subject/$strand"
                                    params={{ level, subject, strand: String(t.index) }}
                                  >
                                    <BookOpen className="h-3.5 w-3.5" /> เรียนรู้
                                  </Link>
                                </Button>
                              </div>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-all",
                                  pct === undefined ? "bg-muted-foreground/20" : strandBarTone(pct),
                                )}
                                style={{ width: `${pct === undefined ? 0 : Math.max(pct, 3)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* 20-Question Per-Topic Drills */}
                  <TutorChecklist level={level} subject={subject} attempts={attempts} />

                  {/* Collapsible Learning Links */}
                  <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-paper">
                    <button
                      type="button"
                      onClick={() => setShowLinks((v) => !v)}
                      aria-expanded={showLinks}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-secondary/50 sm:px-6"
                    >
                      <span className="flex items-center gap-2 font-display text-base">
                        {showLinks ? (
                          <ChevronDown className="h-4 w-4 text-primary" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                        แหล่งเรียนรู้และลิงก์สื่อเพิ่มเติม ({SUBJECT_NAMES[subject]} {LEVEL_NAMES[level]})
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {showLinks ? "ซ่อน" : "กดเพื่อเปิดดู"}
                      </span>
                    </button>
                    {showLinks && (
                      <div className="border-t border-border p-3 sm:p-4">
                        <LearningLinks level={level} subject={subject} />
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {/* TAB 3: ประวัติ & ข้อเขียน */}
          {tab === "history" && (
            <div className="space-y-4">
              {/* Essay Grading Results */}
              <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                <h2 className="flex items-center gap-2 font-display text-xl">
                  <PenLine className="h-5 w-5 text-primary" /> ผลตรวจอัตนัย ({essays.length})
                </h2>
                {!essays.length ? (
                  <p className="mt-2 text-sm text-muted-foreground">ยังไม่มีคำตอบข้อเขียนที่ส่งไว้</p>
                ) : (
                  <div className="mt-3 divide-y divide-border text-sm">
                    {essays.map((e) => {
                      const att = attemptById.get(e.attempt_id);
                      const effScore = effectiveEssayScore(e);
                      const subj = att?.subject;
                      const subjInfo = subj ? subjectUi(subj) : null;
                      return (
                        <div key={e.attempt_id + e.qid} className="space-y-1.5 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                              {subjInfo && att && (
                                <span
                                  className={cn(
                                    "rounded-full px-2 py-0.5 text-xs font-bold",
                                    subjInfo.text,
                                  )}
                                  style={{
                                    backgroundColor: `color-mix(in oklab, ${SUBJ_VAR[att.subject]} 12%, var(--card))`,
                                  }}
                                >
                                  {subjInfo.name} {LEVEL_NAMES[att.level]}
                                </span>
                              )}
                              <span className="min-w-0 truncate font-semibold">
                                ข้อ {e.no} · {e.prompt}
                              </span>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold",
                                effScore === null
                                  ? "bg-highlight-strong/25 text-foreground"
                                  : "bg-primary/15 text-primary",
                              )}
                            >
                              {effScore === null
                                ? "รอตรวจ"
                                : `${effScore}/${e.max_points} คะแนน (${e.score !== null ? "ครู" : "AI"})`}
                            </span>
                          </div>
                          {e.comment && (
                            <p className="rounded-lg bg-secondary/50 px-3 py-1.5 text-xs text-foreground">
                              <b>ความเห็นครู:</b> {e.comment}
                            </p>
                          )}
                          {e.ai_feedback && (
                            <p className="rounded-lg bg-secondary/40 px-3 py-1.5 text-xs text-muted-foreground">
                              <b>AI:</b> {e.ai_feedback}
                            </p>
                          )}
                          <div>
                            <Link
                              to="/result/$id"
                              params={{ id: e.attempt_id }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-2 hover:underline"
                            >
                              ดูผลและเฉลยข้อสอบชุดนี้ <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Clickable Attempt History */}
              <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-display text-xl">
                    <History className="h-5 w-5 text-primary" /> ประวัติการทำข้อสอบระดับ{" "}
                    {LEVEL_NAMES[level]} ({levelHistory.length} ครั้ง)
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    แตะที่รายการเพื่อดูผลคะแนนและเฉลยรายข้อ
                  </span>
                </div>

                {!levelHistory.length ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    ยังไม่มีประวัติการทำข้อสอบในระดับ {LEVEL_NAMES[level]}
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-border">
                    {levelHistory.map((a) => {
                      const ok = a.items.filter((x) => x.correct).length;
                      const pct = attemptQuestionPct(a.items);
                      const ui = subjectUi(a.subject);
                      const mins = a.ms ? Math.max(1, Math.round(a.ms / 60000)) : null;
                      return (
                        <Link
                          key={a.id}
                          to="/result/$id"
                          params={{ id: a.id }}
                          className="group flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-3 text-sm transition hover:bg-secondary/50"
                        >
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-xs font-bold",
                              ui.text,
                            )}
                            style={{
                              backgroundColor: `color-mix(in oklab, ${SUBJ_VAR[a.subject]} 12%, var(--card))`,
                            }}
                          >
                            {ui.name}
                          </span>
                          <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs">
                            {KIND[a.kind]}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-medium">{a.label}</span>
                          <div className="flex shrink-0 items-center gap-3 text-xs sm:text-sm">
                            <span className="font-bold">
                              {ok}/{a.items.length}{" "}
                              <span className="font-normal text-muted-foreground">({pct}%)</span>
                            </span>
                            {mins !== null && (
                              <span className="hidden text-xs text-muted-foreground sm:inline">
                                {mins} นาที
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {new Date(a.at).toLocaleDateString("th-TH")}
                            </span>
                            <span className="font-semibold text-primary group-hover:underline">
                              ดูเฉลย →
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Annual Results — ONLY shown when the student has >=1 annual timed attempt */}
              {levelAnnualCount > 0 && (
                <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                  <AnnualResults attempts={attempts} level={level} subject={subject} />
                </section>
              )}
            </div>
          )}
        </div>
      </main>
    </PageShell>
  );
}
