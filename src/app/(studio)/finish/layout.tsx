import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Download your board",
  "Download your vision board as a printable Letter or A4 PDF, and save a backup of your project.",
  "/finish/",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
