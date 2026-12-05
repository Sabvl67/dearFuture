import { describe, expect, it } from "vitest";
import { frameAt, pickVideoType, project, turnStarts, videoDuration, videoTiming, videoExtension } from "./flipVideo";

describe("video timeline", () => {
  it("adds up holds and turns", () => {
    const t = videoTiming(4);
    expect(videoDuration(4)).toBeCloseTo(t.first + 3 * t.turn + 2 * t.hold + t.last);
    expect(videoDuration(1)).toBeCloseTo(t.first + t.last);
  });

  it("keeps a long journal near a minute", () => {
    expect(videoDuration(31)).toBeLessThan(70);
  });

  it("shows the cover, then turns, then rests on the last page", () => {
    const starts = turnStarts(3);
    expect(frameAt(0, 3)).toEqual({ face: 0, turn: null });
    const mid = frameAt(starts[0]! + videoTiming(3).turn / 2, 3);
    expect(mid.face).toBe(0);
    expect(mid.turn).toBeCloseTo(0.5);
    expect(frameAt(starts[1]! - 0.01, 3)).toEqual({ face: 1, turn: null });
    expect(frameAt(videoDuration(3), 3)).toEqual({ face: 2, turn: null });
  });
});

describe("project", () => {
  it("leaves a flat page alone and folds a turned page onto the left", () => {
    expect(project(1, 0, 100).x).toBeCloseTo(100);
    expect(project(1, Math.PI / 2, 100).x).toBeCloseTo(0);
    expect(project(1, Math.PI, 100).x).toBeCloseTo(-100);
  });

  it("makes the lifted edge look bigger", () => {
    expect(project(1, Math.PI / 2, 100).scale).toBeGreaterThan(1);
    expect(project(0, Math.PI / 2, 100).scale).toBe(1);
  });
});

describe("pickVideoType", () => {
  it("prefers MP4 and falls back to WebM", () => {
    expect(pickVideoType(() => true)).toMatch(/^video\/mp4/);
    expect(pickVideoType((t) => t.startsWith("video/webm"))).toBe("video/webm;codecs=vp9");
    expect(pickVideoType((t) => t.startsWith("video/webm"), true)).toBe("video/webm;codecs=vp9,opus");
    expect(pickVideoType(() => false)).toBeNull();
  });

  it("names files by type", () => {
    expect(videoExtension("video/mp4")).toBe("mp4");
    expect(videoExtension("video/webm")).toBe("webm");
  });
});
