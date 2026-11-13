import { useState, type ReactNode } from "react";
import { Icon, Button, Status, Card } from "../../../components/ui/index";
import { auctions, formatMoney } from "../../../data/mockData";

export function AuctionCard({
  a,
  open,
  compact = false,
}: {
  a: (typeof auctions)[0];
  open: () => void;
  compact?: boolean;
}) {
  return (
    <Card className="auction-card">
      <div className="image-wrap">
        <img src={a.image} alt={`${a.make} ${a.model}`} />
        <Status>{a.status}</Status>
      </div>
      <div className="auction-content">
        <div className="muted">{a.year} · Verified vehicle</div>
        <h3>
          {a.make} {a.model}
        </h3>
        {!compact && (
          <div className="auction-stats">
            <div>
              <span>Starting price</span>
              <strong>{formatMoney(a.start)}</strong>
            </div>
            <div>
              <span>Current bid</span>
              <strong>{formatMoney(a.bid)}</strong>
            </div>
          </div>
        )}
        <div className="ends">
          <Icon name="clock" size={16} />
          <span>
            {a.status === "Completed" ? "Ended" : "Ends"} {a.end}
          </span>
        </div>
        <Button variant="secondary" onClick={open}>
          View auction <Icon name="arrow" size={16} />
        </Button>
      </div>
    </Card>
  );
}
