import { createFileRoute } from "@tanstack/react-router";
import { Article } from "@/components/shell";

export const Route = createFileRoute("/publications")({ component: PublicationsPage });

const papers = [
  {
    title: "Peer-assisted English at the language center",
    note: "How PAL sessions pair mentors with undergraduate students for speaking practice.",
  },
  {
    title: "Classroom presence without a paper sheet",
    note: "A GPS fence, a one-minute weak-connection window, and an exported receipt for each class.",
  },
  {
    title: "Intercultural communication workshops",
    note: "Programs that sit beside RSU language courses such as IRS127 and RSU127.",
  },
];

function PublicationsPage() {
  return (
    <Article
      title="GLCC Publications"
      lede="Publications, research notes, and resources for language learning at the center."
    >
      <ul className="space-y-4">
        {papers.map((paper) => (
          <li key={paper.title} className="rounded-xl border border-line bg-mist p-4">
            <p className="font-semibold text-ink">{paper.title}</p>
            <p className="mt-1 text-sm">{paper.note}</p>
          </li>
        ))}
      </ul>
    </Article>
  );
}
