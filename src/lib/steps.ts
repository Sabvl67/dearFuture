// The four rooms of the creation flow, in order. Used by navigation and the room pages.
export type StepId = "basket" | "discovery" | "studio" | "finishing";

export interface Step {
  id: StepId;
  label: string;
  href: `/${StepId}/`;
  summary: string;
}

export const STEPS: readonly Step[] = [
  {
    id: "basket",
    label: "Basket",
    href: "/basket/",
    summary: "Drop in photos, screenshots, wishes and notes. They don't have to make sense yet.",
  },
  {
    id: "discovery",
    label: "Discovery",
    href: "/discovery/",
    summary: "Group your inspiration into themes and name what matters to you.",
  },
  {
    id: "studio",
    label: "Studio",
    href: "/studio/",
    summary: "Pick a format and layout, then arrange your pages.",
  },
  {
    id: "finishing",
    label: "Finishing",
    href: "/finishing/",
    summary: "Preview, print to PDF, export your Blueprint and back up your project.",
  },
] as const;

export function getStep(id: StepId): Step {
  const step = STEPS.find((s) => s.id === id);
  if (!step) throw new Error(`Unknown step: ${id}`);
  return step;
}

/** Returns the step after `id`, or null when `id` is the last step. */
export function nextStep(id: StepId): Step | null {
  const i = STEPS.findIndex((s) => s.id === id);
  return STEPS[i + 1] ?? null;
}

/** Returns the step before `id`, or null when `id` is the first step. */
export function prevStep(id: StepId): Step | null {
  const i = STEPS.findIndex((s) => s.id === id);
  return i > 0 ? STEPS[i - 1] : null;
}
