import type { ReactNode } from "react";
import { Problem } from "@/components";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";

interface AppShellProps {
  isAuthenticated: boolean;
  hasCompletedProfile: boolean;
  loginUrl: string;
  onSignOut: () => void;
  signingOut: boolean;
  logoutError?: Error | null;
  children: ReactNode;
}

export function AppShell({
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
      <Footer showSectionLinks={!isAuthenticated} />
      {hasCompletedProfile && <MobileBottomNav />}
    </div>
  );
}
