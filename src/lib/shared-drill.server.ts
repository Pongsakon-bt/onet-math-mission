import { z } from 'zod';
import { drillScopeSchema, identitySchema, type DrillScope } from './shared-drill';
import type { Question } from '@/data/exam-types';
import { supabaseAdmin } from '@/integrations/supabase/client.server';

const payloadSchema = z.discriminatedUnion('kind', [
  drillScopeSchema.extend({ kind: z.literal('share'), version: z.literal(1) }),
  drillScopeSchema.extend(identitySchema.shape).extend({ kind: z.literal('attempt'), version: z.literal(1), id: z.string().uuid(), startedAt: z.string().datetime() }),
]);
type Payload = z.infer<typeof payloadSchema>;
const enc = new TextEncoder();
function base64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function bytes(s: string) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); }
async function key() {
  const secret = process.env['DRILL_SHARE_SECRET'];
  if (!secret) throw new Error('ระบบแชร์ยังไม่พร้อม กรุณาลองใหม่');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function signPayload(payload: Payload) {
  const body = base64(enc.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', await key(), enc.encode(body));
  return `${body}.${base64(new Uint8Array(signature))}`;
}
export async function verifyPayload(token: string) {
  try {
    const [body, sig, extra] = token.split('.');
    if (!body || !sig || extra || !await crypto.subtle.verify('HMAC', await key(), bytes(sig), enc.encode(body))) throw new Error();
    return payloadSchema.parse(JSON.parse(new TextDecoder().decode(bytes(body))));
  } catch { throw new Error('ลิงก์แชร์ไม่ถูกต้องหรือใช้งานไม่ได้'); }
}
export async function readCached(scope: DrillScope) {
  const { data, error } = await supabaseAdmin.from('drill_sets').select('items').eq('level', scope.level).eq('subject', scope.subject).eq('topic', scope.topic).maybeSingle();
  if (error) throw new Error('โหลดแบบฝึกไม่สำเร็จ กรุณาลองใหม่');
  if (!data || !Array.isArray(data.items) || !data.items.length) throw new Error('เรื่องนี้ยังไม่มีแบบฝึกที่เตรียมไว้ กรุณาเปิดแบบฝึกในระบบก่อนแชร์');
  return data.items as unknown as Question[];
}
