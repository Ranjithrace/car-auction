/** API boundary for Django REST Framework. Not used until backend is enabled. */
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api";
export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  // TODO(Django): choose cookie/session auth + CSRF or token auth with the backend team.
  const response = await fetch(`${API_BASE}${path}`, { credentials: "include", ...init });
  if (!response.ok) throw new Error(`API request failed: ${response.status}`);
  return response.json() as Promise<T>;
}
