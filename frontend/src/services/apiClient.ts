// DRF field errors may contain nested objects or lists rather than a detail string.
export function formatApiError(value: unknown, fields: string[] = []): string {
  if (Array.isArray(value)) {
    return value.map((item) => formatApiError(item, fields)).filter(Boolean).join("; ");
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => formatApiError(item,
        ["detail", "message", "error", "non_field_errors"].includes(key)
          ? fields : [...fields, key.replace(/_/g, " ")]))
      .filter(Boolean).join("; ");
  }
  if (value === null || value === undefined || value === "") return "";
  const label = fields.join(" / ");
  return label ? `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${String(value)}` : String(value);
}

export const accountChangedEvent = "car-auction:account-changed";
let accountContext = "anonymous";
const bootstrap = new Set(["accounts/session/", "accounts/login/", "accounts/signup/"]);

export function setAccountContext(context: string) {
  accountContext = context;
}

export async function apiRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const expectedContext = bootstrap.has(path) ? null : accountContext;
  const csrf =
    document.cookie
      .split("; ")
      .find((x) => x.startsWith("csrftoken="))
      ?.split("=")[1] ?? "";
  const response = await fetch(`/api/${path}`, {
    method,
    credentials: "same-origin",
    headers: {
      ...(body instanceof FormData ? {} : {"Content-Type": "application/json"}),
      ...(expectedContext !== null ? { "X-Account-Context": expectedContext } : {}),
      "X-CSRFToken": decodeURIComponent(csrf),
    },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: `HTTP ${response.status}` }));
    if (response.status === 409 && error?.code === "account_changed") {
      window.dispatchEvent(new Event(accountChangedEvent));
      throw new Error(error.detail);
    }
    throw new Error(formatApiError(error) || `HTTP ${response.status}`);
  }
  const data = response.status === 204 ? (undefined as T) : await response.json() as T;
  if (expectedContext !== null && expectedContext !== accountContext) {
    throw new Error("Your sign-in changed. Reopen this page before trying again.");
  }
  return data;
}
