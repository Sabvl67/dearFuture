import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Design your journal pages",
  "Move, tilt and layer your photos on journal pages, and add notes, to-do lists and headings.",
  "/board/",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
