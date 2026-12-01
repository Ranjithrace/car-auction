import { Card, Button, Icon, Status, PageTitle } from "../../../components/ui";

import type { Receipt as ReceiptData, Payment } from "../api/paymentsApi";

import { money } from "./PaymentHistoryPage";

export function Receipt({
  receipt: r,
  payment: p,
  back,
}: {
  receipt: ReceiptData;
  payment: Payment;
  back: () => void;
}) {
  const billing = r.billing_address_snapshot;

  return (
    <>
      <PageTitle
        back={back}
        eyebrow="Payment receipt"
        title="Your receipt"
        copy="Keep a copy of your completed auction payment."
        actions={<Button onClick={() => window.print()}>Print receipt</Button>}
      />

      <Card className="receipt">
        <div className="receipt-brand">
          <div className="receipt-brand-name">
            <Icon name="car" size={32} />

            <div>
              <h2>Car Auction</h2>
              <p>Payment receipt</p>
            </div>
          </div>

          <Status>Successful</Status>
        </div>

        <div className="receipt-meta">
          <div>
            <span>Receipt number</span>
            <strong>{r.receipt_number}</strong>
          </div>

          <div>
            <span>Date issued</span>
            <strong>{new Date(r.issued_at).toLocaleDateString()}</strong>
          </div>
        </div>

        <div className="receipt-bill">
          <span>Billed to</span>
          <strong>{r.billed_name_snapshot}</strong>

          <p>
            {billing.address_line}
            <br />
            {billing.city}, {billing.postal_code}
            <br />
            {billing.country}
          </p>
        </div>

        <div className="receipt-line">
          <div>
            <strong>{p.auction_title}</strong>
            <span>Completed auction purchase</span>
          </div>

          <strong>{money(r.total_amount)}</strong>
        </div>

        <div className="receipt-total">
          <span>Total paid</span>
          <strong>{money(r.total_amount)}</strong>
        </div>

        <div className="receipt-reference">
          <span>Payment reference</span>
          <p>{p.provider_reference || `PAY-${p.id}`}</p>
        </div>

        <div className="receipt-foot">
          <div>
            <strong>Payment received</strong>
            <p>Thank you for your purchase.</p>
          </div>

          <Icon name="check" size={26} />
        </div>
      </Card>

      <div className="form-actions receipt-actions">
        <Button variant="secondary" onClick={back}>
          Back to payment details
        </Button>
      </div>
    </>
  );
}
