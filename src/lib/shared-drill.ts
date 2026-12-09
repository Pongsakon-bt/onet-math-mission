import { z } from 'zod';
import { isCorrect, type Question } from '@/data/exam-types';

export const drillScopeSchema = z.object({ level: z.enum(['p6', 'm3']), subject: z.enum(['math', 'thai', 'eng', 'sci']), topic: z.string().trim().min(1).max(300) });
export const identitySchema = z.object({ firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80), grade: z.enum(['p4', 'p5', 'p6', 'm1', 'm2', 'm3']) });
export type DrillScope = z.infer<typeof drillScopeSchema>;
export type DrillIdentity = z.infer<typeof identitySchema>;
export type PublicQuestion = Pick<Question, 'id' | 'no' | 'prompt' | 'points'> & (
  { type: 'mcq' | 'multi'; choices: { text?: string }[] } |
  { type: 'numeric'; unit?: string } |
  { type: 'truefalse'; items: { label: string; text: string }[] }
);
export type SharedResult = DrillScope & DrillIdentity & { id: string; score: number; total: number; percent: number; startedAt: string; submittedAt: string; elapsedMs: number };
export const GRADE_NAMES: Record<DrillIdentity['grade'], string> = { p4: 'ป.4', p5: 'ป.5', p6: 'ป.6', m1: 'ม.1', m2: 'ม.2', m3: 'ม.3' };

/** Explicit allowlist: never send keys, hints or explanations to public participants. */
export function publicQuestion(q: Question): PublicQuestion {
  const base = { id: q.id, no: q.no, prompt: q.prompt, points: q.points };
  if (q.type === 'mcq' || q.type === 'multi') return { ...base, type: q.type, choices: q.choices.map(c => ({ text: c.text ?? '' })) };
  if (q.type === 'numeric') return { ...base, type: q.type, ...(q.unit ? { unit: q.unit } : {}) };
  if (q.type === 'truefalse') return { ...base, type: q.type, items: q.items.map(it => ({ label: it.label, text: it.text })) };
  throw new Error('รูปแบบแบบฝึกนี้ยังไม่รองรับการแชร์');
}

export function sharedScore(items: Question[], answers: Record<string, unknown>) {
  let score = 0;
  for (const q of items) {
    const a = answers[q.id];
    const valid = q.type === 'mcq' ? typeof a === 'number' : q.type === 'numeric' ? (typeof a === 'string' || typeof a === 'number') && String(a).trim() !== '' && Number.isFinite(Number(a)) : q.type === 'multi' ? Array.isArray(a) && a.every(v => typeof v === 'number') : q.type === 'truefalse' ? typeof a === 'object' && a !== null && !Array.isArray(a) : false;
    if (valid && isCorrect(q, a)) score++;
  }
  const total = items.length;
  return { score, total, percent: total ? Math.round(score / total * 100) : 0 };
}
export function elapsedLabel(ms: number) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
