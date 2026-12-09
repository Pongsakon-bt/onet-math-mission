import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Download, Loader2, Send, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { BrandHomeLink } from '@/components/BrandHomeLink';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { LEVEL_SHORT, pageHead, subjectVars } from '@/components/subject-ui';
import { SUBJECT_NAMES } from '@/data/catalog';
import { Rich } from '@/components/exam/Rich';
import { useExamExit } from '@/components/exam/useExamExit';
import { getSharedDrill, startSharedDrill, submitSharedDrill } from '@/lib/shared-drill.functions';
import { elapsedLabel, GRADE_NAMES, identitySchema, type DrillIdentity, type PublicQuestion, type SharedResult } from '@/lib/shared-drill';
import { cn } from '@/lib/utils';

const sharedQuery = (token: string) => queryOptions({ queryKey: ['shared-drill', token], queryFn: () => getSharedDrill({ data: { token } }), staleTime: 60_000, retry: false });
export const Route = createFileRoute('/shared-drill/$token')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(sharedQuery(params.token)),
  head: ({ loaderData }) => pageHead(loaderData ? `แบบฝึก ${loaderData.topic} · COOL QUIZ : O-NET` : 'แบบฝึกที่แชร์ · COOL QUIZ : O-NET', 'แบบฝึกรายหัวข้อพร้อมจับเวลาและสรุปคะแนนสำหรับผู้ได้รับลิงก์'),
  component: SharedDrillPage,
  pendingComponent: () => <div className="flex min-h-dvh items-center justify-center"><Loader2 className="animate-spin" /></div>,
  errorComponent: ({ error, reset }) => <div className="mx-auto max-w-lg space-y-5 p-6"><BrandHomeLink /><h1 className="font-display text-xl">เปิดแบบฝึกไม่ได้</h1><p>{error instanceof Error ? error.message : 'กรุณาตรวจสอบลิงก์และลองใหม่'}</p><Button onClick={reset}>ลองใหม่</Button></div>,
});
type Session = { attempt: string; startedAt: string; id: string; identity: DrillIdentity; answers: Record<string, unknown>; pending?: boolean; result?: SharedResult };

