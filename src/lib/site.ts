// Public site details used by metadata, robots, sitemap and schema.
// SITE_URL must be the real domain before launch so share images get absolute URLs.
// Set NEXT_PUBLIC_SITE_URL at build time (e.g. https://yourdomain.com).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const SITE_NAME = "Dear Future";

export const SITE_DESCRIPTION =
  "Collect your photos and notes, group them into themes, and download a printable vision board. Free, no account, and your files stay in your browser.";

// Shown on the legal pages. Both must be updated together with the page text.
export const LEGAL_LAST_UPDATED = "December 4, 2026";
export const MIN_AGE = 13;

// src/app/opengraph-image.png. Pages that set their own openGraph lose the file-based image, so pageMeta adds it back.
const SHARE_IMAGE = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: "Dear Future: make a vision board from the photos and notes you already have.",
};

// Per-page metadata. Open Graph and Twitter fields are set too, because Next.js
// does not copy a page's title into them; without this every share card shows the home title.
export function pageMeta(title: string, description: string, path: string) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website" as const,
      siteName: SITE_NAME,
      title: `${title} | ${SITE_NAME}`,
      description,
      url: path,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [SHARE_IMAGE],
    },
  };
}
