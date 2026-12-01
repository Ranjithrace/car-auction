import type { Payment } from "../api/paymentsApi";

import { Card, Button, Status, Icon, PageTitle } from "../../../components/ui";

export const money = (amount: string) =>
  new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount));

export function PaymentHistory({
  items,
  open,
}: {
  items: Payment[];
  open: (id: number) => void;
}) {
  return (
    <>
      <PageTitle
        eyebrow="Buyer payments"
        title="Payment history"
        copy="View your auction payments, transaction details and receipts."
      />

      {!items.length ? (
        <Card className="payments-empty">
          <div className="billing-icon">
            <Icon name="clock" size={24} />
          </div>

          <h2>No payments yet</h2>
          <p>Your payment transactions will appear here.</p>
        </Card>
      ) : (
        <Card className="table-card payments-table">
          <table>
            <thead>
              <tr>
                <th>Payment</th>
                <th>Auction</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {items.map((payment) => (
                <tr key={payment.id}>
                  <td>PAY-{payment.id}</td>
                  <td>{payment.auction_title}</td>
                  <td>
                    <strong>{money(payment.amount)}</strong>
                  </td>

                  <td>
                    <Status>{payment.status}</Status>
                  </td>

                  <td>{new Date(payment.created_at).toLocaleString()}</td>

                  <td>
                    <Button
                      variant="secondary"
                      icon="arrow"
                      onClick={() => open(payment.id)}
                    >
                      Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
