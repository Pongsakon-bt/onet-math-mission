import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, GraduationCap, School, Users } from "lucide-react";
import { getHomeUsageStats, type HomeUsageStatsData } from "@/lib/home-stats.functions";

const STAT_CARDS = [
  {
    key: "schools" as const,
    label: "โรงเรียนที่ใช้งาน",
    icon: School,
    tone: "var(--subj-math)",
  },
  {
    key: "teachers" as const,
    label: "ครู",
    icon: GraduationCap,
    tone: "var(--subj-thai)",
  },
  {
    key: "students" as const,
    label: "นักเรียน",
    icon: Users,
    tone: "var(--subj-eng)",
  },
  {
    key: "attempts" as const,
    label: "ครั้งที่ทำข้อสอบ",
    icon: ClipboardCheck,
    tone: "var(--subj-sci)",
  },
] as const;

export function HomeUsageStatsView({
  stats,
  isLoading = false,
}: {
  stats: HomeUsageStatsData | null | undefined;
  isLoading?: boolean;
}) {
  if (!isLoading && !stats) return null;

  return (
    <section aria-label="สถิติการใช้งานระบบ" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {STAT_CARDS.map((card) => {
        const value = stats ? stats[card.key].toLocaleString("th-TH") : "–";
        return (
          <div
            key={card.key}
            className="rounded-2xl border-2 p-4 shadow-paper"
            style={{
              backgroundColor: `color-mix(in oklab, ${card.tone} 9%, var(--card))`,
              borderColor: `color-mix(in oklab, ${card.tone} 35%, var(--border))`,
              borderTopWidth: "4px",
              borderTopColor: card.tone,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground/80">{card.label}</p>
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-primary-foreground"
                style={{ backgroundColor: card.tone }}
                aria-hidden="true"
              >
                <card.icon className="h-4 w-4" />
              </span>
            </div>
            <p
              className="mt-2 font-display text-3xl leading-none tabular-nums sm:text-4xl"
              style={{ color: card.tone }}
            >
              {value}
            </p>
          </div>
        );
      })}
    </section>
  );
}

export function HomeUsageStats() {
  const { data, isLoading } = useQuery({
    queryKey: ["home-usage-stats"],
    queryFn: () => getHomeUsageStats(),
    staleTime: 60_000,
    retry: 1,
  });

  return <HomeUsageStatsView stats={data} isLoading={isLoading} />;
}
