import { Navigate, Route, Routes } from "react-router-dom";
import { Button, Card, Icon, LoadingScreen, Problem } from "@/components";
import { LoginErrorPage } from "@/features/auth/LoginErrorPage";
import { Splash } from "@/features/auth/Splash";
import { useAuth } from "@/features/auth/useAuth";
import { AppShell } from "@/layouts/AppShell";
import { googleLoginUrl } from "@/lib/env";
import { CompleteProfileRoute, HomeRoute, TravelRoute } from "./RouteGuards";

export function App() {
  const auth = useAuth();

  return (
    <>
      <Splash />
      <AppShell
        isAuthenticated={Boolean(auth.user)}
        loginUrl={googleLoginUrl}
        onSignOut={auth.signOut}
        signingOut={auth.signingOut}
        logoutError={auth.logoutError}
      >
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
                    element={
                      <TravelRoute user={auth.user} loginUrl={googleLoginUrl} />
                    }
                  />
                  <Route path="*" element={<Navigate replace to="/" />} />
                </Routes>
              )
            }
          />
        </Routes>
      </AppShell>
    </>
  );
}
