import { useState, type ReactNode } from "react";
import { Button, Status, PageTitle, Card } from "../../../components/ui/index";
import { Publish } from "../components/PublishAuctionPreview";
import type { Page } from "../../../types/navigation";
import { imgs, auctions, formatMoney } from "../../../data/mockData";

export function MyAuctions({
  go,
  setAuction,
  setModal,
  pending,
}: {
  go: (p: Page) => void;
  setAuction: (a: (typeof auctions)[0]) => void;
  setModal: (m: "auction-delete") => void;
  pending: boolean;
}) {
  return (
    <main className="container">
      <PageTitle
        eyebrow="Seller"
        title="My auctions"
        copy="Create and manage your vehicle auctions."
        actions={
          <>
            <Button variant="secondary" onClick={() => go("seller-viewings")}>
              Viewing requests
            </Button>
            <Button
              icon="plus"
              onClick={() => {
                setAuction({ ...auctions[0], id: 99 });
                go("auction-form");
              }}
            >
              Create draft auction
            </Button>
          </>
        }
      />
      <div className="management-list">
        <Card className="management-row">
          <img src={imgs.porsche} alt="" />
          <div className="management-main">
            <div>
              <Status>Draft</Status>
              <span className="muted">Not visible publicly</span>
            </div>
            <h2>2021 Porsche 911 Carrera S</h2>
            <p>Starts 20 Jun, 09:00 · {formatMoney(78000)} starting price</p>
          </div>
          <div className="row-actions">
            <Button variant="secondary" onClick={() => go("auction-form")} icon="edit">
              Edit
            </Button>
            <Button variant="secondary" onClick={() => go("publish")}>
              Publish
            </Button>
            <Button variant="danger" onClick={() => setModal("auction-delete")} icon="trash">
              Delete
            </Button>
          </div>
        </Card>
        <Card className="management-row">
          <img src={imgs.lambo} alt="" />
          <div className="management-main">
            <div>
              <Status>{pending ? "Cancellation pending" : "Active"}</Status>
              <span className="muted">16 bids</span>
            </div>
            <h2>2020 Lamborghini Huracán EVO</h2>
            <p>Current bid {formatMoney(213500)} · Ends tomorrow, 16:00</p>
          </div>
          <div className="row-actions">
            {!pending && (
              <Button variant="secondary" onClick={() => go("cancel-auction")}>
                Request cancellation
              </Button>
            )}
            <Button variant="secondary" onClick={() => go("seller-viewings")}>
              Viewing requests
            </Button>
          </div>
        </Card>
        <Card className="management-row">
          <img src={imgs.mercedes} alt="" />
          <div className="management-main">
            <div>
              <Status>Completed</Status>
              <span className="muted">Result available</span>
            </div>
            <h2>2019 Mercedes-Benz AMG GT R</h2>
            <p>Sold for {formatMoney(124000)} · 10 Jun, 15:00</p>
          </div>
          <div className="row-actions">
            <Button
              variant="secondary"
              onClick={() => {
                setAuction(auctions[2]);
                go("auction");
              }}
            >
              View result
            </Button>
          </div>
        </Card>
      </div>
    </main>
  );
}
