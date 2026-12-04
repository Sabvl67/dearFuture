import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Add photos and notes",
  "Drop in photos and write down wishes for your vision board. Everything stays in this browser.",
  "/basket/",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
