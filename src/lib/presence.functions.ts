import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { COURSE_SHEETS, CURRENT_TERM, WEEKS, isGlccClass, isWeek, type BookRow, type BookSheet } from "@/lib/book";
import { CLASS_RADIUS, placeById, type PlaceId } from "@/lib/geo";
import {
  GRACE_MS,
  PAGE_CLOSE_MS,
  STALE_MS,
  haversineMeters,
  offsetNorth,
  originLabel,
  roleLabel,
  clockMinutes,
  classGreeting,
  canTeach,
  canWait,
  hasHeadPowers,
  isHead,
  type PresenceStatus,
  type Role,
  type Origin,
  type SessionKind,
  type DutyMark,
} from "@/lib/rules";

type ProfileRow = {
  user_id: string;
  role: Role;
  display_name: string;
  student_code: string | null;
  origin: Origin | null;
  acting_head: boolean | null;
};

type SessionRow = {
  id: string;
  mentor_user_id: string;
  mentor_name: string;
  course_code: string;
  title: string;
  room_label: string;
  center_lat: number;
  center_lng: number;
  radius_m: number;
  status: "open" | "ended";
  rehearsal: boolean;
  join_code: string;
  qr_token: string | null;
  qr_prev: string | null;
  qr_rotated_at: string | Date | null;
  started_at: string | Date;
  ended_at: string | Date | null;
  mentor_gps_lat: number | null;
  mentor_gps_lng: number | null;
  mentor_gps_accuracy: number | null;
  mentor_code: string | null;
  planned_in: string | null;
  planned_out: string | null;
  week_no: number | null;
  kind: SessionKind | null;
  duty_session_id: string | null;
  head_section: boolean | null;
};

type PresenceRow = {
  session_id: string;
  user_id: string;
  role: Role;
  display_name: string;
  student_code: string | null;
  origin: Origin | null;
  status: PresenceStatus;
  distance_m: number | null;
  accuracy_m: number | null;
  lat: number | null;
  lng: number | null;
  nudged: boolean;
  weak_since: string | Date | null;
  joined_at: string | Date;
  last_ping_at: string | Date;
  checked_in_at: string | Date | null;
  checked_out_at: string | Date | null;
  duty: DutyMark | null;
};

export type ProfileDTO = {
  role: Role;
  displayName: string;
  studentCode: string | null;
  origin: Origin | null;
  actingHead: boolean;
};

export type SessionDTO = {
  id: string;
  joinCode: string;
  courseCode: string;
  title: string;
  roomLabel: string;
  radiusM: number;
  centerLat: number;
  centerLng: number;
  status: "open" | "ended";
  rehearsal: boolean;
  startedAt: string;
  endedAt: string | null;
  mentorName: string;
  mentorUserId: string;
  mentorCode: string | null;
  plannedIn: string | null;
  plannedOut: string | null;
  mentorGpsLat: number | null;
  mentorGpsLng: number | null;
  mentorGpsAccuracy: number | null;
  weekNo: number | null;
  kind: SessionKind;
  headSection: boolean;
};

export type RosterDTO = {
  userId: string;
  role: Role;
  displayName: string;
  studentCode: string | null;
  origin: Origin | null;
  status: PresenceStatus;
  distanceM: number | null;
  accuracyM: number | null;
  lat: number | null;
  lng: number | null;
  nudged: boolean;
  weakSince: string | null;
  joinedAt: string;
  lastPingAt: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  remainingSec: number | null;
  duty: DutyMark | null;
};

export type DetailDTO = {
  session: SessionDTO;
  roster: RosterDTO[] | null;
  me: RosterDTO | null;
  serverNow: string;
  canManage: boolean;
  qr: { token: string; refreshInSec: number } | null;
  spans: { name: string; mark: "waiting" | "teaching"; startedAt: string; endedAt: string | null }[];
  returnDutyCode?: string | null;
  /** Open class a team-leader started from this shift. Students join this, not the shift. */
  studentClassCode: string | null;
};

export type SessionSummary = SessionDTO & {
  present: number;
  weak: number;
  absent: number;
  headcount: number;
};

