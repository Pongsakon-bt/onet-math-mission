import { createServerFn } from "@tanstack/react-start";

export type HomeUsageStatsData = {
  schools: number;
  teachers: number;
  students: number;
  attempts: number;
};

const CACHE_TTL_MS = 60_000;
const PAGE_SIZE = 1000;

let cached: { data: HomeUsageStatsData; expiresAt: number } | null = null;

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return rows;
}

export function computeHomeUsageStats(input: {
  profiles: { school_code: string | null }[];
  roles: { user_id: string; role: string }[];
  attempts: { user_id: string }[];
}): HomeUsageStatsData {
  const schools = new Set(
    input.profiles.map((p) => p.school_code).filter((code): code is string => Boolean(code)),
  ).size;

  const studentIds = new Set<string>();
  let teachers = 0;
  for (const r of input.roles) {
    if (r.role === "teacher") teachers += 1;
    else if (r.role === "student") studentIds.add(r.user_id);
  }

  let attempts = 0;
  for (const a of input.attempts) {
    if (studentIds.has(a.user_id)) attempts += 1;
  }

  return {
    schools,
    teachers,
    students: studentIds.size,
    attempts,
  };
}

/** Public aggregate usage counts for the homepage (no PII or school details). */
export const getHomeUsageStats = createServerFn({ method: "GET" }).handler(async () => {
  const now = Date.now();
  if (cached && now < cached.expiresAt) return cached.data;

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [profiles, roles, attempts] = await Promise.all([
      fetchAllPages<{ school_code: string | null }>((from, to) =>
        supabaseAdmin.from("profiles").select("school_code").range(from, to),
      ),
      fetchAllPages<{ user_id: string; role: string }>((from, to) =>
        supabaseAdmin.from("user_roles").select("user_id, role").range(from, to),
      ),
      fetchAllPages<{ user_id: string }>((from, to) =>
        supabaseAdmin.from("attempts").select("user_id").range(from, to),
      ),
    ]);

    const data = computeHomeUsageStats({ profiles, roles, attempts });
    cached = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  } catch (err) {
    console.error("[home-stats] Failed to load public usage stats:", err);
    return null;
  }
});
