import { VehiclesModule } from '../features/vehicles/VehiclesModule';
import { AuctionsModule } from '../features/auctions/AuctionsModule';
import { PaymentsModule } from "../features/payments/PaymentsModule";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Icon, Button, Status, Field, PageTitle, Card, Modal } from "../components/ui/index";
import { AuctionCard } from "../features/auctions/components/AuctionCard";
import { Home } from "../features/home/pages/HomePage";
import { Login } from "../features/auth/pages/LoginPage";
import { AuctionDetails } from "../features/auctions/pages/AuctionDetailsPage";
import { MyAuctions } from "../features/auctions/pages/MyAuctionsPage";
import { Publish } from "../features/auctions/components/PublishAuctionPreview";
import { SellerViewings } from "../features/viewings/pages/SellerViewingRequestsPage";
import { ViewingResponse } from "../features/viewings/components/ViewingResponseForm";
import { AdminHome } from "../features/admin/pages/AdminDashboardPage";
import { PendingCancellations } from "../features/admin/pages/PendingCancellationsPage";
import { CancellationReview } from "../features/admin/components/CancellationReviewForm";
import { Profile } from "../features/profile/pages/ProfilePage";
import { Support } from "../features/support/pages/SupportRequestsPage";
import { SupportDetails } from "../features/support/pages/SupportRequestDetailsPage";
import { SupportChat } from "../features/support/components/SupportChatPanel";
import { FormPage, Empty } from "../components/forms/FormPage";
import type { Page, Account } from "../types/navigation";
import { imgs, auctions, formatMoney } from "../data/mockData";

