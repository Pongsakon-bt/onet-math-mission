import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  MapPin,
  PenLine,
  School,
  Users,
} from "lucide-react";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import {
  TEACHER_LEVELS,
  TEACHER_SUBJECTS,
  computeSchoolExecutiveReport,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const SUBJ_UI: Record<Subject, { bg: string; text: string; border: string }> = {
  math: { bg: "bg-subj-math", text: "text-subj-math", border: "hover:border-subj-math/60" },
  thai: { bg: "bg-subj-thai", text: "text-subj-thai", border: "hover:border-subj-thai/60" },
  eng: { bg: "bg-subj-eng", text: "text-subj-eng", border: "hover:border-subj-eng/60" },
  sci: { bg: "bg-subj-sci", text: "text-subj-sci", border: "hover:border-subj-sci/60" },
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
  onSelectRoom,
}: OverviewPanelProps) {
  const report = useMemo(
    () => computeSchoolExecutiveReport(students, rows, pending, school?.teachers ?? teachersCount),
    [students, rows, pending, school?.teachers, teachersCount],
  );
  const { overview } = report;

  return (
    <div className="space-y-4">
      {/* School Banner + 5 KPI Cards */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-paper">
        <div className="bg-primary p-4 text-primary-foreground sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium opacity-85">ภาพรวมโรงเรียน · รหัส สพฐ. {schoolCode}</p>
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
            value={report.teacherCount}
            sub="บัญชีครู"
          />
          <KpiCard
            icon={<Users className="h-4 w-4 text-muted-foreground" />}
            label="นักเรียนที่ใช้งาน"
            value={overview.activeStudentCount}
            sub={
              overview.inactiveCount > 0
                ? `ปิดบัญชี ${overview.inactiveCount} คน`
                : `ใช้งาน 7 วันล่าสุด ${overview.active7d} คน`
            }
          />
          <KpiCard
            icon={<CheckCircle2 className="h-4 w-4 text-primary" />}
            label="สอบ PRE ครบ 4 วิชา"
            value={report.completedAll4Pre1Count}
            sub={`เริ่มสอบ ≥1 วิชา ${report.startedPre1Count} คน`}
          />
          <KpiCard
            icon={<FileText className="h-4 w-4 text-muted-foreground" />}
            label="เฉลี่ย PRE ครั้งที่ 1"
            value={overview.avgPre1 !== null ? `${overview.avgPre1}%` : "–"}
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

      {/* 4-Subject × p6/m3 Clickable Cards */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl">คะแนนรายวิชาแยกตามระดับชั้น</h2>
            <p className="text-sm text-muted-foreground">
              ค่าเฉลี่ย PRE O-NET ครั้งที่ 1 และผลสอบล่าสุด · คลิกที่วิชาเพื่อวิเคราะห์เจาะลึก
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-5">
          {TEACHER_LEVELS.map((lvl) => (
            <div key={lvl}>
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <span className="rounded-md bg-secondary px-2 py-0.5 font-display text-xs">
                  ระดับ {LEVEL_NAMES[lvl]}
                </span>
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {TEACHER_SUBJECTS.map((subj) => {
                  const c = report.grid[lvl][subj];
                  return (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => onPickSubject(lvl, subj)}
                      className={cn(
                        "group rounded-xl border border-border bg-background/60 p-3.5 text-left transition hover:bg-secondary/60",
                        SUBJ_UI[subj].border,
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className={cn("text-sm font-semibold", SUBJ_UI[subj].text)}>
                          {SUBJECT_NAMES[subj]}
                        </p>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <p className="font-display text-3xl leading-tight">
                          {c.pre1 ?? "–"}
                          {c.pre1 !== null && <span className="text-sm font-normal">%</span>}
                        </p>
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
                          className={cn("h-full rounded-full transition-all", SUBJ_UI[subj].bg)}
                          style={{ width: `${c.pre1 ?? 0}%` }}
                        />
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        สอบ PRE 1 แล้ว <b>{c.n}</b> คน · ล่าสุด{" "}
                        <b>{c.now !== null ? `${c.now}%` : "–"}</b>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Room Progress Table */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl">ความคืบหน้าการสอบ PRE O-NET รายห้อง</h2>
            <p className="text-sm text-muted-foreground">
              แสดงจำนวนนักเรียนที่เริ่มสอบอย่างน้อย 1 วิชา และสอบครบทั้ง 4 วิชาในระดับเป้าหมายของห้อง
            </p>
          </div>
        </div>

        {!report.rooms.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            ยังไม่มีนักเรียนในระบบ ให้นักเรียนสมัครด้วยรหัสโรงเรียน <b>{schoolCode}</b>
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2">ห้อง</th>
                  <th className="py-2">ระดับ</th>
                  <th className="py-2">นักเรียน</th>
                  <th className="py-2">เริ่มสอบ (อย่างน้อย 1 วิชา)</th>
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
                    <tr key={r.room} className="hover:bg-secondary/40">
                      <td className="py-2.5 font-semibold">
                        <button
                          type="button"
                          onClick={() => onSelectRoom(r.room, r.level)}
                          className="text-primary underline-offset-2 hover:underline"
                        >
                          {r.room}
                        </button>
                      </td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                          {LEVEL_NAMES[r.level]}
                        </span>
                      </td>
                      <td className="py-2.5">{r.studentCount} คน</td>
                      <td className="py-2.5">
                        <span className="font-medium">{r.startedPre1Count} คน</span>{" "}
                        <span className="text-xs text-muted-foreground">({startedPct}%)</span>
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{r.completedAll4Pre1Count} คน</span>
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
                        {r.avgPre1 !== null ? `${r.avgPre1}%` : "–"}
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
            {report.weakStrands.slice(0, 8).map((ws) => (
              <button
                key={`${ws.level}|${ws.subject}|${ws.strand}`}
                type="button"
                onClick={() => onPickSubject(ws.level, ws.subject)}
                className="inline-flex items-center gap-1.5 rounded-full border border-destructive/25 bg-destructive/5 px-3 py-1 text-xs transition hover:bg-destructive/15"
              >
                <span className={cn("font-semibold", SUBJ_UI[ws.subject].text)}>
                  {SUBJECT_NAMES[ws.subject]} {LEVEL_NAMES[ws.level]}
                </span>
                <span>· {ws.strand}</span>
                <span className="font-bold text-destructive">{ws.pct}%</span>
              </button>
            ))}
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
      <p className="mt-1 font-display text-2xl">{value}</p>
      <p className="text-xs font-medium text-foreground/80">{label}</p>
      {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}
