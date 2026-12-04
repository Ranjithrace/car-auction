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

export async function apiRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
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
      "X-CSRFToken": decodeURIComponent(csrf),
    },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: `HTTP ${response.status}` }));
    throw new Error(formatApiError(error) || `HTTP ${response.status}`);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
