import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Article, Field, inputClass, Note, PrimaryButton } from "@/components/shell";

export const Route = createFileRoute("/newsletter")({ component: NewsletterPage });

function NewsletterPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  return (
    <Article
      title="GLCC Newsletter"
      lede="Get matched with experienced mentors who can help you improve your English skills and navigate cultural differences."
    >
      <p>Leave your university email and the center will send program news, workshop dates, and mentoring openings.</p>
      {done ? (
        <Note tone="good">You are on the list for {email}.</Note>
      ) : (
        <form
          className="max-w-md space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            setDone(true);
          }}
        >
          <Field label="Email">
            <input className={inputClass} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <PrimaryButton type="submit">Subscribe</PrimaryButton>
        </form>
      )}
    </Article>
  );
}
