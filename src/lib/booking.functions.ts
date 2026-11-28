import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { CURRENT_TERM, isGlccClass, isWeek } from "@/lib/book";
import { CLASS_RADIUS, placeById, type PlaceId } from "@/lib/geo";
import { clockMinutes, haversineMeters, originLabel, type Origin, type Role } from "@/lib/rules";

type ProfileRow = {
  user_id: string;
  role: Role;
  display_name: string;
  student_code: string | null;
  origin: Origin | null;
};

export type SlotDTO = {
  id: string;
  courseCode: string;
  weekNo: number;
  term: string;
  date: string;
  start: string;
  end: string;
  table: string;
  seats: number;
  taken: number;
  mentorName: string;
  teacherName: string | null;
  teaching: boolean;
  mine: boolean;
  booked: boolean;
  joinCode: string | null;
  names: string[];
};

export type LiveClass = {
  courseCode: string;
  joinCode: string;
  room: string;
  weekNo: number | null;
};

export type BoardDTO = {
  slots: SlotDTO[];
  live: LiveClass[];
};

async function db() {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const profileOf = async (userId: string) => {
    const rows = await sql<ProfileRow>`select user_id, role, display_name, student_code, origin from profiles where user_id = ${userId}`;
    return rows[0] ?? null;
  };
  return { sql, profileOf };
}

function clip(value: string, max: number) {
  return value.trim().slice(0, max);
}

export const listSlots = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<BoardDTO> => {
    const { sql, profileOf } = await db();
    const profile = await profileOf(context.userId);
    if (!profile) throw new Error("Finish your account first.");
    const slots = await sql<{
      id: string;
      mentor_name: string;
      teacher_user_id: string | null;
      teacher_name: string | null;
      course_code: string;
      week_no: number;
      term: string;
      slot_date: string;
      start_time: string;
      end_time: string;
      table_label: string;
      seats: number;
      join_code: string | null;
    }>`
      select s.id, s.mentor_name, s.teacher_user_id, s.teacher_name, s.course_code, s.week_no, s.term,
             s.slot_date::text as slot_date, s.start_time, s.end_time, s.table_label, s.seats,
             c.join_code
      from booking_slots s
      left join class_sessions c on c.id = s.session_id
      where s.term = ${CURRENT_TERM}
      order by s.week_no asc, s.start_time asc
    `;
    const booked = await sql<{ slot_id: string; user_id: string; display_name: string }>`
      select slot_id, user_id, display_name from bookings where status = 'booked'
    `;
    const liveRows = await sql<{ course_code: string; join_code: string; room_label: string; week_no: number | null }>`
      select course_code, join_code, room_label, week_no
      from class_sessions
      where status = 'open'
      order by started_at desc
    `;
    return {
      slots: slots.map((slot) => {
        const people = booked.filter((row) => row.slot_id === slot.id);
        return {
          id: slot.id,
          courseCode: slot.course_code,
          weekNo: Number(slot.week_no),
          term: slot.term,
          date: String(slot.slot_date).slice(0, 10),
          start: slot.start_time.slice(0, 5),
          end: slot.end_time.slice(0, 5),
          table: slot.table_label,
          seats: 6,
          taken: people.length,
          mentorName: slot.mentor_name,
          teacherName: slot.teacher_name,
          teaching: slot.teacher_user_id === context.userId,
          mine: people.some((row) => row.user_id === context.userId),
          booked: people.some((row) => row.user_id === context.userId),
          joinCode: slot.join_code,
          names: people.map((row) => row.display_name),
        };
      }),
      live: liveRows.map((row) => ({
        courseCode: row.course_code,
        joinCode: row.join_code,
        room: row.room_label,
        weekNo: row.week_no == null ? null : Number(row.week_no),
      })),
    };
  });

