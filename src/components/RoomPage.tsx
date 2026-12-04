import Link from "next/link";
import type { ReactNode } from "react";
import { STEPS, getStep, nextStep, prevStep, type StepId } from "@/lib/steps";

interface RoomPageProps {
  step: StepId;
  children?: ReactNode;
}

/** Shared frame for each room: heading, summary, body, and back/next links. */
export function RoomPage({ step, children }: RoomPageProps) {
  const current = getStep(step);
  const prev = prevStep(step);
  const next = nextStep(step);

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-10">
      <p className="text-ink-muted text-sm">
        Step {STEPS.indexOf(current) + 1} of {STEPS.length}
      </p>
      <h1 className="text-ink mt-1 font-serif text-3xl">{current.label}</h1>
      <p className="text-ink-muted mt-2 max-w-prose">{current.summary}</p>

      <div className="border-line bg-paper text-ink-muted mt-8 rounded-lg border border-dashed p-8">
        {children ?? "Coming soon. This room is a placeholder in the app shell."}
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        {prev ? (
          <Link href={prev.href} className="btn-secondary">
            Back to {prev.label}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={next.href} className="btn-primary">
            Continue to {next.label}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
