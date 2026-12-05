"use client";
import type { ReactNode } from "react";

/**
 * The open journal around the editable page: a cloth cover, the spine on the left,
 * a soft gutter shadow and a stack of page edges on the right. Decoration only; it never prints.
 */
export function JournalBook({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      {/* Cover */}
      <div
        aria-hidden
        className="absolute inset-0 rounded-[14px]"
        style={{
          background: "linear-gradient(135deg, #55655c 0%, #47564e 55%, #3f4d45 100%)",
          boxShadow: "0 18px 40px -18px rgba(31,36,33,.45), 0 2px 6px rgba(31,36,33,.18)",
        }}
      />
      {/* Spine */}
      <div
        aria-hidden
        className="absolute top-0 bottom-0 left-0 w-[22px] rounded-l-[14px] sm:w-[30px]"
        style={{
          background: "linear-gradient(to right, #36433c 0%, #4d5c54 40%, #3a4740 75%, #2f3a34 100%)",
        }}
      />
      {/* Ribbon bookmark */}
      <div
        aria-hidden
        className="absolute bottom-[-18px] left-[38%] z-0 h-[40px] w-[10px]"
        style={{
          background: "#b9a582",
          clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)",
        }}
      />
      <div className="relative py-3 pr-3 pl-[30px] sm:py-4 sm:pr-4 sm:pl-[42px]">
        {/* Page edges peeking out under the top page */}
        <div
          aria-hidden
          className="absolute top-3 right-1.5 bottom-3 left-[30px] rounded-r-[6px] bg-[#f3f0e8] sm:top-4 sm:right-2 sm:bottom-4 sm:left-[42px]"
          style={{ boxShadow: "1px 1px 0 #e4e0d5, 2px 2px 0 #f6f3ec, 3px 3px 0 #e1ddd2" }}
        />
        <div className="relative overflow-hidden rounded-l-[2px] rounded-r-[6px]">
          {children}
          {/* Gutter shadow where the page meets the spine */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-0 w-[7%]"
            style={{ background: "linear-gradient(to right, rgba(31,36,33,.16), rgba(31,36,33,0))" }}
          />
        </div>
      </div>
    </div>
  );
}
