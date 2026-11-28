import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { GhostButton, Note, Shell } from "@/components/shell";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { COURSE_SHEETS, WEEKS } from "@/lib/book";
import { getDashboard, getHeadShifts, getProfile, type DashVisit, type ProfileDTO } from "@/lib/presence.functions";
import { hasHeadPowers, originLabel, type Role } from "@/lib/rules";

export const Route = createFileRoute("/book")({ component: BookPage });

const ROLES: Role[] = ["student", "mentor", "admin"];

function roleLabel(role: Role) {
  if (role === "mentor") return "Mentor";
  if (role === "head") return "Head team-leader";
  if (role === "admin" || role === "team-leader") return "Team-leader";
  return "Student";
}

function clockOnly(value: string) {
  if (!value) return "—";
  const part = value.split(", ")[1] ?? value;
  return part.slice(0, 5);
}

function hoursParts(record: string) {
  return {
    waiting: record.match(/([\d.]+) h waiting/)?.[1] ?? "0.0",
    teaching: record.match(/([\d.]+) h teaching/)?.[1] ?? "0.0",
  };
}

function Mark({ status }: { status: string }) {
  const present = status === "Present";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${present ? "bg-sage-soft text-sage" : "bg-rust-soft text-rust"}`}>
      {status}
    </span>
  );
}

function csvCell(value: string | number) {
  const raw = String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csvLine(values: Array<string | number>) {
  return values.map(csvCell).join(",");
}

function download(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className={`flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${checked ? "border-brand bg-paper font-medium text-ink" : "border-line bg-panel text-ink-soft"}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function staffPicked(role: Role, picked: Role[]) {
  if (role === "student") return picked.includes("student");
  if (role === "mentor") return picked.includes("mentor");
  return picked.includes("admin");
}

function counts(rows: DashVisit[]) {
  const seen = { student: new Set<string>(), mentor: new Set<string>(), admin: new Set<string>() };
  for (const row of rows) {
    const key = row.role === "team-leader" || row.role === "head" || row.role === "admin" ? "admin" : row.role === "mentor" ? "mentor" : "student";
    seen[key].add(row.id);
  }
  return { student: seen.student.size, mentor: seen.mentor.size, admin: seen.admin.size };
}

function originCounts(rows: DashVisit[]) {
  const thai = new Set<string>();
  const nonThai = new Set<string>();
  for (const row of rows) {
    if (row.role !== "student") continue;
    if (row.origin === "thai") thai.add(row.id);
    if (row.origin === "non-thai") nonThai.add(row.id);
  }
  return { thai: thai.size, nonThai: nonThai.size };
}

function visitMarks(rows: DashVisit[]) {
  let present = 0;
  let absent = 0;
  for (const row of rows) {
    if (row.role !== "student") continue;
    if (row.status === "Present") present += 1;
    else absent += 1;
  }
  const total = present + absent;
  return { present, absent, rate: total ? Math.round((100 * present) / total) : 0 };
}

function termRank(term: string) {
  const [semester, year] = term.split("/");
  return Number(year) * 10 + Number(semester);
}

type UniqueStudent = { id: string; name: string; origin: DashVisit["origin"] };

function uniqueStudents(rows: DashVisit[]) {
  const people = new Map<string, UniqueStudent>();
  for (const row of rows) {
    if (row.role !== "student" || row.status !== "Present") continue;
    if (!people.has(row.id)) people.set(row.id, { id: row.id, name: row.name, origin: row.origin });
  }
  return people;
}

function People({ title, rows }: { title: string; rows: UniqueStudent[] }) {
  const shown = rows.slice(0, 6);
  return (
    <article className="rounded-2xl border border-line bg-panel p-4">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-2 space-y-1 text-sm text-ink-soft">
        {shown.length === 0 ? <li>None</li> : shown.map((person) => (
          <li key={person.id}>{person.name} · {person.id} · {originLabel(person.origin) || "—"}</li>
        ))}
        {rows.length > shown.length ? <li className="text-muted">and {rows.length - shown.length} more in the export</li> : null}
      </ul>
    </article>
  );
}

function BookPage() {
  const { user, isPending } = useCurrentUserState();
  const [profile, setProfile] = useState<ProfileDTO | null | undefined>(undefined);
  const [heads, setHeads] = useState<Awaited<ReturnType<typeof getHeadShifts>>>([]);
  const [visits, setVisits] = useState<DashVisit[]>([]);
  const [classes, setClasses] = useState<string[]>([...COURSE_SHEETS]);
  const [classWeeks, setClassWeeks] = useState<number[]>([13]);
  const [roles, setRoles] = useState<Role[]>([...ROLES]);
  const [weekWeeks, setWeekWeeks] = useState<number[]>([13]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let stop = false;
    void getProfile()
      .then(async (next) => {
        if (stop) return;
        setProfile(next);
        if (!next || !hasHeadPowers(next)) return;
        const [rows, shifts] = await Promise.all([getDashboard(), getHeadShifts()]);
        if (!stop) {
          setVisits(rows);
          setHeads(shifts ?? []);
        }
      })
      .catch((err: unknown) => {
        if (!stop) setError(err instanceof Error ? err.message : "Could not open the dashboard.");
      });
    return () => {
      stop = true;
    };
  }, [user]);

  const terms = [...new Set(visits.map((row) => row.term))].sort((a, b) => termRank(a) - termRank(b));
  const thisTerm = terms.at(-1) ?? "1/2026";
  const pastTerm = terms.length > 1 ? terms[terms.length - 2] : null;
  const currentVisits = useMemo(() => visits.filter((row) => row.term === thisTerm), [visits, thisTerm]);
  const needle = query.trim().toLowerCase();
  const hit = (row: DashVisit) => !needle || `${row.name} ${row.id} ${row.courseCode}`.toLowerCase().includes(needle);
  const classRows = useMemo(
    () => currentVisits.filter((row) => classes.includes(row.courseCode) && classWeeks.includes(row.week) && hit(row)),
    [currentVisits, classes, classWeeks, needle],
  );
  const weekRows = useMemo(
    () => currentVisits.filter((row) => row.courseCode !== "DUTY" && staffPicked(row.role, roles) && weekWeeks.includes(row.week) && hit(row)),
    [currentVisits, roles, weekWeeks, needle],
  );
  const dutyRows = useMemo(
    () => currentVisits.filter((row) => row.courseCode === "DUTY" && classWeeks.includes(row.week) && hit(row)),
    [currentVisits, classWeeks, needle],
  );
  const classCount = counts(classRows);
  const classOrigin = originCounts(classRows);
  const weekCount = counts(weekRows);
  const marks = visitMarks(classRows);
  const compared = useMemo(() => {
    const inTerm = (term: string | null) =>
      visits.filter((row) => row.term === term && classes.includes(row.courseCode) && classWeeks.includes(row.week));
    const now = uniqueStudents(inTerm(thisTerm));
    const before = uniqueStudents(inTerm(pastTerm));
    return {
      now: [...now.values()],
      before: [...before.values()],
      back: [...now.values()].filter((person) => before.has(person.id)),
      fresh: [...now.values()].filter((person) => !before.has(person.id)),
      gone: [...before.values()].filter((person) => !now.has(person.id)),
    };
  }, [visits, classes, classWeeks, thisTerm, pastTerm]);

  function toggle<T>(list: T[], value: T, setList: (next: T[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  function exportClassSelection() {
    const lines = [
      csvLine(["Students", classCount.student]),
      csvLine(["Mentors", classCount.mentor]),
      csvLine(["Team-leaders", classCount.admin]),
      csvLine(["Present checks", marks.present]),
      csvLine(["Absent checks", marks.absent]),
      csvLine(["In class", `${marks.rate}%`]),
      csvLine(["Thai students", classOrigin.thai]),
      csvLine(["Non-Thai students", classOrigin.nonThai]),
      csvLine(["Classes", classes.join(" ")]),
      csvLine(["Weeks", classWeeks.slice().sort((a, b) => a - b).map((item) => `W${item}`).join(" ")]),
      "",
      csvLine(["Role", "ID", "Name", "Thai / Non-Thai", "Course", "Week", "Check-in (Bangkok)", "Check-out (Bangkok)", "Status", "Record", "Duty section"]),
      ...classRows.map((row) =>
        csvLine([roleLabel(row.role), row.id, row.name, originLabel(row.origin), row.courseCode, `W${row.week}`, row.checkedIn, row.checkedOut, row.status, row.record, row.dutySection]),
      ),
    ];
    download("class-selection.csv", lines.join("\n"));
  }

  function exportWeekSelection() {
    const lines = [
      csvLine(["Students", roles.includes("student") ? weekCount.student : 0]),
      csvLine(["Mentors", roles.includes("mentor") ? weekCount.mentor : 0]),
      csvLine(["Team-leaders", roles.includes("admin") ? weekCount.admin : 0]),
      csvLine(["Roles", roles.map(roleLabel).join(" ")]),
      csvLine(["Weeks", weekWeeks.slice().sort((a, b) => a - b).map((item) => `W${item}`).join(" ")]),
      "",
      csvLine(["Role", "ID", "Name", "Thai / Non-Thai", "Course", "Week", "Check-in (Bangkok)", "Check-out (Bangkok)", "Status", "Record", "Duty section"]),
      ...weekRows.map((row) =>
        csvLine([roleLabel(row.role), row.id, row.name, originLabel(row.origin), row.courseCode, `W${row.week}`, row.checkedIn, row.checkedOut, row.status, row.record, row.dutySection]),
      ),
    ];
    download("weekly-selection.csv", lines.join("\n"));
  }

  function exportComparison() {
    const line = (person: UniqueStudent) => csvLine([person.id, person.name, originLabel(person.origin)]);
    const lines = [
      csvLine(["This semester", thisTerm]),
      csvLine(["Past semester", pastTerm ?? "none"]),
      csvLine(["Classes", classes.join(" ")]),
      csvLine(["Weeks", classWeeks.slice().sort((a, b) => a - b).map((item) => `W${item}`).join(" ")]),
      csvLine(["Unique this semester", compared.now.length]),
      csvLine(["Unique past semester", compared.before.length]),
      csvLine(["Came back", compared.back.length]),
      csvLine(["New this semester", compared.fresh.length]),
      csvLine(["Did not return", compared.gone.length]),
      "",
      "Came back",
      csvLine(["Student ID", "Name", "Thai / Non-Thai"]),
      ...compared.back.map(line),
      "",
      "New this semester",
      csvLine(["Student ID", "Name", "Thai / Non-Thai"]),
      ...compared.fresh.map(line),
      "",
      "Did not return",
      csvLine(["Student ID", "Name", "Thai / Non-Thai"]),
      ...compared.gone.map(line),
    ];
    download("unique-students.csv", lines.join("\n"));
  }

  if (isPending || (user && profile === undefined)) {
    return (
      <Shell>
        <p className="text-sm text-muted">Opening the dashboard…</p>
      </Shell>
    );
  }
  if (!user) return <RedirectToSignIn />;
  if (!profile || !hasHeadPowers(profile)) {
    return (
      <Shell>
        <Note>This dashboard is for the head team-leader.</Note>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-brand">Admin</p>
            <h1 className="text-4xl font-bold">Attendance</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
              Week 13, every class. Tick fewer boxes if you only want one course. The export keeps every row.
            </p>
          </div>
          <Link to="/desk" className="text-sm font-medium text-brand">
            Back to home
          </Link>
        </div>
        {error ? <Note tone="bad">{error}</Note> : null}

        <label className="block">
          <span className="text-sm font-medium text-ink-soft">Find a name, ID, or class</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nicha, 66021845, IRS127"
            className="mt-1 h-11 w-full max-w-md rounded-lg border border-line bg-paper px-3 text-sm"
          />
        </label>

        {heads.length > 0 ? (
          <section className="rounded-2xl border border-line bg-panel p-4">
            <h2 className="text-lg font-bold">Head team-leader today</h2>
            <ul className="mt-2 space-y-1">
              {heads.map((row, index) => (
                <li key={`${row.name}-${index}`} className="text-sm">
                  <span className="font-medium">{row.name}</span>
                  {" · "}
                  {new Date(row.startedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" })}
                  {"–"}
                  {row.endedAt
                    ? new Date(row.endedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" })
                    : "now"}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Team-leader duty</h2>
              <p className="mt-1 text-sm text-ink-soft">Hours are the total for that shift.</p>
            </div>
            <GhostButton
              disabled={dutyRows.length === 0}
              onClick={() => {
                const lines = [
                  csvLine(["Team-leaders", new Set(dutyRows.map((row) => row.id)).size]),
                  csvLine(["Weeks", classWeeks.slice().sort((a, b) => a - b).map((item) => `W${item}`).join(" ")]),
                  "",
                  csvLine(["Name", "ID", "Week", "Hours waiting", "Hours teaching", "From", "To", "Duty section"]),
                  ...dutyRows.map((row) => {
                    const hours = hoursParts(row.record);
                    return csvLine([row.name, row.id, `W${row.week}`, hours.waiting, hours.teaching, row.checkedIn, row.checkedOut, row.dutySection]);
                  }),
                ];
                download("team-leader-duty.csv", lines.join("\n"));
              }}
            >
              Export duty record
            </GhostButton>
          </div>
          {dutyRows.length === 0 ? (
            <Note>No team-leader duty yet for the weeks you ticked.</Note>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-3 font-medium">Name</th>
                    <th className="px-3 py-3 font-medium">ID</th>
                    <th className="px-3 py-3 font-medium">Week</th>
                    <th className="px-3 py-3 font-medium">Waiting</th>
                    <th className="px-3 py-3 font-medium">Teaching</th>
                    <th className="px-3 py-3 font-medium">From</th>
                    <th className="px-3 py-3 font-medium">To</th>
                  </tr>
                </thead>
                <tbody>
                  {dutyRows.map((row, index) => {
                    const hours = hoursParts(row.record);
                    return (
                      <tr key={`${row.id}-${row.checkedIn}-${index}`} className="border-b border-line last:border-0">
                        <td className="px-3 py-3">{row.name}</td>
                        <td className="px-3 py-3">{row.id}</td>
                        <td className="px-3 py-3">W{row.week}</td>
                        <td className="px-3 py-3">{hours.waiting} h</td>
                        <td className="px-3 py-3">{hours.teaching} h</td>
                        <td className="px-3 py-3">{clockOnly(row.checkedIn)}</td>
                        <td className="px-3 py-3">{row.checkedOut ? clockOnly(row.checkedOut) : "now"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">By class</h2>
          <div className="flex flex-wrap gap-2">
            <Check label="All classes" checked={classes.length === COURSE_SHEETS.length} onChange={(on) => setClasses(on ? [...COURSE_SHEETS] : [])} />
            {COURSE_SHEETS.map((item) => (
              <Check key={item} label={item} checked={classes.includes(item)} onChange={() => toggle(classes, item, setClasses)} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Check label="All weeks" checked={classWeeks.length === WEEKS.length} onChange={(on) => setClassWeeks(on ? [...WEEKS] : [])} />
            {WEEKS.map((item) => (
              <Check key={item} label={`W${item}`} checked={classWeeks.includes(item)} onChange={() => toggle(classWeeks, item, setClassWeeks)} />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">In class</p>
              <p className="mt-1 text-3xl font-bold text-brand">{marks.rate}%</p>
            </article>
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Students</p>
              <p className="mt-1 text-3xl font-bold text-brand">{classCount.student}</p>
            </article>
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Thai / Non-Thai</p>
              <p className="mt-1 text-3xl font-bold text-brand">{classOrigin.thai}<span className="text-lg text-muted"> / {classOrigin.nonThai}</span></p>
            </article>
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Mentors</p>
              <p className="mt-1 text-3xl font-bold text-brand">{classCount.mentor}</p>
            </article>
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Team-leaders</p>
              <p className="mt-1 text-3xl font-bold text-brand">{classCount.admin}</p>
            </article>
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Absent checks</p>
              <p className="mt-1 text-3xl font-bold text-brand">{marks.absent}</p>
            </article>
          </div>
          <div className="flex justify-end">
            <GhostButton disabled={classRows.length === 0} onClick={exportClassSelection}>
              Export this selection
            </GhostButton>
          </div>
          {classRows.length === 0 ? (
            <Note>Nothing is in the classes and weeks you ticked.</Note>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-3 font-medium">Name</th>
                    <th className="px-3 py-3 font-medium">Class</th>
                    <th className="px-3 py-3 font-medium">Week</th>
                    <th className="px-3 py-3 font-medium">In</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {classRows.slice(0, 40).map((row, index) => (
                    <tr key={`${row.role}-${row.id}-${row.courseCode}-${row.week}-${index}`} className="border-b border-line last:border-0">
                      <td className="px-3 py-3">
                        <p className="font-medium">{row.name}</p>
                        <p className="text-xs text-muted">{roleLabel(row.role)} · {row.id}{row.origin ? ` · ${originLabel(row.origin)}` : ""}</p>
                      </td>
                      <td className="px-3 py-3">{row.courseCode}</td>
                      <td className="px-3 py-3">W{row.week}</td>
                      <td className="px-3 py-3">{clockOnly(row.checkedIn)}</td>
                      <td className="px-3 py-3"><Mark status={row.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {classRows.length > 40 ? <p className="px-3 py-2 text-xs text-muted">Showing 40 of {classRows.length}. The export has every row.</p> : null}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Unique students</h2>
              <p className="mt-1 max-w-2xl text-sm text-ink-soft">
                Someone who was inside at least once. This semester is {thisTerm}
                {pastTerm ? `. The past semester is ${pastTerm}.` : "."}
              </p>
            </div>
            <GhostButton disabled={compared.now.length + compared.before.length === 0} onClick={exportComparison}>
              Export comparison
            </GhostButton>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["This semester", compared.now.length],
              ["Past semester", compared.before.length],
              ["Came back", compared.back.length],
              ["New", compared.fresh.length],
              ["Did not return", compared.gone.length],
            ].map(([label, value]) => (
              <article key={String(label)} className="rounded-2xl border border-line bg-panel p-4">
                <p className="text-sm text-muted">{label}</p>
                <p className="mt-1 text-3xl font-bold text-brand">{value}</p>
              </article>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <People title="Came back" rows={compared.back} />
            <People title="New this semester" rows={compared.fresh} />
            <People title="Did not return" rows={compared.gone} />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Weekly</h2>
          <p className="text-sm text-ink-soft">Every class in the weeks you tick, not only the classes above.</p>
          <div className="flex flex-wrap gap-2">
            {ROLES.map((item) => (
              <Check key={item} label={roleLabel(item)} checked={roles.includes(item)} onChange={() => toggle(roles, item, setRoles)} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Check label="All weeks" checked={weekWeeks.length === WEEKS.length} onChange={(on) => setWeekWeeks(on ? [...WEEKS] : [])} />
            {WEEKS.map((item) => (
              <Check key={`week-${item}`} label={`W${item}`} checked={weekWeeks.includes(item)} onChange={() => toggle(weekWeeks, item, setWeekWeeks)} />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Students</p>
              <p className="mt-1 text-3xl font-bold text-brand">{roles.includes("student") ? weekCount.student : 0}</p>
            </article>
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Mentors</p>
              <p className="mt-1 text-3xl font-bold text-brand">{roles.includes("mentor") ? weekCount.mentor : 0}</p>
            </article>
            <article className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-sm text-muted">Team-leaders</p>
              <p className="mt-1 text-3xl font-bold text-brand">{roles.includes("admin") ? weekCount.admin : 0}</p>
            </article>
          </div>
          <div className="flex justify-end">
            <GhostButton disabled={weekRows.length === 0} onClick={exportWeekSelection}>
              Export weekly selection
            </GhostButton>
          </div>
          {weekRows.length === 0 ? (
            <Note>Nothing matches the roles and weeks you ticked.</Note>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-3 font-medium">Name</th>
                    <th className="px-3 py-3 font-medium">Class</th>
                    <th className="px-3 py-3 font-medium">Week</th>
                    <th className="px-3 py-3 font-medium">In</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {weekRows.slice(0, 40).map((row, index) => (
                    <tr key={`${row.role}-${row.id}-${row.courseCode}-${row.week}-w-${index}`} className="border-b border-line last:border-0">
                      <td className="px-3 py-3">
                        <p className="font-medium">{row.name}</p>
                        <p className="text-xs text-muted">{roleLabel(row.role)} · {row.id}</p>
                      </td>
                      <td className="px-3 py-3">{row.courseCode}</td>
                      <td className="px-3 py-3">W{row.week}</td>
                      <td className="px-3 py-3">{clockOnly(row.checkedIn)}</td>
                      <td className="px-3 py-3"><Mark status={row.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {weekRows.length > 40 ? <p className="px-3 py-2 text-xs text-muted">Showing 40 of {weekRows.length}. The export has every row.</p> : null}
            </div>
          )}
        </section>
      </div>
    </Shell>
  );
}
