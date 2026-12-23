import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  ExternalLink,
  FileText,
  GraduationCap,
  History,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { classLabel } from "@/lib/assignments";
import { targetLevelForGrade } from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

const MANUAL_PDF_URL = "/downloads/cool-quiz-onet-manual.pdf";

export type StudentActiveKey = "overview" | "practice" | "history" | "p6" | "m3" | "home" | null;

export interface StudentNavProps {
  activeKey: StudentActiveKey;
  studentName: string;
  grade: string | null;
  room: string | null;
  schoolName: string;
  onSignOut: () => void;
}

/** Fixed desktop left sidebar for signed-in students. */
export function StudentSidebar({
  activeKey,
  studentName,
  grade,
  room,
  schoolName,
  onSignOut,
}: StudentNavProps) {
  const targetLevel = targetLevelForGrade(grade);
  const levelBadgeCls =
    targetLevel === "m3"
      ? "border-level-m3-strong/40 bg-level-m3 text-level-m3-strong"
      : "border-level-p6-strong/35 bg-level-p6 text-level-p6-strong";

  return (
    <aside
      aria-label="เมนูนักเรียน"
      className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card/95 backdrop-blur lg:flex"
    >
      <div className="shrink-0 border-b border-border px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold tracking-wide text-primary">นักเรียน</p>
          <span
            className={cn("rounded-full border px-2 py-0.5 text-[11px] font-bold", levelBadgeCls)}
          >
            {classLabel(grade, room)}
          </span>
        </div>
        <p className="mt-1 truncate font-display text-lg font-bold leading-snug text-foreground">
          {studentName}
        </p>
        {schoolName && (
          <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
            โรงเรียน{schoolName}
          </p>
        )}
      </div>

      <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4">
        <div>
          <p className="mb-2 rounded-xl border border-primary/20 bg-primary/10 px-3 py-1.5 font-display text-sm font-bold text-primary">
            แดชบอร์ดของฉัน
          </p>
          <ul className="space-y-1">
            <li>
              <Link
                to="/dashboard"
                search={{ tab: "overview" }}
                aria-current={activeKey === "overview" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                  activeKey === "overview"
                    ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                    : "text-foreground/85 hover:bg-secondary hover:text-foreground",
                )}
              >
                <LayoutGrid className="h-4 w-4 shrink-0" />
                <span>ภาพรวม</span>
              </Link>
            </li>
            <li>
              <Link
                to="/dashboard"
                search={{ tab: "practice" }}
                aria-current={activeKey === "practice" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                  activeKey === "practice"
                    ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                    : "text-foreground/85 hover:bg-secondary hover:text-foreground",
                )}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>ฝึกและเรียน</span>
              </Link>
            </li>
            <li>
              <Link
                to="/dashboard"
                search={{ tab: "history" }}
                aria-current={activeKey === "history" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                  activeKey === "history"
                    ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                    : "text-foreground/85 hover:bg-secondary hover:text-foreground",
                )}
              >
                <History className="h-4 w-4 shrink-0" />
                <span>ประวัติ &amp; ข้อเขียน</span>
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-2 rounded-xl border border-primary/20 bg-primary/10 px-3 py-1.5 font-display text-sm font-bold text-primary">
            คลังข้อสอบ O-NET
          </p>
          <ul className="space-y-1">
            <li>
              <Link
                to="/p6"
                aria-current={activeKey === "p6" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                  activeKey === "p6"
                    ? "font-semibold text-white shadow-sm"
                    : "text-foreground/85 hover:bg-level-p6/60",
                )}
                style={
                  activeKey === "p6" ? { backgroundColor: "var(--level-p6-strong)" } : undefined
                }
              >
                <span
                  className={cn(
                    "h-2.5 w-2.5 shrink-0 rounded-full",
                    activeKey === "p6" ? "bg-white" : "bg-level-p6-strong",
                  )}
                />
                <span>ประถมศึกษาปีที่ 6 (ป.6)</span>
              </Link>
            </li>
            <li>
              <Link
                to="/m3"
                aria-current={activeKey === "m3" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                  activeKey === "m3"
                    ? "font-semibold text-white shadow-sm"
                    : "text-foreground/85 hover:bg-level-m3/60",
                )}
                style={activeKey === "m3" ? { backgroundColor: "var(--nav-active)" } : undefined}
              >
                <span
                  className={cn(
                    "h-2.5 w-2.5 shrink-0 rounded-full",
                    activeKey === "m3" ? "bg-white" : "bg-level-m3-strong",
                  )}
                />
                <span>มัธยมศึกษาปีที่ 3 (ม.3)</span>
              </Link>
            </li>
            <li>
              <Link
                to="/"
                aria-current={activeKey === "home" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                  activeKey === "home"
                    ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                    : "text-foreground/85 hover:bg-secondary hover:text-foreground",
                )}
              >
                <Home className="h-4 w-4 shrink-0" />
                <span>หน้าหลัก</span>
              </Link>
            </li>
            <li>
              <a
                href={MANUAL_PDF_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/85 transition hover:bg-secondary hover:text-foreground"
              >
                <FileText className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">คู่มือการใช้งาน (PDF)</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
              </a>
            </li>
          </ul>
        </div>
      </nav>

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
    </aside>
  );
}

