import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Matches what the page says: free, runs in the browser, no account.
const schema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  description: SITE_DESCRIPTION,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (runs in a web browser)",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

const steps = [
  { n: 1, title: "Collect", body: "Drop in photos and write down wishes. They don't have to make sense yet." },
  { n: 2, title: "Group", body: "Sort everything into themes like Travel or A slower year." },
  {
    n: 3,
    title: "Arrange",
    body: "Your photos land on journal pages, theme by theme. Move, tilt and layer anything, and add notes and to-do lists.",
  },
  { n: 4, title: "Print", body: "Download a Letter or A4 PDF, plus a backup file of your project." },
];

export default function Home() {
  return (
    <>
      <main className="mx-auto max-w-3xl px-4 pt-16 pb-16 sm:pt-24">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
        <p className="font-serif text-lg text-muted">Dear Future</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">
          Make a vision board from the photos and notes you already have.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          Free, no account. Your photos stay in this browser and are never uploaded to a server.
        </p>
        <div className="mt-8 hidden sm:block">
          <Link href="/basket/" className="btn btn-primary px-6 py-3 text-base">
            Start your board
          </Link>
        </div>

        <ol className="mt-16 grid gap-6 sm:grid-cols-2">
          {steps.map((s) => (
            <li key={s.n} className="card p-5">
              <p className="text-sm text-muted">Step {s.n}</p>
              <h2 className="mt-1 font-serif text-xl">{s.title}</h2>
              <p className="mt-2 text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </main>

      {/* Bottom padding on mobile keeps the footer clear of the sticky button */}
      <div className="pb-20 sm:pb-0">
        <SiteFooter />
      </div>

      {/* Sticky call to action on mobile */}
      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-paper/95 p-4 sm:hidden">
        <Link href="/basket/" className="btn btn-primary w-full py-3 text-base">
          Start your board
        </Link>
      </div>
    </>
  );
}
