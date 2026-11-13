import { useState, type ReactNode } from "react";
import { Button, Status, Field, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { formatMoney } from "../../../data/mockData";

export function CancellationReview({
  go,
  notify,
}: {
  go: (p: Page) => void;
  notify: (m: string) => void;
}) {
  const [decision, setDecision] = useState("");
  return (
    <main className="narrow container">
      <PageTitle
        back={() => go("admin-cancellations")}
        eyebrow="Administrative review"
        title="Auction cancellation request"
        copy="Request ACR-00219"
      />
      <Card>
        <div className="review-head">
          <Status>Pending</Status>
          <h2>2020 Lamborghini Huracán EVO</h2>
          <p>Requested by Daniel Reed on 12 Jun 2025 at 10:18</p>
        </div>
        <div className="summary-list">
          <div>
            <span>Current auction status</span>
            <strong>Active</strong>
          </div>
          <div>
            <span>Current highest bid</span>
            <strong>{formatMoney(213500)}</strong>
          </div>
          <div className="wide">
            <span>Cancellation reason</span>
            <strong>
              Vehicle developed a mechanical issue and should not remain available for bidding.
            </strong>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!decision) return;
            notify(`Cancellation request ${decision.toLowerCase()}`);
            go("admin-cancellations");
          }}
          className="form-stack"
        >
          <Field label="Decision reason">
            <textarea required rows={5} placeholder="Record the reason for your decision…" />
          </Field>
          <div className="decision-actions">
            <Button variant="danger" onClick={() => setDecision("Rejected")} type="submit">
              Reject request
            </Button>
            <Button onClick={() => setDecision("Approved")} type="submit">
              Approve cancellation
            </Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
