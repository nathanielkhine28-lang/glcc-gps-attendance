import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getProfile } from "@/lib/presence.functions";
import type { PresenceStatus } from "@/lib/rules";
import { statusLabel } from "@/lib/rules";

export function Shell({ children, bleed = false }: { children: ReactNode; bleed?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <SiteHeader />
      <main className={bleed ? "flex-1" : "mx-auto w-full max-w-5xl flex-1 px-4 py-8"}>{children}</main>
      <SiteFooter />
    </div>
  );
}

function SiteHeader() {
  const { user, isPending } = useCurrentUserState();
  const [open, setOpen] = useState(false);
  const [teamLeader, setTeamLeader] = useState(false);
  const navLink = "inline-flex h-9 items-center rounded-md border border-brand bg-brand px-2 text-xs font-medium text-paper sm:px-3 sm:text-sm lg:h-10 lg:px-4";

  useEffect(() => {
    if (!user) {
      setTeamLeader(false);
      return;
    }
    let stop = false;
    void getProfile()
      .then((profile) => {
        if (!stop) setTeamLeader(profile?.role === "team-leader");
      })
      .catch(() => {
        if (!stop) setTeamLeader(false);
      });
    return () => {
      stop = true;
    };
  }, [user]);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper shadow-sm">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-3 py-2 lg:px-6">
        <Link to="/" className="flex items-center gap-2">
          <img src="/images/logo.png" alt="RSU logo" className="h-10 w-10 md:h-12 md:w-12" />
          <span className="text-sm font-bold tracking-wider text-brand md:text-base lg:text-2xl">
            GLCC
            <span className="block text-xs font-normal tracking-normal text-muted">PAL Center</span>
          </span>
        </Link>
        <nav className="flex items-center gap-2">
          {teamLeader ? (
            <>
              <Link to="/desk" className={navLink}>Home</Link>
              <Link to="/newsletter" className={navLink}>Portal</Link>
              <Link to="/links" className={navLink}>Links</Link>
              <Link to="/profile" className={navLink}>Profile</Link>
            </>
          ) : (
            <Link
              to="/desk"
              className="inline-flex h-9 items-center rounded-md border border-brand px-2 text-xs font-medium text-brand sm:px-3 sm:text-sm lg:h-10"
            >
              {user ? "Home" : "Attendance"}
            </Link>
          )}
          {isPending ? (
            <span className="h-9 w-20 animate-pulse rounded-md bg-line" />
          ) : user ? (
            <UserButton />
          ) : (
            <>
              <Link
                to="/login"
                search={{ mode: "in", next: "/desk" }}
                className="inline-flex h-9 items-center rounded-md border border-brand bg-brand px-3 text-sm font-medium text-paper lg:h-10 lg:px-4"
              >
                Log In
              </Link>
              <div className="relative">
                <button
                  type="button"
                  className="inline-flex h-9 items-center rounded-md border border-brand bg-brand px-3 text-sm font-medium text-paper lg:h-10 lg:px-4"
                  onClick={() => setOpen((value) => !value)}
                >
                  Register
                </button>
                {open ? (
                  <div className="absolute right-0 z-10 mt-2 w-44 rounded-md border border-line bg-paper py-1 shadow-lg">
                    <Link
                      to="/login"
                      search={{ mode: "up", role: "student", next: "/desk" }}
                      className="block px-4 py-2 text-sm text-ink hover:bg-mist"
                      onClick={() => setOpen(false)}
                    >
                      Student
                    </Link>
                    <Link
                      to="/login"
                      search={{ mode: "up", role: "mentor", next: "/desk" }}
                      className="block px-4 py-2 text-sm text-ink hover:bg-mist"
                      onClick={() => setOpen(false)}
                    >
                      Mentor
                    </Link>
                    <Link
                      to="/login"
                      search={{ mode: "up", role: "team-leader", next: "/desk" }}
                      className="block px-4 py-2 text-sm text-ink hover:bg-mist"
                      onClick={() => setOpen(false)}
                    >
                      Team-leader
                    </Link>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="bg-footer text-paper">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-bold tracking-wider">GLCC PAL Center</p>
          <p className="mt-2 text-sm leading-relaxed text-footer-muted">
            Enhancing English communication skills through peer assisted learning and mentorship at Rangsit University.
          </p>
        </div>
        <div>
          <p className="font-bold">Quick Links</p>
          <ul className="mt-2 space-y-2 text-sm text-footer-muted">
            <li><Link to="/about" className="hover:text-paper">About Us</Link></li>
            <li><Link to="/login" search={{ mode: "up", role: "mentor", next: "/desk" }} className="hover:text-paper">Mentorship Program</Link></li>
            <li><Link to="/publications" className="hover:text-paper">Publications</Link></li>
            <li><Link to="/newsletter" className="hover:text-paper">Newsletter</Link></li>
            <li><Link to="/desk" className="hover:text-paper">GPS Attendance</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-bold">Programs</p>
          <ul className="mt-2 space-y-2 text-sm text-footer-muted">
            <li><Link to="/programs" className="hover:text-paper">Undergraduate Mentoring</Link></li>
            <li><Link to="/login" search={{ mode: "up", role: "team-leader", next: "/desk" }} className="hover:text-paper">Become a Team-Leader</Link></li>
            <li><Link to="/programs" className="hover:text-paper">Language Workshops</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-bold">Contact Us</p>
          <ul className="mt-2 space-y-2 text-sm text-footer-muted">
            <li>Email: superduperreadyeddie@rsu.ac.th</li>
            <li>Phone: -</li>
            <li>Address: 52/347, Mueang Ek, Pathum Thani 12000, Thailand</li>
          </ul>
        </div>
      </div>
      <p className="mx-auto max-w-7xl px-4 pb-8 text-sm text-footer-muted">
        © 2026 GLCC
        <br />
        Designed by ICT Students. All rights reserved.
      </p>
    </footer>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-ink-soft">
      <span>{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "h-12 w-full rounded-lg border border-line bg-panel px-3 text-base text-ink outline-none focus:border-brand";

export function PrimaryButton({
  children,
  type = "button",
  disabled,
  onClick,
}: {
  children: ReactNode;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-12 items-center justify-center rounded-lg bg-brand px-4 font-semibold text-paper hover:bg-brand-deep disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  type = "button",
  disabled,
  onClick,
}: {
  children: ReactNode;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-12 items-center justify-center rounded-lg border border-line bg-panel px-4 font-medium text-ink disabled:opacity-50"
    >
      {children}
    </button>
  );
}

const chipTone: Record<PresenceStatus, string> = {
  present: "bg-sage-soft text-sage",
  weak: "bg-amber-soft text-amber",
  absent: "bg-rust-soft text-rust",
};

export function StatusChip({ status }: { status: PresenceStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${chipTone[status]}`}>
      {statusLabel(status)}
    </span>
  );
}

export function Note({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "bad" | "good" }) {
  const toneClass =
    tone === "bad" ? "bg-rust-soft text-rust" : tone === "good" ? "bg-sage-soft text-sage" : "border border-line bg-mist text-ink-soft";
  return <p className={`rounded-xl px-3 py-2 text-sm ${toneClass}`}>{children}</p>;
}

export function Article({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <Shell>
      <article className="mx-auto max-w-3xl space-y-4">
        <p className="text-sm font-medium tracking-wide text-brand">GLCC PAL Center</p>
        <h1 className="text-4xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="text-lg leading-relaxed text-ink-soft">{lede}</p>
        <div className="space-y-3 text-base leading-relaxed text-ink-soft">{children}</div>
      </article>
    </Shell>
  );
}
