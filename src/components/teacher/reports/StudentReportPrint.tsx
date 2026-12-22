import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import { strandsFor } from "@/data/strands";
import { baseTopic } from "@/data/analysis";
import { classLabel } from "@/lib/assignments";
import { strandScores } from "@/lib/progress";
import { attemptItemsPct, isExamAttemptKind, type TeacherAttemptItem } from "@/lib/teacher-stats";
import {
  formatDelta,
  formatThaiReportDate,
  formatThaiReportDateTime,
  formatThaiShortDate,
  qualityInfo,
  schoolLocationLine,
  type ReportSchoolInfo,
} from "@/lib/print-report";

export type StudentReportAttempt = {
  id: string;
  kind: string;
  level: string;
  subject: string;
  label: string;
  at: string | number;
  items: TeacherAttemptItem[];
};

export type StudentReportEssay = {
  attempt_id: string;
  qid: string;
  no: string;
  prompt: string;
  max_points: number;
  answer: string;
  score: number | null;
  comment: string | null;
  created_at?: string | undefined;
  ai_score?: number | null | undefined;
  ai_feedback?: string | null | undefined;
};

export type StudentReportPrintProps = {
  student: {
    id: string;
    first: string;
    last: string;
    grade: string | null;
    room: string | null;
  };
  school: ReportSchoolInfo;
  level: Level;
  attempts: StudentReportAttempt[];
  essays: StudentReportEssay[];
  teacherName?: string | undefined;
  generatedAt?: Date | undefined;
};

export type StudentReportBatchItem = {
  student: StudentReportPrintProps["student"];
  attempts: StudentReportAttempt[];
  essays: StudentReportEssay[];
};

export type StudentReportBatchPrintProps = {
  items: StudentReportBatchItem[];
  school: ReportSchoolInfo;
  level: Level;
  teacherName?: string | undefined;
  generatedAt?: Date | undefined;
};

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const SUBJECTS: Subject[] = ["math", "thai", "eng", "sci"];
const SUBJECT_ACCENT: Record<Subject, string> = {
  math: "#2563eb",
  thai: "#b45309",
  eng: "#7c3aed",
  sci: "#0f766e",
};

function toTimestamp(at: string | number): number {
  return typeof at === "number" ? at : new Date(at).getTime();
}

