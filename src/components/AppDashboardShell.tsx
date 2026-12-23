import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { shouldShowAppShell } from "@/lib/app-nav";
import { useAccount } from "@/lib/session";
import { StudentBottomBar, StudentSidebar, type StudentActiveKey } from "@/components/StudentNav";
import { TeacherBottomBar, TeacherSidebar, type TeacherTab } from "@/components/teacher/TeacherNav";

const VALID_TEACHER_TABS: readonly TeacherTab[] = [
  "overview",
  "subject",
  "students",
  "essays",
  "tutoring",
  "resources",
  "staff",
  "reports",
];

function normalizePath(pathname: string) {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

function resolveTeacherTab(pathname: string, search: Record<string, unknown>): TeacherTab | null {
  const path = normalizePath(pathname);
  if (path === "/teacher") {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_TEACHER_TABS as readonly string[]).includes(raw)) {
      return raw as TeacherTab;
    }
    return "overview";
  }
  if (path.startsWith("/teacher/")) return "students";
  return null;
}

function resolveStudentKey(pathname: string, search: Record<string, unknown>): StudentActiveKey {
  const path = normalizePath(pathname);
  if (path === "/dashboard") {
    const raw = search["tab"];
    if (raw === "practice") return "practice";
    if (raw === "history") return "history";
    return "overview";
  }
  if (path === "/p6" || path.startsWith("/bank/p6")) return "p6";
  if (path === "/m3" || path.startsWith("/bank/m3")) return "m3";
  if (path === "/") return "home";
  return null;
}

/** Global persistent left sidebar (desktop) + bottom tab bar (mobile) for signed-in teachers and students on non-exam routes. */
export function AppDashboardShell({ children }: { children: ReactNode }) {
  const account = useAccount();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname, search } = useRouterState({
    select: (s) => ({
      pathname: s.location.pathname,
      search: (s.location.search ?? {}) as Record<string, unknown>,
    }),
  });

  const show = shouldShowAppShell(pathname, account?.role);
  const isTeacher = show && account?.role === "teacher";

  const { data: pendingEssays = 0 } = useQuery({
    queryKey: ["teacher-pending-essays", account?.id, account?.school],
    enabled: isTeacher,
    staleTime: 30_000,
    queryFn: async () => {
      if (!account) return 0;
      const [{ data: profs }, { data: es }] = await Promise.all([
        supabase.from("profiles").select("id").eq("school_code", account.school).eq("active", true),
        supabase.from("essay_answers").select("user_id").is("score", null),
      ]);
      const activeIds = new Set((profs ?? []).map((p) => p.id));
      return (es ?? []).filter((e) => activeIds.has(e.user_id)).length;
    },
  });

  if (!show || !account) {
    return <>{children}</>;
  }

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/login", replace: true });
  };

  const fullName = `${account.first} ${account.last}`.trim();

  return (
    <>
      {account.role === "teacher" ? (
        <>
          <TeacherSidebar
            activeTab={resolveTeacherTab(pathname, search)}
            onSelect={(tab) => {
              void navigate({
                to: "/teacher",
                search: { tab: tab === "overview" ? undefined : tab },
              });
            }}
            pendingEssays={pendingEssays}
            teacherName={fullName}
            schoolName={account.schoolName}
            onSignOut={() => void handleSignOut()}
          />
          <TeacherBottomBar
            activeTab={resolveTeacherTab(pathname, search)}
            onSelect={(tab) => {
              void navigate({
                to: "/teacher",
                search: { tab: tab === "overview" ? undefined : tab },
              });
            }}
            pendingEssays={pendingEssays}
            teacherName={fullName}
            schoolName={account.schoolName}
            onSignOut={() => void handleSignOut()}
          />
        </>
      ) : (
        <>
          <StudentSidebar
            activeKey={resolveStudentKey(pathname, search)}
            studentName={fullName || "นักเรียน"}
            grade={account.grade}
            room={account.room}
            schoolName={account.schoolName}
            onSignOut={() => void handleSignOut()}
          />
          <StudentBottomBar
            activeKey={resolveStudentKey(pathname, search)}
            studentName={fullName || "นักเรียน"}
            grade={account.grade}
            room={account.room}
            schoolName={account.schoolName}
            onSignOut={() => void handleSignOut()}
          />
        </>
      )}

      <div className="min-w-0 pb-20 lg:pb-0 lg:pl-64 print:pb-0 print:pl-0 [&>div.h-dvh]:h-[calc(100dvh-4.25rem)] lg:[&>div.h-dvh]:h-dvh">
        {children}
      </div>
    </>
  );
}
