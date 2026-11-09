import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeEssayGrade, type EssayGradeRow } from "./essay-grade";

export const getMyEssayGrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { attemptId: string }) => ({ attemptId: String(d.attemptId).slice(0, 200) }))
  .handler(async ({ data, context }): Promise<EssayGradeRow[]> => {
    const { data: rows, error } = await context.supabase.from("essay_answers")
      .select("attempt_id,qid,no,prompt,answer,max_points,score,comment,ai_score,ai_feedback,ai_status,ai_error")
      .eq("attempt_id", data.attemptId).eq("user_id", context.userId);
    if (error) throw new Error("โหลดคำตอบอัตนัยไม่สำเร็จ");
    return rows ?? [];
  });

export const gradeMyEssay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { attemptId: string; qid: string }) => ({ attemptId: String(d.attemptId).slice(0, 200), qid: String(d.qid).slice(0, 200) }))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { data: e } = await context.supabase.from("essay_answers").select("*")
      .eq("attempt_id", data.attemptId).eq("qid", data.qid).eq("user_id", context.userId).maybeSingle();
    if (!e) return { ok: false, error: "ไม่พบคำตอบของคุณ" };
    if (e.score !== null || e.ai_score !== null) return { ok: true };
    if (e.ai_status === "blocked" || e.ai_status === "failed") return { ok: false, error: e.ai_error ?? "คำตอบนี้ตรวจไม่สำเร็จ กรุณาให้ครูตรวจ" };
    if (e.ai_status === "grading") return { ok: false, error: "คำตอบนี้อยู่ระหว่างตรวจ หากค้างนานกรุณาให้ครูตรวจ" };
    // Derive the prompt, context, rubric and maximum from the real exam, never student-supplied grading fields.
    const { catalog } = await import("@/data/catalog");
    const question = Object.values(catalog).flatMap((x) => x.questions).find((q) => q.id === e.qid && q.type === "essay");
    if (!question || question.type !== "essay") return { ok: false, error: "ไม่พบเกณฑ์ตรวจของข้อสอบนี้ กรุณาให้ครูตรวจ" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: block } = await supabaseAdmin.from("essay_ai_service_state").select("message").eq("id", "grading").maybeSingle();
    if (block) return { ok: false, error: block.message };
    const { data: claimed, error: claimError } = await supabaseAdmin.from("essay_answers").update({ ai_status: "grading", ai_error: null })
      .eq("attempt_id", e.attempt_id).eq("qid", e.qid).eq("user_id", context.userId).is("ai_status", null).is("ai_score", null).is("score", null).select("qid");
    if (claimError) return { ok: false, error: "เริ่มตรวจไม่สำเร็จ" };
    if (!claimed?.length) return { ok: false, error: "คำตอบนี้อยู่ระหว่างตรวจ" };
    try {
      const apiKey = process.env['LOVABLE_API_KEY'];
      if (!apiKey) throw new Error("ยังไม่ได้ตั้งค่าบริการ AI");
      const { gradeEssayWithAi } = await import("./essay-grading.server");
      const raw = await gradeEssayWithAi(apiKey, question, e.answer);
      const g = normalizeEssayGrade(raw.score, raw.feedback, question.points);
      const { error } = await supabaseAdmin.from("essay_answers").update({ ai_score: g.score, ai_feedback: g.feedback, ai_status: "complete", ai_error: null, max_points: question.points })
        .eq("attempt_id", e.attempt_id).eq("qid", e.qid).eq("user_id", context.userId);
      if (error) throw new Error("บันทึกผลตรวจไม่สำเร็จ กรุณาให้ครูตรวจ");
      return { ok: true };
    } catch (err) {
      const { gradingError } = await import("./essay-grading.server");
      const failure = gradingError(err);
      if (failure.blocked) {
        await supabaseAdmin.from("essay_ai_service_state").upsert({ id: "grading", message: failure.message, status: failure.status });
      }
      await supabaseAdmin.from("essay_answers").update({ ai_status: failure.blocked ? "blocked" : "failed", ai_error: failure.message })
        .eq("attempt_id", e.attempt_id).eq("qid", e.qid).eq("user_id", context.userId);
      return { ok: false, error: failure.message };
    }
  });