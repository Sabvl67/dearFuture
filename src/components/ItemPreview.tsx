"use client";
import type { BasketItem } from "@/lib/types";

/** Square-ish preview of a basket item: a thumbnail for photos, the text for notes. */
export function ItemPreview({
  item,
  thumb,
  className = "",
  lazy,
}: {
  item: BasketItem;
  thumb?: string;
  className?: string;
  lazy?: boolean;
}) {
  if (item.kind === "note") {
    return (
      <div className={`flex items-center justify-center overflow-hidden bg-note p-3 text-center text-sm ${className}`}>
        <p className="line-clamp-6 break-words whitespace-pre-line">{item.text}</p>
      </div>
    );
  }
  return thumb ? (
    // Thumbnails are local object URLs, so next/image has nothing to optimize here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={thumb}
      alt={item.caption || item.fileName}
      className={`object-cover ${className}`}
      draggable={false}
      loading={lazy ? "lazy" : undefined}
      decoding="async"
    />
  ) : (
    <div className={`bg-note ${className}`} role="img" aria-label={item.caption || item.fileName} />
  );
}
