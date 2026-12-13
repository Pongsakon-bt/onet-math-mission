import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, RotateCcw, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { adminFeedbackList, adminFeedbackStatus } from "@/lib/admin.functions";
import { FEEDBACK_CATEGORIES } from "@/lib/feedback";
export function useFeedbackInbox() {
  const load = useServerFn(adminFeedbackList);
  return useQuery({ queryKey: ["admin-feedback"], queryFn: () => load() });
}
export function FeedbackInbox() {
  const q = useFeedbackInbox(); const qc = useQueryClient(); const save = useServerFn(adminFeedbackStatus);
  const [filter, setFilter] = useState("open"); const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); const [error, setError] = useState("");
  const rows = (q.data ?? []).filter((r) => filter === "all" || r.status === filter);
  return <section className="space-y-4">
    <div className="flex flex-wrap gap-2">{[["open", "รอดำเนินการ"], ["done", "ดำเนินการแล้ว"], ["all", "ทั้งหมด"]].map(([value, label]) => <Button key={value} variant={filter === value ? "default" : "outline"} size="sm" onClick={() => setFilter(value ?? "all")}>{label}</Button>)}<Button variant="outline" size="icon" aria-label="โหลดข้อเสนอแนะใหม่" onClick={() => q.refetch()}><RefreshCw className="h-4 w-4" /></Button></div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {q.isLoading ? <p>กำลังโหลด...</p> : q.isError ? <p className="text-destructive">โหลดข้อเสนอแนะไม่สำเร็จ</p> : !rows.length ? <p className="py-8 text-center text-muted-foreground">ไม่มีเรื่องในสถานะนี้</p> : rows.map((r) => <article key={r.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-semibold">{r.sender}</h3><p className="text-sm text-muted-foreground">{r.school ? `โรงเรียน${r.school}` : ""} · {r.province} · {new Date(r.created_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })}</p></div><span className="text-sm text-primary">{r.status === "done" ? "ดำเนินการแล้ว" : "รอดำเนินการ"}</span></div>
      <p className="text-xs font-semibold text-muted-foreground">{FEEDBACK_CATEGORIES[r.category as keyof typeof FEEDBACK_CATEGORIES] ?? r.category}</p><p className="whitespace-pre-wrap break-words">{r.message}</p>
      {r.page_url && <p className="break-all text-xs text-muted-foreground">หน้าที่แจ้ง: {r.page_url}</p>}
      <div className="flex flex-wrap gap-2">{r.images.map((url, i) => <Button key={url} variant="outline" className="h-24 w-24 overflow-hidden p-0" aria-label={`เปิดภาพแนบ ${i + 1}`} onClick={() => setImage(url)}><img src={url} alt={`ภาพแนบ ${i + 1}`} className="h-full w-full object-cover" /></Button>)}</div>
      <Button size="sm" variant={r.status === "done" ? "outline" : "default"} disabled={busy === r.id} onClick={async () => { setBusy(r.id); setError(""); try { await save({ data: { id: r.id, status: r.status === "done" ? "open" : "done" } }); await qc.invalidateQueries({ queryKey: ["admin-feedback"] }); } catch { setError("บันทึกสถานะไม่สำเร็จ กรุณาลองใหม่"); } finally { setBusy(null); } }}>{r.status === "done" ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}{busy === r.id ? "กำลังบันทึก..." : r.status === "done" ? "เปิดเรื่องอีกครั้ง" : "ดำเนินการแล้ว"}</Button>
    </article>)}
    <Dialog open={!!image} onOpenChange={(open) => { if (!open) setImage(null); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-auto" aria-describedby={undefined}><DialogTitle>ภาพแนบ</DialogTitle>{image && <img src={image} alt="ภาพแนบขนาดเต็ม" className="max-h-[75dvh] w-full object-contain" />}</DialogContent></Dialog>
  </section>;
}
