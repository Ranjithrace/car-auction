import { useState, type ReactNode } from "react";
import { Icon, Button, Field } from "../../../components/ui/index";
import type { Account } from "../../../types/navigation";
import { auctions } from "../../../data/mockData";

export function Login({ onLogin, onBack }: { onLogin: (a: Account) => void; onBack: () => void }) {
  const [selected, setSelected] = useState<Account>("user");
  const [error, setError] = useState("");
  return (
    <main className="login-page">
      <section className="login-visual">
        <button className="brand light-brand" onClick={onBack}>
          <span className="brand-mark">
            <Icon name="gavel" />
          </span>
          <span>
            CAR<span>AUCTION</span>
          </span>
        </button>
        <div>
          <span className="eyebrow light">DEMO PLATFORM</span>
          <h1>
            Every role.
            <br />
            One marketplace.
          </h1>
          <p>
            Experience the auction platform as a Buyer & Seller or Administrator.
          </p>
        </div>
        <small>Vehicle photography from Unsplash</small>
      </section>
      <section className="login-form">
        <div className="login-box">
          <button className="back" onClick={onBack}>
            <Icon name="back" /> Return to marketplace
          </button>
          <span className="eyebrow">Welcome back</span>
          <h1>Sign in to Car Auction</h1>
          <p>Choose a demo account to test its exact permissions.</p>
          <div className="account-options">
            {[
              ["user", "Buyer & Seller", "Buy, bid and sell with one account"],
              ["admin", "Administrator", "Reviews and verification"],
            ].map((x) => (
              <button
                key={x[0]}
                className={selected === x[0] ? "selected" : ""}
                onClick={() => setSelected(x[0] as Account)}
              >
                <span>
                  <Icon name={x[0] === "admin" ? "shield" : "user"} />
                </span>
                <div>
                  <strong>{x[1]}</strong>
                  <small>{x[2]}</small>
                </div>
                <i>
                  <Icon name="check" size={14} />
                </i>
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              if (!data.get("email") || !data.get("password")) {
                setError("Enter both email and password to continue.");
                return;
              }
              onLogin(selected);
            }}
            className="form-stack"
          >
            <Field label="Email address">
              <input name="email" type="email" defaultValue={`${selected}@carauction.test`} />
            </Field>
            <Field label="Password">
              <input name="password" type="password" defaultValue="demo1234" />
            </Field>
            {error && <div className="form-error">{error}</div>}
            <Button type="submit">
              Sign in as{" "}
              {selected === "user" ? "Buyer & Seller" : "Administrator"}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}
