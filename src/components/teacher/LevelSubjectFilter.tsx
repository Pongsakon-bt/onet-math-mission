import type React from "react";
import { subjectUi } from "@/components/subject-ui";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { TEACHER_LEVELS, TEACHER_SUBJECTS } from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";

const LEVEL_META: Record<
  Level,
  { short: string; full: string; activeBg: string; idleCls: string }
> = {
  p6: {
    short: "ป.6",
    full: "ประถมศึกษาปีที่ 6",
    activeBg: "var(--level-p6-strong)",
    idleCls: "border-level-p6-strong/40 bg-level-p6 text-level-p6-strong hover:bg-level-p6/80",
  },
  m3: {
    short: "ม.3",
    full: "มัธยมศึกษาปีที่ 3",
    activeBg: "var(--nav-active)",
    idleCls: "border-level-m3-strong/45 bg-level-m3 text-level-m3-strong hover:bg-level-m3/80",
  },
};

const SUBJ_VAR: Record<Subject, string> = {
  math: "var(--subj-math)",
  thai: "var(--subj-thai)",
  eng: "var(--subj-eng)",
  sci: "var(--subj-sci)",
};

export interface LevelSubjectFilterProps {
  /** Currently selected level. Omit to hide Row 1. */
  level?: Level | "all" | undefined;
  onChangeLevel?: ((level: Level) => void) | undefined;
  /** When true, adds an "ทุกระดับ" pill and notifies onChangeLevelOrAll. */
  allowAllLevels?: boolean | undefined;
  onChangeLevelOrAll?: ((level: Level | "all") => void) | undefined;

  /** Currently selected subject. Omit to hide Row 2. */
  subject?: Subject | "all" | undefined;
  onChangeSubject?: ((subject: Subject) => void) | undefined;
  /** When true, adds a "ทุกวิชา" pill and notifies onChangeSubjectOrAll. */
  allowAllSubjects?: boolean | undefined;
  onChangeSubjectOrAll?: ((subject: Subject | "all") => void) | undefined;

  /** Optional extra control aligned to the right of Row 1 (e.g. room dropdown). */
  levelExtra?: React.ReactNode | undefined;
  levelLabel?: string | undefined;
  subjectLabel?: string | undefined;
  className?: string | undefined;
}

/** Separated, color-coded Level (Blue ป.6 / Orange ม.3) and 4-Subject filter rows for all teacher dashboard views. */
export function LevelSubjectFilter({
  level,
  onChangeLevel,
  allowAllLevels = false,
  onChangeLevelOrAll,
  subject,
  onChangeSubject,
  allowAllSubjects = false,
  onChangeSubjectOrAll,
  levelExtra,
  levelLabel = "ระดับชั้น",
  subjectLabel = "รายวิชา",
  className,
}: LevelSubjectFilterProps) {
  const showLevel = level !== undefined && Boolean(onChangeLevel || onChangeLevelOrAll);
  const showSubject = subject !== undefined && Boolean(onChangeSubject || onChangeSubjectOrAll);

  const handleLevel = (next: Level | "all") => {
    if (onChangeLevelOrAll) onChangeLevelOrAll(next);
    if (next !== "all" && onChangeLevel) onChangeLevel(next);
  };

  const handleSubject = (next: Subject | "all") => {
    if (onChangeSubjectOrAll) onChangeSubjectOrAll(next);
    if (next !== "all" && onChangeSubject) onChangeSubject(next);
  };

  return (
    <div className={cn("space-y-3", className)}>
      {showLevel && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-16 shrink-0 text-xs font-bold text-muted-foreground">
            {levelLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {allowAllLevels && (
              <button
                type="button"
                onClick={() => handleLevel("all")}
                aria-pressed={level === "all"}
                className={cn(
                  "rounded-xl border-2 px-3.5 py-2 text-xs font-bold transition sm:text-sm",
                  level === "all"
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-secondary/70 text-foreground hover:bg-secondary",
                )}
              >
                ทุกระดับ
              </button>
            )}
            {TEACHER_LEVELS.map((l) => {
              const active = level === l;
              const meta = LEVEL_META[l];
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => handleLevel(l)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2 font-display text-sm font-bold transition sm:text-base",
                    active ? "shadow-sm" : meta.idleCls,
                  )}
                  style={
                    active
                      ? {
                          backgroundColor: meta.activeBg,
                          borderColor: meta.activeBg,
                          color: "#ffffff",
                        }
                      : undefined
                  }
                >
                  <span>{meta.short}</span>
                  <span
                    className={cn(
                      "hidden font-sans text-xs font-medium sm:inline",
                      active ? "text-white/90" : "opacity-85",
                    )}
                  >
                    {meta.full}
                  </span>
                </button>
              );
            })}
          </div>
          {levelExtra && <div className="ml-auto flex items-center gap-2">{levelExtra}</div>}
        </div>
      )}

      {showSubject && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-16 shrink-0 text-xs font-bold text-muted-foreground">
            {subjectLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {allowAllSubjects && (
              <button
                type="button"
                onClick={() => handleSubject("all")}
                aria-pressed={subject === "all"}
                className={cn(
                  "rounded-full border-2 px-3.5 py-1.5 text-xs font-bold transition sm:text-sm",
                  subject === "all"
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-secondary/70 text-foreground hover:bg-secondary",
                )}
              >
                ทุกวิชา
              </button>
            )}
            {TEACHER_SUBJECTS.map((s) => {
              const ui = subjectUi(s);
              const Icon = ui.icon;
              const active = subject === s;
              const colorVar = SUBJ_VAR[s];
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSubject(s)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-xs font-bold transition sm:text-sm",
                    active ? "shadow-sm ring-2 ring-offset-1" : "hover:brightness-95",
                  )}
                  style={
                    active
                      ? {
                          backgroundColor: colorVar,
                          borderColor: colorVar,
                          color: "#ffffff",
                          boxShadow: `0 0 0 2px color-mix(in oklab, ${colorVar} 28%, transparent)`,
                        }
                      : {
                          backgroundColor: `color-mix(in oklab, ${colorVar} 14%, var(--card))`,
                          borderColor: `color-mix(in oklab, ${colorVar} 40%, transparent)`,
                          color: colorVar,
                        }
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{SUBJECT_NAMES[s]}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
