import { apiRequest } from "../../../services/apiClient";

export type RequestSummary = {
  id: number;
  subject: string;
  status: "open" | "cancelled" | "resolved";
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
};
export type SupportRequest = RequestSummary & { description: string };
export type WidgetConfig = { propertyId: string; widgetId: string };
export type VisitorContext = { userId: string; hash: string; name?: string };

export const statusLabel = { open: "Open", cancelled: "Cancelled", resolved: "Resolved" };
export function supportDate(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export const supportApi = {
  list: () => apiRequest<{ requests: RequestSummary[] }>("support/requests/"),
  detail: (id: number) => apiRequest<SupportRequest>(`support/requests/${id}/`),
  create: (input: Pick<SupportRequest, "subject" | "description">) =>
    apiRequest<SupportRequest>("support/requests/", "POST", input),
  cancel: (id: number) =>
    apiRequest<SupportRequest>(`support/requests/${id}/cancel/`, "POST", { confirmed: true }),
  widget: () => apiRequest<{ widget: WidgetConfig; accountId: number }>("support/chat-widget/"),
  context: () => apiRequest<VisitorContext>("support/chat-context/"),
};
