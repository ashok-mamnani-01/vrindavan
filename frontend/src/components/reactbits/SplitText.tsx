import { motion, useReducedMotion } from "motion/react";

type SplitTextProps = {
  text: string;
  className?: string;
  delayStep?: number;
};

export default function SplitText({ text, className = "", delayStep = 0.055 }: SplitTextProps) {
  const reduced = useReducedMotion();
  const words = text.split(" ");

  if (reduced) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: idx * delayStep, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block mr-[0.26em] last:mr-0"
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}
