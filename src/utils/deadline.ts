/**
 * Checks whether an application deadline string has passed.
 * Date-only values (YYYY-MM-DD or DD-MM-YYYY) remain open through the end of that local calendar day (23:59:59.999).
 */
export function isApplicationDeadlinePassed(
  deadline?: string | null,
  now: Date = new Date(),
): boolean {
  if (!deadline || typeof deadline !== 'string') return false;
  const trimmed = deadline.trim();
  if (!trimmed) return false;

  // Date-only YYYY-MM-DD (or YYYY/MM/DD): treat as end of local day
  const isoDateOnly = trimmed.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
  if (isoDateOnly) {
    const year = Number(isoDateOnly[1]);
    const month = Number(isoDateOnly[2]) - 1;
    const day = Number(isoDateOnly[3]);
    const endOfDay = new Date(year, month, day, 23, 59, 59, 999);
    return !Number.isNaN(endOfDay.getTime()) && now.getTime() > endOfDay.getTime();
  }

  // Date-only DD-MM-YYYY (or DD/MM/YYYY)
  const dmyDateOnly = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (dmyDateOnly) {
    const day = Number(dmyDateOnly[1]);
    const month = Number(dmyDateOnly[2]) - 1;
    const year = Number(dmyDateOnly[3]);
    const endOfDay = new Date(year, month, day, 23, 59, 59, 999);
    return !Number.isNaN(endOfDay.getTime()) && now.getTime() > endOfDay.getTime();
  }

  // Datetime string (e.g. "2026-12-16 18:00:00" or ISO timestamp)
  const normalized = trimmed.includes(' ') && !trimmed.includes('T')
    ? trimmed.replace(' ', 'T')
    : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date(trimmed);
    return !Number.isNaN(fallback.getTime()) && now.getTime() > fallback.getTime();
  }

  return now.getTime() > parsed.getTime();
}
