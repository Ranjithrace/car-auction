import { useState, type ReactNode } from "react";
import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import { Verification } from "../../admin/pages/VerificationDetailsPage";
import type { Page } from "../../../types/navigation";
import { imgs, auctions, formatMoney } from "../../../data/mockData";

export function AuctionDetails({
  a,
  buyer,
  watched,
  onWatch,
  go,
}: {
  a: (typeof auctions)[0];
  buyer: boolean;
  watched: boolean;
  onWatch: () => void;
  go: (p: Page) => void;
}) {
  const won = buyer && a.status === "Completed" && a.id === 3; // TODO(Django): use authenticated auction winner ID from API.
  return (
    <main className="container">
      <PageTitle
        back={() => go("auctions")}
        eyebrow={`${a.status} auction · ${a.year}`}
        title={`${a.make} ${a.model}`}
        actions={
          buyer && (
            <Button variant="secondary" icon="heart" onClick={onWatch}>
              {watched ? "Remove from watchlist" : "Add to watchlist"}
            </Button>
          )
        }
      />
      <div className="detail-grid">
        <div>
          <div className="gallery">
            <img className="gallery-main" src={a.image} alt={`${a.make} ${a.model}`} />
            <img src={a.id === 1 ? imgs.orange : imgs.porsche} alt="Vehicle detail" />
            <img src={a.id === 2 ? imgs.mercedes : imgs.lambo} alt="Vehicle detail" />
          </div>
          <Card className="vehicle-spec">
            <div className="section-head">
              <h2>Vehicle information</h2>
              <button className="text-link" onClick={() => go("vehicle")}>
                Full vehicle details <Icon name="arrow" />
              </button>
            </div>
            <div className="spec-grid">
              <div>
                <span>Make</span>
                <strong>{a.make}</strong>
              </div>
              <div>
                <span>Model</span>
                <strong>{a.model}</strong>
              </div>
              <div>
                <span>Year</span>
                <strong>{a.year}</strong>
              </div>
              <div>
                <span>Verification</span>
                <strong className="verified">
                  <Icon name="check" size={15} /> VIN verified
                </strong>
              </div>
            </div>
          </Card>
        </div>
        <aside className="bid-panel">
          <Status>{a.status}</Status>
          <span className="label">Current highest bid</span>
          <strong className="big-price">{formatMoney(a.bid)}</strong>
          <span className="muted">Starting at {formatMoney(a.start)}</span>
          <div className="auction-meta">
            <div>
              <span>Minimum increment</span>
              <strong>{formatMoney(a.inc)}</strong>
            </div>
            <div>
              <span>Started</span>
              <strong>{a.begins}</strong>
            </div>
            <div>
              <span>{a.status === "Completed" ? "Ended" : "Ends"}</span>
              <strong>{a.end}</strong>
            </div>
          </div>
          {buyer && a.status === "Active" && (
            <>
              <Button onClick={() => go("bid")}>Place bid</Button>
              <Button variant="secondary" onClick={() => go("viewing")} icon="eye">
                Request viewing
              </Button>
            </>
          )}
          {won && (
            <>
              <div className="won-box">
                <Icon name="check" />
                <div>
                  <strong>You won this auction</strong>
                  <span>Payment is now due.</span>
                </div>
              </div>
              <Button onClick={() => go("pay")}>Pay {formatMoney(a.bid)}</Button>
            </>
          )}
          {!buyer && (
            <div className="signin-note">
              <Icon name="user" />
              <p>Sign in with a regular account to bid, watch, or request a viewing.</p>
            </div>
          )}
          {a.status === "Completed" && !won && (
            <div className="result-box">
              <span>Auction result</span>
              <strong>Sold for {formatMoney(a.bid)}</strong>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
