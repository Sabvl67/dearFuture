import type { Metadata } from "next";
import { Inter, Newsreader } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const sans = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = Newsreader({ variable: "--font-newsreader", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Dear Future", template: "%s | Dear Future" },
  description:
    "Make a printable vision board or binder from your own photos and notes. Free, no account, stored in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col pb-16 md:pb-0">
        <SiteHeader />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
