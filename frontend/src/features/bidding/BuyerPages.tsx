import { Button, Card, PageTitle, Status } from "../../components/ui";
import { useApiData } from "../../services/useApiData";
import { date, label, money } from "../auctions/auctionDisplay";
import { biddingApi } from "./api/biddingApi";
import { ReadState, useParticipationAction } from "./participationUi";

type Navigation = { openAuction: (id: number) => void; browse: () => void };

export function WatchlistPage({ openAuction, browse, notify }: Navigation & { notify: (message: string) => void }) {
  const { data, error, retry, setData } = useApiData(biddingApi.watchlist);
  const removal = useParticipationAction();

  return <main className="container auction-workspace">
    <PageTitle title="Watchlist" actions={<Button variant="secondary" onClick={browse}>Browse auctions</Button>} />
    <ReadState error={error} retry={retry} loading={!data} />
    {removal.error && <p className="form-error" role="alert">{removal.error}</p>}
    {data?.entries.length === 0 && <p>Your watchlist is empty. Save an auction from its details page.</p>}
    <div className="auction-grid">
      {data?.entries.map(({ id, auction, added_at }) => <Card key={id}>
        <Status>{label(auction.status)}</Status>
        <h2>{auction.title}</h2>
        <p>Starting price {money(auction.starting_price)} · Ends {date(auction.end_at)}</p>
        <p>Saved {date(added_at)}</p>
        <div className="form-actions">
          <Button onClick={() => openAuction(auction.id)}>View auction</Button>
          <Button variant="secondary" disabled={removal.busy} onClick={() => void removal.run(async () => {
            await biddingApi.remove(auction.id);
            setData({ entries: data.entries.filter(entry => entry.id !== id) });
            notify("Removed from watchlist.");
          })}>Remove</Button>
        </div>
      </Card>)}
    </div>
  </main>;
}

export function BidHistoryPage({ openAuction, browse, wonAuctions }: Navigation & { wonAuctions: () => void }) {
  const { data, error, retry } = useApiData(biddingApi.history);

  return <main className="container auction-workspace">
    <PageTitle title="Bidding history" actions={<Button variant="secondary" onClick={wonAuctions}>Won auctions</Button>} />
    <ReadState error={error} retry={retry} loading={!data} />
    {data?.bids.length === 0 && <div>
      <p>You have no accepted bids yet.</p><Button onClick={browse}>Browse auctions</Button>
    </div>}
    <div className="auction-grid">
      {data?.bids.map(bid => <Card key={bid.id}>
        <Status>{label(bid.auction.status)}</Status>
        <h2>{bid.auction.title}</h2>
        <p>Your bid <strong>{money(bid.amount)}</strong> · {date(bid.placed_at)}</p>
        {bid.outcome === "won" && <p>You won this auction.</p>}
        {bid.outcome === "cancelled" && <p>Auction cancelled. No sale.</p>}
        <Button onClick={() => openAuction(bid.auction.id)}>View auction</Button>
      </Card>)}
    </div>
  </main>;
}
