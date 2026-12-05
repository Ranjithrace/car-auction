import { useRef, useState } from "react";
import { beginSubmission } from "../../components/forms/submissionLock";
import { Button } from "../../components/ui";

export function useParticipationAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    const release = beginSubmission(lock);
    if (!release) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The request failed. Please try again.");
    } finally {
      release();
      setBusy(false);
    }
  }

  return { busy, error, run };
}

export function ReadState({ error, retry, loading }: { error: string; retry: () => void; loading: boolean }) {
  if (error) return <div className="info-box" role="alert">
    <div><p>{error}</p><Button variant="secondary" onClick={retry}>Try again</Button></div>
  </div>;
  return loading ? <p role="status">Loading…</p> : null;
}
