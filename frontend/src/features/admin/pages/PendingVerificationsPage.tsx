import { useState, type ReactNode } from "react";
import { Icon, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function PendingVerifications({ go }: { go: (p: Page) => void }) {
  return (
    <main className="container">
      <PageTitle
        back={() => go("admin")}
        eyebrow="Administration"
        title="Pending vehicle verification"
        copy="Import VIN information and verify submitted vehicle details."
      />
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              <th>Vehicle</th>
              <th>VIN</th>
              <th>Submitted by</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>2022 Audi RS e-tron GT</strong>
                <small>CA-20881</small>
              </td>
              <td>WAUZZZFW8N7900184</td>
              <td>Daniel Reed</td>
              <td>
                <Status>Pending</Status>
              </td>
              <td>
                <button className="table-link" onClick={() => go("verification")}>
                  Verify <Icon name="arrow" size={14} />
                </button>
              </td>
            </tr>
            <tr>
              <td>
                <strong>2018 Aston Martin Vantage</strong>
                <small>CA-20890</small>
              </td>
              <td>SCFSMGAW2JG008194</td>
              <td>Elena Novak</td>
              <td>
                <Status>Pending</Status>
              </td>
              <td>
                <button className="table-link" onClick={() => go("verification")}>
                  Verify <Icon name="arrow" size={14} />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </main>
  );
}
