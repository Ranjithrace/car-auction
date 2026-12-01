import { useState, type ReactNode } from "react";
import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import { Billing } from "../../payments/pages/BillingInformationPage";
import type { Page, Account } from "../../../types/navigation";

export function Profile({
  name,
  email,
  account,
  buyer,
  go,
}: {
  name: string;
  email: string;
  account: Account;
  buyer: boolean;
  go: (p: Page) => void;
}) {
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
          <div className="large-avatar">
            {name
              .split(" ")
              .map((x) => x[0])
              .join("")}
          </div>
          <div>
            <h2>{name}</h2>
            <p>
              {account === "user" ? "Buyer & Seller" : "Administrator"}{" "}
              account
            </p>
            <Status>Active</Status>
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
              <strong>Not provided</strong>
            </div>
            <div>
              <span>Account status</span>
              <strong>Active</strong>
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