export const openSlot = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    courseCode: string;
    weekNo: number;
    date: string;
    start: string;
    end: string;
    table: string;
    mentorName: string;
    mentorCode?: string;
  }) => {
    const courseCode = clip(input?.courseCode ?? "", 40);
    const weekNo = Math.round(Number(input?.weekNo));
    const date = (input?.date ?? "").trim();
    const start = (input?.start ?? "").trim();
    const end = (input?.end ?? "").trim();
    const table = clip(input?.table ?? "", 40);
    const mentorName = clip(input?.mentorName ?? "", 80);
    const mentorCode = clip(input?.mentorCode ?? "", 20) || "GLCC";
    const startMin = clockMinutes(start);
    const endMin = clockMinutes(end);
    if (!isGlccClass(courseCode)) throw new Error("Choose a class from the attendance book.");
    if (!isWeek(weekNo)) throw new Error("Choose a week from W4 to W13.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Choose the date.");
    if (startMin == null || endMin == null || endMin <= startMin) throw new Error("End time has to be later than the start.");
    if (table.length < 1) throw new Error("Enter the table.");
    if (mentorName.length < 2) throw new Error("Enter the mentor name and ID.");
    return { courseCode, weekNo, date, start, end, table, seats: 6, mentorName, mentorCode };
  })
  .handler(async ({ context, data }) => {
    const { sql, profileOf } = await db();
    const profile = await profileOf(context.userId);
    throw new Error("Booking is turned off.");
    const id = crypto.randomUUID();
    await sql`
      insert into booking_slots (
        id, mentor_user_id, mentor_name, mentor_code, course_code, week_no, term,
        slot_date, start_time, end_time, table_label, seats
      ) values (
        ${id}, ${context.userId}, ${data.mentorName}, ${data.mentorCode}, ${data.courseCode}, ${data.weekNo}, ${CURRENT_TERM},
        ${data.date}, ${data.start}, ${data.end}, ${data.table}, ${data.seats}
      )
    `;
    return { id };
  });

