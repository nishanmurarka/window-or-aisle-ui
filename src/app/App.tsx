import { Navigate, Route, Routes } from "react-router-dom";
import { Button, Card, Icon, LoadingScreen, Problem } from "@/components";
import { LoginErrorPage } from "@/features/auth/LoginErrorPage";
import { Splash } from "@/features/auth/Splash";
import { useAuth } from "@/features/auth/useAuth";
import { ChatProvider, useOptionalChat } from "@/features/chat/ChatProvider";
import { AppShell } from "@/layouts/AppShell";
import { googleLoginUrl } from "@/lib/env";
import {
  ChatsRoute,
  CompleteProfileRoute,
  HomeRoute,
  ProfileEditRoute,
  TravelRoute,
  TripsRoute,
} from "./RouteGuards";

function AppShellWithBadge({
  authPending,
  isAuthenticated,
  hasCompletedProfile,
  onSignOut,
  signingOut,
  logoutError,
  children,
}: {
  authPending: boolean;
  isAuthenticated: boolean;
  hasCompletedProfile: boolean;
  onSignOut: () => void;
  signingOut: boolean;
  logoutError: Error | null;
  children: React.ReactNode;
}) {
  const chat = useOptionalChat();
  return (
    <AppShell
      authPending={authPending}
      isAuthenticated={isAuthenticated}
      hasCompletedProfile={hasCompletedProfile}
      chatBadge={chat?.unreadBadgeLabel ?? null}
      loginUrl={googleLoginUrl}
      onSignOut={onSignOut}
      signingOut={signingOut}
      logoutError={logoutError}
    >
      {children}
    </AppShell>
  );
}

export function App() {
  const auth = useAuth();
  const isAuthenticated = Boolean(auth.user);
  const hasCompletedProfile = Boolean(auth.user?.profileCompleted);

  const routes = (
    <Routes>
      <Route
        path="/login/error"
        element={<LoginErrorPage loginUrl={googleLoginUrl} />}
      />
      <Route
        path="*"
        element={
          auth.isPending ? (
            <LoadingScreen />
          ) : auth.isError ? (
            <div className="container centered-stage">
              <Card paddedLarge className="centered-card">
                <span className="centered-card__icon" aria-hidden="true">
                  <Icon name="alert" size={26} />
                </span>
                <Problem error={auth.error} />
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => void auth.refetch()}
                >
                  Retry
                </Button>
              </Card>
            </div>
          ) : (
            <Routes>
              <Route
                path="/"
                element={
                  <HomeRoute user={auth.user} loginUrl={googleLoginUrl} />
                }
              />
              <Route
                path="/complete-profile"
                element={<CompleteProfileRoute user={auth.user} />}
              />
              <Route
                path="/travel"
                element={<TravelRoute user={auth.user} />}
              />
              <Route
                path="/trips"
                element={<TripsRoute user={auth.user} />}
              />
              <Route
                path="/chats"
                element={<ChatsRoute user={auth.user} />}
              />
              <Route
                path="/chats/:conversationId"
                element={<ChatsRoute user={auth.user} />}
              />
              <Route
                path="/profile"
                element={
                  <ProfileEditRoute
                    user={auth.user}
                    onSignOut={auth.signOut}
                    signingOut={auth.signingOut}
                  />
                }
              />
              <Route path="*" element={<Navigate replace to="/" />} />
            </Routes>
          )
        }
      />
    </Routes>
  );

  const shell = (
    <AppShellWithBadge
      authPending={auth.isPending}
      isAuthenticated={isAuthenticated}
      hasCompletedProfile={hasCompletedProfile}
      onSignOut={auth.signOut}
      signingOut={auth.signingOut}
      logoutError={auth.logoutError}
    >
      {routes}
    </AppShellWithBadge>
  );

  return (
    <>
      <Splash />
      {hasCompletedProfile && auth.user ? (
        <ChatProvider userId={auth.user.id}>{shell}</ChatProvider>
      ) : (
        shell
      )}
    </>
  );
}
