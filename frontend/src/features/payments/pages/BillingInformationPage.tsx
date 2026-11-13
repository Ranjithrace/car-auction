import { useState, type ReactNode } from "react";
import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function Billing({
  go,
  setModal,
}: {
  go: (p: Page) => void;
  setModal: (m: "billing-delete") => void;
}) {
  return (
    <main className="container">
      <PageTitle
        back={() => go("profile")}
        eyebrow="Buyer billing"
        title="Billing information"
        copy="Addresses available for won-auction payments."
        actions={
          <Button icon="plus" onClick={() => go("billing-form")}>
            Add billing information
          </Button>
        }
      />
      <Card className="billing-card">
        <div className="billing-icon">
          <Icon name="card" />
        </div>
        <div>
          <Status>Primary</Status>
          <h2>Maya Chen</h2>
          <p>
            42 Kensington Park Road
            <br />
            London, W11 3BU
            <br />
            United Kingdom
          </p>
        </div>
        <div className="row-actions">
          <Button variant="secondary" icon="edit" onClick={() => go("billing-form")}>
            Edit
          </Button>
          <Button variant="danger" icon="trash" onClick={() => setModal("billing-delete")}>
            Delete
          </Button>
        </div>
      </Card>
    </main>
  );
}