function iso(value: string | Date | null | undefined) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function num(value: number | string | null | undefined) {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function clip(value: string, max: number) {
  return value.trim().slice(0, max);
}

function joinCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

const QR_MS = 45_000;

function freshToken() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

function asSession(row: SessionRow): SessionDTO {
  return {
    id: row.id,
    joinCode: row.join_code,
    courseCode: row.course_code,
    title: row.title,
    roomLabel: row.room_label,
    radiusM: Number(row.radius_m),
    centerLat: Number(row.center_lat),
    centerLng: Number(row.center_lng),
    status: row.status,
    rehearsal: Boolean(row.rehearsal),
    startedAt: iso(row.started_at) ?? new Date().toISOString(),
    endedAt: iso(row.ended_at),
    mentorName: row.mentor_name,
    mentorUserId: row.mentor_user_id,
    mentorCode: row.mentor_code ?? null,
    plannedIn: row.planned_in ?? null,
    plannedOut: row.planned_out ?? null,
    mentorGpsLat: num(row.mentor_gps_lat),
    mentorGpsLng: num(row.mentor_gps_lng),
    mentorGpsAccuracy: num(row.mentor_gps_accuracy),
    weekNo: row.week_no == null ? null : Number(row.week_no),
    kind: row.kind === "duty" ? "duty" : "teach",
    headSection: Boolean(row.head_section),
  };
}

function judge(row: PresenceRow, radius: number, now: number) {
  const last = new Date(row.last_ping_at).getTime();
  const dist = num(row.distance_m);
  const silent = now - last > STALE_MS;
  const outside = dist != null && dist > radius;
  const inside = dist != null && dist <= radius;
  if (!silent && inside) return { status: "present" as const, weakSince: null as number | null };
  if (silent && inside) {
    const weakSince = last + STALE_MS;
    const status: PresenceStatus = now - weakSince >= PAGE_CLOSE_MS ? "absent" : "weak";
    return { status, weakSince };
  }
  const existing = row.weak_since ? new Date(row.weak_since).getTime() : NaN;
  const weakSince = Number.isFinite(existing) ? existing : now;
  const status: PresenceStatus = now - weakSince >= GRACE_MS ? "absent" : "weak";
  return { status, weakSince };
}

async function sqlClient() {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

async function openDutySpan(
  sql: Awaited<ReturnType<typeof sqlClient>>,
  sessionId: string,
  userId: string,
  name: string,
  mark: "waiting" | "teaching",
) {
  const open = await sql<{ id: string; mark: string }>`
    select id, mark from duty_spans
    where session_id = ${sessionId} and user_id = ${userId} and ended_at is null
    limit 1
  `;
  if (open[0]?.mark === mark) return;
  if (open[0]) {
    await sql`update duty_spans set ended_at = now() where id = ${open[0].id}`;
  }
  await sql`
    insert into duty_spans (id, session_id, user_id, display_name, mark)
    values (${crypto.randomUUID()}, ${sessionId}, ${userId}, ${name}, ${mark})
  `;
}

async function closeDutySpans(sql: Awaited<ReturnType<typeof sqlClient>>, sessionId: string) {
  await sql`
    update duty_spans set ended_at = now()
    where session_id = ${sessionId} and ended_at is null
  `;
}

async function markGoTeach(sql: Awaited<ReturnType<typeof sqlClient>>, userId: string) {
  const rows = await sql<{ session_id: string; display_name: string; duty: string | null }>`
    select p.session_id, p.display_name, p.duty
    from presence p
    join class_sessions s on s.id = p.session_id
    where p.user_id = ${userId} and s.status = 'open' and s.kind = 'duty'
  `;
  for (const row of rows) {
    await sql`
      update presence
      set duty = 'called', status = 'present', weak_since = null, checked_out_at = null, last_ping_at = now()
      where session_id = ${row.session_id} and user_id = ${userId}
    `;
    await openDutySpan(sql, row.session_id, userId, row.display_name, "teaching");
  }
}

async function reconcileFalseTeaching(sql: Awaited<ReturnType<typeof sqlClient>>) {
  const rows = await sql<{ session_id: string; user_id: string; display_name: string; taught: boolean }>`
    select p.session_id, p.user_id, p.display_name,
      exists (
        select 1 from class_sessions t
        where t.mentor_user_id = p.user_id
          and coalesce(t.kind, 'teach') = 'teach'
          and t.duty_session_id = p.session_id
      ) as taught
    from presence p
    join class_sessions s on s.id = p.session_id
    where s.status = 'open' and s.kind = 'duty' and p.duty = 'called'
      and not exists (
        select 1 from class_sessions t
        where t.mentor_user_id = p.user_id
          and coalesce(t.kind, 'teach') = 'teach'
          and t.status = 'open'
      )
  `;
  for (const row of rows) {
    if (row.taught) {
      await sql`
        update presence
        set duty = 'teaching', status = 'present', weak_since = null, checked_out_at = null, last_ping_at = now()
        where session_id = ${row.session_id} and user_id = ${row.user_id}
      `;
      continue;
    }
    await sql`
      update presence
      set duty = 'waiting', weak_since = null
      where session_id = ${row.session_id} and user_id = ${row.user_id}
    `;
    await openDutySpan(sql, row.session_id, row.user_id, row.display_name, "waiting");
  }
}

async function markBackWaiting(sql: Awaited<ReturnType<typeof sqlClient>>, userId: string) {
  const rows = await sql<{ session_id: string; display_name: string }>`
    select p.session_id, p.display_name
    from presence p
    join class_sessions s on s.id = p.session_id
    where p.user_id = ${userId} and s.status = 'open' and s.kind = 'duty' and p.duty = 'called'
  `;
  for (const row of rows) {
    await sql`
      update presence
      set duty = 'teaching', status = 'present', weak_since = null, checked_out_at = null, last_ping_at = now()
      where session_id = ${row.session_id} and user_id = ${userId}
    `;
  }
}


async function releaseOldHeads(sql: Awaited<ReturnType<typeof sqlClient>>) {
  await sql`
    update head_shifts set ended_at = started_at + interval '2 hours'
    where ended_at is null and started_at < now() - interval '2 hours'
  `;
  await sql`
    update profiles set acting_head = false
    where acting_head = true
      and user_id not in (select user_id from head_shifts where ended_at is null)
  `;
}

async function requireProfile(userId: string) {
  const sql = await sqlClient();
  const rows = await sql<ProfileRow>`select user_id, role, display_name, student_code, origin, acting_head from profiles where user_id = ${userId}`;
  return { sql, profile: rows[0] ?? null };
}

async function closeSession(sql: Awaited<ReturnType<typeof sqlClient>>, session: SessionRow, mentorLeft = false) {
  if (session.status !== "open") return;
  await refreshOpen(session);
  if (mentorLeft) {
    await sql`
      update presence
      set status = 'absent', weak_since = null, checked_out_at = coalesce(checked_out_at, now())
      where session_id = ${session.id} and user_id = ${session.mentor_user_id}
    `;
  }
  await sql`
    update presence
    set status = case when status = 'present' then 'present' else 'absent' end,
        weak_since = null
    where session_id = ${session.id}
  `;
  await sql`
    update presence
    set checked_out_at = now()
    where session_id = ${session.id} and checked_in_at is not null and checked_out_at is null
  `;
  await sql`
    update class_sessions
    set status = 'ended', ended_at = now(), rehearsal = false
    where id = ${session.id}
  `;
  if (session.kind === "duty") {
    await closeDutySpans(sql, session.id);
  } else {
    await markBackWaiting(sql, session.mentor_user_id);
  }
}

async function dropIfMentorOutside(session: SessionRow) {
  if (session.status !== "open") return false;
  const sql = await sqlClient();
  const rows = await sql<{ lat: number | null; lng: number | null; duty: string | null }>`
    select lat, lng, duty from presence
    where session_id = ${session.id} and user_id = ${session.mentor_user_id}
  `;
  if (session.kind === "duty" && (rows[0]?.duty === "called" || rows[0]?.duty === "teaching")) return false;
  const lat = num(rows[0]?.lat);
  const lng = num(rows[0]?.lng);
  if (lat == null || lng == null) return false;
  const distance = haversineMeters(Number(session.center_lat), Number(session.center_lng), lat, lng);
  if (distance <= Number(session.radius_m)) return false;
  await closeSession(sql, session, true);
  return true;
}

async function ensureQr(session: SessionRow, rotate: boolean) {
  if (!rotate || session.status !== "open") return session;
  const rotated = session.qr_rotated_at ? new Date(session.qr_rotated_at).getTime() : 0;
  if (session.qr_token && Date.now() - rotated < QR_MS) return session;
  const sql = await sqlClient();
  const token = freshToken();
  await sql`
    update class_sessions
    set qr_prev = qr_token, qr_token = ${token}, qr_rotated_at = now()
    where id = ${session.id}
  `;
  const rows = await sql<SessionRow>`select * from class_sessions where id = ${session.id}`;
  return rows[0] ?? session;
}

function qrView(session: SessionRow, show: boolean) {
  if (!show || !session.qr_token) return null;
  const rotated = session.qr_rotated_at ? new Date(session.qr_rotated_at).getTime() : Date.now();
  return {
    token: session.qr_token,
    refreshInSec: Math.max(0, Math.ceil((rotated + QR_MS - Date.now()) / 1000)),
  };
}

async function refreshOpen(session: SessionRow) {
  if (session.status !== "open") return;
  const sql = await sqlClient();
  await reconcileFalseTeaching(sql);
  const rows = await sql<PresenceRow>`select * from presence where session_id = ${session.id}`;
  const now = Date.now();
  for (const row of rows) {
    if (row.duty === "called" || row.duty === "teaching") {
      if (row.status !== "present" || row.weak_since != null) {
        await sql`
          update presence
          set status = 'present', weak_since = null, checked_out_at = null
          where session_id = ${session.id} and user_id = ${row.user_id}
        `;
      }
      continue;
    }
    const next = judge(row, Number(session.radius_m), now);
    const nextIso = next.weakSince == null ? null : new Date(next.weakSince).toISOString();
    const prevIso = iso(row.weak_since);
    const hadIn = iso(row.checked_in_at);
    const hadOut = iso(row.checked_out_at);
    let checkedIn = hadIn;
    let checkedOut = hadOut;
    if (next.status === "present") {
      checkedIn = hadIn ?? new Date(now).toISOString();
      checkedOut = null;
    } else if (next.status === "absent" && checkedIn && !checkedOut) {
      checkedOut = new Date(now).toISOString();
    }
    if (next.status !== row.status || nextIso !== prevIso || checkedIn !== hadIn || checkedOut !== hadOut) {
      await sql`
        update presence
        set status = ${next.status},
            weak_since = ${nextIso},
            checked_in_at = ${checkedIn},
            checked_out_at = ${checkedOut}
        where session_id = ${session.id} and user_id = ${row.user_id}
      `;
    }
  }
}

function toRoster(row: PresenceRow, hidePoint: boolean, radius: number): RosterDTO {
  const weak = iso(row.weak_since);
  const dist = num(row.distance_m);
  const grace = dist != null && dist <= radius ? PAGE_CLOSE_MS : GRACE_MS;
  const remaining =
    row.status === "weak" && weak ? Math.max(0, Math.ceil((new Date(weak).getTime() + grace - Date.now()) / 1000)) : null;
  return {
    userId: row.user_id,
    role: row.role,
    displayName: row.display_name,
    studentCode: row.student_code,
    origin: row.origin === "thai" || row.origin === "non-thai" ? row.origin : null,
    status: row.status,
    distanceM: num(row.distance_m),
    accuracyM: num(row.accuracy_m),
    lat: hidePoint ? null : num(row.lat),
    lng: hidePoint ? null : num(row.lng),
    nudged: Boolean(row.nudged),
    weakSince: weak,
    joinedAt: iso(row.joined_at) ?? new Date().toISOString(),
    lastPingAt: iso(row.last_ping_at) ?? new Date().toISOString(),
    checkedInAt: iso(row.checked_in_at),
    checkedOutAt: iso(row.checked_out_at),
    remainingSec: remaining,
    duty: row.duty === "waiting" || row.duty === "called" || row.duty === "teaching" ? row.duty : null,
  };
}

async function loadDetail(userId: string, code: string): Promise<DetailDTO> {
  const { sql, profile } = await requireProfile(userId);
  if (!profile) throw new Error("Finish your account before opening a class.");
  const found = await sql<SessionRow>`select * from class_sessions where join_code = ${code}`;
  const session = found[0];
  if (!session) throw new Error("No class uses that code.");
  const linked = await sql<{ join_code: string }>`
    select join_code from class_sessions
    where duty_session_id = ${session.id} and status = 'open' and coalesce(kind, 'teach') = 'teach'
    order by started_at desc
    limit 1
  `;
  const studentClassCode = session.kind === "duty" ? linked[0]?.join_code ?? null : null;
  if (profile.role === "student" && session.kind === "duty") {
    await sql`
      delete from presence
      where session_id = ${session.id} and user_id = ${userId} and role = 'student'
    `;
    if (studentClassCode) return loadDetail(userId, studentClassCode);
  }
  if (await dropIfMentorOutside(session)) return loadDetail(userId, session.join_code);
  const staff = hasHeadPowers(profile) || session.mentor_user_id === userId;
  const mine = await sql<PresenceRow>`select * from presence where session_id = ${session.id} and user_id = ${userId}`;
  if (session.status === "ended" && !staff && !mine[0]) {
    throw new Error("This class is already closed.");
  }
  await refreshOpen(session);
  const live = await ensureQr(session, false);
  const rosterRows = await sql<PresenceRow>`
    select * from presence where session_id = ${live.id} order by joined_at asc
  `;
  const canSeeRoster = staff || Boolean(mine[0]);
  const roster = canSeeRoster
    ? rosterRows.map((row) => toRoster(row, !staff && row.user_id !== userId, Number(live.radius_m)))
    : null;
  const meRow = rosterRows.find((row) => row.user_id === userId);
  const spanRows =
    live.kind === "duty" && canSeeRoster
      ? await sql<{ display_name: string; mark: string; started_at: string | Date; ended_at: string | Date | null }>`
          select display_name, mark, started_at, ended_at
          from duty_spans
          where session_id = ${live.id}
          order by started_at asc
        `
      : [];
  return {
    session: asSession(live),
    roster,
    me: meRow ? toRoster(meRow, false, Number(live.radius_m)) : null,
    serverNow: new Date().toISOString(),
    canManage: staff && (hasHeadPowers(profile) || live.mentor_user_id === userId),
    qr: qrView(live, staff),
    spans: spanRows.map((row) => ({
      name: row.display_name,
      mark: row.mark === "teaching" ? "teaching" as const : "waiting" as const,
      startedAt: iso(row.started_at) ?? new Date().toISOString(),
      endedAt: iso(row.ended_at),
    })),
    studentClassCode,
  };
}

function bkk(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", hour12: false });
}

function dutySectionLabel(host: string | null | undefined, started: string | Date | null | undefined, code: string | null | undefined) {
  if (!host || !code) return "";
  const when = iso(started);
  const time = when
    ? new Date(when).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" })
    : "";
  return `TL duty · ${host} · ${time} · ${code}`;
}

function csvCell(value: unknown) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csvLine(cells: unknown[]) {
  return cells.map(csvCell).join(",");
}

export const getProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ProfileDTO | null> => {
    const { profile } = await requireProfile(context.userId);
    if (!profile) return null;
    return {
      role: profile.role,
      displayName: profile.display_name,
      studentCode: profile.student_code,
      origin: profile.origin === "thai" || profile.origin === "non-thai" ? profile.origin : null,
      actingHead: Boolean(profile.acting_head),
    };
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { role: Role; displayName: string; studentCode?: string; origin?: Origin | null }) => {
    const role = input?.role;
    if (role !== "student" && role !== "mentor" && role !== "admin" && role !== "team-leader" && role !== "head") {
      throw new Error("Choose student, mentor, team-leader, or head team-leader.");
    }
    const displayName = clip(input.displayName ?? "", 80);
    if (displayName.length < 2) throw new Error("Enter the name that should appear on the receipt.");
    const studentCode = clip(input.studentCode ?? "", 20);
    const needsId = role === "student" || role === "mentor" || role === "team-leader";
    if (needsId && !/^[A-Za-z0-9-]{4,20}$/.test(studentCode)) {
      throw new Error(role === "student" ? "Students need a student ID of at least 4 characters." : "Enter an ID of 4 to 20 letters or numbers.");
    }
    const origin = input.origin === "thai" || input.origin === "non-thai" ? input.origin : null;
    if (role === "student" && !origin) throw new Error("Choose Thai or Non-Thai.");
    return { role, displayName, studentCode: needsId ? studentCode : null, origin: role === "student" ? origin : null };
  })
  .handler(async ({ context, data }) => {
    const { sql } = await requireProfile(context.userId);
    await sql`
      insert into profiles (user_id, role, display_name, student_code, origin)
      values (${context.userId}, ${data.role}, ${data.displayName}, ${data.studentCode}, ${data.origin})
      on conflict (user_id) do update
      set role = excluded.role,
          display_name = excluded.display_name,
          student_code = excluded.student_code,
          origin = excluded.origin
    `;
    return { ok: true as const };
  });

export const setRecordId = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { studentCode: string }) => {
    const studentCode = clip(input?.studentCode ?? "", 20);
    if (!/^[A-Za-z0-9-]{4,20}$/.test(studentCode)) throw new Error("Enter an ID of 4 to 20 letters or numbers.");
    return { studentCode };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile) throw new Error("Finish your account first.");
    await sql`update profiles set student_code = ${data.studentCode} where user_id = ${context.userId}`;
    await sql`
      update presence
      set student_code = ${data.studentCode}
      where user_id = ${context.userId}
        and (student_code is null or student_code !~ '^[A-Za-z0-9-]{4,20}$')
    `;
    return { ok: true as const };
  });

