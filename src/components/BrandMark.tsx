export function BrandMark({ size = 20 }: { size?: number }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <path
          d="M5 22C10.5 20.2 15.8 16.5 26 9"
          stroke="#F5E5CC"
          strokeOpacity="0.5"
          strokeWidth="1.4"
          strokeDasharray="2 2.5"
          strokeLinecap="round"
        />
        <path
          d="M26.8 8.3c.6-.45 1.35-.25 1.55.35.2.6-.2 1.35-.8 1.8l-4.7 3.45 1.2 7.55c.06.4-.18.75-.54.88l-1.28.43-2.83-6.17-4.88 3.36.43 2.8-1.12.63-1.7-3.1-3.1-1.7.63-1.12 2.8.43 3.36-4.88-6.17-2.83.43-1.28c.13-.36.48-.6.88-.54l7.55 1.2 3.45-4.7c.45-.6 1.2-1 1.8-.8Z"
          fill="#FAF6F1"
        />
      </svg>
    </span>
  );
}

export function BrandWordmark({ showDomain = true }: { showDomain?: boolean }) {
  return (
    <span className="brand-link">
      <BrandMark />
      <span className="brand-text">
        <span className="brand-text__name">Window or Aisle</span>
        {showDomain && <span className="brand-text__domain">windoworaisle.in</span>}
      </span>
    </span>
  );
}
