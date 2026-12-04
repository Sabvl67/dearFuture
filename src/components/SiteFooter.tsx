import Link from "next/link";

export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`border-t border-line ${className}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted">
        <p>Dear Future. Your photos stay in your browser.</p>
        <nav aria-label="Legal">
          <ul className="flex gap-5">
            <li>
              <Link href="/privacy/" className="underline-offset-4 hover:text-ink hover:underline">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link href="/terms/" className="underline-offset-4 hover:text-ink hover:underline">
                Terms of use
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
