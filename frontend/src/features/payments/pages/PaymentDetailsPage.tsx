import { Card, Button, PageTitle } from "../../../components/ui";

import type { Payment } from "../api/paymentsApi";
import { money } from "./PaymentHistoryPage";
import { PaymentStatus } from "./PaymentStatusPage";

export function PaymentDetails({
  payment: p,
  refresh,
  receipt,
  back,
}: {
  payment: Payment;
  refresh: (cancel?: boolean) => void;
  receipt: () => void;
  back: () => void;
}) {
  const billing = p.billing_snapshot;

  return (
    <>
      <PageTitle
        back={back}
        eyebrow="Transaction information"
        title={`Payment PAY-${p.id}`}
        copy="Review your payment status and transaction details."
      />

      <div className="payment-details-layout">
        <Card className="payment-content-card">
          <h2>{p.auction_title}</h2>

          <div className="payment-total">
            <span>Payment amount</span>
            <strong>{money(p.amount)}</strong>
          </div>

          <div className="payment-detail-row">
            <span>Payment ID</span>
            <strong>PAY-{p.id}</strong>
          </div>

          <div className="payment-detail-row">
            <span>Created</span>
            <strong>{new Date(p.created_at).toLocaleString()}</strong>
          </div>

          <div className="payment-detail-row">
            <span>Completed</span>
            <strong>
              {p.completed_at ? new Date(p.completed_at).toLocaleString() : "—"}
            </strong>
          </div>

          <div className="payment-detail-row">
            <span>Payment provider</span>
            <strong>Stripe</strong>
          </div>

          <div className="payment-detail-row">
            <span>Provider reference</span>
            <strong className="provider-reference">
              {p.provider_reference || "—"}
            </strong>
          </div>

          <div className="form-actions">
            <Button variant="secondary" onClick={back}>
              Back
            </Button>

            {p.status === "pending" && (
              <>
                <Button onClick={() => refresh()}>Refresh status</Button>

                <Button variant="danger" onClick={() => refresh(true)}>
                  Cancel checkout
                </Button>
              </>
            )}

            {p.receipt && <Button onClick={receipt}>View receipt</Button>}
          </div>
        </Card>

        <div className="payment-sidebar">
          <Card className="payment-content-card">
            <h2>Payment status</h2>
            <PaymentStatus payment={p} />
          </Card>

          <Card className="payment-content-card">
            <h2>Billing information</h2>

            <div className="address-box">
              <strong>{billing.full_name}</strong>

              <p>
                {billing.address_line}
                <br />
                {billing.city}, {billing.postal_code}
                <br />
                {billing.country}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
