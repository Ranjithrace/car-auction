import { useState, type ReactNode } from "react";
import { Button, Status, PageTitle, Card } from "../../../components/ui/index";
import { Support } from "./SupportRequestsPage";
import type { Page } from "../../../types/navigation";

export function SupportDetails({
  go,
  setModal,
}: {
  go: (p: Page) => void;
  setModal: (m: "support-cancel") => void;
}) {
  return (
    <main className="narrow container">
      <PageTitle
        back={() => go("support")}
        eyebrow="Support request SR-1048"
        title="Payment receipt not available"
        actions={<Status>Open</Status>}
      />
      <Card>
        <div className="support-meta">
          <div>
            <span>Created</span>
            <strong>11 Jun 2025, 09:42</strong>
          </div>
          <div>
            <span>Last updated</span>
            <strong>12 Jun 2025, 11:15</strong>
          </div>
        </div>
        <div className="support-message">
          <span>Description</span>
          <p>
            I completed payment for the Mercedes-Benz auction, but the receipt link did not appear
            in my payment history. Please help me access it.
          </p>
        </div>
        <div className="support-message response">
          <span>Support response</span>
          <p>
            Thank you, Maya. We are checking the payment record and will update this request
            shortly.
          </p>
        </div>
        <div className="form-actions">
          <Button variant="danger" onClick={() => setModal("support-cancel")}>
            Cancel request
          </Button>
        </div>
      </Card>
    </main>
  );
}
