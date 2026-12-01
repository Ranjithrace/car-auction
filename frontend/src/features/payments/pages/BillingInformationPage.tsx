import { useState } from "react";
import {
  paymentsApi,
  type Billing as BillingData,
  type BillingInput,
} from "../api/paymentsApi";

import { BillingInformationForm } from "../components/BillingInformationForm";
import { Card, Button, Icon, PageTitle, Modal } from "../../../components/ui";

export function Billing({
  items,
  reload,
  run,
}: {
  items: BillingData[];
  reload: () => Promise<void>;
  run: (task: () => Promise<void>) => Promise<void>;
}) {
  const [editing, setEditing] = useState<BillingData | null | undefined>(
    undefined,
  );

  const [deleting, setDeleting] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (data: BillingInput) =>
    run(async () => {
      await paymentsApi.save(data, editing?.id);
      setEditing(undefined);
      await reload();
      setMessage("Billing information saved.");
    });

  const remove = async () => {
    if (deleting === null) return;

    setBusy(true);
    try {
      await run(async () => {
        await paymentsApi.remove(deleting);
        setDeleting(null);
        await reload();
        setMessage("Billing information deleted.");
      });
    } finally {
      setBusy(false);
    }
  };

  if (editing !== undefined) {
    return (
      <section className="billing-editor">
        <PageTitle
          back={() => setEditing(undefined)}
          eyebrow="Buyer billing"
          title={
            editing ? "Edit billing information" : "Add billing information"
          }
          copy="Enter the billing details for your auction payments."
        />

        <Card className="billing-editor-card">
          <BillingInformationForm
            key={editing?.id ?? "new"}
            initial={editing ?? undefined}
            save={save}
            cancel={() => setEditing(undefined)}
          />
        </Card>
      </section>
    );
  }

  return (
    <>
      <PageTitle
        eyebrow="Buyer billing"
        title="Billing information"
        copy="Manage addresses available for your won-auction payments."
        actions={
          <Button
            icon="plus"
            onClick={() => {
              setMessage("");
              setEditing(null);
            }}
          >
            Add billing information
          </Button>
        }
      />

      {message && (
        <p className="payments-notice" role="status">
          {message}
        </p>
      )}

      {!items.length && (
        <Card className="payments-empty">
          <div className="billing-icon">
            <Icon name="card" size={24} />
          </div>

          <h2>No billing information</h2>

          <p>Add your billing details before paying for a won auction.</p>

          <Button icon="plus" onClick={() => setEditing(null)}>
            Add billing information
          </Button>
        </Card>
      )}

      {items.map((item) => (
        <Card className="billing-card" key={item.id}>
          <div className="billing-icon">
            <Icon name="card" />
          </div>

          <div>
            <h2>{item.full_name}</h2>

            <p>
              {item.address_line}
              <br />
              {item.city}, {item.postal_code}
              <br />
              {item.country}
            </p>
          </div>

          <div className="row-actions">
            <Button
              variant="secondary"
              icon="edit"
              onClick={() => {
                setMessage("");
                setEditing(item);
              }}
            >
              Edit
            </Button>

            <Button
              variant="danger"
              icon="trash"
              onClick={() => setDeleting(item.id)}
            >
              Delete
            </Button>
          </div>
        </Card>
      ))}

      {deleting !== null && (
        <Modal
          title="Delete billing information"
          onClose={() => {
            if (!busy) setDeleting(null);
          }}
          footer={
            <>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setDeleting(null)}
              >
                Cancel
              </Button>

              <Button
                variant="danger"
                disabled={busy}
                onClick={() => void remove()}
              >
                {busy ? "Deleting..." : "Confirm deletion"}
              </Button>
            </>
          }
        >
          <p>
            Are you sure you want to delete this billing information? It will no
            longer be available for future payments.
          </p>
        </Modal>
      )}
    </>
  );
}
