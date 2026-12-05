import { Icon, Button, Status, Card } from "../../../components/ui";
import type { Auction } from "../api/auctionsApi";
import { date, label, money } from "../auctionDisplay";

export function AuctionCard({ auction, open }: { auction: Auction; open: () => void }) {
  const photos = auction.vehicle?.photos ?? [];
  const photo = photos.find(image => image.is_primary) ?? photos[0];

  return <Card className="auction-card">
    <div className="image-wrap">
      {photo ? <img src={photo.url} alt={photo.caption || auction.title} loading="lazy" />
        : <div className="auction-photo-placeholder">No vehicle photo</div>}
      <Status>{label(auction.status)}</Status>
    </div>
    <div className="auction-content">
      <h3>{auction.title}</h3>
      <div className="auction-stats">
        <div><span>Starting price</span><strong>{money(auction.starting_price)}</strong></div>
        <div><span>Current bid</span><strong>{money(auction.current_bid)}</strong></div>
      </div>
      <div className="ends"><Icon name="clock" size={16} /><span>Ends {date(auction.end_at)}</span></div>
      <Button variant="secondary" onClick={open}>View auction <Icon name="arrow" size={16} /></Button>
    </div>
  </Card>;
}
