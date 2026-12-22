import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnnualResults } from "@/components/AnnualResults";
import { subjectUi } from "@/components/subject-ui";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { classLabel } from "@/lib/assignments";
import { levelOf } from "@/lib/progress";
import { fromRow } from "@/lib/session";
import { annualRounds } from "@/lib/annual-results";
import {
  TEACHER_LEVELS,
  TEACHER_SUBJECTS,
  computeSubjectDeepDive,
  filterActiveSchoolData,
  matchesRoomFilter,
  targetLevelForGrade,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const tone = (p: number) =>
  p < 50 ? "bg-destructive" : p < 75 ? "bg-highlight-strong" : "bg-primary";

const LEVEL_PILL: Record<Level, { active: string; idle: string; badge: string }> = {
  p6: {
    active: "border-level-p6-strong bg-level-p6-strong text-white shadow-sm",
    idle: "border-level-p6-strong/30 bg-level-p6/60 text-level-p6-strong hover:bg-level-p6",
    badge: "bg-level-p6 text-level-p6-strong border border-level-p6-strong/30",
  },
  m3: {
    active: "border-level-m3-strong bg-level-m3-strong text-white shadow-sm",
    idle: "border-level-m3-strong/35 bg-level-m3/60 text-level-m3-strong hover:bg-level-m3",
    badge: "bg-level-m3 text-level-m3-strong border border-level-m3-strong/35",
  },
};

const SUBJ_BG: Record<Subject, string> = {
  math: "bg-subj-math border-subj-math text-white shadow-sm",
  thai: "bg-subj-thai border-subj-thai text-white shadow-sm",
  eng: "bg-subj-eng border-subj-eng text-white shadow-sm",
  sci: "bg-subj-sci border-subj-sci text-white shadow-sm",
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
  const [showAnnual, setShowAnnual] = useState(false);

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

  const scopedAnnualAttempts = useMemo(() => {
    const scopedIds = new Set(
      activeStudents
        .filter(
          (s) => targetLevelForGrade(s.grade) === level && matchesRoomFilter(s, effectiveRoom),
        )
        .map((s) => s.id),
    );
    return activeRows.filter((r) => scopedIds.has(r.user_id)).map(fromRow);
  }, [activeStudents, activeRows, level, effectiveRoom]);

  const annualCount = useMemo(
    () => annualRounds(scopedAnnualAttempts, level, subject).length,
    [scopedAnnualAttempts, level, subject],
  );

  const totalDist = Math.max(1, deep.scopedStudentCount);
  const pctOfTotal = (n: number) =>
    deep.scopedStudentCount > 0 ? Math.round((n / totalDist) * 100) : 0;
  const activeSubjUi = subjectUi(subject);
  const ActiveSubjIcon = activeSubjUi.icon;

  return (
    <div className="space-y-4">
      {/* Sticky Filter Bar with Level + Subject Color Coding */}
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
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-bold",
                  LEVEL_PILL[level].badge,
                )}
              >
                ระดับ {LEVEL_NAMES[level]}
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              ขอบเขต:{" "}
              {effectiveRoom === "all"
                ? `ทุกห้องกลุ่ม ${LEVEL_NAMES[level]} (${level === "p6" ? "ป.4–ป.6" : "ม.1–ม.3"})`
                : `ห้อง ${effectiveRoom}`}{" "}
              · เข้าสอบแล้ว {deep.testedStudentCount} จากทั้งหมด {deep.scopedStudentCount} คน
            </p>
          </div>
          {onOpenReports && (
            <Button size="sm" variant="outline" onClick={onOpenReports}>
              <FileDown className="h-4 w-4" /> ออกรายงาน PDF
            </Button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            {TEACHER_LEVELS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => {
                  onChangeLevel(l);
                  onChangeRoom("all");
                }}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-bold transition",
                  l === level ? LEVEL_PILL[l].active : LEVEL_PILL[l].idle,
                )}
              >
                {LEVEL_NAMES[l]}
              </button>
            ))}
          </div>

          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden />

          <div className="flex flex-wrap gap-1.5">
            {TEACHER_SUBJECTS.map((s) => {
              const ui = subjectUi(s);
              const Icon = ui.icon;
              const isSelected = s === subject;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeSubject(s)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition",
                    isSelected
                      ? SUBJ_BG[s]
                      : "border-border bg-card text-foreground hover:bg-secondary",
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5", isSelected ? "text-white" : ui.text)} />
                  {SUBJECT_NAMES[s]}
                </button>
              );
            })}
          </div>

          <select
            aria-label="เลือกห้อง"
            value={effectiveRoom}
            onChange={(e) => onChangeRoom(e.target.value)}
            className="ml-auto h-8 rounded-full border border-input bg-card px-3 text-xs font-medium"
          >
            <option value="all">ทุกห้อง ({LEVEL_NAMES[level]})</option>
            {levelRooms.map((r) => (
              <option key={r} value={r}>
                ห้อง {r}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricBox
          label="เข้าสอบแล้ว"
          value={`${deep.testedStudentCount} คน`}
          sub={
            deep.scopedStudentCount > 0
              ? `จากทั้งหมด ${deep.scopedStudentCount} คน (${pctOfTotal(deep.testedStudentCount)}%)`
              : "ยังไม่มีนักเรียนในกลุ่มนี้"
          }
        />
        <MetricBox
          label="ยังไม่เข้าสอบ"
          value={`${deep.distribution.notTested} คน`}
          sub={
            deep.scopedStudentCount > 0
              ? `${pctOfTotal(deep.distribution.notTested)}% ของกลุ่ม`
              : undefined
          }
        />
        <MetricBox
          label="เฉลี่ย PRE ครั้งที่ 1"
          value={deep.avgPre1 !== null ? `${deep.avgPre1}%` : "ยังไม่มีคนสอบ"}
        />
        <MetricBox
          label="เฉลี่ยล่าสุด"
          value={deep.avgLatest !== null ? `${deep.avgLatest}%` : "ยังไม่มีคนสอบ"}
          sub={deep.avgLatest !== null ? levelOf(deep.avgLatest) : undefined}
        />
      </div>

      {/* Quality Distribution */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <h2 className="font-display text-lg">การกระจายระดับคุณภาพผู้เรียน</h2>
        <p className="text-xs text-muted-foreground">
          จำแนกจากคะแนนสอบล่าสุด (PRE O-NET / ข้อสอบเต็มชุด ไม่รวมการฝึก) · ทั้งหมด {deep.scopedStudentCount}{" "}
          คน
        </p>

        <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-secondary">
          {deep.distribution.good > 0 && (
            <div
              className="h-full bg-primary"
              style={{ width: `${(deep.distribution.good / totalDist) * 100}%` }}
              title={`ดี ≥75%: ${deep.distribution.good} คน`}
            />
          )}
          {deep.distribution.fair > 0 && (
            <div
              className="h-full bg-highlight-strong"
              style={{ width: `${(deep.distribution.fair / totalDist) * 100}%` }}
              title={`พอใช้ 50-74%: ${deep.distribution.fair} คน`}
            />
          )}
          {deep.distribution.weak > 0 && (
            <div
              className="h-full bg-destructive"
              style={{ width: `${(deep.distribution.weak / totalDist) * 100}%` }}
              title={`อ่อน <50%: ${deep.distribution.weak} คน`}
            />
          )}
          {deep.distribution.notTested > 0 && (
            <div
              className="h-full bg-muted-foreground/25"
              style={{ width: `${(deep.distribution.notTested / totalDist) * 100}%` }}
              title={`ยังไม่สอบ: ${deep.distribution.notTested} คน`}
            />
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <DistChip
            dot="bg-primary"
            label="ดี (≥75%)"
            count={deep.distribution.good}
            pct={pctOfTotal(deep.distribution.good)}
          />
          <DistChip
            dot="bg-highlight-strong"
            label="พอใช้ (50–74%)"
            count={deep.distribution.fair}
            pct={pctOfTotal(deep.distribution.fair)}
          />
          <DistChip
            dot="bg-destructive"
            label="อ่อน (<50%)"
            count={deep.distribution.weak}
            pct={pctOfTotal(deep.distribution.weak)}
          />
          <DistChip
            dot="bg-muted-foreground/40"
            label="ยังไม่สอบ"
            count={deep.distribution.notTested}
            pct={pctOfTotal(deep.distribution.notTested)}
          />
        </div>
      </section>

      {/* Strand Overview + Top 10 Weak Topics */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
          <h2 className="font-display text-lg">วิเคราะห์รายสาระการเรียนรู้</h2>
          <p className="text-xs text-muted-foreground">
            ร้อยละตอบถูกจากผลสอบในขอบเขตที่เลือก (สีน้ำเงิน ดี ≥75% · สีเหลือง พอใช้ 50–74% · สีแดง อ่อน &lt;50%)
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

      {/* Scoped Student Scores Snapshot */}
      {deep.studentRows.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg">
                คะแนนนักเรียนในวิชานี้ (เข้าสอบแล้ว {deep.testedStudentCount} จาก {deep.studentRows.length}{" "}
                คน)
              </h2>
              <p className="text-xs text-muted-foreground">
                เรียงจากคะแนนล่าสุดน้อยไปมาก เพื่อช่วยครูระบุนักเรียนที่ต้องดูแลเป็นพิเศษ
              </p>
            </div>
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
                  <th className="py-2 text-right">ชุดฝึก</th>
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

      {/* Collapsible Annual Results */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-paper">
        <button
          type="button"
          onClick={() => setShowAnnual((v) => !v)}
          aria-expanded={showAnnual}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-secondary/50 sm:px-6"
        >
          <div className="flex items-center gap-2">
            {showAnnual ? (
              <ChevronDown className="h-4 w-4 text-primary" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
            <span className="font-display text-base">ผลสอบจริงจับเวลา (ข้อสอบ O-NET ย้อนหลัง 4 ปี)</span>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-semibold",
              annualCount > 0 ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground",
            )}
          >
            {annualCount > 0 ? `${annualCount} ครั้ง` : "ยังไม่มีคนสอบรายปี"}
          </span>
        </button>
        {showAnnual && (
          <div className="border-t border-border px-4 pb-4 sm:px-6">
            <AnnualResults
              attempts={scopedAnnualAttempts}
              level={level}
              subject={subject}
              teacher
            />
          </div>
        )}
      </section>
    </div>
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
