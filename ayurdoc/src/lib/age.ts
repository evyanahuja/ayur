/* Date-of-birth helpers shared by the Suvarnaprashan order form and server.
   A DOB is stored as YYYY-MM-DD; age is always derived from it, never trusted
   from the browser. Dates are compared at calendar-day granularity. */

export type AgeParts = { years: number; months: number; days: number };

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDob(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d || y < 1900) return null;
  const birth = new Date(y, m - 1, d);
  if (
    birth.getFullYear() !== y ||
    birth.getMonth() !== m - 1 ||
    birth.getDate() !== d
  ) {
    return null;
  }
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (birth > todayStart) return null;
  return birth;
}

export function calculateAgeParts(value: unknown, now = new Date()): AgeParts | null {
  const birth = parseDob(value);
  if (!birth) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  let days = today.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, days };
}

export type AgeLabels = {
  years: string;
  months: string;
  days: string;
  yearsPlural?: string;
  monthsPlural?: string;
  daysPlural?: string;
};

export const ENGLISH_AGE_LABELS: AgeLabels = {
  years: "year",
  months: "month",
  days: "day",
};

function unit(value: number, singular: string, plural?: string): string {
  return `${value} ${value === 1 ? singular : plural ?? `${singular}s`}`;
}

/** Compact, human age: “4 years 3 months”, “8 months 12 days”, “12 days”. */
export function formatAge(value: unknown, labels: AgeLabels = ENGLISH_AGE_LABELS, now = new Date()): string {
  const age = calculateAgeParts(value, now);
  if (!age) return "";
  if (age.years > 0) {
    return age.months > 0
      ? `${unit(age.years, labels.years, labels.yearsPlural)} ${unit(age.months, labels.months, labels.monthsPlural)}`
      : unit(age.years, labels.years, labels.yearsPlural);
  }
  if (age.months > 0) {
    return age.days > 0
      ? `${unit(age.months, labels.months, labels.monthsPlural)} ${unit(age.days, labels.days, labels.daysPlural)}`
      : unit(age.months, labels.months, labels.monthsPlural);
  }
  return unit(age.days, labels.days, labels.daysPlural);
}
