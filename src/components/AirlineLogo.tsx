import { useState } from "react";

const LOGO_MODULES = import.meta.glob<string>(
  "../assets/airlines/*.{svg,png}",
  { eager: true, import: "default" },
);

const CODE_ALIASES: Record<string, string> = {
  AKJ: "QP", // Akasa Air ICAO code returned by FlightStats
};

// Bright gold/yellow marks (and pre-baked dark square tiles) read cleanly on dark graphite.
const DARK_SURFACE_CODES = new Set([
  "AI",
  "EY",
  "GF",
  "S5",
  "SG",
  "SQ",
  "VN",
  "WY",
]);

const FLUSH_CODES = new Set(["S5"]);

const LOGO_BY_CODE = new Map<string, string>();
for (const [path, url] of Object.entries(LOGO_MODULES)) {
  const filename = path.split("/").pop() ?? "";
  const code = filename.replace(/\.(svg|png)$/i, "").toUpperCase();
  if (code) {
    LOGO_BY_CODE.set(code, url);
  }
}

export function resolveAirlineCode(flightNumberOrCode: string): string {
  const cleaned = flightNumberOrCode.trim().toUpperCase().replace(/\*/g, "");
  const fullMatch = /^([A-Z]{2}|[A-Z][0-9]|[0-9][A-Z]|[A-Z]{3})\s*\d/.exec(
    cleaned,
  );
  const raw = fullMatch ? fullMatch[1] : cleaned;
  return CODE_ALIASES[raw] ?? raw;
}

export function AirlineLogo({
  flightNumberOrCode,
  size = 24,
  className,
}: {
  flightNumberOrCode: string;
  size?: number;
  className?: string;
}) {
  const code = resolveAirlineCode(flightNumberOrCode);
  const logoUrl = LOGO_BY_CODE.get(code);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(logoUrl && failedUrl !== logoUrl);

  const isDark = DARK_SURFACE_CODES.has(code);
  const isFlush = FLUSH_CODES.has(code);
  const classes = ["airline-logo"];
  if (!showImage) {
    classes.push("airline-logo--fallback");
  } else if (isDark) {
    classes.push("airline-logo--dark");
  } else {
    classes.push("airline-logo--light");
  }
  if (isFlush && showImage) {
    classes.push("airline-logo--flush");
  }
  if (className) {
    classes.push(className);
  }

  return (
    <span
      className={classes.join(" ")}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={logoUrl}
          alt=""
          className="airline-logo__img"
          onError={() => setFailedUrl(logoUrl ?? null)}
        />
      ) : (
        <span className="airline-logo__code">{code.slice(0, 3) || "FL"}</span>
      )}
    </span>
  );
}
