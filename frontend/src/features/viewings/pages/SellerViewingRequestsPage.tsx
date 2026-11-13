import { useState, type ReactNode } from "react";
import { Icon, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { auctions } from "../../../data/mockData";

export function SellerViewings({ go, status }: { go: (p: Page) => void; status: string }) {
  return (
    <main className="container">
      <PageTitle
        back={() => go("my-auctions")}
        eyebrow="Seller"
        title="Vehicle viewing requests"
        copy="Review and respond to viewing requests for your vehicles."
      />
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              <th>Vehicle</th>
              <th>Requested time</th>
              <th>Requester</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Lamborghini Huracán EVO</strong>
                <small>2020 · CA-10832</small>
              </td>
              <td>18 Jun 2025, 14:30</td>
              <td>Maya Chen</td>
              <td>
                <Status>{status}</Status>
              </td>
              <td>
                <button className="table-link" onClick={() => go("viewing-response")}>
                  {status === "Pending" ? "Respond" : "View response"}{" "}
                  <Icon name="arrow" size={14} />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </main>
  );
}
