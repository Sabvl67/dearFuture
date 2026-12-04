import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-24">
      <h1 className="text-ink font-serif text-3xl">Page not found</h1>
      <p className="text-ink-muted mt-2">
        That page doesn&apos;t exist. Your project is still saved.
      </p>
      <Link href="/" className="btn-primary mt-6">
        Go to the home page
      </Link>
    </section>
  );
}
