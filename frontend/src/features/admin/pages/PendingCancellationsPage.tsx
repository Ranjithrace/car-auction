import { useState, type ReactNode } from "react";
import { Icon, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function PendingCancellations({ go, hasNew }: { go: (p: Page) => void; hasNew: boolean }) {
  return (
    <main className="container">
      <PageTitle
        back={() => go("admin")}
        eyebrow="Administration"
        title="Pending cancellation requests"
        copy="Review seller requests and record a decision."
      />
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              <th>Auction</th>
              <th>Seller</th>
              <th>Reason</th>
              <th>Requested</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>2020 Lamborghini Huracán EVO</strong>
                <small>AU-80314</small>
              </td>
              <td>Daniel Reed</td>
              <td>Vehicle developed a mechanical issue</td>
              <td>{hasNew ? "Just now" : "12 Jun, 10:18"}</td>
              <td>
                <Status>Pending</Status>
              </td>
              <td>
                <button className="table-link" onClick={() => go("cancellation-review")}>
                  Review <Icon name="arrow" size={14} />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </main>
  );
}
