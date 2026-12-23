import { useState, type ComponentType } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ExternalLink,
  FileDown,
  FileText,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  PenLine,
  School,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MANUAL_PDF_URL = "/downloads/cool-quiz-onet-manual.pdf";

export type TeacherTab =
  "overview" | "subject" | "students" | "essays" | "tutoring" | "resources" | "staff" | "reports";

type NavItem = {
  id: TeacherTab;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string }>;
  accent?: string;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const TEACHER_NAV_GROUPS: NavGroup[] = [
  {
    title: "ติดตามผลการเรียน",
    items: [
      { id: "overview", label: "ภาพรวมโรงเรียน", shortLabel: "ภาพรวม", icon: LayoutDashboard },
      { id: "subject", label: "วิเคราะห์รายวิชา", shortLabel: "วิเคราะห์", icon: BarChart3 },
      { id: "students", label: "รายชื่อนักเรียน", shortLabel: "นักเรียน", icon: Users },
    ],
  },
  {
    title: "งานสอนและเครื่องมือครู",
    items: [
      { id: "essays", label: "ตรวจข้อเขียน", shortLabel: "ข้อเขียน", icon: PenLine },
      { id: "tutoring", label: "แผนการติวและตารางติว", shortLabel: "แผนติว", icon: CalendarDays },
      { id: "resources", label: "แหล่งเรียนรู้รายเรื่อง", shortLabel: "แหล่งเรียนรู้", icon: BookOpen },
    ],
  },
  {
    title: "จัดการโรงเรียนและรายงาน",
    items: [
      { id: "staff", label: "ครูและห้องเรียน", shortLabel: "ครู/ห้อง", icon: School },
      { id: "reports", label: "ศูนย์รายงาน PDF", shortLabel: "รายงาน PDF", icon: FileDown },
    ],
  },
];

const PRIMARY_MOBILE_ITEMS: (NavItem & { accent: string })[] = [
  {
    id: "overview",
    label: "ภาพรวมโรงเรียน",
    shortLabel: "ภาพรวม",
    icon: LayoutDashboard,
    accent: "var(--primary)",
  },
  {
    id: "subject",
    label: "วิเคราะห์รายวิชา",
    shortLabel: "วิเคราะห์",
    icon: BarChart3,
    accent: "var(--subj-math)",
  },
  {
    id: "students",
    label: "รายชื่อนักเรียน",
    shortLabel: "นักเรียน",
    icon: Users,
    accent: "var(--subj-eng)",
  },
  {
    id: "essays",
    label: "ตรวจข้อเขียน",
    shortLabel: "ข้อเขียน",
    icon: PenLine,
    accent: "var(--subj-thai)",
  },
];

const MORE_MOBILE_ITEMS: NavItem[] = [
  { id: "tutoring", label: "แผนการติวและตารางติว", shortLabel: "แผนติว", icon: CalendarDays },
  { id: "resources", label: "แหล่งเรียนรู้รายเรื่อง", shortLabel: "แหล่งเรียนรู้", icon: BookOpen },
  { id: "staff", label: "ครูและห้องเรียน", shortLabel: "ครูและห้องเรียน", icon: School },
  { id: "reports", label: "ศูนย์รายงาน PDF", shortLabel: "ศูนย์รายงาน PDF", icon: FileDown },
];

export interface TeacherNavProps {
  activeTab: TeacherTab | null;
  onSelect: (tab: TeacherTab) => void;
  pendingEssays?: number | undefined;
  teacherName: string;
  schoolName: string;
  onSignOut?: (() => void) | undefined;
}

/** Fixed desktop left sidebar for the 8-module school dashboard. */
export function TeacherSidebar({
  activeTab,
  onSelect,
  pendingEssays = 0,
  teacherName,
  schoolName,
  onSignOut,
}: TeacherNavProps) {
  return (
    <aside
      aria-label="เมนูแดชบอร์ดโรงเรียน"
      className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card/95 backdrop-blur lg:flex"
    >
      <div className="shrink-0 border-b border-border px-4 py-4">
        <p className="text-[11px] font-bold tracking-wide text-primary">แดชบอร์ดโรงเรียน</p>
        <p className="mt-1 truncate font-display text-lg font-bold leading-snug text-foreground">
          ครู{teacherName}
        </p>
        <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
          โรงเรียน{schoolName}
        </p>
      </div>

      <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {TEACHER_NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-2 rounded-xl border border-primary/20 bg-primary/10 px-3 py-1.5 font-display text-sm font-bold text-primary">
              {group.title}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const badge = item.id === "essays" && pendingEssays > 0 ? pendingEssays : null;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition",
                        active
                          ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                          : "text-foreground/85 hover:bg-secondary hover:text-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {badge !== null && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-bold leading-none",
                            active
                              ? "bg-primary-foreground text-primary"
                              : "bg-destructive text-destructive-foreground",
                          )}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
              {group.title === "จัดการโรงเรียนและรายงาน" && (
                <li>
                  <a
                    href={MANUAL_PDF_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-foreground/85 transition hover:bg-secondary hover:text-foreground"
                  >
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">คู่มือการใช้งาน (PDF)</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  </a>
                </li>
              )}
            </ul>
          </div>
        ))}
      </nav>

      {onSignOut && (
        <div className="shrink-0 border-t border-border p-3">
          <Button
            variant="destructive"
            size="sm"
            className="w-full justify-center font-semibold"
            onClick={onSignOut}
          >
            <LogOut className="h-4 w-4" /> ออกจากระบบ
          </Button>
        </div>
      )}
    </aside>
  );
}

