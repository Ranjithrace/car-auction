import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import { useApiData } from "../../../services/useApiData";
import type { Page } from "../../../types/navigation";
import { profileApi } from "../api/profileApi";
import { profileInitials } from "../initials";

export function Profile({ buyer, go }: { buyer: boolean; go: (p: Page) => void }) {
  const { data, error, retry } = useApiData(profileApi.get);
  if (!data) return (
    <main className="container">
      <PageTitle title="Your profile" />
      <Card>
        {error ? (
          <div className="form-stack">
            <p role="alert">Profile unavailable. {error}</p>
            <div><Button variant="secondary" onClick={retry}>Try again</Button></div>
          </div>
        ) : <p role="status">Loading profile…</p>}
      </Card>
    </main>
  );
  const { name, email, role } = data.user;
  const { phone, status } = data.profile;
  const statusLabel = status === "active" ? "Active" : "Inactive";
  return (
    <main className="container">
      <PageTitle
        eyebrow="Account"
        title="Your profile"
        copy="Personal information and account access."
        actions={
          <Button variant="secondary" icon="edit" onClick={() => go("profile-edit")}>
            Edit profile
          </Button>
        }
      />
      <div className="profile-layout">
        <Card className="profile-card">
          <div className="large-avatar" aria-hidden="true">{profileInitials(name)}</div>
          <div>
            <h2>{name}</h2>
            <p>
              {role === "user" ? "Buyer & Seller" : "Administrator"}{" "}
              account
            </p>
            <Status>{statusLabel}</Status>
          </div>
        </Card>
        <Card>
          <h2>Account information</h2>
          <div className="profile-info">
            <div>
              <span>Display name</span>
              <strong>{name}</strong>
            </div>
            <div>
              <span>Email address</span>
              <strong>
                {email}
              </strong>
            </div>
            <div>
              <span>Phone number</span>
              <strong>{phone || "Not provided"}</strong>
            </div>
            <div>
              <span>Account status</span>
              <strong>{statusLabel}</strong>
            </div>
          </div>
        </Card>
      </div>
      {buyer && (
        <div className="profile-links">
          <button onClick={()=>go("pay")}><Icon name="gavel"/><div><strong>Won auctions</strong><span>Pay for completed auctions</span></div><Icon name="arrow"/></button>
          <button onClick={() => go("billing")}>
            <Icon name="card" />
            <div>
              <strong>Billing information</strong>
              <span>Add, edit, or remove billing addresses</span>
            </div>
            <Icon name="arrow" />
          </button>
          <button onClick={() => go("payments")}>
            <Icon name="clock" />
            <div>
              <strong>Payment history</strong>
              <span>View payments, details, and receipts</span>
            </div>
            <Icon name="arrow" />
          </button>
        </div>
      )}
    </main>
  );
}
