import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-muted">The link may be old or mistyped. Your saved project is still in this browser.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/basket/" className="btn btn-primary">
          Go to your basket
        </Link>
        <Link href="/" className="btn">
          Home
        </Link>
      </div>
      <p className="mt-10 text-sm text-muted">
        <Link href="/privacy/" className="underline underline-offset-4 hover:text-ink">
          Privacy policy
        </Link>
        {" · "}
        <Link href="/terms/" className="underline underline-offset-4 hover:text-ink">
          Terms of use
        </Link>
      </p>
    </main>
  );
}
