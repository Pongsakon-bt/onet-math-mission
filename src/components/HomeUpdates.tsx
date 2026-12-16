import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  GraduationCap,
  ListChecks,
  Share2,
  Sparkles,
  UsersRound,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const UPDATES = [
  {
    icon: BookOpenCheck,
    title: "คลังข้อสอบจริงย้อนหลัง 5 ปี",
    description: "ข้อสอบปี 2564–2568 ครบ 4 วิชา ทั้ง ป.6 และ ม.3 พร้อมเฉลยละเอียดและเสียงอ่านภาษาอังกฤษ",
  },
  {
    icon: UsersRound,
    title: "บัญชีโรงเรียน 3 สิทธิ์",
    description: "นักเรียน ครู และผู้ดูแลระบบ ใช้รหัสโรงเรียน สพฐ. 10 หลัก เข้าสู่ระบบและจัดการข้อมูลของโรงเรียน",
  },
  {
    icon: ListChecks,
    title: "สอบ PRE O-NET และฝึก 439 เรื่อง",
    description: "วัดพื้นฐานก่อนเรียน แล้วฝึกเฉพาะเรื่องที่ต้องพัฒนา ด้วยแบบฝึกทักษะชุดละ 20 ข้อ",
  },
  {
    icon: BarChart3,
    title: "แดชบอร์ดและกราฟใยแมงมุม",
    description: "สรุปจุดแข็งจุดอ่อนรายสาระ เปรียบเทียบ 4 วิชา และติดตามพัฒนาการจากผลสอบแต่ละครั้ง",
  },
  {
    icon: GraduationCap,
    title: "เครื่องมือสำหรับครู",
    description: "AI ช่วยตรวจข้อเขียน เพิ่มแหล่งเรียนรู้ สร้างแผนติว ดูรายงาน และรีเซ็ตการสอบ PRE ให้นักเรียน",
  },
  {
    icon: Share2,
    title: "สอบเสมือนจริงและแชร์แบบฝึกหัด",
    description: "ปิดคำใบ้และตอบให้ครบก่อนส่งใน PRE พร้อมแชร์แบบฝึกหัดให้ผู้ที่ไม่มีบัญชีทำได้ทันที",
    latest: true,
  },
];

export function HomeUpdates() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="group mt-6 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-2 border-primary/20 bg-card p-4 text-left shadow-paper transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:p-5"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-primary">อัปเดตล่าสุด · 6 การอัปเดตหลัก</span>
            <span className="mt-0.5 block font-display text-lg leading-tight sm:text-xl">ดูว่ามีอะไรอัปเดตบ้าง</span>
            <span className="mt-1 block text-sm text-muted-foreground">รวมความสามารถสำคัญของ COOL QUIZ ไว้ในที่เดียว</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-primary transition group-hover:translate-x-1" aria-hidden="true" />
        </button>
      </DialogTrigger>

      <DialogContent className="max-h-[85dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl p-5 sm:max-w-2xl sm:p-6">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-display text-2xl">COOL QUIZ อัปเดตอะไรบ้าง</DialogTitle>
          <DialogDescription>6 การอัปเดตหลัก ตั้งแต่คลังข้อสอบจนถึงเครื่องมือสำหรับครูและนักเรียน</DialogDescription>
        </DialogHeader>

        <ol className="space-y-3">
          {UPDATES.map((update, index) => (
            <li key={update.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border bg-card p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <update.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">อัปเดตที่ {index + 1}</span>
                  {update.latest && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">ล่าสุด</span>}
                </div>
                <h3 className="mt-1 font-semibold">{update.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{update.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
