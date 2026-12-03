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
    throw new Error(
      typeof error.detail === "string" ? error.detail : JSON.stringify(error),
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
