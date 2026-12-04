import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-serif text-3xl">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-muted">The link may be old or mistyped. Your saved project is still in this browser.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/basket/" className="btn btn-primary">
          Go to your basket
        </Link>
        <Link href="/" className="btn">
          Home
        </Link>
      </div>
    </main>
  );
}
