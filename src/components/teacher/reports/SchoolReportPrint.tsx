import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import {
  computeSchoolExecutiveReport,
  TEACHER_LEVELS,
  TEACHER_SUBJECTS,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import {
  formatDelta,
  formatThaiReportDate,
  formatThaiReportDateTime,
  qualityInfo,
  schoolLocationLine,
  type ReportSchoolInfo,
} from "@/lib/print-report";

export type SchoolReportPrintProps = {
  school: ReportSchoolInfo;
  teacherName: string;
  teachers: { id: string; first: string; last: string }[];
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  pending: Map<string, number>;
  generatedAt?: Date | undefined;
};

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const SUBJECT_ACCENT: Record<Subject, string> = {
  math: "#2563eb",
  thai: "#b45309",
  eng: "#7c3aed",
  sci: "#0f766e",
};

export function SchoolReportPrint({
  school,
  teacherName,
  teachers,
  students,
  rows,
  pending,
  generatedAt,
}: SchoolReportPrintProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const reportDate = useMemo(() => generatedAt ?? new Date(), [generatedAt]);
  const report = useMemo(
    () => computeSchoolExecutiveReport(students, rows, pending, teachers),
    [students, rows, pending, teachers],
  );

  const locationLine = schoolLocationLine(school);
  const activeCount = report.overview.activeStudentCount;
  const all4Pct =
    activeCount > 0 ? Math.round((report.completedAll4Pre1Count / activeCount) * 100) : 0;
  const startedPct =
    activeCount > 0 ? Math.round((report.startedPre1Count / activeCount) * 100) : 0;

  if (!mounted) return null;

  return createPortal(
    <div className="print-report-sheet" data-report-sheet="school">
      <div className="mx-auto max-w-full text-slate-900">
        {/* Formal School Header */}
        <header className="border-b-2 border-slate-800 pb-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                COOL QUIZ : PRE O-NET · รายงานสรุปผู้บริหารระดับสถานศึกษา
              </p>
              <h1 className="mt-0.5 text-lg font-bold text-slate-950">
                รายงานผลการประเมินความพร้อม O-NET ระดับโรงเรียน
              </h1>
              <p className="mt-0.5 text-xs font-semibold text-slate-800">
                โรงเรียน{school.name} · รหัสสถานศึกษา (สพฐ.) {school.code}
              </p>
              {locationLine && <p className="text-[11px] text-slate-600">{locationLine}</p>}
            </div>
            <div className="shrink-0 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-right">
              <p className="text-[10px] text-slate-500">วันที่ออกรายงาน</p>
              <p className="text-xs font-bold text-slate-900">{formatThaiReportDate(reportDate)}</p>
              <p className="text-[10px] text-slate-600">ผู้รายงาน: ครู{teacherName}</p>
            </div>
          </div>
        </header>

        {/* Section 1: Executive KPI Summary */}
        <section className="print-section mt-4">
          <h2 className="mb-1.5 text-sm font-bold text-slate-950">
            1. สรุปภาพรวมการดำเนินงาน (Executive Summary)
          </h2>
          <div className="grid grid-cols-5 gap-2">
            <div className="rounded border border-slate-300 bg-slate-50/70 p-2.5 text-center">
              <p className="text-[10px] text-slate-600">ครูในระบบ</p>
              <p className="mt-0.5 text-lg font-bold text-slate-950">{report.teacherCount}</p>
              <p className="text-[9.5px] text-slate-500">คน</p>
            </div>
            <div className="rounded border border-slate-300 bg-slate-50/70 p-2.5 text-center">
              <p className="text-[10px] text-slate-600">นักเรียนใช้งาน</p>
              <p className="mt-0.5 text-lg font-bold text-slate-950">{activeCount}</p>
              <p className="text-[9.5px] text-slate-500">
                ใช้งาน 7 วัน: {report.overview.active7d} คน
              </p>
            </div>
            <div className="rounded border border-slate-300 bg-slate-50/70 p-2.5 text-center">
              <p className="text-[10px] text-slate-600">สอบ PRE ครบ 4 วิชา</p>
              <p className="mt-0.5 text-lg font-bold text-emerald-700">
                {report.completedAll4Pre1Count}
                <span className="text-xs font-semibold text-slate-600"> ({all4Pct}%)</span>
              </p>
              <p className="text-[9.5px] text-slate-500">
                เริ่มสอบ ≥1 วิชา: {report.startedPre1Count} ({startedPct}%)
              </p>
            </div>
            <div className="rounded border border-slate-300 bg-slate-50/70 p-2.5 text-center">
              <p className="text-[10px] text-slate-600">เฉลี่ย PRE ครั้งที่ 1</p>
              <p className="mt-0.5 text-lg font-bold text-slate-950">
                {report.overview.avgPre1 !== null ? `${report.overview.avgPre1}%` : "—"}
              </p>
              <p className="text-[9.5px] text-slate-500">
                ระดับ: {qualityInfo(report.overview.avgPre1).label}
              </p>
            </div>
            <div className="rounded border border-slate-300 bg-slate-50/70 p-2.5 text-center">
              <p className="text-[10px] text-slate-600">ข้อเขียนรอตรวจ</p>
              <p
                className={`mt-0.5 text-lg font-bold ${report.overview.pendingCount > 0 ? "text-amber-700" : "text-slate-950"}`}
              >
                {report.overview.pendingCount}
              </p>
              <p className="text-[9.5px] text-slate-500">ข้อ (อัตนัย)</p>
            </div>
          </div>
          {report.overview.inactiveCount > 0 && (
            <p className="mt-1 text-[9.5px] text-slate-500">
              *สถิติทั้งหมดคำนวณจากนักเรียนที่เปิดใช้งาน ({activeCount} คน) ไม่รวมบัญชีที่ปิดใช้งาน (
              {report.overview.inactiveCount} คน)
            </p>
          )}
        </section>

        {/* Section 2: 2x4 Comparison Table (ป.6 vs ม.3 across 4 subjects) */}
        <section className="print-section mt-4">
          <div className="mb-1.5 flex items-baseline justify-between">
            <h2 className="text-sm font-bold text-slate-950">
              2. ผลสัมฤทธิ์เปรียบเทียบระดับชั้น ป.6 และ ม.3 รายกลุ่มสาระ
            </h2>
            <span className="text-[10px] text-slate-500">*เฉพาะผลสอบ PRE O-NET และข้อสอบเต็มชุด</span>
          </div>
          <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2 py-1.5 text-left font-semibold">
                  ระดับชั้น
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-left font-semibold">
                  กลุ่มสาระ / รายวิชา
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                  เข้าสอบ PRE 1 (คน)
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                  เฉลี่ย PRE ครั้งที่ 1
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                  เฉลี่ยล่าสุด
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                  พัฒนาการ
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                  ระดับคุณภาพ
                </th>
              </tr>
            </thead>
            <tbody>
              {TEACHER_LEVELS.map((lvl) =>
                TEACHER_SUBJECTS.map((subj, idx) => {
                  const cell = report.grid[lvl][subj];
                  const delta = formatDelta(cell.pre1, cell.now);
                  const q = qualityInfo(cell.now);
                  return (
                    <tr
                      key={`${lvl}-${subj}`}
                      className={idx === 0 && lvl === "m3" ? "border-t-2 border-slate-400" : ""}
                    >
                      {idx === 0 && (
                        <td
                          rowSpan={TEACHER_SUBJECTS.length}
                          className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-center font-bold text-slate-900 align-middle"
                        >
                          {LEVEL_NAMES[lvl]}
                        </td>
                      )}
                      <td className="border border-slate-300 px-2 py-1 font-semibold">
                        <span
                          className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                          style={{ backgroundColor: SUBJECT_ACCENT[subj] }}
                        />
                        {SUBJECT_NAMES[subj]}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{cell.n}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">
                        {cell.pre1 !== null ? `${cell.pre1}%` : "—"}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center font-semibold">
                        {cell.now !== null ? `${cell.now}%` : "—"}
                      </td>
                      <td
                        className={`border border-slate-300 px-2 py-1 text-center ${delta.toneClass}`}
                      >
                        {delta.text}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${q.badgeClass}`}
                        >
                          {q.label}
                        </span>
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </section>

        {/* Section 3: Room-by-Room Progress Table */}
        <section className="print-section mt-4">
          <h2 className="mb-1.5 text-sm font-bold text-slate-950">
            3. ความคืบหน้าการสอบ PRE O-NET รายห้องเรียน
          </h2>
          {report.rooms.length === 0 ? (
            <p className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              ยังไม่มีข้อมูลนักเรียนที่เปิดใช้งานในระบบ
            </p>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-300 px-2 py-1.5 text-left font-semibold">
                    ห้องเรียน
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                    ระดับเป้าหมาย
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                    จำนวนนักเรียน
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                    เริ่มสอบ PRE (≥1 วิชา)
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                    สอบครบ 4 วิชา
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                    คะแนนเฉลี่ย PRE 1
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.rooms.map((r) => {
                  const sPct =
                    r.studentCount > 0
                      ? Math.round((r.startedPre1Count / r.studentCount) * 100)
                      : 0;
                  const cPct =
                    r.studentCount > 0
                      ? Math.round((r.completedAll4Pre1Count / r.studentCount) * 100)
                      : 0;
                  return (
                    <tr key={r.room}>
                      <td className="border border-slate-300 px-2 py-1 font-semibold">{r.room}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">
                        {LEVEL_NAMES[r.level]}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center">
                        {r.studentCount} คน
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center">
                        {r.startedPre1Count} คน ({sPct}%)
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center font-semibold">
                        {r.completedAll4Pre1Count} คน ({cPct}%)
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center font-semibold">
                        {r.avgPre1 !== null ? `${r.avgPre1}%` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {/* Section 4: School-Wide Weak Strands (<50%) */}
        <section className="print-section mt-4">
          <div className="mb-1.5 flex items-baseline justify-between">
            <h2 className="text-sm font-bold text-slate-950">
              4. สาระการเรียนรู้ที่ต้องเร่งพัฒนาเร่งด่วน (คะแนนเฉลี่ย &lt; 50%)
            </h2>
            <span className="text-[10px] text-slate-500">เรียงจากคะแนนเฉลี่ยต่ำสุด</span>
          </div>
          {report.weakStrands.length === 0 ? (
            <div className="rounded border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
              ไม่พบสาระการเรียนรู้ที่มีคะแนนเฉลี่ยต่ำกว่า 50% (หรือยังไม่มีข้อมูลการสอบเต็มชุดเพียงพอ)
            </div>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="w-10 border border-slate-300 px-2 py-1 text-center font-semibold">
                    ที่
                  </th>
                  <th className="w-14 border border-slate-300 px-2 py-1 text-center font-semibold">
                    ระดับ
                  </th>
                  <th className="w-24 border border-slate-300 px-2 py-1 text-left font-semibold">
                    รายวิชา
                  </th>
                  <th className="border border-slate-300 px-2 py-1 text-left font-semibold">
                    สาระการเรียนรู้
                  </th>
                  <th className="w-24 border border-slate-300 px-2 py-1 text-center font-semibold">
                    จำนวนข้อที่ตอบ
                  </th>
                  <th className="w-20 border border-slate-300 px-2 py-1 text-center font-semibold">
                    เฉลี่ย (%)
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.weakStrands.slice(0, 12).map((ws, index) => (
                  <tr key={`${ws.level}-${ws.subject}-${ws.strand}`}>
                    <td className="border border-slate-300 px-2 py-1 text-center">{index + 1}</td>
                    <td className="border border-slate-300 px-2 py-1 text-center font-semibold">
                      {LEVEL_NAMES[ws.level]}
                    </td>
                    <td className="border border-slate-300 px-2 py-1">
                      {SUBJECT_NAMES[ws.subject]}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 font-medium">{ws.strand}</td>
                    <td className="border border-slate-300 px-2 py-1 text-center text-slate-600">
                      {ws.n} ข้อ
                    </td>
                    <td className="border border-slate-300 px-2 py-1 text-center font-bold text-rose-700">
                      {ws.pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Section 5: Signature Block */}
        <section className="print-signature mt-6 grid grid-cols-2 gap-10 pt-4 text-center text-[11px]">
          <div>
            <p className="text-slate-700">
              ลงชื่อ ...........................................................
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              (ครู{teacherName || "..........................................................."})
            </p>
            <p className="text-[10px] text-slate-600">ครูผู้รายงาน / ผู้รับผิดชอบโครงการ O-NET</p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              วันที่ ............ / ............ / ................
            </p>
          </div>
          <div>
            <p className="text-slate-700">
              ลงชื่อ ...........................................................
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              (...........................................................)
            </p>
            <p className="text-[10px] text-slate-600">ผู้อำนวยการโรงเรียน{school.name}</p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              วันที่ ............ / ............ / ................
            </p>
          </div>
        </section>

        <footer className="mt-4 flex items-center justify-between border-t border-slate-200 pt-1.5 text-[9.5px] text-slate-500">
          <span>
            รายงานระดับโรงเรียน · โรงเรียน{school.name} (สพฐ. {school.code})
          </span>
          <span>พิมพ์เมื่อ {formatThaiReportDateTime(reportDate)} · COOL QUIZ : PRE O-NET</span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
