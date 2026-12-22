import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/lib/session";
import { resetStudentPassword } from "@/lib/accounts.functions";
import { teacherUpdateStudent } from "@/lib/classes.functions";
import type { TPerson } from "@/components/teacher/ClassTools";
import { classLabel, parseGrade } from "@/lib/assignments";
import { MIN_PASSWORD } from "@/lib/account-id";
import { SUBJECT_NAMES, type Level } from "@/data/catalog";
import type { Subject } from "@/data/exam-types";
import {
  TEACHER_LEVELS,
  TEACHER_SUBJECTS,
  filterActiveSchoolData,
  type TeacherAttemptRow as Row,
  type TeacherStudent as Student,
} from "@/lib/teacher-stats";
import { cn } from "@/lib/utils";
import { TutoringPlanner } from "@/components/teacher/TutoringPlanner";
import { LearningLinks } from "@/components/LearningLinks";
import { TeacherMobileNav, TeacherSidebar, type TeacherTab } from "@/components/teacher/TeacherNav";
import { OverviewPanel } from "@/components/teacher/OverviewPanel";
import { SubjectPanel } from "@/components/teacher/SubjectPanel";
import { StudentsPanel } from "@/components/teacher/StudentsPanel";
import { EssaysPanel, type TeacherEssayRow } from "@/components/teacher/EssaysPanel";
import { StaffPanel } from "@/components/teacher/StaffPanel";
import { ReportsPanel } from "@/components/teacher/ReportsPanel";

