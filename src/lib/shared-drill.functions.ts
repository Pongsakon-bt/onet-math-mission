import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { drillScopeSchema, identitySchema, publicQuestion, sharedScore, type SharedResult } from './shared-drill';

const tokenSchema = z.object({ token: z.string().min(1).max(4000) });
export const createDrillShare = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => drillScopeSchema.parse(input))
  .handler(async ({ data }) => {
    const { analyzeSubject } = await import('@/data/analysis');
    if (!analyzeSubject(data.level, data.subject).topics.some(t => t.topic === data.topic)) throw new Error('ไม่พบเรื่องนี้');
    const { readCached, signPayload } = await import('./shared-drill.server');
    const items = await readCached(data);
    items.forEach(publicQuestion);
    return { token: await signPayload({ ...data, kind: 'share', version: 1 }) };
  });

export const getSharedDrill = createServerFn({ method: 'GET' })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }) => {
    const { verifyPayload, readCached } = await import('./shared-drill.server');
    const scope = await verifyPayload(data.token);
    if (scope.kind !== 'share') throw new Error('ลิงก์แชร์ไม่ถูกต้อง');
    const items = await readCached(scope);
    return { level: scope.level, subject: scope.subject, topic: scope.topic, items: items.map(publicQuestion) };
  });

export const startSharedDrill = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => tokenSchema.extend({ identity: identitySchema }).parse(input))
  .handler(async ({ data }) => {
    const { verifyPayload, signPayload, readCached } = await import('./shared-drill.server');
    const scope = await verifyPayload(data.token);
    if (scope.kind !== 'share') throw new Error('ลิงก์แชร์ไม่ถูกต้อง');
    await readCached(scope);
    const startedAt = new Date().toISOString();
    const id = crypto.randomUUID();
    const attempt = await signPayload({ ...scope, ...data.identity, kind: 'attempt', id, startedAt });
    return { attempt, startedAt, id };
  });

export const submitSharedDrill = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => tokenSchema.extend({ answers: z.record(z.string().max(500), z.unknown()).refine(a => Object.keys(a).length <= 100) }).parse(input))
  .handler(async ({ data }): Promise<SharedResult> => {
    const { verifyPayload, readCached } = await import('./shared-drill.server');
    const payload = await verifyPayload(data.token);
    if (payload.kind !== 'attempt') throw new Error('กรุณาเริ่มทำแบบฝึกก่อน');
    const items = await readCached(payload);
    const submittedAt = new Date().toISOString();
    return { level: payload.level, subject: payload.subject, topic: payload.topic, firstName: payload.firstName, lastName: payload.lastName, grade: payload.grade, id: payload.id, startedAt: payload.startedAt, submittedAt, elapsedMs: Math.max(0, Date.parse(submittedAt) - Date.parse(payload.startedAt)), ...sharedScore(items, data.answers) };
  });