function truncateText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export function StudentReportSheetContent({
  student,
  school,
  level,
  attempts,
  essays,
  teacherName,
  generatedAt,
}: StudentReportPrintProps) {
  const reportDate = useMemo(() => generatedAt ?? new Date(), [generatedAt]);
  const otherLevel: Level = level === "p6" ? "m3" : "p6";

  const summary = useMemo(() => {
    const sorted = [...attempts].sort((a, b) => toTimestamp(a.at) - toTimestamp(b.at));
    const levelAttempts = sorted.filter((a) => a.level === level);
    const otherLevelCount = sorted.filter((a) => a.level === otherLevel).length;

    const perSubject = SUBJECTS.map((subject) => {
      const allSub = levelAttempts.filter((a) => a.subject === subject);
      const exams = allSub.filter((a) => isExamAttemptKind(a.kind));
      const drills = allSub.filter((a) => !isExamAttemptKind(a.kind));
      const pre1Rows = exams.filter((a) => a.kind === "pre1");
      const pre1 = pre1Rows[pre1Rows.length - 1] ?? null;
      const firstExam = pre1 ?? exams[0] ?? null;
      const lastExam = exams[exams.length - 1] ?? null;

      const pre1Pct = pre1 ? attemptItemsPct(pre1.items) : null;
      const firstPct = firstExam ? attemptItemsPct(firstExam.items) : null;
      const latestPct = lastExam ? attemptItemsPct(lastExam.items) : null;
      const lastExamAt = lastExam ? lastExam.at : null;

      const firstStrands = firstExam
        ? strandScores(firstExam.items)
        : new Map<string, { ok: number; n: number; pct: number }>();
      const latestStrands = new Map<string, number>();
      for (const ex of exams) {
        for (const [strandName, val] of strandScores(ex.items)) {
          latestStrands.set(strandName, val.pct);
        }
      }
      const strands = strandsFor(subject).map((name) => ({
        name,
        first: firstStrands.get(name)?.pct ?? null,
        latest: latestStrands.get(name) ?? null,
      }));

      const topicMap = new Map<string, { ok: number; n: number }>();
      for (const att of allSub) {
        for (const it of att.items) {
          const cleaned = baseTopic(
            it.topic.replace(/^[^·]*·\s*/, "").replace(/\s*\(ปี \d+\)$/, ""),
          );
          const cur = topicMap.get(cleaned) ?? { ok: 0, n: 0 };
          cur.n += 1;
          if (it.correct) cur.ok += 1;
          topicMap.set(cleaned, cur);
        }
      }
      const weakTopics = [...topicMap.entries()]
        .map(([topic, v]) => ({ topic, ok: v.ok, n: v.n, pct: Math.round((v.ok / v.n) * 100) }))
        .filter((x) => x.pct < 60)
        .sort((a, b) => a.pct - b.pct || b.n - a.n)
        .slice(0, 6);

      return {
        subject,
        pre1Pct,
        firstPct,
        latestPct,
        examCount: exams.length,
        drillCount: drills.length,
        totalCount: allSub.length,
        lastExamAt,
        strands,
        weakTopics,
      };
    });

    const pre1CompletedCount = perSubject.filter((s) => s.pre1Pct !== null).length;
    const pre1Values = perSubject.map((s) => s.pre1Pct).filter((v): v is number => v !== null);
    const latestValues = perSubject.map((s) => s.latestPct).filter((v): v is number => v !== null);
    const avgPre1 = pre1Values.length
      ? Math.round(pre1Values.reduce((a, b) => a + b, 0) / pre1Values.length)
      : null;
    const avgLatest = latestValues.length
      ? Math.round(latestValues.reduce((a, b) => a + b, 0) / latestValues.length)
      : null;

    const attemptedSubjects = perSubject.filter((s) => s.totalCount > 0);
    return {
      perSubject,
      attemptedSubjects,
      pre1CompletedCount,
      avgPre1,
      avgLatest,
      otherLevelCount,
    };
  }, [attempts, level, otherLevel]);

  const levelEssays = useMemo(() => {
    const attemptById = new Map(attempts.map((a) => [a.id, a]));
    return essays
      .map((essay) => {
        const att = attemptById.get(essay.attempt_id);
        const subjectName =
          att && att.subject in SUBJECT_NAMES ? SUBJECT_NAMES[att.subject as Subject] : null;
        return { essay, att, subjectName };
      })
      .filter(({ att }) => !att || att.level === level);
  }, [attempts, essays, level]);

  const gradedEssaysCount = levelEssays.filter(({ essay }) => essay.score !== null).length;
  const pendingEssaysCount = levelEssays.length - gradedEssaysCount;
  const locationLine = schoolLocationLine(school);

  return (
    <div className="mx-auto max-w-full text-slate-900">
      {/* Formal Header */}
      <header className="border-b-2 border-slate-800 pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              COOL QUIZ : PRE O-NET · รายงานผลรายบุคคล
            </p>
            <h1 className="mt-0.5 text-lg font-bold text-slate-950">
              รายงานผลการประเมินความพร้อม O-NET รายบุคคล (ครบ 4 วิชา)
            </h1>
            <p className="mt-0.5 text-xs text-slate-700">
              โรงเรียน{school.name} (รหัส สพฐ. {school.code})
              {locationLine ? ` · ${locationLine}` : ""}
            </p>
          </div>
          <div className="shrink-0 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-right">
            <p className="text-[10px] text-slate-500">ระดับที่รายงาน</p>
            <p className="text-sm font-bold text-slate-900">ระดับชั้น {LEVEL_NAMES[level]}</p>
            <p className="text-[10px] text-slate-600">วันที่ {formatThaiReportDate(reportDate)}</p>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-2 rounded border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
          <div className="col-span-2">
            <span className="text-slate-500">ชื่อ-นามสกุล: </span>
            <span className="font-bold text-slate-950">
              {student.first} {student.last}
            </span>
          </div>
          <div>
            <span className="text-slate-500">ชั้น/ห้อง: </span>
            <span className="font-semibold text-slate-900">
              {classLabel(student.grade, student.room)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">PRE ครบ 4 วิชา: </span>
            <span className="font-semibold text-slate-900">
              {summary.pre1CompletedCount} / 4 วิชา
            </span>
          </div>
        </div>
      </header>

      {/* Section 1: 4-Subject Overview Table */}
      <section className="print-section mt-4">
        <div className="mb-1.5 flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-slate-950">
            1. สรุปผลคะแนนครบ 4 กลุ่มสาระ ({LEVEL_NAMES[level]})
          </h2>
          <span className="text-[10px] text-slate-500">
            *คำนวณจากผลสอบ PRE O-NET และข้อสอบเต็มชุด (ไม่รวมแบบฝึกหัด/ชุดฝึกย่อย)
          </span>
        </div>
        <table className="w-full border-collapse border border-slate-300 text-[11px]">
          <thead>
            <tr className="bg-slate-100 text-slate-800">
              <th className="border border-slate-300 px-2.5 py-1.5 text-left font-semibold">
                รายวิชา
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                PRE ครั้งที่ 1
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                ผลสอบล่าสุด
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                พัฒนาการ
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                ระดับคุณภาพ
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                จำนวนสอบ / ฝึก
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                วันที่สอบล่าสุด
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.perSubject.map((row) => {
              const delta = formatDelta(row.firstPct, row.latestPct);
              const q = qualityInfo(row.latestPct);
              return (
                <tr key={row.subject}>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                    <span
                      className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                      style={{ backgroundColor: SUBJECT_ACCENT[row.subject] }}
                    />
                    {SUBJECT_NAMES[row.subject]}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {row.pre1Pct !== null ? `${row.pre1Pct}%` : "—"}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                    {row.latestPct !== null ? `${row.latestPct}%` : "—"}
                  </td>
                  <td
                    className={`border border-slate-300 px-2 py-1.5 text-center ${delta.toneClass}`}
                  >
                    {delta.text}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${q.badgeClass}`}
                    >
                      {q.label}
                    </span>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center text-slate-700">
                    {row.examCount} / {row.drillCount}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center text-slate-700">
                    {formatThaiShortDate(row.lastExamAt)}
                  </td>
                </tr>
              );
            })}
            <tr className="bg-slate-50 font-bold">
              <td className="border border-slate-300 px-2.5 py-1.5">เฉลี่ยรวม (เฉพาะวิชาที่เข้าสอบ)</td>
              <td className="border border-slate-300 px-2 py-1.5 text-center">
                {summary.avgPre1 !== null ? `${summary.avgPre1}%` : "—"}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center">
                {summary.avgLatest !== null ? `${summary.avgLatest}%` : "—"}
              </td>
              <td
                className={`border border-slate-300 px-2 py-1.5 text-center ${
                  formatDelta(summary.avgPre1, summary.avgLatest).toneClass
                }`}
              >
                {formatDelta(summary.avgPre1, summary.avgLatest).text}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-center">
                <span
                  className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    qualityInfo(summary.avgLatest).badgeClass
                  }`}
                >
                  {qualityInfo(summary.avgLatest).label}
                </span>
              </td>
              <td
                colSpan={2}
                className="border border-slate-300 px-2 py-1.5 text-center text-[10px] font-normal text-slate-600"
              >
                เกณฑ์คุณภาพ: ดี ≥75% · พอใช้ 50–74% · อ่อน &lt;50%
              </td>
            </tr>
          </tbody>
        </table>
        {summary.otherLevelCount > 0 && (
          <p className="mt-1 text-[10px] text-slate-500">
            หมายเหตุ: นักเรียนมีประวัติการทำแบบทดสอบในระดับชั้น {LEVEL_NAMES[otherLevel]} อีก{" "}
            {summary.otherLevelCount} ครั้ง (ไม่ได้รวมในตารางนี้)
          </p>
        )}
      </section>

      {/* Section 2: Per-subject Strand & Weak Topics Breakdown */}
      <section className="mt-4">
        <h2 className="mb-2 text-sm font-bold text-slate-950">
          2. รายละเอียดผลรายสาระการเรียนรู้และหัวข้อที่ควรเสริม ({LEVEL_NAMES[level]})
        </h2>
        {summary.attemptedSubjects.length === 0 ? (
          <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            นักเรียนยังไม่มีประวัติการทำแบบทดสอบในระดับชั้น {LEVEL_NAMES[level]}
          </div>
        ) : (
          <div className="space-y-3">
            {summary.attemptedSubjects.map((sub) => (
              <div
                key={sub.subject}
                className="print-keep rounded border border-slate-300 p-2.5"
                style={{ borderLeftWidth: 4, borderLeftColor: SUBJECT_ACCENT[sub.subject] }}
              >
                <div className="mb-1.5 flex items-center justify-between border-b border-slate-200 pb-1">
                  <h3 className="text-xs font-bold text-slate-950">
                    วิชา{SUBJECT_NAMES[sub.subject]} ({LEVEL_NAMES[level]})
                  </h3>
                  <span className="text-[10px] text-slate-600">
                    PRE 1: <b>{sub.pre1Pct !== null ? `${sub.pre1Pct}%` : "—"}</b> · ล่าสุด:{" "}
                    <b>{sub.latestPct !== null ? `${sub.latestPct}%` : "—"}</b> · สอบ{" "}
                    {sub.examCount} ครั้ง / ฝึก {sub.drillCount} ครั้ง
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-7">
                    <p className="mb-1 text-[10px] font-semibold text-slate-600">
                      ผลรายสาระ (ครั้งแรก → ล่าสุด)
                    </p>
                    <table className="w-full border-collapse text-[10px]">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-0.5 text-left font-medium">สาระการเรียนรู้</th>
                          <th className="w-12 py-0.5 text-center font-medium">ครั้งแรก</th>
                          <th className="w-12 py-0.5 text-center font-medium">ล่าสุด</th>
                          <th className="w-20 py-0.5 text-left font-medium">ระดับ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sub.strands.map((st) => (
                          <tr key={st.name} className="border-b border-slate-100 last:border-b-0">
                            <td className="py-1 pr-2 text-slate-800">{st.name}</td>
                            <td className="py-1 text-center text-slate-600">
                              {st.first !== null ? `${st.first}%` : "—"}
                            </td>
                            <td className="py-1 text-center font-semibold text-slate-900">
                              {st.latest !== null ? `${st.latest}%` : "—"}
                            </td>
                            <td className="py-1">
                              {st.latest !== null ? (
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${Math.max(4, st.latest)}%`,
                                      backgroundColor:
                                        st.latest < 50
                                          ? "#e11d48"
                                          : st.latest < 75
                                            ? "#d97706"
                                            : "#059669",
                                    }}
                                  />
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="col-span-5 border-l border-slate-200 pl-3">
                    <p className="mb-1 text-[10px] font-semibold text-slate-600">
                      หัวข้อที่ควรเสริมเพิ่มเติม (&lt;60%)
                    </p>
                    {sub.weakTopics.length === 0 ? (
                      <p className="text-[10px] text-emerald-700">
                        {sub.examCount > 0 ? "ไม่พบหัวข้อที่ต่ำกว่า 60% ในขณะนี้" : "ยังไม่มีข้อมูลข้อสอบเต็มชุด"}
                      </p>
                    ) : (
                      <ul className="space-y-1 text-[10px]">
                        {sub.weakTopics.map((tp) => (
                          <li key={tp.topic} className="flex items-center justify-between gap-2">
                            <span className="truncate text-slate-800">• {tp.topic}</span>
                            <span className="shrink-0 font-semibold text-rose-700">
                              {tp.pct}% ({tp.ok}/{tp.n})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Essay Answers (ALWAYS visible in PDF) */}
      <section className="print-section mt-4">
        <div className="mb-1.5 flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-slate-950">
            3. ผลการประเมินข้อเขียน / อัตนัย ({LEVEL_NAMES[level]})
          </h2>
          <span className="text-[10px] text-slate-600">
            ทั้งหมด {levelEssays.length} ข้อ (ตรวจแล้ว {gradedEssaysCount} ข้อ · รอตรวจ{" "}
            {pendingEssaysCount} ข้อ)
          </span>
        </div>
        {levelEssays.length === 0 ? (
          <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            ยังไม่มีคำตอบข้อเขียนของนักเรียนในระดับชั้น {LEVEL_NAMES[level]}
          </div>
        ) : (
          <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="w-24 border border-slate-300 px-2 py-1.5 text-center font-semibold">
                  วิชา / ข้อ
                </th>
                <th className="w-[34%] border border-slate-300 px-2 py-1.5 text-left font-semibold">
                  โจทย์ / คำตอบโดยสังเขป
                </th>
                <th className="w-20 border border-slate-300 px-2 py-1.5 text-center font-semibold">
                  คะแนน
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-left font-semibold">
                  ความเห็นครูผู้ตรวจ
                </th>
              </tr>
            </thead>
            <tbody>
              {levelEssays.map(({ essay: e, subjectName }) => (
                <tr key={`${e.attempt_id}-${e.qid}`}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center align-top font-semibold">
                    {subjectName && (
                      <p className="text-[9.5px] font-medium text-slate-600">{subjectName}</p>
                    )}
                    <p>ข้อ {e.no}</p>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top">
                    <p className="font-medium text-slate-800">{truncateText(e.prompt, 95)}</p>
                    <p className="mt-0.5 text-[10px] text-slate-600">
                      คำตอบ: {e.answer ? truncateText(e.answer, 110) : "(ไม่ได้ตอบ)"}
                    </p>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center align-top">
                    {e.score !== null ? (
                      <span className="font-bold text-slate-900">
                        {e.score} / {e.max_points}
                      </span>
                    ) : (
                      <span className="inline-block rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        รอตรวจ
                      </span>
                    )}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top text-slate-700">
                    {e.comment?.trim() ? (
                      e.comment
                    ) : e.score === null && e.ai_feedback ? (
                      <span className="text-slate-500 italic">
                        (ข้อเสนอแนะเบื้องต้นจาก AI) {truncateText(e.ai_feedback, 120)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Section 4: Teacher Notes & Signatures */}
      <section className="print-signature mt-5 rounded border border-slate-300 p-3">
        <h2 className="text-xs font-bold text-slate-900">4. บันทึกและข้อเสนอแนะเพิ่มเติมจากครูผู้สอน</h2>
        <div className="mt-2 space-y-4">
          <div className="border-b border-dotted border-slate-400 pt-2" />
          <div className="border-b border-dotted border-slate-400 pt-2" />
          <div className="border-b border-dotted border-slate-400 pt-2" />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-8 pt-2 text-center text-[11px]">
          <div>
            <p className="text-slate-700">
              ลงชื่อ ...........................................................
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              (
              {teacherName
                ? `ครู${teacherName}`
                : "..........................................................."}
              )
            </p>
            <p className="text-[10px] text-slate-600">ครูผู้สอน / ครูประจำชั้น</p>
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
            <p className="text-[10px] text-slate-600">ผู้ปกครองนักเรียนรับทราบ</p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              วันที่ ............ / ............ / ................
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-3 flex items-center justify-between border-t border-slate-200 pt-1.5 text-[9.5px] text-slate-500">
        <span>เอกสารรายงานผลรายบุคคล · โรงเรียน{school.name}</span>
        <span>พิมพ์เมื่อ {formatThaiReportDateTime(reportDate)} · COOL QUIZ : PRE O-NET</span>
      </footer>
    </div>
  );
}

export function StudentReportPrint(props: StudentReportPrintProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <div className="print-report-sheet" data-report-sheet="student">
      <StudentReportSheetContent {...props} />
    </div>,
    document.body,
  );
}

export function StudentReportBatchPrint({
  items,
  school,
  level,
  teacherName,
  generatedAt,
}: StudentReportBatchPrintProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const reportDate = useMemo(() => generatedAt ?? new Date(), [generatedAt]);

  if (!mounted || items.length === 0) return null;

  return createPortal(
    <div className="print-report-sheet" data-report-sheet="student">
      {items.map((item, index) => (
        <div key={item.student.id} className={index > 0 ? "print-page-break" : undefined}>
          <StudentReportSheetContent
            student={item.student}
            school={school}
            level={level}
            attempts={item.attempts}
            essays={item.essays}
            teacherName={teacherName}
            generatedAt={reportDate}
          />
        </div>
      ))}
    </div>,
    document.body,
  );
}
