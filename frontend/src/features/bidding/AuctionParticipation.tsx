import { useState } from "react";
import { Button, Field } from "../../components/ui";
import { useApiData } from "../../services/useApiData";
import type { Auction } from "../auctions/api/auctionsApi";
import { date, money } from "../auctions/auctionDisplay";
import { minimumPayableEur } from "../auctions/auctionConstraints";
import { viewingsApi } from "../viewings/api/viewingsApi";
import { biddingApi } from "./api/biddingApi";
import { ReadState, useParticipationAction } from "./participationUi";

export function AuctionParticipation({ auction, notify, bidSaved, openViewings }: {
  auction: Auction;
  notify: (message: string) => void;
  bidSaved: (amount: string) => void;
  openViewings: () => void;
}) {
  const { id } = auction;
  const [form, setForm] = useState<"bid" | "viewing" | null>(null);
  const [amount, setAmount] = useState("");
  const [viewingAt, setViewingAt] = useState("");
  const [loadWatch] = useState(() => () => biddingApi.saved(id));
  const watch = useApiData(loadWatch);
  const action = useParticipationAction();

  const now = Date.now();
  const beforeEnd = auction.end_at !== null && Date.parse(auction.end_at) > now;
  const watchable = auction.published_at !== null && beforeEnd && ["active", "scheduled"].includes(auction.status);
  const biddable = !auction.mine && beforeEnd && auction.status === "active" &&
    auction.start_at !== null && Date.parse(auction.start_at) <= now && auction.starting_price !== null;
  const viewable = !auction.mine && watchable && auction.vehicle_verification === "verified";

  return <section aria-label="Buyer participation">
    <ReadState error={watch.error} retry={watch.retry} loading={!watch.data} />
    <div className="form-actions">
      {watch.data && (watch.data.saved || watchable) && <Button variant="secondary" disabled={action.busy} onClick={() => void action.run(async () => {
        if (watch.data?.saved) {
          await biddingApi.remove(id);
          watch.setData({ saved: false });
          notify("Removed from watchlist.");
        } else {
          await biddingApi.add(id);
          watch.setData({ saved: true });
          notify("Added to watchlist.");
        }
      })}>{watch.data.saved ? "Remove from watchlist" : "Add to watchlist"}</Button>}
      {biddable && <Button disabled={action.busy} onClick={() => setForm("bid")}>Place bid</Button>}
      {viewable && <Button variant="secondary" disabled={action.busy} onClick={() => setForm("viewing")}>Request viewing</Button>}
      {!auction.mine && <Button variant="secondary" disabled={action.busy} onClick={openViewings}>My viewing requests</Button>}
    </div>
    {action.error && <p className="form-error" role="alert">{action.error}</p>}
    {form && <form className="form-stack" onSubmit={event => {
      event.preventDefault();
      void action.run(async () => {
        if (form === "bid") {
          const bid = await biddingApi.place(id, amount);
          bidSaved(bid.amount);
          setAmount("");
          notify("Your bid was accepted.");
        } else {
          await viewingsApi.request(id, new Date(viewingAt).toISOString());
          setViewingAt("");
          notify("Viewing request sent to the seller.");
        }
        setForm(null);
      });
    }}>
      <fieldset className="auction-fieldset form-stack" disabled={action.busy}>
        {form === "bid" ? <>
          <h2>Place bid</h2>
          <p>{auction.current_bid === null
            ? `First bids start at ${money(String(Math.max(Number(auction.starting_price), minimumPayableEur)))}.`
            : `The highest bid is ${money(auction.current_bid)}. The minimum increment is ${money(auction.minimum_bid_increment)}.`}</p>
          <Field label="Bid amount (EUR)">
            <input required type="number" min={minimumPayableEur} step="0.01" value={amount} onChange={event => setAmount(event.target.value)} />
          </Field>
        </> : <>
          <h2>Request a vehicle viewing</h2>
          <p>Choose a one-hour slot that starts before {date(auction.end_at)}. The seller will review your request.</p>
          <Field label="Requested date and time (your local time)">
            <input required type="datetime-local" value={viewingAt} onChange={event => setViewingAt(event.target.value)} />
          </Field>
        </>}
        {form === "bid" && !biddable && <p role="status">This auction is no longer accepting bids.</p>}
        {form === "viewing" && !viewable && <p role="status">This auction is no longer accepting viewing requests.</p>}
        <div className="form-actions">
          <Button type="submit" disabled={form === "bid" ? !biddable : !viewable}>
            {action.busy ? "Submitting…" : form === "bid" ? "Submit bid" : "Send request"}
          </Button>
          <Button variant="secondary" onClick={() => setForm(null)}>Close form</Button>
        </div>
      </fieldset>
    </form>}
  </section>;
}