export const setOrigin = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { origin: Origin }) => {
    if (input?.origin !== "thai" && input?.origin !== "non-thai") throw new Error("Choose Thai or Non-Thai.");
    return { origin: input.origin };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || profile.role !== "student") throw new Error("Only a student chooses Thai or Non-Thai.");
    await sql`update profiles set origin = ${data.origin} where user_id = ${context.userId}`;
    return { ok: true as const };
  });

export const listSessions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<SessionSummary[]> => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile) return [];
    const rows =
      hasHeadPowers(profile)
        ? await sql<SessionRow>`select * from class_sessions order by started_at desc limit 40`
        : profile.role === "mentor"
          ? await sql<SessionRow>`
              select * from class_sessions where mentor_user_id = ${context.userId}
              order by started_at desc limit 40
            `
          : profile.role === "team-leader"
            ? await sql<SessionRow>`
                select distinct s.* from class_sessions s
                left join presence p on p.session_id = s.id and p.user_id = ${context.userId}
                where s.mentor_user_id = ${context.userId} or p.user_id is not null
                order by s.started_at desc
                limit 40
              `
          : await sql<SessionRow>`
              select s.* from class_sessions s
              join presence p on p.session_id = s.id and p.user_id = ${context.userId}
              where coalesce(s.kind, 'teach') <> 'duty'
              order by s.started_at desc
              limit 40
            `;
    for (const row of rows) {
      if (row.status === "open") await refreshOpen(row);
    }
    const ids = rows.map((row) => row.id);
    const counts = new Map<string, { present: number; weak: number; absent: number }>();
    if (ids.length) {
      const presence = await sql<{ session_id: string; status: PresenceStatus }>`
        select session_id, status from presence
      `;
      for (const row of presence) {
        if (!ids.includes(row.session_id)) continue;
        const bucket = counts.get(row.session_id) ?? { present: 0, weak: 0, absent: 0 };
        bucket[row.status] += 1;
        counts.set(row.session_id, bucket);
      }
    }
    return rows.map((row) => {
      const tally = counts.get(row.id) ?? { present: 0, weak: 0, absent: 0 };
      return {
        ...asSession(row),
        ...tally,
        headcount: tally.present + tally.weak + tally.absent,
      };
    });
  });

