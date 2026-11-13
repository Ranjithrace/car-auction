import { useState, type ReactNode } from "react";
import { Icon, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { formatMoney } from "../../../data/mockData";

export function Receipt({ go }: { go: (p: Page) => void }) {
  return (
    <main className="receipt-page container">
      <PageTitle
        back={() => go("payment-details")}
        eyebrow="Payment receipt"
        title="Receipt RCT-2025-00981"
      />
      <Card className="receipt">
        <div className="receipt-brand">
          <div className="brand">
            <span className="brand-mark">
              <Icon name="gavel" />
            </span>
            <span>
              CAR<span>AUCTION</span>
            </span>
          </div>
          <Status>Paid</Status>
        </div>
        <div className="receipt-meta">
          <div>
            <span>Receipt number</span>
            <strong>RCT-2025-00981</strong>
          </div>
          <div>
            <span>Issue date</span>
            <strong>10 June 2025</strong>
          </div>
        </div>
        <div className="receipt-bill">
          <span>Billed to</span>
          <strong>Maya Chen</strong>
          <p>
            42 Kensington Park Road
            <br />
            London, W11 3BU
            <br />
            United Kingdom
          </p>
        </div>
        <div className="receipt-line">
          <div>
            <strong>2019 Mercedes-Benz AMG GT R</strong>
            <span>Winning bid · Auction AU-79442</span>
          </div>
          <strong>{formatMoney(124000)}</strong>
        </div>
        <div className="receipt-total">
          <span>Total paid</span>
          <strong>{formatMoney(124000)}</strong>
        </div>
        <div className="receipt-foot">
          <span>Payment reference</span>
          <strong>PSP-7X9K-284103</strong>
        </div>
      </Card>
    </main>
  );
}
