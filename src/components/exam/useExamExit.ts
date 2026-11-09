import { useEffect, useMemo, useRef } from "react";
import { useBlocker } from "@tanstack/react-router";
import { createExamExitGuard } from "@/lib/exam-exit";

export function useExamExit(active: boolean, finish: () => void | Promise<void>) {
  const finishRef = useRef(finish);
  finishRef.current = finish;
  const guard = useMemo(() => createExamExitGuard(() => finishRef.current()), [active]);
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => active && guard.isActive() &&
      (current.pathname !== next.pathname || JSON.stringify(current.search) !== JSON.stringify(next.search)),
    enableBeforeUnload: () => active && guard.isActive(),
    withResolver: true,
    disabled: !active,
  });

  useEffect(() => {
    if (!active) return;
    // pagehide runs only after the browser's exit confirmation was accepted.
    // Do not submit in beforeunload: cancelling that warning must keep the exam open.
    const onHide = () => { void guard.finish(); };
    window.addEventListener("pagehide", onHide);
    // Returning from the browser's back-forward cache must show the finished attempt.
    const onShow = (event: PageTransitionEvent) => { if (event.persisted && !guard.isActive()) window.location.reload(); };
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
    };
  }, [active, guard]);

  return {
    blocked: blocker.status === "blocked",
    cancel: () => blocker.reset?.(),
    confirm: async () => {
      if (blocker.status !== "blocked") return;
      await guard.finish();
      blocker.proceed?.();
    },
  };
}