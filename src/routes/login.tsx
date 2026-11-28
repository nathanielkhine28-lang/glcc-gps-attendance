import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Field, inputClass, Note, PrimaryButton, Shell } from "@/components/shell";
import { authClient, authEnabled } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { saveProfile } from "@/lib/presence.functions";
import type { Origin, Role } from "@/lib/rules";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { next?: string; mode?: "in" | "up"; role?: Role } => {
    const nextRaw = typeof search.next === "string" ? search.next : "";
    const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : undefined;
    const mode = search.mode === "in" || search.mode === "up" ? search.mode : undefined;
    const role = search.role === "student" || search.role === "mentor" || search.role === "team-leader" ? search.role : undefined;
    return { next, mode, role };
  },
  component: LoginPage,
});

function storeBearer(response?: Response, token?: string | null) {
  const fromHeader = response?.headers.get("set-auth-token") ?? null;
  const value = fromHeader || token || null;
  if (!value) return;
  try {
    sessionStorage.setItem("grok-auth.bearer-token", value);
  } catch {
    /* ignore */
  }
}

const ADMIN_EMAIL = "admin@glcc.rsu.ac.th";
const ADMIN_PASSWORD = "Admin1234";

function LoginPage() {
  const search = Route.useSearch();
  const next = search.next ?? "/desk";
  const navigate = useNavigate();
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">(search.mode ?? "in");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>(search.role ?? "student");
  const [studentCode, setStudentCode] = useState("");
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (search.mode) setMode(search.mode);
    if (search.role) setRole(search.role);
  }, [search.mode, search.role]);

  useEffect(() => {
    if (!isPending && user) void navigate({ href: next });
  }, [isPending, user, navigate, next]);

  async function signIn(emailValue: string, passwordValue: string) {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.signIn.email(
        { email: emailValue, password: passwordValue },
        { onSuccess: (ctx) => storeBearer(ctx.response) },
      );
      if (result.error) throw new Error(result.error.message ?? "Those details did not match.");
      storeBearer(undefined, result.data?.token);
      await authClient.getSession();
      window.location.assign(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "up") {
      setBusy(true);
      setError(null);
      try {
        const result = await authClient.signUp.email(
          { email, password, name },
          { onSuccess: (ctx) => storeBearer(ctx.response) },
        );
        if (result.error) throw new Error(result.error.message ?? "Could not create the account.");
        storeBearer(undefined, result.data?.token);
        await authClient.getSession();
        if (role === "student" && !origin) throw new Error("Choose Thai or Non-Thai.");
        await saveProfile({ data: { role, displayName: name, studentCode, origin } });
        window.location.assign(next);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
        setBusy(false);
      }
      return;
    }
    await signIn(email, password);
  }

  return (
    <Shell>
      <div className="mx-auto grid max-w-md gap-5 py-4">
        <div>
          <h1 className="text-4xl font-bold">{mode === "up" ? "Create an account" : "Log in"}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {search.next?.startsWith("/s/")
              ? "Sign in with the account you already created. You will confirm Thai or Non-Thai, then allow location to join the class."
              : "Welcome to the GLCC PAL Center. Sign in with your university email, or create a Student, Mentor, or Team-Leader account."}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-line/60 p-1">
          <button type="button" onClick={() => setMode("up")} className={`h-10 rounded-xl text-sm font-medium ${mode === "up" ? "bg-panel text-ink" : "text-ink-soft"}`}>
            New account
          </button>
          <button type="button" onClick={() => setMode("in")} className={`h-10 rounded-xl text-sm font-medium ${mode === "in" ? "bg-panel text-ink" : "text-ink-soft"}`}>
            Sign in
          </button>
        </div>
        <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
          {mode === "up" ? (
            <>
              <Field label="Name on the receipt">
                <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-ink-soft">Role</legend>
                <div className="grid grid-cols-3 gap-2">
                  {(["student", "mentor", "team-leader"] as Role[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setRole(item)}
                      className={`h-11 rounded-lg border px-1 text-xs ${role === item ? "border-brand bg-brand text-paper" : "border-line bg-panel text-ink"}`}
                    >
                      {item === "team-leader" ? "Team-leader" : item}
                    </button>
                  ))}
                </div>
              </fieldset>
              {role === "student" ? (
                <>
                  <Field label="Student ID">
                    <input className={inputClass} value={studentCode} onChange={(e) => setStudentCode(e.target.value)} required minLength={4} maxLength={20} />
                  </Field>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium text-ink-soft">Thai or Non-Thai</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {(["thai", "non-thai"] as Origin[]).map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setOrigin(item)}
                          className={`h-11 rounded-lg border text-sm ${origin === item ? "border-brand bg-brand text-paper" : "border-line bg-panel text-ink"}`}
                        >
                          {item === "thai" ? "Thai" : "Non-Thai"}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </>
              ) : (
                <Field label={role === "mentor" ? "Mentor ID" : "Team-leader ID"}>
                  <input className={inputClass} value={studentCode} onChange={(e) => setStudentCode(e.target.value)} required minLength={4} maxLength={20} />
                </Field>
              )}
            </>
          ) : null}
          <Field label="Email">
            <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Password">
            <input className={inputClass} type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </Field>
          {error ? <Note tone="bad">{error}</Note> : null}
          <PrimaryButton type="submit" disabled={busy || !authEnabled}>
            {busy ? "Working…" : mode === "up" ? "Create account" : "Sign in"}
          </PrimaryButton>
          {mode === "in" ? (
            <button
              type="button"
              disabled={busy || !authEnabled}
              onClick={() => void signIn(ADMIN_EMAIL, ADMIN_PASSWORD)}
              className="flex h-11 w-full items-center justify-center rounded-lg border border-brand text-sm font-semibold text-brand"
            >
              Sign in as admin
            </button>
          ) : null}
        </form>
      </div>
    </Shell>
  );
}
