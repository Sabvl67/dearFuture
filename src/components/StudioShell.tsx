"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { useStore } from "@/lib/store";

export const STEPS = [
  { href: "/basket/", label: "Basket" },
  { href: "/themes/", label: "Themes" },
  { href: "/board/", label: "Board" },
  { href: "/finish/", label: "Download" },
  { href: "/blueprint/", label: "Blueprint" },
];

export function StudioShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const status = useStore((s) => s.status);
  const loadError = useStore((s) => s.loadError);
  const init = useStore((s) => s.init);

  useEffect(() => {
    void init();
  }, [init]);

  const current = STEPS.findIndex((s) => pathname?.startsWith(s.href.slice(0, -1)));

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="font-serif text-lg">
            Dear Future
          </Link>
          <nav aria-label="Steps" className="flex-1">
            <ol className="flex flex-wrap gap-1">
              {STEPS.map((s, i) => (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    aria-current={i === current ? "step" : undefined}
                    className={`block rounded-md px-3 py-1.5 text-sm ${
                      i === current ? "bg-accent-soft font-medium text-accent-strong" : "text-muted hover:text-ink"
                    }`}
                  >
                    <span className="mr-1 text-xs">{i + 1}.</span>
                    {s.label}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        {status === "loading" && <p className="text-muted">Opening your project…</p>}
        {status === "error" && (
          <div role="alert" className="card border-danger p-5 text-danger">
            {loadError}
          </div>
        )}
        {status === "ready" && children}
      </main>
      <SiteFooter className="mt-8" />
    </div>
  );
}

export function StepFooter({ back, next }: { back?: { href: string; label: string }; next?: { href: string; label: string } }) {
  return (
    <div className="mt-10 flex items-center justify-between border-t border-line pt-6">
      {back ? (
        <Link href={back.href} className="btn">
          {back.label}
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={next.href} className="btn btn-primary">
          {next.label}
        </Link>
      )}
    </div>
  );
}
