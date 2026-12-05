import { describe, expect, it } from "vitest";
import {
  extractPalette,
  isHex,
  lightness,
  MESH_COLORS,
  MESH_PRESETS,
  meshBlobs,
  meshCss,
  meshFromPalette,
  mix,
  presetMesh,
} from "./backgrounds";

const pixels = (colors: [number, number, number, number][], counts: number[]) =>
  colors.flatMap((c, i) => Array.from({ length: counts[i]! }, () => c)).flat();

describe("presets", () => {
  it("have five light, valid colors and unique ids", () => {
    expect(new Set(MESH_PRESETS.map((p) => p.id)).size).toBe(MESH_PRESETS.length);
    for (const p of MESH_PRESETS) {
      expect(p.colors).toHaveLength(MESH_COLORS);
      // Light enough that dark ink stays readable on every part of the page.
      for (const c of p.colors) {
        expect(isHex(c)).toBe(true);
        expect(lightness(c)).toBeGreaterThan(0.45);
      }
    }
  });
});

describe("meshBlobs", () => {
  it("is the same for the same seed and different for another", () => {
    expect(meshBlobs(7, 0.77)).toEqual(meshBlobs(7, 0.77));
    expect(meshBlobs(7, 0.77)).not.toEqual(meshBlobs(8, 0.77));
  });
  it("keeps blobs round on any page shape and centers on the page", () => {
    for (const b of meshBlobs(99, 0.5)) {
      expect(b.ry).toBeCloseTo(b.rx * 0.5);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x).toBeLessThanOrEqual(1);
    }
  });
});

describe("meshCss", () => {
  it("layers four gradients over the base color", () => {
    const css = meshCss(presetMesh(MESH_PRESETS[0]!), 0.77);
    expect(css.match(/radial-gradient/g)).toHaveLength(4);
    expect(css.endsWith(MESH_PRESETS[0]!.colors[0]!)).toBe(true);
  });
});

describe("extractPalette", () => {
  it("returns the main colors, most common first", () => {
    const px = pixels(
      [
        [30, 90, 160, 255],
        [240, 200, 120, 255],
        [40, 120, 60, 255],
      ],
      [50, 30, 10],
    );
    expect(extractPalette(px, 3)).toEqual(["#1e5aa0", "#f0c878", "#28783c"]);
  });
  it("merges near-identical shades and ignores transparent pixels", () => {
    const px = pixels(
      [
        [100, 100, 100, 255],
        [104, 101, 99, 255],
        [255, 0, 0, 0],
      ],
      [10, 10, 100],
    );
    const out = extractPalette(px, 5);
    expect(out.some((c) => c === "#ff0000")).toBe(false);
    expect(out.length).toBeLessThanOrEqual(2);
  });
  it("handles an empty image", () => expect(extractPalette([], 5)).toEqual([]));
});

describe("meshFromPalette", () => {
  it("softens photo colors and makes the lightest the base", () => {
    const mesh = meshFromPalette(["#1e5aa0", "#f0c878", "#28783c"], 5)!;
    expect(mesh.colors).toHaveLength(MESH_COLORS);
    expect(mesh.seed).toBe(5);
    for (const c of mesh.colors) expect(lightness(c)).toBeGreaterThan(0.25);
    expect(Math.max(...mesh.colors.map(lightness))).toBe(lightness(mesh.colors[0]!));
  });
  it("is null with no colors", () => expect(meshFromPalette([])).toBeNull());
});

describe("mix", () => {
  it("blends between two colors", () => {
    expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});
