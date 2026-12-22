import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { classLabel } from "@/lib/assignments";
import {
  computeSubjectDeepDive,
  type TeacherAttemptRow,
  type TeacherStudent,
} from "@/lib/teacher-stats";
import {
  formatDelta,
  formatThaiReportDate,
  formatThaiReportDateTime,
  formatThaiShortDate,
  qualityInfo,
  schoolLocationLine,
  type ReportSchoolInfo,
} from "@/lib/print-report";

export type SubjectReportPrintProps = {
  school: ReportSchoolInfo;
  teacherName: string;
  level: Level;
  subject: Subject;
  room: string;
  students: TeacherStudent[];
  rows: TeacherAttemptRow[];
  generatedAt?: Date | undefined;
};

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const SUBJECT_ACCENT: Record<Subject, string> = {
  math: "#2563eb",
  thai: "#b45309",
  eng: "#7c3aed",
  sci: "#0f766e",
};

export function SubjectReportPrint({
  school,
  teacherName,
  level,
  subject,
  room,
  students,
  rows,
  generatedAt,
}: SubjectReportPrintProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const reportDate = useMemo(() => generatedAt ?? new Date(), [generatedAt]);
  const dive = useMemo(
    () =>
      computeSubjectDeepDive(students, rows, level, subject, room, {
        matchTargetLevel: room === "all",
      }),
    [students, rows, level, subject, room],
  );

  const locationLine = schoolLocationLine(school);
  const roomTitle = room === "all" ? `ทุกห้อง (ระดับ ${LEVEL_NAMES[level]})` : `ห้อง ${room}`;
  const totalScoped = dive.scopedStudentCount;
  const pctOfScoped = (count: number) =>
    totalScoped > 0 ? Math.round((count / totalScoped) * 100) : 0;
  const overallDelta = formatDelta(dive.avgPre1, dive.avgLatest);

  if (!mounted) return null;

  return createPortal(
    <div className="print-report-sheet" data-report-sheet="subject">
      <div className="mx-auto max-w-full text-slate-900">
        {/* Header */}
        <header className="border-b-2 pb-3" style={{ borderBottomColor: SUBJECT_ACCENT[subject] }}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                COOL QUIZ : PRE O-NET · รายงานวิเคราะห์ผลระดับรายวิชา
              </p>
              <h1 className="mt-0.5 text-lg font-bold text-slate-950">
                รายงานผลวิชา{SUBJECT_NAMES[subject]} · ระดับชั้น {LEVEL_NAMES[level]} · {roomTitle}
              </h1>
              <p className="mt-0.5 text-xs text-slate-700">
                โรงเรียน{school.name} (รหัส สพฐ. {school.code})
                {locationLine ? ` · ${locationLine}` : ""}
              </p>
            </div>
            <div className="shrink-0 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-right">
              <p className="text-[10px] text-slate-500">วันที่ออกรายงาน</p>
              <p className="text-xs font-bold text-slate-900">{formatThaiReportDate(reportDate)}</p>
              <p className="text-[10px] text-slate-600">
                กลุ่มเป้าหมาย: {totalScoped} คน (เข้าสอบ {dive.testedStudentCount} คน)
              </p>
            </div>
          </div>
        </header>

        {/* Section 1: Quality Distribution Summary */}
        <section className="print-section mt-4">
          <div className="mb-1.5 flex items-baseline justify-between">
            <h2 className="text-sm font-bold text-slate-950">1. สรุประดับคุณภาพผู้เรียนและคะแนนเฉลี่ย</h2>
            <span className="text-[10px] text-slate-600">
              เฉลี่ย PRE 1: <b>{dive.avgPre1 !== null ? `${dive.avgPre1}%` : "—"}</b> · ล่าสุด:{" "}
              <b>{dive.avgLatest !== null ? `${dive.avgLatest}%` : "—"}</b> · พัฒนาการ:{" "}
              <span className={overallDelta.toneClass}>{overallDelta.text}</span>
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded border border-emerald-300 bg-emerald-50/70 p-2.5 text-center">
              <p className="text-[10px] font-semibold text-emerald-800">ระดับดี (≥75%)</p>
              <p className="mt-0.5 text-lg font-bold text-emerald-900">
                {dive.distribution.good} <span className="text-xs font-medium">คน</span>
              </p>
              <p className="text-[10px] text-emerald-700">
                {pctOfScoped(dive.distribution.good)}% ของกลุ่ม
              </p>
            </div>
            <div className="rounded border border-amber-300 bg-amber-50/70 p-2.5 text-center">
              <p className="text-[10px] font-semibold text-amber-800">ระดับพอใช้ (50–74%)</p>
              <p className="mt-0.5 text-lg font-bold text-amber-900">
                {dive.distribution.fair} <span className="text-xs font-medium">คน</span>
              </p>
              <p className="text-[10px] text-amber-700">
                {pctOfScoped(dive.distribution.fair)}% ของกลุ่ม
              </p>
            </div>
            <div className="rounded border border-rose-300 bg-rose-50/70 p-2.5 text-center">
              <p className="text-[10px] font-semibold text-rose-800">ระดับอ่อน (&lt;50%)</p>
              <p className="mt-0.5 text-lg font-bold text-rose-900">
                {dive.distribution.weak} <span className="text-xs font-medium">คน</span>
              </p>
              <p className="text-[10px] text-rose-700">
                {pctOfScoped(dive.distribution.weak)}% ของกลุ่ม
              </p>
            </div>
            <div className="rounded border border-slate-300 bg-slate-50 p-2.5 text-center">
              <p className="text-[10px] font-semibold text-slate-600">ยังไม่เข้าสอบ</p>
              <p className="mt-0.5 text-lg font-bold text-slate-800">
                {dive.distribution.notTested} <span className="text-xs font-medium">คน</span>
              </p>
              <p className="text-[10px] text-slate-500">
                {pctOfScoped(dive.distribution.notTested)}% ของกลุ่ม
              </p>
            </div>
          </div>
        </section>

        {/* Section 2: Strand Analysis & Top 10 Weakest Topics */}
        <section className="print-section mt-4 grid grid-cols-12 gap-3">
          <div className="col-span-6">
            <h2 className="mb-1.5 text-sm font-bold text-slate-950">2. วิเคราะห์รายสาระการเรียนรู้</h2>
            <table className="w-full border-collapse border border-slate-300 text-[10px]">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-300 px-2 py-1 text-left font-semibold">
                    สาระการเรียนรู้
                  </th>
                  <th className="w-14 border border-slate-300 px-1.5 py-1 text-center font-semibold">
                    ข้อที่ตอบ
                  </th>
                  <th className="w-14 border border-slate-300 px-1.5 py-1 text-center font-semibold">
                    เฉลี่ย
                  </th>
                  <th className="w-16 border border-slate-300 px-1.5 py-1 text-center font-semibold">
                    ระดับ
                  </th>
                </tr>
              </thead>
              <tbody>
                {dive.strands.map((st) => {
                  const val = st.n > 0 ? st.pct : null;
                  const q = qualityInfo(val);
                  return (
                    <tr key={st.name}>
                      <td className="border border-slate-300 px-2 py-1 font-medium text-slate-800">
                        {st.name}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center text-slate-600">
                        {st.n}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center font-bold">
                        {val !== null ? `${val}%` : "—"}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center">
                        <span
                          className={`inline-block rounded border px-1 py-0.5 text-[9px] font-semibold ${q.badgeClass}`}
                        >
                          {val !== null ? q.label : "ไม่มีข้อมูล"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="col-span-6">
            <h2 className="mb-1.5 text-sm font-bold text-slate-950">3. 10 หัวข้อที่นักเรียนทำผิดมากที่สุด</h2>
            {dive.weakTopics.length === 0 ? (
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                ยังไม่มีข้อมูลการสอบเต็มชุดในกลุ่มที่เลือก
              </div>
            ) : (
              <table className="w-full border-collapse border border-slate-300 text-[10px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-800">
                    <th className="w-8 border border-slate-300 px-1 py-1 text-center font-semibold">
                      #
                    </th>
                    <th className="border border-slate-300 px-2 py-1 text-left font-semibold">
                      หัวข้อ / เนื้อหา
                    </th>
                    <th className="w-16 border border-slate-300 px-1.5 py-1 text-center font-semibold">
                      ถูก/รวม
                    </th>
                    <th className="w-14 border border-slate-300 px-1.5 py-1 text-center font-semibold">
                      เฉลี่ย
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dive.weakTopics.map((tp, idx) => (
                    <tr key={tp.topic}>
                      <td className="border border-slate-300 px-1 py-1 text-center text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-slate-800">
                        {tp.topic}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center text-slate-600">
                        {tp.ok}/{tp.n}
                      </td>
                      <td
                        className={`border border-slate-300 px-1.5 py-1 text-center font-bold ${
                          tp.pct < 50
                            ? "text-rose-700"
                            : tp.pct < 75
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }`}
                      >
                        {tp.pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Section 4: Full Student Score Table */}
        <section className="mt-4">
          <div className="mb-1.5 flex items-baseline justify-between">
            <h2 className="text-sm font-bold text-slate-950">
              4. รายชื่อและคะแนนนักเรียนรายบุคคล ({dive.studentRows.length} คน)
            </h2>
            <span className="text-[10px] text-slate-500">
              เรียงตามคะแนนล่าสุดจากน้อยไปมากเพื่อวางแผนสอนซ่อมเสริม
            </span>
          </div>
          {dive.studentRows.length === 0 ? (
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              ไม่พบนักเรียนที่เปิดใช้งานในกลุ่มที่เลือก
            </div>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="w-10 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    ลำดับ
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left font-semibold">
                    ชื่อ-สกุล
                  </th>
                  <th className="w-16 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    ห้อง
                  </th>
                  <th className="w-20 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    PRE ครั้งที่ 1
                  </th>
                  <th className="w-16 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    ล่าสุด
                  </th>
                  <th className="w-16 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    พัฒนาการ
                  </th>
                  <th className="w-20 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    ระดับคุณภาพ
                  </th>
                  <th className="w-14 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    ชุดฝึก
                  </th>
                  <th className="w-20 border border-slate-300 px-1.5 py-1.5 text-center font-semibold">
                    สอบล่าสุด
                  </th>
                </tr>
              </thead>
              <tbody>
                {dive.studentRows.map((row, index) => {
                  const delta = formatDelta(row.pre1Pct, row.latestPct);
                  const q = qualityInfo(row.latestPct);
                  return (
                    <tr key={row.student.id}>
                      <td className="border border-slate-300 px-1.5 py-1 text-center text-slate-600">
                        {index + 1}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 font-medium text-slate-900">
                        {row.student.first} {row.student.last}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center text-slate-700">
                        {classLabel(row.student.grade, row.student.room)}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center">
                        {row.pre1Pct !== null ? `${row.pre1Pct}%` : "—"}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center font-semibold">
                        {row.latestPct !== null ? `${row.latestPct}%` : "—"}
                      </td>
                      <td
                        className={`border border-slate-300 px-1.5 py-1 text-center ${delta.toneClass}`}
                      >
                        {delta.text}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${q.badgeClass}`}
                        >
                          {q.label}
                        </span>
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center text-slate-700">
                        {row.drillCount}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-1 text-center text-slate-600">
                        {formatThaiShortDate(row.lastExamAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {/* Signature Block */}
        <section className="print-signature mt-6 grid grid-cols-2 gap-10 pt-4 text-center text-[11px]">
          <div>
            <p className="text-slate-700">
              ลงชื่อ ...........................................................
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              (ครู{teacherName || "..........................................................."})
            </p>
            <p className="text-[10px] text-slate-600">ครูผู้สอนรายวิชา{SUBJECT_NAMES[subject]}</p>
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
            <p className="text-[10px] text-slate-600">หัวหน้ากลุ่มสาระการเรียนรู้ / ฝ่ายวิชาการ</p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              วันที่ ............ / ............ / ................
            </p>
          </div>
        </section>

        <footer className="mt-4 flex items-center justify-between border-t border-slate-200 pt-1.5 text-[9.5px] text-slate-500">
          <span>
            รายงานระดับรายวิชา · {SUBJECT_NAMES[subject]} {LEVEL_NAMES[level]} ({roomTitle})
          </span>
          <span>พิมพ์เมื่อ {formatThaiReportDateTime(reportDate)} · COOL QUIZ : PRE O-NET</span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
