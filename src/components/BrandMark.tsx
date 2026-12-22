export function BrandMark({ size = 16 }: { size?: number }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect
          x="5.5"
          y="3.5"
          width="13"
          height="17"
          rx="6.5"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <line
          x1="5.8"
          y1="13.5"
          x2="18.2"
          y2="13.5"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeOpacity="0.65"
        />
        <path
          d="M12 13.5V19.8"
          stroke="currentColor"
          strokeWidth="1.0"
          strokeOpacity="0.35"
        />
      </svg>
    </span>
  );
}

export function BrandWordmark() {
  return (
    <span className="brand-link">
      <BrandMark />
      <span className="brand-text">
        <span className="brand-text__name">Window or Aisle</span>
      </span>
    </span>
  );
}
