"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SoundToggle } from "@/components/SoundToggle";
import { useStore } from "@/lib/store";

export const STEPS = [
  { href: "/basket/", label: "Basket" },
  { href: "/themes/", label: "Themes" },
  { href: "/board/", label: "Board" },
  { href: "/journal/", label: "Journal" },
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
    <div className="mesh-soft min-h-screen">
      <header className="z-30 border-b border-line/70 bg-paper/80 backdrop-blur-md sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3">
          <Link href="/" className="font-display text-xl">
            Dear Future
          </Link>
          <SoundToggle />
          <nav
            aria-label="Steps"
            className="order-last -mx-4 w-full overflow-x-auto px-4 sm:order-none sm:mx-0 sm:w-auto sm:flex-1 sm:px-0"
          >
            <ol className="flex gap-1">
              {STEPS.map((s, i) => (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    aria-current={i === current ? "step" : undefined}
                    className={`block rounded-md px-2.5 py-2 text-sm whitespace-nowrap sm:px-3 ${
                      i === current
                        ? "bg-accent-soft font-medium text-accent-strong"
                        : "text-muted transition-colors hover:bg-note/70 hover:text-ink"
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
        {status === "loading" && (
          <p className="text-muted" role="status">
            Opening your project…
          </p>
        )}
        {status === "error" && (
          <div role="alert" className="card border-danger p-5 text-danger">
            {loadError}
          </div>
        )}
        {status === "ready" && (
          <div key={pathname} className="page-enter">
            {children}
          </div>
        )}
      </main>
      <SiteFooter className="mt-8" />
    </div>
  );
}

export function StepFooter({
  back,
  next,
  sticky = true,
}: {
  back?: { href: string; label: string };
  next?: { href: string; label: string };
  /** Turn off on pages that have their own sticky bar on phones. */
  sticky?: boolean;
}) {
  return (
    // Sticky on phones so the next step is always one tap away.
    <div
      className={`${sticky ? "sticky" : "relative"} bottom-0 z-20 -mx-4 mt-10 flex items-center justify-between gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-6 sm:pb-0 sm:backdrop-blur-none`}
    >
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
