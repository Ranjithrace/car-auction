import { useState, type ReactNode } from "react";
import { Icon, Button, PageTitle, Card } from "../../../components/ui/index";
import { Billing } from "./BillingInformationPage";
import type { Page } from "../../../types/navigation";
import { auctions, formatMoney } from "../../../data/mockData";

export function PaymentPage({
  a,
  go,
  setResult,
}: {
  a: (typeof auctions)[0];
  go: (p: Page) => void;
  setResult: (r: "Successful") => void;
}) {
  return (
    <main className="container">
      <PageTitle
        back={() => go("auction")}
        eyebrow="Won auction payment"
        title="Complete your payment"
        copy="Secure processing is provided by our external payment service."
      />
      <div className="payment-layout">
        <Card>
          <h2>Payment details</h2>
          <div className="payment-method">
            <Icon name="card" />
            <div>
              <strong>Payment provider</strong>
              <span>You will submit payment securely through the connected provider.</span>
            </div>
          </div>
          <h3>Billing address</h3>
          <div className="address-box">
            <strong>Maya Chen</strong>
            <span>42 Kensington Park Road, London, W11 3BU, United Kingdom</span>
          </div>
          <Button
            onClick={() => {
              setResult("Successful");
              go("payment-status");
            }}
          >
            Pay {formatMoney(a.bid)}
          </Button>
        </Card>
        <Card className="order-summary">
          <img src={a.image} alt="" />
          <h2>
            {a.year} {a.make} {a.model}
          </h2>
          <div>
            <span>Winning bid</span>
            <strong>{formatMoney(a.bid)}</strong>
          </div>
          <div className="total">
            <span>Amount due</span>
            <strong>{formatMoney(a.bid)}</strong>
          </div>
        </Card>
      </div>
    </main>
  );
}
