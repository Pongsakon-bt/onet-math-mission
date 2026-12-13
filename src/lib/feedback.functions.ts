import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { feedbackSchema, ownImagePaths } from "./feedback";

export const sendFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => feedbackSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (!ownImagePaths(data.image_paths, context.userId)) throw new Error("รูปภาพไม่ถูกต้อง");
    const { error } = await context.supabase.from("admin_feedback").insert({ ...data, user_id: context.userId, status: "open" });
    if (error) throw new Error("ส่งเรื่องไม่สำเร็จ กรุณาลองใหม่");
    return { ok: true };
  });
export const myFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("admin_feedback").select("id,category,message,status,created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(30);
    if (error) throw new Error("โหลดเรื่องที่ส่งไม่สำเร็จ");
    return data ?? [];
  });
