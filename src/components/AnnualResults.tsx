import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { Link } from "@tanstack/react-router";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import type { Attempt } from "@/lib/progress";
import { attemptPct } from "@/lib/skill";
import { ANNUAL_YEARS, annualRounds, annualSummary } from "@/lib/annual-results";

const subjects: Subject[] = ["math", "thai", "eng", "sci"];
const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
const config = Object.fromEntries(ANNUAL_YEARS.map((y, i) => [`y${y}`, { label: `ปี ${y}`, color: colors[i] ?? "var(--primary)" }]));

export function AnnualResults({ attempts, level, subject, teacher = false }: { attempts: Attempt[]; level: Level; subject: Subject; teacher?: boolean }) {
  const all = annualRounds(attempts, level);
  const data = subjects.map((s) => ({ subject: SUBJECT_NAMES[s], ...Object.fromEntries(ANNUAL_YEARS.map((y) => [`y${y}`, annualSummary(annualRounds(all, level, s, y)).average])) }));
  const summary = annualSummary(annualRounds(all, level, subject));
  return (
    <section className="min-w-0 space-y-4 border-y border-border py-5" aria-label="ผลสอบจริงรายปี">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl">ผลสอบจริงจับเวลา · 4 ปีย้อนหลัง</h2>
        <span className="text-sm text-muted-foreground">{level === "p6" ? "ป.6" : "ม.3"} · {all.length} ครั้ง</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <ChartContainer config={config} className="h-72 w-full">
            <RadarChart data={data} outerRadius="62%">
              <PolarGrid /><PolarAngleAxis dataKey="subject" tick={{ fontSize: 11 }} />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              {ANNUAL_YEARS.map((y) => <Radar key={y} name={`ปี ${y}`} dataKey={`y${y}`} stroke={`var(--color-y${y})`} fill={`var(--color-y${y})`} fillOpacity={0.08} connectNulls={false} dot />)}
            </RadarChart>
          </ChartContainer>
          <p className="text-center text-xs text-muted-foreground">คะแนนปรนัยเฉลี่ยทุกครั้ง แยกปีการศึกษา · อัตนัยแสดงแยกในผลสอบ</p>
        </div>
        <div className="space-y-3">
          <h3 className="font-semibold">{SUBJECT_NAMES[subject]} · วิเคราะห์จากทุกครั้ง</h3>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div><dt className="text-muted-foreground">สอบแล้ว</dt><dd className="font-display text-2xl">{summary.count} ครั้ง</dd></div>
            <div><dt className="text-muted-foreground">คะแนนเฉลี่ย</dt><dd className="font-display text-2xl">{summary.average ?? "–"}{summary.average !== null && "%"}</dd></div>
            <div><dt className="text-muted-foreground">คะแนนล่าสุด</dt><dd className="font-display text-2xl">{summary.latest ?? "–"}{summary.latest !== null && "%"}</dd></div>
          </dl>
          {!summary.count ? <p className="text-sm text-muted-foreground">ยังไม่มีผลสอบจริงจับเวลาของวิชานี้</p> : <>
            <p className="text-sm font-semibold">หัวข้อที่ตอบผิดจากทุกครั้ง</p>
            <ul className="space-y-1 text-sm">{summary.weak.map(([t, v]) => <li key={t}>{t} · ผิด {v.wrong}/{v.n}</li>)}</ul>
            {!summary.weak.length && <p className="text-sm text-success">ตอบถูกครบทุกข้อที่บันทึก</p>}
          </>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {ANNUAL_YEARS.map((y, index) => {
          const rounds = annualRounds(all, level, subject, y);
          const stats = annualSummary(rounds);
          return <details key={y} className="min-w-0 rounded-lg border border-border p-3">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-sm">
              <svg className="size-3 shrink-0" aria-hidden><circle cx="6" cy="6" r="5" fill={colors[index]} /></svg>
              <b>ปี {y}</b><span>{rounds.length} ครั้ง</span><span className="ml-auto font-semibold">เฉลี่ย {stats.average ?? "–"}{stats.average !== null && "%"}</span>
            </summary>
            {!rounds.length && <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีผลสอบ {SUBJECT_NAMES[subject]} ปีนี้</p>}
            {stats.change !== null && <p className="mt-3 text-sm">ครั้งแรก → ล่าสุด: {stats.change >= 0 ? "+" : ""}{stats.change} จุดเปอร์เซ็นต์</p>}
            <div className="mt-2 divide-y divide-border">
              {rounds.map((a, i) => {
                const weak = annualSummary([a]).weak;
                const earned = a.items.reduce((sum, it) => sum + (it.correct ? it.points : 0), 0);
                const total = a.items.reduce((sum, it) => sum + it.points, 0);
                return <details key={a.id} className="py-2 text-sm">
                  <summary className="cursor-pointer">ครั้งที่ {i + 1} · <b>{attemptPct(a)}%</b> · {new Date(a.at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</summary>
                  <p className="mt-2">คะแนนปรนัย {Number(earned.toFixed(2))}/{Number(total.toFixed(2))} · ใช้เวลา {Math.round((a.ms ?? 0) / 60000)} นาที</p>
                  <ul className="mt-1 space-y-1 text-muted-foreground">{weak.map(([t, v]) => <li key={t}>{t} · ผิด {v.wrong}/{v.n}</li>)}</ul>
                  {!weak.length && <p className="mt-1 text-success">ตอบถูกครบทุกข้อที่บันทึก</p>}
                  {!teacher && <Button asChild variant="outline" size="sm" className="mt-2"><Link to="/result/$id" params={{ id: a.id }}>ดูผลรายข้อ</Link></Button>}
                </details>;
              })}
            </div>
          </details>;
        })}
      </div>
    </section>
  );
}