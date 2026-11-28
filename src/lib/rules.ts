export const GRACE_MS = 60_000;
export const STALE_MS = 90_000;
export const PAGE_CLOSE_MS = 180_000;
export const DEFAULT_RADIUS = 50;

export type Role = "student" | "mentor" | "admin" | "team-leader" | "head";
export type SessionKind = "teach" | "duty";
export type DutyMark = "waiting" | "called" | "teaching";
export type PresenceStatus = "present" | "weak" | "absent";
export type Origin = "thai" | "non-thai";

export function originLabel(origin: Origin | null | undefined) {
  if (origin === "thai") return "Thai";
  if (origin === "non-thai") return "Non-Thai";
  return "";
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function offsetNorth(lat: number, meters: number) {
  return lat + meters / 111320;
}

export function bearingRad(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return Math.atan2(y, x);
}

export function clockMinutes(value: string) {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours > 23 || mins > 59) return null;
  return hours * 60 + mins;
}

export function formatSpan(mins: number) {
  const whole = Math.max(0, Math.round(mins));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export function statusLabel(status: PresenceStatus) {
  if (status === "present") return "In the room";
  if (status === "weak") return "Weak connection";
  return "Absent";
}

export function isHead(role: Role | null | undefined) {
  return role === "head" || role === "admin";
}

export function hasHeadPowers(profile: { role?: Role | null; actingHead?: boolean | null } | null | undefined) {
  return Boolean(profile && (isHead(profile.role) || profile.actingHead));
}

export function canTeach(role: Role | null | undefined) {
  return role === "mentor" || role === "team-leader" || isHead(role);
}

export function canWait(role: Role | null | undefined) {
  return role === "team-leader" || isHead(role);
}

export function roleLabel(role: Role | null | undefined) {
  if (role === "head" || role === "admin") return "Head team-leader";
  if (role === "team-leader") return "Team-leader";
  if (role === "mentor") return "Mentor";
  if (role === "student") return "Student";
  return "Account";
}

export function classGreeting(plannedIn: string | null | undefined) {
  const hour = Number((plannedIn ?? "09:00").slice(0, 2));
  if (!Number.isFinite(hour) || hour < 11) return "Good morning";
  if (hour < 15) return "Good afternoon";
  return "Good evening";
}

export function dutyLabel(duty: DutyMark | null | undefined, kind: SessionKind = "teach") {
  if (kind === "duty" && duty === "waiting") return "Waiting";
  if (duty === "called") return "Go for teaching";
  if (duty === "teaching" || (kind === "teach" && duty == null)) return "";
  return "";
}

export const SESSION_MINUTES: Record<string, number> = {
  head: 120,
  admin: 120,
  "team-leader": 120,
  mentor: 60,
  student: 30,
  cover: 30,
};
