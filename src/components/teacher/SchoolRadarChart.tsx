import { useMemo } from "react";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { Radar as RadarIcon } from "lucide-react";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { Level } from "@/data/catalog";
import {
  TEACHER_LEVELS,
  computeSchoolSpiderData,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

const LEVEL_THEME: Record<
  Level,
  {
    short: string;
    title: string;
    container: string;
    badge: string;
    pre1Color: string;
    pre2Color: string;
  }
> = {
  p6: {
    short: "ป.6",
    title: "ระดับประถมศึกษา (ป.6)",
    container: "border-level-p6-strong/30 bg-level-p6/30",
    badge: "border-level-p6-strong/35 bg-level-p6 text-level-p6-strong",
    pre1Color: "var(--level-p6-strong)",
    pre2Color: "var(--subj-eng)",
  },
  m3: {
    short: "ม.3",
    title: "ระดับมัธยมศึกษาตอนต้น (ม.3)",
    container: "border-level-m3-strong/35 bg-level-m3/30",
    badge: "border-level-m3-strong/40 bg-level-m3 text-level-m3-strong",
    pre1Color: "var(--nav-active)",
    pre2Color: "var(--subj-sci)",
  },
};

export interface SchoolRadarChartProps {
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
}

/** Side-by-side ป.6 (Blue) and ม.3 (Orange) school-wide 4-subject spider web comparing PRE 1 vs PRE 2. */
export function SchoolRadarChart({ students, rows }: SchoolRadarChartProps) {
  const byLevel = useMemo(
    () => ({
      p6: computeSchoolSpiderData(students, rows, "p6"),
      m3: computeSchoolSpiderData(students, rows, "m3"),
    }),
    [students, rows],
  );

  return (
    <section
      aria-label="ภาพรวมผลสอบทั้งโรงเรียน (ใยแมงมุม 4 วิชา)"
      className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl">
            <RadarIcon className="h-5 w-5 text-primary" /> ภาพรวมผลสอบทั้งโรงเรียน (ใยแมงมุม 4 วิชา)
          </h2>
          <p className="text-sm text-muted-foreground">
            เปรียบเทียบคะแนนเฉลี่ย PRE O-NET ครั้งที่ 1 (Pre-test) และครั้งที่ 2 (Post-test) แยกระดับ ป.6 และ ม.3
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        {TEACHER_LEVELS.map((lvl) => {
          const items = byLevel[lvl];
          const theme = LEVEL_THEME[lvl];
          const hasPre1 = items.some((x) => x.pre1 !== null);
          const hasPre2 = items.some((x) => x.pre2 !== null);
          const chartData = items.map((x) => ({
            subject: x.subjectName,
            pre1: x.pre1 ?? 0,
            pre2: x.pre2 ?? 0,
            hasPre1: x.pre1 !== null,
            hasPre2: x.pre2 !== null,
          }));

          const config = {
            pre1: { label: "PRE ครั้งที่ 1 (Pre-test)", color: theme.pre1Color },
            pre2: { label: "PRE ครั้งที่ 2 (Post-test)", color: theme.pre2Color },
          };

          return (
            <div key={lvl} className={cn("flex flex-col rounded-2xl border p-4", theme.container)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 font-display text-xs font-bold",
                      theme.badge,
                    )}
                  >
                    {theme.short}
                  </span>
                  <h3 className="font-display text-base font-bold">{theme.title}</h3>
                </div>
                <span className="text-xs text-muted-foreground">
                  {hasPre2 ? "เทียบ Pre-test vs Post-test" : "ผล PRE ครั้งที่ 1"}
                </span>
              </div>

              {!hasPre1 && !hasPre2 ? (
                <div className="flex h-60 items-center justify-center text-center text-sm text-muted-foreground">
                  ยังไม่มีผลสอบ PRE O-NET ในระดับ {theme.short}
                </div>
              ) : (
                <ChartContainer config={config} className="mx-auto mt-2 h-64 w-full">
                  <RadarChart data={chartData} outerRadius="66%">
                    <PolarGrid />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 12 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    {hasPre1 && (
                      <Radar
                        name="PRE ครั้งที่ 1 (Pre-test)"
                        dataKey="pre1"
                        stroke="var(--color-pre1)"
                        fill="var(--color-pre1)"
                        fillOpacity={0.28}
                        strokeWidth={2.5}
                        dot
                      />
                    )}
                    {hasPre2 && (
                      <Radar
                        name="PRE ครั้งที่ 2 (Post-test)"
                        dataKey="pre2"
                        stroke="var(--color-pre2)"
                        fill="var(--color-pre2)"
                        fillOpacity={0.22}
                        strokeWidth={2.5}
                        strokeDasharray="4 3"
                        dot
                      />
                    )}
                  </RadarChart>
                </ChartContainer>
              )}

              <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-border/60 pt-2.5 text-xs">
                {items.map((x) => (
                  <div
                    key={x.subject}
                    className="flex items-center justify-between gap-1 rounded-lg bg-card/80 px-2.5 py-1.5"
                  >
                    <span className="truncate font-semibold">{x.subjectName}</span>
                    <span className="shrink-0 text-right">
                      {x.pre1 !== null ? (
                        <>
                          <b>{x.pre1}%</b>
                          {x.pre2 !== null && <span className="text-primary"> → {x.pre2}%</span>}
                        </>
                      ) : x.pre2 !== null ? (
                        <b className="text-primary">{x.pre2}%</b>
                      ) : (
                        <span className="text-muted-foreground">ยังไม่มี</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
