// Vision Blueprint: a Markdown summary of the project that the user can hand to any AI assistant.
// Built from fixed templates, never from AI. Unknown facts stay unknown.
import type { BasketItem, ID, Project, Reflection, Theme } from "./types";

export type EvaluationMode = "reality" | "action" | "priorities" | "reflection" | "creative";

export const EVALUATION_MODES: { id: EvaluationMode; label: string; summary: string; instructions: string }[] = [
  {
    id: "reality",
    label: "Reality check",
    summary: "Spot assumptions, practical obstacles and what still needs answering.",
    instructions:
      "Review the aspirations and context in this document. Identify missing information, assumptions, practical obstacles, dependencies and possible conflicts. Ask clarifying questions instead of inventing facts. Offer constructive alternatives where something looks hard, and flexible milestones where it looks doable.",
  },
  {
    id: "action",
    label: "Action planner",
    summary: "Turn the goals into flexible milestones and small next steps.",
    instructions:
      "Break the goals in this document into flexible milestones across the period, then suggest two or three small next steps for each theme that could start this month. Keep steps realistic for the situation and constraints given. Where those are not specified, ask about them before assuming anything.",
  },
  {
    id: "priorities",
    label: "Prioritization",
    summary: "Find competing goals, dependencies and timing conflicts.",
    instructions:
      "Look for goals that compete for the same time, money or energy, goals that depend on each other, and timing conflicts. Suggest a possible order or focus, explain the trade-offs, and ask which matters most where that is unclear.",
  },
  {
    id: "reflection",
    label: "Self-reflection",
    summary: "Explore the motivations and values behind each theme.",
    instructions:
      "Help me understand why these goals matter to me. Ask open, constructive questions about my motivations and values, one theme at a time. Notice patterns across themes. Do not judge or push me toward any goal.",
  },
  {
    id: "creative",
    label: "Creative expansion",
    summary: "Suggest alternatives and new possibilities around each theme.",
    instructions:
      "Suggest alternatives, smaller versions and unexpected possibilities for each theme, including low-cost options. Keep the suggestions grounded in what I wrote and clearly separate them from my own goals.",
  },
];

/** Shared rules added to every mode. */
const GROUND_RULES = [
  "Everything under Themes and My reflection was written by me. Nothing in this file was suggested or inferred by AI.",
  "Sections marked Not specified are unknown. Ask about them rather than guessing.",
  "Treat these aspirations as possibilities, not obligations.",
  "Be honest and kind. Keep the response practical and easy to read.",
];

export const REFLECTION_SECTIONS: { key: keyof Reflection; heading: string; prompt: string; hint: string }[] = [
  {
    key: "vision",
    heading: "Personal vision",
    prompt: "What do you want this period to feel like?",
    hint: "A few words or a few lines. For example: calmer, more outdoors, closer to friends.",
  },
  { key: "motivations", heading: "Motivations", prompt: "Why do these goals matter to you?", hint: "Optional." },
  {
    key: "situation",
    heading: "Current situation",
    prompt: "What is going on in your life right now?",
    hint: "Optional. Work, study, family or other commitments that affect your time.",
  },
  {
    key: "constraints",
    heading: "Constraints and resources",
    prompt: "What time, budget, skills or help do you have?",
    hint: "Optional. Leave it blank and the AI will ask instead of guessing.",
  },
  {
    key: "priorities",
    heading: "Priorities",
    prompt: "What matters most, and what is a nice extra?",
    hint: "Optional.",
  },
  {
    key: "questions",
    heading: "My questions",
    prompt: "What are you unsure about?",
    hint: "Optional. Anything you want the AI to help you think through.",
  },
];

export interface BlueprintOptions {
  mode: EvaluationMode;
  /** Themes the user chose to leave out. */
  excludedThemeIds: ID[];
  includeUnsorted: boolean;
  /** Vision, motivations, situation and the rest. Off means none of it is written. */
  includeReflection: boolean;
}

export const defaultBlueprintOptions = (): BlueprintOptions => ({
  mode: "reality",
  excludedThemeIds: [],
  includeUnsorted: true,
  includeReflection: true,
});

export interface BlueprintInput {
  project: Project;
  items: BasketItem[];
  themes: Theme[];
  options: BlueprintOptions;
  now?: Date;
}

/** One line of user text, safe to put in a list item. */
function inline(text: string): string {
  return escapeLineStart(text.replace(/\s*\n+\s*/g, " ").trim());
}

/** Multi-line user text as paragraphs. Lines that would turn into headings or rules are escaped. */
function block(text: string): string {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => escapeLineStart(line.trimEnd()))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

