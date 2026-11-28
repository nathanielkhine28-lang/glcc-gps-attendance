import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/links")({ component: LinksPage });

const FORMS = ["Pre-test", "Questionnaire", "Consent Form", "Post-test"];

function LinksPage() {
  return (
    <Shell>
      <div className="mx-auto max-w-3xl rounded-lg border border-line bg-white p-6 shadow-md">
        <h1 className="text-2xl font-bold">Team-Leader Links</h1>
        <p className="mt-2 text-sm text-ink-soft">These are the center's forms. They are not connected to this demo yet.</p>
        <ul className="mt-6 divide-y divide-line">
          {FORMS.map((name) => (
            <li key={name} className="flex items-center justify-between py-3 text-sm">
              <span className="font-medium">{name}</span>
              <span className="text-muted">Not connected</span>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
