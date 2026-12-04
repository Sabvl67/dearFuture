import Link from "next/link";
import { STEPS } from "@/lib/steps";

export default function HomePage() {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-16 md:py-24">
      <h1 className="text-ink max-w-2xl font-serif text-4xl leading-tight md:text-5xl">
        Turn the things you hope for into a vision board you can print.
      </h1>
      <p className="text-ink-muted mt-4 max-w-prose text-lg">
        Collect photos and notes, sort them into themes, and lay them out as a board or binder.
        Free, no account, and everything stays in your browser.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/basket/" className="btn-primary">
          Start creating
        </Link>
      </div>

      <ol className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step.id} className="border-line bg-paper rounded-lg border p-5">
            <p className="text-accent text-sm">Step {i + 1}</p>
            <h2 className="text-ink mt-1 font-serif text-xl">{step.label}</h2>
            <p className="text-ink-muted mt-2 text-sm">{step.summary}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
