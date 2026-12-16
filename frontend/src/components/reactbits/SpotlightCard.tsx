import { useState, type MouseEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";

type SpotlightCardProps = {
  children: ReactNode;
  className?: string;
};

export default function SpotlightCard({ children, className = "" }: SpotlightCardProps) {
  const reduced = useReducedMotion();
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  function handleMove(e: MouseEvent<HTMLDivElement>) {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
  }

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={`relative overflow-hidden rounded-card border border-saffron/30 bg-ivory/90 shadow-sm transition-shadow duration-300 hover:shadow-md ${className}`}
    >
      {!reduced && pos.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px opacity-75 transition-opacity duration-200"
          style={{
            background: `radial-gradient(240px circle at ${pos.x}px ${pos.y}px, rgba(214,51,108,0.14), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
