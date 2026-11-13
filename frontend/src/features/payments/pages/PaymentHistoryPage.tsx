import { useState, type ReactNode } from "react";
import { Icon, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { auctions, formatMoney } from "../../../data/mockData";

export function PaymentHistory({ go }: { go: (p: Page) => void }) {
  return (
    <main className="container">
      <PageTitle
        back={() => go("profile")}
        eyebrow="Buyer payments"
        title="Payment history"
        copy="Payments made for won auctions."
      />
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              <th>Auction</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Payment date</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>2019 Mercedes-Benz AMG GT R</strong>
                <small>AU-79442</small>
              </td>
              <td>
                <strong>{formatMoney(124000)}</strong>
              </td>
              <td>
                <Status>Successful</Status>
              </td>
              <td>10 Jun 2025, 16:24</td>
              <td>
                <button className="table-link" onClick={() => go("payment-details")}>
                  Details <Icon name="arrow" size={14} />
                </button>
              </td>
            </tr>
            <tr>
              <td>
                <strong>2017 BMW M4 Competition</strong>
                <small>AU-78104</small>
              </td>
              <td>
                <strong>{formatMoney(48500)}</strong>
              </td>
              <td>
                <Status>Failed</Status>
              </td>
              <td>22 May 2025, 11:09</td>
              <td>
                <button className="table-link" onClick={() => go("payment-details")}>
                  Details <Icon name="arrow" size={14} />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </main>
  );
}
