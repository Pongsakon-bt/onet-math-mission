import { describe, expect, it } from "vitest";
import { isAuthOrAdminRoute, isExamRoute, shouldShowAppShell } from "@/lib/app-nav";

describe("isExamRoute", () => {
  it("matches all exam-taking routes on exact path segments", () => {
    expect(isExamRoute("/exam/p6-math-2568")).toBe(true);
    expect(isExamRoute("/exam")).toBe(true);
    expect(isExamRoute("/preonet/p6/math/1")).toBe(true);
    expect(isExamRoute("/diagnostic/m3/sci")).toBe(true);
    expect(isExamRoute("/drill/p6/math/fractions")).toBe(true);
    expect(isExamRoute("/shared-drill/abc123")).toBe(true);
    expect(isExamRoute("/exam/p6-math-2568?mode=timed")).toBe(true);
  });

  it("does not match non-exam routes or partial segment names", () => {
    expect(isExamRoute("/")).toBe(false);
    expect(isExamRoute("/dashboard")).toBe(false);
    expect(isExamRoute("/teacher")).toBe(false);
    expect(isExamRoute("/examples")).toBe(false);
    expect(isExamRoute("/drills")).toBe(false);
    expect(isExamRoute("/bank/p6/math")).toBe(false);
    expect(isExamRoute("/result/abc")).toBe(false);
  });
});

describe("isAuthOrAdminRoute", () => {
  it("matches auth and admin routes including subpaths", () => {
    expect(isAuthOrAdminRoute("/login")).toBe(true);
    expect(isAuthOrAdminRoute("/login/")).toBe(true);
    expect(isAuthOrAdminRoute("/register")).toBe(true);
    expect(isAuthOrAdminRoute("/forgot-password")).toBe(true);
    expect(isAuthOrAdminRoute("/admin")).toBe(true);
    expect(isAuthOrAdminRoute("/admin/schools")).toBe(true);
  });

  it("does not match teacher/student routes or partial segment names", () => {
    expect(isAuthOrAdminRoute("/")).toBe(false);
    expect(isAuthOrAdminRoute("/dashboard")).toBe(false);
    expect(isAuthOrAdminRoute("/teacher")).toBe(false);
    expect(isAuthOrAdminRoute("/administrator")).toBe(false);
    expect(isAuthOrAdminRoute("/login-help")).toBe(false);
  });
});

describe("shouldShowAppShell", () => {
  const shellRoutes = [
    "/",
    "/p6",
    "/m3",
    "/dashboard",
    "/teacher",
    "/teacher/123",
    "/bank/p6/math",
    "/result/abc",
    "/learn/p6/math/0",
    "/analysis/p6/math",
    "/develop/p6/math",
    "/certificate/p6/math",
  ];

  const hiddenRoutes = [
    "/exam/p6-math-2568",
    "/preonet/p6/math/1",
    "/diagnostic/m3/sci",
    "/drill/p6/math/fractions",
    "/shared-drill/token",
    "/login",
    "/register",
    "/forgot-password",
    "/admin",
    "/admin/feedback",
  ];

  it("shows app shell on all non-exam, non-auth/admin routes for teachers and students", () => {
    for (const route of shellRoutes) {
      expect(shouldShowAppShell(route, "teacher"), `teacher on ${route}`).toBe(true);
      expect(shouldShowAppShell(route, "student"), `student on ${route}`).toBe(true);
    }
  });

  it("hides app shell on exam, auth, and admin routes even for teachers and students", () => {
    for (const route of hiddenRoutes) {
      expect(shouldShowAppShell(route, "teacher"), `teacher on ${route}`).toBe(false);
      expect(shouldShowAppShell(route, "student"), `student on ${route}`).toBe(false);
    }
  });

  it("hides app shell for signed-out users and admin role on every route", () => {
    for (const route of [...shellRoutes, ...hiddenRoutes]) {
      expect(shouldShowAppShell(route, null)).toBe(false);
      expect(shouldShowAppShell(route, undefined)).toBe(false);
      expect(shouldShowAppShell(route, "")).toBe(false);
      expect(shouldShowAppShell(route, "admin")).toBe(false);
    }
  });
});
