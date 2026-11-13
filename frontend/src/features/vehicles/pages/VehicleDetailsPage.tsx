import { useState, type ReactNode } from "react";
import { Icon, Status, PageTitle, Card } from "../../../components/ui/index";
import { imgs, auctions } from "../../../data/mockData";

export function VehicleDetails({ a, back }: { a: (typeof auctions)[0]; back: () => void }) {
  return (
    <main className="container">
      <PageTitle
        back={back}
        eyebrow="Verified vehicle"
        title={`${a.year} ${a.make} ${a.model}`}
        copy="Vehicle ID CA-20481"
      />
      <div className="vehicle-hero">
        <img src={a.image} alt="" />
        <div className="vehicle-thumbs">
          <img src={imgs.orange} alt="" />
          <img src={imgs.mercedes} alt="" />
        </div>
      </div>
      <div className="two-col">
        <Card>
          <h2>Vehicle description</h2>
          <p className="body-copy">
            An exceptional, carefully maintained example with complete service history and
            documented ownership. The exterior and interior present in excellent condition.
          </p>
          <div className="spec-grid">
            <div>
              <span>Make</span>
              <strong>{a.make}</strong>
            </div>
            <div>
              <span>Model</span>
              <strong>{a.model}</strong>
            </div>
            <div>
              <span>Manufacturing year</span>
              <strong>{a.year}</strong>
            </div>
            <div>
              <span>VIN</span>
              <strong>WP0ZZZ99ZMS210842</strong>
            </div>
          </div>
        </Card>
        <Card className="verification-card">
          <Icon name="shield" size={28} />
          <div>
            <Status>Verified</Status>
            <h3>Vehicle details verified</h3>
            <p>Identity information was matched through the VIN verification process.</p>
          </div>
        </Card>
      </div>
    </main>
  );
}
