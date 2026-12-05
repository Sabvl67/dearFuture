import { describe, expect, it } from "vitest";
import { frameAt, turnTimes, VIDEO_TIMING as T, videoDuration } from "./flipVideo";

describe("flip-through video timeline", () => {
  it("is empty for no faces and holds the cover alone", () => {
    expect(videoDuration(0)).toBe(0);
    expect(videoDuration(1)).toBe(T.intro);
    expect(turnTimes(1)).toEqual([]);
  });

  it("turns once per page, with a hold between turns", () => {
    const starts = turnTimes(4);
    expect(starts).toHaveLength(3);
    expect(starts[1]! - starts[0]!).toBeCloseTo(T.flip + T.hold);
    expect(videoDuration(4)).toBeCloseTo(T.intro + 3 * T.flip + 2 * T.hold + T.outro);
  });

  it("shows the right face at each moment", () => {
    expect(frameAt(0, 3)).toEqual({ index: 0, progress: 0 });
    const mid = frameAt(T.intro + T.flip / 2, 3);
    expect(mid.index).toBe(0);
    expect(mid.progress).toBeCloseTo(0.5);
    expect(frameAt(T.intro + T.flip + 0.1, 3)).toEqual({ index: 1, progress: 0 });
    expect(frameAt(videoDuration(3), 3)).toEqual({ index: 2, progress: 0 });
  });
});
