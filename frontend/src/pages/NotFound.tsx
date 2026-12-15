import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-5 text-center text-ink">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bougainvillea">74, Vrindavan</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-aubergine">Page not found</h1>
      <p className="mt-3 text-sm text-ink/75">The link you opened doesn&apos;t exist.</p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-bougainvillea px-6 py-2.5 text-sm font-semibold text-ivory"
      >
        Back to 74, Vrindavan
      </Link>
    </div>
  );
}
