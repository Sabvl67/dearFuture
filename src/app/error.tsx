"use client";
import Link from "next/link";
import { useEffect } from "react";

// Shown if a page crashes in the browser. The project in IndexedDB is not touched.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl">Something went wrong</h1>
      <p className="mt-3 text-muted">
        This page hit an error. Your project is saved in this browser and hasn&apos;t been changed.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
        <Link href="/basket/" className="btn">
          Go to your basket
        </Link>
      </div>
    </main>
  );
}
