import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Group into themes",
  "Sort your photos and notes into themes like Travel or A slower year.",
  "/themes/",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