export const bookSlot = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((slotId: string) => {
    const id = (slotId ?? "").trim();
    if (id.length < 4) throw new Error("Choose a slot.");
    return id;
  })
  .handler(async ({ context, data }) => {
    const { sql, profileOf } = await db();
    const profile = await profileOf(context.userId);
    throw new Error("Booking is turned off.");
    if (!profile.student_code) throw new Error("Add your student ID first.");
    if (!profile.origin) throw new Error("Choose Thai or Non-Thai on your account before booking.");
    const slots = await sql<{ id: string; week_no: number; seats: number; session_id: string | null }>`
      select id, week_no, seats, session_id from booking_slots where id = ${data} and term = ${CURRENT_TERM}
    `;
    const slot = slots[0];
    if (!slot) throw new Error("That slot is not open.");
    if (slot.session_id) throw new Error("This class has already started. Join it with the class code.");
    const mine = await sql<{ id: string }>`
      select b.id
      from bookings b
      join booking_slots s on s.id = b.slot_id
      where b.user_id = ${context.userId} and b.status = 'booked' and s.week_no = ${slot.week_no} and s.term = ${CURRENT_TERM}
    `;
    if (mine.length) throw new Error("You already have a seat this week. Cancel it before booking another.");
    const taken = await sql<{ n: number }>`
      select count(*)::int as n from bookings where slot_id = ${slot.id} and status = 'booked'
    `;
    if (Number(taken[0]?.n ?? 0) >= 6) throw new Error("This section is full. All 6 seats are taken.");
    const existing = await sql<{ id: string; status: string }>`
      select id, status from bookings where slot_id = ${slot.id} and user_id = ${context.userId}
    `;
    if (existing[0]?.status === "booked") return { ok: true };
    if (existing[0]) {
      await sql`
        update bookings
        set status = 'booked', display_name = ${profile.display_name}, student_code = ${profile.student_code}, origin = ${profile.origin}
        where id = ${existing[0].id}
      `;
    } else {
      await sql`
        insert into bookings (id, slot_id, user_id, student_code, display_name, origin, status)
        values (${crypto.randomUUID()}, ${slot.id}, ${context.userId}, ${profile.student_code}, ${profile.display_name}, ${profile.origin}, 'booked')
      `;
    }
    const after = await sql<{ n: number }>`
      select count(*)::int as n from bookings where slot_id = ${slot.id} and status = 'booked'
    `;
    if (Number(after[0]?.n ?? 0) > 6) {
      await sql`update bookings set status = 'cancelled' where slot_id = ${slot.id} and user_id = ${context.userId}`;
      throw new Error("This section is full. All 6 seats are taken.");
    }
    return { ok: true };
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((slotId: string) => {
    const id = (slotId ?? "").trim();
    if (id.length < 4) throw new Error("Choose a slot.");
    return id;
  })
  .handler(async ({ context, data }) => {
    const { sql, profileOf } = await db();
    const profile = await profileOf(context.userId);
    throw new Error("Booking is turned off.");
    const slots = await sql<{ session_id: string | null }>`select session_id from booking_slots where id = ${data}`;
    if (slots[0]?.session_id) throw new Error("This class has already started, so the booking stays.");
    await sql`
      update bookings set status = 'cancelled'
      where slot_id = ${data} and user_id = ${context.userId} and status = 'booked'
    `;
    return { ok: true };
  });

export const chooseSection = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { slotId: string; take: boolean }) => {
    const slotId = (input?.slotId ?? "").trim();
    if (slotId.length < 4) throw new Error("Choose a section.");
    return { slotId, take: Boolean(input?.take) };
  })
  .handler(async ({ context, data }) => {
    const { sql, profileOf } = await db();
    const profile = await profileOf(context.userId);
    throw new Error("Booking is turned off.");
    const slots = await sql<{ teacher_user_id: string | null }>`
      select teacher_user_id from booking_slots where id = ${data.slotId}
    `;
    const slot = slots[0];
    if (!slot) throw new Error("That section is not on the semester board.");
    if (data.take) {
      if (slot.teacher_user_id && slot.teacher_user_id !== context.userId) {
        throw new Error("Another mentor already teaches this section.");
      }
      await sql`
        update booking_slots set teacher_user_id = ${context.userId}, teacher_name = ${profile.display_name}
        where id = ${data.slotId}
      `;
    } else if (slot.teacher_user_id === context.userId) {
      await sql`update booking_slots set teacher_user_id = null, teacher_name = null where id = ${data.slotId}`;
    }
    return { ok: true };
  });

