import { useState, type ReactNode } from "react";
import { Icon, PageTitle } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function AdminHome({ go }: { go: (p: Page) => void }) {
  return (
    <main className="container admin-main">
      <PageTitle
        eyebrow="Administration"
        title="Review centre"
        copy="Process the platform items assigned to administrators."
      />
      <div className="admin-hero">
        <div>
          <span className="eyebrow light">ACTION REQUIRED</span>
          <h2>3 items are awaiting review</h2>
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
              1 pending <Icon name="arrow" />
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
              2 pending <Icon name="arrow" />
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
