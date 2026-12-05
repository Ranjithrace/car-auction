import { VehiclesModule } from '../features/vehicles/VehiclesModule';
import { AuctionsModule } from '../features/auctions/AuctionsModule';
import { PaymentsModule } from "../features/payments/PaymentsModule";
import { useEffect, useMemo, useState } from "react";
import { Icon, Button } from "../components/ui/index";
import { BidHistoryPage, WatchlistPage } from '../features/bidding/BuyerPages';
import { Home } from "../features/home/pages/HomePage";
import { Login } from "../features/auth/pages/LoginPage";
import { BuyerViewings, SellerViewings } from "../features/viewings/pages/SellerViewingRequestsPage";
import { AdminHome } from "../features/admin/pages/AdminDashboardPage";
import { Profile } from "../features/profile/pages/ProfilePage";
import { profileInitials } from "../features/profile/initials";
import { notifySupportSessionChanged } from "../features/support/api/chatSession";
import { EditProfile } from "../features/profile/pages/EditProfilePage";
import { CreateSupportRequest } from "../features/support/pages/CreateSupportRequestPage";
import { Support } from "../features/support/pages/SupportRequestsPage";
import { SupportDetails } from "../features/support/pages/SupportRequestDetailsPage";
import { SupportChat } from "../features/support/components/SupportChatPanel";
import type { Page, Account } from "../types/navigation";

import {authApi,type User} from '../features/auth/api/authApi';
export default function App() {
  const [user,setUser]=useState<User|null>(null);
  const [authReady,setAuthReady]=useState(false);
  const [authError,setAuthError]=useState('');
  const [signingOut, setSigningOut] = useState(false);
  useEffect(()=>{authApi.session().then(({user})=>{setUser(user);setAccount(user?.role??'visitor');if(user?.role==='admin')setPage('admin');else if(user && new URLSearchParams(location.search).has('payment'))setPage('payments');else if(!user && new URLSearchParams(location.search).has('payment'))setPage('login');}).catch(e=>setAuthError(String(e))).finally(()=>setAuthReady(true));},[]);
  const [account, setAccount] = useState<Account>("visitor");
  const [page, setPage] = useState<Page>("home");
  const [supportRequestId, setSupportRequestId] = useState<number | null>(null);
  const [auctionLink, setAuctionLink] = useState<{ id: number; source: Page } | null>(null);
  const [toast, setToast] = useState("");
  const [mobile, setMobile] = useState(false);

  const buyer = account === "user";
  const seller = account === "user";
  const admin = account === "admin";
  const authenticated = account !== "visitor";
  const currentName = user?.name ?? "Visitor";

  // Keep the navigation consistent with the server-side account roles.
  const adminPages: Page[] = ["admin", "admin-cancellations", "cancellation-review", "verifications", "verification"];
  const userPages: Page[] = ["watchlist", "history", "buyer-viewings", "my-vehicles", "vehicle-form", "vehicle-photos", "my-auctions", "auction-form", "publish", "cancel-auction", "seller-viewings", "billing", "billing-form", "payments", "payment-details", "pay", "payment-status", "receipt", "support", "support-form", "support-details", "chat"];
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
  const openAuction = (id: number) => {
    setAuctionLink({ id, source: page });
    go("auction");
  };
  const openSupportRequest = (id: number) => {
    setSupportRequestId(id);
    go("support-details");
  };
  const logout = async () => {
    setSigningOut(true);
    notifySupportSessionChanged();
    try {
      await authApi.logout();
    } catch (error) {
      notify(String(error));
      return;
    } finally {
      setSigningOut(false);
    }
    notifySupportSessionChanged();
    window.history.replaceState(null,"","/");
    setSupportRequestId(null);
    setAuctionLink(null);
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
            <button className="profile-chip" onClick={() => go("profile")} aria-label="Your profile" title={currentName}>
              <span aria-hidden="true">{profileInitials(currentName)}</span>
              <div>
                <strong>{currentName}</strong>
                <small>
                  {admin ? "Administrator" : "Buyer & Seller"}
                </small>
              </div>
            </button>
            <button className="icon-btn" onClick={logout} disabled={signingOut} title="Sign out">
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
    if (["auctions", "auction", "my-auctions", "admin-cancellations", "cancellation-review", "auction-form", "publish", "cancel-auction"].includes(page)) {
      const mode = ["admin-cancellations", "cancellation-review"].includes(page) ? "admin" : ["auctions", "auction"].includes(page) ? "public" : "mine";
      const direct = page === "auction" ? auctionLink : null;
      return <AuctionsModule initialAuctionId={direct?.id} onBack={direct ? () => go(direct.source) : undefined} key={`${mode}-${direct?.id ?? "list"}-${user?.id ?? 'guest'}`} mode={mode} user={user} go={go} notify={notify}/>;
    }
    if (page === "login")
      return (
        <Login
          onLogin={(u) => {
            notifySupportSessionChanged();
            setSupportRequestId(null);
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
    if (page === "watchlist")
      return <WatchlistPage key={user?.id} openAuction={openAuction} browse={() => go("auctions")} notify={notify} />;
    if (page === "history")
      return <BidHistoryPage key={user?.id} openAuction={openAuction} browse={() => go("auctions")} wonAuctions={() => go("pay")} />;
    if (page === "buyer-viewings")
      return <BuyerViewings key={user?.id} openAuction={openAuction} />;
    if (["vehicles","vehicle","my-vehicles","vehicle-form","vehicle-photos","verifications","verification"].includes(page)) {
      const mode = ["verifications","verification"].includes(page)?'admin':['my-vehicles','vehicle-form','vehicle-photos'].includes(page)?'mine':'public';
      return <VehiclesModule key={`${mode}-${user?.id??'guest'}`} mode={mode} notify={notify}/>;
    }
    if (page === "seller-viewings") return <SellerViewings key={user?.id} back={() => go("my-auctions")} notify={notify} />;
    if (page === "admin") return <AdminHome go={go} />;
    if (page === "profile")
      return <Profile key={user?.id} buyer={buyer} go={go} />;
    if (page === "profile-edit")
      return <EditProfile key={user?.id} back={() => go("profile")} onSaved={(updated) => {
        notifySupportSessionChanged();
        setUser(updated);
        go("profile");
        notify("Profile updated.");
      }} />;
    if (["billing", "billing-form", "payments", "payment-details", "pay", "payment-status", "receipt"].includes(page))
      return <PaymentsModule initial={page === "billing" || page === "billing-form" ? "billing" : page === "pay" ? "pay" : "history"} exit={() => go("profile")} />;
    if (page === "support" || (page === "support-details" && supportRequestId === null))
      return <Support key={user?.id} go={go} open={openSupportRequest} />;
    if (page === "support-form")
      return <CreateSupportRequest key={user?.id} back={() => go("support")} onCreated={(id) => {
        openSupportRequest(id);
        notify("Support request created.");
      }} />;
    if (page === "support-details" && supportRequestId !== null)
      return <SupportDetails key={`${user?.id}-${supportRequestId}`} id={supportRequestId} back={() => go("support")} />;
    if (page === "chat" && user)
      return signingOut
        ? <main className="narrow container" role="status">Signing out…</main>
        : <SupportChat key={user.id} accountId={user.id} go={go} />;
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
    </div>
  );
}
