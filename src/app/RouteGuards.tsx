import { Navigate } from "react-router-dom";
import type { CurrentUser } from "@/types/auth";
import { ChatsPage } from "@/features/chat/ChatsPage";
import { HomePage } from "@/features/home/HomePage";
import { LandingPage } from "@/features/landing/LandingPage";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { TravelPage } from "@/features/travel/TravelPage";
import { TripsPage } from "@/features/travel/TripsPage";

export function HomeRoute({
  user,
  loginUrl,
}: {
  user: CurrentUser | null;
  loginUrl: string;
}) {
  if (!user) return <LandingPage loginUrl={loginUrl} />;
  if (!user.profileCompleted) return <Navigate replace to="/complete-profile" />;
  return <HomePage userId={user.id} name={user.name} />;
}

export function CompleteProfileRoute({ user }: { user: CurrentUser | null }) {
  if (!user || user.profileCompleted) return <Navigate replace to="/" />;
  return <ProfilePage user={user} mode="onboarding" />;
}

export function TravelRoute({ user }: { user: CurrentUser | null }) {
  if (!user) return <Navigate replace to="/" />;
  if (!user.profileCompleted) return <Navigate replace to="/complete-profile" />;
  return <TravelPage userId={user.id} name={user.name} />;
}

export function TripsRoute({ user }: { user: CurrentUser | null }) {
  if (!user) return <Navigate replace to="/" />;
  if (!user.profileCompleted) return <Navigate replace to="/complete-profile" />;
  return <TripsPage userId={user.id} />;
}

export function ChatsRoute({ user }: { user: CurrentUser | null }) {
  if (!user) return <Navigate replace to="/" />;
  if (!user.profileCompleted) return <Navigate replace to="/complete-profile" />;
  return <ChatsPage userId={user.id} />;
}

export function ProfileEditRoute({
  user,
  onSignOut,
  signingOut,
}: {
  user: CurrentUser | null;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  if (!user) return <Navigate replace to="/" />;
  if (!user.profileCompleted) return <Navigate replace to="/complete-profile" />;
  return (
    <ProfilePage
      user={user}
      mode="edit"
      onSignOut={onSignOut}
      signingOut={signingOut}
    />
  );
}