export const openSession = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    courseCode: string;
    roomLabel: string;
    mentorName: string;
    mentorCode: string;
    plannedIn: string;
    plannedOut: string;
    place: PlaceId;
    radiusM: number;
    mentorLat: number;
    mentorLng: number;
    mentorAccuracy: number;
    weekNo: number;
    centerLat?: number;
    centerLng?: number;
    headForSection?: boolean;
  }) => {
    const courseCode = clip(input?.courseCode ?? "", 40);
    const roomLabel = clip(input?.roomLabel ?? "", 80) || "GLCC";
    const mentorName = clip(input?.mentorName ?? "", 80);
    const mentorCode = clip(input?.mentorCode ?? "", 20);
    const plannedIn = (input?.plannedIn ?? "").trim();
    const plannedOut = (input?.plannedOut ?? "").trim();
    const place = placeById(String(input?.place ?? ""));
    const radiusM = Math.round(Number(input?.radiusM));
    const mentorLat = Number(input?.mentorLat);
    const mentorLng = Number(input?.mentorLng);
    const mentorAccuracy = Number(input?.mentorAccuracy);
    const weekNo = Math.round(Number(input?.weekNo));
    const centerLat = Number(input?.centerLat);
    const centerLng = Number(input?.centerLng);
    const startMin = clockMinutes(plannedIn);
    const endMin = clockMinutes(plannedOut);
    if (!place) throw new Error("Choose a location.");
    if (mentorName.length < 2) throw new Error("Enter the mentor name for this class.");
    if (!/^[A-Za-z0-9-]{4,20}$/.test(mentorCode)) throw new Error("Enter the mentor ID.");
    if (courseCode.length < 2) throw new Error("Choose the ILE class.");
    if (!isGlccClass(courseCode)) throw new Error("Choose a class from the attendance book.");
    if (weekNo < 4 || weekNo > 13) throw new Error("Choose a week from W4 to W13.");
    if (startMin == null || endMin == null) throw new Error("Enter check-in and check-out times.");
    if (endMin <= startMin) throw new Error("Check-out has to be later than check-in.");
    if (!Number.isFinite(radiusM) || radiusM < 10 || radiusM > 200) {
      throw new Error("The fence has to be between 10 and 200 meters.");
    }
    if (place.id !== "here" && radiusM !== CLASS_RADIUS) {
      throw new Error(`The fence is ${CLASS_RADIUS} meters.`);
    }
    if (!Number.isFinite(mentorLat) || !Number.isFinite(mentorLng) || Math.abs(mentorLat) > 90 || Math.abs(mentorLng) > 180) {
      throw new Error("The mentor GPS was not caught. Try again.");
    }
    if (!Number.isFinite(mentorAccuracy) || mentorAccuracy < 0 || mentorAccuracy > 5000) {
      throw new Error("That mentor GPS reading is not usable.");
    }
    return {
      courseCode,
      roomLabel,
      mentorName,
      mentorCode,
      plannedIn,
      plannedOut,
      place,
      radiusM,
      mentorLat,
      mentorLng,
      mentorAccuracy,
      weekNo,
      centerLat: Number.isFinite(centerLat) ? centerLat : mentorLat,
      centerLng: Number.isFinite(centerLng) ? centerLng : mentorLng,
      headForSection: Boolean(input?.headForSection),
    };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || !canTeach(profile.role)) {
      throw new Error("Only a mentor, team-leader, or head can open a class.");
    }
    const openHosted = await sql<{ id: string }>`
      select id from class_sessions
      where mentor_user_id = ${context.userId} and status = 'open' and coalesce(kind, 'teach') = 'teach'
    `;
    if (openHosted.length) throw new Error("End the class you are already hosting before opening another.");
    await markGoTeach(sql, context.userId);
    const dutyRows = await sql<{ id: string }>`
      select s.id
      from presence p
      join class_sessions s on s.id = p.session_id
      where p.user_id = ${context.userId} and s.kind = 'duty' and s.status = 'open'
      limit 1
    `;
    const dutySessionId = dutyRows[0]?.id ?? null;
    const id = crypto.randomUUID();
    const code = joinCode();
    const token = freshToken();
    const here = data.place.id === "here";
    const centerLat = here ? data.centerLat : data.place.lat;
    const centerLng = here ? data.centerLng : data.place.lng;
    const distance = haversineMeters(centerLat, centerLng, data.mentorLat, data.mentorLng);
    if (!here && distance > data.radiusM) {
      throw new Error(`You have to be inside ${data.place.label} before this class can be created.`);
    }
    await sql`
      insert into class_sessions (
        id, mentor_user_id, mentor_name, mentor_code, course_code, title, room_label,
        center_lat, center_lng, radius_m, join_code, qr_token, qr_rotated_at,
        mentor_gps_lat, mentor_gps_lng, mentor_gps_accuracy, planned_in, planned_out, week_no, term, kind, duty_session_id, head_section
      ) values (
        ${id}, ${context.userId}, ${data.mentorName}, ${data.mentorCode}, ${data.courseCode}, ${classGreeting(data.plannedIn)},
        ${data.roomLabel}, ${centerLat}, ${centerLng}, ${data.radiusM}, ${code}, ${token}, now(),
        ${data.mentorLat}, ${data.mentorLng}, ${data.mentorAccuracy}, ${data.plannedIn}, ${data.plannedOut}, ${data.weekNo}, ${CURRENT_TERM}, 'teach', ${dutySessionId}, ${data.headForSection}
      )
    `;
    await sql`
      insert into presence (
        session_id, user_id, role, display_name, student_code, status,
        distance_m, accuracy_m, lat, lng, last_ping_at, checked_in_at, duty
      ) values (
        ${id}, ${context.userId}, ${profile.role}, ${data.mentorName}, ${data.mentorCode},
        'present', ${distance}, ${data.mentorAccuracy}, ${data.mentorLat}, ${data.mentorLng}, now(), now(), 'teaching'
      )
    `;
    await sql`
      update profiles set student_code = ${data.mentorCode}
      where user_id = ${context.userId}
        and (student_code is null or student_code !~ '^[A-Za-z0-9-]{4,20}$')
    `;
    return { joinCode: code };
  });

export const setActingHead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((on: boolean) => Boolean(on))
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    await releaseOldHeads(sql);
    if (!profile || profile.role !== "team-leader") {
      throw new Error("Only a team-leader can take the head for the day.");
    }
    if (data) {
      const others = await sql<{ display_name: string }>`
        select display_name from profiles
        where acting_head = true and user_id <> ${context.userId}
        limit 1
      `;
      if (others[0]) {
        throw new Error(`${others[0].display_name} is already Head today. They have to switch off first.`);
      }
    }
    await sql`update profiles set acting_head = ${data} where user_id = ${context.userId}`;
    if (data) {
      await sql`
        insert into head_shifts (id, user_id, display_name)
        values (${crypto.randomUUID()}, ${context.userId}, ${profile.display_name})
      `;
    } else {
      await sql`
        update head_shifts set ended_at = now()
        where user_id = ${context.userId} and ended_at is null
      `;
    }
    return { actingHead: data };
  });

export const openDuty = createServerFn({ method: "POST" })

  .middleware([authMiddleware])
  .validator((input: {
    place: PlaceId;
    mentorLat: number;
    mentorLng: number;
    mentorAccuracy: number;
    radiusM: number;
    centerLat?: number;
    centerLng?: number;
    headForSection?: boolean;
    leaderName?: string;
    leaderCode?: string;
    day?: string;
    plannedIn?: string;
    plannedOut?: string;
    weekNo?: number;
  }) => {
    const place = placeById(String(input?.place ?? ""));
    const radiusM = Math.round(Number(input?.radiusM));
    const mentorLat = Number(input?.mentorLat);
    const mentorLng = Number(input?.mentorLng);
    const mentorAccuracy = Number(input?.mentorAccuracy);
    const leaderName = clip(input?.leaderName ?? "", 80);
    const leaderCode = clip(input?.leaderCode ?? "", 20);
    const day = clip(input?.day ?? "", 20);
    const plannedIn = (input?.plannedIn ?? "").trim();
    const plannedOut = (input?.plannedOut ?? "").trim();
    const weekNo = Math.round(Number(input?.weekNo));
    const startMin = clockMinutes(plannedIn);
    const endMin = clockMinutes(plannedOut);
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    if (!place) throw new Error("Choose a location.");
    if (!Number.isFinite(mentorLat) || !Number.isFinite(mentorLng)) throw new Error("Allow location first.");
    if (leaderName.length < 2) throw new Error("Enter the team-leader name.");
    if (!/^[A-Za-z0-9-]{4,20}$/.test(leaderCode)) throw new Error("Enter the team-leader ID.");
    if (!days.includes(day)) throw new Error("Choose the day of this shift.");
    if (startMin == null || endMin == null) throw new Error("Enter check-in and check-out times.");
    if (endMin <= startMin) throw new Error("Check-out has to be later than check-in.");
    const slots = [
      ["09:00", "11:00"],
      ["11:00", "13:00"],
      ["13:00", "15:00"],
      ["15:00", "17:00"],
    ];
    if (!slots.some(([start, end]) => start === plannedIn && end === plannedOut)) {
      throw new Error("Choose a time slot.");
    }
    if (weekNo < 4 || weekNo > 13) throw new Error("Choose a week from W4 to W13.");
    return {
      place,
      radiusM: Number.isFinite(radiusM) ? radiusM : CLASS_RADIUS,
      mentorLat,
      mentorLng,
      mentorAccuracy,
      centerLat: Number(input?.centerLat),
      centerLng: Number(input?.centerLng),
      headForSection: Boolean(input?.headForSection),
      leaderName,
      leaderCode,
      day,
      plannedIn,
      plannedOut,
      weekNo,
    };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || !canWait(profile.role)) throw new Error("Only a team-leader can open the duty session.");
    const here = data.place.id === "here";
    const centerLat = here && Number.isFinite(data.centerLat) ? data.centerLat : data.place.lat;
    const centerLng = here && Number.isFinite(data.centerLng) ? data.centerLng : data.place.lng;
    const distance = haversineMeters(centerLat, centerLng, data.mentorLat, data.mentorLng);
    if (!here && distance > data.radiusM) throw new Error("You have to be inside the area to open duty.");
    const taken = await sql<{ id: string }>`
      select id from class_sessions
      where kind = 'duty' and week_no = ${data.weekNo} and room_label = ${data.day}
        and planned_in = ${data.plannedIn} and planned_out = ${data.plannedOut}
      limit 1
    `;
    if (taken.length) {
      throw new Error(`${data.day} ${data.plannedIn}–${data.plannedOut} in W${data.weekNo} is already created. Choose another time.`);
    }
    const id = crypto.randomUUID();
    const code = joinCode();
    const token = freshToken();
    await sql`
      insert into class_sessions (
        id, mentor_user_id, mentor_name, mentor_code, course_code, title, room_label,
        center_lat, center_lng, radius_m, join_code, qr_token, qr_rotated_at,
        mentor_gps_lat, mentor_gps_lng, mentor_gps_accuracy, planned_in, planned_out, week_no, term, kind, head_section
      ) values (
        ${id}, ${context.userId}, ${data.leaderName}, ${data.leaderCode}, ${"DUTY"}, ${"Team-leader duty"},
        ${data.day}, ${centerLat}, ${centerLng}, ${data.radiusM}, ${code}, ${token}, now(),
        ${data.mentorLat}, ${data.mentorLng}, ${data.mentorAccuracy}, ${data.plannedIn}, ${data.plannedOut}, ${data.weekNo}, ${CURRENT_TERM}, 'duty', ${data.headForSection}
      )
    `;
    const shiftRole = data.headForSection ? "head" : profile.role;
    await sql`
      insert into presence (
        session_id, user_id, role, display_name, student_code, status,
        distance_m, accuracy_m, lat, lng, last_ping_at, checked_in_at, duty
      ) values (
        ${id}, ${context.userId}, ${shiftRole}, ${data.leaderName}, ${data.leaderCode},
        'present', ${distance}, ${data.mentorAccuracy}, ${data.mentorLat}, ${data.mentorLng}, now(), now(), 'waiting'
      )
    `;
    await openDutySpan(sql, id, context.userId, data.leaderName, "waiting");
    await sql`
      update profiles set student_code = ${data.leaderCode}
      where user_id = ${context.userId}
        and (student_code is null or student_code !~ '^[A-Za-z0-9-]{4,20}$')
    `;
    return { joinCode: code };
  });

