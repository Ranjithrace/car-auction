import { useApiData } from "../../../services/useApiData";
import { auctionApi } from "../../auctions/api/auctionsApi";
import { vehiclesApi } from "../../vehicles/api/vehiclesApi";
import { Button, Icon, PageTitle } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

async function loadReviewCounts() {
  const [cancellations, vehicles] = await Promise.all([auctionApi.requests(), vehiclesApi.list("admin")]);
  return {
    cancellations: cancellations.requests.filter((request) => request.status === "pending").length,
    vehicles: vehicles.vehicles.length,
  };
}

export function AdminHome({ go }: { go: (p: Page) => void }) {
  const { data, error, retry } = useApiData(loadReviewCounts);
  const total = data === undefined ? undefined : data.cancellations + data.vehicles;
  return (
    <main className="container admin-main">
      <PageTitle
        eyebrow="Administration"
        title="Review centre"
        copy="Review auction cancellations and vehicle submissions."
        actions={<Button variant="secondary" onClick={retry}>Refresh counts</Button>}
      />
      <div className="admin-hero">
        <div>
          {error ? <p role="alert">Review counts could not be loaded. {error}</p> :
            total === undefined ? <p role="status">Loading review counts…</p> :
              <h2>{total === 1 ? "1 item is" : total + " items are"} awaiting review</h2>}
          <p>
            Review cancellation requests and verify vehicle details. No other platform controls are
            available to this role.
          </p>
        </div>
        <Icon name="shield" size={80} />
      </div>
      <div className="admin-grid">
        <button onClick={() => go("admin-cancellations")}>
          <span className="admin-icon">
            <Icon name="gavel" />
          </span>
          <div>
            <small>AUCTION OPERATIONS</small>
            <h2>Cancellation requests</h2>
            <p>Review seller-submitted auction cancellation requests.</p>
            <strong>
              {data ? data.cancellations + " pending" : "Open requests"} <Icon name="arrow" />
            </strong>
          </div>
        </button>
        <button onClick={() => go("verifications")}>
          <span className="admin-icon">
            <Icon name="car" />
          </span>
          <div>
            <small>VEHICLE OPERATIONS</small>
            <h2>Vehicle verification</h2>
            <p>Import and verify vehicle details using VIN information.</p>
            <strong>
              {data ? data.vehicles + " pending" : "Open verification queue"} <Icon name="arrow" />
            </strong>
          </div>
        </button>
        <button onClick={() => go("profile")}>
          <span className="admin-icon">
            <Icon name="user" />
          </span>
          <div>
            <small>PERSONAL ACCOUNT</small>
            <h2>Your profile</h2>
            <p>View and update your administrator profile details.</p>
            <strong>
              Open profile <Icon name="arrow" />
            </strong>
          </div>
        </button>
      </div>
    </main>
  );
}
