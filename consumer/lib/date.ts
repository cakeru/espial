// Single source of truth for user-facing date formatting.
// Locale fixed to en-PH so the whole app speaks one dialect — no more "Nov 14" here
// and "November 14" there. Pass any ISO string, JS Date, or null; falls back to "—".

const LOCALE = "en-PH";

export type DateInput = string | number | Date | null | undefined;

function toDate(input: DateInput): Date | null {
  if (input == null || input === "") return null;
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "Nov 14, 2026" — the default for booking dates, care records, etc. */
export function fmtDate(input: DateInput): string {
  const d = toDate(input);
  if (!d) return "—";
  return d.toLocaleDateString(LOCALE, { month: "short", day: "numeric", year: "numeric" });
}

/** "November 14, 2026" — for hero/header copy where the verbose form fits. */
export function fmtDateLong(input: DateInput): string {
  const d = toDate(input);
  if (!d) return "—";
  return d.toLocaleDateString(LOCALE, { month: "long", day: "numeric", year: "numeric" });
}

/** "11:30 AM" */
export function fmtTime(input: DateInput): string {
  const d = toDate(input);
  if (!d) return "—";
  return d.toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit" });
}

/** "Nov 14, 2026 · 11:30 AM" */
export function fmtDateTime(input: DateInput): string {
  const d = toDate(input);
  if (!d) return "—";
  return `${fmtDate(d)} · ${fmtTime(d)}`;
}
