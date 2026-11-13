import { useState, type ReactNode } from "react";
import { Icon, Button, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";

export function Verification({ go, notify }: { go: (p: Page) => void; notify: (m: string) => void }) {
  const [imported, setImported] = useState(false);
  return (
    <main className="container">
      <PageTitle
        back={() => go("verifications")}
        eyebrow="VIN verification"
        title="2022 Audi RS e-tron GT"
        copy="Vehicle CA-20881"
        actions={<Status>Pending</Status>}
      />
      <div className="two-col verification-layout">
        <Card>
          <h2>Seller-submitted details</h2>
          <div className="summary-list">
            <div>
              <span>Make</span>
              <strong>Audi</strong>
            </div>
            <div>
              <span>Model</span>
              <strong>RS e-tron GT</strong>
            </div>
            <div>
              <span>Year</span>
              <strong>2022</strong>
            </div>
            <div>
              <span>VIN</span>
              <strong>WAUZZZFW8N7900184</strong>
            </div>
            <div className="wide">
              <span>Description</span>
              <strong>One-owner electric performance saloon with full dealer history.</strong>
            </div>
          </div>
        </Card>
        <Card className={imported ? "vin-result" : "vin-wait"}>
          <div className="vin-head">
            <Icon name="shield" />
            <div>
              <span>VIN API</span>
              <h2>Imported vehicle information</h2>
            </div>
          </div>
          {!imported ? (
            <>
              <p>Import vehicle identity data to compare it with the seller's submission.</p>
              <Button onClick={() => setImported(true)}>Import VIN details</Button>
            </>
          ) : (
            <>
              <div className="match">
                <Icon name="check" />
                <strong>VIN matched successfully</strong>
              </div>
              <div className="summary-list">
                <div>
                  <span>Manufacturer</span>
                  <strong>AUDI AG</strong>
                </div>
                <div>
                  <span>Model</span>
                  <strong>RS e-tron GT quattro</strong>
                </div>
                <div>
                  <span>Model year</span>
                  <strong>2022</strong>
                </div>
                <div>
                  <span>Body type</span>
                  <strong>4-door saloon</strong>
                </div>
                <div>
                  <span>Fuel type</span>
                  <strong>Electric</strong>
                </div>
                <div>
                  <span>Assembly</span>
                  <strong>Germany</strong>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>
      {imported && (
        <Card className="verification-decision">
          <div>
            <h2>Verification decision</h2>
            <p>Confirm whether the imported details support the seller's submission.</p>
          </div>
          <div>
            <Button
              variant="danger"
              onClick={() => {
                notify("Vehicle verification rejected");
                go("verifications");
              }}
            >
              Reject verification
            </Button>
            <Button
              onClick={() => {
                notify("Vehicle verified successfully");
                go("verifications");
              }}
            >
              Verify vehicle
            </Button>
          </div>
        </Card>
      )}
    </main>
  );
}