function SharedDrillPage() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery(sharedQuery(token));
  const start = useServerFn(startSharedDrill);
  const finish = useServerFn(submitSharedDrill);
  const storageKey = `shared-drill-v1:${token}`;
  const [session, setSession] = useState<Session | null>(null);
  const [restored, setRestored] = useState(false);
  const [identity, setIdentity] = useState<DrillIdentity>({ firstName: '', lastName: '', grade: data.level });
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const q = data.items[idx];

  function store(next: Session) { try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* memory state still works */ } setSession(next); }
  useEffect(() => {
    try { const raw = localStorage.getItem(storageKey); if (raw) { const saved = JSON.parse(raw) as Session; if (typeof saved.attempt === 'string' && saved.answers && identitySchema.safeParse(saved.identity).success) setSession(saved); } } catch { /* ignore invalid device cache */ }
    setRestored(true);
  }, [storageKey]);
  useEffect(() => {
    if (!session || session.result) return;
    const tick = () => setElapsed(Math.max(0, Date.now() - Date.parse(session.startedAt)));
    tick(); const timer = window.setInterval(tick, 1000); return () => window.clearInterval(timer);
  }, [session?.startedAt, session?.result]);

  async function submit() {
    if (!session || session.result || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setConfirm(false);
    const pending = { ...session, pending: true }; store(pending);
    try { const result = await finish({ data: { token: session.attempt, answers: session.answers } }); store({ ...pending, result }); }
    catch { setError('ส่งคำตอบไม่สำเร็จ คำตอบยังอยู่ในเครื่อง กรุณาลองส่งอีกครั้ง'); }
    finally { busyRef.current = false; setBusy(false); }
  }
  const exit = useExamExit(restored && !!session && !session.result && !session.pending, submit);
  useEffect(() => { if (restored && session?.pending && !session.result) void submit(); }, [restored]); // eslint-disable-line react-hooks/exhaustive-deps

  async function begin(e: React.FormEvent) {
    e.preventDefault();
    const parsed = identitySchema.safeParse(identity);
    if (!parsed.success) { setError('กรุณากรอกชื่อ นามสกุล และระดับชั้นให้ครบ'); return; }
    setBusy(true); setError('');
    try { const round = await start({ data: { token, identity: parsed.data } }); store({ ...round, identity: parsed.data, answers: {} }); }
    catch { setError('เริ่มแบบฝึกไม่ได้ กรุณาลองใหม่'); } finally { setBusy(false); }
  }
  async function saveImage() {
    if (!resultRef.current || !session?.result) return;
    setBusy(true);
    try {
      await document.fonts.ready;
      const { toPng } = await import('html-to-image');
      const url = await toPng(resultRef.current, { pixelRatio: 2, cacheBust: false, skipFonts: true });
      const a = document.createElement('a'); a.href = url; a.download = `COOL-QUIZ-${session.result.id}.png`; a.click();
    } catch { toast.error('บันทึกภาพไม่สำเร็จ กรุณาจับภาพหน้าจอแทน'); } finally { setBusy(false); }
  }
  const answered = data.items.filter(item => complete(item, session?.answers[item.id])).length;
  return <div className="level-grid-background min-h-dvh" style={subjectVars(data.subject)}>
    <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3"><BrandHomeLink compact showName /><span className="text-sm font-semibold text-primary">{SUBJECT_NAMES[data.subject]} · {LEVEL_SHORT[data.level]}</span></div></header>
    <main className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      {!restored ? <Loader2 className="mx-auto animate-spin" /> : session?.result ? <>
        <div ref={resultRef} className="overflow-hidden rounded-lg border border-border bg-card shadow-paper">
          <div className="flex items-center gap-3 border-b-4 border-primary px-5 py-4 sm:px-8"><Trophy className="h-8 w-8 shrink-0 text-primary" /><div><p className="font-display text-xl">COOL QUIZ : O-NET</p><p className="text-sm text-muted-foreground">สรุปผลแบบฝึกที่แชร์</p></div></div>
          <div className="space-y-6 px-5 py-6 sm:px-8"><div><h1 className="break-words font-display text-2xl">{data.topic}</h1><p className="mt-1 text-muted-foreground">{SUBJECT_NAMES[data.subject]} · แบบฝึก {LEVEL_SHORT[data.level]}</p></div>
            <div className="border-y border-border py-4"><p className="break-words font-display text-xl">{session.result.firstName} {session.result.lastName}</p><p className="mt-1">ชั้น {GRADE_NAMES[session.result.grade]}</p></div>
            <div className="grid grid-cols-2 gap-4"><div><p className="text-sm text-muted-foreground">คะแนนที่ได้</p><p className="mt-2 font-display text-4xl text-primary">{session.result.score}<span className="text-xl text-muted-foreground"> / {session.result.total}</span></p><p className="mt-1 text-sm">{session.result.percent}%</p></div><div><p className="text-sm text-muted-foreground">เวลาที่ใช้</p><p className="mt-2 font-display text-2xl tabular-nums sm:text-3xl">{elapsedLabel(session.result.elapsedMs)}</p></div></div>
            <dl className="space-y-2 border-t border-border pt-4 text-sm"><div><dt className="text-muted-foreground">เริ่มทำ</dt><dd>{stamp(session.result.startedAt)}</dd></div><div><dt className="text-muted-foreground">ส่งคำตอบ</dt><dd>{stamp(session.result.submittedAt)}</dd></div></dl>
            <p className="break-all text-xs text-muted-foreground">รหัสรอบ: {session.result.id} · เวลาไทย (UTC+7)</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-3"><Button onClick={saveImage} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Download />} บันทึกผลเป็นภาพ PNG</Button><Button variant="outline" disabled={busy} onClick={() => { localStorage.removeItem(storageKey); setSession(null); setIdx(0); setError(''); }}>เริ่มรอบใหม่</Button></div>
      </> : !session ? <div className="mx-auto max-w-lg">
        <p className="font-semibold text-primary">แบบฝึก {data.items.length} ข้อ</p><h1 className="mt-2 break-words font-display text-3xl">{data.topic}</h1>
        <form onSubmit={begin} className="mt-6 space-y-4"><label className="block text-sm font-semibold">ชื่อ<input required maxLength={80} autoComplete="given-name" value={identity.firstName} onChange={e => setIdentity({ ...identity, firstName: e.target.value })} className="mt-2 w-full rounded-md border border-input bg-card p-3 text-base" /></label>
          <label className="block text-sm font-semibold">นามสกุล<input required maxLength={80} autoComplete="family-name" value={identity.lastName} onChange={e => setIdentity({ ...identity, lastName: e.target.value })} className="mt-2 w-full rounded-md border border-input bg-card p-3 text-base" /></label>
          <label className="block text-sm font-semibold">ระดับชั้น<select aria-label="ระดับชั้น" value={identity.grade} onChange={e => { const parsed = identitySchema.shape.grade.safeParse(e.target.value); if (parsed.success) setIdentity({ ...identity, grade: parsed.data }); }} className="mt-2 w-full rounded-md border border-input bg-card p-3 text-base">{Object.entries(GRADE_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Clock />} เริ่มทำแบบฝึก</Button>
        </form>
      </div> : q ? <>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><div className="min-w-0"><h1 className="break-words font-display text-xl">{data.topic}</h1><p className="mt-1 text-sm text-muted-foreground">{session.identity.firstName} {session.identity.lastName} · {GRADE_NAMES[session.identity.grade]}</p></div><p className="flex items-center gap-2 font-semibold tabular-nums text-primary" role="timer"><Clock className="h-5 w-5" /> {elapsedLabel(elapsed)}</p></div>
        <div className="my-4 flex items-center justify-between gap-2 text-sm"><span>ข้อ {idx + 1}/{data.items.length}</span><span className="text-muted-foreground">ทำแล้ว {answered}/{data.items.length} ข้อ</span></div>
        <nav aria-label="เลือกข้อสอบ" className="mb-5 flex flex-wrap gap-2">{data.items.map((item, i) => <Button key={item.id} size="icon" variant={i === idx ? 'default' : 'outline'} aria-label={`ไปข้อ ${i + 1}`} aria-current={idx === i ? 'step' : undefined} className={cn('h-9 w-9', complete(item, session.answers[item.id]) && i !== idx && 'border-primary text-primary')} onClick={() => setIdx(i)}>{i + 1}</Button>)}</nav>
        <article className="rounded-lg border border-border bg-card p-4 shadow-paper sm:p-6"><p className="mb-5 break-words text-lg leading-relaxed"><Rich text={q.prompt} /></p><SharedInput q={q} value={session.answers[q.id]} disabled={busy || !!session.pending} onChange={value => store({ ...session, answers: { ...session.answers, [q.id]: value } })} /></article>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2"><Button variant="outline" disabled={idx === 0 || busy} onClick={() => setIdx(idx - 1)}><ChevronLeft /> ก่อนหน้า</Button><Button onClick={() => setConfirm(true)} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Send />} {session.pending ? 'ส่งอีกครั้ง' : 'ส่งคำตอบ'}</Button><Button variant="outline" disabled={idx === data.items.length - 1 || busy} onClick={() => setIdx(idx + 1)}>ถัดไป <ChevronRight /></Button></div>
      </> : null}
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    </main>
    <AlertDialog open={confirm || exit.blocked} onOpenChange={v => { if (!v) { setConfirm(false); exit.cancel(); } }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{exit.blocked ? 'ส่งคำตอบและออกจากแบบฝึก?' : 'ยืนยันส่งคำตอบ?'}</AlertDialogTitle><AlertDialogDescription>ทำแล้ว {answered}/{data.items.length} ข้อ ข้อที่ยังไม่ตอบจะไม่ได้คะแนน เมื่อส่งแล้วรอบนี้จะสิ้นสุด</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel onClick={() => { setConfirm(false); exit.cancel(); }}>ทำต่อ</AlertDialogCancel><AlertDialogAction onClick={e => { e.preventDefault(); if (exit.blocked) void exit.confirm(); else void submit(); }}>ส่งคำตอบ</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
function stamp(date: string) { return new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(new Date(date)); }
function complete(q: PublicQuestion, value: unknown) { if (q.type === 'numeric') return value !== undefined && String(value).trim() !== ''; if (q.type === 'multi') return Array.isArray(value) && value.length > 0; if (q.type === 'truefalse') return typeof value === 'object' && value !== null && q.items.every(it => typeof (value as Record<string, unknown>)[it.label] === 'boolean'); return typeof value === 'number'; }
function SharedInput({ q, value, onChange, disabled }: { q: PublicQuestion; value: unknown; onChange: (v: unknown) => void; disabled: boolean }) {
  if (q.type === 'numeric') return <label className="block text-sm font-medium">คำตอบ {q.unit && `(${q.unit})`}<input type="text" inputMode="decimal" aria-label="คำตอบตัวเลข" disabled={disabled} value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value)} className="mt-2 w-full rounded-md border border-input bg-background p-3 text-xl" /></label>;
  if (q.type === 'truefalse') { const values = (value && typeof value === 'object' ? value : {}) as Record<string, boolean>; return <div className="space-y-4">{q.items.map(it => <div key={it.label} className="border-b border-border pb-3"><p className="mb-2">{it.label}. <Rich text={it.text} /></p><div className="flex gap-2">{[true, false].map(b => <Button key={String(b)} variant={values[it.label] === b ? 'default' : 'outline'} aria-pressed={values[it.label] === b} disabled={disabled} onClick={() => onChange({ ...values, [it.label]: b })}>{b ? 'ใช่' : 'ไม่ใช่'}</Button>)}</div></div>)}</div>; }
  const multiple = q.type === 'multi';
  return <div>{multiple && <p className="mb-3 text-sm text-muted-foreground">เลือกได้มากกว่า 1 คำตอบ</p>}<div className="grid gap-3 sm:grid-cols-2">{q.choices.map((c, i) => { const n = i + 1; const values = Array.isArray(value) ? value as number[] : []; const selected = multiple ? values.includes(n) : value === n; return <Button key={n} variant={selected ? 'default' : 'outline'} aria-label={`คำตอบ ${n}`} aria-pressed={selected} disabled={disabled} className="h-auto min-h-14 justify-start whitespace-normal px-4 py-3 text-left leading-relaxed" onClick={() => onChange(multiple ? selected ? values.filter(v => v !== n) : [...values, n] : n)}><span className="shrink-0 font-bold">{n}.</span><span className="min-w-0 break-words"><Rich text={c.text ?? ''} /></span></Button>; })}</div></div>;
}
