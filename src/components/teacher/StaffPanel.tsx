import { useMemo, useState } from "react";
import { Check, Copy, MapPin, School, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { TPerson } from "@/components/teacher/ClassTools";
import type { Level } from "@/data/catalog";
import { classLabel } from "@/lib/assignments";
import { targetLevelForGrade, type TeacherStudent } from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const LEVEL_BADGE: Record<Level, string> = {
  p6: "bg-level-p6 text-level-p6-strong border border-level-p6-strong/30",
  m3: "bg-level-m3 text-level-m3-strong border border-level-m3-strong/35",
};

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
  onSelectRoom?: (room: string, level: Level) => void;
}

/** Focused school administration view: OBEC code copy card, school metadata, teachers list, and compact room headcount list. */
export function StaffPanel({
  schoolCode,
  schoolName,
  school,
  teachers,
  students,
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

  const activeStudents = useMemo(() => students.filter((s) => s.active), [students]);
  const inactiveCount = students.length - activeStudents.length;

  const rooms = useMemo(() => {
    const map = new Map<string, { level: Level; active: number; inactive: number }>();
    for (const s of students) {
      const label = classLabel(s.grade, s.room);
      const entry = map.get(label) ?? {
        level: targetLevelForGrade(s.grade),
        active: 0,
        inactive: 0,
      };
      if (s.active) entry.active += 1;
      else entry.inactive += 1;
      map.set(label, entry);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "th", { numeric: true }))
      .map(([room, data]) => ({ room, ...data }));
  }, [students]);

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

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg">
            <School className="h-5 w-5 text-primary" /> ครูในโรงเรียน ({teachers.length} คน)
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

        <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg">
              <Users className="h-5 w-5 text-primary" /> ห้องเรียนในระบบ ({rooms.length} ห้อง)
            </h2>
            <p className="text-xs text-muted-foreground">
              ใช้งาน {activeStudents.length} คน
              {inactiveCount > 0 ? ` · ปิดบัญชี ${inactiveCount} คน` : ""}
            </p>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            คลิกชื่อห้องเพื่อเปิดรายชื่อนักเรียนในห้องนั้น (ดูความคืบหน้า PRE ได้ในหมวดภาพรวม)
          </p>

          {!rooms.length ? (
            <p className="mt-3 text-sm text-muted-foreground">
              ยังไม่มีนักเรียนสมัคร ให้นักเรียนสมัครด้วยรหัสโรงเรียน <b>{schoolCode}</b>
            </p>
          ) : (
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {rooms.map((r) => (
                <li key={r.room}>
                  <button
                    type="button"
                    onClick={() => onSelectRoom?.(r.room, r.level)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3 py-2.5 text-left text-sm transition hover:bg-secondary/60"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-primary">{r.room}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold",
                          LEVEL_BADGE[r.level],
                        )}
                      >
                        {LEVEL_NAMES[r.level]}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      <b className="text-foreground">{r.active}</b> คน
                      {r.inactive > 0 ? ` (ปิด ${r.inactive})` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