/** Fixed mobile bottom tab bar with 5 color-highlighted thumb-friendly items and a "เพิ่มเติม" drawer. */
export function TeacherBottomBar({
  activeTab,
  onSelect,
  pendingEssays = 0,
  teacherName,
  schoolName,
  onSignOut,
}: TeacherNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE_MOBILE_ITEMS.some((i) => i.id === activeTab);
  const moreHighlighted = moreActive || moreOpen;
  const moreAccent = "var(--subj-sci)";

  return (
    <>
      {moreOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex flex-col justify-end bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-label="เมนูเพิ่มเติมแดชบอร์ดโรงเรียน"
            className="rounded-t-2xl border-t border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
              <div className="min-w-0">
                <p className="truncate font-display text-base font-bold">ครู{teacherName}</p>
                <p className="truncate text-xs text-muted-foreground">โรงเรียน{schoolName}</p>
              </div>
              <button
                type="button"
                aria-label="ปิดเมนู"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              {MORE_MOBILE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onSelect(item.id);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary/50 text-foreground hover:bg-secondary",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <a
                href={MANUAL_PDF_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMoreOpen(false)}
                className="flex w-full items-center gap-3 rounded-xl bg-secondary/50 px-3.5 py-2.5 text-left text-sm font-semibold text-foreground transition hover:bg-secondary"
              >
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <span className="flex-1">คู่มือการใช้งาน (PDF)</span>
                <ExternalLink className="h-4 w-4 shrink-0 opacity-60" />
              </a>
            </div>

            {onSignOut && (
              <div className="mt-4 border-t border-border pt-3">
                <Button
                  variant="destructive"
                  className="w-full justify-center font-semibold"
                  onClick={() => {
                    setMoreOpen(false);
                    onSignOut();
                  }}
                >
                  <LogOut className="h-4 w-4" /> ออกจากระบบ
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <nav
        aria-label="เมนูแดชบอร์ดโรงเรียน (มือถือ)"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-5">
          {PRIMARY_MOBILE_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badge = item.id === "essays" && pendingEssays > 0 ? pendingEssays : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelect(item.id);
                }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center px-1 py-1.5 text-[11px] transition",
                  active ? "font-bold" : "font-medium text-muted-foreground hover:text-foreground",
                )}
                style={active ? { color: item.accent } : undefined}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-b-full"
                    style={{ backgroundColor: item.accent }}
                  />
                )}
                <span
                  className="relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 transition"
                  style={
                    active
                      ? {
                          backgroundColor: `color-mix(in oklab, ${item.accent} 15%, transparent)`,
                        }
                      : undefined
                  }
                >
                  <span className="relative">
                    <Icon className={cn("h-5 w-5", active && "stroke-[2.5]")} />
                    {badge !== null && (
                      <span className="absolute -right-2.5 -top-1.5 rounded-full bg-destructive px-1.5 py-0.5 text-[9px] font-bold leading-none text-destructive-foreground">
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )}
                  </span>
                  <span className="truncate leading-tight">{item.shortLabel}</span>
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={cn(
              "relative flex flex-col items-center justify-center px-1 py-1.5 text-[11px] transition",
              moreHighlighted
                ? "font-bold"
                : "font-medium text-muted-foreground hover:text-foreground",
            )}
            style={moreHighlighted ? { color: moreAccent } : undefined}
          >
            {moreHighlighted && (
              <span
                aria-hidden
                className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-b-full"
                style={{ backgroundColor: moreAccent }}
              />
            )}
            <span
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 transition"
              style={
                moreHighlighted
                  ? { backgroundColor: `color-mix(in oklab, ${moreAccent} 15%, transparent)` }
                  : undefined
              }
            >
              <MoreHorizontal className={cn("h-5 w-5", moreHighlighted && "stroke-[2.5]")} />
              <span className="leading-tight">เพิ่มเติม</span>
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
