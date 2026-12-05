import { apiRequest } from "../../../services/apiClient";

export type AuctionSummary = {
  id: number;
  title: string;
  status: string;
  starting_price: string | null;
  end_at: string | null;
};

export type WatchlistEntry = { id: number; added_at: string; auction: AuctionSummary };
export type Bid = {
  id: number;
  amount: string;
  placed_at: string;
  auction: AuctionSummary;
  outcome: "won" | "ended" | "cancelled" | null;
};

export const biddingApi = {
  watchlist: () => apiRequest<{ entries: WatchlistEntry[] }>("bids/watchlist/"),
  saved: (id: number) => apiRequest<{ saved: boolean }>(`bids/watchlist/${id}/`),
  add: (id: number) => apiRequest<WatchlistEntry>(`bids/watchlist/${id}/`, "POST"),
  remove: (id: number) => apiRequest<{ saved: false }>(`bids/watchlist/${id}/`, "DELETE"),
  history: () => apiRequest<{ bids: Bid[] }>("bids/history/"),
  place: (id: number, amount: string) => apiRequest<Bid>(`bids/auctions/${id}/`, "POST", { amount }),
};
