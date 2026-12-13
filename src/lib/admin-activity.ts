export type ActivityWindow = "all" | "week" | "seven";
export function activityStart(window: ActivityWindow, now = Date.now()): number {
  if (window === "all") return 0;
  if (window === "seven") return now - 7 * 86400000;
  const thai = new Date(now + 7 * 3600000);
  const days = (thai.getUTCDay() + 6) % 7;
  return Date.UTC(thai.getUTCFullYear(), thai.getUTCMonth(), thai.getUTCDate() - days) - 7 * 3600000;
}
export function inActivityWindow(at: string | null, window: ActivityWindow, now = Date.now()): boolean {
  const time = at ? Date.parse(at) : NaN;
  return Number.isFinite(time) && time >= activityStart(window, now) && time <= now;
}
export function firstJoined(dates: string[]): string | null {
  return dates.filter((d) => Number.isFinite(Date.parse(d))).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
}
