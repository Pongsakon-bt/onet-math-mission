export type ReportKind = "school" | "subject" | "student";

export type ReportSchoolInfo = {
  code: string;
  name: string;
  amphoe?: string | null | undefined;
  province?: string | null | undefined;
  area?: string | null | undefined;
};

/** Opens the browser print dialog (save as PDF) for one report variant; CSS in styles.css hides the rest. */
export function printReport(kind: ReportKind, title: string) {
  const prevTitle = document.title;
  document.body.dataset["report"] = kind;
  document.title = title.trim() || prevTitle; // becomes the default PDF file name
  let cleaned = false;
  const done = () => {
    if (cleaned) return;
    cleaned = true;
    delete document.body.dataset["report"];
    document.title = prevTitle;
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  requestAnimationFrame(() => {
    setTimeout(() => {
      window.print();
    }, 60);
  });
}

export function formatThaiReportDate(date: Date = new Date()): string {
  return date.toLocaleDateString("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatThaiReportDateTime(date: Date = new Date()): string {
  return date.toLocaleString("th-TH", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

export function formatThaiShortDate(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const d = typeof value === "number" ? new Date(value) : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

export type QualityBand = "good" | "fair" | "weak" | "none";

export function qualityInfo(pct: number | null): {
  band: QualityBand;
  label: string;
  badgeClass: string;
} {
  if (pct === null) {
    return {
      band: "none",
      label: "ยังไม่สอบ",
      badgeClass: "border-slate-300 bg-slate-100 text-slate-600",
    };
  }
  if (pct >= 75) {
    return {
      band: "good",
      label: "ดี",
      badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-800",
    };
  }
  if (pct >= 50) {
    return {
      band: "fair",
      label: "พอใช้",
      badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
    };
  }
  return {
    band: "weak",
    label: "อ่อน",
    badgeClass: "border-rose-300 bg-rose-50 text-rose-800",
  };
}

export function formatDelta(
  first: number | null,
  latest: number | null,
): {
  text: string;
  toneClass: string;
} {
  if (first === null || latest === null) {
    return { text: "—", toneClass: "text-slate-400" };
  }
  const diff = latest - first;
  if (diff > 0) return { text: `+${diff}%`, toneClass: "text-emerald-700 font-semibold" };
  if (diff < 0) return { text: `${diff}%`, toneClass: "text-rose-700 font-semibold" };
  return { text: "0%", toneClass: "text-slate-600" };
}

export function schoolLocationLine(school: ReportSchoolInfo): string {
  const parts: string[] = [];
  if (school.amphoe) parts.push(`อำเภอ${school.amphoe}`);
  if (school.province) parts.push(`จังหวัด${school.province}`);
  if (school.area) parts.push(school.area);
  return parts.join(" · ");
}
