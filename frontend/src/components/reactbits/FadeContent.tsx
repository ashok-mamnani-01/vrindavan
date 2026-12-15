import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

type FadeContentProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

export default function FadeContent({ children, className = "", delay = 0 }: FadeContentProps) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
