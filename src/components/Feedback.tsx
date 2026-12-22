import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function Problem({
  error,
  message,
}: {
  error?: Error | null;
  message?: string;
}) {
  const text = message ?? error?.message ?? "Something went wrong. Please try again.";
  return (
    <div className="alert alert--error">
      <Icon name="alert" size={18} />
      <span role="alert">{text}</span>
    </div>
  );
}

export function LoadingScreen({ label = "Checking your session…" }: { label?: string }) {
  return (
    <div className="container centered-stage" role="status" aria-live="polite">
      <div className="centered-card">
        <span className="spinner spinner--lg" aria-hidden="true" />
        <p style={{ color: "var(--ink-secondary)", fontSize: "var(--text-sm)" }}>
          {label}
        </p>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <svg
        width="120"
        height="46"
        viewBox="0 0 120 46"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="14" cy="30" r="4" stroke="#DFBF94" strokeWidth="1.5" />
        <circle cx="106" cy="30" r="4" stroke="#DFBF94" strokeWidth="1.5" />
        <path
          d="M20 27C40 6 80 6 100 27"
          stroke="rgba(223,191,148,0.45)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <path
          d="M66 13.5l-4.5-3.2-.8 1.1 2.4 2.8-3.8 1.4-1.4-1.3-.9.5 1.1 2.1 2.1 1.1.5-.9-1.3-1.4 1.4-3.8 2.8 2.4 1.1-.8-3.2-4.5Z"
          fill="#F5F1EC"
        />
      </svg>
      <h3 className="empty-state__title">{title}</h3>
      <p style={{ maxWidth: "40ch", fontSize: "var(--text-sm)" }}>{description}</p>
      {action}
    </div>
  );
}

export function TravellerSkeletonGrid() {
  return (
    <div className="grid-3" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="boarding-pass">
          <div className="boarding-pass__body">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="skeleton" style={{ width: 48, height: 48, borderRadius: 999 }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                <div className="skeleton" style={{ width: "62%", height: 16 }} />
                <div className="skeleton" style={{ width: "44%", height: 12 }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <div className="skeleton" style={{ width: 64, height: 22, borderRadius: 999 }} />
              <div className="skeleton" style={{ width: 76, height: 22, borderRadius: 999 }} />
            </div>
          </div>
          <div className="boarding-pass__perf" />
          <div className="boarding-pass__stub">
            <div className="skeleton" style={{ width: 96, height: 14 }} />
            <div className="skeleton" style={{ width: 72, height: 24, borderRadius: 999 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
