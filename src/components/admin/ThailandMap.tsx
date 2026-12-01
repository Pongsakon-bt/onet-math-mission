import { useState } from "react";
import { PROVINCES } from "@/data/thai-provinces";

export type ProvinceStat = { province: string; schools: number; students: number; avg: number | null };

const [LAT0, LAT1, LON0, LON1] = [5.4, 20.6, 97.2, 105.8];
const W = 300, H = 520;
const xy = (lat: number, lon: number) => [((lon - LON0) / (LON1 - LON0)) * W, ((LAT1 - lat) / (LAT1 - LAT0)) * H] as const;
const color = (avg: number | null) => avg == null ? "#64748b" : avg >= 75 ? "#16a34a" : avg >= 50 ? "#f59e0b" : "#dc2626";

/** Bubble map of Thailand: every province is a dot at its capital; size = students, colour = average score. */
export function ThailandMap({ stats, selected, onSelect }: { stats: ProvinceStat[]; selected: string; onSelect: (p: string) => void }) {
  const byName = new Map(stats.map((s) => [s.province, s]));
  const max = Math.max(1, ...stats.map((s) => s.students));
  const [hover, setHover] = useState<string | null>(null);
  const key = hover ?? selected;
  const info = key ? byName.get(key) ?? { province: key, schools: 0, students: 0, avg: null } : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-[520px] max-h-[70vh] w-auto" role="img" aria-label="แผนที่ประเทศไทยรายจังหวัด">
        {Object.entries(PROVINCES).map(([name, [lat, lon]]) => {
          const [x, y] = xy(lat, lon);
          const s = byName.get(name);
          const r = s && s.students ? 5 + 13 * Math.sqrt(s.students / max) : s ? 5 : 3.2;
          const active = name === selected || name === hover;
          return (
            <circle key={name} cx={x} cy={y} r={r} fill={s ? color(s.avg) : "#cbd5e1"} fillOpacity={s ? 0.75 : 1}
              stroke={active ? "#0f172a" : "#ffffff"} strokeWidth={active ? 2 : 1}
              className="cursor-pointer" onMouseEnter={() => setHover(name)} onMouseLeave={() => setHover(null)}
              onClick={() => onSelect(name === selected ? "" : name)}><title>{name}</title></circle>
          );
        })}
      </svg>
      {info && (
        <div className="pointer-events-none absolute left-2 top-2 rounded-xl border border-border bg-card/95 p-3 text-sm shadow-sm">
          <p className="font-semibold">{info.province}</p>
          <p className="text-muted-foreground">{info.schools} โรงเรียน · {info.students} นักเรียน</p>
          <p className="text-muted-foreground">คะแนนเฉลี่ย {info.avg == null ? "-" : `${info.avg}%`}</p>
        </div>
      )}
      <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded-full bg-[#16a34a]" />≥75%</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded-full bg-[#f59e0b]" />50–74%</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded-full bg-[#dc2626]" />&lt;50%</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded-full bg-[#cbd5e1]" />ยังไม่มีโรงเรียน</span>
        <span>ขนาดวง = จำนวนนักเรียน</span>
      </div>
    </div>
  );
}
