import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const teacherResetPre = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ studentId: z.string().uuid(), level: z.enum(["p6", "m3"]), subject: z.enum(["math", "thai", "eng", "sci"]), kind: z.enum(["pre1", "pre2"]) }))
  .handler(async ({ data, context }) => {
    // The SQL function checks teacher role and school, and resets atomically.
    const { error } = await context.supabase.rpc("teacher_reset_pre", { _student_id: data.studentId, _level: data.level, _subject: data.subject, _kind: data.kind });
    return error ? { ok: false as const, error: "รีเซ็ตไม่สำเร็จ หรือไม่มีสิทธิ์ดูแลนักเรียนคนนี้" } : { ok: true as const };
  });