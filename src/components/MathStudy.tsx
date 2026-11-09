import { useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Attempt } from "@/lib/progress";
import { mathStudyQuestions } from "@/lib/math-study";
import { Rich } from "./exam/Rich";
import { FigureView } from "./exam/Figures";
import { MathSolution } from "./exam/MathSolution";

export function MathStudy({ attempt }: { attempt: Attempt }) {
  const rows = useMemo(() => mathStudyQuestions(attempt), [attempt]);
  const [wrongOnly, setWrongOnly] = useState(false);
  const [index, setIndex] = useState(0);
  const shown = wrongOnly ? rows.filter((row) => !row.correct) : rows;
  const row = shown[index] ?? shown[0];
  if (!rows.length) return null;
  return <section id="math-study" className="scroll-mt-4 border-y border-border py-5">
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <h2 className="mr-auto flex items-center gap-2 font-display text-xl"><BookOpen className="h-5 w-5" /> เรียนรู้คณิตศาสตร์หลังสอบ</h2>
      <Button size="sm" variant={!wrongOnly ? "default" : "outline"} aria-pressed={!wrongOnly} onClick={() => { setWrongOnly(false); setIndex(0); }}>ทุกข้อ {rows.length}</Button>
      <Button size="sm" variant={wrongOnly ? "default" : "outline"} aria-pressed={wrongOnly} onClick={() => { setWrongOnly(true); setIndex(0); }}>ข้อที่ตอบผิด {rows.filter((r) => !r.correct).length}</Button>
    </div>
    {!row ? <p className="py-5 text-success">ตอบถูกครบทุกข้อแล้ว</p> : <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label htmlFor="math-study-question" className="text-sm font-semibold">เลือกข้อ</label>
        <select id="math-study-question" className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm" value={index} onChange={(event) => setIndex(Number(event.target.value))}>
          {shown.map((item, i) => <option key={item.question.id} value={i}>ข้อ {item.attemptNo} · ปีการศึกษา {item.year} · {item.question.topic}</option>)}
        </select>
        <Button size="icon" variant="outline" aria-label="เฉลยข้อก่อนหน้า" title="ข้อก่อนหน้า" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft /></Button>
        <Button size="icon" variant="outline" aria-label="เฉลยข้อถัดไป" title="ข้อถัดไป" disabled={index >= shown.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight /></Button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">ข้อ {row.attemptNo} · ต้นฉบับข้อ {row.question.no} ปีการศึกษา {row.year}</span>
        {row.correct ? <span className="flex items-center gap-1 text-success"><CheckCircle2 className="h-4 w-4" /> ตอบถูก</span> : <span className="flex items-center gap-1 text-destructive"><XCircle className="h-4 w-4" /> ยังไม่ถูก</span>}
      </div>
      <article className="grid gap-6 lg:grid-cols-2" key={row.question.id}>
        <div className="min-w-0 space-y-3">
          <p className="font-semibold leading-relaxed"><Rich text={row.question.prompt} /></p>
          {row.question.figure && <FigureView figure={row.question.figure} />}
          {row.question.promptAfter && <p className="font-semibold"><Rich text={row.question.promptAfter} /></p>}
          {row.question.type === "mcq" && <ol className="space-y-2 text-sm">{row.question.choices.map((choice, i) => <li key={i}><span className="mr-2 font-semibold">{i + 1}.</span><Rich text={choice.text ?? ""} /></li>)}</ol>}
        </div>
        <div className="min-w-0 border-t border-border pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0"><MathSolution question={row.question} /></div>
      </article>
    </>}
  </section>;
}