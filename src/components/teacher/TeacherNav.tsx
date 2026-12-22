import {
  BarChart3,
  BookOpen,
  CalendarDays,
  FileDown,
  LayoutDashboard,
  LogOut,
  PenLine,
  School,
  Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type TeacherTab =
  "overview" | "subject" | "students" | "essays" | "tutoring" | "resources" | "staff" | "reports";

type NavItem = {
  id: TeacherTab;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string }>;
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
      { id: "subject", label: "วิเคราะห์รายวิชา", shortLabel: "รายวิชา", icon: BarChart3 },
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

export interface TeacherNavProps {
  activeTab: TeacherTab;
  onSelect: (tab: TeacherTab) => void;
  pendingEssays?: number | undefined;
  teacherName: string;
  schoolName: string;
  onSignOut?: (() => void) | undefined;
}

/** Pinned desktop left sidebar for the 8-module school dashboard. */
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
      className="no-print hidden lg:sticky lg:top-0 lg:flex lg:h-full lg:w-64 lg:shrink-0 lg:flex-col lg:overflow-hidden border-r border-border bg-card/95"
    >
      <div className="shrink-0 border-b border-border px-4 py-4">
        <p className="text-xs font-semibold text-primary">แดชบอร์ดโรงเรียน</p>
        <p className="mt-0.5 truncate font-display text-base leading-snug">โรงเรียน{schoolName}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">ครู{teacherName}</p>
      </div>

      <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {TEACHER_NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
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
            </ul>
          </div>
        ))}
      </nav>

      {onSignOut && (
        <div className="shrink-0 border-t border-border p-3">
          <Button variant="outline" size="sm" className="w-full justify-start" onClick={onSignOut}>
            <LogOut className="h-4 w-4" /> ออกจากระบบ
          </Button>
        </div>
      )}
    </aside>
  );
}

/** Mobile sticky horizontal scrollable category bar for the 8-module school dashboard. */
export function TeacherMobileNav({
  activeTab,
  onSelect,
  pendingEssays = 0,
  onSignOut,
}: Pick<TeacherNavProps, "activeTab" | "onSelect" | "pendingEssays" | "onSignOut">) {
  return (
    <div className="no-print sticky top-0 z-20 shrink-0 border-b border-border bg-card/95 backdrop-blur lg:hidden">
      <div className="flex items-center gap-2 overflow-x-auto px-3 py-2.5">
        {TEACHER_NAV_GROUPS.map((group, gi) => (
          <div key={group.title} className="flex shrink-0 items-center gap-1.5">
            {gi > 0 && <span className="mx-1 h-5 w-px bg-border" aria-hidden />}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const badge = item.id === "essays" && pendingEssays > 0 ? pendingEssays : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-background text-foreground/85 hover:bg-secondary",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.shortLabel}</span>
                  {badge !== null && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                        active
                          ? "bg-primary-foreground text-primary"
                          : "bg-destructive text-destructive-foreground",
                      )}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {onSignOut && (
          <>
            <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden />
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-secondary"
              aria-label="ออกจากระบบ"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>ออก</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
