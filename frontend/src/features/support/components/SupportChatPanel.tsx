import { useState, type ReactNode } from "react";
import { Icon, Button, PageTitle, Card } from "../../../components/ui/index";
import { Support } from "../pages/SupportRequestsPage";
import type { Page } from "../../../types/navigation";

export function SupportChat({ go }: { go: (p: Page) => void }) {
  const [messages, setMessages] = useState(["Hello, I need help finding a payment receipt."]);
  const [draft, setDraft] = useState("");
  return (
    <main className="chat-page container">
      <PageTitle
        eyebrow="Customer support"
        title="Support chat"
        copy="Chat with the Car Auction support team."
      />
      <Card className="chat-shell">
        <div className="chat-head">
          <div className="agent-avatar">
            <Icon name="chat" />
          </div>
          <div>
            <strong>Car Auction Support</strong>
            <span>
              <i />
              Available
            </span>
          </div>
          <Button variant="secondary" onClick={() => go("support-form")}>
            Create support request
          </Button>
        </div>
        <div className="messages">
          <div className="message agent">
            <small>Support · 10:02</small>
            <p>Welcome to Car Auction support. How can we help today?</p>
          </div>
          {messages.map((m, i) => (
            <div className="message mine" key={i}>
              <small>You · now</small>
              <p>{m}</p>
            </div>
          ))}
        </div>
        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) {
              setMessages((x) => [...x, draft]);
              setDraft("");
            }
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message to support…"
          />
          <Button type="submit">Send</Button>
        </form>
      </Card>
      <p className="chat-note">
        This chat connects you with platform support, not buyers or sellers.
      </p>
    </main>
  );
}
