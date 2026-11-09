import type { Question } from "@/data/exam-types";
import { thaiExplanation } from "@/lib/thai-study";
import { Rich } from "./Rich";

export function ThaiSolution({ question }: { question: Question }) {
  const solution = thaiExplanation(question);
  const answer = question.type === "mcq" ? `ตัวเลือก ${question.answer}: ${question.choices[question.answer - 1]?.text ?? ""}`
    : question.type === "multi" ? question.answers.map((n) => `ตัวเลือก ${n}: ${question.choices[n - 1]?.text ?? ""}`).join("\n")
    : question.type === "order" ? question.answer.map((n) => question.items[n - 1]).join(" → ")
    : question.type === "numeric" ? String(question.answer) : null;
  return <div className="space-y-5 text-sm leading-relaxed sm:text-base">
    <div><h3 className="mb-1 font-semibold text-primary">หลักคิด</h3><p><Rich text={solution.idea} /></p></div>
    {answer && <p className="whitespace-pre-line border-l-4 border-success bg-success/10 p-3 font-semibold"><Rich text={`คำตอบ: ${answer}`} /></p>}
    {question.type === "truefalse" && <ul className="space-y-2">{question.items.map((item) => <li key={item.label}><Rich text={`${item.label} ${item.text} — ${item.answer ? "ใช่" : "ไม่ใช่"}`} /></li>)}</ul>}
    <div><h3 className="mb-2 font-semibold">{question.type === "essay" ? "แนวการเขียนและตัวอย่างคำตอบ" : "เหตุผลและวิธีพิจารณา"}</h3><ol className="space-y-3">{solution.steps.map((step, index) => <li key={index} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span><p className="min-w-0 whitespace-pre-line"><Rich text={step} /></p></li>)}</ol></div>
    {question.type === "essay" && (question.rubric?.length ? <div><h3 className="mb-2 font-semibold">เกณฑ์ให้คะแนน · เต็ม {question.points} คะแนน</h3><ul className="list-disc space-y-2 pl-5">{question.rubric.map((rule, i) => <li key={i}><Rich text={rule} /></li>)}</ul></div> : <p className="text-sm text-muted-foreground">ข้อมูลต้นฉบับข้อนี้ยังไม่มีเกณฑ์ให้คะแนนแบบละเอียด</p>)}
    <div className="border-t border-border pt-3"><h3 className="mb-1 font-semibold">จุดที่ควรระวัง</h3><p><Rich text={solution.caution} /></p></div>
    {solution.incomplete && <p className="text-sm text-muted-foreground">คำอธิบายต้นฉบับข้อนี้ยังไม่ครบ จึงไม่เพิ่มเหตุผลที่ยังไม่ได้ยืนยัน</p>}
  </div>;
}