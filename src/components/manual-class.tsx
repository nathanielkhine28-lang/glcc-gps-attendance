import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Fence } from "@/components/fence";
import { Field, GhostButton, inputClass, Note, PrimaryButton } from "@/components/shell";
import { COURSE_SHEETS, WEEKS } from "@/lib/book";
import { CLASS_RADIUS, PLACES, readFix, type Fix, type PlaceId } from "@/lib/geo";
import { openDuty, openSession } from "@/lib/presence.functions";
import { clockMinutes, formatSpan, haversineMeters } from "@/lib/rules";

export function ManualClass({
  mentorNameDefault,
  title = "Manual create class",
  minutes = 60,
  nameLabel = "Mentor name",
  idLabel = "Mentor ID",
  startOpen = false,
  onCancel,
  onCreated,
}: {
  mentorNameDefault: string;
  title?: string;
  minutes?: number;
  nameLabel?: string;
  idLabel?: string;
  startOpen?: boolean;
  onCancel?: () => void;
  onCreated?: () => void;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(startOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gpsNote, setGpsNote] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<PlaceId>(startOpen ? "here" : "b7");
  const [mentorGps, setMentorGps] = useState<Fix | null>(null);
  const [hereCenter, setHereCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusM, setRadiusM] = useState(CLASS_RADIUS);
  const [courseCode, setCourseCode] = useState("IRS127-900");
  const [weekNo, setWeekNo] = useState(13);
  const [roomLabel, setRoomLabel] = useState(startOpen ? "Current location" : "B7");
  const [mentorName, setMentorName] = useState(mentorNameDefault);
  const [mentorCode, setMentorCode] = useState("");
  const [checkIn, setCheckIn] = useState("09:00");
  const [checkOut, setCheckOut] = useState(minutes === 30 ? "09:30" : "10:00");

  const place = PLACES.find((item) => item.id === placeId) ?? PLACES[0];
  const here = placeId === "here";
  const center = here ? hereCenter : { lat: place.lat, lng: place.lng };
  const fenceRadius = here ? radiusM : CLASS_RADIUS;
  const distance = mentorGps && center ? haversineMeters(center.lat, center.lng, mentorGps.lat, mentorGps.lng) : null;
  const inside = distance != null && distance <= fenceRadius;

  function start() {
    setOpen(true);
    setError(null);
    setGpsNote("Catching GPS…");
    void readFix()
      .then((fix) => {
        setMentorGps(fix);
        setHereCenter((current) => current ?? { lat: fix.lat, lng: fix.lng });
        setGpsNote(null);
      })
      .catch(() => {
        setMentorGps(null);
        setGpsNote("Allow location. You have to be inside the chosen area.");
      });
  }

  useEffect(() => {
    if (startOpen) start();
    // The popup opens once. GPS is caught at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!mentorGps) {
      setError("Allow location first. You have to be inside the chosen area.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const opened = await openSession({
        data: {
          courseCode,
          weekNo,
          roomLabel,
          mentorName,
          mentorCode,
          plannedIn: checkIn,
          plannedOut: checkOut,
          place: placeId,
          radiusM: fenceRadius,
          mentorLat: mentorGps.lat,
          mentorLng: mentorGps.lng,
          mentorAccuracy: mentorGps.accuracy,
          centerLat: center?.lat,
          centerLng: center?.lng,
        },
      });
      if (startOpen) {
        window.location.assign(`/s/${opened.joinCode}`);
        return;
      }
      onCreated?.();
      await navigate({ to: "/s/$code", params: { code: opened.joinCode } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the class.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <section className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          {title === "Create class"
            ? "Open the class from inside the 28 m area. Students scan the QR to join."
            : "Open a class by hand. You have to be inside the 28 m area."}
        </p>
        <div className="mt-4">
          <PrimaryButton onClick={start}>{title}</PrimaryButton>
        </div>
      </section>
    );
  }

  const startMin = clockMinutes(checkIn);
  const endMin = clockMinutes(checkOut);
  const span = startMin == null || endMin == null || endMin <= startMin ? "— check-out has to be later" : formatSpan(endMin - startMin);

  return (
    <form onSubmit={(event) => void onCreate(event)} className="space-y-3 rounded-2xl border border-line bg-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            {startOpen
              ? "This starts on Current location, this phone, not Building B7. The button stays off only until the location is ready. You can still switch to B7 if you are there."
              : "The fence is fixed. Real classes use Rangsit University B7. Home is only for the demo."}
          </p>
        </div>
        <GhostButton
          onClick={() => {
            setOpen(false);
            onCancel?.();
          }}
        >
          Cancel
        </GhostButton>
      </div>
      {error ? <Note tone="bad">{error}</Note> : null}
      {gpsNote ? <Note>{gpsNote}</Note> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {PLACES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setPlaceId(item.id);
              setRoomLabel(item.id === "b7" ? "B7" : item.id === "home" ? "Home demo" : "Current location");
              if (item.id === "here" && mentorGps) setHereCenter({ lat: mentorGps.lat, lng: mentorGps.lng });
            }}
            className={`rounded-xl border px-3 py-3 text-left ${placeId === item.id ? "border-brand bg-brand text-paper" : "border-line bg-paper text-ink"}`}
          >
            <span className="block text-sm font-semibold">{item.label}</span>
            <span className={`mt-1 block text-xs ${placeId === item.id ? "text-paper/80" : "text-muted"}`}>{item.detail}</span>
          </button>
        ))}
      </div>
      {center ? (
        <Fence
          centerLat={center.lat}
          centerLng={center.lng}
          radiusM={fenceRadius}
          dots={[]}
          gps={mentorGps}
          movable={here}
          onMove={(lat, lng) => setHereCenter({ lat, lng })}
        />
      ) : (
        <Note>Allow location so the pin can start on this phone.</Note>
      )}
      {here ? (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-ink-soft">
            Radius {fenceRadius} m
            <input
              className="mt-1 w-full"
              type="range"
              min={15}
              max={150}
              value={fenceRadius}
              onChange={(event) => setRadiusM(Number(event.target.value))}
            />
          </label>
          <GhostButton
            onClick={() => {
              if (!mentorGps) return;
              setHereCenter({ lat: mentorGps.lat, lng: mentorGps.lng });
            }}
          >
            Use this phone again
          </GhostButton>
        </div>
      ) : null}
      <p className="text-xs text-muted">
        {here ? "The fence starts on this phone. Drag the pin if the room is a little off." : "The fence stays on this place."}
        {mentorGps ? ` Location is ready, about ${Math.round(mentorGps.accuracy)} m.` : " Waiting for location."}
      </p>
      {mentorGps && center && !inside ? (
        <Note tone="bad">
          You are outside this area, so the class cannot be created.
          {placeId === "b7" ? " Tap Current location if you are not at B7." : ""}
        </Note>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={nameLabel}>
          <input className={inputClass} value={mentorName} onChange={(event) => setMentorName(event.target.value)} required />
        </Field>
        <Field label={idLabel}>
          <input className={inputClass} value={mentorCode} onChange={(event) => setMentorCode(event.target.value)} required minLength={4} />
        </Field>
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
        <Field label="Room">
          <input className={inputClass} value={roomLabel} onChange={(event) => setRoomLabel(event.target.value)} />
        </Field>
        <Field label="Check-in time">
          <input className={inputClass} type="time" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} required />
        </Field>
        <Field label="Check-out time">
          <input className={inputClass} type="time" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} required />
        </Field>
      </div>
      <p className="text-sm text-ink-soft">Time between {span}. {fenceRadius} m around this point.{here ? " Drag the pin or change the radius." : " The pin does not move."}</p>
      <PrimaryButton type="submit" disabled={busy || !inside}>
        {busy ? "Creating…" : !mentorGps ? "Waiting for location…" : !inside ? "Outside the area" : title}
      </PrimaryButton>
    </form>
  );
}

