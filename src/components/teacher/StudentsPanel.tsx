import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { KeyRound, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { subjectUi } from "@/components/subject-ui";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { classLabel } from "@/lib/assignments";
import {
  TEACHER_LEVELS,
  TEACHER_SUBJECTS,
  computeStudentMatrix,
  matchesRoomFilter,
  targetLevelForGrade,
  type StudentSubjectCell,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "complete4" | "incomplete" | "notStarted" | "inactive";

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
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

const SUBJ_SHORT: Record<Subject, string> = {
  math: "คณิต",
  thai: "ไทย",
  eng: "อังกฤษ",
  sci: "วิทย์",
};

const SUBJ_HEADER_BG: Record<Subject, string> = {
  math: "var(--subj-math)",
  thai: "var(--subj-thai)",
  eng: "var(--subj-eng)",
  sci: "var(--subj-sci)",
};

export interface StudentsPanelProps {
  schoolCode: string;
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  pending: Map<string, number>;
  level: Level;
  room: string;
  onChangeLevel: (level: Level) => void;
  onChangeRoom: (room: string) => void;
  onResetPassword: (student: TeacherStudent) => void;
  onMoveRoom: (student: TeacherStudent) => void;
  onToggleActive: (student: TeacherStudent) => void;
}

export function StudentsPanel({
  schoolCode,
  students,
  rows,
  pending,
  level,
  room,
  onChangeLevel,
  onChangeRoom,
  onResetPassword,
  onMoveRoom,
  onToggleActive,
}: StudentsPanelProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [levelScope, setLevelScope] = useState<"level" | "all">("level");

  const matrix = useMemo(
    () => computeStudentMatrix(students, rows, pending, level),
    [students, rows, pending, level],
  );

  const rooms = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (levelScope === "level" && targetLevelForGrade(s.grade) !== level) continue;
      set.add(classLabel(s.grade, s.room));
    }
    return [...set].sort((a, b) => a.localeCompare(b, "th", { numeric: true }));
  }, [students, levelScope, level]);

  const effectiveRoom = room !== "all" && !rooms.includes(room) ? "all" : room;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matrix.filter((row) => {
      const s = row.student;
      if (levelScope === "level" && targetLevelForGrade(s.grade) !== level) return false;
      if (!matchesRoomFilter(s, effectiveRoom)) return false;

      if (statusFilter === "inactive") {
        if (s.active) return false;
      } else if (statusFilter === "complete4") {
        if (!s.active || row.completedPre1Subjects < 4) return false;
      } else if (statusFilter === "incomplete") {
        if (!s.active || row.completedPre1Subjects === 0 || row.completedPre1Subjects >= 4)
          return false;
      } else if (statusFilter === "notStarted") {
        if (!s.active || row.completedPre1Subjects > 0) return false;
      }

      if (q) {
        const fullName = `${s.first} ${s.last}`.toLowerCase();
        const rLabel = classLabel(s.grade, s.room).toLowerCase();
        if (!fullName.includes(q) && !rLabel.includes(q)) return false;
      }
      return true;
    });
  }, [matrix, levelScope, level, effectiveRoom, statusFilter, query]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 font-display text-xl sm:text-2xl">
              <Users className="h-5 w-5 text-primary" /> รายชื่อนักเรียน ({filtered.length} คน)
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-bold",
                  LEVEL_PILL[level].badge,
                )}
              >
                ผลสอบระดับ {LEVEL_NAMES[level]}
              </span>
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              ตารางคะแนน 4 วิชาในแถวเดียว · กดชื่อเพื่อดูผลรายบุคคลและตรวจข้อเขียน
            </p>
          </div>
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
                ระดับ {LEVEL_NAMES[l]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อ-สกุล หรือห้อง..."
              className="pl-8"
              aria-label="ค้นหาชื่อนักเรียนหรือห้อง"
            />
          </div>

          <select
            aria-label="ขอบเขตระดับชั้น"
            value={levelScope}
            onChange={(e) => {
              setLevelScope(e.target.value as "level" | "all");
              onChangeRoom("all");
            }}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="level">เฉพาะนักเรียนระดับ {LEVEL_NAMES[level]}</option>
            <option value="all">นักเรียนทั้งโรงเรียน</option>
          </select>

          <select
            aria-label="เลือกห้อง"
            value={effectiveRoom}
            onChange={(e) => onChangeRoom(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="all">ทุกห้อง</option>
            {rooms.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="กรองสถานะ"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="all">ทุกสถานะ</option>
            <option value="complete4">สอบ PRE ครบ 4 วิชา</option>
            <option value="incomplete">สอบแล้ว 1–3 วิชา</option>
            <option value="notStarted">ยังไม่เริ่มสอบ PRE</option>
            <option value="inactive">บัญชีที่ปิดอยู่</option>
          </select>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        {!students.length ? (
          <p className="text-sm text-muted-foreground">
            ยังไม่มีนักเรียนสมัคร ให้นักเรียนสมัครด้วยรหัสโรงเรียน <b>{schoolCode}</b>
          </p>
        ) : !filtered.length ? (
          <p className="text-sm text-muted-foreground">ไม่พบนักเรียนที่ตรงกับเงื่อนไขการค้นหา</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2">ชื่อ-สกุล</th>
                  <th className="py-2">ห้อง</th>
                  {TEACHER_SUBJECTS.map((subj) => {
                    const ui = subjectUi(subj);
                    const Icon = ui.icon;
                    return (
                      <th
                        key={subj}
                        className="px-1.5 py-2 text-center"
                        title={SUBJECT_NAMES[subj]}
                      >
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold",
                            ui.text,
                          )}
                          style={{
                            backgroundColor: `color-mix(in oklab, ${SUBJ_HEADER_BG[subj]} 12%, var(--card))`,
                          }}
                        >
                          <Icon className="h-3 w-3" />
                          {SUBJ_SHORT[subj]}
                        </span>
                      </th>
                    );
                  })}
                  <th className="py-2 text-right">ใช้งานล่าสุด</th>
                  <th className="py-2 text-right">จัดการบัญชี</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((row) => {
                  const s = row.student;
                  const studentLevel = targetLevelForGrade(s.grade);
                  return (
                    <tr
                      key={s.id}
                      className={cn("hover:bg-secondary/40", !s.active && "opacity-60")}
                    >
                      <td className="py-2.5 pr-2 font-semibold">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            to="/teacher/$studentId"
                            params={{ studentId: s.id }}
                            search={{ level: studentLevel }}
                            className="text-primary underline-offset-2 hover:underline"
                          >
                            {s.first} {s.last}
                          </Link>
                          {!s.active && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-normal text-muted-foreground">
                              ปิดบัญชี
                            </span>
                          )}
                          {row.pendingEssays > 0 && (
                            <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                              รอตรวจ {row.pendingEssays}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-2.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-semibold",
                            LEVEL_PILL[studentLevel].badge,
                          )}
                        >
                          {classLabel(s.grade, s.room)}
                        </span>
                      </td>
                      {TEACHER_SUBJECTS.map((subj) => (
                        <td key={subj} className="py-2.5 text-center">
                          <ScoreCell cell={row.bySubject[subj]} />
                        </td>
                      ))}
                      <td className="whitespace-nowrap py-2.5 text-right text-xs text-muted-foreground">
                        {row.lastActiveAt
                          ? new Date(row.lastActiveAt).toLocaleDateString("th-TH")
                          : "–"}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pl-2 text-right">
                        <Button size="sm" variant="ghost" onClick={() => onResetPassword(s)}>
                          <KeyRound className="h-3.5 w-3.5" /> รหัสใหม่
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => onMoveRoom(s)}>
                          ย้ายห้อง
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => onToggleActive(s)}>
                          {s.active ? "ปิดบัญชี" : "เปิดบัญชี"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ScoreCell({ cell }: { cell: StudentSubjectCell }) {
  if (cell.latestPct === null) {
    return <span className="text-xs text-muted-foreground">ยังไม่สอบ</span>;
  }
  const badgeTone =
    cell.latestPct < 50
      ? "bg-destructive/15 text-destructive"
      : cell.latestPct < 75
        ? "bg-highlight-strong/30 text-foreground"
        : "bg-primary/15 text-primary";
  return (
    <div className="inline-flex flex-col items-center">
      <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", badgeTone)}>
        {cell.latestPct}%
      </span>
      {cell.pre1Pct !== null && cell.pre1Pct !== cell.latestPct && (
        <span className="mt-0.5 text-[10px] text-muted-foreground">PRE1 {cell.pre1Pct}%</span>
      )}
    </div>
  );
}
