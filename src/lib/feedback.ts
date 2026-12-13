import { z } from "zod";
export const FEEDBACK_CATEGORIES = { suggestion: "ข้อเสนอแนะ", problem: "ปัญหาการใช้งาน", exam: "ข้อสอบหรือเฉลย", other: "อื่น ๆ" };
export const feedbackSchema = z.object({
  category: z.enum(["suggestion", "problem", "exam", "other"]),
  message: z.string().trim().min(1).max(4000),
  image_paths: z.array(z.string()).max(3),
  page_url: z.string().max(2000),
});
export function feedbackImageError(files: { size: number; type: string }[]): string | null {
  if (files.length > 3) return "แนบภาพได้สูงสุด 3 รูป";
  if (files.some((f) => !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(f.type))) return "รองรับภาพ PNG, JPEG, WebP และ GIF";
  if (files.some((f) => f.size > 5 * 1024 * 1024)) return "ภาพแต่ละรูปต้องไม่เกิน 5 MB";
  return null;
}
export function ownImagePaths(paths: string[], uid: string): boolean {
  return paths.every((p) => p.startsWith(`${uid}/`) && !p.includes("..") && p.split("/").length === 2);
}
