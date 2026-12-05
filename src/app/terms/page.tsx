import type { Metadata } from "next";
import Link from "next/link";
import { Fill, LegalPage } from "@/components/LegalPage";
import { MIN_AGE, pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Terms of use",
  "The terms for using Dear Future, a free vision board maker: who can use it, your content, and what we are and are not responsible for.",
  "/terms/",
);

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use">
      <p>
        These terms apply when you use Dear Future, a free website for making vision boards. Dear Future is run by{" "}
        <Fill>owner name or business name</Fill>, based in Alberta, Canada. By using the site you agree to these terms.
        If you do not agree, please do not use it.
      </p>

      <h2>Who can use Dear Future</h2>
      <p>
        You must be at least {MIN_AGE} years old to use Dear Future. If you are under the age of majority where you
        live, a parent or guardian should read these terms with you and agree to them.
      </p>

      <h2>It is free</h2>
      <p>
        Dear Future is free to use. There are no payments or subscriptions, so there is nothing to refund. If we ever
        add paid features, we will publish clear prices and a refund policy before you can buy anything.
      </p>

      <h2>Your content</h2>
      <p>
        Your photos, notes and boards belong to you. They are stored only in your browser, and we do not receive them or
        claim any rights to them. See the <Link href="/privacy/">privacy policy</Link> for details.
      </p>
      <p>Only add content you have the right to use. In particular:</p>
      <ul>
        <li>Use photos you took, or that you have permission to use and print.</li>
        <li>Do not use the app to make anything illegal, or anything that infringes someone else&apos;s rights.</li>
      </ul>

      <h2>Keep a backup</h2>
      <p>
        Your project is saved in your browser, which can be cleared by you, by your browser, or when your device runs
        low on space. We cannot recover lost projects because we never have a copy. Download a backup file from the{" "}
        <Link href="/finish/">Download page</Link> for anything you want to keep.
      </p>

      <h2>No warranty</h2>
      <p>
        Dear Future is provided &quot;as is&quot; and &quot;as available&quot;. We work to keep it reliable, but we do
        not promise that it will always be available, free of errors, or that printed results will look exactly like the
        screen. Print colors and quality depend on your printer and paper.
      </p>

      <h2>Limit of liability</h2>
      <p>
        To the extent the law allows, we are not liable for any indirect or consequential loss, or for lost data,
        arising from your use of Dear Future. Nothing in these terms limits rights you have under consumer protection
        laws that cannot be waived where you live.
      </p>

      <h2>Changes and ending the service</h2>
      <p>
        We may update these terms, and we will change the date at the top when we do. We may also change or stop
        offering Dear Future. Because your data is on your device, you can keep using your backup files and PDFs either
        way.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of the Province of Alberta and the federal laws of Canada that apply there.
        If you live elsewhere, you keep any protections your local law gives you.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <Fill>contact email</Fill>. We aim to reply within{" "}
        <Fill>response time, for example 5 business days</Fill>.
      </p>
    </LegalPage>
  );
}