const SHIFT_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const SHIFT_SLOTS = [
  { label: "09:00-11:00", start: "09:00", end: "11:00" },
  { label: "11:00-13:00", start: "11:00", end: "13:00" },
  { label: "13:00-15:00", start: "13:00", end: "15:00" },
  { label: "15:00-17:00", start: "15:00", end: "17:00" },
];

export function DutyOpen({ nameDefault = "" }: { nameDefault?: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [headForSection, setHeadForSection] = useState(false);
  const [leaderName, setLeaderName] = useState(nameDefault);
  const [leaderCode, setLeaderCode] = useState("");
  const [day, setDay] = useState("Monday");
  const [slot, setSlot] = useState(SHIFT_SLOTS[0].label);
  const [weekNo, setWeekNo] = useState(13);
  const chosen = SHIFT_SLOTS.find((item) => item.label === slot) ?? SHIFT_SLOTS[0];

  async function open(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const fix = await readFix();
      const opened = await openDuty({
        data: {
          place: "here",
          radiusM: CLASS_RADIUS,
          mentorLat: fix.lat,
          mentorLng: fix.lng,
          mentorAccuracy: fix.accuracy,
          centerLat: fix.lat,
          centerLng: fix.lng,
          headForSection,
          leaderName,
          leaderCode,
          day,
          plannedIn: chosen.start,
          plannedOut: chosen.end,
          weekNo,
        },
      });
      await navigate({ to: "/s/$code", params: { code: opened.joinCode } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open duty.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-md">
      <div className="bg-brand px-5 py-4">
        <h2 className="text-xl font-bold text-paper">Create team-leader shift</h2>
      </div>
      <form className="space-y-3 p-5" onSubmit={(event) => void open(event)}>
        <p className="text-sm leading-relaxed text-ink-soft">
          Create the class for the team-leader gathering. Show the QR so the other team-leaders can join, then wait until it is time to teach.
        </p>
        {error ? <Note tone="bad">{error}</Note> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Team-leader name">
            <input className={inputClass} value={leaderName} onChange={(event) => setLeaderName(event.target.value)} required />
          </Field>
          <Field label="Team-leader ID">
            <input className={inputClass} value={leaderCode} onChange={(event) => setLeaderCode(event.target.value)} required minLength={4} />
          </Field>
          <Field label="Day">
            <select className={inputClass} value={day} onChange={(event) => setDay(event.target.value)}>
              {SHIFT_DAYS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Week">
            <select className={inputClass} value={weekNo} onChange={(event) => setWeekNo(Number(event.target.value))}>
              {WEEKS.map((item) => (
                <option key={item} value={item}>W{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Time slot">
            <select className={inputClass} value={slot} onChange={(event) => setSlot(event.target.value)}>
              {SHIFT_SLOTS.map((item) => (
                <option key={item.label}>{item.label}</option>
              ))}
            </select>
          </Field>
        </div>
        <p className="text-sm text-ink-soft">One class for this day, week, and time. The other times can still be created.</p>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={headForSection} onChange={(event) => setHeadForSection(event.target.checked)} />
          Head team-leader for this section
        </label>
        <div className="flex justify-end">
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Creating…" : "Create team-leader shift"}
          </PrimaryButton>
        </div>
      </form>
    </section>
  );
}