export const callToTeach = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((code: string) => {
    const clean = (code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) throw new Error("That class code is not valid.");
    return clean;
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || !canTeach(profile.role)) throw new Error("Only staff can leave duty to teach.");
    const found = await sql<SessionRow>`select * from class_sessions where join_code = ${data}`;
    const session = found[0];
    if (!session || session.kind !== "duty" || session.status !== "open") throw new Error("This duty session is not open.");
    return { ok: true as const };
  });

export const returnToDuty = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((code: string) => {
    const clean = (code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) throw new Error("That class code is not valid.");
    return clean;
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || !canWait(profile.role)) throw new Error("Only a team-leader can return to duty.");
    const found = await sql<SessionRow>`select * from class_sessions where join_code = ${data}`;
    const session = found[0];
    if (!session || session.kind !== "duty" || session.status !== "open") throw new Error("This duty session is not open.");
    const teaching = await sql<{ id: string }>`
      select id from class_sessions
      where mentor_user_id = ${context.userId} and status = 'open' and coalesce(kind, 'teach') = 'teach'
      limit 1
    `;
    if (teaching[0]) throw new Error("End the teaching class first. Then you return to waiting.");
    await markBackWaiting(sql, context.userId);
    return { ok: true as const };
  });

export const takeHost = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((code: string) => {
    const clean = (code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) throw new Error("That class code is not valid.");
    return clean;
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || !hasHeadPowers(profile)) throw new Error("Only a head team-leader can take the host.");
    const found = await sql<SessionRow>`select * from class_sessions where join_code = ${data}`;
    const session = found[0];
    if (!session || session.kind !== "duty" || session.status !== "open") throw new Error("This duty session is not open.");
    if (session.mentor_user_id === context.userId) return { ok: true as const };
    const mine = await sql<{ user_id: string }>`
      select user_id from presence where session_id = ${session.id} and user_id = ${context.userId}
    `;
    if (!mine[0]) throw new Error("Join the duty session before taking the host.");
    await sql`
      update class_sessions
      set mentor_user_id = ${context.userId}, mentor_name = ${profile.display_name}
      where id = ${session.id}
    `;
    return { ok: true as const };
  });

export const giveHost = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { code: string; userId: string }) => {
    const code = (input?.code ?? "").trim().toUpperCase();
    const userId = (input?.userId ?? "").trim();
    if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error("That class code is not valid.");
    if (userId.length < 4) throw new Error("Choose a person.");
    return { code, userId };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || !hasHeadPowers(profile)) throw new Error("Only the head can give the host.");
    const found = await sql<SessionRow>`select * from class_sessions where join_code = ${data.code}`;
    const session = found[0];
    if (!session || session.kind !== "duty" || session.status !== "open") throw new Error("This duty session is not open.");
    if (session.mentor_user_id !== context.userId) throw new Error("Only the current host can give the host.");
    const people = await sql<{ user_id: string; role: Role; display_name: string }>`
      select user_id, role, display_name from presence where session_id = ${session.id} and user_id = ${data.userId}
    `;
    const person = people[0];
    if (!person) throw new Error("That person is not in this duty session.");
    if (person.role !== "team-leader" && !isHead(person.role)) {
      throw new Error("Give the host to a team-leader or another head.");
    }
    await sql`
      update class_sessions
      set mentor_user_id = ${person.user_id}, mentor_name = ${person.display_name}
      where id = ${session.id}
    `;
    return { ok: true as const };
  });

export const getHeadShifts = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile) return [];
    await releaseOldHeads(sql);
    const rows = await sql<{
      display_name: string;
      started_at: string | Date;
      ended_at: string | Date | null;
    }>`
      select display_name, started_at, ended_at
      from head_shifts
      where started_at::date = (now() at time zone 'Asia/Bangkok')::date
      order by started_at asc
    `;
    return rows.map((row) => ({
      name: row.display_name,
      startedAt: new Date(row.started_at).toISOString(),
      endedAt: row.ended_at ? new Date(row.ended_at).toISOString() : null,
    }));
  });

export const getMyDay = createServerFn({ method: "GET" })

  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile) return [];
    const rows = await sql<{
      title: string;
      kind: string | null;
      join_code: string;
      status: string;
      duty: string | null;
      checked_in_at: string | Date | null;
      checked_out_at: string | Date | null;
      course_code: string;
    }>`
      select s.title, s.kind, s.join_code, s.status, p.duty, p.checked_in_at, p.checked_out_at, s.course_code
      from presence p
      join class_sessions s on s.id = p.session_id
      where p.user_id = ${context.userId}
        and s.started_at::date = (now() at time zone 'Asia/Bangkok')::date
      order by p.checked_in_at asc nulls last
    `;
    return rows.map((row) => ({
      title: row.title,
      kind: row.kind === "duty" ? "duty" : "teach",
      joinCode: row.join_code,
      open: row.status === "open",
      duty: row.duty,
      courseCode: row.course_code,
      inAt: row.checked_in_at ? new Date(row.checked_in_at).toISOString() : null,
      outAt: row.checked_out_at ? new Date(row.checked_out_at).toISOString() : null,
    }));
  });

export const getClass = createServerFn({ method: "GET" })



  .middleware([authMiddleware])
  .validator((code: string) => {
    const clean = (code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) throw new Error("Enter the 6-character class code.");
    return clean;
  })
  .handler(async ({ context, data }) => loadDetail(context.userId, data));

