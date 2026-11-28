import type { Origin } from "@/lib/rules";

export const WEEKS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;

/** Semester written on a new class. 1/2026 is this semester. Next semester, change this to 2/2026. */
export const CURRENT_TERM = "1/2026";

export const COURSE_SHEETS = [
  "ENL125-900",
  "ENL125-901",
  "ILE125-900",
  "ENL126-900",
  "ENL126-901",
  "ILE126-900",
  "IRS127-900",
  "RSU127-900",
  "ENL128-900",
  "Foundation",
] as const;

export type BookCell = 0 | 1 | null;

export type BookRow = {
  id: string;
  name: string;
  origin: Origin | null;
  weeks: BookCell[];
  total: number;
};

export type BookSheet = {
  id: string;
  title: string;
  rows: BookRow[];
};

export function isWeek(value: number) {
  return WEEKS.includes(value as (typeof WEEKS)[number]);
}

export function isGlccClass(value: string) {
  return (COURSE_SHEETS as readonly string[]).includes(value);
}
