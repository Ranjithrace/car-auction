import { useState } from "react";
import { paymentsApi, type Billing, type Auction } from "../api/paymentsApi";

import { Card, Button, Field, Icon, PageTitle } from "../../../components/ui";

import { money } from "./PaymentHistoryPage";

export function PaymentPage({
  auctions,
  billing,
  run,
}: {
  auctions: Auction[];
  billing: Billing[];
  run: (task: () => Promise<void>) => Promise<void>;
}) {
  const [auction, setAuction] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedAuction = auctions.find((item) => item.id === Number(auction));

  const selectedBilling = billing.find((item) => item.id === Number(address));

  return (
    <>
      <PageTitle
        eyebrow="Secure checkout"
        title="Pay for a won auction"
        copy="Complete your purchase using our secure payment provider."
      />

      {!auctions.length ? (
        <Card className="payments-empty">
          <div className="billing-icon">
            <Icon name="gavel" size={24} />
          </div>
          <h2>No unpaid won auctions</h2>
          <p>Your available auction purchases will appear here.</p>
        </Card>
      ) : (
        <div className="payment-layout">
          <Card>
            <h2>Payment information</h2>

            <div className="payment-total">
              <span>Amount payable</span>
              <strong>
                {selectedAuction ? money(selectedAuction.amount) : "—"}
              </strong>
              <p>{selectedAuction?.title ?? "Select your auction"}</p>
            </div>

            <form
              className="form-stack checkout-form"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);

                try {
                  await run(async () => {
                    const response = await paymentsApi.checkout(
                      Number(auction),
                      Number(address),
                    );

                    window.location.assign(response.url);
                  });
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="Won auction">
                <select
                  required
                  value={auction}
                  onChange={(e) => setAuction(e.target.value)}
                >
                  <option value="">Choose auction</option>

                  {auctions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} — {money(item.amount)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Billing information">
                <select
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                >
                  <option value="">Choose billing address</option>

                  {billing.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.full_name}, {item.address_line}
                    </option>
                  ))}
                </select>
              </Field>

              {!billing.length && (
                <p className="form-error">
                  Add billing information before making a payment.
                </p>
              )}

              {selectedBilling && (
                <div className="address-box">
                  <span>Billing address</span>
                  <strong>{selectedBilling.full_name}</strong>

                  <p>
                    {selectedBilling.address_line}
                    <br />
                    {selectedBilling.city}, {selectedBilling.postal_code}
                    <br />
                    {selectedBilling.country}
                  </p>
                </div>
              )}

              <div className="payment-method">
                <Icon name="shield" size={24} />

                <div>
                  <strong>Stripe Checkout</strong>
                  <span>Secure external payment processing</span>
                </div>
              </div>

              <p className="payments-muted">
                Stripe test mode — no real money will be charged.
              </p>

              <Button
                type="submit"
                disabled={busy || !selectedAuction || !selectedBilling}
                icon="card"
              >
                {busy ? "Opening Stripe..." : "Proceed to Stripe Checkout"}
              </Button>
            </form>
          </Card>

          <Card className="order-summary">
            <h2>Order summary</h2>

            <div>
              <span>Auction</span>
              <strong>{selectedAuction?.title ?? "—"}</strong>
            </div>

            <div>
              <span>Winning amount</span>
              <strong>
                {selectedAuction ? money(selectedAuction.amount) : "—"}
              </strong>
            </div>

            <div className="total">
              <strong>Total payable</strong>
              <strong>
                {selectedAuction ? money(selectedAuction.amount) : "—"}
              </strong>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
