const EXAM_ROUTE_PREFIXES = [
  "/exam",
  "/preonet",
  "/diagnostic",
  "/drill",
  "/shared-drill",
] as const;

const AUTH_OR_ADMIN_ROUTE_PREFIXES = ["/login", "/register", "/forgot-password", "/admin"] as const;

function normalizePathname(pathname: string): string {
  const pathOnly = pathname.split(/[?#]/)[0] ?? "";
  if (!pathOnly) return "/";
  const withLeadingSlash = pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`;
  return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, "") : withLeadingSlash;
}

function matchesSegmentPrefix(pathname: string, prefixes: readonly string[]): boolean {
  const normalized = normalizePathname(pathname);
  return prefixes.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`));
}

/** True for focused exam/drill taking routes where persistent navigation chrome must be hidden. */
export function isExamRoute(pathname: string): boolean {
  return matchesSegmentPrefix(pathname, EXAM_ROUTE_PREFIXES);
}

/** True for authentication and admin back-office routes outside the teacher/student app shell. */
export function isAuthOrAdminRoute(pathname: string): boolean {
  return matchesSegmentPrefix(pathname, AUTH_OR_ADMIN_ROUTE_PREFIXES);
}

/** True only for signed-in teachers or students on non-exam, non-auth/admin routes. */
export function shouldShowAppShell(pathname: string, role: string | null | undefined): boolean {
  if (role !== "teacher" && role !== "student") return false;
  return !isExamRoute(pathname) && !isAuthOrAdminRoute(pathname);
}
