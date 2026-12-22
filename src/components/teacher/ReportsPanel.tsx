import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Building2,
  CheckCircle2,
  FileDown,
  Loader2,
  Printer,
  Search,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { supabase } from "@/integrations/supabase/client";
import { classLabel } from "@/lib/assignments";
import { printReport, type ReportKind, type ReportSchoolInfo } from "@/lib/print-report";
import {
  computeSchoolExecutiveReport,
  computeSubjectDeepDive,
  filterActiveSchoolData,
  matchesRoomFilter,
  targetLevelForGrade,
  TEACHER_LEVELS,
  TEACHER_SUBJECTS,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";
import { SchoolReportPrint } from "./reports/SchoolReportPrint";
import { SubjectReportPrint } from "./reports/SubjectReportPrint";
import { StudentReportPrint, type StudentReportEssay } from "./reports/StudentReportPrint";

export type { ReportSchoolInfo };

export type ReportsPanelProps = {
  school: ReportSchoolInfo;
  teacherName: string;
  teachers: { id: string; first: string; last: string }[];
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  pending: Map<string, number>;
  initialLevel?: Level | undefined;
  initialSubject?: Subject | undefined;
  initialRoom?: string | undefined;
};

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const selectClass =
  "h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";

const REPORT_CARDS: {
  kind: ReportKind;
  title: string;
  subtitle: string;
  icon: typeof Building2;
  bullets: string[];
}[] = [
  {
    kind: "school",
    title: "รายงานระดับโรงเรียน",
    subtitle: "สรุปสำหรับผู้บริหาร / ส่งเขตพื้นที่",
    icon: Building2,
    bullets: [
      "หัวกระดาษทางการพร้อมรหัส สพฐ. และที่ตั้งโรงเรียน",
      "สรุป KPI หลัก (ครู, นักเรียนใช้งาน, สอบครบ 4 วิชา, เฉลี่ย PRE 1)",
      "ตารางเปรียบเทียบ ป.6 กับ ม.3 ครบ 4 วิชา + ความคืบหน้ารายห้อง",
      "สาระจุดอ่อนระดับโรงเรียน (<50%) พร้อมช่องลงนามผู้บริหาร",
    ],
  },
  {
    kind: "subject",
    title: "รายงานระดับรายวิชา",
    subtitle: "สำหรับครูผู้สอนวางแผนสอนซ่อมเสริม",
    icon: BookOpen,
    bullets: [
      "สัดส่วนระดับคุณภาพ (ดี / พอใช้ / อ่อน / ยังไม่สอบ)",
      "ตารางวิเคราะห์รายสาระ + 10 หัวข้อที่ทำผิดมากที่สุด",
      "รายชื่อและคะแนนนักเรียนทุกคนในกลุ่มที่เลือก (PRE 1 → ล่าสุด)",
      "ช่องลงนามครูผู้สอนและหัวหน้ากลุ่มสาระการเรียนรู้",
    ],
  },
  {
    kind: "student",
    title: "รายงานระดับผู้เรียนรายบุคคล",
    subtitle: "ครบ 4 วิชา สำหรับแจ้งผู้ปกครอง",
    icon: User,
    bullets: [
      "ตารางสรุปคะแนนครบ 4 วิชา (คณิต ไทย อังกฤษ วิทย์) ในหน้าเดียว",
      "รายละเอียดรายสาระ (ครั้งแรก → ล่าสุด) และหัวข้อควรเสริมของแต่ละวิชา",
      "รวมผลตรวจข้อเขียน / อัตนัย คะแนนและความเห็นครูอย่างครบถ้วน",
      "พื้นที่บันทึกข้อเสนอแนะครู + ช่องลงนามครูและผู้ปกครอง",
    ],
  },
];

export function ReportsPanel({
  school,
  teacherName,
  teachers,
  students,
  rows,
  pending,
  initialLevel = "p6",
  initialSubject = "math",
  initialRoom = "all",
}: ReportsPanelProps) {
  const [kind, setKind] = useState<ReportKind>("school");
  const [level, setLevel] = useState<Level>(initialLevel);
  const [subject, setSubject] = useState<Subject>(initialSubject);
  const [room, setRoom] = useState<string>(initialRoom);
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [studentEssays, setStudentEssays] = useState<StudentReportEssay[]>([]);
  const [loadingEssays, setLoadingEssays] = useState(false);

  const { activeStudents, activeRows } = useMemo(
    () => filterActiveSchoolData(students, rows),
    [students, rows],
  );

  // Rooms belonging to the selected level
  const levelRooms = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStudents) {
      if (targetLevelForGrade(s.grade) === level) {
        set.add(classLabel(s.grade, s.room));
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, "th", { numeric: true }));
  }, [activeStudents, level]);

  // Reset room to "all" if switching level makes the previously selected room invalid
  useEffect(() => {
    if (room !== "all" && !levelRooms.includes(room)) {
      setRoom("all");
    }
  }, [room, levelRooms]);

  // Candidate students for the Student Report picker
  const candidateStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return activeStudents
      .filter((s) => {
        if (room !== "all") {
          if (!matchesRoomFilter(s, room)) return false;
        } else if (targetLevelForGrade(s.grade) !== level) {
          return false;
        }
        if (!q) return true;
        const full = `${s.first} ${s.last} ${classLabel(s.grade, s.room)}`.toLowerCase();
        return full.includes(q);
      })
      .sort(
        (a, b) =>
          classLabel(a.grade, a.room).localeCompare(classLabel(b.grade, b.room), "th", {
            numeric: true,
          }) ||
          a.first.localeCompare(b.first, "th") ||
          a.last.localeCompare(b.last, "th"),
      );
  }, [activeStudents, level, room, studentQuery]);

  // Keep selectedStudentId valid when filters change
  useEffect(() => {
    if (candidateStudents.length === 0) {
      if (selectedStudentId !== "") setSelectedStudentId("");
      return;
    }
    if (!candidateStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(candidateStudents[0]!.id);
    }
  }, [candidateStudents, selectedStudentId]);

  const selectedStudent = useMemo(
    () => candidateStudents.find((s) => s.id === selectedStudentId) ?? null,
    [candidateStudents, selectedStudentId],
  );

  // Fetch essays on demand for the selected student when in "student" report mode
  useEffect(() => {
    if (kind !== "student" || !selectedStudentId) {
      setStudentEssays([]);
      setLoadingEssays(false);
      return;
    }
    let alive = true;
    setLoadingEssays(true);
    void supabase
      .from("essay_answers")
      .select(
        "attempt_id, qid, no, prompt, max_points, answer, score, comment, created_at, ai_score, ai_feedback",
      )
      .eq("user_id", selectedStudentId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!alive) return;
        setStudentEssays((data ?? []) as StudentReportEssay[]);
        setLoadingEssays(false);
      });
    return () => {
      alive = false;
    };
  }, [kind, selectedStudentId]);

  const schoolReportSummary = useMemo(
    () => computeSchoolExecutiveReport(students, rows, pending, teachers),
    [students, rows, pending, teachers],
  );

  const subjectReportSummary = useMemo(
    () =>
      computeSubjectDeepDive(students, rows, level, subject, room, {
        matchTargetLevel: room === "all",
      }),
    [students, rows, level, subject, room],
  );

  const selectedStudentAttempts = useMemo(
    () => (selectedStudent ? activeRows.filter((r) => r.user_id === selectedStudent.id) : []),
    [activeRows, selectedStudent],
  );

  const selectedStudentLevelPre1Count = useMemo(() => {
    if (!selectedStudent) return 0;
    const subjects = new Set(
      selectedStudentAttempts
        .filter((r) => r.level === level && r.kind === "pre1")
        .map((r) => r.subject),
    );
    return subjects.size;
  }, [selectedStudent, selectedStudentAttempts, level]);

  const selectedStudentLevelEssays = useMemo(() => {
    const attemptById = new Map(selectedStudentAttempts.map((a) => [a.id, a]));
    return studentEssays.filter((e) => {
      const att = attemptById.get(e.attempt_id);
      return !att || att.level === level;
    });
  }, [selectedStudentAttempts, studentEssays, level]);

  const pdfTitle = useMemo(() => {
    if (kind === "school") {
      return `รายงานระดับโรงเรียน_${school.name}`;
    }
    if (kind === "subject") {
      const roomLabel = room === "all" ? `ทุกห้อง_${LEVEL_NAMES[level]}` : room;
      return `รายงานวิชา${SUBJECT_NAMES[subject]}_${LEVEL_NAMES[level]}_${roomLabel}_${school.name}`;
    }
    if (selectedStudent) {
      return `รายงานรายบุคคล_${selectedStudent.first}_${selectedStudent.last}_${LEVEL_NAMES[level]}`;
    }
    return `รายงานรายบุคคล_${school.name}`;
  }, [kind, school.name, subject, level, room, selectedStudent]);

  const canPrint = kind !== "student" || (selectedStudent !== null && !loadingEssays);
  const activeCard = REPORT_CARDS.find((c) => c.kind === kind)!;

  const handlePrint = () => {
    if (!canPrint) return;
    printReport(kind, pdfTitle);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl">
              <Printer className="h-5 w-5 text-primary" />
              ศูนย์รายงาน PDF (มาตรฐานกระดาษ A4)
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              เลือกรูปแบบรายงานที่ต้องการ กำหนดขอบเขตข้อมูล แล้วกดพิมพ์หรือบันทึกเป็นไฟล์ PDF ได้ทันที
            </p>
          </div>
          <Button onClick={handlePrint} disabled={!canPrint} className="shrink-0">
            {loadingEssays && kind === "student" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> กำลังเตรียมข้อมูลข้อเขียน...
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" /> พิมพ์ / บันทึกเป็น PDF
              </>
            )}
          </Button>
        </div>

        {/* 3 Report Type Cards */}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {REPORT_CARDS.map((card) => {
            const Icon = card.icon;
            const selected = kind === card.kind;
            return (
              <button
                key={card.kind}
                type="button"
                onClick={() => setKind(card.kind)}
                className={cn(
                  "flex flex-col rounded-xl border p-4 text-left transition-all",
                  selected
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                    : "border-border bg-background hover:border-primary/40 hover:bg-muted/40",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex h-9 w-9 items-center justify-center rounded-lg",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  {selected && (
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
                      เลือกอยู่
                    </span>
                  )}
                </div>
                <p className="mt-3 font-display text-base font-semibold">{card.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{card.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* Filter Controls */}
        {kind !== "school" && (
          <div className="mt-4 rounded-xl border border-border bg-muted/30 p-4">
            <p className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              กำหนดขอบเขตรายงาน
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium">
                <span>ระดับชั้น</span>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as Level)}
                  className={selectClass}
                >
                  {TEACHER_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      ระดับชั้น {LEVEL_NAMES[l]}
                    </option>
                  ))}
                </select>
              </label>

              {kind === "subject" && (
                <label className="flex flex-col gap-1 text-xs font-medium">
                  <span>รายวิชา</span>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as Subject)}
                    className={selectClass}
                  >
                    {TEACHER_SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {SUBJECT_NAMES[s]}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex flex-col gap-1 text-xs font-medium">
                <span>ห้องเรียน</span>
                <select
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className={selectClass}
                >
                  <option value="all">ทุกห้องในระดับ {LEVEL_NAMES[level]}</option>
                  {levelRooms.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              {kind === "student" && (
                <>
                  <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-xs font-medium">
                    <span>ค้นหาชื่อนักเรียน</span>
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={studentQuery}
                        onChange={(e) => setStudentQuery(e.target.value)}
                        placeholder="พิมพ์ชื่อหรือนามสกุล..."
                        className="h-9 pl-8 text-sm"
                      />
                    </div>
                  </label>
                  <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-xs font-medium">
                    <span>เลือกนักเรียน ({candidateStudents.length} คน)</span>
                    <select
                      value={selectedStudentId}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      disabled={candidateStudents.length === 0}
                      className={selectClass}
                    >
                      {candidateStudents.length === 0 ? (
                        <option value="">ไม่พบนักเรียนในกลุ่มนี้</option>
                      ) : (
                        candidateStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.first} {s.last} ({classLabel(s.grade, s.room)})
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                </>
              )}
            </div>
          </div>
        )}

        {/* Preview Summary Card */}
        <div className="mt-4 rounded-xl border border-border bg-background p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-xs font-semibold text-primary">ตัวอย่างข้อมูลที่จะพิมพ์ลงกระดาษ A4</p>
              <h3 className="mt-0.5 font-display text-lg">
                {kind === "school" && `รายงานระดับโรงเรียน · โรงเรียน${school.name}`}
                {kind === "subject" &&
                  `รายงานวิชา${SUBJECT_NAMES[subject]} ${LEVEL_NAMES[level]} · ${
                    room === "all" ? `ทุกห้อง (${LEVEL_NAMES[level]})` : `ห้อง ${room}`
                  }`}
                {kind === "student" &&
                  (selectedStudent
                    ? `รายงานรายบุคคล (ครบ 4 วิชา) · ${selectedStudent.first} ${selectedStudent.last} (${classLabel(
                        selectedStudent.grade,
                        selectedStudent.room,
                      )})`
                    : "รายงานรายบุคคล (ครบ 4 วิชา) · กรุณาเลือกนักเรียน")}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">ชื่อไฟล์แนะนำ: {pdfTitle}.pdf</p>
            </div>
            <Button onClick={handlePrint} disabled={!canPrint} size="sm" variant="outline">
              <FileDown className="h-4 w-4" /> พิมพ์รายงานนี้
            </Button>
          </div>

          {/* Live Metrics Preview */}
          {kind === "school" && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <PreviewMetric label="ครูในระบบ" value={`${schoolReportSummary.teacherCount} คน`} />
              <PreviewMetric
                label="นักเรียนใช้งาน"
                value={`${schoolReportSummary.overview.activeStudentCount} คน`}
              />
              <PreviewMetric
                label="สอบ PRE ครบ 4 วิชา"
                value={`${schoolReportSummary.completedAll4Pre1Count} คน`}
              />
              <PreviewMetric
                label="เฉลี่ย PRE 1"
                value={
                  schoolReportSummary.overview.avgPre1 !== null
                    ? `${schoolReportSummary.overview.avgPre1}%`
                    : "—"
                }
              />
              <PreviewMetric
                label="สาระจุดอ่อน (<50%)"
                value={`${schoolReportSummary.weakStrands.length} สาระ`}
              />
            </div>
          )}

          {kind === "subject" && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <PreviewMetric
                label="นักเรียนในกลุ่ม"
                value={`${subjectReportSummary.scopedStudentCount} คน`}
              />
              <PreviewMetric
                label="เข้าสอบแล้ว"
                value={`${subjectReportSummary.testedStudentCount} คน`}
              />
              <PreviewMetric
                label="เฉลี่ย PRE 1"
                value={
                  subjectReportSummary.avgPre1 !== null ? `${subjectReportSummary.avgPre1}%` : "—"
                }
              />
              <PreviewMetric
                label="เฉลี่ยล่าสุด"
                value={
                  subjectReportSummary.avgLatest !== null
                    ? `${subjectReportSummary.avgLatest}%`
                    : "—"
                }
              />
              <PreviewMetric
                label="ระดับอ่อน (<50%)"
                value={`${subjectReportSummary.distribution.weak} คน`}
              />
            </div>
          )}

          {kind === "student" && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <PreviewMetric
                label="นักเรียนที่เลือก"
                value={selectedStudent ? `${selectedStudent.first} ${selectedStudent.last}` : "—"}
              />
              <PreviewMetric
                label={`สอบ PRE ${LEVEL_NAMES[level]} แล้ว`}
                value={selectedStudent ? `${selectedStudentLevelPre1Count} / 4 วิชา` : "—"}
              />
              <PreviewMetric
                label="จำนวนครั้งที่ทำทั้งหมด"
                value={selectedStudent ? `${selectedStudentAttempts.length} ครั้ง` : "—"}
              />
              <PreviewMetric
                label="ข้อเขียนในรายงาน"
                value={
                  loadingEssays
                    ? "กำลังโหลด..."
                    : `${selectedStudentLevelEssays.length} ข้อ (ตรวจแล้ว ${selectedStudentLevelEssays.filter((e) => e.score !== null).length})`
                }
              />
            </div>
          )}

          {/* Included Sections Checklist */}
          <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
            {activeCard.bullets.map((b) => (
              <p key={b} className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{b}</span>
              </p>
            ))}
          </div>

          <p className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            คำแนะนำ: เมื่อหน้าต่างพิมพ์เปิดขึ้น ให้เลือกปลายทางเป็น{" "}
            <b>&ldquo;บันทึกเป็น PDF (Save as PDF)&rdquo;</b> ขนาดกระดาษ <b>A4</b> แนวตั้ง และเปิด{" "}
            <b>กราฟิกพื้นหลัง (Background graphics)</b> เพื่อให้แถบสีและตารางคมชัดที่สุด
          </p>
        </div>
      </section>

      {/* Active Print Sheet Portal (hidden on screen, shown ONLY during printReport) */}
      {kind === "school" && (
        <SchoolReportPrint
          school={school}
          teacherName={teacherName}
          teachers={teachers}
          students={students}
          rows={rows}
          pending={pending}
        />
      )}
      {kind === "subject" && (
        <SubjectReportPrint
          school={school}
          teacherName={teacherName}
          level={level}
          subject={subject}
          room={room}
          students={students}
          rows={rows}
        />
      )}
      {kind === "student" && selectedStudent && (
        <StudentReportPrint
          student={selectedStudent}
          school={school}
          level={level}
          attempts={selectedStudentAttempts}
          essays={studentEssays}
          teacherName={teacherName}
        />
      )}
    </div>
  );
}

function PreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold">{value}</p>
    </div>
  );
}
