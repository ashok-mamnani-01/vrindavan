import { useState, type MouseEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";

type MagnetProps = {
  children: ReactNode;
  className?: string;
};

export default function Magnet({ children, className = "" }: MagnetProps) {
  const reduced = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function onMove(e: MouseEvent<HTMLDivElement>) {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.14;
    setOffset({ x: dx, y: dy });
  }

  return (
    <div
      onMouseMove={onMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      style={{
        transform: reduced ? undefined : `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={`inline-block ${className}`}
    >
      {children}
    </div>
  );
}
