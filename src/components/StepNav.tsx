"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STEPS } from "@/lib/steps";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname === href.replace(/\/$/, "");
}

/** Top tabs on desktop, fixed bottom bar on mobile. */
export function StepNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Project steps"
      className="border-line bg-ivory/95 fixed inset-x-0 bottom-0 z-20 border-t backdrop-blur md:static md:border-t-0 md:bg-transparent"
    >
      <ol className="mx-auto grid max-w-5xl grid-cols-4 md:flex md:gap-1">
        {STEPS.map((step, i) => {
          const active = isActive(pathname, step.href);
          return (
            <li key={step.id} className="md:flex-none">
              <Link
                href={step.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 px-2 py-3 text-xs md:flex-row md:gap-2 md:rounded-md md:px-3 md:py-2 md:text-sm ${
                  active
                    ? "text-ink md:bg-sand"
                    : "text-ink-muted hover:text-ink md:hover:bg-sand/60"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid size-5 place-items-center rounded-sm text-[11px] font-medium ${
                    active ? "bg-accent text-ivory" : "bg-sand text-ink-muted"
                  }`}
                >
                  {i + 1}
                </span>
                {step.label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
