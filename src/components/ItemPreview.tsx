"use client";
import type { BasketItem } from "@/lib/types";

/** Square-ish preview of a basket item: a thumbnail for photos, the text for notes. */
export function ItemPreview({ item, thumb, className = "" }: { item: BasketItem; thumb?: string; className?: string }) {
  if (item.kind === "note") {
    return (
      <div className={`flex items-center justify-center overflow-hidden bg-note p-3 text-center text-sm ${className}`}>
        <p className="line-clamp-6 whitespace-pre-line break-words">{item.text}</p>
      </div>
    );
  }
  return thumb ? (
    <img src={thumb} alt={item.caption || item.fileName} className={`object-cover ${className}`} draggable={false} />
  ) : (
    <div className={`bg-note ${className}`} aria-label={item.fileName} />
  );
}
