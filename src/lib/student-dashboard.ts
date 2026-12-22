import { analyzeSubject } from "@/data/analysis";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import type { Attempt } from "@/lib/progress";
import { nextTopic, topicSkill } from "@/lib/skill";

export const STUDENT_SUBJECTS: readonly Subject[] = ["math", "thai", "eng", "sci"];

export type StudentSubjectSummary = {
  subject: Subject;
  pre1Pct: number | null;
  latestPct: number | null;
  delta: number | null;
  examCount: number;
  drillCount: number;
  totalCount: number;
  lastExamAt: number | null;
  hasPre1: boolean;
  hasPre2: boolean;
};

export type StudentMissionKind = "pre1" | "drill" | "pre2" | "annual";

export type StudentMission = {
  kind: StudentMissionKind;
  subject: Subject;
  topic?: string | undefined;
  title: string;
  subtitle: string;
  ctaLabel: string;
};

/** True for real/PRE exam attempts (excludes practice & drill), matching teacher-stats.ts. */
export const isStudentExamAttempt = (a: Pick<Attempt, "kind">): boolean =>
  a.kind !== "practice" && a.kind !== "drill";

/** Question-count percentage for one attempt, matching teacher-stats.ts and dashboard.tsx. */
export const attemptQuestionPct = (items: Attempt["items"]): number =>
  items.length ? Math.round((items.filter((i) => i.correct).length / items.length) * 100) : 0;

/** Per-subject summary for a student at one level. Exam metrics exclude drill and practice. */
export function computeStudentSubjectSummaries(
  attempts: Attempt[],
  level: Level,
): StudentSubjectSummary[] {
  const sorted = [...attempts].sort((a, b) => a.at - b.at);

  return STUDENT_SUBJECTS.map((subject) => {
    const mine = sorted.filter((a) => a.level === level && a.subject === subject);
    const exams = mine.filter(isStudentExamAttempt);
    const drillCount = mine.filter((a) => a.kind === "drill").length;
    const pre1Rows = exams.filter((a) => a.kind === "pre1");
    const pre2Rows = exams.filter((a) => a.kind === "pre2");
    const latestPre1 = pre1Rows[pre1Rows.length - 1] ?? null;
    const latestExam = exams[exams.length - 1] ?? null;

    const pre1Pct = latestPre1 ? attemptQuestionPct(latestPre1.items) : null;
    const latestPct = latestExam ? attemptQuestionPct(latestExam.items) : null;
    const delta = pre1Pct !== null && latestPct !== null ? latestPct - pre1Pct : null;

    return {
      subject,
      pre1Pct,
      latestPct,
      delta,
      examCount: exams.length,
      drillCount,
      totalCount: mine.length,
      lastExamAt: latestExam ? latestExam.at : null,
      hasPre1: pre1Rows.length > 0,
      hasPre2: pre2Rows.length > 0,
    };
  });
}

/** Pick one clear Next Best Action mission for the student's active level. */
export function computeNextStudentMission(attempts: Attempt[], level: Level): StudentMission {
  const summaries = computeStudentSubjectSummaries(attempts, level);

  // Step 1: Finish PRE O-NET round 1 across all 4 subjects
  const missingPre1 = summaries.find((s) => !s.hasPre1);
  if (missingPre1) {
    const doneCount = summaries.filter((s) => s.hasPre1).length;
    return {
      kind: "pre1",
      subject: missingPre1.subject,
      title: `เริ่มสอบ PRE O-NET ครั้งที่ 1 · วิชา${SUBJECT_NAMES[missingPre1.subject]}`,
      subtitle:
        doneCount === 0
          ? "ทำแบบทดสอบวัดระดับพื้นฐานครบ 4 วิชา เพื่อดูจุดแข็ง-จุดอ่อนและปลดล็อกคลังข้อสอบ"
          : `ทำ PRE ครั้งที่ 1 แล้ว ${doneCount}/4 วิชา เหลืออีก ${4 - doneCount} วิชาเพื่อวิเคราะห์ครบทุกวิชา`,
      ctaLabel: "เริ่มสอบครั้งที่ 1",
    };
  }

  // Step 2: Drill the weakest unpassed topic (< 75%) across all 4 subjects
  const allTopics = STUDENT_SUBJECTS.flatMap((subject) =>
    analyzeSubject(level, subject).topics.map((t) => ({
      ...t,
      subject,
      ...topicSkill(attempts, level, subject, t.topic),
    })),
  );
  const testedWeak = allTopics.filter((t) => t.skill !== null && t.skill < 75);
  const pick = nextTopic(testedWeak) ?? nextTopic(allTopics);
  if (pick) {
    return {
      kind: "drill",
      subject: pick.subject,
      topic: pick.topic,
      title: `ฝึกเรื่อง "${pick.topic}" · ${SUBJECT_NAMES[pick.subject]}`,
      subtitle:
        pick.skill !== null
          ? `ความแม่นยำปัจจุบัน ${pick.skill}% (เป้าหมาย 75% ขึ้นไป) ฝึกชุดย่อย 20 ข้อเพื่ออัปคะแนนให้ผ่าน`
          : `หัวข้อที่ออกสอบบ่อย (${pick.years.length} ปี) ลองฝึกชุดย่อย 20 ข้อเพื่อเก็บคะแนนเพิ่ม`,
      ctaLabel: "ฝึก 20 ข้อเลย",
    };
  }

  // Step 3: Take PRE O-NET round 2 (Post-test) for any subject missing pre2
  const missingPre2 = summaries.find((s) => !s.hasPre2);
  if (missingPre2) {
    return {
      kind: "pre2",
      subject: missingPre2.subject,
      title: `สอบ PRE O-NET ครั้งที่ 2 (Post-test) · ${SUBJECT_NAMES[missingPre2.subject]}`,
      subtitle: "ผ่านหัวข้อสำคัญครบแล้ว มาทดสอบรอบที่ 2 เพื่อวัดพัฒนาการและลุ้นเกียรติบัตรกัน",
      ctaLabel: "ไปสอบครั้งที่ 2",
    };
  }

  // Step 4: Practice timed annual exams for the subject with lowest latest exam score
  const weakest = [...summaries].sort((a, b) => (a.latestPct ?? -1) - (b.latestPct ?? -1))[0]!;
  return {
    kind: "annual",
    subject: weakest.subject,
    title: `ตะลุยข้อสอบจริงรายปี · ${SUBJECT_NAMES[weakest.subject]}`,
    subtitle:
      weakest.latestPct !== null
        ? `คะแนนล่าสุด ${weakest.latestPct}% ฝึกจับเวลาทำข้อสอบจริงย้อนหลังเพื่อเพิ่มความมั่นใจก่อนสอบจริง`
        : "ฝึกจับเวลาทำข้อสอบจริงย้อนหลังเพื่อเพิ่มความมั่นใจก่อนสอบจริง",
    ctaLabel: "เลือกปีข้อสอบ",
  };
}
