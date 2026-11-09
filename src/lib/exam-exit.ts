/** Both leaving the page and submitting finish the current attempt exactly once. */
export function createExamExitGuard(finish: () => void | Promise<void>) {
  let finished = false;
  return {
    isActive: () => !finished,
    finish: () => {
      if (finished) return;
      finished = true;
      return finish();
    },
  };
}