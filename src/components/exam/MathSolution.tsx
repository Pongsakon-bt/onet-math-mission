import type { Question } from "@/data/exam-types";
import { mathExplanation } from "@/lib/math-study";
import { Rich } from "./Rich";

export function MathSolution({ question }: { question: Question }) {
  const solution = mathExplanation(question);
  const answer = question.type === "mcq" ? `ตัวเลือก ${question.answer}: ${question.choices[question.answer - 1]?.text ?? ""}`
    : question.type === "numeric" ? `${question.answer} ${question.unit ?? ""}` : null;
  return <div className="space-y-5 text-sm leading-relaxed sm:text-base">
    <div><h3 className="mb-1 font-semibold text-primary">หลักคิด</h3><p><Rich text={solution.idea} /></p></div>
    <div><h3 className="mb-2 font-semibold">วิธีทำทีละขั้น</h3><ol className="space-y-3">{solution.steps.map((step, index) => <li key={index} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span><p className="min-w-0"><Rich text={step} /></p></li>)}</ol></div>
    {answer && <p className="border-l-4 border-success bg-success/10 p-3 font-semibold"><Rich text={`คำตอบ: ${answer}`} /></p>}
    {question.type === "truefalse" && <ul className="space-y-2">{question.items.map((item) => <li key={item.label}><Rich text={`${item.label} ${item.text} — ${item.answer ? "ใช่" : "ไม่ใช่"}`} /></li>)}</ul>}
    <div className="border-t border-border pt-3"><h3 className="mb-1 font-semibold">จุดที่ควรระวัง</h3><p><Rich text={solution.caution} /></p></div>
    {solution.incomplete && <p className="text-sm text-muted-foreground">ข้อนี้มีคำตอบอ้างอิงแล้ว แต่ขั้นคำนวณจากภาพยังไม่ครบ จึงยังไม่แสดงรายละเอียดที่ไม่ได้ยืนยัน</p>}
  </div>;
}