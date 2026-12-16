import { motion, useReducedMotion } from "motion/react";

export default function Aurora() {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-aubergine/75 via-aubergine/45 to-bougainvillea/30"
      />
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-bougainvillea/30 blur-3xl"
        animate={{ x: [0, 36, -12, 0], y: [0, 24, 10, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute bottom-0 right-0 h-[26rem] w-[26rem] rounded-full bg-saffron/20 blur-3xl"
        animate={{ x: [0, -30, 14, 0], y: [0, -24, 8, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}
