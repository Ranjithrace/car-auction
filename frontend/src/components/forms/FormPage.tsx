import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon, Button, PageTitle, Card } from "../ui/index";
import { beginSubmission } from "./submissionLock";
import "./formPage.css";

export function FormPage({
  back,
  eyebrow,
  title,
  copy,
  children,
  onSubmit,
  submit,
}: {
  back: () => void;
  eyebrow: string;
  title: string;
  copy: string;
  children: ReactNode;
  onSubmit: (data: FormData) => void | Promise<void>;
  submit: string;
}) {
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const release = beginSubmission(inFlight);
    if (!release) return;
    try {
      const result = onSubmit(new FormData(event.currentTarget));
      if (result) {
        setPending(true);
        await result;
      }
    } finally {
      release();
      setPending(false);
    }
  }

  return (
    <main className="narrow container">
      <PageTitle back={pending ? undefined : back} eyebrow={eyebrow} title={title} copy={copy} />
      <Card>
        <form onSubmit={submitForm} aria-busy={pending}>
          <fieldset className="form-stack form-page-fields" disabled={pending}>
            {children}
            <div className="form-actions">
              <Button variant="secondary" onClick={back} disabled={pending}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : submit}</Button>
            </div>
          </fieldset>
        </form>
      </Card>
    </main>
  );
}

export function Empty({ title, copy, action }: { title: string; copy: string; action: ReactNode }) {
  return (
    <Card className="empty">
      <span>
        <Icon name="heart" size={28} />
      </span>
      <h2>{title}</h2>
      <p>{copy}</p>
      {action}
    </Card>
  );
}
