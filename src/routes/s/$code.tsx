import { createFileRoute, Navigate } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Fence } from "@/components/fence";
import { ManualClass } from "@/components/manual-class";
import { Field, GhostButton, Note, PrimaryButton, Shell, StatusChip, inputClass } from "@/components/shell";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { watchFixes, type Fix } from "@/lib/geo";
import {
  endClass,
  giveHost,
  exportClass,
  getClass,
  getProfile,
  pingClass,
  setOrigin,
  type DetailDTO,
  type ProfileDTO,
} from "@/lib/presence.functions";
import { canTeach, classGreeting, haversineMeters, isHead, roleLabel, type Origin } from "@/lib/rules";

export const Route = createFileRoute("/s/$code")({
  validateSearch: (search: Record<string, unknown>): { t?: string } => {
    const t = typeof search.t === "string" ? search.t.trim().toUpperCase() : "";
    return /^[A-Z0-9]{8}$/.test(t) ? { t } : {};
  },
  component: ClassPage,
});

function download(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function clock(seconds: number) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function hm(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" });
}

function ClassPage() {
  const { code } = Route.useParams();
  const { user, isPending } = useCurrentUserState();
  const [detail, setDetail] = useState<DetailDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [teachOpen, setTeachOpen] = useState(false);
  useEffect(() => {
    setTeachOpen(false);
    setWarned(false);
  }, [code]);
  const [qrSrc, setQrSrc] = useState<string | null>(null);
  const [live, setLive] = useState<Fix | null>(null);
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [joinOrigin, setJoinOrigin] = useState<Origin | null>(null);
  const [joined, setJoined] = useState(false);
  const [warned, setWarned] = useState(false);
  const gone = useRef(false);
  const detailRef = useRef(detail);
  detailRef.current = detail;

  useEffect(() => {
    if (!user) return;
    let stop = false;
    const load = () => {
      if (gone.current) return;
      void getClass({ data: code })
        .then((next) => {
          if (stop || gone.current) return;
          if (next.session.joinCode !== code) {
            window.location.replace(`/s/${next.session.joinCode}`);
            return;
          }
          setDetail(next);
          setError(null);
        })
        .catch((err: unknown) => {
          if (stop) return;
          const message = err instanceof Error ? err.message : "Could not open this class.";
          if (/record was removed/i.test(message)) gone.current = true;
          setError((current) => (current && /record was removed/i.test(current) ? current : message));
          if (/record was removed|No class uses that code/i.test(message)) setDetail(null);
        });
    };
    load();
    const timer = window.setInterval(load, 10000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [user, code]);

  useEffect(() => {
    if (!user) return;
    let stop = false;
    void getProfile().then((next) => {
      if (!stop) {
        setProfile(next);
        if (next?.origin) setJoinOrigin(next.origin);
      }
    });
    return () => {
      stop = true;
    };
  }, [user]);

  useEffect(() => {
    const key = `glcc-join-${code}`;
    if (sessionStorage.getItem(key) === "1") {
      sessionStorage.removeItem(key);
      setJoined(true);
    }
  }, [code]);

  const me = detail?.me ?? null;
  const open = detail?.session.status === "open";

  useEffect(() => {
    if (!detail?.canManage || detail.session.status !== "open") {
      setQrSrc(null);
      return;
    }
    const joinTarget = detail?.studentClassCode ?? code;
    const url = `${window.location.origin}/s/${joinTarget}`;
    let stop = false;
    void QRCode.toDataURL(url, { margin: 1, width: 320, errorCorrectionLevel: "M" }).then((src) => {
      if (!stop) setQrSrc(src);
    });
    return () => {
      stop = true;
    };
  }, [detail?.canManage, detail?.session.status, detail?.studentClassCode, code]);

  useEffect(() => {
    if (!open) return;
    let lock: { release: () => Promise<void> } | null = null;
    let stop = false;
    const ask = () => {
      const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (!wakeLock) return;
      void wakeLock.request("screen").then((next) => {
        if (stop) void next.release();
        else lock = next;
      }).catch(() => {});
    };
    ask();
    const onVisible = () => {
      if (document.visibilityState === "visible") ask();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, [open]);

  useEffect(() => {
    if (!user || !open || !profile || me?.status === "absent") return;
    if (profile.role === "student" && (detail?.session.kind === "duty" || !me && !joined)) return;
    let stop = false;
    let inflight = false;
    let denied = false;
    let lastSent = 0;
    let lastOutside: boolean | null = null;
    const send = async (fix: Fix) => {
      if (stop || inflight || denied || gone.current) return;
      inflight = true;
      lastSent = Date.now();
      try {
        const next = await pingClass({
          data: { joinCode: code, lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, nudge: false },
        });
        if (stop) return;
        if (next.session.joinCode !== code) {
          window.location.replace(`/s/${next.session.joinCode}`);
          return;
        }
        setDetail(next);
        setInfo(null);
        sessionStorage.removeItem(`glcc-loc-tries-${code}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Location failed.";
        if (/already closed/i.test(message)) {
          denied = true;
          return;
        }
        if (/denied|expired|not valid/i.test(message)) denied = true;
        if (/record was removed/i.test(message)) {
          gone.current = true;
          denied = true;
          setDetail(null);
          setError(message);
          setInfo(null);
          return;
        }
        if (!stop) setInfo(message);
      } finally {
        inflight = false;
      }
    };
    const stopWatch = watchFixes(
      (fix) => {
        if (fix.accuracy > 100) {
          if (!stop) setInfo("GPS is unclear. Keep this page open until the phone gets a clearer fix.");
          return;
        }
        const session = detailRef.current?.session;
        const outside = session
          ? haversineMeters(session.centerLat, session.centerLng, fix.lat, fix.lng) > session.radiusM
          : false;
        const crossed = lastOutside != null && outside !== lastOutside;
        lastOutside = outside;
        setLive(fix);
        const due = Date.now() - lastSent >= 12000;
        if (crossed || due || lastSent === 0) void send(fix);
      },
      (message) => {
        if (/denied/i.test(message)) {
          denied = true;
          const tries = Number(sessionStorage.getItem(`glcc-loc-tries-${code}`) || "0");
          if (tries < 1) {
            sessionStorage.setItem(`glcc-loc-tries-${code}`, "1");
            sessionStorage.setItem(`glcc-join-${code}`, "1");
            window.location.reload();
            return;
          }
          sessionStorage.removeItem(`glcc-loc-tries-${code}`);
          if (!stop) {
            setJoined(false);
            setInfo("Location is still blocked. Allow it for this site, then join again. This page will refresh and ask for location.");
          }
          return;
        }
        if (!stop) setInfo(message);
      },
    );
    return () => {
      stop = true;
      stopWatch();
    };
  }, [user, open, code, me?.status, profile, joined, detail?.session.kind]);

  if (isPending) {
    return (
      <Shell>
        <p className="text-sm text-muted">Checking who you are…</p>
      </Shell>
    );
  }
  if (!user) {
    return <Navigate to="/login" search={{ next: `/s/${code}` }} />;
  }
  if (!warned) {
    return (
      <Shell>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-paper p-6 shadow-xl">
            <h2 className="text-2xl font-bold">Stay on this page</h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              Stay on this page. Locking the phone or leaving this page ends your attendance after one minute.
            </p>
            <PrimaryButton onClick={() => setWarned(true)}>I will stay</PrimaryButton>
          </div>
        </div>
      </Shell>
    );
  }

  async function onEnd() {
    setBusy(true);
    setError(null);
    try {
      const next = await endClass({ data: code });
      if (next.returnDutyCode) {
        window.location.href = `/s/${next.returnDutyCode}`;
        return;
      }
      setDetail(next);
      setConfirmEnd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close the class.");
    } finally {
      setBusy(false);
    }
  }

  async function onExport() {
    setError(null);
    try {
      const file = await exportClass({ data: code });
      download(file.filename, file.csv);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export.");
    }
  }

  async function onJoin(event: React.FormEvent) {
    event.preventDefault();
    if (!joinOrigin) {
      setError("Choose Thai or Non-Thai.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (profile?.origin !== joinOrigin) {
        await setOrigin({ data: { origin: joinOrigin } });
        setProfile(await getProfile());
      }
      setInfo("Allow location when the browser asks. You cannot join without it.");
      setJoined(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Thai or Non-Thai.");
    } finally {
      setBusy(false);
    }
  }

  const session = detail?.session;
  const dots =
    detail?.roster
      ?.filter((person) => person.lat != null && person.lng != null)
      .map((person) => ({
        id: person.userId,
        lat: person.userId === me?.userId && live ? live.lat : (person.lat as number),
        lng: person.userId === me?.userId && live ? live.lng : (person.lng as number),
        status: person.status,
        label: person.displayName,
      })) ?? [];
  if (session && me?.lat != null && me.lng != null && !dots.some((dot) => dot.id === me.userId)) {
    dots.push({ id: me.userId, lat: me.lat, lng: me.lng, status: me.status, label: me.displayName });
  }

  return (
    <Shell>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl">
              {(!open || me?.status === "absent") && me && !detail?.canManage
                ? "Session ended"
                : session?.kind === "duty"
                  ? "Team-leader shift"
                  : session
                    ? classGreeting(session.plannedIn)
                    : code}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {session
                ? [
                    session.roomLabel,
                    session.weekNo != null ? `W${session.weekNo}` : null,
                    session.plannedIn && session.plannedOut ? `${session.plannedIn}–${session.plannedOut}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "Looking up the class…"}
            </p>
          </div>
          {session ? (
            <p className="font-display text-3xl tracking-widest text-ink">
              {detail?.studentClassCode ?? session.joinCode}
            </p>
          ) : null}
        </div>
        {error ? <Note tone="bad">{error}</Note> : null}
        {info ? <Note>{info}</Note> : null}
        {session ? (
          <div className="grid items-start gap-4 lg:grid-cols-[0.85fr_1.15fr]">
            <section className="space-y-4">
              {qrSrc ? (
                <div className="rounded-2xl border border-line bg-panel p-4 text-center">
                  <p className="text-sm font-medium text-muted">
                    {session.kind === "duty" && !detail?.studentClassCode ? "Team-leaders only" : "Scan to join"}
                  </p>
                  <img src={qrSrc} alt="Class join QR" className="mx-auto mt-2 h-52 w-52 rounded-lg bg-paper p-2" />
                </div>
              ) : null}
              <Fence
                centerLat={session.centerLat}
                centerLng={session.centerLng}
                radiusM={session.radiusM}
                dots={dots}
                gps={
                  session.mentorGpsLat != null && session.mentorGpsLng != null
                    ? { lat: session.mentorGpsLat, lng: session.mentorGpsLng }
                    : null
                }
              />
              {open && !me && profile?.role === "student" && session.kind === "duty" ? (
                <Note>Students cannot join a team-leader shift. Scan the class QR after the teacher presses Teach now.</Note>
              ) : open && !me && profile?.role === "student" ? (
                <form onSubmit={(event) => void onJoin(event)} className="space-y-3 rounded-2xl border border-line bg-panel p-4">
                  <h2 className="text-lg font-semibold">Join</h2>
                  <Field label="Name">
                    <input className={inputClass} value={profile.displayName} readOnly />
                  </Field>
                  <Field label="Student ID">
                    <input className={inputClass} value={profile.studentCode ?? ""} readOnly />
                  </Field>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium text-ink-soft">Thai or Non-Thai</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {(["thai", "non-thai"] as Origin[]).map((item) => (
                        <label
                          key={item}
                          className={`flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${joinOrigin === item ? "border-brand bg-paper font-medium" : "border-line bg-paper"}`}
                        >
                          <input type="checkbox" checked={joinOrigin === item} onChange={() => setJoinOrigin(item)} />
                          {item === "thai" ? "Thai" : "Non-Thai"}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <PrimaryButton type="submit" disabled={busy || !joinOrigin}>
                    {busy ? "Saving…" : "Join"}
                  </PrimaryButton>
                </form>
              ) : open && !me ? (
                <Note>Allow location to check in.</Note>
              ) : null}
            </section>
            <section className="space-y-4">
              <div className="rounded-2xl border border-line bg-panel p-4">
                <h2 className="font-display text-2xl">{session.status === "ended" ? "Receipt" : "Who is here"}</h2>
                <ul className="mt-2 divide-y divide-line">
                  {(detail?.roster ?? []).map((person) => {
                    const teaching = session.kind === "duty" && (person.duty === "called" || person.duty === "teaching");
                    const pageClosed = !teaching && person.status === "weak" && person.distanceM != null && person.distanceM <= session.radiusM;
                    return (
                      <li key={person.userId} className={`flex items-center justify-between gap-3 py-3 ${teaching ? "opacity-60" : ""}`}>
                        <div>
                          <p className="font-medium">{person.displayName}</p>
                          <p className="text-xs text-muted">
                            {roleLabel(person.role)}
                            {person.studentCode && person.studentCode.length <= 20 ? ` · ${person.studentCode}` : ""}
                            {" · "}In {hm(person.checkedInAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          {teaching ? (
                            <span className="inline-flex items-center rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-amber">Teaching</span>
                          ) : pageClosed ? (
                            <span className="inline-flex items-center rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-amber">Page closed</span>
                          ) : session.kind === "duty" && person.duty === "waiting" && person.status !== "absent" ? (
                            <span className="inline-flex items-center rounded-full bg-sage-soft px-2.5 py-1 text-xs font-semibold text-sage">Waiting</span>
                          ) : (
                            <StatusChip status={person.status} />
                          )}
                          {teaching ? null : person.status === "weak" && person.remainingSec != null ? (
                            <p className="mt-1 text-xs text-amber">{clock(person.remainingSec)}</p>
                          ) : null}
                          {session.kind === "duty" && open && detail?.canManage && person.userId !== session.mentorUserId && (person.role === "team-leader" || isHead(person.role)) ? (
                            <button
                              type="button"
                              className="mt-1 block text-xs font-semibold text-brand"
                              onClick={() =>
                                void (async () => {
                                  setBusy(true);
                                  try {
                                    await giveHost({ data: { code, userId: person.userId } });
                                    setDetail(await getClass({ data: code }));
                                  } catch (err) {
                                    setInfo(err instanceof Error ? err.message : "Could not give the host.");
                                  } finally {
                                    setBusy(false);
                                  }
                                })()
                              }
                            >
                              Give host
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                  {detail?.roster?.length === 0 ? <li className="py-3 text-sm text-muted">Nobody yet.</li> : null}
                  {!detail?.roster ? <li className="py-3 text-sm text-muted">Check in to see the list.</li> : null}
                </ul>
              </div>
              {session.kind === "duty" && open && detail?.me && canTeach(profile?.role) ? (
                <PrimaryButton disabled={busy} onClick={() => setTeachOpen(true)}>
                  Teach now
                </PrimaryButton>
              ) : null}
              {teachOpen && profile ? (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4">
                  <div className="mx-auto max-w-xl">
                    <ManualClass
                      startOpen
                      mentorNameDefault={profile.displayName}
                      title="Teach now"
                      minutes={30}
                      nameLabel={profile.role === "mentor" ? "Mentor name" : "Team-leader name"}
                      idLabel={profile.role === "mentor" ? "Mentor ID" : "Team-leader ID"}
                      onCancel={() => setTeachOpen(false)}
                      onCreated={() => setTeachOpen(false)}
                    />
                  </div>
                </div>
              ) : null}
              {detail?.canManage ? (
                <div className="flex flex-wrap gap-2">
                  {open ? (
                    confirmEnd ? (
                      <PrimaryButton disabled={busy} onClick={() => void onEnd()}>
                        {busy ? "Closing…" : "Close class now"}
                      </PrimaryButton>
                    ) : (
                      <PrimaryButton onClick={() => setConfirmEnd(true)}>End session</PrimaryButton>
                    )
                  ) : null}
                  <GhostButton onClick={() => void onExport()}>Export receipt</GhostButton>
                </div>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
