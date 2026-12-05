import { Icon, Button } from "../../../components/ui/index";
import type { Page, Account } from "../../../types/navigation";
import { useApiData } from "../../../services/useApiData";
import { auctionApi } from "../../auctions/api/auctionsApi";
import { date, money } from "../../auctions/auctionDisplay";
import { AuctionCard } from "../../auctions/components/AuctionCard";
import { ReadState } from "../../bidding/participationUi";

const loadFeatured = () => auctionApi.list(false, "?status=active");

export function Home({
  account,
  buyer,
  seller,
  go,
  openAuction,
}: {
  account: Account;
  buyer: boolean;
  seller: boolean;
  go: (p: Page) => void;
  openAuction: (id: number) => void;
}) {
  const { data, error, retry } = useApiData(loadFeatured);
  const featured = data?.auctions.slice(0, 3) ?? [];
  const live = featured[0];
  return (
    <main>
      <section className="hero">
        <div className="hero-bg" />
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="eyebrow light">VERIFIED VEHICLES · TRANSPARENT BIDDING</span>
            <h1>
              Remarkable cars.
              <br />
              Decided by the bid.
            </h1>
            <p>
              Discover verified performance and collector vehicles in transparent, time-bound
              auctions.
            </p>
            <div className="hero-actions">
              <Button onClick={() => go("auctions")}>Browse auctions</Button>
              <Button variant="ghost" onClick={() => go("vehicles")}>
                Explore vehicles <Icon name="arrow" />
              </Button>
            </div>
          </div>
          {live && <div className="hero-auction">
            <span className="live-dot">Live auction</span>
            <h3>{live.title}</h3>
            <div>
              <span>{live.current_bid === null ? "Starting price" : "Current bid"}</span>
              <strong>{money(live.current_bid ?? live.starting_price)}</strong>
            </div>
            <div>
              <span>Ends</span>
              <strong>{date(live.end_at)}</strong>
            </div>
            <button onClick={() => openAuction(live.id)}>
              View live auction <Icon name="arrow" />
            </button>
          </div>}
        </div>
      </section>
      <section className="container home-section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Open for bidding</span>
            <h2>Featured auctions</h2>
          </div>
          <button className="text-link" onClick={() => go("auctions")}>
            View all auctions <Icon name="arrow" />
          </button>
        </div>
        <ReadState error={error} retry={retry} loading={!data} />
        {data && featured.length === 0 && <p>No auctions are open for bidding right now.</p>}
        <div className="card-grid featured-auctions">
          {featured.map(auction => <AuctionCard key={auction.id} auction={auction} open={() => openAuction(auction.id)} />)}
        </div>
      </section>
      {account !== "visitor" && (
        <section className="dashboard-band">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">Your account</span>
                <h2>Manage your activity</h2>
              </div>
            </div>
            <div className="quick-grid">
              {buyer && (
                <>
                  <Quick
                    icon="heart"
                    title="Watchlist"
                    copy="Follow saved auctions"
                    onClick={() => go("watchlist")}
                  />
                  <Quick
                    icon="gavel"
                    title="Bidding history"
                    copy="Review your bids"
                    onClick={() => go("history")}
                  />
                  <Quick
                    icon="eye"
                    title="My viewing requests"
                    copy="See seller responses and confirmed times"
                    onClick={() => go("buyer-viewings")}
                  />
                  <Quick
                    icon="card"
                    title="Billing & payments"
                    copy="Manage buyer billing"
                    onClick={() => go("profile")}
                  />
                </>
              )}
              {seller && (
                <>
                  <Quick
                    icon="car"
                    title="My vehicles"
                    copy="Manage your inventory"
                    onClick={() => go("my-vehicles")}
                  />
                  <Quick
                    icon="clock"
                    title="My auctions"
                    copy="Drafts and live listings"
                    onClick={() => go("my-auctions")}
                  />
                </>
              )}
              <Quick
                icon="user"
                title="Profile"
                copy="Account information"
                onClick={() => go("profile")}
              />
              <Quick
                icon="chat"
                title="Support requests"
                copy="Get help from support"
                onClick={() => go("support")}
              />
              <Quick
                icon="chat"
                title="Support chat"
                copy="Chat with our team"
                onClick={() => go("chat")}
              />
            </div>
          </div>
        </section>
      )}
      <section className="trust">
        <div className="container trust-grid">
          <div>
            <Icon name="shield" />
            <h3>Verified details</h3>
            <p>Vehicle information is reviewed through our VIN verification workflow.</p>
          </div>
          <div>
            <Icon name="gavel" />
            <h3>Transparent auctions</h3>
            <p>Clear increments, status, timing, and results for every auction.</p>
          </div>
          <div>
            <Icon name="card" />
            <h3>Secure payment flow</h3>
            <p>Eligible winners pay through an integrated payment provider.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

export function Quick({
  icon,
  title,
  copy,
  onClick,
}: {
  icon: string;
  title: string;
  copy: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-card" onClick={onClick}>
      <span>
        <Icon name={icon} />
      </span>
      <div>
        <strong>{title}</strong>
        <small>{copy}</small>
      </div>
      <Icon name="arrow" />
    </button>
  );
}
