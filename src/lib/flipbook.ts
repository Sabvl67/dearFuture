// Pure maths for the journal flip-through, kept apart from React so it can be tested.

export type FaceKind = "cover" | "inside-cover" | "page" | "blank" | "page-back" | "back-cover";
export type BookMode = "spread" | "single";

/** One side of a leaf. `page` is the index into the content pages, when kind is "page". */
export interface Face {
  kind: FaceKind;
  page?: number;
}

/** A leaf turns around the spine. Front shows on the right, back on the left once turned. */
export interface Leaf {
  front: Face;
  back: Face;
}

/**
 * Spread (desktop): a real book. Cover, inside cover, pages two per spread, inside back cover, back cover.
 * Single (phone): one page at a time, like turning a notebook page; the back of each leaf is plain paper.
 */
export function buildLeaves(pageCount: number, mode: BookMode): Leaf[] {
  const pages: Face[] = Array.from({ length: pageCount }, (_, i) => ({ kind: "page", page: i }));
  if (mode === "single") {
    const faces: Face[] = [{ kind: "cover" }, ...pages, { kind: "back-cover" }];
    return faces.map((front) => ({ front, back: { kind: front.kind === "page" ? "page-back" : "inside-cover" } }));
  }
  const faces: Face[] = [{ kind: "cover" }, { kind: "inside-cover" }, ...pages];
  if (pageCount % 2 === 1) faces.push({ kind: "blank" });
  faces.push({ kind: "inside-cover" }, { kind: "back-cover" });
  const leaves: Leaf[] = [];
  for (let i = 0; i < faces.length; i += 2) leaves.push({ front: faces[i]!, back: faces[i + 1]! });
  return leaves;
}

/** How many leaves can be turned. In single mode the last leaf (back cover) stays put. */
export function maxTurned(leaves: Leaf[], mode: BookMode): number {
  return mode === "single" ? Math.max(0, leaves.length - 1) : leaves.length;
}

/**
 * Sideways shift of the whole book in spread mode, as a fraction of one leaf width.
 * Closed at the front, the cover sits in the middle; closed at the back, the back cover does.
 * `turned` may be fractional while a page is moving.
 */
export function bookShift(turned: number, leafCount: number, mode: BookMode): number {
  if (mode === "single" || leafCount === 0) return 0;
  if (turned < 1) return -0.5 * (1 - turned);
  if (turned > leafCount - 1) return 0.5 * (turned - (leafCount - 1));
  return 0;
}

/** Faces showing when the book rests with `turned` leaves turned: [left, right]. */
export function visibleFaces(leaves: Leaf[], turned: number): [Face | null, Face | null] {
  return [turned > 0 ? leaves[turned - 1]!.back : null, turned < leaves.length ? leaves[turned]!.front : null];
}

/** Human label for the current position, e.g. "Cover", "Page 3", "Pages 2 and 3". */
export function positionLabel(leaves: Leaf[], turned: number, pageCount: number): string {
  const name = (f: Face | null) =>
    !f
      ? null
      : f.kind === "page"
        ? f.page! + 1
        : f.kind === "cover"
          ? "cover"
          : f.kind === "back-cover"
            ? "back cover"
            : null;
  const [l, r] = visibleFaces(leaves, turned).map(name);
  const nums = [l, r].filter((n): n is number => typeof n === "number");
  if (nums.length === 2) return `Pages ${nums[0]} and ${nums[1]} of ${pageCount}`;
  if (nums.length === 1) return `Page ${nums[0]} of ${pageCount}`;
  if (r === "cover") return "Cover";
  if (l === "back cover" || r === "back cover") return "Back cover";
  return "Inside cover";
}

/** Leaf and paper sizes in CSS pixels for the space available. Pages keep their aspect (width / height). */
export function bookSize(availW: number, availH: number, aspect: number, mode: BookMode) {
  const overhang = 0.03; // the cover sticks out past the paper by this fraction of the paper width
  const perLeafW = mode === "spread" ? availW / 2 : availW;
  // leafW = paperW * (1 + overhang); leafH = paperW / aspect + 2 * overhang * paperW
  const byW = perLeafW / (1 + overhang);
  const byH = availH / (1 / aspect + 2 * overhang);
  const paperW = Math.max(0, Math.floor(Math.min(byW, byH)));
  const margin = Math.round(paperW * overhang);
  return {
    paperW,
    paperH: Math.round(paperW / aspect),
    margin,
    leafW: paperW + margin,
    leafH: Math.round(paperW / aspect) + 2 * margin,
  };
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Which way a click or tap on the book turns it. `x` is where it landed across the book's box, 0 to 1.
 * A closed book always opens toward its pages. On a phone (one page), the left third goes back, like a story.
 */
export function tapDirection(leaves: Leaf[], turned: number, mode: BookMode, x: number): "next" | "prev" | null {
  const limit = maxTurned(leaves, mode);
  if (limit === 0) return null;
  if (turned <= 0) return "next";
  if (turned >= limit) return "prev";
  return x < (mode === "spread" ? 0.5 : 1 / 3) ? "prev" : "next";
}
