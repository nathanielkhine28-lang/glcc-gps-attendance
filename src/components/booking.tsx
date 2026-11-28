import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { bookSlot, cancelBooking, chooseSection, exportBookings, listSlots, openSlot, startSlot, type SlotDTO } from "@/lib/booking.functions";
import { COURSE_SHEETS, WEEKS } from "@/lib/book";
import { CLASS_RADIUS, PLACES, readFix, type PlaceId } from "@/lib/geo";
import type { ProfileDTO } from "@/lib/presence.functions";
import { Field, GhostButton, inputClass, Note, PrimaryButton } from "@/components/shell";
import { haversineMeters } from "@/lib/rules";

function download(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function Seats({ taken }: { taken: number }) {
  return (
    <div className="flex gap-1" aria-label={`${taken} of 6 seats taken`}>
      {Array.from({ length: 6 }, (_, index) => (
        <span key={index} className={`h-2.5 w-2.5 rounded-full ${index < taken ? "bg-brand" : "bg-sage"}`} />
      ))}
    </div>
  );
}

export function BookingBoard({ profile }: { profile: ProfileDTO }) {
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [live, setLive] = useState<{ courseCode: string; joinCode: string; room: string; weekNo: number | null }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [courseCode, setCourseCode] = useState("IRS127-900");
  const [weekNo, setWeekNo] = useState(13);
  const [date, setDate] = useState("2026-11-16");
  const [start, setStart] = useState("15:00");
  const [end, setEnd] = useState("16:00");
  const [table, setTable] = useState("Table 4");
  const [placeId, setPlaceId] = useState<PlaceId>("b7");
  const [scanning, setScanning] = useState(false);
  const navigate = useNavigate();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [seenAt, setSeenAt] = useState<string>("");

  async function reload() {
    const board = await listSlots();
    setSlots(board.slots);
    setLive(board.live);
    setSeenAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
  }

  useEffect(() => {
    let stop = false;
    const pull = () => {
      void listSlots()
        .then((board) => {
          if (stop) return;
          setSlots(board.slots);
          setLive(board.live);
          setSeenAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
        })
        .catch((err: unknown) => {
          if (!stop) setError(err instanceof Error ? err.message : "Could not load the semester.");
        });
    };
    pull();
    const timer = window.setInterval(pull, 2000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await task();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not save.");
    } finally {
      setBusy(false);
    }
  }

  const copy =
    profile.role === "mentor"
      ? "This is the same semester. Choose the section you will teach."
      : "Add a table when the center needs another section. The live list is the class that is open right now.";

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-panel p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Book a seat</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">{copy}</p>
          <p className="mt-1 text-xs font-medium text-sage">Live{seenAt ? ` · ${seenAt}` : ""} · student, mentor, and admin see the same seats</p>
        </div>
        {profile.role === "admin" ? (
          <GhostButton
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const file = await exportBookings();
                download(file.filename, file.csv);
              })
            }
          >
            Export bookings
          </GhostButton>
        ) : null}
      </div>
      {error ? <Note tone="bad">{error}</Note> : null}
      {profile.role === "admin" ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-paper p-4">
            <h3 className="font-semibold">Live section</h3>
            {live.length === 0 ? (
              <p className="mt-1 text-sm text-muted">No class is open right now.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {live.map((item) => (
                  <li key={item.joinCode} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      {item.courseCode}
                      {item.weekNo ? ` · W${item.weekNo}` : ""} · {item.room}
                    </span>
                    <Link to="/s/$code" params={{ code: item.joinCode }} className="font-semibold text-brand">
                      Open live class
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                await openSlot({
                  data: { courseCode, weekNo, date, start, end, table, mentorName: profile.displayName, mentorCode: "GLCC" },
                });
              });
            }}
          >
            <Field label="Course">
              <select className={inputClass} value={courseCode} onChange={(event) => setCourseCode(event.target.value)}>
                {COURSE_SHEETS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="Week">
              <select className={inputClass} value={weekNo} onChange={(event) => setWeekNo(Number(event.target.value))}>
                {WEEKS.map((item) => (
                  <option key={item} value={item}>
                    W{item}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input className={inputClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
            </Field>
            <Field label="Start">
              <input className={inputClass} type="time" value={start} onChange={(event) => setStart(event.target.value)} required />
            </Field>
            <Field label="End">
              <input className={inputClass} type="time" value={end} onChange={(event) => setEnd(event.target.value)} required />
            </Field>
            <Field label="Table">
              <input className={inputClass} value={table} onChange={(event) => setTable(event.target.value)} required />
            </Field>
            <div className="sm:col-span-3">
              <PrimaryButton type="submit" disabled={busy}>
                Add table
              </PrimaryButton>
            </div>
          </form>
        </div>
      ) : null}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {WEEKS.map((week) => {
          const day = slots.filter((slot) => slot.weekNo === week).sort((a, b) => a.start.localeCompare(b.start));
          return (
            <div key={week} className="w-60 shrink-0 space-y-2 rounded-2xl border border-line bg-paper p-3">
              <div>
                <h3 className="text-lg font-bold">W{week}</h3>
                <p className="text-xs text-muted">{day[0]?.date ?? "No date"}</p>
              </div>
              {day.length === 0 ? <p className="text-sm text-muted">No section</p> : null}
              {day.map((slot) => {
                const full = slot.taken >= 6;
                return (
                  <article key={slot.id} className={`space-y-2 rounded-xl border p-3 ${selectedId === slot.id ? "border-brand ring-2 ring-brand" : full ? "border-line bg-line/40" : "border-sage/40 bg-sage-soft/40"}`}>
                    <button type="button" className="w-full space-y-2 text-left" onClick={() => setSelectedId(slot.id)}>
                      <p className="text-sm font-semibold">
                        {slot.start}–{slot.end}
                      </p>
                      <p className="text-xs text-ink-soft">
                        {slot.table} · {slot.courseCode}
                      </p>
                      <Seats taken={Math.min(6, slot.taken)} />
                      <p className="text-xs font-medium">{full ? "Full" : `${6 - slot.taken} free`}</p>
                      {slot.teacherName ? <p className="text-xs text-muted">Mentor {slot.teacherName}</p> : <p className="text-xs text-muted">No mentor yet</p>}
                    </button>
                    {profile.role === "mentor" && !slot.teaching && !slot.teacherName ? (
                      <PrimaryButton disabled={busy} onClick={() => void run(() => chooseSection({ data: { slotId: slot.id, take: true } }).then(() => undefined))}>
                        Teach this
                      </PrimaryButton>
                    ) : null}
                    {profile.role === "mentor" && slot.teaching ? (
                      <MentorStart
                        slot={slot}
                        busy={busy}
                        placeId={placeId}
                        setPlaceId={setPlaceId}
                        onStart={() =>
                          void run(async () => {
                            const place = PLACES.find((item) => item.id === placeId) ?? PLACES[0];
                            const fix = await readFix();
                            if (haversineMeters(place.lat, place.lng, fix.lat, fix.lng) > CLASS_RADIUS) {
                              throw new Error(`You have to be inside ${place.label} before this class can start.`);
                            }
                            const opened = await startSlot({
                              data: { slotId: slot.id, place: place.id, mentorLat: fix.lat, mentorLng: fix.lng, mentorAccuracy: fix.accuracy },
                            });
                            await navigate({ to: "/s/$code", params: { code: opened.joinCode } });
                          })
                        }
                      />
                    ) : null}
                  </article>
                );
              })}
            </div>
          );
        })}
      </div>
      <SectionDetail
        slot={slots.find((item) => item.id === selectedId) ?? null}
        profile={profile}
        busy={busy}
        placeId={placeId}
        setPlaceId={setPlaceId}
        onScan={() => setScanning(true)}
        onStart={(slot) =>
          void run(async () => {
            const place = PLACES.find((item) => item.id === placeId) ?? PLACES[0];
            const fix = await readFix();
            if (haversineMeters(place.lat, place.lng, fix.lat, fix.lng) > CLASS_RADIUS) {
              throw new Error(`You have to be inside ${place.label} before this class can start.`);
            }
            const opened = await startSlot({
              data: { slotId: slot.id, place: place.id, mentorLat: fix.lat, mentorLng: fix.lng, mentorAccuracy: fix.accuracy },
            });
            await navigate({ to: "/s/$code", params: { code: opened.joinCode } });
          })
        }
        run={run}
      />
      {scanning ? <QrScanner onClose={() => setScanning(false)} onCode={(code) => void navigate({ to: "/s/$code", params: { code } })} /> : null}
    </section>
  );
}

function SectionDetail({
  slot,
  profile,
  busy,
  placeId,
  setPlaceId,
  onScan,
  onStart,
  run,
}: {
  slot: SlotDTO | null;
  profile: ProfileDTO;
  busy: boolean;
  placeId: PlaceId;
  setPlaceId: (id: PlaceId) => void;
  onScan: () => void;
  onStart: (slot: SlotDTO) => void;
  run: (task: () => Promise<void>) => Promise<void>;
}) {
  if (!slot) {
    return <Note>Tap a section to confirm the same week, date, time, and seats that the other roles see.</Note>;
  }
  const seats = Array.from({ length: 6 }, (_, index) => slot.names[index] ?? null);
  const full = slot.taken >= 6;
  return (
    <div className="rounded-2xl border border-brand bg-paper p-4">
      <p className="text-xs font-medium text-brand">This section · live</p>
      <h3 className="mt-1 text-xl font-bold">
        W{slot.weekNo} · {slot.date} · {slot.start}–{slot.end}
      </h3>
      <p className="text-sm text-ink-soft">
        {slot.table} · {slot.courseCode} · {slot.teacherName ? `Mentor ${slot.teacherName}` : "No mentor yet"}
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {seats.map((name, index) => (
          <li key={index} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
            <span>Seat {index + 1}</span>
            <span className={name ? "font-medium text-brand" : "text-sage"}>{name ?? "Free"}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-start gap-2">
        {profile.role === "mentor" && !slot.teaching && !slot.teacherName ? (
          <PrimaryButton disabled={busy} onClick={() => void run(() => chooseSection({ data: { slotId: slot.id, take: true } }).then(() => undefined))}>
            Teach this
          </PrimaryButton>
        ) : null}
        {profile.role === "mentor" && slot.teaching ? (
          <MentorStart slot={slot} busy={busy} placeId={placeId} setPlaceId={setPlaceId} onStart={() => onStart(slot)} />
        ) : null}
      </div>
    </div>
  );
}

export function ScanQrButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="space-y-1">
      <button type="button" onClick={onClick} className="inline-flex h-11 items-center rounded-lg border border-brand bg-paper px-4 text-sm font-semibold text-brand">
        Scan QR
      </button>
      <p className="text-xs text-muted">scan QR from mentor</p>
    </div>
  );
}

function MentorStart({
  slot,
  busy,
  placeId,
  setPlaceId,
  onStart,
}: {
  slot: SlotDTO;
  busy: boolean;
  placeId: PlaceId;
  setPlaceId: (id: PlaceId) => void;
  onStart: () => void;
}) {
  return (
    <div className="space-y-2">
      <span className="inline-flex h-11 items-center rounded-lg border border-brand px-4 text-sm font-semibold text-brand">Booked</span>
      {slot.joinCode ? (
        <Link to="/s/$code" params={{ code: slot.joinCode }} className="inline-flex h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-paper">
          Open class
        </Link>
      ) : (
        <>
          <div className="flex flex-wrap gap-1">
            {PLACES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPlaceId(item.id)}
                className={`h-8 rounded-md border px-2 text-xs ${placeId === item.id ? "border-brand font-semibold text-brand" : "border-line text-muted"}`}
              >
                {item.id === "b7" ? "B7" : "Home"}
              </button>
            ))}
          </div>
          <PrimaryButton disabled={busy} onClick={onStart}>
            Start class now
          </PrimaryButton>
        </>
      )}
    </div>
  );
}

export function QrScanner({ onClose, onCode }: { onClose: () => void; onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    const read = (value: string) => {
      const match = value.match(/\/s\/([A-Za-z0-9]{6})/i) ?? value.match(/\b([A-Za-z0-9]{6})\b/);
      if (!match) return false;
      onCode(match[1].toUpperCase());
      return true;
    };
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
        if (!Detector) {
          setError("This browser cannot scan a QR. Type the class code instead.");
          return;
        }
        const detector = new Detector({ formats: ["qr_code"] });
        const tick = async () => {
          if (stop || !videoRef.current) return;
          try {
            const found = await detector.detect(videoRef.current);
            if (found[0] && read(found[0].rawValue)) return;
          } catch {
            // The next frame tries again.
          }
          timer = window.setTimeout(() => void tick(), 400);
        };
        timer = window.setTimeout(() => void tick(), 400);
      } catch {
        if (!stop) setError("Allow the camera, then scan the QR from the mentor.");
      }
    })();
    return () => {
      stop = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onCode]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4">
      <div className="w-full max-w-sm space-y-3 rounded-2xl bg-paper p-4">
        <h3 className="text-lg font-bold">Scan QR from mentor</h3>
        <video ref={videoRef} muted playsInline className="aspect-square w-full rounded-xl bg-ink object-cover" />
        {error ? <Note tone="bad">{error}</Note> : <p className="text-sm text-muted">Point the camera at the class QR.</p>}
        <GhostButton onClick={onClose}>Close</GhostButton>
      </div>
    </div>
  );
}
