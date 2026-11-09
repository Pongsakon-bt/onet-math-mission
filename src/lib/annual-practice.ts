export type PracticeTime = { start: number; end?: number; mock?: boolean };

/** Annual practice has its own device-only state, never an assessment attempt. */
export function finishAnnualPractice(key: string, time: PracticeTime, answers: Record<string, unknown>, now = Date.now()): PracticeTime {
  const finished = { ...time, end: time.end ?? now };
  localStorage.setItem(`exam-answers-${key}`, JSON.stringify({ answers, submitted: true }));
  localStorage.setItem(`exam-time-${key}`, JSON.stringify(finished));
  return finished;
}

export function startAnnualPractice(key: string, mock: boolean, now = Date.now()): PracticeTime {
  localStorage.removeItem(`exam-answers-${key}`);
  const time = { start: now, mock };
  localStorage.setItem(`exam-time-${key}`, JSON.stringify(time));
  return time;
}

export function annualPracticeSubmitted(key: string): boolean {
  try { return JSON.parse(localStorage.getItem(`exam-answers-${key}`) ?? "null")?.submitted === true; }
  catch { return false; }
}