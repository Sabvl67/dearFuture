import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Flip through your journal",
  "Turn the pages of your vision journal like a real book, then save each page as an image for a photo carousel.",
  "/journal/",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