export const startSlot = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { slotId: string; place: PlaceId; mentorLat: number; mentorLng: number; mentorAccuracy: number }) => {
    const slotId = (input?.slotId ?? "").trim();
    const place = placeById(String(input?.place ?? ""));
    const mentorLat = Number(input?.mentorLat);
    const mentorLng = Number(input?.mentorLng);
    const mentorAccuracy = Number(input?.mentorAccuracy);
    if (slotId.length < 4) throw new Error("Choose a slot.");
    if (!place) throw new Error("Choose Rangsit University B7 or the home demo.");
    if (!Number.isFinite(mentorLat) || !Number.isFinite(mentorLng)) throw new Error("The mentor GPS was not caught. Try again.");
    return { slotId, place, mentorLat, mentorLng, mentorAccuracy };
  })
  .handler(async ({ context, data }) => {
    const { sql, profileOf } = await db();
    const profile = await profileOf(context.userId);
    throw new Error("Booking is turned off.");
    const slots = await sql<{
      id: string;
      mentor_name: string;
      mentor_code: string;
      course_code: string;
      week_no: number;
      start_time: string;
      end_time: string;
      table_label: string;
      session_id: string | null;
    }>`
      select id, mentor_name, mentor_code, course_code, week_no, start_time, end_time, table_label, session_id
      from booking_slots where id = ${data.slotId}
    `;
    const slot = slots[0];
    if (!slot) throw new Error("That slot is not open.");
    if (slot.session_id) throw new Error("This class is already open.");
    const distance = haversineMeters(data.place.lat, data.place.lng, data.mentorLat, data.mentorLng);
    if (distance > CLASS_RADIUS) throw new Error(`You have to be inside ${data.place.label} before this class can start.`);
    const id = crypto.randomUUID();
    const joinCode = Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    await sql`
      insert into class_sessions (
        id, mentor_user_id, mentor_name, mentor_code, course_code, title, room_label,
        center_lat, center_lng, radius_m, join_code, qr_token, qr_rotated_at,
        mentor_gps_lat, mentor_gps_lng, mentor_gps_accuracy, planned_in, planned_out, week_no, term
      ) values (
        ${id}, ${context.userId}, ${profile.display_name}, ${profile.student_code || slot.mentor_code}, ${slot.course_code}, ${slot.course_code},
        ${slot.table_label}, ${data.place.lat}, ${data.place.lng}, ${CLASS_RADIUS}, ${joinCode}, ${token}, now(),
        ${data.mentorLat}, ${data.mentorLng}, ${data.mentorAccuracy}, ${slot.start_time.slice(0, 5)}, ${slot.end_time.slice(0, 5)},
        ${slot.week_no}, ${CURRENT_TERM}
      )
    `;
    await sql`
      insert into presence (
        session_id, user_id, role, display_name, student_code, status,
        distance_m, accuracy_m, lat, lng, last_ping_at, checked_in_at
      ) values (
        ${id}, ${context.userId}, ${profile.role}, ${profile.display_name}, ${profile.student_code},
        'present', ${distance}, ${data.mentorAccuracy}, ${data.mentorLat}, ${data.mentorLng}, now(), now()
      )
    `;
    await sql`update booking_slots set session_id = ${id} where id = ${slot.id}`;
    return { joinCode };
  });

function csvCell(value: string | number) {
  const raw = String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const exportBookings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { sql, profileOf } = await db();
    const profile = await profileOf(context.userId);
    throw new Error("Booking is turned off.");
    const rows = await sql<{
      course_code: string;
      week_no: number;
      slot_date: string;
      start_time: string;
      end_time: string;
      table_label: string;
      student_code: string;
      display_name: string;
      origin: string | null;
      session_status: "open" | "ended" | null;
      presence_status: string | null;
    }>`
      select s.course_code, s.week_no, s.slot_date::text as slot_date, s.start_time, s.end_time, s.table_label,
             b.student_code, b.display_name, b.origin, c.status as session_status, p.status as presence_status
      from bookings b
      join booking_slots s on s.id = b.slot_id
      left join class_sessions c on c.id = s.session_id
      left join presence p on p.session_id = s.session_id and p.user_id = b.user_id
      where b.status = 'booked' and s.term = ${CURRENT_TERM}
      order by s.slot_date asc, s.start_time asc, b.display_name asc
    `;
    const lines = [
      ["Course", "Week", "Date", "Time", "Table", "Student ID", "Name", "Thai / Non-Thai", "Result"].map(csvCell).join(","),
    ];
    for (const row of rows) {
      let result = "Booked, class not started";
      if (row.session_status && !row.presence_status) result = "Booked, not inside";
      else if (row.presence_status === "present") result = "Inside";
      else if (row.presence_status === "weak") result = "Weak connection";
      else if (row.presence_status === "absent") result = "Absent";
      lines.push(
        [
          row.course_code,
          `W${row.week_no}`,
          String(row.slot_date).slice(0, 10),
          `${row.start_time.slice(0, 5)}–${row.end_time.slice(0, 5)}`,
          row.table_label,
          row.student_code,
          row.display_name,
          (row.origin === "thai" ? "Thai" : row.origin === "non-thai" ? "Non-Thai" : ""),
          result,
        ]
          .map(csvCell)
          .join(","),
      );
    }
    return { filename: `${CURRENT_TERM}-bookings.csv`, csv: lines.join("\n") };
  });
