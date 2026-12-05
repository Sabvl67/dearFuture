"use client";
import { useMemo } from "react";
import { cardAlt, cardSvg, svgDataUrl } from "@/lib/stationery";
import type { CardElement } from "@/lib/types";

/** A stationery card on the page. The same SVG is used for the PDF, so screen and print match. */
export function CardVisual({ el, wPt, hPt }: { el: CardElement; wPt: number; hPt: number }) {
  // Redraw only when the card's content or size changes, not on every move.
  const key = JSON.stringify([el.card, el.variant, el.data, Math.round(wPt), Math.round(hPt)]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const src = useMemo(() => svgDataUrl(cardSvg(el, wPt, hPt)), [key]);
  // SVG data URL built locally, so next/image has nothing to optimize.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={cardAlt(el)} draggable={false} className="h-full w-full select-none" />;
}
