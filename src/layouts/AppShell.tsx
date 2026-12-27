import type { ReactNode } from "react";
import { Problem } from "@/components";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";

interface AppShellProps {
  authPending?: boolean;
  isAuthenticated: boolean;
  hasCompletedProfile: boolean;
  loginUrl: string;
  onSignOut: () => void;
  signingOut: boolean;
  logoutError?: Error | null;
  children: ReactNode;
}

export function AppShell({
  authPending = false,
  isAuthenticated,
  hasCompletedProfile,
  loginUrl,
  onSignOut,
  signingOut,
  logoutError,
  children,
}: AppShellProps) {
  return (
    <div
      className={hasCompletedProfile ? "has-bottom-nav" : undefined}
      style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}
    >
      <Header
        authPending={authPending}
        isAuthenticated={isAuthenticated}
        hasCompletedProfile={hasCompletedProfile}
        loginUrl={loginUrl}
        onSignOut={onSignOut}
        signingOut={signingOut}
      />
      <main className="app-main">
        {logoutError && (
          <div className="container shell-notice">
            <Problem error={logoutError} />
          </div>
        )}
        {children}
      </main>
      <Footer showSectionLinks={!authPending && !isAuthenticated} />
      {hasCompletedProfile && <MobileBottomNav />}
    </div>
  );
}
