import { apiRequest } from "../../../services/apiClient";
export type User = {
  id: number;
  email: string;
  name: string;
  role: "user" | "admin";
};
export const authApi = {
  session: () => apiRequest<{ user: User | null }>("accounts/session/"),
  signup: (name: string, email: string, password: string) =>
    apiRequest("accounts/signup/", "POST", { name, email, password }),
  login: (email: string, password: string) =>
    apiRequest<{ user: User }>("accounts/login/", "POST", { email, password }),
  logout: () => apiRequest("accounts/logout/", "POST"),
};
