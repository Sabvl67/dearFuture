import { describe, expect, it } from "vitest";
import { BackupError, backupFileName, buildBackupBlob, parseBackup, type ProjectData } from "./backup";
import { emptyReflection, SCHEMA_VERSION } from "./types";
import { validateFile } from "./images";

const data: ProjectData = {
  project: {
    id: "p1",
    schemaVersion: SCHEMA_VERSION,
    title: "My 2027 vision",
    period: "2027",
    createdAt: 1,
    updatedAt: 2,
    reflection: { ...emptyReflection(), vision: "Calmer, more outside", constraints: "5 hours a week" },
    jarPlayedAt: 5,
  },
  items: [
    {
      id: "i1",
      projectId: "p1",
      kind: "note",
      text: "Learn French ✨ 学习",
      themeIds: ["t1"],
      caption: "",
      order: 1,
      createdAt: 1,
    },
    {
      id: "i2",
      projectId: "p1",
      kind: "image",
      fileName: "lisbon.jpg",
      mimeType: "image/jpeg",
      byteSize: 3,
      width: 10,
      height: 20,
      hash: "abc",
      themeIds: ["t1", "gone"],
      caption: "Trip",
      order: 2,
      createdAt: 1,
    },
  ],
  themes: [{ id: "t1", projectId: "p1", name: "Travel", order: 1 }],
  boards: [
    {
      id: "b1",
      projectId: "p1",
      title: "Board",
      pageSize: "letter",
      orientation: "portrait",
      updatedAt: 3,
      pages: [
        {
          id: "pg1",
          paper: "dots",
          background: null,
          elements: [
            { id: "e1", kind: "item", itemId: "i2", frame: "polaroid", x: 0.1, y: 0.1, w: 0.4, h: 0.4, rotation: -2 },
            { id: "e2", kind: "item", itemId: "missing", frame: "none", x: 0.5, y: 0.1, w: 0.4, h: 0.4, rotation: 0 },
            {
              id: "e3",
              kind: "text",
              style: "todo",
              text: "Book flights",
              color: "sage",
              sizePt: 12,
              x: 0.1,
              y: 0.6,
              w: 0.3,
              h: 0.2,
              rotation: 1,
            },
          ],
        },
      ],
    },
  ],
};
const images = { i2: { mimeType: "image/jpeg", data: Buffer.from([1, 2, 3]).toString("base64") } };

