import { describe, expect, it } from 'vitest';
import { publicQuestion, sharedScore, identitySchema, elapsedLabel } from '@/lib/shared-drill';
import type { Question } from '@/data/exam-types';
const base = { no: 1, topic: 'วงจรไฟฟ้า', prompt: 'ทดสอบ', points: 1, steps: ['secret solution'], hints: ['secret hint'] };
const questions: Question[] = [
  { ...base, id: 'mcq', type: 'mcq', choices: [{ text: 'a' }, { text: 'b' }], answer: 2 },
  { ...base, id: 'multi', type: 'multi', choices: [{ text: 'a' }, { text: 'b' }, { text: 'c' }], answers: [1, 3] },
  { ...base, id: 'numeric', type: 'numeric', answer: -2.5 },
  { ...base, id: 'tf', type: 'truefalse', items: [{ label: 'A', text: 'a', answer: true }, { label: 'B', text: 'b', answer: false }] },
];
describe('shared drills', () => {
  it('never exposes answer keys, hints or solutions, including true/false keys', () => {
    for (const q of questions) { const safe = publicQuestion(q); expect(safe).not.toHaveProperty('answer'); expect(safe).not.toHaveProperty('answers'); expect(safe).not.toHaveProperty('hints'); expect(safe).not.toHaveProperty('steps'); if (safe.type === 'truefalse') for (const item of safe.items) expect(item).not.toHaveProperty('answer'); }
  });
  it('requires first name, surname and a supported student class before starting', () => {
    expect(identitySchema.safeParse({ firstName: ' ', lastName: 'สมใจ', grade: 'p6' }).success).toBe(false);
    expect(identitySchema.safeParse({ firstName: 'สมชาย', lastName: '', grade: 'p6' }).success).toBe(false);
    expect(identitySchema.safeParse({ firstName: 'สมชาย', lastName: 'สมใจ', grade: 'm4' }).success).toBe(false);
    for (const grade of ['p4', 'p5', 'p6', 'm1', 'm2', 'm3']) expect(identitySchema.safeParse({ firstName: 'สมชาย', lastName: 'สมใจ', grade }).success).toBe(true);
  });
  it('scores every question type and marks unanswered questions zero', () => {
    expect(sharedScore(questions, { mcq: 2, multi: [3, 1], numeric: '-2.5', tf: { A: true, B: false } })).toEqual({ score: 4, total: 4, percent: 100 });
    expect(sharedScore(questions, { mcq: 2 })).toEqual({ score: 1, total: 4, percent: 25 });
    expect(sharedScore(questions, { mcq: '2', multi: 'wrong', numeric: ' ', tf: null }).score).toBe(0);
  });
  it('counts 20-question drills without inventing or adding items', () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ ...questions[0], ...base, id: `q${i}`, type: 'mcq' as const, answer: 2, choices: [{ text: 'a' }, { text: 'b' }] }));
    expect(sharedScore(items, { q0: 2, q19: 2 })).toEqual({ score: 2, total: 20, percent: 10 });
  });
  it('keeps elapsed time in hours minutes seconds', () => { expect(elapsedLabel(3_661_000)).toBe('01:01:01'); });
});
