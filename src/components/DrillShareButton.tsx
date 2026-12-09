import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useRouter } from '@tanstack/react-router';
import { Share2, Copy, Loader2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createDrillShare } from '@/lib/shared-drill.functions';
import type { DrillScope } from '@/lib/shared-drill';
import { publicShareUrl } from '@/lib/share-url';

export function DrillShareButton(scope: DrillScope) {
  const create = useServerFn(createDrillShare);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [open, setOpen] = useState(false);
  async function share() {
    setBusy(true);
    try {
      const { token } = await create({ data: scope });
      const path = router.buildLocation({ to: '/shared-drill/$token', params: { token } }).href;
      const link = publicShareUrl(path);
      setUrl(link); setOpen(true);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'สร้างลิงก์ไม่สำเร็จ'); }
    finally { setBusy(false); }
  }
  async function copy() { try { await navigator.clipboard.writeText(url); toast.success('คัดลอกลิงก์แล้ว'); } catch { toast.error('กรุณาเลือกและคัดลอกลิงก์ด้านล่าง'); } }
  return <>
    <Button size="sm" variant="outline" title={`แชร์แบบฝึก ${scope.topic}`} aria-label={`แชร์แบบฝึก ${scope.topic}`} onClick={share} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Share2 />} แชร์</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>แชร์แบบฝึก: {scope.topic}</DialogTitle></DialogHeader>
      <label className="text-sm font-medium" htmlFor="drill-share-url">ลิงก์แบบฝึก</label><input id="drill-share-url" aria-label="ลิงก์แบบฝึก" readOnly value={url} onFocus={e => e.target.select()} className="w-full rounded-md border border-input bg-background p-2 text-sm" />
      <div className="flex flex-wrap gap-2"><Button onClick={copy}><Copy /> คัดลอกลิงก์</Button><Button variant="outline" onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}><ExternalLink /> เปิดแบบฝึก</Button>
      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && <Button variant="outline" onClick={() => { void navigator.share({ title: `แบบฝึก ${scope.topic}`, url }).catch(() => {}); }}><Share2 /> ส่งต่อ</Button>}</div>
    </DialogContent></Dialog>
  </>;
}
