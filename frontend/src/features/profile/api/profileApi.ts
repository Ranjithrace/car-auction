import { apiRequest } from "../../../services/apiClient";
import type { User } from "../../auth/api/authApi";

export type ProfileInput = { name: string; email: string; phone: string };
export type ProfileResponse = {
  user: User;
  profile: {
    phone: string;
    status: "active" | "inactive";
    created_at: string;
    updated_at: string | null;
  };
};

export const profileApi = {
  get: () => apiRequest<ProfileResponse>("accounts/profile/"),
  save: (input: ProfileInput) => apiRequest<ProfileResponse>("accounts/profile/", "PUT", input),
};
