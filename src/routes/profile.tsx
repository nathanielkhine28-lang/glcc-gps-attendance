import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Field, inputClass, Note, PrimaryButton, Shell } from "@/components/shell";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getProfile, setRecordId, type ProfileDTO } from "@/lib/presence.functions";
import { roleLabel } from "@/lib/rules";

export const Route = createFileRoute("/profile")({ component: ProfilePage });

function ProfilePage() {
  const { user } = useCurrentUserState();
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getProfile().then((row) => {
      setProfile(row);
      setCode(row?.studentCode && row.studentCode.length <= 20 ? row.studentCode : "");
    }).catch(() => setProfile(null));
  }, []);

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await setRecordId({ data: { studentCode: code } });
      setProfile(await getProfile());
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the ID.");
    } finally {
      setBusy(false);
    }
  }

  const idLabel = profile?.role === "mentor" ? "Mentor ID" : profile?.role === "student" ? "Student ID" : "Team-leader ID";

  return (
    <Shell>
      <div className="mx-auto max-w-md space-y-4">
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-lg">
          <div className="border-b border-line px-6 py-4">
            <h1 className="text-xl font-semibold">Your Profile</h1>
          </div>
          <dl className="space-y-3 px-6 py-5 text-sm">
            <div>
              <dt className="text-muted">Name</dt>
              <dd className="font-medium">{profile?.displayName || user?.displayName || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Email</dt>
              <dd className="font-medium">{user?.primaryEmail ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Role</dt>
              <dd className="font-medium">{profile?.role === "admin" ? "Admin" : roleLabel(profile?.role)}</dd>
            </div>
          </dl>
        </div>
        <form onSubmit={(event) => void onSave(event)} className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-lg">
          <Field label={idLabel}>
            <input className={inputClass} value={code} onChange={(event) => setCode(event.target.value)} required minLength={4} maxLength={20} />
          </Field>
          <p className="text-sm text-ink-soft">This is the ID on the attendance sheet. It is not the long account key.</p>
          {error ? <Note tone="bad">{error}</Note> : null}
          {saved ? <Note tone="good">Saved. New check-ins use this ID.</Note> : null}
          <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving…" : "Save ID"}</PrimaryButton>
        </form>
      </div>
    </Shell>
  );
}