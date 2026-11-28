import { createFileRoute, Link } from "@tanstack/react-router";
import { Article } from "@/components/shell";

export const Route = createFileRoute("/about")({ component: AboutPage });

function AboutPage() {
  return (
    <Article
      title="About GLCC PAL"
      lede="Peer-assisted learning for English, mentorship, and cultural exchange at Rangsit University."
    >
      <p>
        GLCC PAL Center connects students with mentors so they can practice English, join campus programs, and learn across cultures. The center is part of Rangsit University's international community in Mueang Ek, Pathum Thani.
      </p>
      <p>
        Classroom attendance now uses the phone's location. A mentor locks the room, students join with a code, and presence only counts inside the fence.
      </p>
      <p>
        <Link to="/desk" className="font-semibold text-brand">Open GPS attendance →</Link>
      </p>
    </Article>
  );
}
