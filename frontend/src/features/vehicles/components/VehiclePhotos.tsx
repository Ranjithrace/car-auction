import { useState, type ReactNode } from "react";
import { Button, Field, PageTitle, Card } from "../../../components/ui/index";
import type { Page } from "../../../types/navigation";
import { imgs } from "../../../data/mockData";

export function VehiclePhotos({ go, notify }: { go: (p: Page) => void; notify: (m: string) => void }) {
  return (
    <main className="container">
      <PageTitle
        back={() => go("my-vehicles")}
        eyebrow="Seller vehicle"
        title="Vehicle photographs"
        copy="2021 Porsche 911 Carrera S"
        actions={
          <Button icon="upload" onClick={() => notify("Photo upload simulated")}>
            Upload photos
          </Button>
        }
      />
      <div className="photo-grid">
        {[imgs.porsche, imgs.orange, imgs.mercedes].map((src, i) => (
          <Card className="photo-card" key={src}>
            <div className="image-wrap">
              <img src={src} alt="Vehicle" />
              {i === 0 && <span className="primary-tag">Primary</span>}
            </div>
            <Field label="Caption">
              <input
                defaultValue={["Front three-quarter view", "Exterior detail", "Rear profile"][i]}
              />
            </Field>
            <div className="photo-actions">
              <span>Display order {i + 1}</span>
              <button
                onClick={() => notify(i ? "Set as primary photo" : "Already the primary photo")}
              >
                {i ? "Make primary" : "Primary photo"}
              </button>
              <button onClick={() => notify("Photo removed")}>Remove</button>
            </div>
          </Card>
        ))}
      </div>
    </main>
  );
}
