import { catalog } from "@/data/catalog";
import type { Question } from "@/data/exam-types";
import type { Attempt } from "./progress";

const principles: [RegExp, string, string][] = [
  [/เสียง|ออกเสียง|สระ|พยัญชนะ/, "พิจารณาเสียงของคำในตำแหน่งที่โจทย์กำหนด แล้วเทียบกับเสียงของตัวเลือก", "ตัวอักษรเหมือนกันอาจออกเสียงต่างกัน อย่าตัดสินจากรูปสะกดเพียงอย่างเดียว"],
  [/ไวยากรณ์|tense|กาล|ประโยค|คำบุพบท|คำเชื่อม|วรรคตอน/i, "หาประธาน กริยา และคำบอกเวลา แล้วตรวจรูปคำและโครงสร้างให้สอดคล้องกัน", "ประโยคที่ถูกไวยากรณ์ต้องมีความหมายเข้ากับข้อความรอบช่องว่างด้วย"],
  [/หัวข้อ|ใจความ|สรุป/, "อ่านทั้งบทเพื่อหาเรื่องที่กล่าวถึงโดยรวม แยกใจความหลักออกจากตัวอย่าง", "ตัวเลือกที่กล่าวถึงรายละเอียดเพียงส่วนเดียวอาจไม่ใช่ใจความของทั้งเรื่อง"],
  [/ป้าย|สัญลักษณ์|เมนู|กราฟ|เงื่อนไข|ตาราง|พยากรณ์/, "อ่านข้อความ ตัวเลข สัญลักษณ์ และเงื่อนไขจากภาพประกอบให้ครบก่อนเทียบตัวเลือก", "ตรวจหน่วย ช่วงเวลา และข้อยกเว้น อย่าใช้ความรู้ทั่วไปแทนข้อมูลในภาพ"],
  [/อ่าน|reading|รายละเอียด|เปรียบเทียบ/i, "อ่านคำถามเพื่อรู้ว่าจะหาอะไร แล้วกลับไปหาข้อความสนับสนุนในบทอ่าน", "คำตอบอาจใช้คำต่างจากบทอ่านแต่มีความหมายเดียวกัน ระวังตัวเลือกที่เกินข้อมูล"],
  [/คำศัพท์|ความหมาย|vocabulary/i, "ใช้ประโยคก่อนและหลังช่วยหาความหมายของคำ แล้วตรวจชนิดของคำในตำแหน่งนั้น", "คำแปลที่จำได้อาจไม่ตรงบริบท ต้องอ่านประโยคทั้งประโยค"],
];

export function englishExplanation(question: Question) {
  const rule = principles.find(([pattern]) => pattern.test(question.topic));
  return {
    idea: rule?.[1] ?? "อ่านบทสนทนาทั้งก่อนและหลังช่องว่าง ระบุผู้พูด สถานการณ์ และเจตนา แล้วเลือกสำนวนที่ตอบได้ตรงเรื่อง",
    caution: rule?.[2] ?? "อย่าเลือกเพียงเพราะคำศัพท์ตรงกัน ต้องตรวจว่าคำตอบต่อเนื่องกับคำถามและเหมาะกับสถานการณ์",
    steps: question.steps,
    incomplete: question.steps.length === 0 || question.steps.some((step) => /เฉลยตาม|ตามกระดาษคำตอบ|ตามเฉลย|รอตรวจ/.test(step)),
  };
}

export function englishStudyQuestions(attempt: Attempt) {
  if (attempt.subject !== "eng") return [];
  const map = new Map(Object.values(catalog).filter((exam) => exam.subject === "eng" && exam.level === attempt.level)
    .flatMap((exam) => exam.questions.map((question) => [question.id, { question, year: exam.year }] as const)));
  return attempt.items.flatMap((item, index) => {
    const source = map.get(item.qid);
    return source ? [{ ...source, correct: item.correct, attemptNo: item.no ?? index + 1 }] : [];
  });
}