/** Fixed mobile bottom tab bar for signed-in students with vibrant active highlights and a slide-up menu sheet. */
export function StudentBottomBar({
  activeKey,
  studentName,
  grade,
  room,
  schoolName,
  onSignOut,
}: StudentNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const targetLevel = targetLevelForGrade(grade);
  const bankRoute = targetLevel === "m3" ? "/m3" : "/p6";
  const levelAccent = targetLevel === "m3" ? "var(--nav-active)" : "var(--level-p6-strong)";
  const bankActive = activeKey === "p6" || activeKey === "m3";
  const menuHighlighted = menuOpen || activeKey === "home";

  const itemAccent = {
    overview: levelAccent,
    practice: "var(--subj-eng)",
    history: "var(--subj-sci)",
    bank:
      activeKey === "m3"
        ? "var(--nav-active)"
        : activeKey === "p6"
          ? "var(--level-p6-strong)"
          : levelAccent,
    menu: "var(--primary)",
  };

  return (
    <>
      {menuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex flex-col justify-end bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMenuOpen(false)}
        >
          <div
            role="dialog"
            aria-label="เมนูนักเรียนเพิ่มเติม"
            className="rounded-t-2xl border-t border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
              <div className="min-w-0">
                <p className="truncate font-display text-base font-bold">{studentName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {classLabel(grade, room)}
                  {schoolName ? ` · โรงเรียน${schoolName}` : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="ปิดเมนู"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              <Link
                to="/p6"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-level-p6-strong/30 bg-level-p6/60 px-3.5 py-2.5 text-sm font-bold text-level-p6-strong"
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span>คลังข้อสอบ ป.6 (ประถมศึกษาปีที่ 6)</span>
              </Link>
              <Link
                to="/m3"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-level-m3-strong/35 bg-level-m3/60 px-3.5 py-2.5 text-sm font-bold text-level-m3-strong"
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span>คลังข้อสอบ ม.3 (มัธยมศึกษาปีที่ 3)</span>
              </Link>
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl bg-secondary/60 px-3.5 py-2.5 text-sm font-semibold text-foreground"
              >
                <Home className="h-4 w-4 shrink-0" />
                <span>หน้าหลัก</span>
              </Link>
              <a
                href={MANUAL_PDF_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl bg-secondary/60 px-3.5 py-2.5 text-sm font-semibold text-foreground"
              >
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <span className="flex-1">คู่มือการใช้งาน (PDF)</span>
                <ExternalLink className="h-4 w-4 shrink-0 opacity-60" />
              </a>
            </div>

            <div className="mt-4 border-t border-border pt-3">
              <Button
                variant="destructive"
                className="w-full justify-center font-semibold"
                onClick={() => {
                  setMenuOpen(false);
                  onSignOut();
                }}
              >
                <LogOut className="h-4 w-4" /> ออกจากระบบ
              </Button>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="เมนูนักเรียน (มือถือ)"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-5">
          <StudentTabLink
            to="/dashboard"
            tab="overview"
            active={activeKey === "overview"}
            accent={itemAccent.overview}
            icon={
              <LayoutGrid className={cn("h-5 w-5", activeKey === "overview" && "stroke-[2.5]")} />
            }
            label="ภาพรวม"
          />
          <StudentTabLink
            to="/dashboard"
            tab="practice"
            active={activeKey === "practice"}
            accent={itemAccent.practice}
            icon={
              <BookOpen className={cn("h-5 w-5", activeKey === "practice" && "stroke-[2.5]")} />
            }
            label="ฝึก/เรียน"
          />
          <StudentTabLink
            to="/dashboard"
            tab="history"
            active={activeKey === "history"}
            accent={itemAccent.history}
            icon={<History className={cn("h-5 w-5", activeKey === "history" && "stroke-[2.5]")} />}
            label="ประวัติ"
          />

          <Link
            to={bankRoute}
            aria-current={bankActive ? "page" : undefined}
            className={cn(
              "relative flex flex-col items-center justify-center px-1 py-1.5 text-[11px] transition",
              bankActive ? "font-bold" : "font-medium text-muted-foreground hover:text-foreground",
            )}
            style={bankActive ? { color: itemAccent.bank } : undefined}
          >
            {bankActive && (
              <span
                aria-hidden
                className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-b-full"
                style={{ backgroundColor: itemAccent.bank }}
              />
            )}
            <span
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition"
              style={
                bankActive
                  ? { backgroundColor: `color-mix(in oklab, ${itemAccent.bank} 15%, transparent)` }
                  : undefined
              }
            >
              <GraduationCap className={cn("h-5 w-5", bankActive && "stroke-[2.5]")} />
              <span className="truncate leading-tight">คลังข้อสอบ</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className={cn(
              "relative flex flex-col items-center justify-center px-1 py-1.5 text-[11px] transition",
              menuHighlighted
                ? "font-bold"
                : "font-medium text-muted-foreground hover:text-foreground",
            )}
            style={menuHighlighted ? { color: itemAccent.menu } : undefined}
          >
            {menuHighlighted && (
              <span
                aria-hidden
                className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-b-full"
                style={{ backgroundColor: itemAccent.menu }}
              />
            )}
            <span
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 transition"
              style={
                menuHighlighted
                  ? { backgroundColor: `color-mix(in oklab, ${itemAccent.menu} 15%, transparent)` }
                  : undefined
              }
            >
              <Menu className={cn("h-5 w-5", menuHighlighted && "stroke-[2.5]")} />
              <span className="leading-tight">เมนู</span>
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}

function StudentTabLink({
  to,
  tab,
  active,
  accent,
  icon,
  label,
}: {
  to: "/dashboard";
  tab: "overview" | "practice" | "history";
  active: boolean;
  accent: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      to={to}
      search={{ tab }}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex flex-col items-center justify-center px-1 py-1.5 text-[11px] transition",
        active ? "font-bold" : "font-medium text-muted-foreground hover:text-foreground",
      )}
      style={active ? { color: accent } : undefined}
    >
      {active && (
        <span
          aria-hidden
          className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-b-full"
          style={{ backgroundColor: accent }}
        />
      )}
      <span
        className="flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 transition"
        style={
          active
            ? { backgroundColor: `color-mix(in oklab, ${accent} 15%, transparent)` }
            : undefined
        }
      >
        {icon}
        <span className="truncate leading-tight">{label}</span>
      </span>
    </Link>
  );
}