export const Route = createFileRoute("/_authenticated/teacher")({
  head: () => {
    const title = "หน้าครู · แดชบอร์ดโรงเรียน · PRE O-NET";
    const description = "แดชบอร์ดครู 8 หมวด ติดตามผลสอบ วิเคราะห์รายวิชา ตรวจข้อเขียน และออกรายงาน PDF";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: TeacherPage,
});

const LEVEL_NAMES: Record<Level, string> = { p6: "ป.6", m3: "ม.3" };
const SUBJ_DOT: Record<Subject, string> = {
  math: "bg-subj-math",
  thai: "bg-subj-thai",
  eng: "bg-subj-eng",
  sci: "bg-subj-sci",
};

type SchoolMeta = {
  amphoe: string | null;
  province: string | null;
  area: string | null;
  opened: string | null;
  teachers: number;
};

function TeacherPage() {
  const acc = useAccount();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TeacherTab>("overview");
  const [students, setStudents] = useState<Student[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [essays, setEssays] = useState<TeacherEssayRow[]>([]);
  const [teachers, setTeachers] = useState<TPerson[]>([]);
  const [school, setSchool] = useState<SchoolMeta | null>(null);
  const [level, setLevel] = useState<Level>("p6");
  const [subject, setSubject] = useState<Subject>("math");
  const [room, setRoom] = useState<string>("all");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!acc || acc.role !== "teacher") return;
    let alive = true;
    (async () => {
      const [
        { data: profs },
        { data: studentRoles },
        { data: teacherRoles },
        { data: att },
        { data: es },
        { data: sc },
        { data: site },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, first_name, last_name, created_at, grade, room, active")
          .eq("school_code", acc.school),
        supabase.from("user_roles").select("user_id").eq("role", "student"),
        supabase.from("user_roles").select("user_id").eq("role", "teacher"),
        supabase
          .from("attempts")
          .select("id, ms, user_id, kind, level, subject, label, at, items")
          .order("at", { ascending: true })
          .limit(5000),
        supabase
          .from("essay_answers")
          .select(
            "attempt_id, qid, user_id, no, prompt, max_points, answer, score, comment, created_at, ai_score, ai_feedback",
          )
          .order("created_at", { ascending: false })
          .limit(2000),
        supabase
          .from("schools")
          .select("amphoe, province, area")
          .eq("code", acc.school)
          .maybeSingle(),
        supabase.from("school_sites").select("opened_at").eq("code", acc.school).maybeSingle(),
      ]);

      if (!alive) return;
      const sids = new Set((studentRoles ?? []).map((r) => r.user_id));
      const tids = new Set((teacherRoles ?? []).map((r) => r.user_id));

      setStudents(
        (profs ?? [])
          .filter((p) => sids.has(p.id))
          .map((p) => ({
            id: p.id,
            first: p.first_name,
            last: p.last_name,
            created: p.created_at,
            grade: p.grade,
            room: p.room,
            active: p.active,
          })),
      );
      setRows(((att ?? []) as unknown as Row[]).filter((r) => sids.has(r.user_id)));
      setEssays(((es ?? []) as unknown as TeacherEssayRow[]).filter((e) => sids.has(e.user_id)));
      const teacherList = (profs ?? [])
        .filter((p) => tids.has(p.id))
        .map((p) => ({ id: p.id, first: p.first_name, last: p.last_name }));
      setTeachers(teacherList);
      setSchool({
        amphoe: sc?.amphoe ?? null,
        province: sc?.province ?? null,
        area: sc?.area ?? null,
        opened: site?.opened_at ?? null,
        teachers: teacherList.length,
      });
    })();
    return () => {
      alive = false;
    };
  }, [acc, tick]);

  const { activeIds } = useMemo(() => filterActiveSchoolData(students, rows), [students, rows]);

  const pending = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of essays) {
      if (e.score === null) {
        m.set(e.user_id, (m.get(e.user_id) ?? 0) + 1);
      }
    }
    return m;
  }, [essays]);

  const activePendingCount = useMemo(() => {
    let total = 0;
    for (const [uid, count] of pending.entries()) {
      if (activeIds.has(uid)) total += count;
    }
    return total;
  }, [pending, activeIds]);

  const handleEssaySaved = (updated: TeacherEssayRow) => {
    setEssays((list) =>
      list.map((e) => (e.attempt_id === updated.attempt_id && e.qid === updated.qid ? updated : e)),
    );
  };

  const reset = async (s: Student) => {
    const pw = window.prompt(`ตั้งรหัสผ่านใหม่ให้ ${s.first} ${s.last} (อย่างน้อย ${MIN_PASSWORD} ตัว)`);
    if (!pw) return;
    const res = await resetStudentPassword({ data: { studentId: s.id, password: pw } });
    window.alert(res.ok ? "ตั้งรหัสผ่านใหม่แล้ว แจ้งนักเรียนได้เลย" : res.error);
  };

  const move = async (s: Student) => {
    const v = window.prompt(
      `ย้ายห้อง ${s.first} ${s.last} — พิมพ์ชั้น/ห้อง เช่น ป.4/2 หรือ ม.1/1`,
      classLabel(s.grade, s.room),
    );
    if (!v) return;
    const [g, r] = v.trim().split("/");
    const gc = parseGrade(g ?? "");
    if (!gc) return window.alert("รูปแบบไม่ถูกต้อง ตัวอย่าง: ป.6/2 หรือ ม.1/3");
    const res = await teacherUpdateStudent({
      data: { studentId: s.id, grade: gc, room: (r ?? "").trim() },
    });
    if (!res.ok) return window.alert(res.error);
    setTick((t) => t + 1);
  };

  const toggleActive = async (s: Student) => {
    if (
      !window.confirm(
        s.active
          ? `ปิดบัญชี ${s.first} ${s.last}? นักเรียนจะเข้าสู่ระบบไม่ได้ แต่ผลสอบยังเก็บไว้`
          : `เปิดบัญชี ${s.first} ${s.last} อีกครั้ง?`,
      )
    )
      return;
    const res = await teacherUpdateStudent({ data: { studentId: s.id, active: !s.active } });
    if (!res.ok) return window.alert(res.error);
    setTick((t) => t + 1);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  };

  if (acc === undefined) {
    return (
      <PageShell title="หน้าครู">
        <div className="flex flex-1 items-center justify-center text-muted-foreground">
          กำลังโหลด...
        </div>
      </PageShell>
    );
  }

  if (!acc || acc.role !== "teacher") {
    return (
      <PageShell title="หน้าครู">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p>หน้านี้สำหรับครู กรุณาเข้าสู่ระบบด้วยบัญชีครู</p>
          <Button asChild>
            <Link to="/login">เข้าสู่ระบบ</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const teacherFullName = `${acc.first} ${acc.last}`;

  return (
    <PageShell title="หน้าครู" sub={`โรงเรียน${acc.schoolName}`} navigation level={level}>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <TeacherSidebar
          activeTab={tab}
          onSelect={setTab}
          pendingEssays={activePendingCount}
          teacherName={teacherFullName}
          schoolName={acc.schoolName}
          onSignOut={() => void signOut()}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <TeacherMobileNav
            activeTab={tab}
            onSelect={setTab}
            pendingEssays={activePendingCount}
            onSignOut={() => void signOut()}
          />

          <main className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-5xl px-3 py-4 sm:px-5 sm:py-6">
              {tab === "overview" && (
                <OverviewPanel
                  schoolCode={acc.school}
                  schoolName={acc.schoolName}
                  school={school}
                  teachersCount={teachers.length}
                  students={students}
                  rows={rows}
                  pending={pending}
                  onPickSubject={(l, s) => {
                    setLevel(l);
                    setSubject(s);
                    setRoom("all");
                    setTab("subject");
                  }}
                  onOpenEssays={() => setTab("essays")}
                  onSelectRoom={(r, l) => {
                    setLevel(l);
                    setRoom(r);
                    setTab("students");
                  }}
                />
              )}

              {tab === "subject" && (
                <SubjectPanel
                  students={students}
                  rows={rows}
                  level={level}
                  subject={subject}
                  room={room}
                  onChangeLevel={setLevel}
                  onChangeSubject={setSubject}
                  onChangeRoom={setRoom}
                  onOpenReports={() => setTab("reports")}
                />
              )}

              {tab === "students" && (
                <StudentsPanel
                  schoolCode={acc.school}
                  students={students}
                  rows={rows}
                  pending={pending}
                  level={level}
                  room={room}
                  onChangeLevel={setLevel}
                  onChangeRoom={setRoom}
                  onResetPassword={(s) => void reset(s)}
                  onMoveRoom={(s) => void move(s)}
                  onToggleActive={(s) => void toggleActive(s)}
                />
              )}

              {tab === "essays" && (
                <EssaysPanel
                  students={students}
                  rows={rows}
                  essays={essays}
                  onEssaySaved={handleEssaySaved}
                />
              )}

              {tab === "tutoring" && (
                <div className="space-y-4">
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                    <h1 className="flex items-center gap-2 font-display text-xl sm:text-2xl">
                      <CalendarDays className="h-5 w-5 text-primary" /> แผนการติวและตารางติว
                    </h1>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      จัดตารางติว O-NET รายสัปดาห์อัตโนมัติตามปฏิทินสอบและหัวข้อหลักสูตร
                    </p>
                  </section>
                  <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-paper">
                    <TutoringPlanner />
                  </div>
                </div>
              )}

              {tab === "resources" && (
                <div className="space-y-4">
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-paper sm:p-6">
                    <h1 className="flex items-center gap-2 font-display text-xl sm:text-2xl">
                      <BookOpen className="h-5 w-5 text-primary" /> แหล่งเรียนรู้รายเรื่อง
                    </h1>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      จัดการลิงก์สื่อการเรียนรู้ของโรงเรียนได้สูงสุด 3 ช่องต่อหัวข้อ แยกตามระดับชั้นและรายวิชา
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 rounded-full bg-secondary/70 p-1">
                        {TEACHER_LEVELS.map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => setLevel(l)}
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-semibold transition",
                              l === level
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "text-foreground/80 hover:text-foreground",
                            )}
                          >
                            {LEVEL_NAMES[l]}
                          </button>
                        ))}
                      </div>
                      <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden />
                      <div className="flex flex-wrap gap-1.5">
                        {TEACHER_SUBJECTS.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSubject(s)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition",
                              s === subject
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background hover:bg-secondary",
                            )}
                          >
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                s === subject ? "bg-primary-foreground" : SUBJ_DOT[s],
                              )}
                            />
                            {SUBJECT_NAMES[s]}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                  <LearningLinks level={level} subject={subject} />
                </div>
              )}

              {tab === "staff" && (
                <StaffPanel
                  schoolCode={acc.school}
                  schoolName={acc.schoolName}
                  school={school}
                  teachers={teachers}
                  students={students}
                  rows={rows}
                  onSelectRoom={(r, l) => {
                    setLevel(l);
                    setRoom(r);
                    setTab("students");
                  }}
                />
              )}

              {tab === "reports" && (
                <ReportsPanel
                  school={{
                    code: acc.school,
                    name: acc.schoolName,
                    amphoe: school?.amphoe ?? null,
                    province: school?.province ?? null,
                    area: school?.area ?? null,
                  }}
                  teacherName={teacherFullName}
                  teachers={teachers}
                  students={students}
                  rows={rows}
                  pending={pending}
                  initialLevel={level}
                  initialSubject={subject}
                  initialRoom={room}
                />
              )}
            </div>
          </main>
        </div>
      </div>
    </PageShell>
  );
}