export const pingClass = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { joinCode: string; lat: number; lng: number; accuracy: number; nudge: boolean }) => {
    const joinCodeValue = (input?.joinCode ?? "").trim().toUpperCase();
    const lat = Number(input?.lat);
    const lng = Number(input?.lng);
    const accuracy = Number(input?.accuracy);
    if (!/^[A-Z0-9]{6}$/.test(joinCodeValue)) throw new Error("That class code is not valid.");
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new Error("The location reading was empty.");
    }
    if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 20000) {
      throw new Error("The location reading was not usable.");
    }
    return { joinCode: joinCodeValue, lat, lng, accuracy, nudge: Boolean(input?.nudge) };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile) throw new Error("Finish your account before checking in.");
    if (profile.role === "student" && profile.origin !== "thai" && profile.origin !== "non-thai") {
      throw new Error("Choose Thai or Non-Thai before this class can take you.");
    }
    const found = await sql<SessionRow>`select * from class_sessions where join_code = ${data.joinCode}`;
    const session = found[0];
    if (!session) throw new Error("No class uses that code.");
    if (session.status !== "open") throw new Error("This class is already closed.");
    const kind = session.kind === "duty" ? "duty" : "teach";
    if (kind === "duty" && profile.role === "student") {
      await sql`
        delete from presence
        where session_id = ${session.id} and user_id = ${context.userId} and role = 'student'
      `;
      throw new Error("Students cannot join a team-leader shift.");
    }
    if (kind === "duty" && !canWait(profile.role)) {
      throw new Error("Only a team-leader or a head can join the duty session.");
    }
    let lat = data.lat;
    let lng = data.lng;
    let nudged = false;
    if (data.nudge && context.userId !== session.mentor_user_id) {
      if (!session.rehearsal) throw new Error("The mentor has not turned on indoor rehearsal.");
      lat = offsetNorth(lat, Number(session.radius_m) + 40);
      nudged = true;
    }
    const distance = haversineMeters(Number(session.center_lat), Number(session.center_lng), lat, lng);
    const already = await sql<{ status: PresenceStatus; duty: string | null; distance_m: number | null }>`
      select status, duty, distance_m from presence where session_id = ${session.id} and user_id = ${context.userId}
    `;
    const lastDistance = num(already[0]?.distance_m);
    const backInside =
      already[0]?.status === "absent" &&
      lastDistance != null &&
      lastDistance <= Number(session.radius_m) &&
      distance <= Number(session.radius_m);
    if (context.userId === session.mentor_user_id && distance > Number(session.radius_m) && data.accuracy <= 100 && already[0]?.duty !== "called" && already[0]?.duty !== "teaching") {
      await closeSession(sql, session, true);
      return loadDetail(context.userId, data.joinCode);
    }
    const comingBack = kind === "duty" && already[0]?.status === "absent" && already[0]?.duty !== "called" && already[0]?.duty !== "teaching";
    const awayTeaching = kind === "duty" && already[0] && (already[0].duty === "called" || already[0].duty === "teaching");
    if (awayTeaching) {
      const openTeach = await sql<{ id: string }>`
        select id from class_sessions
        where mentor_user_id = ${context.userId} and status = 'open' and coalesce(kind, 'teach') = 'teach'
        limit 1
      `;
      if (openTeach.length) {
        await sql`
          update presence
          set duty = 'called', status = 'present', weak_since = null, checked_out_at = null, last_ping_at = now()
          where session_id = ${session.id} and user_id = ${context.userId}
        `;
        return loadDetail(context.userId, data.joinCode);
      }
      await sql`
        update presence
        set duty = 'waiting', status = 'present', weak_since = null, checked_out_at = null, last_ping_at = now()
        where session_id = ${session.id} and user_id = ${context.userId}
      `;
      await openDutySpan(sql, session.id, context.userId, profile.display_name, "waiting");
    }
    const teachingElsewhere = kind === "duty" && already[0]?.duty === "called" && !comingBack;
    if (already[0]?.status === "absent" && !comingBack && !backInside) return loadDetail(context.userId, data.joinCode);
    if (data.accuracy > 100 && already[0]) {
      await sql`
        update presence set last_ping_at = now()
        where session_id = ${session.id} and user_id = ${context.userId}
      `;
      return loadDetail(context.userId, data.joinCode);
    }
    if (data.accuracy > 100) throw new Error("GPS is not clear yet. Wait a moment near a window.");
    const writtenId = shownId(
      profile.student_code,
      context.userId === session.mentor_user_id ? session.mentor_code : null,
    );
    const codeForRow = writtenId === "—" ? null : writtenId;
    await sql`
      insert into presence (
        session_id, user_id, role, display_name, student_code, origin, status,
        distance_m, accuracy_m, lat, lng, nudged, last_ping_at, duty
      ) values (
        ${session.id}, ${context.userId}, ${profile.role}, ${profile.display_name}, ${codeForRow}, ${profile.origin},
        'present', ${distance}, ${data.accuracy}, ${lat}, ${lng}, ${nudged}, now(), ${kind === "duty" ? "waiting" : profile.role === "student" ? null : "teaching"}
      )
      on conflict (session_id, user_id) do update set
        role = case when presence.role = 'head' then 'head' else excluded.role end,
        display_name = excluded.display_name,
        student_code = coalesce(
          case when excluded.student_code ~ '^[A-Za-z0-9-]{4,20}$' then excluded.student_code end,
          case when presence.student_code ~ '^[A-Za-z0-9-]{4,20}$' then presence.student_code end
        ),
        origin = excluded.origin,
        distance_m = excluded.distance_m,
        accuracy_m = excluded.accuracy_m,
        lat = excluded.lat,
        lng = excluded.lng,
        nudged = excluded.nudged,
        last_ping_at = now(),
        duty = case when presence.duty = 'called' or presence.duty = 'teaching' then presence.duty else excluded.duty end
    `;
    if (comingBack || backInside) {
      await sql`
        update presence
        set status = 'present',
            duty = case when ${comingBack} then 'waiting' else duty end,
            checked_out_at = null,
            weak_since = null
        where session_id = ${session.id} and user_id = ${context.userId}
      `;
    }
    if (kind === "duty" && !teachingElsewhere) {
      await openDutySpan(sql, session.id, context.userId, profile.display_name, "waiting");
    }
    return loadDetail(context.userId, data.joinCode);
  });

export const relockClass = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { joinCode: string; lat: number; lng: number; accuracy: number }) => {
    const joinCodeValue = (input?.joinCode ?? "").trim().toUpperCase();
    const lat = Number(input?.lat);
    const lng = Number(input?.lng);
    const accuracy = Number(input?.accuracy);
    if (!/^[A-Z0-9]{6}$/.test(joinCodeValue)) throw new Error("That class code is not valid.");
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("A location is required to move the fence.");
    if (!Number.isFinite(accuracy)) throw new Error("That location reading is not usable.");
    return { joinCode: joinCodeValue, lat, lng, accuracy };
  })
  .handler(async () => {
    throw new Error("This classroom is fixed. The fence cannot be moved.");
  });

export const setRehearsal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { joinCode: string; enabled: boolean }) => {
    const joinCodeValue = (input?.joinCode ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(joinCodeValue)) throw new Error("That class code is not valid.");
    return { joinCode: joinCodeValue, enabled: Boolean(input?.enabled) };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    const found = await sql<SessionRow>`select * from class_sessions where join_code = ${data.joinCode}`;
    const session = found[0];
    if (!session || session.status !== "open") throw new Error("This class is not open.");
    if (!profile || (session.mentor_user_id !== context.userId && !hasHeadPowers(profile))) {
      throw new Error("Only the mentor can turn rehearsal on.");
    }
    await sql`update class_sessions set rehearsal = ${data.enabled} where id = ${session.id}`;
    return loadDetail(context.userId, data.joinCode);
  });

export const endClass = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((joinCodeValue: string) => {
    const clean = (joinCodeValue ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) throw new Error("That class code is not valid.");
    return clean;
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    const found = await sql<SessionRow>`select * from class_sessions where join_code = ${data}`;
    const session = found[0];
    if (!session) throw new Error("No class uses that code.");
    if (!profile || (session.mentor_user_id !== context.userId && !hasHeadPowers(profile))) {
      throw new Error("Only the host or a head can close this class.");
    }
    if (session.status === "open") await closeSession(sql, session);
    const detail = await loadDetail(context.userId, data);
    if (session.kind === "duty") return detail;
    const duty = await sql<{ join_code: string }>`
      select s.join_code
      from presence p
      join class_sessions s on s.id = p.session_id
      where p.user_id = ${context.userId} and s.kind = 'duty' and s.status = 'open'
      limit 1
    `;
    return { ...detail, returnDutyCode: duty[0]?.join_code ?? null };
  });

async function canExport(userId: string, code: string) {
  const { sql, profile } = await requireProfile(userId);
  if (!profile) throw new Error("Finish your account first.");
  const found = await sql<SessionRow>`select * from class_sessions where join_code = ${code}`;
  const session = found[0];
  if (!session) throw new Error("No class uses that code.");
  if (!hasHeadPowers(profile) && session.mentor_user_id !== userId) {
    throw new Error("Only the host or a head can export this class.");
  }
  if (session.status === "open") await refreshOpen(session);
  const people = await sql<PresenceRow>`
    select * from presence where session_id = ${session.id} order by role desc, display_name asc
  `;
  const spans = await sql<{
    display_name: string;
    mark: string;
    started_at: string | Date;
    ended_at: string | Date | null;
    user_id: string;
  }>`
    select user_id, display_name, mark, started_at, ended_at
    from duty_spans
    where session_id = ${session.id}
    order by display_name asc, started_at asc
  `;
  return { session, people, spans };
}

function hoursOf(ms: number) {
  return (Math.max(0, ms) / 3_600_000).toFixed(1);
}

function shownId(code: string | null | undefined, other?: string | null) {
  const ok = (value: string | null | undefined) => {
    const text = (value ?? "").trim();
    return /^[A-Za-z0-9-]{4,20}$/.test(text) ? text : "";
  };
  return ok(code) || ok(other) || "—";
}

