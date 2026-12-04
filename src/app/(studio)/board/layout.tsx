import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Arrange your board",
  "Pick a layout and swap photos around. Your themes are placed on the board for you.",
  "/board/",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
