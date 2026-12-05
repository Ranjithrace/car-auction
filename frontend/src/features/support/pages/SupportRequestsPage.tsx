import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import { useApiData } from "../../../services/useApiData";
import type { Page } from "../../../types/navigation";
import { statusLabel, supportApi, supportDate } from "../api/supportApi";
import "../support.css";

export function Support({ go, open }: { go: (p: Page) => void; open: (id: number) => void }) {
  const { data, error, retry } = useApiData(supportApi.list);
  return (
    <main className="container">
      <PageTitle
        eyebrow="Customer support"
        title="Support requests"
        actions={<Button icon="plus" onClick={() => go("support-form")}>Create support request</Button>}
      />
      <div className="support-layout">
        <div>
          {error && (
            <Card>
              <div className="form-stack">
                <p role="alert">Support requests are unavailable. {error}</p>
                <div><Button variant="secondary" onClick={retry}>Try again</Button></div>
              </div>
            </Card>
          )}
          {!data && !error && <Card><p role="status">Loading support requests…</p></Card>}
          {data && (
            <>
              {data.requests.length ? (
                <div className="card table-card support-table" role="region" aria-label="Support requests table" tabIndex={0}>
                  <table>
                    <thead>
                      <tr><th>Request</th><th>Status</th><th>Created</th><th>Updated</th><th aria-label="Actions" /></tr>
                    </thead>
                    <tbody>
                      {data.requests.map((ticket) => (
                        <tr key={ticket.id}>
                          <td><strong>{ticket.subject}</strong><small>SR-{ticket.id}</small></td>
                          <td><Status>{statusLabel[ticket.status]}</Status></td>
                          <td><time dateTime={ticket.created_at}>{supportDate(ticket.created_at)}</time></td>
                          <td><time dateTime={ticket.updated_at}>{supportDate(ticket.updated_at)}</time></td>
                          <td>
                            <button className="table-link" aria-label={`View support request SR-${ticket.id}`}
                              onClick={() => open(ticket.id)}>
                              View <Icon name="arrow" size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <Card><p>You haven’t created any support requests.</p></Card>}
              {!data.requests.some((ticket) => ticket.status === "open") &&
                <p className="chat-note">You have no open requests to cancel.</p>}
            </>
          )}
        </div>
        <Card className="chat-promo">
          <Icon name="chat" size={28} />
          <h2>Support chat</h2>
          <Button variant="secondary" onClick={() => go("chat")}>Start support chat</Button>
        </Card>
      </div>
    </main>
  );
}
