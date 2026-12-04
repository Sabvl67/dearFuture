import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { LEGAL_LAST_UPDATED } from "@/lib/site";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <Link href="/" className="font-serif text-lg">
            Dear Future
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-10">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <ol className="flex gap-2">
            <li>
              <Link href="/" className="hover:text-ink hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              {title}
            </li>
          </ol>
        </nav>
        <h1 className="mt-6 font-serif text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {LEGAL_LAST_UPDATED}</p>
        {/* Remove once a lawyer has reviewed the text. */}
        <p role="note" className="mt-6 rounded-md border border-line bg-note px-4 py-3 text-sm">
          Draft. This page has not been reviewed by a lawyer yet.
        </p>
        <div className="legal">{children}</div>
        <p className="mt-12">
          <Link href="/basket/" className="btn btn-primary">
            Start your board
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}

// Marks text the owner must fill in before launch. Easy to grep for: "To fill in".
export function Fill({ children }: { children: React.ReactNode }) {
  return (
    <mark className="rounded bg-accent-soft px-1 text-accent-strong">
      [To fill in: {children}]
    </mark>
  );
}
