export type BillingInput = {
  full_name: string;
  address_line: string;
  city: string;
  postal_code: string;
  country: string;
};
export type Billing = BillingInput & { id: number; created_at: string };
export type Receipt = {
  receipt_number: string;
  issued_at: string;
  total_amount: string;
  billed_name_snapshot: string;
  billing_address_snapshot: BillingInput;
  document_url: string;
};
export type Payment = {
  id: number;
  auction_id: number;
  auction_title: string;
  amount: string;
  status: string;
  created_at: string;
  completed_at: string | null;
  provider_reference: string;
  failure_reason: string;
  billing_snapshot: BillingInput;
  receipt: Receipt | null;
};

export type Auction = { id: number; title: string; amount: string };
import { apiRequest } from "../../../services/apiClient";
const request = <T>(path: string, method = "GET", body?: unknown) =>
  apiRequest<T>("payments/" + path, method, body);
export const paymentsApi = {
  billing: () => request<Billing[]>("billing/"),
  save: (data: BillingInput, id?: number) =>
    request<Billing>(
      id ? `billing/${id}/` : "billing/",
      id ? "PUT" : "POST",
      data,
    ),
  remove: (id: number) => request<void>(`billing/${id}/`, "DELETE"),
  history: () => request<Payment[]>("history/"),
  details: (id: number) => request<Payment>(`history/${id}/`),
  receipt: (id: number) => request<Receipt>(`history/${id}/receipt/`),
  auctions: () => request<Auction[]>("auctions/"),
  checkout: (auction_id: number, billing_id: number) =>
    request<{ url: string }>("checkout/", "POST", { auction_id, billing_id }),
  refresh: (id: number, cancel = false) =>
    request<Payment>(`history/${id}/refresh/`, "POST", { cancel }),
};
