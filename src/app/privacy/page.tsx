import type { Metadata } from "next";
import Link from "next/link";
import { Fill, LegalPage } from "@/components/LegalPage";
import { MIN_AGE, pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Privacy policy",
  "How Dear Future handles your data: your photos and notes stay in your browser, there is no account, and we use no cookies or analytics.",
  "/privacy/",
);

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p>
        Dear Future is a free tool for making vision boards. It is built so that your photos and notes never leave your
        device. This page explains what that means in practice.
      </p>
      <p>
        Dear Future is run by <Fill>owner name or business name</Fill>, based in Alberta, Canada. You can reach us at{" "}
        <Fill>contact email</Fill>.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>There is no account and no sign-up.</li>
        <li>
          Your photos, notes, themes and boards are saved only in your browser on your device. We never receive them.
        </li>
        <li>Your PDF and backup files are made on your device and saved straight to it.</li>
        <li>We do not use cookies, analytics, ads or tracking.</li>
        <li>We do not sell or share personal information.</li>
      </ul>

      <h2>What stays on your device</h2>
      <p>
        When you add photos or write notes, Dear Future saves them in your browser&apos;s built-in storage (called
        IndexedDB) so your project is still there when you come back. This includes your original photos, small preview
        copies, your notes, theme names and board layouts. This data is not sent to us or to anyone else.
      </p>
      <p>
        If you turn the sound effects off, that choice is saved in the same browser storage (localStorage) so it stays
        off next time. The sounds are made in your browser, with no audio files loaded from anywhere else.
      </p>
      <p>
        Because it lives only in your browser, anyone who uses the same browser profile on your device can see it. You
        can delete it at any time with <strong>Start over</strong> on the <Link href="/finish/">Download page</Link>, or
        by clearing this site&apos;s data in your browser settings. Browsers can also clear it on their own when space
        runs low, so keep a backup file of anything you care about.
      </p>

      <h2>Files you download</h2>
      <p>
        The PDF of your board, the page images, the flip-through video and the backup file are created in your browser
        and saved to your device. Nothing is uploaded when you make them. If you share an image or video to another app,
        such as TikTok, that app&apos;s own privacy policy applies to what you post. The backup file contains your
        original photos and notes. Treat it like any other private file, and be careful who you share it with.
      </p>

      <h2>What our hosting provider sees</h2>
      <p>
        To load the website, your browser connects to our hosting provider,{" "}
        <Fill>hosting provider, for example Vercel</Fill>. Like almost every website host, it may automatically log
        technical details such as your IP address, browser type, the pages requested and the time. We use these logs
        only to keep the site running and secure, and we do not use them to identify you.{" "}
        <Fill>how long the host keeps logs, and where its servers are</Fill>
      </p>

      <h2>Cookies and similar technology</h2>
      <p>
        Dear Future does not set cookies. The browser storage described above is used only to save your project for you,
        which is the service you asked for. We do not use it to track you. Because there are no analytics or tracking
        cookies, we do not show a cookie banner.
      </p>
      <p>
        If we ever add analytics, we will update this page first and, where the law requires it, ask for your consent
        before anything is loaded.
      </p>

      <h2>Children</h2>
      <p>
        Dear Future is not meant for children under {MIN_AGE}. We do not knowingly collect personal information from
        anyone, including children, because the app does not send your content to us.
      </p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live, laws such as the GDPR (EU and UK) and PIPEDA (Canada) give you rights to access,
        correct, delete or move your personal information, and to complain to a data protection authority. Since your
        project data is stored only on your device, you already have full control over it: you can view it in the app,
        export it as a backup file, and delete it with Start over.
      </p>
      <p>
        If you have a question about your privacy or want to make a request, email <Fill>contact email</Fill>. We aim to
        reply within <Fill>response time, for example 5 business days</Fill>.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If we change how Dear Future handles data, we will update this page and the date at the top. If a change means
        data would leave your device, we will tell you in the app before it happens.
      </p>

      <p>
        See also our <Link href="/terms/">terms of use</Link>.
      </p>
    </LegalPage>
  );
}