describe("backup round trip", () => {
  it("restores what was exported and drops broken references", async () => {
    const text = await buildBackupBlob(data, images, new Date("2026-12-04T00:00:00Z")).text();
    const back = parseBackup(text);
    expect(back.schemaVersion).toBe(SCHEMA_VERSION);
    expect(back.project.title).toBe("My 2027 vision");
    expect(back.items).toHaveLength(2);
    expect(back.items[0]).toMatchObject({ kind: "note", text: "Learn French ✨ 学习" });
    expect(back.items[1]!.themeIds).toEqual(["t1"]);
    expect(back.boards[0]!.pages[0]!.elements.map((e) => e.id)).toEqual(["e1", "e3"]);
    expect(back.boards[0]!.pages[0]!.elements[1]).toMatchObject({ kind: "text", style: "todo", color: "sage" });
    expect(Buffer.from(back.images.i2!.data, "base64")).toEqual(Buffer.from([1, 2, 3]));
  });

  it("keeps reflection answers", async () => {
    const back = parseBackup(await buildBackupBlob(data, images).text());
    expect(back.project.reflection).toEqual({
      ...emptyReflection(),
      vision: "Calmer, more outside",
      constraints: "5 hours a week",
    });
  });

  it("upgrades a version 1 backup with an empty reflection", async () => {
    const f = JSON.parse(await buildBackupBlob(data, images).text());
    f.schemaVersion = 1;
    delete f.project.reflection;
    const back = parseBackup(JSON.stringify(f));
    expect(back.schemaVersion).toBe(SCHEMA_VERSION);
    expect(back.project.reflection).toEqual(emptyReflection());
  });

  it("upgrades a version 2 board with slots into one journal page", async () => {
    const f = JSON.parse(await buildBackupBlob(data, images).text());
    f.schemaVersion = 2;
    f.boards = [
      {
        id: "b1",
        projectId: "p1",
        title: "Board",
        templateId: "grid",
        pageSize: "a4",
        orientation: "portrait",
        updatedAt: 3,
        slots: [
          { id: "s1", x: 0.1, y: 0.1, w: 0.4, h: 0.4, itemId: "i2" },
          { id: "s2", x: 0.5, y: 0.1, w: 0.4, h: 0.4, itemId: null },
        ],
      },
    ];
    const board = parseBackup(JSON.stringify(f)).boards[0]!;
    expect(board.pages).toHaveLength(1);
    expect(board.pageSize).toBe("a4");
    const [photo, heading] = board.pages[0]!.elements;
    expect(photo).toMatchObject({ kind: "item", itemId: "i2", x: 0.1, rotation: 0 });
    expect(heading).toMatchObject({ kind: "text", style: "heading", text: "Board" });
  });

  it("drops unknown element kinds and outside sticker URLs instead of failing", async () => {
    const f = JSON.parse(await buildBackupBlob(data, images).text());
    const els = f.boards[0].pages[0].elements;
    els.push({ id: "x1", kind: "hologram", x: 0, y: 0, w: 0.1, h: 0.1 });
    els.push({ id: "x2", kind: "sticker", src: "https://example.com/a.svg", alt: "", x: 0, y: 0, w: 0.1, h: 0.1 });
    els.push({ id: "x3", kind: "sticker", src: "/stickers/tape-1.svg", alt: "Tape", x: 0, y: 0, w: 0.1, h: 0.1 });
    const ids = parseBackup(JSON.stringify(f)).boards[0]!.pages[0]!.elements.map((e) => e.id);
    expect(ids).toEqual(["e1", "e3", "x3"]);
  });

  it("keeps the wishing jar flag", async () => {
    const back = parseBackup(await buildBackupBlob(data, images).text());
    expect(back.project.jarPlayedAt).toBe(5);
  });

  it("upgrades a version 3 backup: items mean the jar already played", async () => {
    const f = JSON.parse(await buildBackupBlob(data, images).text());
    f.schemaVersion = 3;
    delete f.project.jarPlayedAt;
    expect(typeof parseBackup(JSON.stringify(f)).project.jarPlayedAt).toBe("number");
    f.items = [];
    expect(parseBackup(JSON.stringify(f)).project.jarPlayedAt).toBeNull();
  });

  it("keeps a valid page background and drops a broken one", async () => {
    const f = JSON.parse(await buildBackupBlob(data, images).text());
    const mesh = { kind: "mesh", colors: ["#F5F3EE", "#dde6ea", "#efe3d6", "#e3eadf", "#f1e6e1"], seed: 42 };
    f.boards[0].pages[0].background = mesh;
    expect(parseBackup(JSON.stringify(f)).boards[0]!.pages[0]!.background).toEqual({
      ...mesh,
      colors: mesh.colors.map((c) => c.toLowerCase()),
    });
    f.boards[0].pages[0].background = { kind: "mesh", colors: ["red", "url(x)"], seed: 1 };
    expect(parseBackup(JSON.stringify(f)).boards[0]!.pages[0]!.background).toBeNull();
  });

  it("upgrades a version 4 backup: pages get plain paper", async () => {
    const f = JSON.parse(await buildBackupBlob(data, images).text());
    f.schemaVersion = 4;
    delete f.boards[0].pages[0].background;
    expect(parseBackup(JSON.stringify(f)).boards[0]!.pages[0]!.background).toBeNull();
  });

  it("keeps stationery cards and drops unknown card kinds", async () => {
    const f = JSON.parse(await buildBackupBlob(data, images).text());
    const els = f.boards[0].pages[0].elements;
    const box = { x: 0.1, y: 0.1, w: 0.2, h: 0.2, rotation: -4 };
    els.push({
      id: "c1",
      kind: "card",
      card: "todo",
      variant: "grid",
      data: { title: "Week", items: [{ id: "a", text: "Run", done: true }] },
      ...box,
    });
    els.push({ id: "c2", kind: "card", card: "banner", variant: "x", data: {}, ...box });
    const parsed = parseBackup(JSON.stringify(f)).boards[0]!.pages[0]!.elements;
    expect(parsed.map((e) => e.id)).toEqual(["e1", "e3", "c1"]);
    expect(parsed[2]).toEqual({
      id: "c1",
      kind: "card",
      card: "todo",
      variant: "grid",
      data: { title: "Week", items: [{ id: "a", text: "Run", done: true }] },
      ...box,
    });
  });

  it("works with no images", async () => {
    const text = await buildBackupBlob({ ...data, items: [data.items[0]!] }, {}).text();
    expect(parseBackup(text).items).toHaveLength(1);
  });
});

describe("parseBackup rejects bad files", () => {
  const good = async () => JSON.parse(await buildBackupBlob(data, images).text());
  it("not JSON", () => expect(() => parseBackup("nope")).toThrow(BackupError));
  it("other app", () => expect(() => parseBackup('{"app":"x"}')).toThrow(/isn't a Dear Future backup/));
  it("newer schema", async () => {
    const f = await good();
    f.schemaVersion = SCHEMA_VERSION + 1;
    expect(() => parseBackup(JSON.stringify(f))).toThrow(/newer version/);
  });
  it("missing photo bytes", async () => {
    const f = await good();
    f.images = {};
    expect(() => parseBackup(JSON.stringify(f))).toThrow(/lisbon.jpg/);
  });
  it("disallowed image type", async () => {
    const f = await good();
    f.items[1].mimeType = "image/svg+xml";
    expect(() => parseBackup(JSON.stringify(f))).toThrow(BackupError);
  });
});

describe("helpers", () => {
  it("file name", () =>
    expect(backupFileName("My 2027 Vision!", new Date("2026-12-04T10:00:00Z"))).toBe(
      "dear-future-my-2027-vision-2026-12-04.json",
    ));
  it("validateFile", () => {
    expect(validateFile({ name: "a.jpg", type: "image/jpeg", size: 100 }).ok).toBe(true);
    // HEIC is accepted at the door and converted to JPEG before it's stored.
    expect(validateFile({ name: "a.heic", type: "image/heic", size: 100 }).ok).toBe(true);
    expect(validateFile({ name: "a.pdf", type: "application/pdf", size: 100 }).ok).toBe(false);
    expect(validateFile({ name: "a.png", type: "image/png", size: 11 * 1024 * 1024 }).ok).toBe(false);
  });
});
