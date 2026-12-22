import { Navigate } from "react-router-dom";
import type { CurrentUser } from "@/types/auth";
import { LandingPage } from "@/features/landing/LandingPage";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { TravelPage } from "@/features/travel/TravelPage";

export function HomeRoute({
  user,
  loginUrl,
}: {
  user: CurrentUser | null;
  loginUrl: string;
}) {
  if (!user) return <LandingPage loginUrl={loginUrl} />;
  if (!user.profileCompleted) return <Navigate replace to="/complete-profile" />;
  return <TravelPage name={user.name} />;
}

export function CompleteProfileRoute({ user }: { user: CurrentUser | null }) {
  if (!user || user.profileCompleted) return <Navigate replace to="/" />;
  return <ProfilePage user={user} />;
}

export function TravelRoute({
  user,
  loginUrl,
}: {
  user: CurrentUser | null;
  loginUrl: string;
}) {
  if (!user) return <Navigate replace to="/" />;
  return <HomeRoute user={user} loginUrl={loginUrl} />;
}
