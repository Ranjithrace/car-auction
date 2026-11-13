import { useState, type ReactNode } from "react";
import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function Support({ go }: { go: (p: Page) => void }) {
  return (
    <main className="container">
      <PageTitle
        eyebrow="Customer support"
        title="Support requests"
        copy="Track your conversations with the support team."
        actions={
          <Button icon="plus" onClick={() => go("support-form")}>
            Create support request
          </Button>
        }
      />
      <div className="support-layout">
        <Card className="table-card">
          <table>
            <thead>
              <tr>
                <th>Request</th>
                <th>Status</th>
                <th>Created</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Payment receipt not available</strong>
                  <small>SR-1048</small>
                </td>
                <td>
                  <Status>Open</Status>
                </td>
                <td>11 Jun 2025</td>
                <td>12 Jun 2025</td>
                <td>
                  <button className="table-link" onClick={() => go("support-details")}>
                    Open <Icon name="arrow" size={14} />
                  </button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Question about VIN verification</strong>
                  <small>SR-0981</small>
                </td>
                <td>
                  <Status>Resolved</Status>
                </td>
                <td>02 Jun 2025</td>
                <td>04 Jun 2025</td>
                <td>
                  <button className="table-link" onClick={() => go("support-details")}>
                    Open <Icon name="arrow" size={14} />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </Card>
        <Card className="chat-promo">
          <Icon name="chat" size={28} />
          <h2>Need a quick answer?</h2>
          <p>Start a support chat with our team.</p>
          <Button variant="secondary" onClick={() => go("chat")}>
            Open support chat
          </Button>
        </Card>
      </div>
    </main>
  );
}
