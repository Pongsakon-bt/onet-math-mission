import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, MessageSquarePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAccount } from "@/lib/session";
import { supabase } from "@/integrations/supabase/client";
import { FEEDBACK_CATEGORIES, feedbackImageError } from "@/lib/feedback";
import { myFeedback, sendFeedback } from "@/lib/feedback.functions";

export function FeedbackButton() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<keyof typeof FEEDBACK_CATEGORIES>("suggestion");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const send = useServerFn(sendFeedback);
  const load = useServerFn(myFeedback);
  const qc = useQueryClient();
  const history = useQuery({ queryKey: ["my-feedback", account?.id], queryFn: () => load(), enabled: open && !!account });
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f)); setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);
  if (!account || account.role === "admin") return null;
  const add = (incoming: File[]) => {
    const next = [...files, ...incoming]; const error = feedbackImageError(next);
    if (error) { setNotice(error); return; }
    setFiles(next); setNotice("");
  };
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button variant="ghost" size="sm" className="shrink-0 text-nav-muted hover:bg-nav-hover hover:text-nav-text"><MessageSquarePlus className="h-4 w-4" />แจ้งแอดมิน</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
      <DialogHeader><DialogTitle>แจ้งแอดมิน</DialogTitle><DialogDescription>{account.first} {account.last} · โรงเรียน{account.schoolName}</DialogDescription></DialogHeader>
      <form className="space-y-4" onPaste={(e) => { const pasted = Array.from(e.clipboardData.files); if (pasted.length) { e.preventDefault(); add(pasted); } }} onSubmit={async (e) => {
        e.preventDefault(); if (busy || !message.trim()) return;
        setBusy(true); setNotice("");
        try {
          const paths: string[] = [];
          for (const file of files) {
            const path = `${account.id}/${crypto.randomUUID()}.${file.type.split("/")[1] ?? "png"}`;
            const { error } = await supabase.storage.from("feedback-images").upload(path, file, { contentType: file.type });
            if (error) throw new Error("อัปโหลดภาพไม่สำเร็จ กรุณาลองใหม่");
            paths.push(path);
          }
          await send({ data: { category, message, image_paths: paths, page_url: window.location.pathname + window.location.search } });
          setMessage(""); setFiles([]); setNotice("ส่งเรื่องถึงแอดมินแล้ว");
          await qc.invalidateQueries({ queryKey: ["my-feedback"] });
        } catch (error) { setNotice(error instanceof Error ? error.message : "ส่งเรื่องไม่สำเร็จ"); }
        finally { setBusy(false); }
      }}>
        <div className="space-y-2"><label className="text-sm font-semibold">ประเภทเรื่อง</label><Select value={category} onValueChange={(v) => { if (v in FEEDBACK_CATEGORIES) setCategory(v as keyof typeof FEEDBACK_CATEGORIES); }}><SelectTrigger aria-label="ประเภทเรื่อง"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(FEEDBACK_CATEGORIES).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><label htmlFor="feedback-message" className="text-sm font-semibold">รายละเอียด</label><Textarea id="feedback-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={4000} required rows={4} disabled={busy} /></div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="hidden" onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}><ImagePlus className="h-4 w-4" />แนบภาพ ({files.length}/3)</Button>
        <p className="text-xs text-muted-foreground">สูงสุด 3 รูป · รูปละไม่เกิน 5 MB</p>
        <div className="grid grid-cols-3 gap-2">{previews.map((url, i) => <div key={url} className="relative"><img src={url} alt={`ภาพแนบ ${i + 1}`} className="aspect-square w-full rounded-md border border-border object-cover" /><Button type="button" size="icon" variant="secondary" aria-label={`ลบภาพ ${i + 1}`} disabled={busy} className="absolute right-1 top-1 h-6 w-6" onClick={() => setFiles((fs) => fs.filter((_, index) => index !== i))}><X className="h-3 w-3" /></Button></div>)}</div>
        {notice && <p role="status" className="text-sm text-primary">{notice}</p>}
        <Button type="submit" disabled={busy || !message.trim()} className="w-full"><Send className="h-4 w-4" />{busy ? "กำลังส่ง..." : "ส่งเรื่อง"}</Button>
      </form>
      <section className="space-y-2 border-t border-border pt-3"><h3 className="text-sm font-semibold">เรื่องที่ฉันส่งล่าสุด</h3>{history.isLoading ? <p className="text-sm text-muted-foreground">กำลังโหลด...</p> : history.isError ? <p className="text-sm text-destructive">โหลดประวัติไม่สำเร็จ</p> : history.data?.length ? history.data.map((item) => <div key={item.id} className="border-b border-border py-2 text-sm"><div className="flex justify-between gap-2"><time className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })}</time><span className="text-xs text-primary">{item.status === "done" ? "ดำเนินการแล้ว" : "รอดำเนินการ"}</span></div><p className="whitespace-pre-wrap break-words">{item.message}</p></div>) : <p className="text-sm text-muted-foreground">ยังไม่มีเรื่องที่ส่ง</p>}</section>
    </DialogContent>
  </Dialog>;
}
