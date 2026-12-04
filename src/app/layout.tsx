import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dear Future | Make a vision board from your own photos",
  description:
    "Collect your photos and notes, group them into themes, and download a printable vision board. Free, no account, and your files stay in your browser.",
};

export const viewport: Viewport = { themeColor: "#fafaf7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
