import { useState, type ReactNode } from "react";
import { Icon, Button, PageTitle, Card } from "../ui/index";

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
  onSubmit: () => void;
  submit: string;
}) {
  return (
    <main className="narrow container">
      <PageTitle back={back} eyebrow={eyebrow} title={title} copy={copy} />
      <Card>
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {children}
          <div className="form-actions">
            <Button variant="secondary" onClick={back}>
              Cancel
            </Button>
            <Button type="submit">{submit}</Button>
          </div>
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
