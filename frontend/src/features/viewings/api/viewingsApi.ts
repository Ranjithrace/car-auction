import { apiRequest } from "../../../services/apiClient";

export type Viewing = {
  id: number;
  auction_id: number;
  title: string;
  buyer_name?: string;
  status: "pending" | "accepted" | "rejected";
  auction_cancelled: boolean;
  requested_viewing_at: string;
  created_at: string;
  responded_at: string | null;
  rejection_reason: string;
  suggested_viewing_at: string | null;
};

export type ResponseAction = "accept" | "reject" | "suggest";
type ViewingResponse =
  | { action: "accept" }
  | { action: "reject"; rejection_reason: string }
  | { action: "suggest"; rejection_reason: string; suggested_viewing_at: string };

export const viewingsApi = {
  mine: () => apiRequest<{ requests: Viewing[] }>("viewings/mine/"),
  incoming: () => apiRequest<{ requests: Viewing[] }>("viewings/incoming/"),
  request: (id: number, requested_viewing_at: string) =>
    apiRequest<Viewing>(`viewings/auctions/${id}/`, "POST", { requested_viewing_at }),
  respond: (id: number, response: ViewingResponse) =>
    apiRequest<Viewing>(`viewings/${id}/respond/`, "POST", response),
};
