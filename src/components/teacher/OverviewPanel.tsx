import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MapPin,
  PenLine,
  School,
  Sparkles,
  Users,
} from "lucide-react";
import { subjectUi } from "@/components/subject-ui";
import { SchoolRadarChart } from "@/components/teacher/SchoolRadarChart";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import {
  TEACHER_LEVELS,
  TEACHER_SUBJECTS,
  computeSchoolExecutiveReport,
  computeTeacherActionItems,
  filterActiveSchoolData,
  targetLevelForGrade,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const LEVEL_BOX: Record<
  Level,
  { container: string; badge: string; heading: string; title: string }
> = {
  p6: {
    container: "border-level-p6-strong/30 bg-level-p6/45",
    badge: "bg-level-p6 text-level-p6-strong border border-level-p6-strong/35",
    heading: "text-level-p6-strong",
    title: "ระดับประถมศึกษา (ป.6)",
  },
  m3: {
    container: "border-level-m3-strong/35 bg-level-m3/45",
    badge: "bg-level-m3 text-level-m3-strong border border-level-m3-strong/40",
    heading: "text-level-m3-strong",
    title: "ระดับมัธยมศึกษาตอนต้น (ม.3)",
  },
};

const SUBJ_VAR: Record<Subject, string> = {
  math: "var(--subj-math)",
  thai: "var(--subj-thai)",
  eng: "var(--subj-eng)",
  sci: "var(--subj-sci)",
};

export interface OverviewPanelProps {
  schoolCode: string;
  schoolName: string;
  school: {
    amphoe: string | null;
    province: string | null;
    area: string | null;
    opened: string | null;
    teachers: number;
  } | null;
  teachersCount: number;
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  pending: Map<string, number>;
  onPickSubject: (level: Level, subject: Subject) => void;
  onOpenEssays: () => void;
  onOpenStudents: () => void;
  onSelectRoom: (room: string, level: Level) => void;
}

export function OverviewPanel({
  schoolCode,
  schoolName,
  school,
  teachersCount,
  students,
  rows,
  pending,
  onPickSubject,
  onOpenEssays,
  onOpenStudents,
  onSelectRoom,
}: OverviewPanelProps) {
  const report = useMemo(
    () => computeSchoolExecutiveReport(students, rows, pending, school?.teachers ?? teachersCount),
    [students, rows, pending, school?.teachers, teachersCount],
  );
  const actions = useMemo(
    () => computeTeacherActionItems(students, rows, pending),
    [students, rows, pending],
  );
  const levelTotals = useMemo(() => {
    const { activeStudents } = filterActiveSchoolData(students, rows);
    const counts: Record<Level, number> = { p6: 0, m3: 0 };
    for (const s of activeStudents) {
      counts[targetLevelForGrade(s.grade)] += 1;
    }
    return counts;
  }, [students, rows]);

  const { overview } = report;
  const hasActions =
    actions.pendingEssays > 0 ||
    actions.incompletePre1Students > 0 ||
    actions.crossLevelStudents > 0 ||
    actions.weakestStrand !== null;

  return (
    <div className="space-y-4">
      {/* School Banner + 5 KPI Cards */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-paper">
        <div className="bg-primary p-4 text-primary-foreground sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium opacity-85">แดชบอร์ดโรงเรียน · รหัส สพฐ. {schoolCode}</p>
            {school?.opened && (
              <p className="text-xs opacity-80">
                เปิดระบบ{" "}
                {new Date(school.opened).toLocaleDateString("th-TH", { dateStyle: "medium" })}
              </p>
            )}
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl">โรงเรียน{schoolName}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm opacity-90">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {school ? `อำเภอ${school.amphoe ?? "-"} จังหวัด${school.province ?? "-"}` : "กำลังโหลด…"}
            </span>
            {school?.area && <span>· {school.area}</span>}
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <KpiCard
            icon={<School className="h-4 w-4 text-muted-foreground" />}
            label="ครูในระบบ"
            value={`${report.teacherCount} คน`}
            sub="บัญชีครู"
          />
          <KpiCard
            icon={<Users className="h-4 w-4 text-muted-foreground" />}
            label="นักเรียนที่ใช้งาน"
            value={`${overview.activeStudentCount} คน`}
            sub={
              overview.inactiveCount > 0
                ? `ปิดบัญชี ${overview.inactiveCount} คน`
                : `ใช้งาน 7 วัน ${overview.active7d} จาก ${overview.activeStudentCount} คน`
            }
          />
          <KpiCard
            icon={<CheckCircle2 className="h-4 w-4 text-primary" />}
            label="สอบ PRE ครบ 4 วิชา"
            value={`${report.completedAll4Pre1Count} คน`}
            sub={`จากทั้งหมด ${overview.activeStudentCount} คน · เริ่มสอบ ≥1 วิชา ${report.startedPre1Count} คน`}
          />
          <KpiCard
            icon={<FileText className="h-4 w-4 text-muted-foreground" />}
            label="เฉลี่ย PRE ครั้งที่ 1"
            value={overview.avgPre1 !== null ? `${overview.avgPre1}%` : "ยังไม่มีคนสอบ"}
            sub={`ใช้งาน 7 วัน ${overview.active7d} คน`}
          />
          <button
            type="button"
            onClick={onOpenEssays}
            className="col-span-2 p-3 text-left transition hover:bg-secondary/50 sm:col-span-1 sm:p-4"
          >
            <div className="flex items-center justify-between gap-1">
              <PenLine
                className={cn(
                  "h-4 w-4",
                  overview.pendingCount > 0 ? "text-destructive" : "text-muted-foreground",
                )}
              />
              {overview.pendingCount > 0 && (
                <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                  ตรวจเลย
                </span>
              )}
            </div>
            <p className="mt-1 font-display text-2xl">{overview.pendingCount}</p>
            <p className="text-xs text-muted-foreground">ข้อเขียนรอตรวจ</p>
          </button>
        </div>
      </section>

      {/* Action Bar: สิ่งที่ครูควรทำวันนี้ */}
      <section
        aria-label="สิ่งที่ครูควรทำวันนี้"
        className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-5"
      >
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-primary" />
          <h2 className="font-display text-lg">สิ่งที่ครูควรทำวันนี้</h2>
        </div>

        {!hasActions ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" /> ทุกอย่างเรียบร้อยดี ไม่มีรายการค้างตรวจในขณะนี้
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {actions.pendingEssays > 0 && (
              <button
                type="button"
                onClick={onOpenEssays}
                className="group flex items-start justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-left transition hover:bg-destructive/10"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-destructive">ตรวจข้อเขียนค้าง</p>
                  <p className="mt-0.5 font-display text-lg leading-tight">
                    รอตรวจ {actions.pendingEssays} ข้อ
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">คลิกเพื่อตรวจทันที</p>
                </div>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-destructive transition group-hover:translate-x-0.5" />
              </button>
            )}

            {actions.incompletePre1Students > 0 && (
              <button
                type="button"
                onClick={onOpenStudents}
                className="group flex items-start justify-between gap-2 rounded-xl border border-highlight-strong/45 bg-highlight/25 p-3 text-left transition hover:bg-highlight/40"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">ติดตามสอบ PRE ครั้งที่ 1</p>
                  <p className="mt-0.5 font-display text-lg leading-tight">
                    ยังไม่ครบ 4 วิชา {actions.incompletePre1Students} จาก {overview.activeStudentCount}{" "}
                    คน
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">ดูรายชื่อนักเรียน</p>
                </div>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-foreground/70 transition group-hover:translate-x-0.5" />
              </button>
            )}

            {actions.crossLevelStudents > 0 && (
              <button
                type="button"
                onClick={onOpenStudents}
                className="group flex items-start justify-between gap-2 rounded-xl border border-level-m3-strong/45 bg-level-m3/60 p-3 text-left transition hover:bg-level-m3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-level-m3-strong">พบการสอบข้ามระดับ</p>
                  <p className="mt-0.5 font-display text-lg leading-tight">
                    {actions.crossLevelStudents} คน
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    สอบข้าม ป.6 ↔ ม.3 ตรวจสอบห้อง/ระดับ
                  </p>
                </div>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-level-m3-strong transition group-hover:translate-x-0.5" />
              </button>
            )}

            {actions.weakestStrand && (
              <button
                type="button"
                onClick={() =>
                  onPickSubject(actions.weakestStrand!.level, actions.weakestStrand!.subject)
                }
                className="group flex items-start justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-left transition hover:bg-primary/10"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-primary">
                    สาระที่ควรเร่งเสริม ({SUBJECT_NAMES[actions.weakestStrand.subject]}{" "}
                    {LEVEL_NAMES[actions.weakestStrand.level]})
                  </p>
                  <p className="mt-0.5 truncate font-display text-base leading-tight">
                    {actions.weakestStrand.strand}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    ตอบถูก <b className="text-destructive">{actions.weakestStrand.pct}%</b> ·{" "}
                    {actions.weakestStrand.n} ข้อ
                  </p>
                </div>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary transition group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        )}
      </section>

      {/* School-Wide 4-Subject Spider Web Radar Chart (ป.6 vs ม.3) */}
      <SchoolRadarChart students={students} rows={rows} />

      {/* 4-Subject × p6/m3 Clickable Cards in Tinted Level Containers */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <div>
          <h2 className="font-display text-xl">คะแนนรายวิชาแยกตามระดับชั้น</h2>
          <p className="text-sm text-muted-foreground">
            ค่าเฉลี่ย PRE O-NET ครั้งที่ 1 และผลสอบล่าสุด · คลิกที่วิชาเพื่อวิเคราะห์เจาะลึก
          </p>
        </div>

        <div className="mt-4 space-y-4">
          {TEACHER_LEVELS.map((lvl) => {
            const totalForLevel = levelTotals[lvl];
            return (
              <div
                key={lvl}
                className={cn("rounded-2xl border p-3.5 sm:p-4", LEVEL_BOX[lvl].container)}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 font-display text-xs font-bold",
                        LEVEL_BOX[lvl].badge,
                      )}
                    >
                      {LEVEL_NAMES[lvl]}
                    </span>
                    <p className={cn("text-sm font-bold", LEVEL_BOX[lvl].heading)}>
                      {LEVEL_BOX[lvl].title}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    นักเรียนในระดับนี้ <b>{totalForLevel}</b> คน
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {TEACHER_SUBJECTS.map((subj) => {
                    const c = report.grid[lvl][subj];
                    const ui = subjectUi(subj);
                    const Icon = ui.icon;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => onPickSubject(lvl, subj)}
                        className="group rounded-xl border border-border border-t-4 p-3.5 text-left transition hover:shadow-sm"
                        style={{
                          borderTopColor: SUBJ_VAR[subj],
                          backgroundColor: `color-mix(in oklab, ${SUBJ_VAR[subj]} 7%, var(--card))`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 text-sm font-bold",
                              ui.text,
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            {SUBJECT_NAMES[subj]}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                        </div>

                        <div className="mt-1.5 flex items-baseline gap-2">
                          {c.pre1 !== null ? (
                            <p className="font-display text-3xl leading-tight">
                              {c.pre1}
                              <span className="text-sm font-normal">%</span>
                            </p>
                          ) : (
                            <p className="font-display text-base leading-tight text-muted-foreground">
                              ยังไม่มีคนสอบ
                            </p>
                          )}
                          {c.delta !== null && c.delta !== 0 && (
                            <span
                              className={cn(
                                "rounded-full px-1.5 py-0.5 text-[11px] font-semibold",
                                c.delta > 0
                                  ? "bg-primary/15 text-primary"
                                  : "bg-destructive/15 text-destructive",
                              )}
                            >
                              {c.delta > 0 ? `+${c.delta}` : c.delta}%
                            </span>
                          )}
                        </div>

                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn("h-full rounded-full transition-all", ui.color)}
                            style={{ width: `${c.pre1 ?? 0}%` }}
                          />
                        </div>

                        <p className="mt-2 text-xs text-muted-foreground">
                          สอบแล้ว{" "}
                          <b>
                            {c.n}
                            {totalForLevel > 0 ? ` จาก ${totalForLevel}` : ""} คน
                          </b>
                          {c.now !== null ? (
                            <>
                              {" "}
                              · ล่าสุด <b>{c.now}%</b>
                            </>
                          ) : null}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Room Progress Table with Cross-Level Alert Badge */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <div>
          <h2 className="font-display text-xl">ความคืบหน้าการสอบ PRE O-NET รายห้อง</h2>
          <p className="text-sm text-muted-foreground">คลิกที่แถวห้องเพื่อเปิดรายชื่อนักเรียนในห้องนั้นทันที</p>
        </div>

        {!report.rooms.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            ยังไม่มีนักเรียนในระบบ ให้นักเรียนสมัครด้วยรหัสโรงเรียน <b>{schoolCode}</b>
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[660px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2">ห้อง</th>
                  <th className="py-2">ระดับเป้าหมาย</th>
                  <th className="py-2">เริ่มสอบ (≥1 วิชา)</th>
                  <th className="py-2">สอบครบ 4 วิชา</th>
                  <th className="py-2 text-right">เฉลี่ย PRE 1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.rooms.map((r) => {
                  const startedPct = Math.round(
                    (r.startedPre1Count / Math.max(1, r.studentCount)) * 100,
                  );
                  const all4Pct = Math.round(
                    (r.completedAll4Pre1Count / Math.max(1, r.studentCount)) * 100,
                  );
                  return (
                    <tr
                      key={r.room}
                      onClick={() => onSelectRoom(r.room, r.level)}
                      className="cursor-pointer transition hover:bg-secondary/50"
                    >
                      <td className="py-2.5 pr-2 font-semibold">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-primary underline-offset-2 hover:underline">
                            {r.room}
                          </span>
                          {r.crossLevelPre1Count > 0 && r.crossLevelTarget && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-level-m3-strong/40 bg-level-m3 px-2 py-0.5 text-[11px] font-semibold text-level-m3-strong">
                              <AlertTriangle className="h-3 w-3" />
                              สอบข้ามระดับ ({LEVEL_NAMES[r.crossLevelTarget]}) {r.crossLevelPre1Count}{" "}
                              คน
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-bold",
                            LEVEL_BOX[r.level].badge,
                          )}
                        >
                          {LEVEL_NAMES[r.level]}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <span className="font-medium">
                          {r.startedPre1Count} จาก {r.studentCount} คน
                        </span>{" "}
                        <span className="text-xs text-muted-foreground">({startedPct}%)</span>
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {r.completedAll4Pre1Count} จาก {r.studentCount} คน
                          </span>
                          <span className="text-xs text-muted-foreground">({all4Pct}%)</span>
                          <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-secondary sm:block">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${all4Pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-semibold">
                        {r.avgPre1 !== null ? (
                          `${r.avgPre1}%`
                        ) : (
                          <span className="text-xs font-normal text-muted-foreground">
                            ยังไม่มีคนสอบ
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Weak Strands Summary (<50%) */}
      {report.weakStrands.length > 0 && (
        <section className="rounded-2xl border border-destructive/30 bg-card p-4 shadow-paper sm:p-5">
          <h2 className="flex items-center gap-2 font-display text-lg">
            <AlertTriangle className="h-5 w-5 text-destructive" /> สาระที่ควรเร่งเสริม (&lt;50%)
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            สาระที่มีอัตราตอบถูกต่ำกว่า 50% จากผลสอบของนักเรียนในโรงเรียน · คลิกเพื่อดูรายละเอียดรายวิชา
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {report.weakStrands.slice(0, 8).map((ws) => {
              const ui = subjectUi(ws.subject);
              return (
                <button
                  key={`${ws.level}|${ws.subject}|${ws.strand}`}
                  type="button"
                  onClick={() => onPickSubject(ws.level, ws.subject)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-destructive/25 bg-destructive/5 px-3 py-1 text-xs transition hover:bg-destructive/15"
                >
                  <span className={cn("font-semibold", ui.text)}>
                    {SUBJECT_NAMES[ws.subject]} {LEVEL_NAMES[ws.level]}
                  </span>
                  <span>· {ws.strand}</span>
                  <span className="font-bold text-destructive">{ws.pct}%</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub?: string;
}) {
  return (
    <div className="p-3 sm:p-4">
      <div className="flex items-center gap-1.5">{icon}</div>
      <p className="mt-1 font-display text-xl sm:text-2xl">{value}</p>
      <p className="text-xs font-medium text-foreground/80">{label}</p>
      {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}
