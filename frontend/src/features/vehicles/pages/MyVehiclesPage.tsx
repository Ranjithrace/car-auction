import { useState, type ReactNode } from "react";
import { Button, Status, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { imgs, auctions } from "../../../data/mockData";

export function MyVehicles({
  go,
  select,
  setModal,
}: {
  go: (p: Page) => void;
  select: (a: (typeof auctions)[0]) => void;
  setModal: (m: "vehicle-delete") => void;
}) {
  return (
    <main className="container">
      <PageTitle
        eyebrow="Seller"
        title="My vehicles"
        copy="Manage vehicle drafts, details, verification, and photography."
        actions={
          <Button
            icon="plus"
            onClick={() => {
              select({ ...auctions[0], id: 99 });
              go("vehicle-form");
            }}
          >
            Add vehicle
          </Button>
        }
      />
      <div className="management-list">
        <Card className="management-row">
          <img src={imgs.porsche} alt="" />
          <div className="management-main">
            <div>
              <Status>Verified</Status>
              <span className="muted">Published vehicle</span>
            </div>
            <h2>2021 Porsche 911 Carrera S</h2>
            <p>VIN · WP0ZZZ99ZMS210842</p>
          </div>
          <div className="row-actions">
            <Button
              variant="secondary"
              onClick={() => {
                select(auctions[0]);
                go("vehicle-form");
              }}
              icon="edit"
            >
              Edit
            </Button>
            <Button variant="secondary" onClick={() => go("vehicle-photos")} icon="upload">
              Photos
            </Button>
          </div>
        </Card>
        <Card className="management-row">
          <img src={imgs.orange} alt="" />
          <div className="management-main">
            <div>
              <Status>Pending</Status>
              <span className="muted">Draft vehicle</span>
            </div>
            <h2>2022 Audi RS e-tron GT</h2>
            <p>VIN · WAUZZZFW8N7900184</p>
          </div>
          <div className="row-actions">
            <Button variant="secondary" icon="edit">
              Edit
            </Button>
            <Button variant="secondary" onClick={() => go("vehicle-photos")} icon="upload">
              Photos
            </Button>
            <Button variant="danger" onClick={() => setModal("vehicle-delete")} icon="trash">
              Delete
            </Button>
          </div>
        </Card>
      </div>
    </main>
  );
}
