import { useState } from "react";
import { Button, Card, PageTitle, Status } from "../../../components/ui";
import { useApiData } from "../../../services/useApiData";
import { date, label } from "../../auctions/auctionDisplay";
import { ReadState } from "../../bidding/participationUi";
import { viewingsApi, type Viewing } from "../api/viewingsApi";
import { ViewingResponse } from "../components/ViewingResponseForm";

function ViewingStatus({ viewing }: { viewing: Viewing }) {
  return <>
    <Status>{label(viewing.status)}</Status>
    <h2>{viewing.title}</h2>
    <p>{viewing.auction_cancelled ? "Original viewing time" : viewing.status === "accepted" ? "Confirmed viewing" : "Requested viewing"}: {date(viewing.requested_viewing_at)} · One hour</p>
    {viewing.auction_cancelled && <p role="status">Auction cancelled. This viewing is no longer scheduled.</p>}
    {viewing.responded_at && <p>Response recorded {date(viewing.responded_at)}</p>}
    {viewing.rejection_reason && <p>Rejection reason: {viewing.rejection_reason}</p>}
    {viewing.suggested_viewing_at && <p>Suggested time: {date(viewing.suggested_viewing_at)}. A suggestion leaves the slot unreserved.</p>}
  </>;
}

export function SellerViewings({ back, notify }: { back: () => void; notify: (message: string) => void }) {
  const { data, error, retry, setData } = useApiData(viewingsApi.incoming);
  const [responding, setResponding] = useState<number | null>(null);
  const waiting = data?.requests.filter(viewing => viewing.status === "pending" && !viewing.auction_cancelled).length;

  return <main className="container auction-workspace">
    <PageTitle title="Vehicle viewing requests" back={back}
      copy={waiting === undefined ? undefined : `${waiting} awaiting your response`}
      actions={<Button variant="secondary" disabled={responding !== null} onClick={retry}>Refresh requests</Button>} />
    <ReadState error={error} retry={retry} loading={!data} />
    {data?.requests.length === 0 && <p>No viewing requests for your vehicles yet.</p>}
    <div className="auction-grid">
      {data?.requests.map(viewing => <Card key={viewing.id}>
        <ViewingStatus viewing={viewing} />
        <p>Requested by {viewing.buyer_name}</p>
        {responding === viewing.id ? <ViewingResponse viewing={viewing} close={() => setResponding(null)} onSaved={saved => {
          setData({ requests: data.requests.map(item => item.id === saved.id ? saved : item) });
          setResponding(null);
          notify("Viewing response saved.");
        }} /> : viewing.status === "pending" && <Button disabled={responding !== null} onClick={() => setResponding(viewing.id)}>Respond</Button>}
      </Card>)}
    </div>
  </main>;
}

export function BuyerViewings({ openAuction }: { openAuction: (id: number) => void }) {
  const { data, error, retry } = useApiData(viewingsApi.mine);
  return <main className="container auction-workspace">
    <PageTitle title="My viewing requests" actions={<Button variant="secondary" onClick={retry}>Refresh requests</Button>} />
    <ReadState error={error} retry={retry} loading={!data} />
    {data?.requests.length === 0 && <p>You have no viewing requests yet.</p>}
    <div className="auction-grid">
      {data?.requests.map(viewing => <Card key={viewing.id}>
        <ViewingStatus viewing={viewing} />
        <Button onClick={() => openAuction(viewing.auction_id)}>View auction</Button>
      </Card>)}
    </div>
  </main>;
}
