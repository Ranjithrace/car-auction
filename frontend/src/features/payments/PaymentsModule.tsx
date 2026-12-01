import { useEffect, useState } from "react";

import {
  paymentsApi,
  type Billing as BillingData,
  type Auction,
  type Payment,
  type Receipt as ReceiptData,
} from "./api/paymentsApi";

import { Billing } from "./pages/BillingInformationPage";
import { PaymentHistory } from "./pages/PaymentHistoryPage";
import { PaymentPage } from "./pages/PaymentPage";
import { PaymentDetails } from "./pages/PaymentDetailsPage";
import { Receipt } from "./pages/ReceiptPage";

import { Button, Icon } from "../../components/ui";

import "./payments.css";

export function PaymentsModule({
  initial = "billing",
  exit,
}: {
  initial?: string;
  exit: () => void;
}) {
  const [tab, setTab] = useState(initial);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const [billing, setBilling] = useState<BillingData[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [history, setHistory] = useState<Payment[]>([]);

  const [payment, setPayment] = useState<Payment | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const run = async (task: () => Promise<void>) => {
    setError("");

    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const reload = async () => {
    const [b, h, a] = await Promise.all([
      paymentsApi.billing(),
      paymentsApi.history(),
      paymentsApi.auctions(),
    ]);

    setBilling(b);
    setHistory(h);
    setAuctions(a);
  };

  const open = async (id: number, cancel = false, verify = false) => {
    const result = verify
      ? await paymentsApi.refresh(id, cancel)
      : await paymentsApi.details(id);

    setPayment(result);
    setTab("details");
  };

  useEffect(() => {
    setTab(initial);
  }, [initial]);

  useEffect(() => {
    void run(async () => {
      await reload();
      setReady(true);

      const query = new URLSearchParams(location.search);
      const id = Number(query.get("payment"));

      if (id > 0) {
        await open(id, query.get("cancel") === "1", true);
        await reload();
        window.history.replaceState(null, "", "/");
      }
    });
  }, []);

  function navigate(next: string) {
    setTab(next);
    void run(reload);
  }

  return (
    <main className="container payments-module">
      <button className="back payments-back" onClick={exit}>
        <Icon name="back" />
        Back to profile
      </button>

      <nav className="payment-nav" aria-label="Payments navigation">
        <Button
          variant={tab === "billing" ? "primary" : "secondary"}
          icon="card"
          onClick={() => navigate("billing")}
        >
          Billing information
        </Button>

        <Button
          variant={tab === "pay" ? "primary" : "secondary"}
          icon="gavel"
          onClick={() => navigate("pay")}
        >
          Won auctions
        </Button>

        <Button
          variant={
            ["history", "details", "receipt"].includes(tab)
              ? "primary"
              : "secondary"
          }
          icon="clock"
          onClick={() => navigate("history")}
        >
          Payment history
        </Button>
      </nav>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {!ready ? (
        <div className="payments-loading">
          <p>
            {error
              ? "Unable to load payment information."
              : "Loading payment information..."}
          </p>

          {error && (
            <Button
              variant="secondary"
              onClick={() =>
                void run(async () => {
                  await reload();

                  const query = new URLSearchParams(location.search);
                  const id = Number(query.get("payment"));

                  if (id > 0) {
                    await open(id, query.get("cancel") === "1", true);
                    await reload();
                    window.history.replaceState(null, "", "/");
                  }

                  setReady(true);
                })
              }
            >
              Try again
            </Button>
          )}
        </div>
      ) : (
        <>
          {tab === "billing" && (
            <Billing items={billing} reload={reload} run={run} />
          )}

          {tab === "pay" && (
            <PaymentPage auctions={auctions} billing={billing} run={run} />
          )}

          {tab === "history" && (
            <PaymentHistory
              items={history}
              open={(id) => void run(() => open(id))}
            />
          )}

          {tab === "details" && payment && (
            <PaymentDetails
              payment={payment}
              refresh={(cancel) =>
                void run(async () => {
                  await open(payment.id, cancel, true);
                  await reload();
                })
              }
              receipt={() =>
                void run(async () => {
                  setReceipt(await paymentsApi.receipt(payment.id));
                  setTab("receipt");
                })
              }
              back={() => navigate("history")}
            />
          )}

          {tab === "receipt" && receipt && payment && (
            <Receipt
              receipt={receipt}
              payment={payment}
              back={() => setTab("details")}
            />
          )}
        </>
      )}
    </main>
  );
}
