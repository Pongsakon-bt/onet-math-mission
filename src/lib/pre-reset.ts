import type { Attempt } from "./progress";

export type PreReset = { level: string; subject: string; kind: string; reset_at: string };
export function afterPreResets(attempts: Attempt[], resets: PreReset[]) {
  return attempts.filter((attempt) => !resets.some((reset) =>
    attempt.level === reset.level && attempt.subject === reset.subject && attempt.kind === reset.kind && attempt.at <= Date.parse(reset.reset_at)));
}

export function applyPreResets(resets: PreReset[]) {
  const attempts = JSON.parse(localStorage.getItem("preonet-attempts") ?? "[]") as Attempt[];
  localStorage.setItem("preonet-attempts", JSON.stringify(afterPreResets(attempts, resets)));
  for (const reset of resets) {
    const sid = `${reset.kind}-${reset.level}-${reset.subject}`;
    const marker = `pre-reset-applied-${sid}`;
    if (localStorage.getItem(marker) === reset.reset_at) continue;
    localStorage.removeItem(`preonet-set-${sid}`);
    for (const key of Object.keys(localStorage)) if (key.startsWith(`exam-answers-${sid}-`)) localStorage.removeItem(key);
    localStorage.setItem(marker, reset.reset_at);
  }
}