/** Stop user text from starting a heading, quote, list, rule or code fence and breaking the file's structure. */
function escapeLineStart(line: string): string {
  return line.replace(/^(\s*)(#|>|[-*+]\s|\d+[.)]\s|```|~~~|={3,}|-{3,}|_{3,}|\*{3,})/, "$1\\$2");
}

function describeItem(item: BasketItem): string | null {
  if (item.kind === "note") {
    const text = inline(item.text);
    const caption = inline(item.caption);
    if (!text) return null;
    return caption ? `${text} (${caption})` : text;
  }
  // File names are left out on purpose: they can be personal and say nothing about the goal.
  const caption = inline(item.caption);
  return caption ? `Photo: ${caption}` : null;
}

interface Group {
  title: string;
  notes: string[];
  photos: string[];
  uncaptioned: number;
}

function group(title: string, items: BasketItem[]): Group {
  const g: Group = { title, notes: [], photos: [], uncaptioned: 0 };
  for (const item of items) {
    const line = describeItem(item);
    if (item.kind === "note") {
      if (line) g.notes.push(line);
    } else if (line) g.photos.push(line);
    else g.uncaptioned++;
  }
  return g;
}

function renderGroup(g: Group, level: "###" | "##"): string[] {
  const out = [`${level} ${inline(g.title) || "Untitled theme"}`, ""];
  if (!g.notes.length && !g.photos.length && !g.uncaptioned) {
    out.push("No notes or photos yet.", "");
    return out;
  }
  if (g.notes.length) {
    out.push("In my words:", "", ...g.notes.map((n) => `- ${n}`), "");
  }
  if (g.photos.length || g.uncaptioned) {
    out.push("Visual references:", "", ...g.photos.map((p) => `- ${p}`));
    if (g.uncaptioned) {
      out.push(`- ${g.uncaptioned} photo${g.uncaptioned === 1 ? "" : "s"} without a description`);
    }
    out.push("");
  }
  return out;
}

const NOT_SPECIFIED = "Not specified.";

export function buildBlueprint({ project, items, themes, options, now = new Date() }: BlueprintInput): string {
  const mode = EVALUATION_MODES.find((m) => m.id === options.mode) ?? EVALUATION_MODES[0]!;
  const themeIds = new Set(themes.map((t) => t.id));
  const excluded = new Set(options.excludedThemeIds);
  const ordered = [...items].sort((a, b) => a.order - b.order);
  const included = [...themes].sort((a, b) => a.order - b.order).filter((t) => !excluded.has(t.id));
  const groups = included.map((t) =>
    group(
      t.name,
      ordered.filter((i) => i.themeIds.includes(t.id)),
    ),
  );
  const unsortedItems = ordered.filter((i) => !i.themeIds.some((id) => themeIds.has(id)));
  const unsorted = options.includeUnsorted ? group("Not sorted into a theme yet", unsortedItems) : null;
  const hasUnsorted = unsorted && (unsorted.notes.length || unsorted.photos.length || unsorted.uncaptioned);
  const reflection = project.reflection;

  const title = inline(project.title) || "My vision";
  const period = inline(project.period);
  const date = now.toISOString().slice(0, 10);

  const out: string[] = [`# ${title}`, ""];
  out.push(`${period ? `Period: ${period}. ` : ""}Made with Dear Future on ${date}.`, "");
  out.push(
    "This is my Vision Blueprint: the goals, themes and context behind my vision board. I'm sharing it so you can help me think it through. Your task is in the last section.",
    "",
  );

  if (options.includeReflection) {
    const vision = reflection.vision.trim();
    out.push("## Personal vision", "", vision ? block(vision) : NOT_SPECIFIED, "");
  }

  out.push("## Themes", "");
  if (!groups.length) out.push("No themes included.", "");
  for (const g of groups) out.push(...renderGroup(g, "###"));
  if (hasUnsorted) out.push(...renderGroup(unsorted, "###"));

  if (options.includeReflection) {
    out.push("## My reflection", "");
    for (const section of REFLECTION_SECTIONS) {
      if (section.key === "vision" || section.key === "questions") continue;
      const value = reflection[section.key].trim();
      out.push(`### ${section.heading}`, "", value ? block(value) : NOT_SPECIFIED, "");
    }
  } else {
    out.push(
      "## My reflection",
      "",
      "Left out on purpose. Ask me about my situation, constraints and priorities if you need them.",
      "",
    );
  }

  out.push("## Open questions", "");
  const questions = options.includeReflection ? reflection.questions.trim() : "";
  if (questions) out.push(block(questions), "");
  const gaps = missingInfo(project.reflection, options, groups);
  if (gaps.length) {
    out.push("Information that is missing:", "", ...gaps.map((g) => `- ${g}`), "");
  } else if (!questions) {
    out.push("None listed.", "");
  }

  out.push(
    `## Instructions for AI: ${mode.label}`,
    "",
    mode.instructions,
    "",
    ...GROUND_RULES.map((r) => `- ${r}`),
    "",
  );

  return (
    out
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd() + "\n"
  );
}

function missingInfo(reflection: Reflection, options: BlueprintOptions, groups: Group[]): string[] {
  const gaps: string[] = [];
  if (options.includeReflection) {
    if (!reflection.constraints.trim()) gaps.push("Available time, budget and resources.");
    if (!reflection.priorities.trim()) gaps.push("Which goals matter most.");
  }
  const empty = groups.filter((g) => !g.notes.length).map((g) => inline(g.title));
  if (empty.length) gaps.push(`Written goals for: ${empty.join(", ")}.`);
  return gaps;
}

/** A short message to paste into the AI chat along with the attached file. */
export function starterMessage(mode: EvaluationMode): string {
  const m = EVALUATION_MODES.find((x) => x.id === mode) ?? EVALUATION_MODES[0]!;
  return `I've attached my Vision Blueprint. Please read it and follow the "Instructions for AI: ${m.label}" section at the end. Ask me questions before assuming anything that isn't in the file.`;
}

/** "My 2027 vision" -> "my-2027-vision-blueprint.md" */
export function blueprintFileName(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "dear-future"}-blueprint.md`;
}
