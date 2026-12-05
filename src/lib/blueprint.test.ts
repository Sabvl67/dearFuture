import { describe, expect, it } from "vitest";
import {
  blueprintFileName,
  buildBlueprint,
  defaultBlueprintOptions,
  starterMessage,
  type BlueprintOptions,
} from "./blueprint";
import { emptyReflection, type BasketItem, type Project, type Theme } from "./types";

const project: Project = {
  id: "p1",
  schemaVersion: 2,
  title: "My 2027 vision",
  period: "2027",
  createdAt: 1,
  updatedAt: 1,
  reflection: emptyReflection(),
  jarPlayedAt: null,
};

const themes: Theme[] = [
  { id: "t2", projectId: "p1", name: "Travel", order: 2 },
  { id: "t1", projectId: "p1", name: "Learning", order: 1 },
];

const base = { projectId: "p1", caption: "", createdAt: 1 };
const items: BasketItem[] = [
  { ...base, id: "n1", kind: "note", text: "Improve my French", themeIds: ["t1"], order: 1 },
  {
    ...base,
    id: "i1",
    kind: "image",
    fileName: "IMG_4512_private.jpg",
    mimeType: "image/jpeg",
    byteSize: 1,
    width: 10,
    height: 10,
    hash: "a",
    caption: "Library in Porto",
    themeIds: ["t1"],
    order: 2,
  },
  {
    ...base,
    id: "i2",
    kind: "image",
    fileName: "beach.jpg",
    mimeType: "image/jpeg",
    byteSize: 1,
    width: 10,
    height: 10,
    hash: "b",
    themeIds: ["t2"],
    order: 3,
  },
  { ...base, id: "n2", kind: "note", text: "Run a 10k", themeIds: [], order: 4 },
];

const at = new Date("2026-12-04T12:00:00Z");
const build = (opts: Partial<BlueprintOptions> = {}, p: Project = project) =>
  buildBlueprint({ project: p, items, themes, options: { ...defaultBlueprintOptions(), ...opts }, now: at });

describe("buildBlueprint", () => {
  it("lists themes in order with notes and captioned photos", () => {
    const md = build();
    expect(md.startsWith("# My 2027 vision\n")).toBe(true);
    expect(md).toContain("Period: 2027. Made with Dear Future on 2026-12-04.");
    expect(md.indexOf("### Learning")).toBeLessThan(md.indexOf("### Travel"));
    expect(md).toContain("- Improve my French");
    expect(md).toContain("- Photo: Library in Porto");
    expect(md).toContain("- 1 photo without a description");
    expect(md).toContain("### Not sorted into a theme yet");
    expect(md).toContain("- Run a 10k");
  });

  it("never writes photo file names", () => {
    expect(build()).not.toContain("IMG_4512");
    expect(build()).not.toContain("beach.jpg");
  });

  it("marks unknowns as not specified instead of guessing", () => {
    const md = build();
    expect(md).toContain("## Personal vision\n\nNot specified.");
    expect(md).toContain("### Constraints and resources\n\nNot specified.");
    expect(md).toContain("- Available time, budget and resources.");
    expect(md).toContain("- Written goals for: Travel.");
  });

  it("includes reflection answers when given", () => {
    const md = build(
      {},
      {
        ...project,
        reflection: { ...emptyReflection(), vision: "Calmer\n\nMore outside", constraints: "About 5 hours a week" },
      },
    );
    expect(md).toContain("## Personal vision\n\nCalmer\n\nMore outside");
    expect(md).toContain("About 5 hours a week");
    expect(md).not.toContain("- Available time, budget and resources.");
  });

  it("leaves out personal context when asked", () => {
    const md = build(
      { includeReflection: false },
      { ...project, reflection: { ...emptyReflection(), situation: "Secret job change" } },
    );
    expect(md).not.toContain("Secret job change");
    expect(md).not.toContain("## Personal vision");
    expect(md).toContain("Left out on purpose.");
  });

  it("leaves out excluded themes and unsorted items", () => {
    const md = build({ excludedThemeIds: ["t2"], includeUnsorted: false });
    expect(md).not.toContain("### Travel");
    expect(md).not.toContain("Run a 10k");
    expect(md).toContain("### Learning");
  });

  it("uses the chosen evaluation mode", () => {
    expect(build()).toContain("## Instructions for AI: Reality check");
    const md = build({ mode: "action" });
    expect(md).toContain("## Instructions for AI: Action planner");
    expect(md).toContain("Nothing in this file was suggested or inferred by AI.");
    expect(starterMessage("action")).toContain("Instructions for AI: Action planner");
  });

  it("keeps user text from breaking the document structure", () => {
    const tricky: BasketItem = {
      ...base,
      id: "n3",
      kind: "note",
      text: "# Big\n- list\nline",
      themeIds: ["t1"],
      order: 5,
    };
    const md = buildBlueprint({
      project: {
        ...project,
        title: "## Hacked",
        reflection: { ...emptyReflection(), vision: "## Not a heading\n---" },
      },
      items: [tricky],
      themes,
      options: defaultBlueprintOptions(),
      now: at,
    });
    expect(md.startsWith("# \\## Hacked\n")).toBe(true);
    expect(md).toContain("- \\# Big - list line");
    expect(md).toContain("\\## Not a heading\n\\---");
    expect(md.match(/^## /gm)).toHaveLength(5);
  });

  it("handles any language", () => {
    const note: BasketItem = { ...base, id: "n4", kind: "note", text: "学习法语 ✨", themeIds: ["t1"], order: 1 };
    expect(buildBlueprint({ project, items: [note], themes, options: defaultBlueprintOptions(), now: at })).toContain(
      "- 学习法语 ✨",
    );
  });
});

describe("blueprintFileName", () => {
  it("makes a safe file name", () => {
    expect(blueprintFileName("My 2027 Vision!")).toBe("my-2027-vision-blueprint.md");
    expect(blueprintFileName("Café año")).toBe("cafe-ano-blueprint.md");
    expect(blueprintFileName("学习")).toBe("dear-future-blueprint.md");
  });
});
