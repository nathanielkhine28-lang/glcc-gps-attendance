import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Field, GhostButton, inputClass, Note, PrimaryButton, Shell } from "@/components/shell";
import { QrScanner, ScanQrButton } from "@/components/booking";
import { DutyOpen, ManualClass } from "@/components/manual-class";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import {
  exportClass,
  getMyDay,
  getProfile,
  listSessions,
  saveProfile,
  type ProfileDTO,
  type SessionSummary,
} from "@/lib/presence.functions";
import { classGreeting, dutyLabel, isHead, roleLabel, type Origin, type Role } from "@/lib/rules";

export const Route = createFileRoute("/desk")({ component: DeskPage });

function download(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function DeskPage() {
  const { user, isPending } = useCurrentUserState();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileDTO | null | undefined>(undefined);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [studentCode, setStudentCode] = useState("");
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [day, setDay] = useState<Awaited<ReturnType<typeof getMyDay>>>([]);

  useEffect(() => {
    if (!user) return;
    let stop = false;
    void getProfile()
      .then((row) => {
        if (stop) return;
        setProfile(row);
        setName(row?.displayName ?? user.displayName ?? "");
        if (row) return listSessions();
        return [];
      })
      .then((rows) => {
        if (!stop && rows) setSessions(rows);
        return getMyDay();
      })
      .then((rows) => {
        if (!stop && rows) setDay(rows);
      })
      .catch((err: unknown) => {
        if (!stop) setError(err instanceof Error ? err.message : "Could not load the desk.");
      });
    return () => {
      stop = true;
    };
  }, [user]);

  if (isPending || (user && profile === undefined)) {
    return (
      <Shell>
        <p className="text-sm text-muted">Opening the desk…</p>
      </Shell>
    );
  }
  if (!user) return <RedirectToSignIn />;

  async function refresh() {
    setSessions(await listSessions());
  }

  async function onSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (role === "student" && !origin) throw new Error("Choose Thai or Non-Thai.");
      await saveProfile({ data: { role, displayName: name, studentCode, origin } });
      setProfile(await getProfile());
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the account.");
    } finally {
      setBusy(false);
    }
  }

  async function onExport(code: string) {
    setError(null);
    try {
      const file = await exportClass({ data: code });
      download(file.filename, file.csv);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export.");
    }
  }

  const admin = isHead(profile?.role);
  const teamLeader = profile?.role === "team-leader";
  const homeTitle = !profile
    ? "Finish your account"
    : profile.role === "student"
      ? "Student home"
      : profile.role === "mentor"
        ? "Mentor home"
        : admin
          ? "Admin home"
          : "Team-leader home";
  const openCount = sessions.filter((session) => session.status === "open").length;

  return (
    <Shell>
      <div className="space-y-6">
        {teamLeader ? null : (
        <div className="rounded-2xl bg-brand px-5 py-6 text-paper">
          <p className="text-sm font-medium text-lilac">{homeTitle}</p>
          <h1 className="mt-1 text-4xl font-bold">{profile ? `Hello, ${profile.displayName}` : "Finish your account"}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/90">
            {!profile
              ? "Choose a role so this account opens the right home."
              : profile.role === "student"
                ? `Student ID ${profile.studentCode ?? "—"}${profile.origin === "thai" ? " · Thai" : profile.origin === "non-thai" ? " · Non-Thai" : ""}. Scan the mentor QR, or type the class code, and stay inside the 28 m area.`
                : profile.role === "mentor"
                  ? "Create a class inside the room, show the QR, and watch who is inside the fence."
                  : admin
                    ? "Open the attendance dashboard. Team-leaders run the duty shift. Mentors run the class."
                    : "Open the duty session, or create a 30 minute class. Tick Head team-leader only for the section you are leading."}
          </p>
          {profile && admin ? (
            <div className="mt-4">
              <Link to="/book" className="inline-flex h-10 items-center rounded-lg bg-paper px-4 text-sm font-semibold text-brand">
                Attendance dashboard
              </Link>
            </div>
          ) : null}
        </div>
        )}
        {error ? <Note tone="bad">{error}</Note> : null}
        {!profile ? (
          <form onSubmit={(event) => void onSaveProfile(event)} className="max-w-md space-y-3 rounded-2xl border border-line bg-panel p-5">
            <Field label="Name on the receipt">
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              {(["student", "mentor", "team-leader"] as Role[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRole(item)}
                  className={`h-11 rounded-lg border px-1 text-xs ${role === item ? "border-brand bg-brand text-paper" : "border-line bg-paper text-ink"}`}
                >
                  {roleLabel(item)}
                </button>
              ))}
            </div>
            {role === "student" ? (
              <>
                <Field label="Student ID">
                  <input className={inputClass} value={studentCode} onChange={(e) => setStudentCode(e.target.value)} required minLength={4} maxLength={20} />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  {(["thai", "non-thai"] as Origin[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setOrigin(item)}
                      className={`h-11 rounded-lg border text-sm ${origin === item ? "border-brand bg-brand text-paper" : "border-line bg-paper text-ink"}`}
                    >
                      {item === "thai" ? "Thai" : "Non-Thai"}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <Field label={role === "mentor" ? "Mentor ID" : "Team-leader ID"}>
                <input className={inputClass} value={studentCode} onChange={(e) => setStudentCode(e.target.value)} required minLength={4} maxLength={20} />
              </Field>
            )}
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save and continue"}
            </PrimaryButton>
          </form>
        ) : (
          <>
            <div className={teamLeader ? "hidden" : "grid gap-3 sm:grid-cols-3"}>
              <article className="rounded-2xl border border-line bg-panel p-4">
                <p className="text-sm text-muted">Open now</p>
                <p className="mt-1 text-3xl font-bold text-brand">{openCount}</p>
              </article>
              <article className="rounded-2xl border border-line bg-panel p-4">
                <p className="text-sm text-muted">{profile.role === "student" ? "Classes you joined" : "Classes on record"}</p>
                <p className="mt-1 text-3xl font-bold text-brand">{sessions.length}</p>
              </article>
              <article className="rounded-2xl border border-line bg-panel p-4">
                <p className="text-sm text-muted">Role</p>
                <p className="mt-1 text-lg font-semibold">{profile.role === "admin" ? "Admin" : roleLabel(profile.role)}</p>
              </article>
            </div>
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="space-y-4">
                {profile.role === "student" ? (
                  <form
                    className="space-y-3 rounded-2xl border border-line bg-panel p-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const code = joinCode.trim().toUpperCase();
                      if (code) void navigate({ to: "/s/$code", params: { code } });
                    }}
                  >
                    <h2 className="text-2xl font-bold">Join a class</h2>
                    <p className="text-sm leading-relaxed text-ink-soft">Enter the 6-letter code your mentor shows in the room.</p>
                    <Field label="Class code">
                      <input className={inputClass} value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} maxLength={6} />
                    </Field>
                    <PrimaryButton type="submit">Go to class</PrimaryButton>
                    <ScanQrButton onClick={() => setScanning(true)} />
                  </form>
                ) : profile.role === "mentor" ? (
                  <ManualClass mentorNameDefault={profile.displayName} title="Create class" minutes={60} />
                ) : profile.role === "team-leader" || profile.role === "head" ? (
                  <div className="space-y-4">
                    <DutyOpen nameDefault={profile.displayName} />
                    <ManualClass mentorNameDefault={profile.displayName} title="Create class" minutes={30} nameLabel="Team-leader name" idLabel="Team-leader ID" />
                  </div>
                ) : null}
                {profile.role === "student" ? (
                  <div className="grid gap-3">
                    <Link to="/programs" className="rounded-2xl border border-line bg-mist p-4 text-sm font-semibold text-brand">PAL programs →</Link>
                    <Link to="/newsletter" className="rounded-2xl border border-line bg-mist p-4 text-sm font-semibold text-brand">Newsletter →</Link>
                  </div>
                ) : null}
              </div>
              <section className="space-y-3">
                {admin ? (
                  <div className="rounded-2xl border border-line bg-panel p-4">
                    <h2 className="text-lg font-bold">Today</h2>
                    <div className="mt-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Head is per section</p>
                      <p className="text-sm text-muted">Tick Head team-leader on the section you lead. It is not an account.</p>
                    </div>
                    {day.length === 0 ? <p className="mt-2 text-sm text-muted">No duty or teaching yet today.</p> : null}
                    <ul className="mt-2 space-y-2">
                      {day.map((row) => (
                        <li key={row.joinCode} className="text-sm">
                          <span className="font-medium">{row.kind === "duty" ? "Duty" : row.courseCode}</span>
                          {" · "}
                          {row.duty === "waiting" ? "Waiting" : row.duty === "called" ? "Go for teaching" : row.duty === "teaching" ? "Teaching" : "Joined"}
                          {row.open ? " · open" : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <h2 className="text-2xl font-bold">
                  {profile.role === "student" ? "Your classes" : profile.role === "mentor" ? "Your classes" : "All class receipts"}
                </h2>
                {sessions.filter((session) => profile.role !== "student" || session.kind !== "duty").length === 0 ? <Note>{profile.role === "student" ? "No class yet. Join with a code when your mentor opens one." : "Nothing here yet."}</Note> : null}
                {sessions.filter((session) => profile.role !== "student" || session.kind !== "duty").map((session) => (
                  <article key={session.id} className="rounded-2xl border border-line bg-panel p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        {profile.role === "student" ? null : (
                          <p className="text-xs font-medium tracking-wide text-brand">
                            {session.kind === "duty" ? "Team-leader shift" : session.courseCode}
                          </p>
                        )}
                        <h3 className="text-lg font-semibold">
                          {profile.role === "student"
                            ? classGreeting(session.plannedIn)
                            : session.kind === "duty"
                              ? "Team-leader shift"
                              : session.courseCode}
                        </h3>
                        <p className="text-sm text-muted">
                          {session.roomLabel}
                          {session.mentorCode ? ` · mentor ${session.mentorCode}` : ""}
                          {session.plannedIn && session.plannedOut ? ` · ${session.plannedIn}–${session.plannedOut}` : ""}
                          {" · "}code {session.joinCode} · {session.status === "open" ? "Open" : "Closed"}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${session.status === "open" ? "bg-sage-soft text-sage" : "bg-line text-ink-soft"}`}>
                        {session.status === "open" ? "Open" : "Closed"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-ink-soft">
                      {session.present} in the room · {session.weak} weak connection · {session.absent} absent
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        to="/s/$code"
                        params={{ code: session.joinCode }}
                        className="inline-flex h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-paper"
                      >
                        Open
                      </Link>
                      {profile.role !== "student" ? (
                        <GhostButton onClick={() => void onExport(session.joinCode)}>Export receipt</GhostButton>
                      ) : null}
                    </div>
                  </article>
                ))}
              </section>
            </div>
          </>
        )}
      </div>
      {scanning ? <QrScanner onClose={() => setScanning(false)} onCode={(code) => void navigate({ to: "/s/$code", params: { code } })} /> : null}
    </Shell>
  );
}
