import { useState } from "react";
import { Button, Field } from "../../../components/ui";
import { useParticipationAction } from "../../bidding/participationUi";
import { viewingsApi, type Viewing, type ResponseAction } from "../api/viewingsApi";

export function ViewingResponse({ viewing, onSaved, close }: {
  viewing: Viewing;
  onSaved: (viewing: Viewing) => void;
  close: () => void;
}) {
  const [decision, setDecision] = useState<ResponseAction>("accept");
  const [reason, setReason] = useState("");
  const [alternative, setAlternative] = useState("");
  const submission = useParticipationAction();

  return <form className="form-stack" aria-busy={submission.busy} onSubmit={event => {
    event.preventDefault();
    void submission.run(async () => {
      const response = decision === "accept" ? { action: decision } as const
        : decision === "reject" ? { action: decision, rejection_reason: reason } as const
        : { action: decision, rejection_reason: reason, suggested_viewing_at: new Date(alternative).toISOString() } as const;
      onSaved(await viewingsApi.respond(viewing.id, response));
    });
  }}>
    <fieldset className="auction-fieldset form-stack" disabled={submission.busy}>
      <Field label="Response">
        <select value={decision} onChange={event => setDecision(event.target.value as ResponseAction)}>
          <option value="accept">Accept requested time</option>
          <option value="reject">Reject</option>
          <option value="suggest">Reject and suggest another time</option>
        </select>
      </Field>
      {decision !== "accept" && <Field label="Rejection reason">
        <textarea required maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} />
      </Field>}
      {decision === "suggest" && <Field label="Suggested date and time (your local time)">
        <input required type="datetime-local" value={alternative} onChange={event => setAlternative(event.target.value)} />
      </Field>}
      {submission.error && <p className="form-error" role="alert">{submission.error}</p>}
      <div className="form-actions">
        <Button type="submit">{submission.busy ? "Saving…" : "Save response"}</Button>
        <Button variant="secondary" onClick={close}>Close form</Button>
      </div>
    </fieldset>
  </form>;
}
