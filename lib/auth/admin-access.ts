// Edge-safe (used by middleware). When ADMIN_EMAILS is set, only those
// accounts can use the dashboard even if other Supabase Auth users exist
// (e.g. if public sign-ups were ever left enabled). Unset = any signed-in
// account, which was the original behaviour.

function parseAllowlist(value: string | undefined): string[] | null {
  const emails = (value ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return emails.length > 0 ? emails : null;
}

export function isAllowedAdminEmail(email: string | null | undefined): boolean {
  const allowlist = parseAllowlist(process.env.ADMIN_EMAILS);
  if (!allowlist) return true;
  return Boolean(email && allowlist.includes(email.trim().toLowerCase()));
}
