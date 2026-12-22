import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MIN_PASSWORD } from "./account-id";
import { z } from "zod";

/** Verify caller is admin (via their own RLS-scoped client), then return the privileged client. */
async function adminClient(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const amIAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    return !!data;
  });

export const adminFeedbackList = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminClient(context);
    const { data: rows, error } = await db.from("admin_feedback").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error("โหลดข้อเสนอแนะไม่สำเร็จ");
    const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
    const { data: profiles } = ids.length ? await db.from("profiles").select("id,first_name,last_name,school_code").in("id", ids) : { data: [] };
    const codes = [...new Set((profiles ?? []).map((p) => p.school_code))];
    const { data: schools } = codes.length ? await db.from("schools").select("code,name,province").in("code", codes) : { data: [] };
    return Promise.all((rows ?? []).map(async (row) => {
      const profile = profiles?.find((p) => p.id === row.user_id);
      const school = schools?.find((s) => s.code === profile?.school_code);
      const { data: images } = row.image_paths.length ? await db.storage.from("feedback-images").createSignedUrls(row.image_paths, 3600) : { data: [] };
      return { ...row, sender: profile ? `${profile.first_name} ${profile.last_name}` : "ผู้ใช้งาน", school: school?.name ?? "", province: school?.province ?? "", images: (images ?? []).map((i) => i.signedUrl).filter((url): url is string => !!url) };
    }));
  });

export const adminFeedbackStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["open", "done"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminClient(context);
    const { data: row, error } = await db.from("admin_feedback").update({ status: data.status }).eq("id", data.id).select("id").maybeSingle();
    if (error || !row) throw new Error("เปลี่ยนสถานะไม่สำเร็จ");
    return { ok: true };
  });

/** Everything the admin page needs: schools in use, users, attempts summary, essays. */
export const adminOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminClient(context);
    const [{ data: profiles }, { data: roles }, { data: attempts }, { data: essays }] = await Promise.all([
      db.from("profiles").select("id, first_name, last_name, school_code, created_at").order("created_at", { ascending: false }).limit(5000),
      db.from("user_roles").select("user_id, role"),
      db.from("attempts").select("user_id, kind, level, subject, label, at, items").order("at", { ascending: false }).limit(5000),
      db.from("essay_answers").select("attempt_id, qid, user_id, no, prompt, max_points, answer, score, comment, ai_score, ai_feedback, ai_status, ai_error, created_at").order("created_at", { ascending: false }).limit(2000),
    ]);
    const codes = [...new Set((profiles ?? []).map((p) => p.school_code))];
    const { data: schools } = codes.length
      ? await db.from("schools").select("code, name, amphoe, province").in("code", codes)
      : { data: [] as { code: string; name: string; amphoe: string | null; province: string | null }[] };
    const attemptSummary = (attempts ?? []).map((a) => {
      const items = (a.items as { correct?: boolean }[]) ?? [];
      const ok = items.filter((i) => i?.correct).length;
      return { user_id: a.user_id, kind: a.kind, level: a.level, subject: a.subject, label: a.label, at: a.at, pct: items.length ? Math.round((ok / items.length) * 100) : null };
    });
    return { profiles: profiles ?? [], roles: roles ?? [], attempts: attemptSummary, essays: essays ?? [], schools: schools ?? [] };
  });

export const adminResetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; password: string }) => ({ userId: String(d.userId), password: String(d.password ?? "") }))
  .handler(async ({ data, context }) => {
    const db = await adminClient(context);
    if (data.password.length < MIN_PASSWORD) return { ok: false as const, error: `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD} ตัว` };
    const { error } = await db.auth.admin.updateUserById(data.userId, { password: data.password });
    return error ? { ok: false as const, error: "ตั้งรหัสผ่านใหม่ไม่สำเร็จ" } : { ok: true as const };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => ({ userId: String(d.userId) }))
  .handler(async ({ data, context }) => {
    const db = await adminClient(context);
    if (data.userId === context.userId) return { ok: false as const, error: "ลบบัญชีแอดมินของตัวเองไม่ได้" };
    await db.from("essay_answers").delete().eq("user_id", data.userId);
    await db.from("attempts").delete().eq("user_id", data.userId);
    const { error } = await db.auth.admin.deleteUser(data.userId);
    return error ? { ok: false as const, error: "ลบบัญชีไม่สำเร็จ" } : { ok: true as const };
  });

export const adminGradeEssay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { attemptId: string; qid: string; score: number | null; comment: string }) => ({
    attemptId: String(d.attemptId), qid: String(d.qid), score: d.score == null ? null : Number(d.score), comment: String(d.comment ?? "").slice(0, 2000),
  }))
  .handler(async ({ data, context }) => {
    const db = await adminClient(context);
    const { error } = await db.from("essay_answers").update({ score: data.score, comment: data.comment || null })
      .eq("attempt_id", data.attemptId).eq("qid", data.qid);
    return error ? { ok: false as const, error: "บันทึกคะแนนไม่สำเร็จ (ตรวจช่วงคะแนน)" } : { ok: true as const };
  });

/** Admin only: get a session for another account so the admin can see the app through that user's eyes. */
export const adminViewAs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => ({ userId: String(d.userId) }))
  .handler(async ({ data, context }) => {
    const db = await adminClient(context);
    const { data: u } = await db.auth.admin.getUserById(data.userId);
    const email = u?.user?.email;
    if (!email) return { ok: false as const, error: "ไม่พบบัญชีนี้" };
    const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
    if (error || !link.properties?.hashed_token) return { ok: false as const, error: "เปิดมุมมองไม่สำเร็จ" };
    const { createClient } = await import("@supabase/supabase-js");
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const c = createClient(process.env["SUPABASE_URL"]!, key, { auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (i, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(i, { ...init, headers: h }); } } });
    const { data: v } = await c.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
    if (!v.session) return { ok: false as const, error: "เปิดมุมมองไม่สำเร็จ" };
    return { ok: true as const, access_token: v.session.access_token, refresh_token: v.session.refresh_token };
  });