function receiptCsv(
  session: SessionRow,
  people: PresenceRow[],
  spans: { user_id: string; display_name: string; mark: string; started_at: string | Date; ended_at: string | Date | null }[] = [],
  dutySection = "",
) {
  const dto = asSession(session);
  const now = Date.now();
  const lines = [
    csvLine(["Date", bkk(dto.startedAt).slice(0, 10)]),
    csvLine(["Class", dto.kind === "duty" ? "Team-leader shift" : dto.courseCode]),
    csvLine(["Day", dto.roomLabel]),
    csvLine(["Time", dto.plannedIn && dto.plannedOut ? `${dto.plannedIn}–${dto.plannedOut}` : ""]),
    csvLine(["Code", dto.joinCode]),
    csvLine(["Host", dto.mentorName]),
    ...(dutySection ? [csvLine(["Duty section", dutySection])] : []),
    "",
  ];
  if (dto.kind === "duty") {
    lines.push(csvLine(["Name", "ID", "Role", "Check in", "Check out", "Hours waiting", "Hours teaching", "Attendance"]));
    const seen = new Set<string>();
    for (const person of people) {
      if (seen.has(person.user_id)) continue;
      seen.add(person.user_id);
      let waiting = 0;
      let teaching = 0;
      for (const span of spans) {
        if (span.user_id !== person.user_id) continue;
        const started = new Date(iso(span.started_at) ?? 0).getTime();
        const ended = span.ended_at ? new Date(iso(span.ended_at) ?? 0).getTime() : now;
        const ms = ended - started;
        if (!Number.isFinite(ms) || ms <= 0) continue;
        if (span.mark === "teaching") teaching += ms;
        else waiting += ms;
      }
      const here = person.status !== "absent";
      lines.push(
        csvLine([
          person.display_name,
          shownId(person.student_code),
          roleLabel(person.role),
          bkk(iso(person.checked_in_at)),
          bkk(iso(person.checked_out_at)),
          hoursOf(waiting),
          hoursOf(teaching),
          here ? "Present" : "Absent",
        ]),
      );
    }
    return lines.join("\n");
  }
  lines.push(csvLine(["Student ID", "Name", "Thai / Non-Thai", "Check in", "Check out", "Hours in class", "Attendance"]));
  for (const person of people.filter((row) => row.role === "student" || row.duty === "teaching")) {
    const arrived = iso(person.checked_in_at);
    const left = iso(person.checked_out_at);
    const stay = arrived && left ? new Date(left).getTime() - new Date(arrived).getTime() : 0;
    lines.push(
      csvLine([
        shownId(person.student_code, person.user_id === session.mentor_user_id ? session.mentor_code : null),
        person.display_name,
        person.origin === "thai" ? "Thai" : person.origin === "non-thai" ? "Non-Thai" : "",
        bkk(arrived),
        bkk(left),
        hoursOf(stay),
        person.status === "absent" ? "Absent" : "Present",
      ]),
    );
  }
  return lines.join("\n");
}

export const exportClass = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((code: string) => {
    const clean = (code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) throw new Error("Enter the 6-character class code.");
    return clean;
  })
  .handler(async ({ context, data }) => {
    const { session, people, spans } = await canExport(context.userId, data);
    const sql = await sqlClient();
    const linked = session.duty_session_id
      ? await sql<{ mentor_name: string; started_at: string | Date; join_code: string }>`
          select mentor_name, started_at, join_code from class_sessions where id = ${session.duty_session_id} limit 1
        `
      : [];
    const dutySection = [
      linked[0]
        ? dutySectionLabel(linked[0].mentor_name, linked[0].started_at, linked[0].join_code)
        : session.kind === "duty"
          ? dutySectionLabel(session.mentor_name, session.started_at, session.join_code)
          : "",
    ].filter(Boolean).join(" · ");
    return {
      filename: `${session.course_code}-attendance.csv`,
      csv: receiptCsv(session, people, spans, dutySection),
    };
  });

export type AttendanceRow = {
  joinCode: string;
  courseCode: string;
  title: string;
  roomLabel: string;
  sessionStatus: "open" | "ended";
  startedAt: string;
  displayName: string;
  studentCode: string | null;
  status: PresenceStatus;
  distanceM: number | null;
};

export const listAttendance = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<AttendanceRow[]> => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile) return [];
    const rows = await sql<{
      join_code: string;
      course_code: string;
      title: string;
      room_label: string;
      session_status: "open" | "ended";
      started_at: string | Date;
      display_name: string;
      student_code: string | null;
      status: PresenceStatus;
      distance_m: number | null;
      user_id: string;
      mentor_user_id: string;
    }>`
      select s.join_code, s.course_code, s.title, s.room_label, s.status as session_status,
             s.started_at, s.mentor_user_id, p.display_name, p.student_code, p.status, p.distance_m, p.user_id
      from presence p
      join class_sessions s on s.id = p.session_id
      order by s.started_at desc, p.joined_at asc
      limit 200
    `;
    const visible = rows.filter((row) => {
      if (hasHeadPowers(profile)) return true;
      if (profile.role === "mentor") return row.mentor_user_id === context.userId;
      return row.user_id === context.userId;
    });
    return visible.map((row) => ({
      joinCode: row.join_code,
      courseCode: row.course_code,
      title: row.title,
      roomLabel: row.room_label,
      sessionStatus: row.session_status,
      startedAt: iso(row.started_at) ?? new Date().toISOString(),
      displayName: row.display_name,
      studentCode: row.student_code,
      status: row.session_status === "ended" && row.status !== "present" ? "absent" : row.status,
      distanceM: num(row.distance_m),
    }));
  });

export const getBook = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<BookSheet[]> => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || (profile.role !== "mentor" && !hasHeadPowers(profile))) {
      throw new Error("Only a mentor or a team-leader can open the attendance book.");
    }
    const visits = await sql<{
      course_code: string;
      week_no: number | null;
      session_status: "open" | "ended";
      mentor_code: string | null;
      role: Role;
      display_name: string;
      student_code: string | null;
      origin: string | null;
      status: PresenceStatus;
      user_id: string;
    }>`
      select s.course_code, s.week_no, s.status as session_status, s.mentor_code,
             p.role, p.display_name, p.student_code, p.origin, p.status, p.user_id
      from presence p
      join class_sessions s on s.id = p.session_id
    `;
    type Bucket = { id: string; name: string; origin: Origin | null; marks: Map<number, 0 | 1> };
    const courses = new Map<string, Map<string, Bucket>>();
    const held = new Map<string, Set<number>>();
    const hold = (sheet: string, week: number) => {
      const set = held.get(sheet) ?? new Set<number>();
      set.add(week);
      held.set(sheet, set);
    };
    const put = (map: Map<string, Bucket>, id: string, name: string, origin: Origin | null, week: number, mark: 0 | 1) => {
      const row = map.get(id) ?? { id, name, origin, marks: new Map<number, 0 | 1>() };
      row.name = name || row.name;
      if (origin) row.origin = origin;
      row.marks.set(week, row.marks.get(week) === 1 || mark === 1 ? 1 : 0);
      map.set(id, row);
    };
    for (const visit of visits) {
      if (visit.role !== "student" || !isGlccClass(visit.course_code)) continue;
      const week = visit.week_no == null ? null : Number(visit.week_no);
      if (week == null || !isWeek(week)) continue;
      const origin = visit.origin === "thai" || visit.origin === "non-thai" ? visit.origin : null;
      const mark: 0 | 1 = visit.status === "present" || (visit.session_status === "open" && visit.status === "weak") ? 1 : 0;
      const people = courses.get(visit.course_code) ?? new Map<string, Bucket>();
      put(people, visit.student_code || visit.user_id, visit.display_name, origin, week, mark);
      courses.set(visit.course_code, people);
      hold(visit.course_code, week);
    }
    const rowsOf = (map: Map<string, Bucket>, sheet: string): BookRow[] =>
      [...map.values()]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((row) => {
          const weeks = WEEKS.map((item) => {
            if (row.marks.has(item)) return row.marks.get(item) ?? 0;
            return held.get(sheet)?.has(item) ? 0 : null;
          });
          return { id: row.id, name: row.name, origin: row.origin, weeks, total: weeks.reduce<number>((sum, cell) => sum + (cell ?? 0), 0) };
        });
    return COURSE_SHEETS.map((name) => ({ id: name, title: name, rows: rowsOf(courses.get(name) ?? new Map(), name) }));
  });

export type WeekRole = "student" | "mentor";

export type WeekRow = {
  studentId: string;
  name: string;
  origin: Origin | null;
  courseCode: string;
  role: string;
  checkedIn: string;
  checkedOut: string;
  status: "Present" | "Absent";
  unique: boolean;
};

function roleName(role: Role) {
  if (role === "mentor") return "Mentor";
  if (role === "admin") return "Team-leader";
  return "Student";
}

