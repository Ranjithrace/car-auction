import { useState } from "react";
import { Button, Field } from "../../../components/ui";
import type { BillingInput } from "../api/paymentsApi";

export function BillingInformationForm({
  initial,
  save,
  cancel,
}: {
  initial?: BillingInput;
  save: (data: BillingInput) => Promise<void>;
  cancel: () => void;
}) {
  const [data, setData] = useState<BillingInput>(
    initial ?? {
      full_name: "",
      address_line: "",
      city: "",
      postal_code: "",
      country: "",
    },
  );

  const [busy, setBusy] = useState(false);

  function update(key: keyof BillingInput, value: string) {
    setData((previous) => ({ ...previous, [key]: value }));
  }

  return (
    <form
      className="form-stack billing-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await save(data);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="Full name">
        <input
          required
          maxLength={150}
          placeholder="Enter your full name"
          value={data.full_name}
          onChange={(e) => update("full_name", e.target.value)}
        />
      </Field>

      <Field label="Address line">
        <input
          required
          maxLength={250}
          placeholder="Street and house number"
          value={data.address_line}
          onChange={(e) => update("address_line", e.target.value)}
        />
      </Field>

      <div className="form-grid">
        <Field label="City">
          <input
            required
            maxLength={100}
            placeholder="City"
            value={data.city}
            onChange={(e) => update("city", e.target.value)}
          />
        </Field>

        <Field label="Postal code">
          <input
            required
            maxLength={20}
            placeholder="Postal code"
            value={data.postal_code}
            onChange={(e) => update("postal_code", e.target.value)}
          />
        </Field>
      </div>

      <Field label="Country">
        <input
          required
          maxLength={100}
          placeholder="Country"
          value={data.country}
          onChange={(e) => update("country", e.target.value)}
        />
      </Field>

      <div className="form-actions">
        <Button variant="secondary" onClick={cancel} disabled={busy}>
          Cancel
        </Button>

        <Button type="submit" disabled={busy}>
          {busy ? "Saving..." : "Save billing details"}
        </Button>
      </div>
    </form>
  );
}
