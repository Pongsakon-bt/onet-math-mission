/** Dashboard visibility follows the validated account, never browser storage. */
export function canShowDashboard(account: { id: string } | null | undefined): boolean {
  return Boolean(account?.id);
}

/** Content-only exemption; does not grant admin editing or cross-school data access. */
export function hasFullContentAccess(account: { role: string } | null | undefined): boolean {
  return account?.role === "teacher" || account?.role === "admin";
}