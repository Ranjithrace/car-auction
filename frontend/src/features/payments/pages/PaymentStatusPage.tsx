import { useState, type ReactNode } from "react";
import { Icon, Button, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function PaymentStatus({ result, go }: { result: string; go: (p: Page) => void }) {
  return (
    <main className="status-page container">
      <Card>
        <div className={`status-symbol ${result.toLowerCase()}`}>
          <Icon name={result === "Successful" ? "check" : "clock"} size={36} />
        </div>
        <span className="eyebrow">PAYMENT {result.toUpperCase()}</span>
        <h1>
          {result === "Successful"
            ? "Payment complete"
            : result === "Pending"
              ? "Payment is processing"
              : "Payment could not be completed"}
        </h1>
        <p>
          {result === "Successful"
            ? "Your payment for the 2019 Mercedes-Benz AMG GT R was processed successfully."
            : "Check the payment status before trying again."}
        </p>
        <div className="payment-reference">
          <span>Payment reference</span>
          <strong>PSP-7X9K-284103</strong>
        </div>
        <div className="form-actions">
          {result === "Successful" && <Button onClick={() => go("receipt")}>View receipt</Button>}
          <Button variant="secondary" onClick={() => go("payments")}>
            Payment history
          </Button>
        </div>
      </Card>
    </main>
  );
}
