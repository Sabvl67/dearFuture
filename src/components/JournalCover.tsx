// Front and back cover art. Sizes use container units, so the same markup works in the book and in exports.

export function JournalCover({ title, period }: { title: string; period: string }) {
  return (
    <div className="journal-case absolute inset-0 overflow-hidden rounded-r-md text-[#f3efe4]">
      {/* Spine fold */}
      <div className="absolute inset-y-0 left-0 w-[5cqw] bg-gradient-to-r from-black/25 to-transparent" />
      <div className="absolute inset-[6cqw] border border-[#f3efe4]/40" />
      <div className="absolute inset-x-[12cqw] top-[34%] text-center">
        <p className="font-serif text-[8.5cqw] leading-[1.15] break-words">{title || "Untitled"}</p>
        <div className="mx-auto my-[4cqw] h-px w-[14cqw] bg-[#f3efe4]/60" />
        {period && <p className="text-[3.4cqw] tracking-[0.3em] uppercase">{period}</p>}
      </div>
      <p className="absolute inset-x-0 bottom-[10cqw] text-center font-serif text-[2.8cqw] tracking-[0.2em] text-[#f3efe4]/70 uppercase">
        Dear Future
      </p>
    </div>
  );
}

export function JournalBackCover() {
  return (
    <div className="journal-case absolute inset-0 overflow-hidden rounded-l-md text-[#f3efe4]">
      <div className="absolute inset-y-0 right-0 w-[5cqw] bg-gradient-to-l from-black/25 to-transparent" />
      <p className="absolute inset-x-0 bottom-[10cqw] text-center font-serif text-[2.8cqw] tracking-[0.2em] text-[#f3efe4]/70 uppercase">
        Dear Future
      </p>
    </div>
  );
}
