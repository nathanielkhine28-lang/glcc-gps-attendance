import { createFileRoute, Link } from "@tanstack/react-router";
import { Article } from "@/components/shell";

export const Route = createFileRoute("/programs")({ component: ProgramsPage });

function ProgramsPage() {
  return (
    <Article
      title="Programs"
      lede="Mentoring, workshops, and classroom sessions run by GLCC PAL Center."
    >
      <p><strong className="text-ink">Undergraduate mentoring.</strong> Students book a mentor, practice speaking, and follow a weekly plan.</p>
      <p><strong className="text-ink">Language workshops.</strong> Short classes on campus. Attendance is taken with GPS so the record matches who was actually in the room.</p>
      <p><strong className="text-ink">Team-leaders.</strong> Admins and team-leaders can export the class receipt after a session ends.</p>
      <p>
        <Link to="/login" search={{ mode: "up", role: "student", next: "/desk" }} className="font-semibold text-brand">
          Register and join a class →
        </Link>
      </p>
    </Article>
  );
}
