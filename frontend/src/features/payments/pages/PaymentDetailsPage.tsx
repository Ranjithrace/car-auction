import { useState, type ReactNode } from "react";
import { Button, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { formatMoney } from "../../../data/mockData";

export function PaymentDetails({ go }: { go: (p: Page) => void }) {
  return (
    <main className="narrow container">
      <PageTitle
        back={() => go("payments")}
        eyebrow="Payment details"
        title="Payment PAY-92581"
        actions={<Status>Successful</Status>}
      />
      <Card>
        <div className="payment-total">
          <span>Total paid</span>
          <strong>{formatMoney(124000)}</strong>
          <p>2019 Mercedes-Benz AMG GT R</p>
        </div>
        <div className="summary-list">
          <div>
            <span>Auction</span>
            <strong>AU-79442</strong>
          </div>
          <div>
            <span>Status</span>
            <strong>Successful</strong>
          </div>
          <div>
            <span>Created</span>
            <strong>10 Jun 2025, 16:22</strong>
          </div>
          <div>
            <span>Completed</span>
            <strong>10 Jun 2025, 16:24</strong>
          </div>
          <div className="wide">
            <span>Payment reference</span>
            <strong>PSP-7X9K-284103</strong>
          </div>
        </div>
        <div className="form-actions">
          <Button onClick={() => go("receipt")}>View receipt</Button>
        </div>
      </Card>
    </main>
  );
}
