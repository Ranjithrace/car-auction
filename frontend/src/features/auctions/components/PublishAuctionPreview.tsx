import { useState, type ReactNode } from "react";
import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { imgs, auctions, formatMoney } from "../../../data/mockData";

export function Publish({ go, notify }: { go: (p: Page) => void; notify: (m: string) => void }) {
  return (
    <main className="narrow container">
      <PageTitle
        back={() => go("my-auctions")}
        eyebrow="Publication preview"
        title="Review your auction"
        copy="Confirm these details before making the auction public."
      />
      <Card>
        <div className="publish-vehicle">
          <img src={imgs.porsche} alt="" />
          <div>
            <span className="eyebrow">Selected vehicle</span>
            <h2>2021 Porsche 911 Carrera S</h2>
            <Status>Verified</Status>
          </div>
        </div>
        <div className="summary-list">
          <div>
            <span>Starting price</span>
            <strong>{formatMoney(78000)}</strong>
          </div>
          <div>
            <span>Minimum bid increment</span>
            <strong>{formatMoney(500)}</strong>
          </div>
          <div>
            <span>Starts</span>
            <strong>20 Jun 2025, 09:00</strong>
          </div>
          <div>
            <span>Ends</span>
            <strong>27 Jun 2025, 18:00</strong>
          </div>
        </div>
        <div className="info-box">
          <Icon name="eye" />
          <p>Once published, draft-only editing and deletion will no longer be available.</p>
        </div>
        <div className="form-actions">
          <Button variant="secondary" onClick={() => go("my-auctions")}>
            Back to draft
          </Button>
          <Button
            onClick={() => {
              notify("Auction published successfully");
              go("my-auctions");
            }}
          >
            Publish auction
          </Button>
        </div>
      </Card>
    </main>
  );
}
