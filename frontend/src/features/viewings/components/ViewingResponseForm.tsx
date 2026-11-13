import { useState, type ReactNode } from "react";
import { Button, Field, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function ViewingResponse({
  go,
  setStatus,
  notify,
}: {
  go: (p: Page) => void;
  setStatus: (s: string) => void;
  notify: (m: string) => void;
}) {
  const [response, setResponse] = useState("Accepted");
  return (
    <main className="narrow container">
      <PageTitle
        back={() => go("seller-viewings")}
        eyebrow="Seller response"
        title="Respond to viewing request"
        copy="2020 Lamborghini Huracán EVO"
      />
      <Card>
        <div className="request-summary">
          <div>
            <span>Requested by</span>
            <strong>Maya Chen</strong>
          </div>
          <div>
            <span>Requested date & time</span>
            <strong>18 Jun 2025, 14:30</strong>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStatus(response);
            notify(`Viewing request ${response.toLowerCase()}`);
            go("seller-viewings");
          }}
          className="form-stack"
        >
          <Field label="Response">
            <select value={response} onChange={(e) => setResponse(e.target.value)}>
              <option>Accepted</option>
              <option>Rejected</option>
              <option>Alternative suggested</option>
            </select>
          </Field>
          {response === "Alternative suggested" && (
            <Field label="Suggested date and time">
              <input type="datetime-local" defaultValue="2025-06-19T11:00" />
            </Field>
          )}
          {response === "Rejected" && (
            <Field label="Rejection reason">
              <textarea
                required
                rows={4}
                placeholder="Explain why this viewing cannot be arranged…"
              />
            </Field>
          )}
          <div className="form-actions">
            <Button variant="secondary" onClick={() => go("seller-viewings")}>
              Cancel
            </Button>
            <Button type="submit">Send response</Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
