import { useLayoutEffect, useRef, useState } from "react";
import { Button, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { supportApi } from "../api/supportApi";
import { watchSupportTab } from "../api/chatSession";
import { closeSupportChat, startSupportChat, type AgentStatus } from "../api/tawkWidget";
import "../support.css";

const availability = {
  online: "The support widget is open.",
  away: "The support widget is open. Agents may take longer to respond.",
  offline: "Agents are offline. You can leave a message in the support widget.",
};

export function SupportChat({ accountId, go }: { accountId: number; go: (p: Page) => void }) {
  const [status, setStatus] = useState<AgentStatus>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const opening = useRef(false);

  function interrupted(message: string) {
    request.current?.abort();
    request.current = null;
    opening.current = false;
    setStatus(undefined);
    setPending(false);
    setError(message);
  }

  useLayoutEffect(() => {
    const unwatch = watchSupportTab((message) => {
      if (!request.current) return;
      interrupted(message);
      void closeSupportChat();
    });
    return () => {
      unwatch();
      if (!request.current) return;
      request.current.abort();
      request.current = null;
      opening.current = false;
      void closeSupportChat();
    };
  }, []);

  async function open() {
    if (opening.current) return;
    opening.current = true;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setPending(true);
    try {
      await startSupportChat({
        accountId,
        getConfig: supportApi.widget,
        getContext: supportApi.context,
        signal: controller.signal,
        onStatus: setStatus,
        onInvalidated: interrupted,
        onMinimized: () => setStatus(undefined),
      });
    } catch (failure) {
      if (!controller.signal.aborted) {
        request.current = null;
        setStatus(undefined);
        setError((failure as Error).message);
      }
    } finally {
      if (!controller.signal.aborted) {
        opening.current = false;
        setPending(false);
      }
    }
  }

  return (
    <main className="narrow container">
      <PageTitle eyebrow="Customer support" title="Support chat" back={() => go("support")} />
      <Card>
        <div className="form-stack">
          <p>Chat with the support team or leave a message when agents are offline.</p>
          {pending && <p role="status">Connecting to support chat…</p>}
          {status && !pending && <p role="status">{availability[status]}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions support-chat-actions">
            <Button icon="chat" disabled={pending} onClick={open}>Open support chat</Button>
            <Button variant="secondary" onClick={() => go("support-form")}>Create support request</Button>
          </div>
        </div>
      </Card>
    </main>
  );
}
