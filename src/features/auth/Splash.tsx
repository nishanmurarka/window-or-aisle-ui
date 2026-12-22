import { useEffect, useState } from "react";

const STORAGE_KEY = "splash-seen";

function hasSeenSplash(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function markSplashSeen(): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* Storage may be unavailable in restricted contexts. */
  }
}

export function Splash() {
  const [visible, setVisible] = useState(() => !hasSeenSplash());

  useEffect(() => {
    if (!visible) return;
    markSplashSeen();

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const timer = window.setTimeout(
      () => setVisible(false),
      prefersReducedMotion ? 0 : 1350,
    );
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="splash" aria-hidden="true">
      <div className="splash__stage">
        <svg className="splash__svg" viewBox="0 0 560 116" fill="none">
          <defs>
            <linearGradient id="splashTrail" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#DFBF94" stopOpacity="0" />
              <stop offset="55%" stopColor="#DFBF94" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FAF6F1" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          <path
            d="M 30 96 Q 280 6 530 72"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1.2"
            strokeDasharray="4 6"
            strokeLinecap="round"
          />
          <path
            className="splash__arc"
            d="M 30 96 Q 280 6 530 72"
            stroke="url(#splashTrail)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <g className="splash__jet">
            <path
              d="M12 0 L-10 -8 L-5 0 L-10 8 Z"
              fill="#FAF6F1"
              style={{ filter: "drop-shadow(0 0 10px rgba(223,191,148,0.6))" }}
            />
          </g>
        </svg>

        <div className="splash__brand">
          <span className="splash__wordmark">Window or Aisle</span>
          <span className="splash__domain">windoworaisle.in</span>
        </div>
      </div>
    </div>
  );
}