export const getWeekFile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: { week: number; role: WeekRole }) => {
    const week = Math.round(Number(input?.week));
    const role = input?.role === "mentor" ? "mentor" : input?.role === "student" ? "student" : "";
    if (!isWeek(week)) throw new Error("Choose a week from W4 to W13.");
    if (!role) throw new Error("Choose student or mentor.");
    return { week, role };
  })
  .handler(async ({ context, data }) => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || (profile.role !== "mentor" && !hasHeadPowers(profile))) {
      throw new Error("Only a mentor or a team-leader can export a week.");
    }
    const { week, role } = data;
    const visits = await sql<{
      course_code: string;
      session_status: "open" | "ended";
      mentor_code: string | null;
      role: Role;
      display_name: string;
      student_code: string | null;
      origin: string | null;
      status: PresenceStatus;
      checked_in_at: string | Date | null;
      checked_out_at: string | Date | null;
      user_id: string;
    }>`
      select s.course_code, s.status as session_status, s.mentor_code,
             p.role, p.display_name, p.student_code, p.origin, p.status,
             p.checked_in_at, p.checked_out_at, p.user_id
      from presence p
      join class_sessions s on s.id = p.session_id
      where s.week_no = ${week} and p.role = ${role}
      order by s.course_code asc, p.checked_in_at asc
    `;
    const rows: WeekRow[] = visits.map((visit) => {
      const origin = visit.origin === "thai" || visit.origin === "non-thai" ? visit.origin : null;
      const present = visit.status === "present" || (visit.session_status === "open" && visit.status === "weak");
      const studentId = shownId(
        visit.student_code,
        visit.role === "mentor" ? visit.mentor_code : null,
      );
      return {
        studentId,
        name: visit.display_name,
        origin,
        courseCode: visit.course_code,
        role: roleName(visit.role),
        checkedIn: bkk(iso(visit.checked_in_at)),
        checkedOut: bkk(iso(visit.checked_out_at)),
        status: present ? "Present" : "Absent",
        unique: visit.role === "student" && present,
      };
    });
    const visitors = [...new Set(rows.filter((row) => row.unique).map((row) => row.studentId))];
    const header =
      role === "student"
        ? ["Student ID", "Name", "Thai / Non-Thai", "Course", "Check-in (Bangkok)", "Check-out (Bangkok)", "Status", "Unique"]
        : ["Mentor ID", "Name", "Course", "Check-in (Bangkok)", "Check-out (Bangkok)", "Status"];
    const lines = [
      csvLine(["Week", `W${week}`]),
      csvLine(["Role", role === "student" ? "Student" : "Mentor"]),
      csvLine(header),
      ...rows.map((row) =>
        role === "student"
          ? csvLine([
              row.studentId,
              row.name,
              originLabel(row.origin),
              row.courseCode,
              row.checkedIn,
              row.checkedOut,
              row.status,
              row.unique ? "Yes" : "",
            ])
          : csvLine([row.studentId, row.name, row.courseCode, row.checkedIn, row.checkedOut, row.status]),
      ),
    ];
    if (role === "student") {
      lines.push("", "Unique students");
      lines.push(...visitors.map((id) => csvLine([id])));
    }
    return { filename: `W${week}-${role}s.csv`, csv: lines.join("\n"), rows, visitors };
  });

export type DashVisit = {
  id: string;
  name: string;
  origin: Origin | null;
  role: Role;
  courseCode: string;
  week: number;
  term: string;
  status: "Present" | "Absent";
  record: string;
  dutySection: string;
  checkedIn: string;
  checkedOut: string;
};

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<DashVisit[]> => {
    const { sql, profile } = await requireProfile(context.userId);
    if (!profile || !hasHeadPowers(profile)) throw new Error("This dashboard is for the admin.");
    const visits = await sql<{
      course_code: string;
      week_no: number | null;
      term: string | null;
      session_status: "open" | "ended";
      kind: string | null;
      role: Role;
      display_name: string;
      student_code: string | null;
      origin: string | null;
      status: PresenceStatus;
      duty: string | null;
      checked_in_at: string | Date | null;
      checked_out_at: string | Date | null;
      user_id: string;
      duty_host: string | null;
      duty_started: string | Date | null;
      duty_code: string | null;
      head_section: boolean | null;
      mentor_code: string | null;
      mentor_user_id: string;
    }>`
      select s.course_code, s.week_no, s.term, s.status as session_status, s.kind,
             p.role, p.display_name, p.student_code, p.origin, p.status, p.duty,
             p.checked_in_at, p.checked_out_at, p.user_id,
             duty.mentor_name as duty_host, duty.started_at as duty_started, duty.join_code as duty_code,
             s.head_section, s.mentor_code, s.mentor_user_id
      from presence p
      join class_sessions s on s.id = p.session_id
      left join class_sessions duty on duty.id = s.duty_session_id
      where s.week_no is not null and coalesce(s.kind, 'teach') <> 'duty'
      order by s.week_no asc, s.course_code asc, p.role desc, p.display_name asc
    `;
    const classes = visits.flatMap((visit) => {
      const week = visit.week_no == null ? null : Number(visit.week_no);
      if (week == null || !isWeek(week) || !isGlccClass(visit.course_code)) return [];
      const present = visit.status === "present" || (visit.session_status === "open" && visit.status === "weak");
      const origin: Origin | null = visit.origin === "thai" || visit.origin === "non-thai" ? visit.origin : null;
      const record =
        visit.role === "student"
          ? present ? "Present" : "Absent"
          : visit.role === "mentor"
            ? "Mentor"
            : "Team-leader";
      return [{
        id: shownId(visit.student_code, visit.user_id === visit.mentor_user_id ? visit.mentor_code : null),
        name: visit.display_name,
        origin,
        role: visit.role,
        courseCode: visit.course_code,
        week,
        term: visit.term || CURRENT_TERM,
        status: present ? "Present" as const : "Absent" as const,
        record,
        dutySection: dutySectionLabel(visit.duty_host, visit.duty_started, visit.duty_code),
        checkedIn: bkk(iso(visit.checked_in_at)),
        checkedOut: bkk(iso(visit.checked_out_at)),
      }];
    });
    const spans = await sql<{
      week_no: number | null;
      term: string | null;
      display_name: string;
      mark: string;
      started_at: string | Date;
      ended_at: string | Date | null;
      user_id: string;
      role: Role | null;
      student_code: string | null;
      duty_host: string;
      duty_started: string | Date;
      duty_code: string;
      head_section: boolean | null;
      host_id: string;
    }>`
      select s.week_no, s.term, d.display_name, d.mark, d.started_at, d.ended_at, d.user_id,
             p.role, p.student_code, s.mentor_name as duty_host, s.started_at as duty_started, s.join_code as duty_code,
             s.head_section, s.mentor_user_id as host_id
      from duty_spans d
      join class_sessions s on s.id = d.session_id
      left join presence p on p.session_id = d.session_id and p.user_id = d.user_id
      where s.kind = 'duty'
      order by d.started_at asc
    `;
    const grouped = new Map<string, {
      id: string;
      name: string;
      role: Role;
      week: number;
      term: string;
      dutySection: string;
      waitMs: number;
      teachMs: number;
      start: number;
      end: number;
    }>();
    for (const span of spans) {
      const week = span.week_no == null ? null : Number(span.week_no);
      if (week == null || !isWeek(week)) continue;
      const key = `${span.duty_code}:${span.user_id}`;
      const started = new Date(iso(span.started_at) ?? 0).getTime();
      const ended = span.ended_at ? new Date(iso(span.ended_at) ?? 0).getTime() : Date.now();
      const ms = Number.isFinite(ended - started) ? Math.max(0, ended - started) : 0;
      const stored = span.role === "mentor" || span.role === "student" || span.role === "admin" || span.role === "head" || span.role === "team-leader" ? span.role : "team-leader";
      const role = span.head_section && span.user_id === span.host_id ? "head" : stored;
      const current = grouped.get(key) ?? {
        id: shownId(span.student_code),
        name: span.display_name,
        role,
        week,
        term: span.term || CURRENT_TERM,
        dutySection: dutySectionLabel(span.duty_host, span.duty_started, span.duty_code),
        waitMs: 0,
        teachMs: 0,
        start: started,
        end: ended,
      };
      if (span.mark === "teaching") current.teachMs += ms;
      else current.waitMs += ms;
      current.start = Math.min(current.start, started);
      current.end = Math.max(current.end, ended);
      grouped.set(key, current);
    }
    const duty = [...grouped.values()].map((row) => ({
      id: row.id,
      name: row.name,
      origin: null,
      role: row.role,
      courseCode: "DUTY",
      week: row.week,
      term: row.term,
      status: "Present" as const,
      record: `${hoursOf(row.waitMs)} h waiting · ${hoursOf(row.teachMs)} h teaching`,
      dutySection: row.dutySection,
      checkedIn: bkk(new Date(row.start).toISOString()),
      checkedOut: bkk(new Date(row.end).toISOString()),
    }));
    return [...classes, ...duty];
  });



