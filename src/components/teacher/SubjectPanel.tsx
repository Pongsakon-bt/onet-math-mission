import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Award,
  BookOpenCheck,
  CalendarClock,
  ClipboardCheck,
  FileDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnnualResults } from "@/components/AnnualResults";
import { subjectUi } from "@/components/subject-ui";
import { LevelSubjectFilter } from "@/components/teacher/LevelSubjectFilter";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { classLabel } from "@/lib/assignments";
import { levelOf } from "@/lib/progress";
import { fromRow } from "@/lib/session";
import {
  attemptItemsPct,
  computeSubjectDeepDive,
  computeSubjectFourParts,
  filterActiveSchoolData,
  matchesRoomFilter,
  targetLevelForGrade,
  type QualityDistribution,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

type SubjectPartTab = "pre1" | "annual" | "drill" | "pre2";

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const tone = (p: number) =>
  p < 50 ? "bg-destructive" : p < 75 ? "bg-highlight-strong" : "bg-primary";

const LEVEL_BADGE: Record<Level, string> = {
  p6: "bg-level-p6 text-level-p6-strong border border-level-p6-strong/30",
  m3: "bg-level-m3 text-level-m3-strong border border-level-m3-strong/35",
};

const SUBJ_VAR: Record<Subject, string> = {
  math: "var(--subj-math)",
  thai: "var(--subj-thai)",
  eng: "var(--subj-eng)",
  sci: "var(--subj-sci)",
};

export interface SubjectPanelProps {
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  level: Level;
  subject: Subject;
  room: string;
  onChangeLevel: (level: Level) => void;
  onChangeSubject: (subject: Subject) => void;
  onChangeRoom: (room: string) => void;
  onOpenReports?: () => void;
}

export function SubjectPanel({
  students,
  rows,
  level,
  subject,
  room,
  onChangeLevel,
  onChangeSubject,
  onChangeRoom,
  onOpenReports,
}: SubjectPanelProps) {
  const [partTab, setPartTab] = useState<SubjectPartTab>("pre1");

  const { activeStudents, activeRows } = useMemo(
    () => filterActiveSchoolData(students, rows),
    [students, rows],
  );

  // Rooms scoped to the currently selected target level.
  const levelRooms = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStudents) {
      if (targetLevelForGrade(s.grade) === level) {
        set.add(classLabel(s.grade, s.room));
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, "th", { numeric: true }));
  }, [activeStudents, level]);

  const effectiveRoom = room !== "all" && !levelRooms.includes(room) ? "all" : room;

  const deep = useMemo(
    () =>
      computeSubjectDeepDive(students, rows, level, subject, effectiveRoom, {
        matchTargetLevel: true,
      }),
    [students, rows, level, subject, effectiveRoom],
  );

  const parts = useMemo(
    () =>
      computeSubjectFourParts(students, rows, level, subject, effectiveRoom, {
        matchTargetLevel: true,
      }),
    [students, rows, level, subject, effectiveRoom],
  );

  const scopedStudents = useMemo(
    () =>
      activeStudents.filter(
        (s) => targetLevelForGrade(s.grade) === level && matchesRoomFilter(s, effectiveRoom),
      ),
    [activeStudents, level, effectiveRoom],
  );

  const scopedAnnualAttempts = useMemo(() => {
    const scopedIds = new Set(scopedStudents.map((s) => s.id));
    return activeRows.filter((r) => scopedIds.has(r.user_id)).map(fromRow);
  }, [scopedStudents, activeRows]);

  // Per-student PRE 1 vs PRE 2 comparison table for Part 4 (Post-test) tab.
  const preComparisonRows = useMemo(() => {
    const scopedIds = new Set(scopedStudents.map((s) => s.id));
    const pre1Map = new Map<string, TeacherAttemptRow>();
    const pre2Map = new Map<string, TeacherAttemptRow>();
    const sorted = [...activeRows]
      .filter((r) => scopedIds.has(r.user_id) && r.level === level && r.subject === subject)
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

    for (const r of sorted) {
      if (r.kind === "pre1") pre1Map.set(r.user_id, r);
      else if (r.kind === "pre2") pre2Map.set(r.user_id, r);
    }

    return scopedStudents
      .map((student) => {
        const p1 = pre1Map.get(student.id);
        const p2 = pre2Map.get(student.id);
        const pre1Pct = p1 ? attemptItemsPct(p1.items) : null;
        const pre2Pct = p2 ? attemptItemsPct(p2.items) : null;
        const delta = pre1Pct !== null && pre2Pct !== null ? pre2Pct - pre1Pct : null;
        return { student, pre1Pct, pre2Pct, delta };
      })
      .sort(
        (a, b) =>
          Number(b.pre2Pct !== null) - Number(a.pre2Pct !== null) ||
          (a.pre2Pct ?? 101) - (b.pre2Pct ?? 101) ||
          a.student.first.localeCompare(b.student.first, "th"),
      );
  }, [scopedStudents, activeRows, level, subject]);

  const activeSubjUi = subjectUi(subject);
  const ActiveSubjIcon = activeSubjUi.icon;

  return (
    <div className="space-y-4">
      {/* Separated 2-Row Level + Subject Filter Bar */}
      <section
        className="rounded-2xl border border-border border-t-4 bg-card/95 p-4 shadow-paper backdrop-blur lg:sticky lg:top-0 lg:z-10"
        style={{
          borderTopColor: SUBJ_VAR[subject],
          backgroundColor: `color-mix(in oklab, ${SUBJ_VAR[subject]} 5%, var(--card))`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 font-display text-xl sm:text-2xl">
              <ActiveSubjIcon className={cn("h-5 w-5", activeSubjUi.text)} />
              <span>วิเคราะห์รายวิชา · {SUBJECT_NAMES[subject]}</span>
              <span
                className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", LEVEL_BADGE[level])}
              >
                ระดับ {LEVEL_NAMES[level]}
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              ขอบเขต:{" "}
              {effectiveRoom === "all"
                ? `ทุกห้องกลุ่ม ${LEVEL_NAMES[level]} (${level === "p6" ? "ป.4–ป.6" : "ม.1–ม.3"})`
                : `ห้อง ${effectiveRoom}`}{" "}
              · นักเรียนทั้งหมด {deep.scopedStudentCount} คน
            </p>
          </div>
          {onOpenReports && (
            <Button size="sm" variant="outline" onClick={onOpenReports}>
              <FileDown className="h-4 w-4" /> ออกรายงาน PDF
            </Button>
          )}
        </div>

        <LevelSubjectFilter
          className="mt-3.5"
          level={level}
          onChangeLevel={(l) => {
            onChangeLevel(l);
            onChangeRoom("all");
          }}
          subject={subject}
          onChangeSubject={onChangeSubject}
          levelExtra={
            <select
              aria-label="เลือกห้อง"
              value={effectiveRoom}
              onChange={(e) => onChangeRoom(e.target.value)}
              className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-semibold"
            >
              <option value="all">ทุกห้อง ({LEVEL_NAMES[level]})</option>
              {levelRooms.map((r) => (
                <option key={r} value={r}>
                  ห้อง {r}
                </option>
              ))}
            </select>
          }
        />
      </section>

      {/* Hero Spotlight: PRE 1 (Pre-test) & PRE 2 (Post-test) Side-by-Side */}
      <section aria-label="จุดโฟกัสหลัก PRE O-NET ครั้งที่ 1 และ 2" className="grid gap-3 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setPartTab("pre1")}
          className={cn(
            "rounded-2xl border-2 bg-card p-4 text-left shadow-paper transition hover:bg-secondary/30 sm:p-5",
            partTab === "pre1" ? "border-primary ring-2 ring-primary/15" : "border-border",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary">
              <ClipboardCheck className="h-3.5 w-3.5" /> 1. PRE O-NET ครั้งที่ 1 (Pre-test)
            </span>
            <span className="text-xs text-muted-foreground">
              สอบแล้ว <b>{parts.pre1.testedCount}</b> จาก {parts.pre1.scopedCount} คน
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            {parts.pre1.avgPct !== null ? (
              <>
                <p className="font-display text-3xl leading-none">{parts.pre1.avgPct}%</p>
                <span className="text-xs text-muted-foreground">
                  เฉลี่ย ({levelOf(parts.pre1.avgPct)})
                </span>
              </>
            ) : (
              <p className="font-display text-lg text-muted-foreground">ยังไม่มีคนสอบ</p>
            )}
          </div>
          <MiniDistributionBar dist={parts.pre1.distribution} total={parts.pre1.scopedCount} />
        </button>

        <button
          type="button"
          onClick={() => setPartTab("pre2")}
          className={cn(
            "rounded-2xl border-2 bg-card p-4 text-left shadow-paper transition hover:bg-secondary/30 sm:p-5",
            partTab === "pre2" ? "border-primary ring-2 ring-primary/15" : "border-border",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-subj-eng/15 px-2.5 py-0.5 text-xs font-bold text-subj-eng">
              <Award className="h-3.5 w-3.5" /> 4. PRE O-NET ครั้งที่ 2 (Post-test)
            </span>
            <span className="text-xs text-muted-foreground">
              สอบแล้ว <b>{parts.pre2.testedCount}</b> จาก {parts.pre2.scopedCount} คน
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
            {parts.pre2.avgPct !== null ? (
              <>
                <p className="font-display text-3xl leading-none">{parts.pre2.avgPct}%</p>
                {parts.pre2.avgDelta !== null && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold",
                      parts.pre2.avgDelta >= 0
                        ? "bg-primary/15 text-primary"
                        : "bg-destructive/15 text-destructive",
                    )}
                  >
                    <TrendingUp className="h-3 w-3" />
                    พัฒนาการ{" "}
                    {parts.pre2.avgDelta >= 0 ? `+${parts.pre2.avgDelta}` : parts.pre2.avgDelta}%
                  </span>
                )}
              </>
            ) : (
              <p className="font-display text-lg text-muted-foreground">ยังไม่มีคนสอบครั้งที่ 2</p>
            )}
          </div>
          <MiniDistributionBar dist={parts.pre2.distribution} total={parts.pre2.scopedCount} />
        </button>
      </section>

      {/* 4-Part Navigation Tabs */}
      <nav
        aria-label="4 ส่วนการวัดและประเมินผล"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-paper lg:grid-cols-4"
      >
        {(
          [
            {
              id: "pre1" as const,
              label: "1. PRE ครั้งที่ 1",
              sub: `${parts.pre1.testedCount} คน`,
              icon: ClipboardCheck,
            },
            {
              id: "annual" as const,
              label: "2. ข้อสอบ 4 ปีย้อนหลัง",
              sub: `${parts.annual.roundCount} ครั้ง`,
              icon: CalendarClock,
            },
            {
              id: "drill" as const,
              label: "3. ข้อสอบย่อย 20 ข้อ",
              sub: `${parts.drill.sessionCount} ชุด`,
              icon: BookOpenCheck,
            },
            {
              id: "pre2" as const,
              label: "4. PRE ครั้งที่ 2",
              sub: `${parts.pre2.testedCount} คน`,
              icon: Award,
            },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = partTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setPartTab(t.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-foreground/85 hover:bg-secondary",
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5 font-display text-xs font-bold sm:text-sm">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.label}</span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  active
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-secondary text-muted-foreground",
                )}
              >
                {t.sub}
              </span>
            </button>
          );
        })}
      </nav>

      {/* PART 1: PRE O-NET ครั้งที่ 1 (Pre-test) */}
      {partTab === "pre1" && (
        <div className="space-y-4">
          <QualityDistributionCard
            title="การกระจายระดับคุณภาพ (PRE ครั้งที่ 1)"
            subtitle={`จำแนกจากคะแนนสอบ PRE O-NET ครั้งที่ 1 · นักเรียนในกลุ่ม ${parts.pre1.scopedCount} คน`}
            dist={parts.pre1.distribution}
            total={parts.pre1.scopedCount}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
              <h2 className="font-display text-lg">วิเคราะห์รายสาระการเรียนรู้</h2>
              <p className="text-xs text-muted-foreground">
                ร้อยละตอบถูกจากผลสอบจริง/PRE (สีน้ำเงิน ดี ≥75% · สีเหลือง พอใช้ 50–74% · สีแดง อ่อน &lt;50%)
              </p>
              <div className="mt-4 space-y-3.5">
                {deep.strands.map((s) => (
                  <div key={s.name}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold">{s.name}</span>
                      <span className="shrink-0 text-xs sm:text-sm">
                        {s.n > 0 ? (
                          <>
                            <b>{s.pct}%</b>{" "}
                            <span className="text-muted-foreground">
                              ({levelOf(s.pct)}) · {s.n} ข้อ
                            </span>
                          </>
                        ) : (
                          <span className="text-muted-foreground">ยังไม่มีคนสอบ</span>
                        )}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn("h-full rounded-full transition-all", tone(s.pct))}
                        style={{ width: `${s.n > 0 ? Math.max(s.pct, 3) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
              <h2 className="font-display text-lg">10 หัวข้อที่ควรเร่งติวมากที่สุด</h2>
              <p className="text-xs text-muted-foreground">
                เรียงจากร้อยละตอบถูกน้อยที่สุดไปมากที่สุด (เฉพาะผลสอบจริง/PRE)
              </p>
              {!deep.weakTopics.length ? (
                <p className="mt-4 text-sm text-muted-foreground">ยังไม่มีคนสอบในวิชานี้สำหรับกลุ่มที่เลือก</p>
              ) : (
                <ol className="mt-3 divide-y divide-border text-sm">
                  {deep.weakTopics.map((t, idx) => (
                    <li key={t.topic} className="flex items-center gap-3 py-2">
                      <span className="w-5 shrink-0 text-center text-xs font-bold text-muted-foreground">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{t.topic}</p>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn("h-full rounded-full", tone(t.pct))}
                            style={{ width: `${Math.max(t.pct, 3)}%` }}
                          />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            "font-display text-sm font-bold",
                            t.pct < 50
                              ? "text-destructive"
                              : t.pct < 75
                                ? "text-foreground"
                                : "text-primary",
                          )}
                        >
                          {t.pct}%
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          ถูก {t.ok}/{t.n}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {deep.studentRows.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
              <div>
                <h2 className="font-display text-lg">
                  คะแนนนักเรียนในวิชานี้ (เข้าสอบแล้ว {deep.testedStudentCount} จาก{" "}
                  {deep.studentRows.length} คน)
                </h2>
                <p className="text-xs text-muted-foreground">
                  เรียงจากคะแนนล่าสุดน้อยไปมาก เพื่อช่วยครูระบุนักเรียนที่ต้องดูแลเป็นพิเศษ
                </p>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2">ชื่อ-สกุล</th>
                      <th className="py-2">ห้อง</th>
                      <th className="py-2 text-right">PRE ครั้งที่ 1</th>
                      <th className="py-2 text-right">ล่าสุด</th>
                      <th className="py-2 text-right">พัฒนาการ</th>
                      <th className="py-2 text-right">ข้อสอบย่อย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {deep.studentRows.map((row) => (
                      <tr key={row.student.id} className="hover:bg-secondary/40">
                        <td className="py-2 font-semibold">
                          <Link
                            to="/teacher/$studentId"
                            params={{ studentId: row.student.id }}
                            search={{ level, subject }}
                            className="text-primary underline-offset-2 hover:underline"
                          >
                            {row.student.first} {row.student.last}
                          </Link>
                        </td>
                        <td className="py-2 text-xs text-muted-foreground">
                          {classLabel(row.student.grade, row.student.room)}
                        </td>
                        <td className="py-2 text-right">
                          {row.pre1Pct !== null ? (
                            `${row.pre1Pct}%`
                          ) : (
                            <span className="text-muted-foreground">ยังไม่สอบ</span>
                          )}
                        </td>
                        <td className="py-2 text-right font-semibold">
                          {row.latestPct !== null ? (
                            <>
                              {row.latestPct}%{" "}
                              <span className="text-xs font-normal text-muted-foreground">
                                ({levelOf(row.latestPct)})
                              </span>
                            </>
                          ) : (
                            <span className="font-normal text-muted-foreground">ยังไม่สอบ</span>
                          )}
                        </td>
                        <td className="py-2 text-right text-xs">
                          {row.delta !== null ? (
                            <span
                              className={cn(
                                "font-semibold",
                                row.delta > 0
                                  ? "text-primary"
                                  : row.delta < 0
                                    ? "text-destructive"
                                    : "text-muted-foreground",
                              )}
                            >
                              {row.delta > 0 ? `+${row.delta}%` : `${row.delta}%`}
                            </span>
                          ) : (
                            "–"
                          )}
                        </td>
                        <td className="py-2 text-right text-xs text-muted-foreground">
                          {row.drillCount} ชุด
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* PART 2: ข้อสอบ 4 ปีย้อนหลัง */}
      {partTab === "annual" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricBox label="จำนวนรอบสอบรายปี" value={`${parts.annual.roundCount} ครั้ง`} />
            <MetricBox
              label="นักเรียนที่ลองสอบ"
              value={`${parts.annual.studentCount} คน`}
              sub={`จากทั้งหมด ${deep.scopedStudentCount} คน`}
            />
            <MetricBox
              label="คะแนนเฉลี่ยรวม"
              value={parts.annual.avgPct !== null ? `${parts.annual.avgPct}%` : "ยังไม่มีคนสอบ"}
            />
            <MetricBox
              label="คะแนนรอบล่าสุด"
              value={parts.annual.latestPct !== null ? `${parts.annual.latestPct}%` : "ยังไม่มีคนสอบ"}
            />
          </div>
          <section className="rounded-2xl border border-border bg-card px-4 py-2 shadow-paper sm:px-6">
            <AnnualResults
              attempts={scopedAnnualAttempts}
              level={level}
              subject={subject}
              teacher
            />
          </section>
        </div>
      )}

      {/* PART 3: ข้อสอบย่อย 20 ข้อ (Drill) */}
      {partTab === "drill" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MetricBox label="จำนวนชุดที่ฝึกทั้งหมด" value={`${parts.drill.sessionCount} ชุด`} />
            <MetricBox
              label="นักเรียนที่ฝึกแล้ว"
              value={`${parts.drill.studentCount} คน`}
              sub={`จากทั้งหมด ${deep.scopedStudentCount} คน`}
            />
            <MetricBox
              label="คะแนนเฉลี่ยชุดฝึก"
              value={parts.drill.avgPct !== null ? `${parts.drill.avgPct}%` : "ยังไม่มีการฝึก"}
            />
          </div>

          <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
            <h2 className="font-display text-lg">หัวข้อที่นักเรียนฝึกทำบ่อยที่สุด (ข้อสอบย่อย 20 ข้อ)</h2>
            <p className="text-xs text-muted-foreground">
              สรุปแยกจากผลสอบ PRE O-NET เพื่อไม่ให้ปะปนกับคะแนนสอบจริง
            </p>
            {!parts.drill.topTopics.length ? (
              <p className="mt-4 text-sm text-muted-foreground">
                ยังไม่มีนักเรียนฝึกทำข้อสอบย่อย 20 ข้อในวิชานี้
              </p>
            ) : (
              <ol className="mt-3 divide-y divide-border text-sm">
                {parts.drill.topTopics.map((t, idx) => (
                  <li key={t.topic} className="flex items-center gap-3 py-2.5">
                    <span className="w-5 shrink-0 text-center text-xs font-bold text-muted-foreground">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{t.topic}</p>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn("h-full rounded-full", tone(t.avgPct))}
                          style={{ width: `${Math.max(t.avgPct, 3)}%` }}
                        />
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-sm font-bold">{t.avgPct}%</p>
                      <p className="text-[11px] text-muted-foreground">ฝึก {t.sessions} ชุด</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}

      {/* PART 4: PRE O-NET ครั้งที่ 2 (Post-test) */}
      {partTab === "pre2" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MetricBox
              label="เข้าสอบ PRE ครั้งที่ 2"
              value={`${parts.pre2.testedCount} คน`}
              sub={`จากทั้งหมด ${parts.pre2.scopedCount} คน`}
            />
            <MetricBox
              label="คะแนนเฉลี่ย PRE ครั้งที่ 2"
              value={parts.pre2.avgPct !== null ? `${parts.pre2.avgPct}%` : "ยังไม่มีคนสอบ"}
              sub={parts.pre2.avgPct !== null ? levelOf(parts.pre2.avgPct) : undefined}
            />
            <MetricBox
              label="พัฒนาการเฉลี่ย (ครั้งที่ 2 − 1)"
              value={
                parts.pre2.avgDelta !== null
                  ? parts.pre2.avgDelta >= 0
                    ? `+${parts.pre2.avgDelta}%`
                    : `${parts.pre2.avgDelta}%`
                  : "รอผลเทียบ"
              }
              sub="คำนวณจากนักเรียนที่สอบทั้ง 2 ครั้ง"
            />
          </div>

          <QualityDistributionCard
            title="การกระจายระดับคุณภาพ (PRE ครั้งที่ 2 · Post-test)"
            subtitle={`นักเรียนในกลุ่ม ${parts.pre2.scopedCount} คน`}
            dist={parts.pre2.distribution}
            total={parts.pre2.scopedCount}
          />

          <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
            <h2 className="font-display text-lg">เปรียบเทียบผลสอบ PRE ครั้งที่ 1 vs ครั้งที่ 2 รายบุคคล</h2>
            <p className="text-xs text-muted-foreground">
              แสดงพัฒนาการหลังการติวและฝึกทำข้อสอบของนักเรียนแต่ละคน
            </p>
            {!preComparisonRows.length ? (
              <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีนักเรียนในกลุ่มที่เลือก</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2">ชื่อ-สกุล</th>
                      <th className="py-2">ห้อง</th>
                      <th className="py-2 text-right">PRE ครั้งที่ 1</th>
                      <th className="py-2 text-right">PRE ครั้งที่ 2</th>
                      <th className="py-2 text-right">พัฒนาการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {preComparisonRows.map((row) => (
                      <tr key={row.student.id} className="hover:bg-secondary/40">
                        <td className="py-2 font-semibold">
                          <Link
                            to="/teacher/$studentId"
                            params={{ studentId: row.student.id }}
                            search={{ level, subject }}
                            className="text-primary underline-offset-2 hover:underline"
                          >
                            {row.student.first} {row.student.last}
                          </Link>
                        </td>
                        <td className="py-2 text-xs text-muted-foreground">
                          {classLabel(row.student.grade, row.student.room)}
                        </td>
                        <td className="py-2 text-right">
                          {row.pre1Pct !== null ? (
                            `${row.pre1Pct}%`
                          ) : (
                            <span className="text-muted-foreground">ยังไม่สอบ</span>
                          )}
                        </td>
                        <td className="py-2 text-right font-semibold">
                          {row.pre2Pct !== null ? (
                            `${row.pre2Pct}%`
                          ) : (
                            <span className="font-normal text-muted-foreground">ยังไม่สอบ</span>
                          )}
                        </td>
                        <td className="py-2 text-right">
                          {row.delta !== null ? (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-xs font-bold",
                                row.delta > 0
                                  ? "bg-primary/15 text-primary"
                                  : row.delta < 0
                                    ? "bg-destructive/15 text-destructive"
                                    : "bg-secondary text-muted-foreground",
                              )}
                            >
                              {row.delta > 0 ? `+${row.delta}%` : `${row.delta}%`}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">–</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function MiniDistributionBar({ dist, total }: { dist: QualityDistribution; total: number }) {
  const denom = Math.max(1, total);
  return (
    <div className="mt-3">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
        {dist.good > 0 && (
          <div className="h-full bg-primary" style={{ width: `${(dist.good / denom) * 100}%` }} />
        )}
        {dist.fair > 0 && (
          <div
            className="h-full bg-highlight-strong"
            style={{ width: `${(dist.fair / denom) * 100}%` }}
          />
        )}
        {dist.weak > 0 && (
          <div
            className="h-full bg-destructive"
            style={{ width: `${(dist.weak / denom) * 100}%` }}
          />
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
        <span>ดี {dist.good}</span>
        <span>พอใช้ {dist.fair}</span>
        <span>อ่อน {dist.weak}</span>
        <span>ยังไม่สอบ {dist.notTested}</span>
      </div>
    </div>
  );
}

function QualityDistributionCard({
  title,
  subtitle,
  dist,
  total,
}: {
  title: string;
  subtitle: string;
  dist: QualityDistribution;
  total: number;
}) {
  const denom = Math.max(1, total);
  const pct = (n: number) => (total > 0 ? Math.round((n / denom) * 100) : 0);
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
      <h2 className="font-display text-lg">{title}</h2>
      <p className="text-xs text-muted-foreground">{subtitle}</p>

      <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-secondary">
        {dist.good > 0 && (
          <div
            className="h-full bg-primary"
            style={{ width: `${(dist.good / denom) * 100}%` }}
            title={`ดี ≥75%: ${dist.good} คน`}
          />
        )}
        {dist.fair > 0 && (
          <div
            className="h-full bg-highlight-strong"
            style={{ width: `${(dist.fair / denom) * 100}%` }}
            title={`พอใช้ 50-74%: ${dist.fair} คน`}
          />
        )}
        {dist.weak > 0 && (
          <div
            className="h-full bg-destructive"
            style={{ width: `${(dist.weak / denom) * 100}%` }}
            title={`อ่อน <50%: ${dist.weak} คน`}
          />
        )}
        {dist.notTested > 0 && (
          <div
            className="h-full bg-muted-foreground/25"
            style={{ width: `${(dist.notTested / denom) * 100}%` }}
            title={`ยังไม่สอบ: ${dist.notTested} คน`}
          />
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <DistChip dot="bg-primary" label="ดี (≥75%)" count={dist.good} pct={pct(dist.good)} />
        <DistChip
          dot="bg-highlight-strong"
          label="พอใช้ (50–74%)"
          count={dist.fair}
          pct={pct(dist.fair)}
        />
        <DistChip dot="bg-destructive" label="อ่อน (<50%)" count={dist.weak} pct={pct(dist.weak)} />
        <DistChip
          dot="bg-muted-foreground/40"
          label="ยังไม่สอบ"
          count={dist.notTested}
          pct={pct(dist.notTested)}
        />
      </div>
    </section>
  );
}

function MetricBox({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string | undefined;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3.5 shadow-paper">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-xl sm:text-2xl">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

function DistChip({
  dot,
  label,
  count,
  pct,
}: {
  dot: string;
  label: string;
  count: number;
  pct: number;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-secondary/50 px-3 py-2.5">
      <span className={cn("h-3 w-3 shrink-0 rounded-full", dot)} />
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="font-display text-base leading-tight">
          {count} คน{" "}
          <span className="font-sans text-xs font-normal text-muted-foreground">({pct}%)</span>
        </p>
      </div>
    </div>
  );
}
