import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, GraduationCap, History, Home, LayoutGrid, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { classLabel } from "@/lib/assignments";
import { targetLevelForGrade } from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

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

/** Fixed mobile bottom tab bar for signed-in students with a slide-up menu sheet. */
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
  const bankActive = activeKey === "p6" || activeKey === "m3";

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
          <Link
            to="/dashboard"
            search={{ tab: "overview" }}
            aria-current={activeKey === "overview" ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition",
              activeKey === "overview"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <LayoutGrid className={cn("h-5 w-5", activeKey === "overview" && "stroke-[2.4]")} />
            <span>ภาพรวม</span>
          </Link>

          <Link
            to="/dashboard"
            search={{ tab: "practice" }}
            aria-current={activeKey === "practice" ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition",
              activeKey === "practice"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <BookOpen className={cn("h-5 w-5", activeKey === "practice" && "stroke-[2.4]")} />
            <span>ฝึก/เรียน</span>
          </Link>

          <Link
            to="/dashboard"
            search={{ tab: "history" }}
            aria-current={activeKey === "history" ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition",
              activeKey === "history"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <History className={cn("h-5 w-5", activeKey === "history" && "stroke-[2.4]")} />
            <span>ประวัติ</span>
          </Link>

          <Link
            to={bankRoute}
            aria-current={bankActive ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition",
              bankActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <GraduationCap className={cn("h-5 w-5", bankActive && "stroke-[2.4]")} />
            <span>คลังข้อสอบ</span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition",
              menuOpen || activeKey === "home"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Menu className="h-5 w-5" />
            <span>เมนู</span>
          </button>
        </div>
      </nav>
    </>
  );
}
