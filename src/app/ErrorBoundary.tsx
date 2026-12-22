import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button, Card, Icon } from "@/components";

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="container centered-stage">
        <Card paddedLarge className="centered-card">
          <span className="centered-card__icon" aria-hidden="true">
            <Icon name="alert" size={26} />
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h1 style={{ fontSize: "var(--text-2xl)" }}>Unexpected turbulence</h1>
            <p style={{ fontSize: "var(--text-sm)" }}>
              Something went wrong rendering this screen. Reloading usually clears
              the issue right away.
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            onClick={() => window.location.reload()}
          >
            Reload page
          </Button>
        </Card>
      </div>
    );
  }
}
