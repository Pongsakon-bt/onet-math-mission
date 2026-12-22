import { useMemo, useState } from "react";
import { Check, Copy, MapPin, School, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { TPerson } from "@/components/teacher/ClassTools";
import type { Level } from "@/data/catalog";
import {
  computeRoomProgress,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";

export interface StaffPanelProps {
  schoolCode: string;
  schoolName: string;
  school: {
    amphoe: string | null;
    province: string | null;
    area: string | null;
    opened: string | null;
    teachers: number;
  } | null;
  teachers: TPerson[];
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  onSelectRoom?: (room: string, level: Level) => void;
}

export function StaffPanel({
  schoolCode,
  schoolName,
  school,
  teachers,
  students,
  rows,
  onSelectRoom,
}: StaffPanelProps) {
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(schoolCode);
      setCopied(true);
      toast.success("คัดลอกรหัสโรงเรียนแล้ว");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("คัดลอกไม่สำเร็จ กรุณาคัดลอกด้วยตนเอง");
    }
  };

  const activeCount = useMemo(() => students.filter((s) => s.active).length, [students]);
  const inactiveCount = students.length - activeCount;

  const rooms = useMemo(() => computeRoomProgress(students, rows), [students, rows]);

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-paper">
        <div className="bg-primary p-4 text-primary-foreground sm:p-6">
          <p className="text-xs font-medium opacity-85">ข้อมูลโรงเรียนและรหัสสมัครสมาชิก</p>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl">โรงเรียน{schoolName}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm opacity-90">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {school
                ? `อำเภอ${school.amphoe ?? "-"} จังหวัด${school.province ?? "-"}`
                : "กำลังโหลดข้อมูลโรงเรียน…"}
            </span>
            {school?.area && <span>· {school.area}</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">รหัสโรงเรียน สพฐ. 10 หลัก</p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-wider sm:text-3xl">
              {schoolCode}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              แจ้งรหัสนี้ให้นักเรียนและครูในโรงเรียนใช้ยืนยันโรงเรียนตอนสมัครสมาชิก
            </p>
          </div>
          <Button onClick={() => void copyCode()} variant={copied ? "secondary" : "default"}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "คัดลอกแล้ว" : "คัดลอกรหัสโรงเรียน"}
          </Button>
        </div>

        {school?.opened && (
          <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground sm:px-6">
            เปิดระบบโรงเรียนเมื่อ{" "}
            {new Date(school.opened).toLocaleDateString("th-TH", { dateStyle: "long" })}
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-lg">
            <School className="h-5 w-5 text-primary" /> ครูในโรงเรียน ({teachers.length})
          </h2>
          {!teachers.length ? (
            <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีรายชื่อครู</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {teachers.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-xs font-bold text-primary">
                    {t.first.slice(0, 1)}
                  </span>
                  <span className="font-semibold">
                    ครู{t.first} {t.last}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6 lg:col-span-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg">
              <Users className="h-5 w-5 text-primary" /> สรุปห้องเรียน ({rooms.length} ห้อง)
            </h2>
            <p className="text-xs text-muted-foreground">
              นักเรียนที่ใช้งาน {activeCount} คน{inactiveCount > 0 ? ` · ปิดบัญชี ${inactiveCount} คน` : ""}
            </p>
          </div>

          {!rooms.length ? (
            <p className="mt-3 text-sm text-muted-foreground">
              ยังไม่มีนักเรียนสมัคร ให้นักเรียนสมัครด้วยรหัสโรงเรียน <b>{schoolCode}</b>
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[440px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2">ห้อง</th>
                    <th className="py-2">นักเรียน</th>
                    <th className="py-2">เริ่มสอบ PRE (≥1 วิชา)</th>
                    <th className="py-2">ครบ 4 วิชา</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rooms.map((r) => (
                    <tr key={r.room} className="hover:bg-secondary/40">
                      <td className="py-2 font-semibold">
                        {onSelectRoom ? (
                          <button
                            type="button"
                            onClick={() => onSelectRoom(r.room, r.level)}
                            className="text-primary underline-offset-2 hover:underline"
                          >
                            {r.room}
                          </button>
                        ) : (
                          r.room
                        )}
                      </td>
                      <td className="py-2">{r.studentCount} คน</td>
                      <td className="py-2">
                        {r.startedPre1Count} คน{" "}
                        <span className="text-xs text-muted-foreground">
                          ({Math.round((r.startedPre1Count / Math.max(1, r.studentCount)) * 100)}%)
                        </span>
                      </td>
                      <td className="py-2">
                        <span className="font-semibold">{r.completedAll4Pre1Count} คน</span>{" "}
                        <span className="text-xs text-muted-foreground">
                          (
                          {Math.round(
                            (r.completedAll4Pre1Count / Math.max(1, r.studentCount)) * 100,
                          )}
                          %)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
