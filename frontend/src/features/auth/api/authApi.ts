import { apiRequest } from "../../../services/apiClient";
export type User = {
  id: number;
  email: string;
  name: string;
  role: "user" | "admin";
};
export type AccountSession = { user: User | null; context: string };
export const authApi = {
  session: () => apiRequest<AccountSession>("accounts/session/"),
  signup: (name: string, email: string, password: string) =>
    apiRequest("accounts/signup/", "POST", { name, email, password }),
  login: (email: string, password: string) =>
    apiRequest<AccountSession & { user: User }>("accounts/login/", "POST", { email, password }),
  logout: () => apiRequest("accounts/logout/", "POST"),
};
