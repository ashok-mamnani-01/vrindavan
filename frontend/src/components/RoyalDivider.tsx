type RoyalDividerProps = {
  light?: boolean;
  className?: string;
};

export default function RoyalDivider({ light = false, className = "" }: RoyalDividerProps) {
  const lineClass = light ? "bg-saffron/45" : "bg-saffron/55";
  const stroke = light ? "#F2A93B" : "#C87B12";

  return (
    <div aria-hidden="true" className={`flex items-center justify-center gap-3 ${className}`}>
      <span className={`h-px w-12 sm:w-20 ${lineClass}`} />
      <svg width="24" height="16" viewBox="0 0 24 16" fill="none">
        <path
          d="M12 1L16 8L12 15L8 8L12 1Z"
          stroke={stroke}
          strokeWidth="1.2"
          fill={light ? "rgba(242,169,59,0.22)" : "rgba(242,169,59,0.18)"}
        />
        <circle cx="3" cy="8" r="1.4" fill={stroke} />
        <circle cx="21" cy="8" r="1.4" fill={stroke} />
      </svg>
      <span className={`h-px w-12 sm:w-20 ${lineClass}`} />
    </div>
  );
}