import {authApi,type User} from '../features/auth/api/authApi';
export default function App() {
  const [user,setUser]=useState<User|null>(null);
  const [authReady,setAuthReady]=useState(false);
  const [authError,setAuthError]=useState('');
  useEffect(()=>{authApi.session().then(({user})=>{setUser(user);setAccount(user?.role??'visitor');if(user?.role==='admin')setPage('admin');else if(user && new URLSearchParams(location.search).has('payment'))setPage('payments');else if(!user && new URLSearchParams(location.search).has('payment'))setPage('login');}).catch(e=>setAuthError(String(e))).finally(()=>setAuthReady(true));},[]);
  const [account, setAccount] = useState<Account>("visitor");
  const [page, setPage] = useState<Page>("home");
  const [selectedAuction, setSelectedAuction] = useState(auctions[0]);
  const [watchlist, setWatchlist] = useState<number[]>([2]);
  const [bids, setBids] = useState([{ auction: 3, amount: 124000, date: "10 Jun 2025, 14:42" }]);
  const [modal, setModal] = useState<
    "vehicle-delete" | "auction-delete" | "support-cancel" | null
  >(null);
  const [toast, setToast] = useState("");
  const [bidError, setBidError] = useState("");
  const [cancelPending, setCancelPending] = useState(false);
  const [viewingStatus, setViewingStatus] = useState("Pending");
  const [mobile, setMobile] = useState(false);
  const [auctionSearch, setAuctionSearch] = useState("");
  const [auctionStatus, setAuctionStatus] = useState("All statuses");

  const buyer = account === "user";
  const seller = account === "user";
  const admin = account === "admin";
  const authenticated = account !== "visitor";
  const currentName = user?.name ?? "Visitor";

  // Frontend-only navigation guard. TODO(Django): authorize every API request server-side.
  const adminPages: Page[] = ["admin", "admin-cancellations", "cancellation-review", "verifications", "verification"];
  const userPages: Page[] = ["bid", "watchlist", "history", "viewing", "my-vehicles", "vehicle-form", "vehicle-photos", "my-auctions", "auction-form", "publish", "cancel-auction", "seller-viewings", "viewing-response", "billing", "billing-form", "payments", "payment-details", "pay", "payment-status", "receipt", "support", "support-form", "support-details", "chat"];
  const accessible = (target: Page) => account === "admin"
    ? (!userPages.includes(target) && (adminPages.includes(target) || ["login", "profile", "profile-edit"].includes(target)))
    : account === "user" ? !adminPages.includes(target)
    : !adminPages.includes(target) && !userPages.includes(target) && !["profile", "profile-edit"].includes(target);

  const go = (p: Page) => {
    if (!accessible(p)) { setPage(account === "admin" ? "admin" : "home"); return; }
    setPage(p);
    setMobile(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };
  const openAuction = (a = auctions[0]) => {
    setSelectedAuction(a);
    // Prototype card IDs are not database auction IDs. Open the real catalogue.
    go("auctions");
  };
  const logout = async () => {
    try { await authApi.logout(); } catch(e) { notify(String(e)); return; }
    window.history.replaceState(null,"","/");
    setUser(null);
    setAccount("visitor");
    setPage("home");
    notify("You have signed out");
  };

  const publicNav = [
    { label: "Auctions", page: "auctions" as Page },
    { label: "Vehicles", page: "vehicles" as Page },
  ];
  const userNav = useMemo(() => {
    const nav = [...publicNav];
    if (seller)
      nav.push(
        { label: "My auctions", page: "my-auctions" },
        { label: "My vehicles", page: "my-vehicles" },
      );
    if (buyer)
      nav.push(
        { label: "Watchlist", page: "watchlist" },
        { label: "Bid history", page: "history" },
      );
    return nav;
  }, [buyer, seller]);


  const header = page !== "login" && (
    <header className={`site-header ${admin ? "admin-header" : ""}`}>
      <button className="brand" onClick={() => go(admin ? "admin" : "home")}>
        <span className="brand-mark">
          <Icon name={admin ? "shield" : "gavel"} size={21} />
        </span>
        <span>
          CAR<span>AUCTION</span>
        </span>
      </button>
      <button className="mobile-toggle" aria-label={mobile ? "Close navigation menu" : "Open navigation menu"} aria-expanded={mobile} aria-controls="main-navigation" onClick={() => setMobile(!mobile)}>
        <Icon name="menu" />
      </button>
      <nav id="main-navigation" className={mobile ? "open" : ""}>
        {(admin
          ? [
              { label: "Cancellation requests", page: "admin-cancellations" as Page },
              { label: "Vehicle verification", page: "verifications" as Page },
            ]
          : userNav
        ).map((n) => (
          <button
            key={n.page}
            onClick={() => go(n.page)}
            className={page === n.page ? "active" : ""}
          >
            {n.label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        {authenticated ? (
          <>
            <button className="profile-chip" onClick={() => go("profile")}>
              <span>
                {currentName
                  .split(" ")
                  .map((x) => x[0])
                  .join("")}
              </span>
              <div>
                <strong>{currentName}</strong>
                <small>
                  {admin ? "Administrator" : "Buyer & Seller"}
                </small>
              </div>
            </button>
            <button className="icon-btn" onClick={logout} title="Sign out">
              <Icon name="logout" />
            </button>
          </>
        ) : (
          <Button onClick={() => go("login")}>Sign in</Button>
        )}
      </div>
    </header>
  );

  const renderPage = () => {
    if (!authReady) return <main className="container">Loading account…</main>;
    if (authError) return <main className="container" role="alert">{authError} — restart the backend and reload.</main>;
    if (!accessible(page)) return account === "admin" ? <AdminHome go={go} /> : <Home account={account} buyer={buyer} seller={seller} go={go} openAuction={openAuction} />;
    if (["auctions", "my-auctions", "admin-cancellations", "cancellation-review", "auction-form", "publish", "cancel-auction"].includes(page)) {
      const mode = ["admin-cancellations", "cancellation-review"].includes(page) ? "admin" : page === "auctions" ? "public" : "mine";
      return <AuctionsModule key={`${mode}-${user?.id ?? 'guest'}`} mode={mode} user={user} go={go} notify={notify}/>;
    }
    if (page === "login")
      return (
        <Login
          onLogin={(u) => {
            setUser(u);
            const a = u.role;
            setAccount(a);
            // setPage directly because go() still sees the previous account in this event.
            setPage(a === "admin" ? "admin" : new URLSearchParams(location.search).has("payment") ? "payments" : "home");
            notify(`Signed in as ${a === "user" ? "Buyer & Seller" : "Administrator"}`);
          }}
          onBack={() => go("home")}
        />
      );
    if (page === "home")
      return (
        <Home account={account} buyer={buyer} seller={seller} go={go} openAuction={openAuction} />
      );
    if (page === "auctions")
      return (
        <main className="container">
          <PageTitle
            eyebrow="Live marketplace"
            title="Vehicle auctions"
            copy="Browse verified vehicles and follow every bid in real time."
          />
          <div className="filter-row">
            <div className="search">
              <Icon name="eye" />
              <input aria-label="Search auctions" placeholder="Search make or model" value={auctionSearch} onChange={(e) => setAuctionSearch(e.target.value)} />
            </div>
            <select aria-label="Auction status" value={auctionStatus} onChange={(e) => setAuctionStatus(e.target.value)}>
              <option>All statuses</option>
              <option>Active</option>
              <option>Completed</option>
            </select>
          </div>
          <div className="card-grid">
            {auctions
              .filter((a) => `${a.make} ${a.model}`.toLowerCase().includes(auctionSearch.toLowerCase()))
              .filter((a) => auctionStatus === "All statuses" || a.status === auctionStatus)
              .map((a) => (
                <AuctionCard key={a.id} a={a} open={() => openAuction(a)} />
              ))}
          </div>
        </main>
      );
    if (page === "auction")
      return (
        <AuctionDetails
          a={selectedAuction}
          buyer={buyer}
          watched={watchlist.includes(selectedAuction.id)}
          onWatch={() => {
            setWatchlist((x) =>
              x.includes(selectedAuction.id)
                ? x.filter((id) => id !== selectedAuction.id)
                : [...x, selectedAuction.id],
            );
            notify(
              watchlist.includes(selectedAuction.id)
                ? "Removed from watchlist"
                : "Added to watchlist",
            );
          }}
          go={go}
        />
      );
    if (page === "bid")
      return (
        <main className="narrow container">
          <PageTitle
            back={() => go("auction")}
            eyebrow="Place bid"
            title={`${selectedAuction.make} ${selectedAuction.model}`}
            copy="Your bid is binding once submitted."
          />
          <Card>
            <div className="summary-strip">
              <div>
                <span>Current highest bid</span>
                <strong>{formatMoney(selectedAuction.bid)}</strong>
              </div>
              <div>
                <span>Minimum increment</span>
                <strong>{formatMoney(selectedAuction.inc)}</strong>
              </div>
              <div>
                <span>Minimum next bid</span>
                <strong>{formatMoney(selectedAuction.bid + selectedAuction.inc)}</strong>
              </div>
            </div>
            <form
              onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const amount = Number(new FormData(e.currentTarget).get("bid"));
                if (amount < selectedAuction.bid + selectedAuction.inc) {
                  setBidError(
                    `Bid must be at least ${formatMoney(selectedAuction.bid + selectedAuction.inc)}`,
                  );
                  return;
                }
                setBidError("");
                selectedAuction.bid = amount;
                setBids((x) => [...x, { auction: selectedAuction.id, amount, date: "Just now" }]);
                notify("Your bid was placed successfully");
                go("auction");
              }}
              className="form-stack"
            >
              <Field
                label="Bid amount (GBP)"
                hint={`Enter ${formatMoney(selectedAuction.bid + selectedAuction.inc)} or more`}
              >
                <div className="money-input">
                  <span>£</span>
                  <input
                    name="bid"
                    type="number"
                    defaultValue={selectedAuction.bid + selectedAuction.inc}
                  />
                </div>
              </Field>
              {bidError && <div className="form-error">{bidError}</div>}
              <div className="form-actions">
                <Button variant="secondary" onClick={() => go("auction")}>
                  Cancel
                </Button>
                <Button type="submit">Submit bid</Button>
              </div>
            </form>
          </Card>
        </main>
      );
    if (page === "watchlist")
      return (
        <main className="container">
          <PageTitle
            eyebrow="Buyer"
            title="Watchlist"
            copy={`${watchlist.length} saved auction${watchlist.length === 1 ? "" : "s"}`}
          />
          {watchlist.length ? (
            <div className="card-grid">
              {auctions
                .filter((a) => watchlist.includes(a.id))
                .map((a) => (
                  <div key={a.id} className="relative">
                    <AuctionCard a={a} open={() => openAuction(a)} />
                    <button
                      className="remove-link"
                      onClick={() => {
                        setWatchlist((x) => x.filter((id) => id !== a.id));
                        notify("Removed from watchlist");
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
            </div>
          ) : (
            <Empty
              title="Your watchlist is empty"
              copy="Save an active auction from its details page."
              action={<Button onClick={() => go("auctions")}>Browse auctions</Button>}
            />
          )}
        </main>
      );
    if (page === "history")
      return (
        <main className="container">
          <PageTitle
            eyebrow="Buyer"
            title="Bidding history"
            copy="Prototype bid history. Real completed auctions are available below."
            actions={<Button onClick={()=>go("pay")}>Won auctions</Button>}
          />
          <Card className="table-card">
            <table>
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Bid amount</th>
                  <th>Placed</th>
                  <th>Auction status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {bids.map((b, i) => {
                  const a = auctions.find((x) => x.id === b.auction) || auctions[0];
                  return (
                    <tr key={i}>
                      <td>
                        <strong>
                          {a.make} {a.model}
                        </strong>
                        <small>{a.year}</small>
                      </td>
                      <td>
                        <strong>{formatMoney(b.amount)}</strong>
                      </td>
                      <td>{b.date}</td>
                      <td>
                        <Status>{a.status}</Status>
                      </td>
                      <td>
                        <button className="table-link" onClick={() => openAuction(a)}>
                          Open <Icon name="arrow" size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </main>
      );
    if (page === "viewing")
      return (
        <FormPage
          back={() => go("auction")}
          eyebrow="Buyer request"
          title="Request a vehicle viewing"
          copy={`${selectedAuction.year} ${selectedAuction.make} ${selectedAuction.model}`}
          onSubmit={() => {
            setViewingStatus("Pending");
            notify("Viewing request sent to the seller");
            go("auction");
          }}
          submit="Send request"
        >
          <Field label="Requested date">
            <input required type="date" defaultValue="2025-06-18" />
          </Field>
          <Field label="Requested time">
            <input required type="time" defaultValue="14:30" />
          </Field>
          <div className="info-box">
            <Icon name="clock" />
            <p>The seller will review your requested time and may suggest an alternative.</p>
          </div>
        </FormPage>
      );
    if (["vehicles","vehicle","my-vehicles","vehicle-form","vehicle-photos","verifications","verification"].includes(page)) {
      const mode = ["verifications","verification"].includes(page)?'admin':['my-vehicles','vehicle-form','vehicle-photos'].includes(page)?'mine':'public';
      return <VehiclesModule key={`${mode}-${user?.id??'guest'}`} mode={mode} notify={notify}/>;
    }
    if (page === "my-auctions")
      return (
        <MyAuctions
          go={go}
          setAuction={setSelectedAuction}
          setModal={setModal}
          pending={cancelPending}
        />
      );
    if (page === "auction-form")
      return (
        <FormPage
          back={() => go("my-auctions")}
          eyebrow="Seller auction"
          title={selectedAuction.id === 99 ? "Create draft auction" : "Edit draft auction"}
          copy="Only draft auctions can be edited."
          onSubmit={() => {
            notify("Auction draft saved");
            go("my-auctions");
          }}
          submit="Save draft"
        >
          <Field label="Vehicle">
            <select defaultValue="porsche">
              <option value="porsche">2021 Porsche 911 Carrera S</option>
              <option>2020 Lamborghini Huracán EVO</option>
            </select>
          </Field>
          <div className="form-grid">
            <Field label="Starting price (GBP)">
              <input type="number" defaultValue="78000" />
            </Field>
            <Field label="Minimum bid increment (GBP)">
              <input type="number" defaultValue="500" />
            </Field>
            <Field label="Start date and time">
              <input type="datetime-local" defaultValue="2025-06-20T09:00" />
            </Field>
            <Field label="End date and time">
              <input type="datetime-local" defaultValue="2025-06-27T18:00" />
            </Field>
          </div>
        </FormPage>
      );
    if (page === "publish") return <Publish go={go} notify={notify} />;
    if (page === "cancel-auction")
      return (
        <FormPage
          back={() => go("my-auctions")}
          eyebrow="Seller request"
          title="Request auction cancellation"
          copy="An administrator must review this request. Submitting does not cancel the auction."
          onSubmit={() => {
            setCancelPending(true);
            notify("Cancellation request submitted for review");
            go("my-auctions");
          }}
          submit="Submit request"
        >
          <Card className="inline-summary">
            <img src={imgs.lambo} alt="" />
            <div>
              <strong>2020 Lamborghini Huracán EVO</strong>
              <span>Active · Current bid {formatMoney(213500)}</span>
            </div>
          </Card>
          <Field label="Cancellation reason">
            <textarea
              required
              rows={6}
              placeholder="Explain why this auction should be cancelled…"
            />
          </Field>
        </FormPage>
      );
    if (page === "seller-viewings") return <SellerViewings go={go} status={viewingStatus} />;
    if (page === "viewing-response")
      return <ViewingResponse go={go} setStatus={setViewingStatus} notify={notify} />;
    if (page === "admin") return <AdminHome go={go} />;
    if (page === "admin-cancellations")
      return <PendingCancellations go={go} hasNew={cancelPending} />;
    if (page === "cancellation-review") return <CancellationReview go={go} notify={notify} />;
    if (page === "profile")
      return <Profile name={currentName} email={user?.email??""} account={account} buyer={buyer} go={go} />;
    if (page === "profile-edit")
      return (
        <FormPage
          back={() => go("profile")}
          eyebrow="Account"
          title="Edit profile"
          copy="Profile editing is not implemented yet."
          onSubmit={() => {
            notify("Profile editing is not implemented yet");
            go("profile");
          }}
          submit="Save changes"
        >
          <Field label="Display name">
            <input defaultValue={currentName} />
          </Field>
          <Field label="Email address">
            <input
              type="email"
              defaultValue={user?.email??""}
            />
          </Field>
          <Field label="Phone number">
            <input type="tel" defaultValue="+44 7700 900 154" />
          </Field>
          <Field label="Account status">
            <input value="Active" disabled />
          </Field>
        </FormPage>
      );
    if (["billing", "billing-form", "payments", "payment-details", "pay", "payment-status", "receipt"].includes(page))
      return <PaymentsModule initial={page === "billing" || page === "billing-form" ? "billing" : page === "pay" ? "pay" : "history"} exit={() => go("profile")} />;
    if (page === "support") return <Support go={go} />;
    if (page === "support-form")
      return (
        <FormPage
          back={() => go("support")}
          eyebrow="Customer support"
          title="Create support request"
          copy="Tell our support team how they can help."
          onSubmit={() => {
            notify("Support request created");
            go("support");
          }}
          submit="Submit request"
        >
          <Field label="Subject">
            <input required placeholder="Brief summary of your issue" />
          </Field>
          <Field label="Description">
            <textarea
              required
              rows={7}
              placeholder="Include any details that will help us understand the issue…"
            />
          </Field>
        </FormPage>
      );
    if (page === "support-details") return <SupportDetails go={go} setModal={setModal} />;
    if (page === "chat") return <SupportChat go={go} />;
    return null;
  };

  return (
    <div className="app">
      {header}
      {renderPage()}
      {toast && (
        <div className="toast">
          <Icon name="check" />
          {toast}
        </div>
      )}
      {modal === "auction-delete" && (
        <Modal
          title="Delete draft auction?"
          onClose={() => setModal(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setModal(null);
                  notify("Draft auction deleted");
                }}
              >
                Confirm delete
              </Button>
            </>
          }
        >
          <p>
            Delete the draft auction for <strong>2021 Porsche 911 Carrera S</strong>? This action
            cannot be undone.
          </p>
        </Modal>
      )}
      {modal === "support-cancel" && (
        <Modal
          title="Cancel support request?"
          onClose={() => setModal(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>
                Keep request
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setModal(null);
                  notify("Support request cancelled");
                  go("support");
                }}
              >
                Confirm cancellation
              </Button>
            </>
          }
        >
          <p>
            Support will stop working on <strong>SR-1048 · Payment receipt not available</strong>.
          </p>
        </Modal>
      )}
    </div>
  );
}
