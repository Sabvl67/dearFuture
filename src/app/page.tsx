import type { Metadata } from "next";
import Link from "next/link";
import { HeroBook } from "@/components/HeroBook";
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
  {
    title: "Collect",
    body: "Drop in photos from your camera roll and write down wishes. They don't have to make sense yet.",
    icon: "/stickers/paperclip.svg",
  },
  {
    title: "Group",
    body: "Sort everything into themes like Travel or A slower year.",
    icon: "/stickers/label-tag.svg",
  },
  {
    title: "Arrange",
    body: "Your photos land on journal pages. Move, tilt and layer anything, then add tape, doodles, goals and lists.",
    icon: "/stickers/tape-sage.svg",
  },
  {
    title: "Keep and share",
    body: "Print a Letter or A4 PDF, or save a flip-through video and phone-size images for TikTok.",
    icon: "/stickers/sparkle.svg",
  },
];

const makes = [
  { title: "A printable journal", body: "One PDF page per journal page, Letter or A4, ready for home printing." },
  {
    title: "A flip-through video",
    body: "Your pages turning one by one, 1080 x 1920, with page-turn sounds or silent.",
  },
  { title: "Phone-size images", body: "One image per page for a TikTok or Instagram photo carousel." },
];

const faqs = [
  {
    q: "Is it free?",
    a: "Yes. There is no account, no sign-up and nothing to pay.",
  },
  {
    q: "Are my photos uploaded anywhere?",
    a: "No. Your photos and notes are saved in this browser on this device. PDFs, images and videos are made on your device too.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes. It works in the browser on phones, tablets and computers. iPhone photos (HEIC) are converted for you.",
  },
  {
    q: "How do I keep my journal safe or move it to another device?",
    a: "Download a backup file from the Download step, then restore it on any device. Clearing your browser data deletes the journal, so keep a backup.",
  },
  {
    q: "How do I post my journal on TikTok?",
    a: "In the Journal step, make the flip-through video or phone-size images. On a phone, tap Share and pick TikTok. On a computer, download them and upload them in TikTok.",
  },
];

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <div className="mesh">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <Link href="/" className="font-display text-2xl">
            Dear Future
          </Link>
          <nav aria-label="Main" className="flex items-center gap-5 text-sm">
            <a href="#how" className="hidden text-muted hover:text-ink sm:inline">
              How it works
            </a>
            <a href="#faq" className="hidden text-muted hover:text-ink sm:inline">
              Questions
            </a>
            <Link href="/basket/" className="btn hidden sm:inline-flex">
              Start your journal
            </Link>
          </nav>
        </header>

        <main>
          <section className="mx-auto max-w-5xl px-4 pt-6 text-center sm:pt-10" aria-labelledby="hero-heading">
            <p className="text-sm tracking-[0.18em] text-muted uppercase">A vision board you can flip through</p>
            <h1
              id="hero-heading"
              className="mx-auto mt-4 max-w-4xl font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl"
            >
              Turn your photos and wishes into a <em className="text-accent-strong">journal</em> for the year ahead.
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
              Lay out pages with tape, notes and doodles, then print it or post the flip-through. Free, no account, and
              your photos never leave this browser.
            </p>
            <div className="mt-8 hidden justify-center gap-3 sm:flex">
              <Link href="/basket/" className="btn btn-primary px-6 py-3 text-base">
                Start your journal
              </Link>
              <a href="#how" className="btn px-6 py-3 text-base">
                See how it works
              </a>
            </div>
            <div className="mt-6 sm:mt-10">
              <HeroBook />
            </div>
          </section>
        </main>
      </div>

      <div className="mx-auto max-w-5xl px-4">
        <section id="how" className="scroll-mt-8 pt-20 sm:pt-28" aria-labelledby="how-heading">
          <h2 id="how-heading" className="text-center font-display text-4xl sm:text-5xl">
            How it works
          </h2>
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li
                key={s.title}
                className="card p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-18px_rgb(28_31_29/0.35)]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-4xl text-accent-strong">{i + 1}</span>
                  {/* Decorative: the app's own sticker artwork */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.icon} alt="" className="h-8 max-w-16 object-contain opacity-90" />
                </div>
                <h3 className="mt-4 font-display text-2xl">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pt-20 sm:pt-28" aria-labelledby="make-heading">
          <h2 id="make-heading" className="text-center font-display text-4xl sm:text-5xl">
            What you can make
          </h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
            {makes.map((m) => (
              <li key={m.title} className="bg-surface p-6">
                <h3 className="font-display text-2xl">{m.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{m.body}</p>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-8 max-w-xl text-center text-sm text-muted">
            Your journal is saved in this browser on this device. Nothing is uploaded to a server, so download a backup
            file to keep it safe.
          </p>
        </section>

        <section id="faq" className="scroll-mt-8 pt-20 sm:pt-28" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="text-center font-display text-4xl sm:text-5xl">
            Questions
          </h2>
          <div className="mx-auto mt-10 max-w-2xl divide-y divide-line border-y border-line">
            {faqs.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span
                    aria-hidden
                    className="text-xl leading-none text-muted transition-transform duration-200 group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="py-20 text-center sm:py-28" aria-labelledby="cta-heading">
          <h2 id="cta-heading" className="font-display text-4xl sm:text-5xl">
            Dear future me,
          </h2>
          <p className="mx-auto mt-4 max-w-md text-muted">
            Start with a handful of photos. You can add more, move things around and come back any time.
          </p>
          <Link href="/basket/" className="btn btn-primary mt-8 px-6 py-3 text-base">
            Start your journal
          </Link>
        </section>
      </div>

      {/* Bottom padding on mobile keeps the footer clear of the sticky button */}
      <div className="pb-20 sm:pb-0">
        <SiteFooter />
      </div>

      {/* Sticky call to action on mobile */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/90 p-4 backdrop-blur sm:hidden">
        <Link href="/basket/" className="btn btn-primary w-full py-3 text-base">
          Start your journal
        </Link>
      </div>
    </>
  );
}
