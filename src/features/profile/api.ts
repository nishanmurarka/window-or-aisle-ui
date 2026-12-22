import type { ProfileInput } from "@/types/profile";
import { authenticatedRequest } from "@/lib/http";

export function saveUserProfile(input: ProfileInput): Promise<void> {
  return authenticatedRequest<void>("/users/me/profile", "PUT", input);
}
