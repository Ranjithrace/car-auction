import { useCallback, useId, useRef, useState } from "react";
import { Button, Status, PageTitle, Card } from "../../../components/ui/index";
import { beginSubmission } from "../../../components/forms/submissionLock";
import { useApiData } from "../../../services/useApiData";
import { statusLabel, supportApi, supportDate } from "../api/supportApi";
import "../support.css";

export function SupportDetails({ id, back }: { id: number; back: () => void }) {
  const load = useCallback(() => supportApi.detail(id), [id]);
  const { data, error, setData, retry } = useApiData(load);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [cancelError, setCancelError] = useState("");
  const cancelling = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  async function confirm() {
    const release = beginSubmission(cancelling);
    if (!release) return;
    setSaving(true);
    setCancelError("");
    setNotice("");
    try {
      setData(await supportApi.cancel(id));
      setNotice("Support request cancelled.");
    } catch (failure) {
      setCancelError((failure as Error).message);
      // The request may have been cancelled or removed since the details were loaded.
      dialog.current?.close();
      retry();
    } finally {
      dialog.current?.close();
      release();
      setSaving(false);
    }
  }

  if (!data) return (
    <main className="narrow container support-details">
      <PageTitle title={`Support request SR-${id}`} back={back} />
      <Card>
        <div className="form-stack">
          {cancelError && <p className="form-error" role="alert">{cancelError}</p>}
          {error ? (
            <>
              <p role="alert">Support request unavailable. {error}</p>
              <div><Button variant="secondary" onClick={retry}>Try again</Button></div>
            </>
          ) : <p role="status">Loading support request…</p>}
        </div>
      </Card>
    </main>
  );

  return (
    <main className="narrow container support-details">
      <PageTitle back={back} eyebrow={`Support request SR-${id}`} title={data.subject}
        actions={<Status>{statusLabel[data.status]}</Status>} />
      <Card>
        <dl className="support-meta">
          <div><dt>Created</dt><dd><time dateTime={data.created_at}>{supportDate(data.created_at)}</time></dd></div>
          <div><dt>Last updated</dt><dd><time dateTime={data.updated_at}>{supportDate(data.updated_at)}</time></dd></div>
          {data.cancelled_at && (
            <div><dt>Cancelled</dt><dd><time dateTime={data.cancelled_at}>{supportDate(data.cancelled_at)}</time></dd></div>
          )}
        </dl>
        <div className="support-message">
          <span>Description</span>
          <p>{data.description}</p>
        </div>
        {notice && <p role="status">{notice}</p>}
        {cancelError && <p className="form-error" role="alert">{cancelError}</p>}
        {data.status === "open" && (
          <div className="form-actions">
            <Button variant="danger" onClick={() => { setCancelError(""); dialog.current?.showModal(); }}>
              Cancel request
            </Button>
          </div>
        )}
      </Card>
      <dialog ref={dialog} className="modal support-dialog" aria-labelledby={titleId}
        onCancel={(event) => { if (cancelling.current) event.preventDefault(); }}>
        <div className="modal-head">
          <h2 id={titleId}>Cancel support request?</h2>
          <button type="button" aria-label="Close" disabled={saving} onClick={() => dialog.current?.close()}>×</button>
        </div>
        <div className="modal-body">
          <p>Cancel <strong>SR-{id} · {data.subject}</strong>? The request will remain in your history.</p>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" autoFocus disabled={saving}
            onClick={() => dialog.current?.close()}>Keep request</button>
          <Button variant="danger" disabled={saving} onClick={confirm}>
            {saving ? "Cancelling…" : "Confirm cancellation"}
          </Button>
        </div>
      </dialog>
    </main>
  );
}
