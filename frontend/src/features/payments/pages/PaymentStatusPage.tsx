import type { Payment } from "../api/paymentsApi";
import { Icon, Status } from "../../../components/ui";

const messages: Record<
  string,
  { title: string; description: string; icon: string }
> = {
  successful: {
    title: "Payment successful",
    description: "Your payment has been successfully verified.",
    icon: "check",
  },
  pending: {
    title: "Payment pending",
    description:
      "Your payment has not been confirmed yet. Refresh the payment status to check again.",
    icon: "clock",
  },
  failed: {
    title: "Payment failed",
    description: "The payment could not be completed.",
    icon: "card",
  },
  cancelled: {
    title: "Payment cancelled",
    description: "The payment was cancelled or the checkout expired.",
    icon: "card",
  },
};

export function PaymentStatus({ payment }: { payment: Payment }) {
  const message = messages[payment.status] ?? {
    title: "Payment status",
    description: payment.status,
    icon: "clock",
  };

  return (
    <div
      className={`payment-status-panel payment-status-${payment.status}`}
      role="status"
    >
      <div className="status-symbol">
        <Icon name={message.icon} size={30} />
      </div>

      <Status>{payment.status}</Status>

      <h3>{message.title}</h3>
      <p>{message.description}</p>

      {payment.failure_reason && (
        <p className="payment-failure-reason">{payment.failure_reason}</p>
      )}
    </div>
  );
}
