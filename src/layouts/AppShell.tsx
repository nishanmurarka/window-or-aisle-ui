import type { ReactNode } from "react";
import { Problem } from "@/components";
import { Footer } from "./Footer";
import { Header } from "./Header";

interface AppShellProps {
  isAuthenticated: boolean;
  loginUrl: string;
  onSignOut: () => void;
  signingOut: boolean;
  logoutError?: Error | null;
  children: ReactNode;
}

export function AppShell({
  isAuthenticated,
  loginUrl,
  onSignOut,
  signingOut,
  logoutError,
  children,
}: AppShellProps) {
  return (
    <>
      <Header
        isAuthenticated={isAuthenticated}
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
    </>
  );
}
